# Déjà You

**[Play it on Snapchat](https://snapchat.com/t/INqVqRCZ)**

A one-thumb arcade game for Snapchat (a Web Lens). Collect photos, but every photo brings back an old you running the path you just ran. Don't bump into yourself. Grab the camera to freeze the old yous, then smash them.

## Run it

```bash
npm install
npm test
npm run build
python3 -m http.server 4173 --directory lens
```

Then open http://localhost:4173. Outside Snapchat it uses a stand-in character and hides the leaderboard button.

## What's where

- `lens/` is the finished game.
- `snapchat/` has what gets uploaded to My Lenses: the zip, icon and preview video.
- `src/game.js` holds the rules and difficulty numbers, `src/main.js` the drawing, controls and screens, `src/avatar.js` the Bitmoji running animation, `src/sound.js` the sounds, and `src/snap.js` everything Snapchat.
- `tests/` checks the rules.

## Release a new version

After `npm run build`, zip the contents of `lens/` with a new number, then use "Update an existing Lens" in My Lenses:

```bash
(cd lens && zip -qrX ../snapchat/deja-you-v8.zip index.html a)
```
