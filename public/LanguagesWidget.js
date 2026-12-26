// Languages widget for the Scriptable app.
// Reads your phrases from the Languages app and shows one card at a time.
// "Update widget" in the app sends the phrases here; a saved backup also works.
// The widget shows one phrase at a time, in a random language. Tap it to open that phrase, then tap
// anywhere to go through the languages.
// To give a widget one language only, type its name in the widget's "Parameter" box.

const VERSION = 'v15'; // Shown at the foot of the card, to tell which copy is running.
const FILE_PATTERN = /^languages-backup.*\.json$/i;

// Fixed light-on-dark colours. White text stays readable on a dark wallpaper,
// even when iPhone removes the widget's own background.
const INK = new Color('#FFFFFF');
const MUTED = new Color('#E0E0E8');
const ACCENT = new Color('#A9BCFF');
const PAPER = new Color('#000000');

// 1. Find the data. Backups can be in iCloud Drive or on the phone itself.
async function newestBackup() {
  const found = [];
  for (const [open, cloud] of [[() => FileManager.iCloud(), true], [() => FileManager.local(), false]]) {
    try {
      const files = open();
      const folder = files.documentsDirectory();
      for (const name of files.listContents(folder)) {
        if (!FILE_PATTERN.test(name)) continue;
        const path = files.joinPath(folder, name);
        found.push({ files, path, cloud, date: files.modificationDate(path) });
      }
    } catch (error) {
      // iCloud may be switched off; keep looking in the other place.
    }
  }
  // Newest first. If one can't be read, for example because iCloud hasn't
  // downloaded it yet, carry on to the next copy.
  found.sort((a, b) => b.date - a.date);
  let failure = null;
  for (const { files, path, cloud, date } of found) {
    try {
      if (cloud) await files.downloadFileFromiCloud(path);
      return { ...JSON.parse(files.readString(path)), savedOn: date };
    } catch (error) {
      failure = error;
    }
  }
  if (failure) throw failure;
  return null;
}

// 2. Turn phrases into cards: one for each language a phrase is filled in for.
function makeCards(data) {
  const cards = [];
  for (const phrase of data.phrases) {
    for (const language of data.languages) {
      const translation = phrase.translations[language.id];
      if (translation && translation.text.trim()) cards.push({ phrase, language, translation });
    }
  }
  return cards;
}

// 3. Choose by the clock, following the choices made under Settings in Languages.
const DEFAULTS = { language: 'random', order: 'inOrder', minutes: 15, front: 'translation' };

const local = FileManager.local();
const settingsFile = local.joinPath(local.documentsDirectory(), 'languages-widget-settings.json');

function readSettings() {
  try {
    if (local.fileExists(settingsFile)) return { ...DEFAULTS, ...JSON.parse(local.readString(settingsFile)) };
  } catch (error) {
    // A damaged file just means the usual choices.
  }
  return DEFAULTS;
}
const settings = readSettings();

/** A number that looks random but is always the same for the same input. */
function mix(n) {
  let x = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return (x ^ (x >>> 16)) >>> 0;
}

/** Which turn it is, counted in your own time zone so "once a day" changes at midnight. */
const turnLength = () => (Number(settings.minutes) || DEFAULTS.minutes) * 60000;
const zoneOffset = (now) => new Date(now).getTimezoneOffset() * 60000;
const turnAt = (now) => Math.floor((now - zoneOffset(now)) / turnLength());

/**
 * The phrase and language for this turn. It is worked out from the clock, so a
 * redraw within the same turn doesn't change it. Shuffled order still shows
 * every phrase once before any repeats.
 */
