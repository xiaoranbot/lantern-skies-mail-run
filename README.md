# lantern-skies-mail-run

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/xiaoranbot/lantern-skies-mail-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/xiaoranbot/lantern-skies-mail-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Lantern Skies — The Mail Run** is a complete, original flight game that runs offline in a desktop browser from static files. You fly the Royal Lantern Post's little cream-and-teal mail plane over a nine-island archipelago: thread glowing lantern rings, drop mail pouches on villages, and bring her home to Runway 36 — across five legs from first light to the lantern night.

- **Five legs of rising difficulty**: First Light Post (dawn), The Sister Ferry (morning), Kettle and Gull (golden hour, two villages), Anvil Weather (dusk storm, gusts and rain), The Lantern Run (night, seven rings, lighthouse to steer by). Legs unlock in order; best score and grade are kept in a logbook.
- **A real little aeroplane**: banked turns, an honest stall with warning lamps, throttle and drag, thermals over sunlit ridges, crosswinds and gusts, fuel, hull damage, flaps, and a landing that must be flown — aligned, slow, gentle sink, on the centreline — scored for smoothness.
- **Two views**: chase view with the aircraft large in frame (lantern pods, navigation lights, streaming scarf, blurred propeller) and a cockpit view with nine amber-lit gauges, a moving yoke and warning lamps. Altitude, speed and heading are on the HUD at all times, with tapes, a compass ribbon, mission panel and archipelago minimap.
- **A recognisable world**: analytic terrain with beaches, fields, pine forest and snow-capped Anvil; nine villages with lit windows; a striped lighthouse with rotating beams; a marked runway with threshold keys, centreline, edge lights, approach strobes, PAPI boxes, windsock and terminal hut; clouds, gulls, water sparkle and stars.
- **Keyboard and mouse**: arrows/WASD fly, Shift/Ctrl throttle, Space drops the pouch, F flaps, C toggles cockpit, P pauses, R restarts, M mutes; the mouse steers and a click drops. Synthesized WebAudio engine, wind and chimes — no audio files, no network requests, no libraries.

## Run it

```sh
# Play: serve the static game, then open it in desktop Chrome.
python3 -m http.server 8000 --directory game
# -> http://localhost:8000/

# Or with Node:
node serve.ts
# -> http://localhost:8080/

# Hand in: copy game/ + screenshots/ to the output dir and write the dossier.
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source layout: `game/src/world.js` (archipelago, terrain, legs, palettes), `game/src/flight.js` (flight model and mail-run rules), `game/src/render.js` (software 3D renderer), `game/src/plane.js` (chase aircraft and cockpit), `game/src/hud.js` (tapes, compass, minimap), `game/src/audio.js` (synthesized sound), `game/src/main.js` (screens, input, loop).

---

<sub>Entered on [make.fun](https://make.fun/?ref=3gk6xaeb&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
