import type { WordSet } from './types';

/**
 * Where the words come from. Every word in the bank names at least one of these.
 * `filled` marks words added to complete a group a source names, without a source
 * naming that exact word: they are kept honest rather than passed off as sourced.
 */
export const SOURCES = {
  spotify: {
    title: 'Spotify Web API, Get Recommendations: the tunable track attributes a developer can set (acousticness, danceability, energy, instrumentalness, liveness, loudness, mode, key, popularity, speechiness, tempo, valence, duration)',
    url: 'https://developer.spotify.com/business/documentation/web-api/reference/get-recommendations',
  },
  audioFeatures: {
    title: 'Spotify Web API, Get Track’s Audio Features: every track scored for energy, danceability, speechiness, liveness and more, and for valence, its musical positiveness: high sounds happy, cheerful, euphoric; low sounds sad, depressed, angry',
    url: 'https://developer.spotify.com/business/documentation/web-api/reference/get-audio-features',
  },
  favourite: {
    title: 'University of Michigan study of 204 people’s favourite songs (Psychology of Music, 2018): melody, beat/rhythm and lyrics mattered most',
    url: 'https://api.isr.umich.edu/?p=196964',
  },
  firstListen: {
    title: 'Tsukuda, Nakano, Hamasaki & Goto, “Unveiling the Impact of Musical Factors in Judging a Song on First Listen”, ISMIR 2023: melody and singing voice matter most; tempo and lyrics also studied',
    url: 'https://ismir2023program.ismir.net/poster_179.html',
  },
  dislike: {
    title: 'Ackermann et al., “Rationales and functions of disliked music: An in-depth interview study”, PLOS ONE 2022: reference points (music, lyrics, performance, artist, listeners); lyrics called repetitive, clichéd, sentimental, aggressive, misogynous; voices called whiny, monotonous, over-dramatic, high-pitched, nasal, growling',
    url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8846515/',
  },
  dislikeSurvey: {
    title: 'Cross-cultural survey of 1,078 people on 49 genres (Psychology of Music, 2021): displeasure, complexity and sentimentality as reasons for aversion',
    url: 'https://journals.sagepub.com/doi/10.1177/0305735620988596',
  },
  gems: {
    title: 'Zentner, Grandjean & Scherer, Geneva Emotional Music Scale (Emotion, 2008): wonder, transcendence, tenderness, nostalgia, peacefulness, power, joyful activation, tension, sadness',
    url: 'https://en.wikipedia.org/wiki/Geneva_Emotional_Music_Scale',
  },
  lastfm: {
    title: 'Last.fm social tags as studied by Çano & Morisio: mood tags cluster as happy, angry, sad, relaxed; tags also name instrumentation, tempo and usage context such as exercise',
    url: 'https://typeset.io/pdf/music-mood-dataset-creation-based-on-last-fm-tags-21bgoltzci.pdf',
  },
  sonic: {
    title: 'Spotify Advertising, Sonic Science vol. 2: listening while commuting, working, at the gym, cooking and relaxing at home; and Spotify’s focus research',
    url: 'https://ads.spotify.com/en-US/news-and-insights/sonic-science-vol-2-key-insights/',
  },
  situations: {
    title: 'Greb, Steffens & Schlotz, experience-sampling study of 119 people (Frontiers in Psychology, 2019): what people play is decided mostly by the situation, not the person',
    url: 'https://www.frontiersin.org/article/10.3389/fpsyg.2019.00390',
  },
  filled: {
    title: 'Added to complete a group the sources name, not named by a source itself',
    url: '',
  },
} as const;

export type SourceKey = keyof typeof SOURCES;

/** The Spotify recommendation attribute a word speaks to, for when answers feed a recommender. */
export type Dial =
  | 'acousticness'
  | 'danceability'
  | 'energy'
  | 'instrumentalness'
  | 'liveness'
  | 'loudness'
  | 'mode'
  | 'popularity'
  | 'speechiness'
  | 'tempo'
  | 'valence'
  | 'duration';

export type BankWord = { word: string; group: string; sources: SourceKey[]; dial?: Dial };

const w = (group: string, word: string, sources: SourceKey[], dial?: Dial): BankWord => ({ word, group, sources, dial });

