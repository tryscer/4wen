import { buildQuery, searchSongs, toSongs } from '../musicbrainz';

const recording = (id: string, title: string, artist: string) => ({ id, title, 'artist-credit': [{ name: artist }] });

describe('song search', () => {
  afterEach(() => jest.restoreAllMocks());

  it('looks for each word in the title or artist and escapes symbols', () => {
    expect(buildQuery(' yo  AC/DC ')).toBe(
      '(recording:"yo" OR artist:"yo") AND (recording:"AC\\/DC" OR artist:"AC\\/DC")',
    );
  });

  it('keeps one copy of each song and joins several artists', () => {
    const songs = toSongs([
      recording('1', 'Hello', 'A'),
      recording('2', 'hello', 'a'),
      { id: '3', title: 'Duet', 'artist-credit': [{ name: 'A', joinphrase: ' & ' }, { name: 'B' }] },
      { id: '4', title: 'Nobody' },
    ]);
    expect(songs.map((s) => s.id)).toEqual(['1', '3', '4']);
    expect(songs[1].artist).toBe('A & B');
  });

  it('tries once more when the service is busy, then reports failure', async () => {
    const ok = { ok: true, status: 200, json: async () => ({ recordings: [recording('1', 'Hello', 'A')] }) };
    const busy = { ok: false, status: 503 };
    const fetchMock = jest.spyOn(globalThis, 'fetch') as jest.Mock;
    fetchMock.mockResolvedValueOnce(busy).mockResolvedValueOnce(ok);
    await expect(searchSongs('hello')).resolves.toHaveLength(1);
    fetchMock.mockResolvedValue(busy);
    await expect(searchSongs('hello')).rejects.toThrow('503');
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
