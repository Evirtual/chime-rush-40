# Chime Rush 40

A free-play slot machine simulation in one web page: 5 reels, 4 rows, 40 lines, and a Bell Rush hold-and-respin bonus with Mini, Minor, Major and Grand jackpots. It uses play credits only. No real money is used, won or paid out.

**Play:** https://chimerush40.edgarasneverdauskas.com/

## Install on a phone

Open the link above, then:

- **Android (Chrome):** menu ⋮ → *Install app* (or *Add to Home screen*)
- **iPhone (Safari):** Share → *Add to Home Screen*

Once installed, it opens full-screen and works offline.

## Controls

- **START:** tap to spin. Tap during a spin to stop the reels early, and tap during a win or the bonus to speed it up. Hold it down to keep spinning until you let go.
- **Space / Enter:** same as START. **↑ / ↓:** change the bet. **G:** gamble.
- **Themes:** pick a cabinet colour style and a sound set. The choice is saved in your browser only.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page: the layout of the game, its Menu and its dialogs |
| `manifest.webmanifest`, icons | Install details |
| `sw.js`, `precache.json` | Offline cache and its file list (see below). |
| `css/app.css`, `css/fit.css` | Styles, and how the game fits each screen |
| `js/engine.js`, `js/app.js` | Game engine (no DOM); screen, symbols and controls |

## Sound credits

Collect and card sounds: [Casino Audio](https://kenney.nl/assets/casino-audio); win and bonus jingles: [Music Jingles](https://kenney.nl/assets/music-jingles). Both by Kenney (kenney.nl), CC0. Licences in `sounds/`. Other sounds are generated in the browser.

## Tests

- **Engine tests** (no install needed, Node 18+): `npm test`. They load `js/engine.js`, the same file the page uses, check paylines, wilds, scatters, Bell Rush and the jackpot rules, and run a 300,000-spin simulation that prints an estimated return to player. That short run prints 93.7%, because a rare jackpot can move it by a few percent; the Rules tab gives the figure of a 104,000,000-spin simulation, about 96% (96.2%, give or take 0.2), plus the 0.6% of every bet that feeds the Major and Grand meters. Both are estimates, not exact figures.
- **UI tests**: `npm run serve`, then open http://127.0.0.1:5192/tests/ui.html (or `npm run test:ui` from the command line). It plays the real game in a frame at five screen sizes with forced spins: losing spin, line win and collect, win lines clearing, big-win celebration, gamble, Bell Rush, Grand jackpot screen, bet limits, not enough credit, Space key, hold-to-auto, menus and reload. Your saved credit and settings are put back when it finishes.

## Deploys and shared tooling

Shared tooling comes from [arcade-kit](https://github.com/Evirtual/arcade-kit), a dev dependency pinned to a release tag (`npm install` fetches it). The local server, the offline file list and the UI test runner run from the package, and the test-and-deploy pipeline is its reusable workflow. `sw.js` and `js/version.js` are copied in by `npm run kit`; do not edit them here, CI fails if they differ from the pinned kit. To move to a newer kit: `npx arcade-kit bump vX.Y.Z` (see the kit's README).

Deploys: every push to main runs the engine tests and the UI tests in headless Chromium on GitHub Actions. Only if they all pass is the commit published to GitHub Pages. The deploy stamps the commit id into `sw.js` (so installed copies update) and writes `version.json`, shown at the bottom of the Menu. There is nothing to bump by hand. After adding or removing a sound, image, script or stylesheet, run `npm run precache` to refresh `precache.json`, the offline file list; CI fails if it is out of date.

- `app/`: an Android app made from these same files, for local test builds only (see `app/README.md`)
