import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Portal build targets: `vite build --mode <portal>` emits dist-portal/<portal>/
// with relative asset paths and that portal's SDK injected; every other mode
// (dev / production / test) is identical to the plain web build. See PORTAL.md.
const PORTAL_MODES = ['poki', 'crazygames', 'gamedistribution', 'itch'];

const GD_PLACEHOLDER = 'REPLACE-WITH-GD-GAME-ID';

// GameDistribution's mandated loader: define GD_OPTIONS, then inject their
// script. GD's SDK events are re-dispatched as 'gd-sdk-event' CustomEvents so
// src/portal/portal.js can listen without owning a global callback.
function gdLoaderSnippet(gameId) {
  return `
window["GD_OPTIONS"] = {
  gameId: "${gameId}",
  onEvent: function (event) {
    window.dispatchEvent(new CustomEvent("gd-sdk-event", { detail: event }));
  },
};
(function (d, s, id) {
  var js, fjs = d.getElementsByTagName(s)[0];
  if (d.getElementById(id)) return;
  js = d.createElement(s);
  js.id = id;
  js.src = "https://html5.api.gamedistribution.com/main.min.js";
  fjs.parentNode.insertBefore(js, fjs);
})(document, "script", "gamedistribution-jssdk");
`;
}

// The SDK tags are the portals' own mandated snippets, served from CDNs they
// rotate freely — SRI pinning would break ads on their next SDK release, and
// these tags only exist in builds hosted by the portal itself.
function portalSdkPlugin(portal, gdGameId) {
  return {
    name: 'portal-sdk-inject',
    transformIndexHtml() {
      if (portal === 'poki') {
        return [
          {
            tag: 'script',
            attrs: { src: 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js' },
            injectTo: 'head',
          },
        ];
      }
      if (portal === 'crazygames') {
        return [
          {
            tag: 'script',
            attrs: { src: 'https://sdk.crazygames.com/crazygames-sdk-v3.js' },
            injectTo: 'head',
          },
        ];
      }
      if (portal === 'gamedistribution') {
        return [{ tag: 'script', children: gdLoaderSnippet(gdGameId), injectTo: 'head' }];
      }
      return []; // itch: plain zip, no SDK
    },
  };
}

export default defineConfig(({ mode }) => {
  const portal = PORTAL_MODES.includes(mode) ? mode : null;

  let gdGameId = '';
  if (portal === 'gamedistribution') {
    gdGameId = loadEnv(mode, process.cwd(), 'VITE_').VITE_GD_GAME_ID || GD_PLACEHOLDER;
    if (gdGameId === GD_PLACEHOLDER) {
      console.warn(
        '\n[portal] VITE_GD_GAME_ID is unset — building with a placeholder gameId; ads will NOT serve.\n' +
          '[portal] Put the id from developer.gamedistribution.com in .env.gamedistribution.local and rebuild.\n',
      );
    }
  }

  return {
    plugins: [react(), ...(portal ? [portalSdkPlugin(portal, gdGameId)] : [])],
    // Portals host builds on CDN subpaths — assets must resolve relatively.
    base: portal ? './' : '/',
    build: portal ? { outDir: `dist-portal/${portal}` } : {},
    // Build-time portal flag; '' keeps the web build's portal shim a no-op.
    define: { __PORTAL__: JSON.stringify(portal ?? '') },
  };
});
