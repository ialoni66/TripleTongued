// Languages widget for the Scriptable app.
// Reads the newest backup from the Languages app and shows one card at a time.

const MINUTES_PER_CARD = 15; // The soonest we ask for a new card. iPhone has the final say.
const FILE_PATTERN = /^languages-backup.*\.json$/i;

const INK = Color.dynamic(new Color('#111114'), new Color('#F2F2F7'));
const MUTED = Color.dynamic(new Color('#6B6B73'), new Color('#A0A0A8'));
const ACCENT = Color.dynamic(new Color('#3D5AFE'), new Color('#8C9EFF'));
const PAPER = Color.dynamic(new Color('#FFFFFF'), new Color('#1C1C1E'));

// 1. Find the data. Backups can be in iCloud Drive or on the phone itself.
async function newestBackup() {
  const found = [];
  for (const open of [() => FileManager.iCloud(), () => FileManager.local()]) {
    try {
      const files = open();
      const folder = files.documentsDirectory();
      for (const name of files.listContents(folder)) {
        if (!FILE_PATTERN.test(name)) continue;
        const path = files.joinPath(folder, name);
        found.push({ files, path, date: files.modificationDate(path) });
      }
    } catch (error) {
      // iCloud may be switched off; keep looking in the other place.
    }
  }
  if (found.length === 0) return null;
  const { files, path } = found.sort((a, b) => b.date - a.date)[0];
  if (files.downloadFileFromiCloud) await files.downloadFileFromiCloud(path);
  return JSON.parse(files.readString(path));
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

// 3. Choose by the clock, so the widget doesn't have to remember anything.
const cardForNow = (cards, now) => cards[Math.floor(now / (MINUTES_PER_CARD * 60000)) % cards.length];

// 4. Draw it.
const isRightToLeft = (text) => /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(text);

/** Groups word columns into rows that fit the widget's width. */
function intoRows(columns, limit) {
  const rows = [[]];
  let used = 0;
  for (const column of columns) {
    const width = Math.max(column.word.length * 1.6, column.english.length, column.say.length) + 2;
    if (used + width > limit && rows[rows.length - 1].length) {
      rows.push([]);
      used = 0;
    }
    rows[rows.length - 1].push(column);
    used += width;
  }
  return rows;
}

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

function drawCard(widget, { phrase, language, translation }) {
  line(widget, language.name.toUpperCase(), Font.boldSystemFont(10), ACCENT);
  widget.addSpacer();

  const showSounds = language.pronunciation !== false;
  const columns = translation.text.split(/\s+/).filter(Boolean).map((word, i) => ({
    word,
    english: (translation.glosses[i] || '').trim(),
    say: showSounds ? ((translation.sounds || [])[i] || '').trim() : '',
  }));
  const rtl = isRightToLeft(translation.text);
  const rows = intoRows(columns, 44);
  const small = rows.length > 1;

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
      line(down, column.word, Font.semiboldSystemFont(small ? 17 : 24), INK);
      line(down, column.english || ' ', Font.systemFont(small ? 9 : 12), MUTED);
      if (showSounds) line(down, column.say || ' ', Font.italicSystemFont(small ? 9 : 12), ACCENT);
    });
    across.addSpacer();
    widget.addSpacer(4);
  }

  widget.addSpacer();
  line(widget, phrase.english, Font.systemFont(12), MUTED);
}

async function buildWidget() {
  const widget = new ListWidget();
  widget.backgroundColor = PAPER;
  widget.setPadding(12, 12, 12, 12);
  try {
    const data = await newestBackup();
    const cards = data ? makeCards(data) : [];
    if (!data) {
      drawMessage(widget, 'No backup yet', 'In Languages, tap Save backup and put the file in the Scriptable folder.');
    } else if (cards.length === 0) {
      drawMessage(widget, 'No cards yet', 'Add a phrase in Languages, then save a new backup.');
    } else {
      drawCard(widget, cardForNow(cards, Date.now()));
    }
  } catch (error) {
    drawMessage(widget, "Couldn't read the backup", String(error.message || error));
  }
  widget.refreshAfterDate = new Date(Date.now() + MINUTES_PER_CARD * 60000);
  return widget;
}

const widget = await buildWidget();
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium(); // Lets you preview it inside Scriptable.
Script.complete();
