import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const site = new URL("../", import.meta.url);
const readText = (path) => readFileSync(new URL(path, site), "utf8");
const pages = JSON.parse(readText("data/pages.json"));
const gym = JSON.parse(readText("data/gym.json"));
const listed = JSON.parse(/const FILES = (\[[\s\S]*?\]);/.exec(readText("sw.js"))[1]);
// The PDFs are not listed: they are large, and each is stored when a reader opens it.
const NODE_ONLY = ["js/ics.js", "js/render/print.js"]; // used by make_calendars.mjs and make_pdf.mjs
const filesIn = (folder, pattern) =>
  readdirSync(new URL(folder, site)).filter((name) => pattern.test(name)).map((name) => `${folder}${name}`);

test("offline: sw.js lists each page, script, style, data file, font and image once", () => {
  const wanted = [
    ...pages.map((page) => page.path),
    "manifest.webmanifest", "css/styles.css",
    ...[...filesIn("js/", /\.js$/), ...filesIn("js/render/", /\.js$/)].filter((path) => !NODE_ONLY.includes(path)),
    ...filesIn("data/", /\.json$/),
    ...filesIn("assets/fonts/", /\.woff2$/),
    "assets/icon.svg", "assets/icon-180.png", "assets/icon-192.png", "assets/icon-512.png",
    ...Object.values(gym.sessions).filter(({ image }) => image).map(({ image }) => `assets/exercises/${image.file}`),
  ];
  assert.deepEqual([...listed].sort(), [...wanted].sort());
  assert.equal(new Set(listed).size, listed.length);
});

test("offline: each listed file exists", () => {
  for (const path of listed) {
    assert.ok(existsSync(new URL(path.endsWith("/") ? `${path}index.html` : path, site)), path);
  }
});

test("offline: each page has the manifest, the phone icon and the registration", () => {
  for (const page of pages) {
    const html = readText(`${page.path}index.html`);
    const root = page.path === "./" ? "" : "../";
    assert.match(html, new RegExp(`<link rel="manifest" href="${root}manifest\\.webmanifest">`), page.path);
    assert.match(html, new RegExp(`<link rel="apple-touch-icon" href="${root}assets/icon-180\\.png">`), page.path);
    assert.match(html, new RegExp(`<script type="module" src="${root}js/offline\\.js">`), page.path);
  }
});

test("offline: the manifest icons exist", () => {
  const manifest = JSON.parse(readText("manifest.webmanifest"));
  for (const { src } of manifest.icons) assert.ok(existsSync(new URL(src, site)), src);
});
