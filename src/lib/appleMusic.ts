import type { Song } from './types';

const LOOKUP = 'https://itunes.apple.com/search';
const GIVE_UP_AFTER_MS = 3000;

type Track = { trackName?: string; artistName?: string; trackViewUrl?: string };

const lettersOnly = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const isLatin = (text: string) => /\p{Script=Latin}/u.test(text);

const terms = (song: Song) => encodeURIComponent(`${song.title} ${song.artist}`);

export const searchLink = (song: Song, country: string) =>
  `https://music.apple.com/${country}/search?term=${terms(song)}`;

/**
 * The exact song, or undefined when unsure. Apple often spells Hebrew artists in English,
 * so an artist in a different alphabet is accepted when the title matches.
 */
export function pickTrack(song: Song, tracks: Track[]): string | undefined {
  const sameTitle = tracks.filter((t) => t.trackViewUrl && lettersOnly(t.trackName ?? '') === lettersOnly(song.title));
  const sameArtist = sameTitle.find((t) => lettersOnly(t.artistName ?? '') === lettersOnly(song.artist));
  const otherAlphabet = sameTitle.find((t) => isLatin(t.artistName ?? '') !== isLatin(song.artist));
  return (sameArtist ?? otherAlphabet)?.trackViewUrl;
}

/** A link to the song in Apple Music, or to a search for it when the exact song isn't found quickly. */
export async function findSongLink(song: Song, country: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GIVE_UP_AFTER_MS);
  try {
    const response = await fetch(`${LOOKUP}?term=${terms(song)}&country=${country}&entity=song&limit=10`, {
      signal: controller.signal,
    });
    if (!response.ok) return searchLink(song, country);
    const data = await response.json();
    return pickTrack(song, data.results ?? []) ?? searchLink(song, country);
  } catch {
    return searchLink(song, country);
  } finally {
    clearTimeout(timer);
  }
}
