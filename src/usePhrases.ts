import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Phrase } from './phrases';
import { useStored } from './useStored';

const KEY = 'phrases.v1';

async function readPhrases(): Promise<Phrase[]> {
  return JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
}

export function usePhrases() {
  return useStored(KEY, readPhrases);
}
