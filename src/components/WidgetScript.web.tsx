import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Language } from '../languages';

import { TextButton } from '../TextButton';
import { colors } from '../theme';

async function scriptText() {
  // The server lets files be reused for an hour; the script must always be the newest.
  const response = await fetch('/LanguagesWidget.js', { cache: 'no-store' });
  if (!response.ok) throw new Error('not found');
  return new Blob([await response.text()], { type: 'text/plain' });
}

// The script in Scriptable has to be named "Languages" for this link to find it.
const UPDATE_LINK = 'scriptable:///run/Languages?update=1';

const saved = (key: string) => JSON.parse(localStorage.getItem(key) ?? '[]');

const SETTINGS_KEY = 'widget.settings';
const DEFAULTS = { language: 'random', order: 'inOrder', minutes: '15', front: 'translation' };
type Settings = typeof DEFAULTS;

const savedSettings = (): Settings => ({
  ...DEFAULTS,
  ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}'),
});

function Choice({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: [value: string, label: string][];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.choice}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.options}>
        {options.map(([id, label]) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityState={{ selected: id === value }}
            aria-pressed={id === value}
            accessibilityLabel={`${title}: ${label}`}
            onPress={() => onChange(id)}
            style={[styles.option, id === value && styles.chosen]}>
            <Text style={[styles.optionText, id === value && styles.chosenText]}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function WidgetScript({ languages }: { languages: Language[] }) {
  const [settings, setSettings] = useState(savedSettings);
  const change = (part: Partial<Settings>) => {
    const next = { ...settings, ...part };
    setSettings(next);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    setMessage('Tap Update widget to send this to your widget.');
  };
  // A language that has since been removed counts as random.
  const language = [...languages.map((l) => l.id), 'turns'].includes(settings.language)
    ? settings.language
    : 'random';
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  // Sends phrases and languages only. The Gemini key is never included.
  const update = () => {
    const data = JSON.stringify({
      languages,
      phrases: saved('phrases.v1'),
      settings: { ...settings, language, minutes: Number(settings.minutes) },
    });
    navigator.clipboard.writeText(data).then(
      () => {
        setSent(true);
        setMessage('Phrases copied. If Scriptable did not open, tap Open Scriptable.');
        location.href = UPDATE_LINK;
      },
      () => setMessage("The phrases couldn't be copied."),
    );
  };

  const copy = () => {
    // iPhone only allows copying straight from the tap, so the download is handed over unfinished.
    const item = new ClipboardItem({ 'text/plain': scriptText() });
    navigator.clipboard.write([item]).then(
      () => setMessage('Copied. In Scriptable, tap +, paste, and name it Languages.'),
      () => setMessage("The script couldn't be copied."),
    );
  };

  return (
    <View>
      <Text style={styles.section}>Home Screen widget</Text>
      <View style={styles.card}>
        <Choice
          title="Language shown"
          value={language}
          onChange={(value) => change({ language: value })}
          options={[
            ['random', 'Random'],
            ['turns', 'Take turns'],
            ...languages.map((l): [string, string] => [l.id, l.name]),
          ]}
        />
        <Choice
          title="Phrase order"
          value={settings.order}
          onChange={(order) => change({ order })}
          options={[
            ['inOrder', 'In order'],
            ['shuffled', 'Shuffled'],
          ]}
        />
        <Choice
          title="Change every"
          value={settings.minutes}
          onChange={(minutes) => change({ minutes })}
          options={[
            ['15', '15 min'],
            ['30', '30 min'],
            ['60', '1 hour'],
            ['1440', 'Day'],
          ]}
        />
        <Choice
          title="Front of widget"
          value={settings.front}
          onChange={(front) => change({ front })}
          options={[
            ['translation', 'Translation'],
            ['english', 'English only'],
          ]}
        />
        <View style={styles.row}>
          <TextButton label="Update widget" onPress={update} />
        </View>
        {sent && (
          <View style={styles.row}>
            <TextButton label="Open Scriptable" onPress={() => (location.href = UPDATE_LINK)} />
          </View>
        )}
        <View style={styles.row}>
          <TextButton label="Copy widget script" onPress={copy} />
        </View>
        {!!message && <Text style={styles.text}>{message}</Text>}
      </View>
      <Text style={styles.note}>
        Needs the free Scriptable app, with the script named Languages. After adding phrases or changing
        these choices, tap Update widget.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 13, color: colors.muted, textTransform: 'uppercase', marginTop: 12, marginBottom: 10 },
  card: { backgroundColor: colors.card, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 8 },
  row: { flexDirection: 'row' },
  choice: { paddingVertical: 8 },
  title: { fontSize: 15, color: colors.text, marginBottom: 8 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  chosen: { backgroundColor: colors.accent },
  optionText: { fontSize: 15, color: colors.accent },
  chosenText: { color: colors.card },
  text: { fontSize: 15, color: colors.muted, paddingVertical: 8 },
  note: { fontSize: 13, color: colors.muted, marginTop: 6 },
});
