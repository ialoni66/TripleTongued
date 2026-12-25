import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { TextButton } from '../TextButton';
import { colors } from '../theme';

const LANGUAGES = 'languages.v2';
const PHRASES = 'phrases.v1';

type Data = { languages: unknown[]; phrases: unknown[] };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Refuses anything that would break the app once loaded. */
function parseBackup(text: string): Data | null {
  try {
    const data = JSON.parse(text);
    const languagesOk =
      Array.isArray(data.languages) &&
      data.languages.every((l: unknown) => isObject(l) && typeof l.id === 'string' && typeof l.name === 'string');
    const phrasesOk =
      Array.isArray(data.phrases) &&
      data.phrases.every(
        (p: unknown) =>
          isObject(p) &&
          typeof p.id === 'string' &&
          typeof p.english === 'string' &&
          isObject(p.translations) &&
          Object.values(p.translations).every(
            (t) => isObject(t) && typeof t.text === 'string' && Array.isArray(t.glosses),
          ),
      );
    return languagesOk && phrasesOk ? { languages: data.languages, phrases: data.phrases } : null;
  } catch {
    return null;
  }
}

async function save(): Promise<string> {
  const [languages, phrases] = await Promise.all(
    [LANGUAGES, PHRASES].map(async (key) => JSON.parse((await AsyncStorage.getItem(key)) ?? '[]')),
  );
  const name = `languages-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([JSON.stringify({ languages, phrases })], name, { type: 'application/json' });

  // The share sheet is the reliable way to get a file out of a Home Screen app on iPhone.
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    await navigator.share({ files: [file] });
  } else {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = name;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  return 'Backup made.';
}

export function Backup() {
  const [message, setMessage] = useState('');
  const [waiting, setWaiting] = useState<Data | null>(null);

  const choose = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const data = parseBackup(await file.text());
      setWaiting(data);
      setMessage(data ? '' : "That file isn't a backup from this app.");
    };
    input.click();
  };

  const restore = async () => {
    if (!waiting) return;
    try {
      await AsyncStorage.setItem(PHRASES, JSON.stringify(waiting.phrases));
      await AsyncStorage.setItem(LANGUAGES, JSON.stringify(waiting.languages));
      // Start over so every screen reads the restored data.
      location.reload();
    } catch {
      setMessage("The backup couldn't be restored.");
    }
  };

  return (
    <View>
      <Text style={styles.section}>Backup</Text>
      <View style={styles.card}>
        {waiting ? (
          <>
            <Text style={styles.text}>
              Replace everything here with the backup ({waiting.phrases.length} phrases)?
            </Text>
            <View style={styles.actions}>
              <TextButton label="Cancel" onPress={() => setWaiting(null)} />
              <TextButton label="Replace" danger onPress={restore} />
            </View>
          </>
        ) : (
          <View style={styles.actions}>
            <TextButton
              label="Save backup"
              onPress={() => {
                // Closing the share sheet is not a failure worth reporting.
                save().then(setMessage, (e) => setMessage(e?.name === 'AbortError' ? '' : "The backup couldn't be saved."));
              }}
            />
            <TextButton label="Restore from backup" onPress={choose} />
          </View>
        )}
        {!!message && <Text style={styles.text}>{message}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 13, color: colors.muted, textTransform: 'uppercase', marginTop: 12, marginBottom: 10 },
  card: { backgroundColor: colors.card, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 8 },
  actions: { flexDirection: 'row', gap: 20 },
  text: { fontSize: 15, color: colors.muted, paddingVertical: 8 },
});
