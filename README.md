# 4wen

Tag songs in your own words: what you like, what you don't, and when a song fits.

Music apps learn from likes and skips, which don't say why. 4wen lets you say why in a single word, as part of the same swipe. The long-term goal is a better recommendation engine built on those words. Version 1 only collects them.

**Try it:** https://tryscer.github.io/4wen/ (made-up songs; what you tag stays in your browser)

## How it works

One song sits in the middle. Swipe it:

| Swipe | Answer | Words offered |
| --- | --- | --- |
| Up | Like | What gets me is the… |
| Down | Dislike | What ruins it is the… |
| Right | For when | For when I'm… |
| Left | Not now | Not when I'm… |

- The song on the card is "playing": a level meter, a time and a progress line run through a made-up length. Nothing actually plays yet.
- Once a swipe counts, six of your words and "+ new" fan out around your thumb. Keep pushing toward one and let go to say why; the nearest word lights up, so you only have to head toward it. Let go in the middle ring to answer without a word.
- "+ new" keeps the song on screen, parked small at the top, and opens a keyboard with suggestions from your earlier words and some starters. Save sends the song off with your word; Cancel puts it back.
- The fan always shows your three latest words. The other three are a different mix for each song, drawn from your other words and a bank of about 140 words (see below).
- "Your words" (from the tags screen, or the "+ new" sheet) shows your own words and the whole bank, grouped. Add several at once, remove the ones you never use, or tap a bank word to make it yours.
- "What is this?" flips the screen over to a short note on why 4wen exists. The song pauses until you flip back.
- Every answer moves to the next song. Undo brings the last one back.
- While you wait, the card floats, the four labels light up in turn, and after a few seconds a faint thumb shows a way to swipe. With Reduce Motion on, all of that stays still.
- On a computer, the arrow keys answer too.
- It comes with 30 made-up songs with generated covers and drifting backgrounds in their colours. Nothing connects to a music service yet.

Tags are stored on the device and never sent anywhere.

## Where the words come from

The bank is in `src/lib/wordbank.ts`. Every word names its source, and words tied to a Spotify track attribute name that attribute too (for example "groove" → danceability, "euphoria" → valence), so answers can one day feed a recommender.

- Spotify Web API: the attributes the [recommendations](https://developer.spotify.com/business/documentation/web-api/reference/get-recommendations) endpoint can be tuned by, and how [audio features](https://developer.spotify.com/business/documentation/web-api/reference/get-audio-features) describe them, especially valence (how positive a track sounds)
- What people like: a University of Michigan study of [favourite songs](https://api.isr.umich.edu/?p=196964), and an ISMIR 2023 survey on [judging a song on first listen](https://ismir2023program.ismir.net/poster_179.html)
- What people dislike: an [interview study of disliked music](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8846515/) (PLOS ONE, 2022) and a [cross-cultural survey](https://journals.sagepub.com/doi/10.1177/0305735620988596) (Psychology of Music, 2021)
- How music feels: the [Geneva Emotional Music Scale](https://en.wikipedia.org/wiki/Geneva_Emotional_Music_Scale), and [Last.fm mood tags](https://typeset.io/pdf/music-mood-dataset-creation-based-on-last-fm-tags-21bgoltzci.pdf)
- When people listen: Spotify's [Sonic Science](https://ads.spotify.com/en-US/news-and-insights/sonic-science-vol-2-key-insights/) research, and an [experience-sampling study](https://www.frontiersin.org/article/10.3389/fpsyg.2019.00390) showing the situation decides most of what people play

Words marked `filled` complete a group the sources name but aren't named by a source themselves.

## Run it

Needs Node 24.

```bash
npm install
npx expo start
```

Scan the code with an iPhone that has Expo Go, or press `w` for the browser.

## Check and publish

```bash
npm test
npm run typecheck
npm run lint
npm run deploy   # builds the web demo and pushes it to the gh-pages branch
```

## Not yet

Real songs, playing music, and recommendations.
