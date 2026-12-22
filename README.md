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
- "Your words" (from the tags screen, or the "+ new" sheet) lists every word you can pick. Add several at once, remove the ones you never use, or tap an idea to add it. The words you used last are offered first.
- Every answer moves to the next song. Undo brings the last one back.
- While you wait, the card floats, the four labels light up in turn, and after a few seconds a faint thumb shows a way to swipe. With Reduce Motion on, all of that stays still.
- On a computer, the arrow keys answer too.
- It comes with 30 made-up songs with generated covers and drifting backgrounds in their colours. Nothing connects to a music service yet.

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