/** Words that finish “What gets me is the…” and “What ruins it is the…”. */
const PART: BankWord[] = [
  // The music itself
  w('Sound', 'melody', ['favourite', 'firstListen']),
  w('Sound', 'beat', ['favourite']),
  w('Sound', 'rhythm', ['favourite']),
  w('Sound', 'tempo', ['firstListen', 'spotify', 'lastfm'], 'tempo'),
  w('Sound', 'groove', ['spotify'], 'danceability'),
  w('Sound', 'energy', ['spotify'], 'energy'),
  w('Sound', 'loudness', ['spotify'], 'loudness'),
  w('Sound', 'acoustics', ['spotify'], 'acousticness'),
  w('Sound', 'instrumentals', ['spotify', 'audioFeatures'], 'instrumentalness'),
  w('Sound', 'key', ['spotify'], 'mode'),
  w('Sound', 'length', ['spotify'], 'duration'),
  w('Sound', 'chords', ['dislike']),
  w('Sound', 'complexity', ['dislikeSurvey']),
  w('Sound', 'simplicity', ['dislike']),
  w('Sound', 'repetition', ['dislike']),
  w('Sound', 'production', ['filled']),
  w('Sound', 'mix', ['filled']),
  w('Sound', 'texture', ['filled']),
  // Instruments, which Last.fm tags name
  w('Instruments', 'bassline', ['lastfm']),
  w('Instruments', 'drums', ['lastfm']),
  w('Instruments', 'guitar', ['lastfm']),
  w('Instruments', 'piano', ['lastfm']),
  w('Instruments', 'synths', ['lastfm']),
  w('Instruments', 'strings', ['lastfm']),
  w('Instruments', 'horns', ['lastfm']),
  w('Instruments', 'riff', ['filled']),
  w('Instruments', 'solo', ['filled']),
  // How the song is built
  w('Structure', 'chorus', ['filled']),
  w('Structure', 'hook', ['filled']),
  w('Structure', 'intro', ['filled']),
  w('Structure', 'bridge', ['filled']),
  w('Structure', 'build', ['filled']),
  w('Structure', 'drop', ['filled']),
  w('Structure', 'ending', ['filled']),
  // The voice
  w('Voice', 'voice', ['firstListen', 'dislike']),
  w('Voice', 'singing', ['firstListen']),
  w('Voice', 'harmonies', ['filled']),
  w('Voice', 'rapping', ['spotify', 'audioFeatures'], 'speechiness'),
  w('Voice', 'talking', ['spotify'], 'speechiness'),
  w('Voice', 'delivery', ['dislike']),
  w('Voice', 'falsetto', ['dislike']),
  w('Voice', 'whining', ['dislike']),
  w('Voice', 'growl', ['dislike']),
  w('Voice', 'screaming', ['dislike']),
  w('Voice', 'autotune', ['dislike']),
  w('Voice', 'accent', ['filled']),
  // The words
  w('Words', 'lyrics', ['favourite', 'firstListen', 'dislike']),
  w('Words', 'message', ['dislike']),
  w('Words', 'clichés', ['dislike']),
  w('Words', 'cheesiness', ['dislike', 'dislikeSurvey']),
  w('Words', 'aggression', ['dislike']),
  w('Words', 'misogyny', ['dislike']),
  w('Words', 'story', ['filled']),
  w('Words', 'wordplay', ['filled']),
  w('Words', 'rhymes', ['filled']),
  w('Words', 'swearing', ['filled']),
  w('Words', 'humour', ['filled']),
  // How it feels
  w('Feel', 'mood', ['favourite', 'lastfm']),
  w('Feel', 'joy', ['gems'], 'valence'),
  w('Feel', 'euphoria', ['audioFeatures'], 'valence'),
  w('Feel', 'cheerfulness', ['audioFeatures'], 'valence'),
  w('Feel', 'gloom', ['filled'], 'valence'),
  w('Feel', 'happiness', ['lastfm', 'audioFeatures'], 'valence'),
  w('Feel', 'sadness', ['gems', 'lastfm', 'audioFeatures'], 'valence'),
  w('Feel', 'anger', ['lastfm', 'audioFeatures'], 'valence'),
  w('Feel', 'power', ['gems', 'audioFeatures'], 'energy'),
  w('Feel', 'tenderness', ['gems']),
  w('Feel', 'nostalgia', ['gems']),
  w('Feel', 'calm', ['gems']),
  w('Feel', 'wonder', ['gems']),
  w('Feel', 'tension', ['gems']),
  w('Feel', 'drama', ['dislike']),
  w('Feel', 'vibe', ['filled']),
  // Who's behind it, and who listens
  w('People', 'artist', ['dislike']),
  w('People', 'band', ['dislike']),
  w('People', 'fans', ['dislike']),
  w('People', 'image', ['dislike']),
  w('People', 'hype', ['spotify'], 'popularity'),
  w('People', 'crowd', ['spotify', 'audioFeatures'], 'liveness'),
];

