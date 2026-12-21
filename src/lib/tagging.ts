import { demoSongs } from './demoSongs';
import type { LibraryState, Song, Verdict, WordSet } from './types';

export const MAX_WORD_LENGTH = 20;

/** How many of your recent words the cloud offers, next to "new word". */
export const CLOUD_WORDS = 4;

export const VERDICTS: Record<Verdict, { label: string; question: string; wordSet: WordSet; done: string }> = {
  like: { label: 'Like', question: 'What gets me is the…', wordSet: 'part', done: 'Liked' },
  dislike: { label: 'Dislike', question: 'What ruins it is the…', wordSet: 'part', done: 'Disliked' },
  forWhen: { label: 'For when', question: 'For when I’m…', wordSet: 'moment', done: 'Saved for a moment' },
  notNow: { label: 'Not now', question: 'Not when I’m…', wordSet: 'moment', done: 'Not now' },
};

export const firstLibrary: LibraryState = {
  songs: demoSongs,
  current: 0,
  answers: {},
  words: {
    part: ['voice', 'beat', 'lyrics', 'melody'],
    moment: ['driving', 'working', 'cooking', 'running'],
  },
};

export function currentSong(state: LibraryState): Song | undefined {
  return state.songs[state.current];
}

export function upcomingSong(state: LibraryState): Song | undefined {
  if (state.songs.length < 2) return undefined;
  return state.songs[(state.current + 1) % state.songs.length];
}

export function nextSong(state: LibraryState): LibraryState {
  if (state.songs.length === 0) return state;
  return { ...state, current: (state.current + 1) % state.songs.length };
}

export function cloudWords(state: LibraryState, verdict: Verdict): string[] {
  return state.words[VERDICTS[verdict].wordSet].slice(0, CLOUD_WORDS);
}

/**
 * Answers the current song and moves on. Like and dislike replace each other.
 * Answering the same way again counts it again and keeps the old word unless a new one is given.
 */
export function answer(state: LibraryState, verdict: Verdict, at: string, word?: string): LibraryState {
  const song = currentSong(state);
  if (!song) return state;
  const answers = { ...state.answers[song.id] };
  const existing = answers[verdict];
  if (verdict === 'like') delete answers.dislike;
  if (verdict === 'dislike') delete answers.like;
  answers[verdict] = { word: existing?.word, at, count: (existing?.count ?? 0) + 1 };
  const answered = nextSong({ ...state, answers: { ...state.answers, [song.id]: answers } });
  return word ? setReason(answered, song.id, verdict, word) : answered;
}

export type WordCheck = { ok: true; word: string } | { ok: false; problem: string };

export function checkWord(input: string): WordCheck {
  const word = input.trim().toLowerCase();
  if (!word) return { ok: false, problem: 'Enter a word first' };
  if (/\s/.test(word)) return { ok: false, problem: 'One word only' };
  if (word.length > MAX_WORD_LENGTH) return { ok: false, problem: 'That word is too long' };
  return { ok: true, word };
}

/** Records why. The word moves to the front, so it is offered first next time. */
export function setReason(state: LibraryState, songId: string, verdict: Verdict, word: string): LibraryState {
  const existing = state.answers[songId]?.[verdict];
  if (!existing) return state;
  const set = VERDICTS[verdict].wordSet;
  return {
    ...state,
    answers: { ...state.answers, [songId]: { ...state.answers[songId], [verdict]: { ...existing, word } } },
    words: { ...state.words, [set]: [word, ...state.words[set].filter((w) => w !== word)] },
  };
}

const PHRASES: Record<Verdict, [string, string]> = {
  like: ['Like', 'Like, for the '],
  dislike: ['Dislike', 'Dislike, because of the '],
  forWhen: ['For a moment', 'For when I’m '],
  notNow: ['Not now', 'Not when I’m '],
};

export function describe(verdict: Verdict, word?: string): string {
  const [plain, withWord] = PHRASES[verdict];
  return word ? withWord + word : plain;
}

/** Adds any built-in songs a saved library doesn't have yet, keeping everything in it. */
export function withDeck(state: LibraryState): LibraryState {
  const have = new Set(state.songs.map((song) => song.id));
  const missing = demoSongs.filter((song) => !have.has(song.id));
  return missing.length ? { ...state, songs: [...state.songs, ...missing] } : state;
}

/** Reads saved data, returning undefined when it is not a library we understand. */
export function parseLibrary(raw: string): LibraryState | undefined {
  try {
    const data = JSON.parse(raw);
    const valid =
      Array.isArray(data?.songs) &&
      typeof data.current === 'number' &&
      data.answers && typeof data.answers === 'object' &&
      Array.isArray(data.words?.part) &&
      Array.isArray(data.words?.moment);
    if (!valid) return undefined;
    return { ...data, current: data.songs[data.current] ? data.current : 0 };
  } catch {
    return undefined;
  }
}
