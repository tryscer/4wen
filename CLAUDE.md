@AGENTS.md

# 4wen

A one-handed song-tagging app. Read `README.md` for what it does.

## Where things are

- `src/lib/tagging.ts`: every rule about answers and words, as pure functions. Change behavior here, with a test.
- `src/lib/swipe.ts`: the swipe's geometry: which way it points, when it counts, how the card moves, where the fan of words opens and which word the thumb is heading for. Pure worklet functions, tested; the gesture runs them on the UI thread. The worklets build step turns them into constants, so define helpers before their first use.
- `src/lib/wordbank.ts`: the word bank the fan draws from, with a source for every word. Add words here with a source, or mark them `filled`.
- `src/lib/demoSongs.ts`: the built-in deck of made-up songs.
- `src/lib/LibraryProvider.tsx`: holds the state and saves it on the device.
- `src/app/`: the screens. `index` is the swipe screen, `tags` reviews and exports, `words` edits the words the fan offers.
- `src/components/`: the generated SVG cover, the drifting background, the pretend "now playing" overlay, the logo, the "What is this?" note on the back of the screen, and the sheet for typing a new word.
- Gestures use Gesture Handler 3 (`usePanGesture`) and animations use Reanimated 4. Read and write shared values with `.get()` and `.set()`, which the React Compiler lint accepts.

## Product rules

- The goal is a very easy tagging experience. Nothing connects to a music service for now.
- Tagging must work with one thumb. The song is the only thing in the middle; keep everything else small.
- A swipe is a complete answer. Never require a reason.
- Every answer moves to the next song.
- Nothing overlaps during a swipe: the fan stays on screen and off the card, and `swipe.test.ts` checks it on three screen sizes.
- Picking a word is by direction, not aim: the thumb heads toward a word and the nearest one is picked. Letting go in the middle answers with no word.
- Idle motion stops the moment a finger touches the card, and is off with Reduce Motion.
- Every word in the bank needs a real source, or the `filled` mark. Never present a filled word as sourced.
- Reasons are the user's own words. The fan offers recent ones, "+ new" lets them type any word without losing the song, and the Your words screen manages them.
- Saved data is keyed `4wen:library:v1`. If its shape changes, convert old data instead of dropping it.
- Don't show real cover art without a license that allows it.

## Before finishing

Run `npm test`, `npm run typecheck` and `npm run lint`.
