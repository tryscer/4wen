@AGENTS.md

# 4wen

A one-handed song-tagging app. Read `README.md` for what it does.

## Where things are

- `src/lib/tagging.ts`: every rule about answers, words and the song list, as pure functions. Change behavior here, with a test.
- `src/lib/LibraryProvider.tsx`: holds the state and saves it on the device.
- `src/lib/musicbrainz.ts`: song search.
- `src/lib/appleMusic.ts`: finds a song's Apple Music link. `openInAppleMusic.ts` opens it.
- `src/app/`: the screens. `index` tags, `add` finds songs, `tags` reviews and exports.
- `src/components/`: the cover, the four buttons, and the panel that asks why.

## Product rules

- Tagging must work with one thumb. Keep few elements on the screen, and keep them low.
- A tap is a complete answer. Never require a reason.
- Reasons are the user's own words. Never limit them to a fixed list.
- Saved data is keyed `4wen:library:v1`. If its shape changes, convert old data instead of dropping it.
- Don't show real cover art without a license that allows it.

## Before finishing

Run `npm test`, `npm run typecheck` and `npm run lint`.
