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

- As you swipe, your recent words open out near the edge of the screen. Let go on a word to say why, or before reaching them to answer without one.
- Left and right leave a clear lane at finger height: swipe straight across for no word, or curve up or down onto one.
- "+ new" opens a box to type your own word, in any language. The words you used last are offered first.
- Every answer moves to the next song. Undo brings the last one back.
- On a computer, the arrow keys answer too.
- It comes with 30 made-up songs with generated covers. Nothing connects to a music service yet.

Tags are stored on the device and never sent anywhere.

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
