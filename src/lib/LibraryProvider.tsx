import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { demoSongs } from './demoSongs';
import { emptyLibrary, parseLibrary } from './tagging';
import type { LibraryState } from './types';

const KEY = '4wen:library:v1';
const UNREADABLE_KEY = '4wen:library:unreadable';

const firstLibrary: LibraryState =
  Platform.OS === 'web' ? { ...emptyLibrary, songs: demoSongs } : emptyLibrary;

type Library = {
  state: LibraryState;
  ready: boolean;
  saveFailed: boolean;
  update: (change: (state: LibraryState) => LibraryState) => void;
};

const LibraryContext = createContext<Library | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(firstLibrary);
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw === null) return;
        const saved = parseLibrary(raw);
        if (saved) setState(saved);
        else await AsyncStorage.setItem(UNREADABLE_KEY, raw);
      } catch {
        setSaveFailed(true);
      } finally {
        setReady(true);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!ready || state === firstLibrary) return;
    AsyncStorage.setItem(KEY, JSON.stringify(state)).then(
      () => setSaveFailed(false),
      () => setSaveFailed(true),
    );
  }, [ready, state]);

  const update = useCallback((change: (s: LibraryState) => LibraryState) => setState(change), []);
  const value = useMemo(() => ({ state, ready, saveFailed, update }), [state, ready, saveFailed, update]);

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): Library {
  const library = useContext(LibraryContext);
  if (!library) throw new Error('useLibrary needs a LibraryProvider above it');
  return library;
}