/** Words that finish “For when I’m…” and “Not when I’m…”. */
const MOMENT: BankWord[] = [
  // Doing something
  w('Doing', 'commuting', ['sonic', 'situations']),
  w('Doing', 'working', ['sonic', 'situations']),
  w('Doing', 'cooking', ['sonic', 'situations']),
  w('Doing', 'relaxing', ['sonic', 'lastfm']),
  w('Doing', 'focusing', ['sonic']),
  w('Doing', 'exercising', ['sonic', 'lastfm'], 'energy'),
  w('Doing', 'lifting', ['sonic'], 'energy'),
  w('Doing', 'running', ['lastfm'], 'tempo'),
  w('Doing', 'driving', ['filled']),
  w('Doing', 'studying', ['filled']),
  w('Doing', 'reading', ['filled']),
  w('Doing', 'writing', ['filled']),
  w('Doing', 'coding', ['filled']),
  w('Doing', 'cleaning', ['filled']),
  w('Doing', 'walking', ['filled']),
  w('Doing', 'cycling', ['filled']),
  w('Doing', 'travelling', ['filled']),
  w('Doing', 'flying', ['filled']),
  w('Doing', 'showering', ['filled']),
  w('Doing', 'waking', ['filled']),
  w('Doing', 'sleeping', ['filled']),
  w('Doing', 'napping', ['filled']),
  w('Doing', 'stretching', ['filled']),
  w('Doing', 'meditating', ['filled']),
  w('Doing', 'gaming', ['filled']),
  w('Doing', 'painting', ['filled']),
  w('Doing', 'gardening', ['filled']),
  w('Doing', 'shopping', ['filled']),
  w('Doing', 'waiting', ['filled']),
  w('Doing', 'eating', ['filled']),
  // With people, or not
  w('With', 'dancing', ['filled'], 'danceability'),
  w('With', 'partying', ['filled'], 'danceability'),
  w('With', 'hosting', ['filled']),
  w('With', 'drinking', ['filled']),
  w('With', 'dating', ['filled']),
  w('With', 'socialising', ['filled']),
  w('With', 'celebrating', ['filled']),
  w('With', 'alone', ['filled']),
  // Feeling something
  w('Feeling', 'happy', ['lastfm', 'audioFeatures'], 'valence'),
  w('Feeling', 'cheerful', ['audioFeatures'], 'valence'),
  w('Feeling', 'euphoric', ['audioFeatures'], 'valence'),
  w('Feeling', 'sad', ['lastfm', 'gems', 'audioFeatures'], 'valence'),
  w('Feeling', 'low', ['audioFeatures'], 'valence'),
  w('Feeling', 'angry', ['lastfm', 'audioFeatures'], 'valence'),
  w('Feeling', 'calm', ['gems']),
  w('Feeling', 'nostalgic', ['gems']),
  w('Feeling', 'romantic', ['gems']),
  w('Feeling', 'pumped', ['gems'], 'energy'),
  w('Feeling', 'tense', ['gems']),
  w('Feeling', 'stressed', ['gems']),
  w('Feeling', 'dreamy', ['gems']),
  w('Feeling', 'anxious', ['filled']),
  w('Feeling', 'heartbroken', ['filled']),
  w('Feeling', 'lonely', ['filled']),
  w('Feeling', 'tired', ['filled']),
  w('Feeling', 'bored', ['filled']),
  w('Feeling', 'homesick', ['filled']),
  w('Feeling', 'hungover', ['filled']),
];

export const BANK: Record<WordSet, BankWord[]> = { part: PART, moment: MOMENT };

/** The bank's words for one set, in order. */
export const bankWords = (set: WordSet) => BANK[set].map((b) => b.word);

/** The bank's groups for one set, in the order they first appear. */
export function bankGroups(set: WordSet): { group: string; words: string[] }[] {
  const groups: { group: string; words: string[] }[] = [];
  for (const b of BANK[set]) {
    const last = groups[groups.length - 1];
    if (last?.group === b.group) last.words.push(b.word);
    else groups.push({ group: b.group, words: [b.word] });
  }
  return groups;
}
