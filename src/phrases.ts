export type Translation = {
  /** The full phrase in the language's own script. */
  text: string;
  /** The English match for each word of the phrase, in the same order. */
  glosses: string[];
  /** How to say each word, written in English letters. */
  sounds?: string[];
  /** When to say it, if the expression isn't a straight match. */
  note?: string;
};

export type Phrase = {
  id: string;
  /** The phrase as typed, in any language. The name is kept so saved cards still load. */
  english: string;
  /** What it means or when it's said, in plain English. */
  meaning?: string;
  /** Keyed by language id. */
  translations: Record<string, Translation>;
};

export const splitWords = (text: string) => text.split(/\s+/).filter(Boolean);

/** Arabic and Hebrew script reads right to left. */
export const isRightToLeft = (text: string) => /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(text);

/** Keeps the notes under each word (English match, pronunciation) with it when the phrase is edited. */
export function realignNotes(oldText: string, notes: string[], newText: string): string[] {
  const before = splitWords(oldText);
  const after = splitWords(newText);
  const used = new Set<number>();
  const matches = after.map((word) => {
    const at = before.findIndex((w, i) => w === word && !used.has(i));
    if (at >= 0) used.add(at);
    return at;
  });
  return after.map((_, i) => {
    if (matches[i] >= 0) return notes[matches[i]] ?? '';
    // A word changed in place keeps its match, so fixing a typo loses nothing.
    return before.length === after.length && !used.has(i) ? (notes[i] ?? '') : '';
  });
}

export const newPhrase = (): Phrase => ({
  id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  english: '',
  translations: {},
});
