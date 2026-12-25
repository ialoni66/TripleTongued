import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Language, showsPronunciation } from '../languages';
import { MAX_PHRASE_LENGTH, translate } from '../gemini';
import { readGeminiKey } from '../geminiKey';
import { isRightToLeft, newPhrase, Phrase, realignNotes, splitWords } from '../phrases';
import { TextButton } from '../TextButton';
import { colors } from '../theme';

type Props = {
  languages: Language[];
  phrases: Phrase[];
  onChange: (next: Phrase[]) => void;
  /** Set when a card asked to be corrected. */
  request: { phraseId: string; languageId?: string } | null;
  onRequestDone: () => void;
  onReturn: () => void;
};

export function PhrasesScreen({ languages, phrases, onChange, request, onRequestDone, onReturn }: Props) {
  const [draft, setDraft] = useState<Phrase | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [filling, setFilling] = useState(false);
  const [note, setNotice] = useState('');

  const open = (phrase: Phrase) => {
    setNotice('');
    setDraft(phrase);
  };

  // Only fills languages still empty, so nothing you typed is replaced.
  const fill = async () => {
    if (!draft) return;
    const english = draft.english.trim();
    const empty = shown.filter((l) => !draft.translations[l.id]?.text.trim());
    if (!english) return;
    if (empty.length === 0) return setNotice('Every language is already filled in.');
    setFilling(true);
    setNotice('');
    try {
      const key = await readGeminiKey();
      if (!key) throw new Error('Add your Gemini key in Settings first.');
      const { meaning, translations: found } = await translate(key, english, empty);
      setDraft((now) => {
        // Ignore an answer for a phrase that has since been closed or reworded.
        if (!now || now.id !== draft.id || now.english.trim() !== english) return now;
        const translations = { ...now.translations };
        for (const [id, t] of Object.entries(found)) {
          if (!translations[id]?.text.trim()) translations[id] = t;
        }
        return { ...now, translations, meaning: now.meaning?.trim() ? now.meaning : meaning };
      });
      const missed = empty.filter((l) => !found[l.id]).map((l) => l.name);
      setNotice(
        missed.length ? `Nothing came back for ${missed.join(', ')}.` : 'Filled in. Check each word before saving.',
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Couldn't fill in the phrase.");
    } finally {
      setFilling(false);
    }
  };

  /** The one language being corrected, when the editor was opened from a card. */
  const [only, setOnly] = useState<string | undefined>();
  const [fromCard, setFromCard] = useState(false);

  useEffect(() => {
    if (!request) return;
    const phrase = phrases.find((p) => p.id === request.phraseId);
    // A half-typed phrase is never thrown away to open another one.
    if (draft && draft.id !== request.phraseId) {
      setNotice('Save or cancel this phrase first, then edit the card.');
    } else if (phrase) {
      if (!draft) open(phrase);
      setOnly(request.languageId);
      setFromCard(true);
    }
    onRequestDone();
  }, [request]);

  const close = () => {
    setDraft(null);
    setOnly(undefined);
    setFromCard(false);
    if (fromCard) onReturn();
  };

  const shown = only ? languages.filter((l) => l.id === only) : languages;

  const save = () => {
    if (!draft || !draft.english.trim()) return;
    const saved = { ...draft, english: draft.english.trim() };
    const exists = phrases.some((p) => p.id === saved.id);
    onChange(exists ? phrases.map((p) => (p.id === saved.id ? saved : p)) : [...phrases, saved]);
    close();
  };

  const setText = (languageId: string, text: string) => {
    if (!draft) return;
    const old = draft.translations[languageId] ?? { text: '', glosses: [] };
    const next = {
      ...old,
      text,
      glosses: realignNotes(old.text, old.glosses, text),
      sounds: realignNotes(old.text, old.sounds ?? [], text),
    };
    setDraft({ ...draft, translations: { ...draft.translations, [languageId]: next } });
  };

  const setUsage = (languageId: string, note: string) => {
    if (!draft) return;
    const old = draft.translations[languageId] ?? { text: '', glosses: [] };
    setDraft({ ...draft, translations: { ...draft.translations, [languageId]: { ...old, note } } });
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
          <Text style={styles.section}>Phrase, in any language</Text>
          <View style={styles.card}>
            <TextInput
              style={[styles.input, isRightToLeft(draft.english) && styles.rtlText]}
              value={draft.english}
              onChangeText={(english) => setDraft({ ...draft, english })}
              placeholder="Where is the station?"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Phrase"
              maxLength={MAX_PHRASE_LENGTH}
            />
          </View>
          <Text style={styles.section}>Meaning (optional)</Text>
          <View style={styles.card}>
            <TextInput
              style={styles.input}
              value={draft.meaning ?? ''}
              onChangeText={(meaning) => setDraft({ ...draft, meaning })}
              placeholder="When you'd say it"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Meaning"
              multiline
            />
          </View>
          <TextButton
            label={filling ? 'Filling in…' : 'Fill in with Gemini'}
            onPress={fill}
            disabled={filling || !draft.english.trim()}
          />
          {!!note && <Text style={styles.muted}>{note}</Text>}
          <Text style={styles.muted}>
            Put a space between words, also in Japanese, so each one can have its English match.
          </Text>

          {shown.map((l) => {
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
                  <TextInput
                    style={styles.usage}
                    value={t?.note ?? ''}
                    onChangeText={(note) => setUsage(l.id, note)}
                    placeholder="Usage note (optional)"
                    placeholderTextColor={colors.muted}
                    accessibilityLabel={`Usage note for ${l.name}`}
                    multiline
                  />
                </View>
              </View>
            );
          })}

          {only && <TextButton label="Show all languages" onPress={() => setOnly(undefined)} />}
          <View style={styles.actions}>
            <TextButton label="Cancel" onPress={close} />
            <TextButton label="Save phrase" onPress={save} disabled={!draft.english.trim()} />
          </View>
        </>
      ) : (
        <>
          <View style={styles.card}>
            <TextButton label="Add a phrase" onPress={() => open(newPhrase())} />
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
                        onPress={() => open(p)}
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
  usage: { minHeight: 44, fontSize: 16, color: colors.text, paddingTop: 10 },
  name: { fontSize: 18, fontWeight: '600', color: colors.text, paddingTop: 8 },
  muted: { fontSize: 14, color: colors.muted },
  actions: { flexDirection: 'row', gap: 16 },
});
