import type { LibraryState, Song, Verdict, WordSet } from './types';

export const MAX_WORD_LENGTH = 20;

export const VERDICTS: Record<
  Verdict,
  { label: string; question: string; wordSet: WordSet; skips: boolean; done: string }
> = {
  like: { label: 'Like', question: 'What gets me is the…', wordSet: 'part', skips: false, done: 'Liked' },
  dislike: { label: 'Dislike', question: 'What ruins it is the…', wordSet: 'part', skips: true, done: 'Disliked' },
  forWhen: { label: 'For when', question: 'For when I’m…', wordSet: 'moment', skips: false, done: 'Saved for a moment' },
  notNow: { label: 'Not now', question: 'Not when I’m…', wordSet: 'moment', skips: true, done: 'Not now' },
};

export const emptyLibrary: LibraryState = {
  songs: [],
  current: 0,
  answers: {},
  words: { part: ['voice', 'beat', 'lyrics'], moment: ['driving', 'working', 'cooking'] },
};

export function currentSong(state: LibraryState): Song | undefined {
  return state.songs[state.current];
}

export function nextSong(state: LibraryState): LibraryState {
  if (state.songs.length === 0) return state;
  return { ...state, current: (state.current + 1) % state.songs.length };
}

/**
 * Answers for the current song. Tapping an answer that is already set removes it,
 * except "not now", which is a fresh skip every time.
 */
export function tapVerdict(
  state: LibraryState,
  verdict: Verdict,
  at: string,
): { state: LibraryState; removed: boolean } {
  const song = currentSong(state);
  if (!song) return { state, removed: false };

  const answers = { ...state.answers[song.id] };
  const existing = answers[verdict];

  if (existing && verdict !== 'notNow') {
    delete answers[verdict];
    return { state: { ...state, answers: { ...state.answers, [song.id]: answers } }, removed: true };
  }

  if (verdict === 'like') delete answers.dislike;
  if (verdict === 'dislike') delete answers.like;
  answers[verdict] = { ...existing, at, count: (existing?.count ?? 0) + 1 };

  const answered = { ...state, answers: { ...state.answers, [song.id]: answers } };
  return { state: VERDICTS[verdict].skips ? nextSong(answered) : answered, removed: false };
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
  const answer = state.answers[songId]?.[verdict];
  if (!answer) return state;
  const set = VERDICTS[verdict].wordSet;
  return {
    ...state,
    answers: {
      ...state.answers,
      [songId]: { ...state.answers[songId], [verdict]: { ...answer, word } },
    },
    words: { ...state.words, [set]: [word, ...state.words[set].filter((w) => w !== word)] },
  };
}

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function hasSong(state: LibraryState, song: Song): boolean {
  return state.songs.some(
    (s) => s.id === song.id || (sameText(s.title, song.title) && sameText(s.artist, song.artist)),
  );
}

export function addSong(state: LibraryState, song: Song): LibraryState {
  return hasSong(state, song) ? state : { ...state, songs: [...state.songs, song] };
}

export function removeSong(state: LibraryState, songId: string): LibraryState {
  const index = state.songs.findIndex((s) => s.id === songId);
  if (index < 0) return state;
  const songs = state.songs.filter((s) => s.id !== songId);
  const answers = { ...state.answers };
  delete answers[songId];
  const shifted = index < state.current ? state.current - 1 : state.current;
  return { ...state, songs, answers, current: songs.length ? shifted % songs.length : 0 };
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
