import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  addLanguage,
  checkName,
  Language,
  moveLanguage,
  removeLanguage,
  renameLanguage,
  NATIVE_LANGUAGE,
  showsPronunciation,
} from '../languages';
import { Backup } from '../components/Backup';
import { GeminiKey } from '../components/GeminiKey';
import { WidgetScript } from '../components/WidgetScript';
import { TextButton } from '../TextButton';
import { colors } from '../theme';

type Props = {
  languages: Language[];
  onChange: (next: Language[]) => void;
};

/** The one row being renamed or waiting for a remove confirmation. */
type Active = { id: string; mode: 'rename' | 'remove' } | null;

export function SettingsScreen({ languages, onChange }: Props) {
  const [name, setName] = useState('');
  const [draft, setDraft] = useState('');
  const [active, setActive] = useState<Active>(null);

  const addError = checkName(languages, name);
  const renameError = active?.mode === 'rename' ? checkName(languages, draft, active.id) : null;

  const add = () => {
    if (addError) return;
    onChange(addLanguage(languages, name));
    setName('');
  };

  const saveRename = () => {
    if (!active || renameError) return;
    onChange(renameLanguage(languages, active.id, draft));
    setActive(null);
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Text style={styles.title} accessibilityRole="header">
        Settings
      </Text>
      <Text style={styles.muted}>Your native language: {NATIVE_LANGUAGE}</Text>
      <Text style={styles.section}>Add a language</Text>
      <View style={[styles.card, styles.row]}>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          onSubmitEditing={add}
          placeholder="Language name"
          placeholderTextColor={colors.muted}
          accessibilityLabel="New language name"
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
        />
        <TextButton label="Add" onPress={add} disabled={!!addError} />
      </View>
      {addError === 'duplicate' && <Text style={styles.error}>That language is already listed.</Text>}

      <Text style={styles.section}>Your languages</Text>
      {languages.length === 0 && <Text style={styles.muted}>None added yet.</Text>}

      {languages.map((l, index) => {
        const mode = active?.id === l.id ? active.mode : null;

        if (mode === 'rename') {
          return (
            <View key={l.id} style={styles.card}>
              <TextInput
                style={styles.input}
                value={draft}
                onChangeText={setDraft}
                onSubmitEditing={saveRename}
                accessibilityLabel={`New name for ${l.name}`}
                autoCapitalize="words"
                autoCorrect={false}
                autoFocus
                returnKeyType="done"
              />
              {renameError === 'duplicate' && (
                <Text style={styles.error}>That language is already listed.</Text>
              )}
              <View style={styles.actions}>
                <TextButton label="Cancel" onPress={() => setActive(null)} />
                <TextButton label="Save" onPress={saveRename} disabled={!!renameError} />
              </View>
            </View>
          );
        }

        if (mode === 'remove') {
          return (
            <View key={l.id} style={styles.card}>
              <Text style={styles.name}>Remove {l.name}?</Text>
              <Text style={styles.muted}>Its translations on your cards will be lost.</Text>
              <View style={styles.actions}>
                <TextButton label="Cancel" onPress={() => setActive(null)} />
                <TextButton
                  label="Remove"
                  danger
                  onPress={() => {
                    onChange(removeLanguage(languages, l.id));
                    setActive(null);
                  }}
                />
              </View>
            </View>
          );
        }

        return (
          <View key={l.id} style={styles.card}>
            <View style={styles.row}>
              <Text style={[styles.name, styles.fill]}>{l.name}</Text>
              <TextButton
                label="↑"
                accessibilityLabel={`Move ${l.name} up`}
                disabled={index === 0}
                onPress={() => onChange(moveLanguage(languages, l.id, -1))}
              />
              <TextButton
                label="↓"
                accessibilityLabel={`Move ${l.name} down`}
                disabled={index === languages.length - 1}
                onPress={() => onChange(moveLanguage(languages, l.id, 1))}
              />
            </View>
            <View style={styles.actions}>
              <TextButton
                label={`Pronunciation line: ${showsPronunciation(l) ? 'On' : 'Off'}`}
                accessibilityLabel={`Pronunciation line for ${l.name}`}
                onPress={() =>
                  onChange(
                    languages.map((o) =>
                      o.id === l.id ? { ...o, pronunciation: !showsPronunciation(l) } : o,
                    ),
                  )
                }
              />
            </View>
            <View style={styles.actions}>
              <TextButton
                label="Rename"
                accessibilityLabel={`Rename ${l.name}`}
                onPress={() => {
                  setDraft(l.name);
                  setActive({ id: l.id, mode: 'rename' });
                }}
              />
              <TextButton
                label="Remove"
                accessibilityLabel={`Remove ${l.name}`}
                danger
                onPress={() => setActive({ id: l.id, mode: 'remove' })}
              />
            </View>
          </View>
        );
      })}

      <GeminiKey />
      <Backup />
      <WidgetScript languages={languages} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10 },
  title: { fontSize: 34, fontWeight: '700', color: colors.text },
  section: { fontSize: 13, color: colors.muted, textTransform: 'uppercase', marginTop: 12 },
  card: { backgroundColor: colors.card, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center' },
  fill: { flex: 1 },
  actions: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minHeight: 44, fontSize: 17, color: colors.text },
  name: { fontSize: 18, fontWeight: '600', color: colors.text, paddingVertical: 8 },
  muted: { fontSize: 15, color: colors.muted },
  error: { fontSize: 14, color: colors.danger },
});
