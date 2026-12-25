import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Language, showsPronunciation } from '../languages';
import { isRightToLeft, newPhrase, Phrase, realignNotes, splitWords } from '../phrases';
import { TextButton } from '../TextButton';
import { colors } from '../theme';

type Props = {
  languages: Language[];
  phrases: Phrase[];
  onChange: (next: Phrase[]) => void;
};

export function PhrasesScreen({ languages, phrases, onChange }: Props) {
  const [draft, setDraft] = useState<Phrase | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const save = () => {
    if (!draft || !draft.english.trim()) return;
    const saved = { ...draft, english: draft.english.trim() };
    const exists = phrases.some((p) => p.id === saved.id);
    onChange(exists ? phrases.map((p) => (p.id === saved.id ? saved : p)) : [...phrases, saved]);
    setDraft(null);
  };

  const setText = (languageId: string, text: string) => {
    if (!draft) return;
    const old = draft.translations[languageId] ?? { text: '', glosses: [] };
    const next = {
      text,
      glosses: realignNotes(old.text, old.glosses, text),
      sounds: realignNotes(old.text, old.sounds ?? [], text),
    };
    setDraft({ ...draft, translations: { ...draft.translations, [languageId]: next } });
  };

  const setNote = (languageId: string, key: 'glosses' | 'sounds', index: number, value: string) => {
    if (!draft) return;
    const old = draft.translations[languageId];
    const notes = splitWords(old.text).map((_, i) => (i === index ? value : (old[key]?.[i] ?? '')));
    setDraft({
      ...draft,
      translations: { ...draft.translations, [languageId]: { ...old, [key]: notes } },
    });
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Text style={styles.title} accessibilityRole="header">
        Phrases
      </Text>

      {draft ? (
        <>
          <Text style={styles.section}>Phrase in English</Text>
          <View style={styles.card}>
            <TextInput
              style={styles.input}
              value={draft.english}
              onChangeText={(english) => setDraft({ ...draft, english })}
              placeholder="Where is the station?"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Phrase in English"
            />
          </View>
          <Text style={styles.muted}>
            Put a space between words, also in Japanese, so each one can have its English match.
          </Text>

          {languages.map((l) => {
            const t = draft.translations[l.id];
            const words = splitWords(t?.text ?? '');
            const rtl = isRightToLeft(t?.text ?? '');
            return (
              <View key={l.id}>
                <Text style={styles.section}>{l.name}</Text>
                <View style={styles.card}>
                  <TextInput
                    style={[styles.input, rtl && styles.rtlText]}
                    value={t?.text ?? ''}
                    onChangeText={(text) => setText(l.id, text)}
                    placeholder={`Full phrase in ${l.name}`}
                    placeholderTextColor={colors.muted}
                    accessibilityLabel={`Phrase in ${l.name}`}
                    autoCorrect={false}
                    autoCapitalize="none"
                  />
                  {words.map((word, i) => (
                    <View key={i} style={styles.pair}>
                      <Text style={styles.word}>{word}</Text>
                      <TextInput
                        style={styles.gloss}
                        value={t?.glosses[i] ?? ''}
                        onChangeText={(value) => setNote(l.id, 'glosses', i, value)}
                        placeholder="English word"
                        placeholderTextColor={colors.muted}
                        accessibilityLabel={`English for ${l.name} word ${i + 1}`}
                        autoCapitalize="none"
                      />
                      {showsPronunciation(l) && (
                        <TextInput
                          style={styles.gloss}
                          value={t?.sounds?.[i] ?? ''}
                          onChangeText={(value) => setNote(l.id, 'sounds', i, value)}
                          placeholder="Say it"
                          placeholderTextColor={colors.muted}
                          accessibilityLabel={`Pronunciation of ${l.name} word ${i + 1}`}
                          autoCapitalize="none"
                          autoCorrect={false}
                        />
                      )}
                    </View>
                  ))}
                </View>
              </View>
            );
          })}

          <View style={styles.actions}>
            <TextButton label="Cancel" onPress={() => setDraft(null)} />
            <TextButton label="Save phrase" onPress={save} disabled={!draft.english.trim()} />
          </View>
        </>
      ) : (
        <>
          <View style={styles.card}>
            <TextButton label="Add a phrase" onPress={() => setDraft(newPhrase())} />
          </View>
          {phrases.map((p) => {
            const done = languages.filter((l) => p.translations[l.id]?.text.trim()).length;
            return (
              <View key={p.id} style={styles.card}>
                <Text style={styles.name}>
                  {removing === p.id ? `Delete "${p.english}"?` : p.english}
                </Text>
                <Text style={styles.muted}>
                  {done} of {languages.length} languages filled in
                </Text>
                <View style={styles.actions}>
                  {removing === p.id ? (
                    <>
                      <TextButton label="Cancel" onPress={() => setRemoving(null)} />
                      <TextButton
                        label="Delete"
                        danger
                        onPress={() => {
                          onChange(phrases.filter((other) => other.id !== p.id));
                          setRemoving(null);
                        }}
                      />
                    </>
                  ) : (
                    <>
                      <TextButton
                        label="Edit"
                        accessibilityLabel={`Edit ${p.english}`}
                        onPress={() => setDraft(p)}
                      />
                      <TextButton
                        label="Delete"
                        accessibilityLabel={`Delete ${p.english}`}
                        danger
                        onPress={() => setRemoving(p.id)}
                      />
                    </>
                  )}
                </View>
              </View>
            );
          })}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10 },
  title: { fontSize: 34, fontWeight: '700', color: colors.text },
  section: { fontSize: 13, color: colors.muted, textTransform: 'uppercase', marginVertical: 6 },
  card: { backgroundColor: colors.card, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 8 },
  input: { minHeight: 44, fontSize: 18, color: colors.text },
  rtlText: { textAlign: 'right', writingDirection: 'rtl' },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  word: { flex: 1, fontSize: 18, color: colors.text },
  gloss: {
    flex: 1,
    minHeight: 40,
    fontSize: 16,
    color: colors.text,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  name: { fontSize: 18, fontWeight: '600', color: colors.text, paddingTop: 8 },
  muted: { fontSize: 14, color: colors.muted },
  actions: { flexDirection: 'row', gap: 16 },
});
