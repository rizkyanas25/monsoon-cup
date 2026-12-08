# monsoon-cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/rizkyanas25/monsoon-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/rizkyanas25/monsoon-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Monsoon Cup is an original eleven-a-side football game for the desktop browser, drawn as a 3D miniature diorama: the rainy-season final of a kampung league, played at night on a muddy village pitch. The Tidewater Herons play the Ember Kites under lamp posts and string lights, while the neighbours watch under umbrellas from behind a bamboo fence.

- **A 3D miniature stadium.** The match is rendered with three.js as a cel-shaded tilt-shift diorama: chibi players that run, slide, dive and celebrate, kampung houses, palms, lamp posts, string lights and neighbours under umbrellas who bounce when their side scores, all on a block of earth with a painted sky board, like a model on a table. Rain pools have their own water shader: they mirror the night sky, catch the lamps' glints and ring with falling drops. The bamboo goals are built to the players' scale, with mesh nets that bulge. The camera works like a broadcast: the whole pitch in open play, a push-in on the net after a goal, a follow camera through the replay, over the taker's shoulder in a shoot-out. Without WebGL (or with `?flat=1`) the game falls back to a flat 2D pitch.
- **Tactics.** T cycles your shape (4-3-3, 4-4-2, 3-5-2) and M your mentality (balanced, high press, counter), which moves your defensive line and how hard your players press. Three passes in a row build **flow**, and the next shot is struck harder. The bench card at the top right shows all three.
- **The weather matters.** The night moves from drizzle to monsoon to squall, the wind shifts and bends long balls, and lightning flashes over big moments. Rain pools on the pitch drag a rolling ball and throw up spray. Kicks, bounces and sliding tackles splash and leave skid marks in the wet grass.
- **Football:** passing, lofted through balls, charged and curled shots (the wind-up shows as a ring round your player), sliding tackles, stamina and diving keepers.
- **Loose balls:** any player a loose ball reaches takes it, a teammate's pass or an interception. A ball hit too hard comes off them as a heavy touch rather than rolling through.
- **Goals:** a hit-stop, then the camera pushes in on the net as it bulges. The scorer runs for the corner and knee-slides, teammates chase, the scorer's fans light flares and the beaten end goes quiet. Then the last seconds before the goal play again in slow motion from a closer camera (Space skips it).
- **Penalties:** a level match goes to a shoot-out at the Kites' end, five kicks each and then sudden death. Taking a kick, W/S aims along the goal line and a held Space sets the power. Keeping goal, hold W or S as the kick is struck to dive.
- **Look:** every big word is brush-lettered in code, in the style of a kampung match banner. No font files are loaded.
- **Full time:** the cup, the player of the match, the statistics and, after a shoot-out, its score.

Controls: WASD or arrows to move, Shift to sprint, K or left click to pass, L to lob, hold J / Space (or the right mouse button) to charge a shot, K without the ball to slide, Q to switch player, T / M to change shape and mentality, H to show or hide the key hints, P or Esc to pause (the pause menu lists every key, asks before a restart, and goes back to the title). A standard gamepad works too: stick or d-pad to run, A pass, X shoot, B lob, Y switch, RB/RT sprint, LB shape, LT mentality, Start pause. The first time tactics, flow, the shoot-out or a squall come up, a one-line tip explains them once.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

`./take-shots.sh` renders the screenshots in `screenshots/` from the scenes in `shots.json`, and `MAKEFUN_OUTPUT_DIR=out node main.ts` hands the game in. `game/vendor/` holds three.js r182 (MIT), unmodified.

---

<sub>Entered on [make.fun](https://make.fun/?ref=rj86fwm4&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
