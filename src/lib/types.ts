export type Verdict = 'like' | 'dislike' | 'forWhen' | 'notNow';

/** Like and dislike share one set of words, the two moment buttons share the other. */
export type WordSet = 'part' | 'moment';

export type Song = { id: string; title: string; artist: string };

export type Answer = { word?: string; at: string; count: number };

export type SongAnswers = Partial<Record<Verdict, Answer>>;

export type LibraryState = {
  songs: Song[];
  current: number;
  answers: Record<string, SongAnswers>;
  words: Record<WordSet, string[]>;
};