function cardForTurn(cards, now) {
  const turn = turnAt(now);
  const phrases = [...new Set(cards.map((c) => c.phrase))];
  const round = Math.floor(turn / phrases.length);
  const order = phrases.map((_, i) => i);
  if (settings.order === 'shuffled') {
    for (let i = order.length - 1; i > 0; i--) {
      const j = mix(round * 1009 + i) % (i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
  }
  const choices = cards.filter((c) => c.phrase === phrases[order[turn % phrases.length]]);
  return choices[(settings.language === 'turns' ? round : mix(turn)) % choices.length];
}

// iPhone can be late refreshing a widget, so note what it drew and open that same card.
const lastShown = local.joinPath(local.documentsDirectory(), 'languages-widget-last.txt');

function rememberedIndex(cards) {
  const now = () => cards.indexOf(cardForTurn(cards, Date.now()));
  if (!local.fileExists(lastShown)) return now();
  const saved = cards.findIndex((c) => `${c.phrase.id}/${c.language.id}` === local.readString(lastShown));
  return saved >= 0 ? saved : now();
}

// 4. Draw it.
const isRightToLeft = (text) => /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(text);

// Roughly the space inside each widget, in points, after the margins.
const ROOM = {
  small: { width: 134, height: 134 },
  medium: { width: 306, height: 134 },
  large: { width: 306, height: 322 },
  extraLargePortrait: { width: 306, height: 600 },
};

/** A rough width for a line of text. Japanese and Chinese characters are square. */
const textWidth = (text, size) =>
  [...text].reduce((sum, c) => sum + (/[\u3000-\u9FFF\uFF00-\uFF60]/.test(c) ? 1 : 0.58), 0) * size;

/** Finds the biggest text at which the language name and every word fit. */
function fit(columns, showSounds, room) {
  let layout;
  for (let tenths = 18; tenths >= 5; tenths--) {
    const scale = tenths / 10;
    const title = 10 * Math.min(scale, 1.4);
    const word = 24 * scale;
    const small = Math.max(8, 12 * scale);
    const rows = [[]];
    let used = 0;
    let widest = 0;
    for (const column of columns) {
      const width = Math.max(textWidth(column.word, word), textWidth(column.english, small), textWidth(column.say, small));
      widest = Math.max(widest, width);
      if (rows[rows.length - 1].length && used + 10 + width > room.width) {
        rows.push([]);
        used = 0;
      }
      used += (rows[rows.length - 1].length ? 10 : 0) + width;
      rows[rows.length - 1].push(column);
    }
    const rowHeight = word * 1.2 + small * 1.2 * (showSounds ? 2 : 1) + 4;
    layout = { rows, title, word, small };
    if (widest <= room.width && title * 1.2 + 4 + rows.length * rowHeight <= room.height) break;
  }
  return layout;
}

// The larger widgets get bigger text.
const SCALE = ['large', 'extraLargePortrait'].includes(config.widgetFamily) ? 1.6 : 1;

function line(stack, text, font, color) {
  const row = stack.addStack();
  row.addSpacer();
  const label = row.addText(text);
  label.font = font;
  label.textColor = color;
  label.lineLimit = 1;
  label.minimumScaleFactor = 0.6;
  row.addSpacer();
}

function drawMessage(widget, title, detail) {
  line(widget, title, Font.boldSystemFont(15), INK);
  widget.addSpacer(6);
  const text = widget.addText(detail);
  text.font = Font.systemFont(12);
  text.textColor = MUTED;
  text.centerAlignText();
}

/** One column per word: the word, its English match and how to say it. */
function columnsFor({ language, translation }) {
  const showSounds = language.pronunciation !== false;
  const columns = translation.text.split(/\s+/).filter(Boolean).map((word, i) => ({
    word,
    english: (translation.glosses[i] || '').trim(),
    say: showSounds ? ((translation.sounds || [])[i] || '').trim() : '',
  }));
  return { columns, showSounds };
}

function drawCard(widget, card) {
  const { language, translation } = card;
  const { columns, showSounds } = columnsFor(card);
  const { rows, title, word, small } = fit(columns, showSounds, ROOM[config.widgetFamily] || ROOM.medium);
  line(widget, language.name.toUpperCase(), Font.boldSystemFont(title), ACCENT);
  widget.addSpacer();

  const rtl = isRightToLeft(translation.text);
  for (const row of rows) {
    const across = widget.addStack();
    across.layoutHorizontally();
    across.addSpacer();
    // Arabic and Hebrew read right to left, so the first word goes on the right.
    const ordered = rtl ? [...row].reverse() : row;
    ordered.forEach((column, i) => {
      if (i > 0) across.addSpacer(10);
      const down = across.addStack();
      down.layoutVertically();
      line(down, column.word, Font.semiboldSystemFont(word), INK);
      line(down, column.english || ' ', Font.systemFont(small), MUTED);
      if (showSounds) line(down, column.say || ' ', Font.italicSystemFont(small), ACCENT);
    });
    across.addSpacer();
    widget.addSpacer(4);
  }

  widget.addSpacer();
}

// 5. The full-screen card, shown when you tap the widget or run the script.
// It stays on one phrase. Every part of the screen is a row you can tap,
// and each tap turns to the next language.

/** Splits long text so that no line is cut off. */
function wrap(text, width) {
  const lines = [''];
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const last = lines[lines.length - 1];
    if (last && (last + ' ' + word).length > width) lines.push(word);
    else lines[lines.length - 1] = last ? last + ' ' + word : word;
  }
  return lines.filter(Boolean);
}

/** The card for one language, as a list of lines with their sizes and heights. */
function cardLines(phrase, language, position, count) {
  const lines = [];
  const add = (text, size, color, height, under = '') => lines.push({ text, size, color, height, under });
  const translation = phrase.translations[language.id];

  add(language.name.toUpperCase(), 15, ACCENT, 56);
  if (translation && translation.text.trim()) {
    for (const column of columnsFor({ language, translation }).columns) {
      add(column.word, 40, INK, 96, [column.english, column.say].filter(Boolean).join('   ·   '));
    }
    for (const part of wrap(translation.note || '', 40)) add(part, 15, MUTED, 26);
  } else {
    add('Not added yet', 26, MUTED, 96, 'Fill it in, then tap Update widget');
  }
  add('', 1, MUTED, 28);
  for (const part of wrap(phrase.english, 32)) add(part, 20, INK, 30);
  for (const part of wrap(phrase.meaning || '', 40)) add(part, 15, MUTED, 24);
  const dots = Array.from({ length: count }, (_, i) => (i === position ? '●' : '○')).join('  ');
  add(dots, 14, ACCENT, 60);
  add(VERSION, 10, MUTED, 24);
  return lines;
}

async function showLargeCard() {
  const data = await newestBackup();
  const cards = data ? makeCards(data) : [];
  if (cards.length === 0) return false;

  // Open on exactly what the tapped widget was showing.
  const asked = args.queryParameters || {};
  const phrases = data.phrases.filter((p) => cards.some((c) => c.phrase === p));
  const languages = data.languages;
  const fallback = cards[rememberedIndex(cards)];
  const phrase = phrases.find((p) => p.id === asked.phrase) || fallback.phrase;
  const askedAt = languages.findIndex((l) => l.id === asked.language);
  let at = askedAt >= 0 ? askedAt : Math.max(0, languages.indexOf(fallback.language));

  const table = new UITable();
  const next = () => {
    at = (at + 1) % languages.length;
    draw();
    table.reload();
  };

  const addRow = ({ text, size, color, height, under }) => {
    const row = new UITableRow();
    row.height = height;
    row.backgroundColor = PAPER;
    row.dismissOnSelect = false;
    row.onSelect = next;
    const cell = row.addText(text, under);
    cell.centerAligned();
    cell.titleFont = size >= 26 ? Font.boldSystemFont(size) : Font.mediumSystemFont(size);
    cell.titleColor = color;
    cell.subtitleFont = Font.systemFont(17);
    cell.subtitleColor = ACCENT;
    table.addRow(row);
  };

  // Blank rows above and below centre the card and fill the screen with the card colour.
  const blank = (height) => addRow({ text: '', size: 1, color: MUTED, height, under: '' });
  function draw() {
    const lines = cardLines(phrase, languages[at], at, languages.length);
    const screen = Device.screenSize().height;
    const used = lines.reduce((sum, line) => sum + line.height, 0);
    table.removeAllRows();
    blank(Math.max(16, Math.round((screen - used) / 2) - 70));
    lines.forEach(addRow);
    blank(screen);
  }

  draw();
  await table.present(true);
  return true;
}

// 6. Take the phrases that the app's "Update widget" button put on the clipboard.
// The clipboard is read when that button opens the script, or when you run the
// script yourself with the play button. A tap on the widget never reads it.
function phrasesOnClipboard() {
  try {
    const data = JSON.parse(Pasteboard.pasteString() || '');
    return Array.isArray(data.languages) && Array.isArray(data.phrases);
  } catch (error) {
    return false;
  }
}

async function takeUpdate() {
  const alert = new Alert();
  try {
    const data = JSON.parse(Pasteboard.pasteString() || '');
    if (!Array.isArray(data.languages) || !Array.isArray(data.phrases)) throw new Error('not phrases');
    const files = FileManager.local();
    const path = files.joinPath(files.documentsDirectory(), 'languages-backup-from-app.json');
    files.writeString(path, JSON.stringify(data));
    // Kept separately, so a backup saved later doesn't reset your choices.
    if (data.settings) files.writeString(settingsFile, JSON.stringify(data.settings));
    Pasteboard.copyString('');
    alert.title = 'Widget updated';
    // Newest first, so the phrase you just added is at the top.
    const names = data.phrases.map((p) => `• ${p.english}`).reverse();
    alert.title = `Widget updated: ${names.length} phrases`;
    alert.message = names.join('\n');
  } catch (error) {
    alert.title = "Couldn't update";
    alert.message = 'Go back to Languages, tap Update widget again, and allow pasting if asked.';
  }
  alert.addAction('OK');
  await alert.presentAlert();
}

/** The front with English only, so you can guess before you tap. */
function drawFront(widget, phrase) {
  const add = (text, font, color) => {
    const label = widget.addText(text);
    label.font = font;
    label.textColor = color;
    label.minimumScaleFactor = 0.5;
    label.centerAlignText();
  };
  widget.addSpacer();
  add(phrase.english, Font.boldSystemFont(26 * SCALE), INK);
  if (phrase.meaning) {
    widget.addSpacer(8);
    add(phrase.meaning, Font.systemFont(13 * SCALE), MUTED);
  }
  widget.addSpacer();
  add('Tap for the translation', Font.systemFont(11 * SCALE), ACCENT);
}

async function buildWidget() {
  const widget = new ListWidget();
  widget.backgroundColor = PAPER;
  widget.setPadding(12, 12, 12, 12);
  let tapped = '';
  try {
    const data = await newestBackup();
    const cards = data ? makeCards(data) : [];
    if (!data) {
      drawMessage(widget, 'No backup yet', 'In Languages, open Settings and tap Update widget.');
    } else if (cards.length === 0) {
      drawMessage(widget, 'No cards yet', 'Add a phrase in Languages, then tap Update widget.');
    } else {
      const wanted = String(args.widgetParameter || '').trim().toLowerCase();
      // A language typed in the widget's "Parameter" box beats the app's setting.
      let only = cards.filter((c) => c.language.name.toLowerCase() === wanted);
      if (!only.length) only = cards.filter((c) => c.language.id === settings.language);
      const card = cardForTurn(only.length ? only : cards, Date.now());
      if (settings.front === 'english') drawFront(widget, card.phrase);
      else drawCard(widget, card);
      tapped = `phrase=${encodeURIComponent(card.phrase.id)}&language=${encodeURIComponent(card.language.id)}`;
      if (config.runsInWidget) local.writeString(lastShown, `${card.phrase.id}/${card.language.id}`);
    }
  } catch (error) {
    drawMessage(widget, "Couldn't read the backup", String(error.message || error));
  }
  // Ask for a redraw when the next turn starts. iPhone has the final say.
  const now = Date.now();
  widget.refreshAfterDate = new Date((turnAt(now) + 1) * turnLength() + zoneOffset(now));
  // A tap runs this script, so the widget needs no "When Interacting" setting.
  const link = URLScheme.forRunningScript();
  widget.url = tapped ? link + (link.includes('?') ? '&' : '?') + tapped : link;
  return widget;
}

if (config.runsInWidget) {
  Script.setWidget(await buildWidget());
} else if ((args.queryParameters || {}).update || (!(args.queryParameters || {}).phrase && phrasesOnClipboard())) {
  await takeUpdate();
} else {
  let shown = false;
  try {
    shown = await showLargeCard();
  } catch (error) {
    const alert = new Alert();
    alert.title = `Couldn't open the card (${VERSION})`;
    alert.message = String(error.message || error);
    alert.addAction('OK');
    await alert.presentAlert();
  }
  if (!shown) await (await buildWidget()).presentMedium();
}
Script.complete();
