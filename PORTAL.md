# Portal builds

Portal-ready targets for the HTML5 game portals (Poki, CrazyGames,
GameDistribution, itch.io). The live 2048.ericbackman.com pipeline is
untouched: the CF Pages GitHub workflow only ever runs `npm run build` on
`main`, and no portal mode changes that path.

## Targets

| Command | Output | SDK |
|---|---|---|
| `npm run build:poki` | `dist-portal/poki/` | PokiSDK v2 |
| `npm run build:crazygames` | `dist-portal/crazygames/` | CrazyGames SDK v3 |
| `npm run build:gamedistribution` | `dist-portal/gamedistribution/` | GD SDK (needs gameId, below) |
| `npm run build:itch` | `dist-portal/itch/` | none (plain zip) |
| `npm run build:portals` | all four + zips in `portal-builds/` | |

All portal modes build with `base: './'` (portals host on CDN subpaths) and
define `__PORTAL__`, which flips `src/portal/portal.js` from no-ops to that
portal's SDK. Web/dev/test builds define `__PORTAL__ = ''`, so the shim
dead-code-eliminates to nothing there.

## Where the hooks live

- `src/portal/portal.js` — the adapter (init, loadingFinished,
  gameplayStart/Stop, commercialBreak). Adblock/SDK failure degrades to
  no-ops; init is time-boxed so a hung SDK can't stall the game.
- `src/main.jsx` — awaits `initPortal()` before mounting.
- `src/App.jsx` — a `moves`/`won`/`over` effect maps board state to
  gameplayStart/gameplayStop (start = first real move, input-driven);
  interstitial breaks run on New game / Play again. The footer's external
  credit link becomes plain text in portal builds.
- `src/hooks/useGame.js` — the reducer counts `moves` per board; keyboard and
  touch input are swallowed while an ad overlay is up.

## GameDistribution gameId

GD mints the id when the game is registered at developer.gamedistribution.com.
Then:

1. Put it in `.env.gamedistribution.local` (gitignored):
   `VITE_GD_GAME_ID=<id>`
2. `npm run build:portals` (or `npm run build:gamedistribution` + re-zip)
3. Upload the fresh `portal-builds/merge-tiles-gamedistribution.zip`

Without it the build warns loudly and uses a placeholder — playable, but ads
never serve; don't submit that zip.

## Submission kit

Copy, thumbnails, and the per-portal click-path runbook live in
`C:\Users\ericb\Github\_fable_week\portal-submissions-2026-07\`.
