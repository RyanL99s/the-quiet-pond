# The Quiet Pond

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/RyanL99s/the-quiet-pond/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/RyanL99s/the-quiet-pond/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**The Quiet Pond — one day of fishing, dawn to dusk.** Cast from the dock
into three spots that fish differently, read the nibble, strike on the red
mark, and fight each fish on line tension: reel in the sweet zone, lean
against its runs, and land it for the catch log, the creel, or the day's
market list. Twelve original species keep their own hours — Emberfin only
at dawn, Moonperch when the light goes blue, and Old Bram, the pond's one
legend, just after sunrise in deep water.

## Play it

Open `game/index.html` in a desktop browser. That is all — static files,
no build step, no network request, works offline.

Or serve it locally:

```sh
node serve.ts        # then open the printed address
```

- **Aim** with the mouse; **hold** mouse / Space to charge the cast,
  **release** to throw. The white band is the sweet power; wind pushes
  the lure.
- **1 / 2 / 3** switch spots: Reed Shallows, Sunken Arch, Deep Hollow.
- **W / S** raise and sink the bait — match the fish's depth. Hold to
  reel in gently.
- A grey **!** is a nibble: wait. The red **!** is the bite: click at
  once. Early clicks scare the fish; late ones lose it.
- In the fight, **hold** to reel and **release** to ease off, keeping
  tension in the green SWEET zone. **A / D** lean against the run. Red
  line snaps; slack line spits the hook.
- **L** catch log, **B** tackle shop, **H** help, **P** pause, **M** sound.
- `?seed=your-words` stocks a different pond; the same seed always
  behaves the same. `?shot=cover|bite|fight|log` stages the screenshots.

## The day

The clock runs 06:00–20:00 in about eight minutes, and the sky, water and
fish all turn with it. Each morning brings a market list of three requests
worth bonus coins. Kept fish fill the creel and sell in the shop (or at
dusk); released fish earn luck that draws rarer visitors. Coins buy lures
that change what bites — a flashing Brass Spinner, a pale Dusk Moth, a
Deep Jig — and gear that changes the cast and the fight: longer rods,
braided line, a dock lantern, a woven creel, a lucky hat. Progress saves
in the browser between days.

Every species is drawn to look like itself — striped Reed Perch, whiskered
Dusk Catfish, glowing Lantern Koi — and one catch in fifty comes up
gilded, worth five times as much. Sound is synthesised live: cast, splash,
nibble, reel clicks, line strain, birdsong, and the lap of water. No
image or audio files; the whole pond is canvas paths and oscillators.

## Layout

- `game/src/pond-data.js` — species, spots, lures, gear, day phases
- `game/src/scene.js` — sky, water, spot dressing, dock, angler, rod, line
- `game/src/fish-art.js` — drawing each species, patterns and silhouettes
- `game/src/ui.js` — HUD, tension gauge, catch log, tackle shop, cards
- `game/src/audio.js` — synthesised sound effects and ambience
- `game/src/main.js` — the cast, the bite, the fight, the day cycle
- `main.ts` — hands the game and screenshots in with a dossier

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
