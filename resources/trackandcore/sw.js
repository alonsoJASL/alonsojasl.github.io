// Service worker: the site works offline after one visit.
// HTML, CSS, JS and JSON: network first, so online readers always get the newest plan.
// Fonts: cache first, because they do not change. Images are network first, so a new image with the same name shows.
// Add each new file that a page loads to FILES. A test checks the list.
// js/ics.js and js/render/print.js are not here: only the Node scripts use them.
// The PDFs (1.5 MB each) are not here either: each one is stored when a reader opens it.

const CACHE = "trackandcore-v1";
const FILES = [
  "./",
  "plan/",
  "strength/",
  "mobility/",
  "nutrition/",
  "faqs/",
  "pace/",
  "resources/",
  "manifest.webmanifest",
  "css/styles.css",
  "assets/fonts/barlow-400.woff2",
  "assets/fonts/barlow-700.woff2",
  "assets/fonts/barlow-condensed-700.woff2",
  "data/base_build.json",
  "data/distances.json",
  "data/gym.json",
  "data/pace.json",
  "data/pages.json",
  "data/phases.json",
  "data/races.json",
  "data/track.json",
  "data/week_template.json",
  "data/weeks.json",
  "js/cards.js",
  "js/contracts.js",
  "js/draw_menu.js",
  "js/fetch_json.js",
  "js/gym_page.js",
  "js/main.js",
  "js/navigation.js",
  "js/pace_page.js",
  "js/offline.js",
  "js/pace.js",
  "js/reader.js",
  "js/render/card.js",
  "js/render/chart.js",
  "js/render/format.js",
  "js/render/gym.js",
  "js/render/long_runs.js",
  "js/render/menu.js",
  "js/render/pace.js",
  "js/render/strip.js",
  "js/render/welcome.js",
  "js/schedule.js",
  "js/text_page.js",
  "js/welcome_page.js",
  "assets/icon.svg",
  "assets/icon-180.png",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/exercises/session_a.jpg",
  "assets/exercises/session_b.jpeg"
];
const CACHE_FIRST = /\.woff2$/;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
    return response;
  } catch (error) {
    const stored = await caches.match(request, { ignoreSearch: true }); // ?week= and ?date= use the same page
    if (stored) return stored;
    throw error;
  }
}

async function cacheFirst(request) {
  const stored = await caches.match(request);
  if (stored) return stored;
  const response = await fetch(request);
  if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith(CACHE_FIRST.test(url.pathname) ? cacheFirst(event.request) : networkFirst(event.request));
});
