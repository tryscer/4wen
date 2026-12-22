import { addWords, removeWord, STARTERS, suggestions, withDeck, answer, checkWord, cloudWords, currentSong, describe as phrase, firstLibrary, parseLibrary, setReason, upcomingSong } from '../tagging';
import type { LibraryState } from '../types';

const AT = '2026-12-22T10:00:00.000Z';
const songs = ['a', 'b', 'c'].map((id) => ({ id, title: `Song ${id}`, artist: 'Someone' }));
const library: LibraryState = { ...firstLibrary, songs };

describe('answering', () => {
  it('moves on after every answer', () => {
    for (const verdict of ['like', 'dislike', 'forWhen', 'notNow'] as const) {
      expect(currentSong(answer(library, verdict, AT))?.id).toBe('b');
    }
  });

  it('wraps to the first song after the last', () => {
    expect(currentSong(answer({ ...library, current: 2 }, 'like', AT))?.id).toBe('a');
    expect(upcomingSong({ ...library, current: 2 })?.id).toBe('a');
  });

  it('saves the word with the answer and offers it first next time', () => {
    const state = answer(library, 'like', AT, 'guitar');
    expect(state.answers.a.like).toMatchObject({ word: 'guitar', count: 1 });
    expect(cloudWords(state, 'dislike')[0]).toBe('guitar');
    expect(cloudWords(state, 'forWhen')).toEqual(firstLibrary.words.moment.slice(0, 6));
  });

  it('offers six words at most', () => {
    expect(cloudWords(library, 'like')).toHaveLength(6);
    expect(cloudWords({ ...library, words: { ...library.words, part: ['a', 'b'] } }, 'like')).toEqual(['a', 'b']);
  });

  it('lets one song have a like and a moment, but not a like and a dislike', () => {
    let state = answer(library, 'like', AT);
    state = answer({ ...state, current: 0 }, 'forWhen', AT);
    expect(Object.keys(state.answers.a)).toEqual(['like', 'forWhen']);
    state = answer({ ...state, current: 0 }, 'dislike', AT);
    expect(Object.keys(state.answers.a)).toEqual(['forWhen', 'dislike']);
  });

  it('counts a repeat and keeps the old word when no new one is given', () => {
    let state = answer(library, 'notNow', AT, 'working');
    state = answer({ ...state, current: 0 }, 'notNow', AT);
    expect(state.answers.a.notNow).toMatchObject({ count: 2, word: 'working' });
  });

  it('does nothing with no songs', () => {
    const empty = { ...library, songs: [] };
    expect(answer(empty, 'like', AT)).toBe(empty);
  });
});

describe('typed words', () => {
  it('adds a word to a song that was already answered', () => {
    const state = setReason(answer(library, 'dislike', AT), 'a', 'dislike', 'chorus');
    expect(state.answers.a.dislike?.word).toBe('chorus');
    expect(state.words.part[0]).toBe('chorus');
  });

  it('ignores a word for an answer that was undone', () => {
    expect(setReason(library, 'a', 'like', 'voice')).toBe(library);
  });

  it('accepts one word in Hebrew or English', () => {
    expect(checkWord('  Voice ')).toEqual({ ok: true, word: 'voice' });
    expect(checkWord('נהיגה')).toEqual({ ok: true, word: 'נהיגה' });
    expect(checkWord('')).toMatchObject({ ok: false });
    expect(checkWord('two words')).toMatchObject({ ok: false });
    expect(checkWord('x'.repeat(21))).toMatchObject({ ok: false });
  });

  it('reads back as a sentence', () => {
    expect(phrase('like', 'voice')).toBe('Like, for the voice');
    expect(phrase('notNow')).toBe('Not now');
  });
});

describe('your words', () => {
  it('adds new words at the front, once each', () => {
    const state = addWords(library, 'part', ['bass', 'voice', 'bass']);
    expect(state.words.part.slice(0, 3)).toEqual(['bass', 'voice', 'beat']);
    expect(state.words.part.filter((w) => w === 'voice')).toHaveLength(1);
    expect(addWords(library, 'part', [])).toBe(library);
  });

  it('removes a word from the fan but not from songs tagged with it', () => {
    let state = answer(library, 'like', AT, 'voice');
    state = removeWord(state, 'part', 'voice');
    expect(state.words.part).not.toContain('voice');
    expect(state.answers.a.like?.word).toBe('voice');
    expect(removeWord(state, 'part', 'nothing')).toBe(state);
  });

  it('suggests your own words first, then starters, matching what was typed', () => {
    const state = addWords(library, 'part', ['bassline']);
    const inFan = cloudWords(state, 'like');
    expect(suggestions(state, 'part', 'bas', [])).toEqual(['bassline', 'bass']);
    expect(suggestions(state, 'part', '', inFan)).not.toContain('bassline');
    expect(suggestions(state, 'part', '', inFan)).toHaveLength(6);
    expect(suggestions(state, 'part', 'bass', [])).toEqual(['bassline']);
    expect(STARTERS.moment.every((w) => !w.includes(' '))).toBe(true);
  });
});

describe('the deck', () => {
  it('starts with 30 songs and no answers', () => {
    expect(firstLibrary.songs).toHaveLength(30);
    expect(new Set(firstLibrary.songs.map((s) => s.id)).size).toBe(30);
    expect(firstLibrary.answers).toEqual({});
  });
});

describe('saved data', () => {
  it('keeps an older library and adds the built-in songs after it', () => {
    const old = answer(library, 'like', AT, 'voice');
    const state = withDeck(old);
    expect(state.songs.slice(0, 3)).toEqual(songs);
    expect(state.songs).toHaveLength(33);
    expect(state.answers).toBe(old.answers);
    expect(withDeck(state)).toBe(state);
  });

  it('adds the newer starting words after the words someone already has', () => {
    const old = { ...library, words: { part: ['guitar', 'voice', 'beat'], moment: ['נהיגה'] } };
    const state = withDeck(old);
    expect(state.words.part.slice(0, 3)).toEqual(['guitar', 'voice', 'beat']);
    expect(state.words.part).toHaveLength(8);
    expect(state.words.moment[0]).toBe('נהיגה');
    expect(state.words.moment).toHaveLength(9);
  });

  it('survives a round trip and rejects anything else', () => {
    const state = answer(library, 'like', AT, 'voice');
    expect(parseLibrary(JSON.stringify(state))).toEqual(state);
    expect(parseLibrary('not json')).toBeUndefined();
    expect(parseLibrary('{"songs":[]}')).toBeUndefined();
    expect(parseLibrary('null')).toBeUndefined();
  });
});
