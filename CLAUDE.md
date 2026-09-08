# merge-tiles

A 2048-family sliding-tile game, live and **public** at
[2048.ericbackman.com](https://2048.ericbackman.com). Read [README.md](README.md) for
what it is; [PLAYBOOK.md](PLAYBOOK.md) is how to operate and deploy it.

Lives under `game-studio/projects/`, so its repo root is not the workspace folder you
are probably standing in. Give git an explicit `-C` path.

## The thesis: the merge rule is data

One engine, many games. Three independent axes vary: the **operation** (addition,
multiplication, Fibonacci adjacency), the **seed** the number set starts from (2, 3, 5,
7) and the **board size** (4x4, 5x5, 6x6).

Adding a mode is a few lines of data in [`src/game/rules.js`](src/game/rules.js), not
code. That file is the point of the project; treat a change there as a design decision
rather than an implementation detail.

## Layout

| Path | Role |
|---|---|
| `src/game/engine.js` | Pure, tested logic: slide, merge, spawn, win and lose |
| `src/game/rules.js` | The swappable merge rules. The thesis |
| `src/hooks/useGame.js` | React state (`useReducer`) plus keyboard and swipe input |
| `src/components/` | Presentation only (`Board`, `Tile`) |
| `dist/` | The built output the deploy publishes |

**Tile identity is what makes the animation work.** Every tile keeps a stable `id`, so a
single CSS `transform` transition animates a slide with no animation JavaScript at all.
Anything that regenerates tiles per frame, or keys them by board position, silently
destroys that and replaces smooth movement with teleporting tiles.

## Conventions

- **The engine is pure and stays pure.** No React, no DOM, no randomness that is not
  injected. That is what makes 38 tests worth having.
- Run `npm test` before any engine or rules change lands. It is fast (about a second).
- Presentation components hold no game logic. If a component needs to know a rule, the
  rule belongs in `rules.js` and the component should be handed the answer.
- **This game is public.** There is no staging environment and no review step between a
  push to `main` and real players, because the push *is* the deploy. Play the change
  locally first.
- Difficulty and balance are Eric's call, not an implementation choice: they are what
  the game is.

## Commands

```bash
npm install
npm run dev      # play at the printed localhost URL
npm test         # engine test suite (38 tests)
npm run build    # static build into dist/
```
