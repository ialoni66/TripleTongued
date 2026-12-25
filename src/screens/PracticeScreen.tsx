import { useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Language, showsPronunciation } from '../languages';
import { isRightToLeft, Phrase, splitWords } from '../phrases';
import { TextButton } from '../TextButton';
import { colors } from '../theme';
import { useFlip } from '../useFlip';

type Props = {
  languages: Language[];
  phrases: Phrase[];
  onAddPhrase: () => void;
  /** Opens the card for correction, at one language if one is showing. */
  onEdit: (request: { phraseId: string; languageId?: string }) => void;
};

export function PracticeScreen({ languages, phrases, onAddPhrase, onEdit }: Props) {
  const [index, setIndex] = useState(0);
  /** 0 is the English side, then one side per language. */
  const [side, setSide] = useState(0);
  const card = useFlip();

  const current = Math.min(index, Math.max(phrases.length - 1, 0));
  const phrase = phrases[current];
  const filled = phrase
    ? languages.filter((l) => phrase.translations[l.id]?.text.trim())
    : [];
  const language = filled[side - 1];
  const translation = language && phrase.translations[language.id];

  const goTo = (next: number) => {
    setIndex((next + phrases.length) % phrases.length);
    setSide(0);
  };

  const flip = () => card.flip(() => (side < filled.length ? setSide(side + 1) : goTo(current + 1)));

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Practice
      </Text>

      {!phrase ? (
        <View style={styles.empty}>
          <Text style={styles.muted}>Add a phrase to get your first card.</Text>
          <TextButton label="Add a phrase" onPress={onAddPhrase} />
        </View>
      ) : (
        <>
          <Text style={styles.muted}>
            Phrase {current + 1} of {phrases.length}
          </Text>
          <Animated.View ref={card.ref} style={card.style}>
            <Pressable style={styles.card} onPress={flip} accessibilityRole="button">
              <Text style={styles.label}>{translation ? language.name : 'Phrase'}</Text>

              {translation ? (
                <>
                  <View style={[styles.words, isRightToLeft(translation.text) && styles.rtl]}>
                    {splitWords(translation.text).map((word, i) => (
                      <View key={i} style={styles.pair}>
                        <Text style={styles.word}>{word}</Text>
                        <Text style={styles.gloss}>{translation.glosses[i]?.trim() || ' '}</Text>
                        {showsPronunciation(language) && (
                          <Text style={styles.sound}>{translation.sounds?.[i]?.trim() || ' '}</Text>
                        )}
                      </View>
                    ))}
                  </View>
                  {!!translation.note?.trim() && <Text style={styles.usage}>{translation.note.trim()}</Text>}
                  <View>
                    <Text style={styles.muted}>{phrase.english}</Text>
                    {!!phrase.meaning?.trim() && <Text style={styles.muted}>{phrase.meaning.trim()}</Text>}
                  </View>
                </>
              ) : (
                <View style={styles.front}>
                  <Text style={styles.english}>{phrase.english}</Text>
                  {!!phrase.meaning?.trim() && <Text style={styles.muted}>{phrase.meaning.trim()}</Text>}
                </View>
              )}

              <Text style={styles.hint}>
                {filled.length === 0
                  ? 'No translations yet'
                  : side < filled.length
                    ? `Tap for ${filled[side].name}`
                    : 'Tap for the next phrase'}
              </Text>
            </Pressable>
          </Animated.View>
          <View style={styles.nav}>
            <TextButton label="Previous" onPress={() => goTo(current - 1)} disabled={phrases.length < 2} />
            <TextButton
              label={translation ? `Edit ${language.name}` : 'Edit card'}
              onPress={() => onEdit({ phraseId: phrase.id, languageId: translation ? language.id : undefined })}
            />
            <TextButton label="Next" onPress={() => goTo(current + 1)} disabled={phrases.length < 2} />
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, flexGrow: 1 },
  title: { fontSize: 34, fontWeight: '700', color: colors.text },
  empty: { backgroundColor: colors.card, borderRadius: 14, padding: 16, gap: 8 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 20,
    minHeight: 340,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  label: { fontSize: 13, color: colors.accent, fontWeight: '700', textTransform: 'uppercase' },
  english: { fontSize: 28, fontWeight: '600', color: colors.text, textAlign: 'center' },
  words: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14, rowGap: 18 },
  rtl: { flexDirection: 'row-reverse' },
  pair: { alignItems: 'center', gap: 4 },
  word: { fontSize: 30, color: colors.text },
  gloss: { fontSize: 14, color: colors.muted },
  sound: { fontSize: 14, color: colors.accent, fontStyle: 'italic' },
  front: { gap: 12 },
  usage: { fontSize: 15, color: colors.text, textAlign: 'center' },
  muted: { fontSize: 15, color: colors.muted, textAlign: 'center' },
  hint: { fontSize: 13, color: colors.muted },
  nav: { flexDirection: 'row', justifyContent: 'space-between' },
});
