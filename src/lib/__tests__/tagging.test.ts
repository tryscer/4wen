import { BANK, bankWords, SOURCES } from '../wordbank';
import { addWords, OWN_WORDS, removeWord, suggestions, withDeck, answer, checkWord, cloudWords, currentSong, describe as phrase, firstLibrary, parseLibrary, setReason, upcomingSong } from '../tagging';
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
    expect(cloudWords(state, 'forWhen')).not.toContain('guitar');
  });

  it('offers six different words, always your latest three first', () => {
    const state = addWords(library, 'part', ['a', 'b', 'c', 'd']);
    const fan = cloudWords(state, 'like');
    expect(fan).toHaveLength(6);
    expect(new Set(fan).size).toBe(6);
    expect(fan.slice(0, OWN_WORDS)).toEqual(['a', 'b', 'c']);
  });

  it('shows a different mix for each song, and the same mix for the same song', () => {
    const fans = ['a', 'b', 'c', 'd', 'e'].map((id) => cloudWords(library, 'forWhen', id).join());
    expect(new Set(fans).size).toBeGreaterThan(1);
    expect(cloudWords(library, 'forWhen', 'a')).toEqual(cloudWords(library, 'forWhen', 'a'));
  });

  it('draws from a bank far bigger than the fan', () => {
    expect(bankWords('part').length).toBeGreaterThanOrEqual(60);
    expect(bankWords('moment').length).toBeGreaterThanOrEqual(50);
    // Over many songs, most of the bank gets a turn.
    const seen = new Set(Array.from({ length: 200 }, (_, i) => cloudWords(library, 'like', `song-${i}`)).flat());
    expect(seen.size).toBeGreaterThan(bankWords('part').length * 0.8);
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
    expect(state.words.part).toEqual(['bass', 'voice']);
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

  it('suggests your own words first, then the bank, matching what was typed', () => {
    const state = addWords(library, 'part', ['basslines']);
    const inFan = cloudWords(state, 'like');
    expect(suggestions(state, 'part', 'bass', [])).toEqual(['basslines', 'bassline']);
    expect(suggestions(state, 'part', '', inFan)).not.toContain('basslines');
    expect(suggestions(state, 'part', '', inFan)).toHaveLength(6);
  });
});

describe('the word bank', () => {
  it('holds single words, once each, that pass the word check', () => {
    for (const set of ['part', 'moment'] as const) {
      const words = bankWords(set);
      expect(new Set(words).size).toBe(words.length);
      for (const word of words) expect(checkWord(word)).toEqual({ ok: true, word });
    }
  });

  it('names a known source for every word', () => {
    for (const b of [...BANK.part, ...BANK.moment]) {
      expect(b.sources.length).toBeGreaterThan(0);
      for (const s of b.sources) expect(SOURCES[s]).toBeDefined();
    }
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

  it('keeps your own words from an older library and drops the old starters you never used', () => {
    const oldStarters = ['voice', 'beat', 'lyrics', 'melody', 'chorus', 'guitar', 'mood', 'production'];
    let old: LibraryState = { ...library, words: { part: ['falsetto', ...oldStarters], moment: ['נהיגה', 'driving', 'cooking'] } };
    old = answer(old, 'like', AT, 'beat');
    old = { ...old, words: { part: ['falsetto', ...oldStarters], moment: ['נהיגה', 'driving', 'cooking'] } };
    const state = withDeck(old);
    expect(state.words.part).toEqual(['falsetto', 'beat']);
    expect(state.words.moment).toEqual(['נהיגה']);
    expect(state.answers).toBe(old.answers);
  });

  it('survives a round trip and rejects anything else', () => {
    const state = answer(library, 'like', AT, 'voice');
    expect(parseLibrary(JSON.stringify(state))).toEqual(state);
    expect(parseLibrary('not json')).toBeUndefined();
    expect(parseLibrary('{"songs":[]}')).toBeUndefined();
    expect(parseLibrary('null')).toBeUndefined();
  });
});
