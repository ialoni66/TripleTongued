import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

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

export function WidgetScript() {
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  // Sends phrases and languages only. The Gemini key is never included.
  const update = () => {
    const data = JSON.stringify({ languages: saved('languages.v2'), phrases: saved('phrases.v1') });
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
        Needs the free Scriptable app, with the script named Languages. After adding phrases, tap Update
        widget.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 13, color: colors.muted, textTransform: 'uppercase', marginTop: 12, marginBottom: 10 },
  card: { backgroundColor: colors.card, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 8 },
  row: { flexDirection: 'row' },
  text: { fontSize: 15, color: colors.muted, paddingVertical: 8 },
  note: { fontSize: 13, color: colors.muted, marginTop: 6 },
});
