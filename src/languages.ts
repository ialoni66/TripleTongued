export type Language = {
  /** Stays the same across renames, so phrases can point at it later. */
  id: string;
  name: string;
  /** Whether cards show how to say each word. Unset means the starting choice below. */
  pronunciation?: boolean;
};

/** Every language has the pronunciation line unless it is turned off in Settings. */
export const showsPronunciation = (l: Language) => l.pronunciation ?? true;

/** The language you already speak, used as the reference for the others. */
export const NATIVE_LANGUAGE = 'English';

/** What the app starts with. You can change the list in Settings. */
export const STARTING_LANGUAGES: Language[] = [
  { id: 'ar', name: 'Arabic' },
  { id: 'ru', name: 'Russian' },
  { id: 'es', name: 'Spanish' },
  { id: 'pl', name: 'Polish' },
  { id: 'ja', name: 'Japanese' },
];

export type NameError = 'empty' | 'duplicate';

const tidy = (name: string) => name.trim().replace(/\s+/g, ' ');

export function checkName(list: Language[], name: string, ignoreId?: string): NameError | null {
  const wanted = tidy(name).toLocaleLowerCase();
  if (!wanted) return 'empty';
  const taken = list.some((l) => l.id !== ignoreId && l.name.toLocaleLowerCase() === wanted);
  return taken ? 'duplicate' : null;
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function addLanguage(list: Language[], name: string): Language[] {
  if (checkName(list, name)) return list;
  return [...list, { id: newId(), name: tidy(name) }];
}

export function renameLanguage(list: Language[], id: string, name: string): Language[] {
  if (checkName(list, name, id)) return list;
  return list.map((l) => (l.id === id ? { ...l, name: tidy(name) } : l));
}

export function removeLanguage(list: Language[], id: string): Language[] {
  return list.filter((l) => l.id !== id);
}

/** Moves a language one place up (-1) or down (1). */
export function moveLanguage(list: Language[], id: string, step: -1 | 1): Language[] {
  const from = list.findIndex((l) => l.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
