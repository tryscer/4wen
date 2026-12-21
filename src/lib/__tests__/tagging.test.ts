import { addSong, checkWord, currentSong, describe as phrase, emptyLibrary, parseLibrary, removeSong, setReason, tapVerdict } from '../tagging';
import type { LibraryState } from '../types';

const AT = '2026-12-21T10:00:00.000Z';
const songs = ['a', 'b', 'c'].map((id) => ({ id, title: `Song ${id}`, artist: 'Someone' }));
const library: LibraryState = { ...emptyLibrary, songs };

describe('tapping a button', () => {
  it('keeps the song on like and for when, and skips on dislike and not now', () => {
    expect(currentSong(tapVerdict(library, 'like', AT).state)?.id).toBe('a');
    expect(currentSong(tapVerdict(library, 'forWhen', AT).state)?.id).toBe('a');
    expect(currentSong(tapVerdict(library, 'dislike', AT).state)?.id).toBe('b');
    expect(currentSong(tapVerdict(library, 'notNow', AT).state)?.id).toBe('b');
  });

  it('lets one song have both a like and a moment', () => {
    const state = tapVerdict(tapVerdict(library, 'like', AT).state, 'forWhen', AT).state;
    expect(Object.keys(state.answers.a)).toEqual(['like', 'forWhen']);
  });

  it('undoes an answer when tapped again', () => {
    const second = tapVerdict(tapVerdict(library, 'like', AT).state, 'like', AT);
    expect(second.removed).toBe(true);
    expect(second.state.answers.a).toEqual({});
  });

  it('undoes a dislike without skipping', () => {
    const disliked = { ...tapVerdict(library, 'dislike', AT).state, current: 0 };
    const second = tapVerdict(disliked, 'dislike', AT);
    expect(second.removed).toBe(true);
    expect(second.state.current).toBe(0);
  });

  it('replaces a like with a dislike', () => {
    const state = tapVerdict(tapVerdict(library, 'like', AT).state, 'dislike', AT).state;
    expect(Object.keys(state.answers.a)).toEqual(['dislike']);
  });

  it('counts repeated not nows instead of undoing them, and keeps the reason', () => {
    let state = tapVerdict(library, 'notNow', AT).state;
    state = setReason(state, 'a', 'notNow', 'working');
    const again = tapVerdict({ ...state, current: 0 }, 'notNow', AT);
    expect(again.removed).toBe(false);
    expect(again.state.answers.a.notNow).toMatchObject({ count: 2, word: 'working' });
  });

  it('wraps to the first song and does nothing with no songs', () => {
    expect(tapVerdict({ ...library, current: 2 }, 'notNow', AT).state.current).toBe(0);
    expect(tapVerdict(emptyLibrary, 'like', AT).state).toBe(emptyLibrary);
  });
});

describe('reasons', () => {
  it('saves the word for a song that was already skipped', () => {
    const state = setReason(tapVerdict(library, 'dislike', AT).state, 'a', 'dislike', 'chorus');
    expect(state.answers.a.dislike?.word).toBe('chorus');
    expect(state.answers.b).toBeUndefined();
  });

  it('offers the latest word first, once, only in its own set', () => {
    let state = tapVerdict(library, 'like', AT).state;
    state = setReason(state, 'a', 'like', 'guitar');
    state = setReason(state, 'a', 'like', 'beat');
    expect(state.words.part).toEqual(['beat', 'guitar', 'voice', 'lyrics']);
    expect(state.words.moment).toEqual(emptyLibrary.words.moment);
  });

  it('ignores a reason for an answer that was undone', () => {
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

describe('the song list', () => {
  it('does not add the same song twice', () => {
    expect(addSong(library, { id: 'z', title: ' song A', artist: 'someone' })).toBe(library);
    expect(addSong(library, { id: 'z', title: 'New', artist: 'Someone' }).songs).toHaveLength(4);
  });

  it('stays on the same song when an earlier one is removed', () => {
    const state = removeSong({ ...library, current: 2 }, 'a');
    expect(currentSong(state)?.id).toBe('c');
  });

  it('copes with removing the last and only songs', () => {
    expect(removeSong({ ...library, current: 2 }, 'c').current).toBe(0);
    expect(currentSong(removeSong({ ...library, songs: [songs[0]] }, 'a'))).toBeUndefined();
  });
});

describe('saved data', () => {
  it('survives a round trip and rejects anything else', () => {
    const state = tapVerdict(library, 'like', AT).state;
    expect(parseLibrary(JSON.stringify(state))).toEqual(state);
    expect(parseLibrary('not json')).toBeUndefined();
    expect(parseLibrary('{"songs":[]}')).toBeUndefined();
    expect(parseLibrary('null')).toBeUndefined();
  });
});
