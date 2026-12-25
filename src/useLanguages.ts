import AsyncStorage from '@react-native-async-storage/async-storage';

import { Language, STARTING_LANGUAGES } from './languages';
import { useStored } from './useStored';

const KEY = 'languages.v2';
/** Where the first version of the app saved, when it started with no languages. */
const OLD_KEY = 'languages.v1';

async function readLanguages(): Promise<Language[]> {
  const saved = await AsyncStorage.getItem(KEY);
  if (saved) return JSON.parse(saved);
  const old: Language[] = JSON.parse((await AsyncStorage.getItem(OLD_KEY)) ?? '[]');
  return old.length > 0 ? old : STARTING_LANGUAGES;
}

export function useLanguages() {
  return useStored(KEY, readLanguages);
}
