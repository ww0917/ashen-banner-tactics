# Ashen Banner — turn-based tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ww0917/ashen-banner-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ww0917/ashen-banner-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Ashen Banner** is an original turn-based tactics game that runs entirely in the browser from static files — no build step, no network, no libraries. Mara's banner of five — knight, lancer, archer, mage and cleric — must cross the river in the Vale of Cinders and defeat the seven-strong Ashen host holding the far bank and its fort. If Mara falls, the battle is lost.

## How to play

- **Select** a blue banner unit: blue tiles are its movement (terrain costs apply), red tiles its weapon range from the hovered destination, with the path drawn.
- **Move**, then **strike**: click a ringed enemy to see the combat forecast (damage, hit chance, charge bonus, counterattack), click again to attack. `Q` waits, `U` undoes a move before acting, `E` ends the turn.
- **Terrain matters**: forests give +2 defence and +20 avoid, hills +1 defence and +1 archer range, forts +3 defence and heal 4 HP a round. The river is impassable except at the two bridges.
- **Skills**: Fenn the lancer charges for +3 damage after moving 3+ tiles; Orin's ember magic splashes neighbours; Sylvi shoots 2–3 tiles (4 from a hill); Bea mends allies for 12; Mara counters at full strength.
- **Turn order** ribbon (by speed) shows who has acted; the battle log narrates every blow. The enemy commander takes kills when offered, focus-fires Mara, and ends moves on cover.
- **Keyboard**: arrows/WASD + Enter, `Tab` next unit, `E` end turn, `H` help, `M` sound, `R` restart. Procedural WebAudio sound, no audio files.

## Deterministic

`?seed=N` replays the same battle (hit rolls, damage spread, AI tie-breaks); `?shot=battle|move|enemy|victory` stages the screenshot positions.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/` — the game itself: `index.html` plus one-job ES modules under `src/` (`config`, `random`, `world`, `render`, `input`, `audio`, `shots`, `main`).
- `screenshots/` — 4 real renders of the game in a browser.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
