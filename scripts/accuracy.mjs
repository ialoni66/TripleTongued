// Compares Gemini with translations written by people (Tatoeba, CC BY 2.0 FR).
//   node scripts/accuracy.mjs --check   only shows which phrases have human translations
//   node scripts/accuracy.mjs           asks for your Gemini key and runs the test
import fs from 'node:fs';
import readline from 'node:readline';

import { buildRequest, ENDPOINT, MODEL, readReply } from '../src/gemini.ts';

// Chosen before any Gemini answer was seen. Don't edit the list to suit a result.
const PHRASES = [
  'Where is the station?', 'How much is this?', "I don't understand.", 'Can you help me?', 'What time is it?',
  "I'm hungry.", 'Where do you live?', 'I would like a coffee.', "What's your name?", 'See you tomorrow.',
  "I'm lost.", 'Do you speak English?', 'Where is the toilet?', 'I love you.', 'Nice to meet you.',
  "It's too expensive.", "I don't know.", 'Can I have some water?', 'I need a doctor.', 'Have a nice day.',
];
const LANGUAGES = [
  { id: 'ar', name: 'Arabic', code: 'ara' },
  { id: 'ru', name: 'Russian', code: 'rus' },
  { id: 'es', name: 'Spanish', code: 'spa' },
  { id: 'pl', name: 'Polish', code: 'pol' },
  { id: 'ja', name: 'Japanese', code: 'jpn' },
];
const OUT = new URL('../accuracy/', import.meta.url);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function references(english) {
  const query = new URLSearchParams({ lang: 'eng', q: `"${english}"`, sort: 'relevance', showtrans: 'all', limit: '10' });
  const response = await fetch(`https://api.tatoeba.org/unstable/sentences?${query}`);
  if (!response.ok) throw new Error(`Tatoeba answered ${response.status}`);
  const match = (await response.json()).data.find((s) => s.text === english);
  const all = (match?.translations ?? []).flat().filter((t) => !t.is_unapproved);
  // Direct translations of the English sentence come first.
  all.sort((a, b) => Number(b.is_direct) - Number(a.is_direct));
  return Object.fromEntries(
    LANGUAGES.map((l) => [l.id, all.filter((t) => t.lang === l.code).map((t) => t.text)]),
  );
}

function askKey() {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let hidden = false;
    rl._writeToOutput = (text) => {
      if (!hidden) process.stdout.write(text);
    };
    rl.question('Paste your Gemini key and press Enter (it stays hidden): ', (key) => {
      rl.close();
      process.stdout.write('\n');
      // Pasting into a hidden prompt can slip in invisible characters.
      resolve(key.replace(/[^\x21-\x7e]/g, ''));
    });
    hidden = true;
  });
}

/** Removes differences that would give away which answer is Gemini's. */
function tidy(text, id) {
  let t = text.trim().replace(/[.。！!]+$/u, '');
  if (id === 'ja') t = t.replace(/\s+/g, '');
  if (id === 'ar') t = t.replace(/[\u064B-\u0652]/g, '');
  return t;
}

const found = [];
for (const english of PHRASES) {
  found.push({ english, refs: await references(english) });
  await pause(500);
}
for (const l of LANGUAGES) {
  console.log(`${l.name}: human translation for ${found.filter((f) => f.refs[l.id].length).length} of ${PHRASES.length}`);
}
if (process.argv.includes('--check')) process.exit(0);

const key = await askKey();
console.log(`Received ${key.length} characters.`);
if (key.length < 30) {
  console.log("That is too short to be a whole key, so nothing was sent. Run the test again and paste it once more.");
  process.exit(1);
}
const sheet = [
  '# Blind accuracy sheet',
  '',
  'A and B are one human translation and one from Gemini, in random order.',
  'Mark each: A, B, both fine, or neither. Don\'t open answers.json until you have finished.',
];
const answers = [];
const details = [];
let item = 0;
let same = 0;

for (const { english, refs } of found) {
  const started = Date.now();
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key, 'Api-Revision': '2026-05-20' },
    body: JSON.stringify(buildRequest(english, LANGUAGES)),
  });
  if (!response.ok) {
    const reason = (await response.json().catch(() => null))?.error?.message ?? 'No reason given.';
    console.log(`Stopped at "${english}": Gemini answered ${response.status}. ${reason.replaceAll(key, '[key]')}`);
    break;
  }
  const result = readReply(await response.json(), LANGUAGES).translations;
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  details.push({ english, gemini: result });
  for (const l of LANGUAGES) {
    const mine = result[l.id] && tidy(result[l.id].text, l.id);
    const human = refs[l.id].map((r) => tidy(r, l.id));
    if (!mine || human.length === 0) continue;
    if (human.includes(mine)) {
      same += 1;
      continue;
    }
    item += 1;
    const geminiIsA = Math.random() < 0.5;
    const [a, b] = geminiIsA ? [mine, human[0]] : [human[0], mine];
    sheet.push('', `## ${item}. ${l.name}: ${english}`, `- A: ${a}`, `- B: ${b}`, '- Verdict: ');
    answers.push({ item, language: l.name, english, gemini: geminiIsA ? 'A' : 'B' });
  }
  console.log(`Done in ${seconds}s: ${english}`);
  await pause(7000);
}

if (details.length === 0) {
  console.log('\nNo result: Gemini did not translate anything, so accuracy has not been tested.');
  process.exit(1);
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(new URL('blind.md', OUT), sheet.join('\n') + '\n');
fs.writeFileSync(new URL('answers.json', OUT), JSON.stringify({ model: MODEL, identicalToHuman: same, answers }, null, 2));
fs.writeFileSync(new URL('words.json', OUT), JSON.stringify(details, null, 2));
console.log(`\nTested ${details.length} of ${PHRASES.length} phrases. ${same} answers matched a human translation exactly. ${item} need judging in accuracy/blind.md.`);
