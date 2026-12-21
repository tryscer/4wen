import { getLocales } from 'expo-localization';
import { Linking, Platform } from 'react-native';

import { findSongLink, searchLink } from './appleMusic';
import type { Song } from './types';

export async function openInAppleMusic(song: Song): Promise<void> {
  const country = (getLocales()[0]?.regionCode ?? 'US').toLowerCase();
  // Browsers block a new tab that opens after a wait, so the web goes straight to a search.
  const link = Platform.OS === 'web' ? searchLink(song, country) : await findSongLink(song, country);
  await Linking.openURL(link);
}
