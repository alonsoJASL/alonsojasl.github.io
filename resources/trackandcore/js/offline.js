// Orchestrator: registers the service worker (sw.js), so the site works offline.
// Each page loads this file. It has no effect where service workers are not available, e.g. on file://.
const root = new URL("../", import.meta.url);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(new URL("sw.js", root), { scope: root.pathname })
    .catch((error) => console.warn("Offline mode is not available.", error));
}
