import { findSongLink, pickTrack, searchLink } from '../appleMusic';

const song = (title: string, artist: string) => ({ id: '1', title, artist });
const track = (trackName: string, artistName: string, trackViewUrl = `link:${trackName}:${artistName}`) => ({ trackName, artistName, trackViewUrl });

describe('finding a song in Apple Music', () => {
  afterEach(() => jest.restoreAllMocks());

  it('prefers the right title and artist over live versions and covers', () => {
    const tracks = [track('Hello (Live)', 'Ann'), track('Hello', 'Bob'), track('hello!', 'ANN')];
    expect(pickTrack(song('Hello', 'Ann'), tracks)).toBe('link:hello!:ANN');
  });

  it('accepts a Hebrew artist spelled in English when the title matches', () => {
    expect(pickTrack(song('יו-יה', 'כוורת'), [track('יו יה', 'kaveret')])).toBe('link:יו יה:kaveret');
  });

  it('refuses a different artist or title', () => {
    expect(pickTrack(song('Hello', 'Ann'), [track('Hello', 'Bob'), track('Goodbye', 'Ann')])).toBeUndefined();
  });

  it('falls back to a search when nothing matches or the lookup fails', async () => {
    const wanted = song('Hello', 'Ann');
    const fetchMock = jest.spyOn(globalThis, 'fetch') as jest.Mock;
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ results: [] }) });
    expect(await findSongLink(wanted, 'il')).toBe(searchLink(wanted, 'il'));
    fetchMock.mockResolvedValueOnce({ ok: false });
    expect(await findSongLink(wanted, 'il')).toBe(searchLink(wanted, 'il'));
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    expect(await findSongLink(wanted, 'il')).toBe('https://music.apple.com/il/search?term=Hello%20Ann');
  });
});
