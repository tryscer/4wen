import { Platform, Share } from 'react-native';

import type { LibraryState } from './types';

export async function exportLibrary({ songs, answers, words }: LibraryState): Promise<void> {
  const text = JSON.stringify(
    { songs: songs.map((song) => ({ ...song, answers: answers[song.id] ?? {} })), words },
    null,
    2,
  );
  if (Platform.OS !== 'web') {
    await Share.share({ message: text });
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = '4wen-tags.json';
  link.click();
  URL.revokeObjectURL(url);
}
