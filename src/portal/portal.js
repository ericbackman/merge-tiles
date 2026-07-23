// Portal adapter — one shim over the Poki / CrazyGames / GameDistribution
// SDKs so the game has a single seam. __PORTAL__ is a build-time constant set
// in vite.config.js: '' for the normal web build (and dev/tests), or one of
// 'poki' | 'crazygames' | 'gamedistribution' | 'itch'. Branches on it are
// dead-code-eliminated, so the web build ships only the no-op adapter.

export const IS_PORTAL_BUILD = __PORTAL__ !== '';

const noopAdapter = {
  name: __PORTAL__ || 'web',
  init: () => Promise.resolve(),
  loadingFinished: () => {},
  gameplayStart: () => {},
  gameplayStop: () => {},
  commercialBreak: () => Promise.resolve(),
};

function pokiAdapter() {
  // Script blocked (adblock) or unreachable — the game must run regardless.
  const sdk = window.PokiSDK;
  if (!sdk) return noopAdapter;
  let ready = false;
  return {
    name: 'poki',
    init: () =>
      sdk.init().then(
        () => {
          ready = true;
        },
        () => {}, // ads unavailable; keep playing without them
      ),
    loadingFinished: () => {
      if (ready) sdk.gameLoadingFinished();
    },
    gameplayStart: () => {
      if (ready) sdk.gameplayStart();
    },
    gameplayStop: () => {
      if (ready) sdk.gameplayStop();
    },
    commercialBreak: () => (ready ? sdk.commercialBreak().catch(() => {}) : Promise.resolve()),
  };
}

function crazyGamesAdapter() {
  const sdk = window.CrazyGames?.SDK;
  if (!sdk) return noopAdapter;
  let ready = false;
  return {
    name: 'crazygames',
    init: async () => {
      try {
        await sdk.init();
        ready = true;
        sdk.game.loadingStart();
      } catch {
        // 'disabled' environment (non-CrazyGames domain) — run without the SDK
      }
    },
    loadingFinished: () => {
      if (ready) sdk.game.loadingStop();
    },
    gameplayStart: () => {
      if (ready) sdk.game.gameplayStart();
    },
    gameplayStop: () => {
      if (ready) sdk.game.gameplayStop();
    },
    commercialBreak: () => {
      if (!ready) return Promise.resolve();
      return new Promise((resolve) => {
        try {
          sdk.ad.requestAd('midgame', {
            adFinished: () => resolve(),
            adError: () => resolve(), // adblock / cooldown / unfilled — just continue
          });
        } catch {
          resolve();
        }
      });
    },
  };
}

function gameDistributionAdapter() {
  // The loader in index.html (injected by vite.config.js) re-dispatches GD's
  // SDK events as 'gd-sdk-event' CustomEvents so no global callback is owned here.
  const gd = () => window.gdsdk;
  return {
    name: 'gamedistribution',
    init: () =>
      new Promise((resolve) => {
        if (gd()) return resolve();
        const onEvent = (e) => {
          const name = e.detail?.name;
          if (name === 'SDK_READY' || name === 'SDK_ERROR') {
            window.removeEventListener('gd-sdk-event', onEvent);
            resolve();
          }
        };
        window.addEventListener('gd-sdk-event', onEvent);
      }),
    loadingFinished: () => {}, // GD has no loading event
    gameplayStart: () => {}, // ...nor gameplay events
    gameplayStop: () => {},
    commercialBreak: async () => {
      const sdk = gd();
      if (!sdk?.showAd) return;
      try {
        await sdk.showAd(); // interstitial; GD throttles frequency itself
      } catch {
        // no ad available — continue
      }
    },
  };
}

let adapter = noopAdapter;
let breakActive = false;
let loadingReported = false;
let playing = false;

// Start/stop are deduped here (not in the UI) so explicit calls and
// effect-driven calls can overlap freely — portals reject duplicate
// consecutive gameplay events.
export function gameplayStart() {
  if (playing) return;
  playing = true;
  adapter.gameplayStart();
}

export function gameplayStop() {
  if (!playing) return;
  playing = false;
  adapter.gameplayStop();
}

/** True while an interstitial may be covering the game — input should be ignored. */
export function isAdBreakActive() {
  return breakActive;
}

/**
 * Run one interstitial break. Resolves false when a break is already in
 * flight — the caller should then skip its follow-up action (that click
 * belongs to the ad overlay, not to a second reset).
 */
export async function runAdBreak() {
  if (breakActive) return false;
  breakActive = true;
  try {
    await adapter.commercialBreak();
  } finally {
    breakActive = false;
  }
  return true;
}

/** Report "game is interactive" exactly once. */
export function reportLoadingFinished() {
  if (loadingReported) return;
  loadingReported = true;
  adapter.loadingFinished();
}

// Portal iframes: no rubber-band scrolling, no long-press text selection
// (CrazyGames mobile requirement). Runtime-injected so the live site's CSS
// stays byte-identical.
function injectPortalCss() {
  const style = document.createElement('style');
  style.textContent =
    'html,body{overscroll-behavior:none}' +
    'body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}';
  document.head.appendChild(style);
}

export async function initPortal() {
  if (!IS_PORTAL_BUILD) return;
  if (__PORTAL__ === 'poki') adapter = pokiAdapter();
  else if (__PORTAL__ === 'crazygames') adapter = crazyGamesAdapter();
  else if (__PORTAL__ === 'gamedistribution') adapter = gameDistributionAdapter();
  // 'itch' ships no SDK — the no-op adapter is correct there.
  injectPortalCss();
  // A hung or blocked SDK must never hold the game hostage.
  await Promise.race([adapter.init(), new Promise((r) => setTimeout(() => r(), 4000))]);
}
