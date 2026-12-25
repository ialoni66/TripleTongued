import AsyncStorage from '@react-native-async-storage/async-storage';

/** Kept apart from languages and phrases so a backup file never contains it. */
const KEY = 'gemini.key';

export const readGeminiKey = () => AsyncStorage.getItem(KEY);
export const saveGeminiKey = (value: string) => AsyncStorage.setItem(KEY, value);
export const removeGeminiKey = () => AsyncStorage.removeItem(KEY);
