# Chime Rush 40

A free-play slot machine simulation in one web page: 5 reels, 4 rows, 40 lines, and a Bell Rush hold-and-respin bonus with Mini, Minor, Major and Grand jackpots. It uses play credits only. No real money is used, won or paid out.

**Play:** https://evirtual.github.io/chime-rush-40/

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
| `index.html` | The whole game |
| `manifest.webmanifest`, icons | Install details |
| `sw.js` | Offline cache. Bump `VERSION` in it after changing any file. |

## Sound credits

Collect and card sounds: [Casino Audio](https://kenney.nl/assets/casino-audio); win and bonus jingles: [Music Jingles](https://kenney.nl/assets/music-jingles). Both by Kenney (kenney.nl), CC0. Licences in `sounds/`. Other sounds are generated in the browser.

## Tests

- **Engine tests** (no install needed, Node 18+): `npm test`. They read the game engine straight out of `index.html`, check paylines, wilds, scatters, Bell Rush and the jackpot rules, and run a 300,000-spin simulation that prints an estimated return to player (about 94%; an estimate, not an exact figure).
- **UI tests**: serve the folder and open `tests/ui.html`. It plays the real game in a frame at five screen sizes with forced spins: losing spin, line win and collect, win lines clearing, big-win celebration, gamble, Bell Rush, Grand jackpot screen, bet limits, not enough credit, Space key, hold-to-auto, menus and reload. Your saved credit and settings are put back when it finishes.
