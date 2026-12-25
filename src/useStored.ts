import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

/** A list that is loaded once and saved on every change. `read` must not change between renders. */
export function useStored<T>(key: string, read: () => Promise<T[]>) {
  const [items, setItems] = useState<T[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [saveFailed, setSaveFailed] = useState(false);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      setItems(await read());
      setStatus('ready');
    } catch {
      // Stay out of "ready" so nothing gets written over the saved list.
      setStatus('failed');
    }
  }, [read]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (status !== 'ready') return;
    AsyncStorage.setItem(key, JSON.stringify(items)).then(
      () => setSaveFailed(false),
      () => setSaveFailed(true),
    );
  }, [key, items, status]);

  return { items, setItems, status, saveFailed, reload: load };
}
