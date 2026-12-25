import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { readGeminiKey, removeGeminiKey, saveGeminiKey } from '../geminiKey';
import { TextButton } from '../TextButton';
import { colors } from '../theme';

export function GeminiKey() {
  const [saved, setSaved] = useState(false);
  const [draft, setDraft] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    readGeminiKey().then((k) => setSaved(!!k), () => setFailed(true));
  }, []);

  const change = (work: Promise<unknown>, nowSaved: boolean) =>
    work.then(
      () => {
        setSaved(nowSaved);
        setDraft('');
        setFailed(false);
      },
      () => setFailed(true),
    );

  return (
    <View>
      <Text style={styles.section}>Gemini key</Text>
      <View style={styles.card}>
        {saved ? (
          <View style={styles.row}>
            <Text style={[styles.text, styles.fill]}>Key saved on this device.</Text>
            <TextButton label="Remove key" danger onPress={() => change(removeGeminiKey(), false)} />
          </View>
        ) : (
          <View style={styles.row}>
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              placeholder="Paste your key"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Gemini key"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TextButton
              label="Save key"
              disabled={!draft.trim()}
              onPress={() => change(saveGeminiKey(draft.trim()), true)}
            />
          </View>
        )}
        {failed && <Text style={styles.text}>That didn't work. Try again.</Text>}
      </View>
      <Text style={styles.note}>
        Get a free key at aistudio.google.com. On the free tier Google can use and read what you send, so keep
        personal details out of phrases.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 13, color: colors.muted, textTransform: 'uppercase', marginTop: 12, marginBottom: 10 },
  card: { backgroundColor: colors.card, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fill: { flex: 1 },
  input: { flex: 1, minHeight: 44, minWidth: 0, fontSize: 17, color: colors.text },
  text: { fontSize: 15, color: colors.text },
  note: { fontSize: 13, color: colors.muted, marginTop: 6 },
});
