<div align="center">

<img src="icon-192.png" width="112" alt="">

# Chime Rush 40

A fruit machine with 40 lines and four jackpots

[![Tests](https://github.com/Evirtual/chime-rush-40/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/Evirtual/chime-rush-40/actions/workflows/deploy.yml) [![Version](https://img.shields.io/badge/dynamic/regex?url=https%3A%2F%2Fraw.githubusercontent.com%2FEvirtual%2Fchime-rush-40%2Fmain%2Fapp%2Fandroid%2Fapp%2Fbuild.gradle&search=versionName%20%22(%5B%5E%22%5D%2B)%22&replace=%241&label=version&color=b3303f)](https://github.com/Evirtual/chime-rush-40/commits/main) [![Play](https://img.shields.io/badge/play-in%20your%20browser-e0b450)](https://chimerush40.edgarasneverdauskas.com/) [![Android](https://img.shields.io/badge/android-test%20app-3a9a5b)](https://github.com/Evirtual/chime-rush-40/releases/latest)

[**Play**](https://chimerush40.edgarasneverdauskas.com/) · [How it was made](https://articles.edgarasneverdauskas.com/arcade-chime-rush-40/) · [More games](https://arcade.edgarasneverdauskas.com/)

</div>

Five reels, four rows, 40 lines. Six or more golden bells start the Bell Rush, where they stay in place and the reels spin again.

Play credit only: no real money, nothing to buy and nothing to cash out. No ads. It works offline, and your progress stays on your device.

## How to play

- **Start** spins. Tap it again to stop the reels early, or hold it to keep spinning.
- **Auto** spins by itself until you tap again, and **Turbo** makes the reels faster.
- After a win you can **Gamble** it: guess whether the next card is red or black.
- The Menu has five cabinets, four sound styles and the full rules.

Over a very long time the game pays back about 96% of what is bet. This is an estimate, from a simulation of 104,000,000 spins.

## Sounds

Card and collect sounds are from [Casino Audio](https://kenney.nl/assets/casino-audio), and the win jingles from [Music Jingles](https://kenney.nl/assets/music-jingles), both by Kenney (CC0). The other sounds are made in the browser.

## For developers

Plain HTML, CSS and JavaScript, with no build step.

```
npm install
npm run serve    # play it here
npm test         # rules, payouts
npm run test:ui  # in a browser
```

How it works inside, and how the tests and releases run: [DETAILS.md](DETAILS.md)
