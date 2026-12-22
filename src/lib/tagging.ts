import { demoSongs } from './demoSongs';
import { hash, seeded } from './theme';
import { bankWords } from './wordbank';
import type { LibraryState, Song, Verdict, WordSet } from './types';

export const MAX_WORD_LENGTH = 20;

/** How many words the fan offers, next to "+ new". */
export const CLOUD_WORDS = 6;
/** How many of those are always your own latest words; the rest change from song to song. */
export const OWN_WORDS = 3;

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
  // Your own words: the ones you've used or added, latest first. The fan fills up from the word bank.
  words: { part: [], moment: [] },
};

/** Starting words older versions put in every library. Converting a saved library drops the ones never used. */
const OLD_STARTERS: Record<WordSet, string[]> = {
  part: ['voice', 'beat', 'lyrics', 'melody', 'chorus', 'guitar', 'mood', 'production'],
  moment: ['driving', 'working', 'cooking', 'running', 'sleeping', 'partying', 'focusing', 'sad'],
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

/**
 * The six words the fan offers for a song: your three latest words, then a mix that
 * changes from song to song, drawn from the rest of your words and the word bank.
 * The same song always gets the same mix, so the fan doesn't reshuffle mid-swipe.
 */
export function cloudWords(state: LibraryState, verdict: Verdict, songId = currentSong(state)?.id ?? ''): string[] {
  const set = VERDICTS[verdict].wordSet;
  const own = state.words[set].slice(0, OWN_WORDS);
  const rest = [...state.words[set].slice(OWN_WORDS), ...bankWords(set)].filter((w, i, all) => !own.includes(w) && all.indexOf(w) === i);
  const random = seeded(hash(songId + set));
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [...own, ...rest].slice(0, CLOUD_WORDS);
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

/** Every word you've answered with in one set. */
function usedWords(state: LibraryState, set: WordSet): Set<string> {
  const used = new Set<string>();
  for (const answers of Object.values(state.answers)) {
    for (const [verdict, a] of Object.entries(answers)) {
      if (a?.word && VERDICTS[verdict as Verdict].wordSet === set) used.add(a.word);
    }
  }
  return used;
}

/**
 * Brings a saved library up to date, keeping everything that's yours: adds any built-in
 * songs it doesn't have, and drops the starting words older versions added that you
 * never answered with (they're all in the word bank, so the fan still offers them).
 */
export function withDeck(state: LibraryState): LibraryState {
  const have = new Set(state.songs.map((song) => song.id));
  const missing = demoSongs.filter((song) => !have.has(song.id));
  const songs = missing.length ? [...state.songs, ...missing] : state.songs;
  const tidy = (set: WordSet) => {
    const used = usedWords(state, set);
    const kept = state.words[set].filter((w) => used.has(w) || !OLD_STARTERS[set].includes(w));
    return kept.length === state.words[set].length ? state.words[set] : kept;
  };
  const words = { part: tidy('part'), moment: tidy('moment') };
  const same = songs === state.songs && words.part === state.words.part && words.moment === state.words.moment;
  return same ? state : { ...state, songs, words };
}

/** Adds words to a set. New ones go to the front, so they show up in the fan straight away. */
export function addWords(state: LibraryState, set: WordSet, added: string[]): LibraryState {
  const fresh = added.filter((w, i) => added.indexOf(w) === i);
  if (fresh.length === 0) return state;
  return { ...state, words: { ...state.words, [set]: [...fresh, ...state.words[set].filter((w) => !fresh.includes(w))] } };
}

/** Removes one of your words. Songs already tagged with it keep it, and a bank word can still come up in the mix. */
export function removeWord(state: LibraryState, set: WordSet, word: string): LibraryState {
  if (!state.words[set].includes(word)) return state;
  return { ...state, words: { ...state.words, [set]: state.words[set].filter((w) => w !== word) } };
}

/**
 * What to offer while typing: your own words first, then the word bank, all starting
 * with what you've typed. Words already in the fan are left out, since you can pick
 * those there. Up to six.
 */
export function suggestions(state: LibraryState, set: WordSet, typed: string, inFan: string[]): string[] {
  const start = typed.trim().toLowerCase();
  const pool = [...state.words[set], ...bankWords(set)];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of pool) {
    if (seen.has(w) || inFan.includes(w) || !w.startsWith(start) || w === start) continue;
    seen.add(w);
    out.push(w);
    if (out.length === 6) break;
  }
  return out;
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
