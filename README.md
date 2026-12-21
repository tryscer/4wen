# 4wen

Tag songs in your own words: what you like, what you don't, and when a song fits.

Music apps learn from likes and skips, which don't say why. 4wen asks one short question after each tap and saves your answer as a single word. The long-term goal is a better recommendation engine built on those words. Version 1 only collects them.

**Try it:** https://tryscer.github.io/4wen/ (made-up songs; what you tag stays in your browser)

## How it works

One song sits in the middle with four buttons around it.

| Button | Question it asks | Then |
| --- | --- | --- |
| Like | What gets me is the… | stays on the song |
| Dislike | What ruins it is the… | moves to the next song |
| For when | For when I'm… | stays on the song |
| Not now | Not when I'm… | moves to the next song |

- The tap is saved right away. Answering the question is optional, and it leaves after 7 seconds.
- Answers are one word, in any language. The words you used last are offered first.
- Tapping a button that is already on turns it off. "Not now" is the exception: it counts each time.

Tags are stored on the device. The only thing sent anywhere is the text of a song search, which goes to [MusicBrainz](https://musicbrainz.org).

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

## Not in version 1

Playing music, real cover art, connecting to Apple Music, and recommendations.
