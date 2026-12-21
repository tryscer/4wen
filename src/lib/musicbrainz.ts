import type { Song } from './types';

const ENDPOINT = 'https://musicbrainz.org/ws/2/recording';
const RETRY_DELAY_MS = 1500;

type Recording = { id: string; title: string; 'artist-credit'?: { name: string; joinphrase?: string }[] };

const escapeTerm = (term: string) => term.replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, '\\$&');

/** Every word must appear in either the title or the artist, in any order. */
export function buildQuery(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .map((term) => `"${escapeTerm(term)}"`)
    .map((term) => `(recording:${term} OR artist:${term})`)
    .join(' AND ');
}

/** The same song appears once per release, so keep the first of each title and artist. */
export function toSongs(recordings: Recording[]): Song[] {
  const seen = new Set<string>();
  const songs: Song[] = [];
  for (const recording of recordings) {
    const artist = (recording['artist-credit'] ?? []).map((c) => c.name + (c.joinphrase ?? '')).join('');
    const key = `${recording.title}|${artist}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    songs.push({ id: recording.id, title: recording.title, artist: artist || 'Unknown artist' });
  }
  return songs;
}

export async function searchSongs(text: string, signal?: AbortSignal): Promise<Song[]> {
  const url = `${ENDPOINT}?query=${encodeURIComponent(buildQuery(text))}&fmt=json&limit=60`;
  const request = () =>
    fetch(url, { signal, headers: { 'User-Agent': '4wen/0.1 (https://github.com/tryscer/4wen)' } });

  let response = await request();
  if (response.status === 503) {
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    response = await request();
  }
  if (!response.ok) throw new Error(`Song search failed (${response.status})`);
  const data = await response.json();
  return toSongs(data.recordings ?? []).slice(0, 20);
}
