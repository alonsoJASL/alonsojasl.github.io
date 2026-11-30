// Orchestrator: writes pdf/trackandcore_<race>_2027.pdf for each race, with headless Chrome.
// No server is necessary. Run it after each change to the data or to the Mobility page:
//   node --experimental-default-type=module make_pdf.mjs
// To use another Chrome, give its path: CHROME=/path/to/chrome node ... make_pdf.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildSchedule } from "./js/schedule.js";
import { mobilityContent, renderPrintPage } from "./js/render/print.js";
import { localIsoDate } from "./js/reader.js";

const SITE_URL = "https://alonsojasl.github.io/resources/trackandcore/";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const MIN_PAGES = 3; // fewer pages means that something is missing

const site = new URL("./", import.meta.url);
const readText = (path) => readFileSync(new URL(path, site), "utf8");
const load = (name) => JSON.parse(readText(`data/${name}.json`));
const data = {
  phases: load("phases"), weeks: load("weeks"), weekTemplate: load("week_template"),
  distances: load("distances"), baseBuild: load("base_build"), track: load("track"), gym: load("gym"),
};
const mobilityHtml = mobilityContent({ html: readText("mobility/index.html"), siteUrl: SITE_URL });
const generated = localIsoDate(new Date());

const pageCount = (pdf) => Number(/\/Count (\d+)/.exec(pdf.toString("latin1"))?.[1] ?? 0);

mkdirSync(new URL("pdf/", site), { recursive: true });
for (const race of load("races")) {
  const schedule = buildSchedule({ race, ...data });
  const html = renderPrintPage({
    race, schedule, weekTemplate: data.weekTemplate, baseBuild: data.baseBuild, gym: data.gym,
    mobilityHtml, generated, siteUrl: SITE_URL, root: "./",
  });
  // A temporary file in this folder, so that the relative paths of the styles, fonts and images work.
  // Its name starts with ".", so Jekyll does not publish it if it stays.
  const source = new URL(`.print_${race.id}.html`, site);
  const target = new URL(`pdf/trackandcore_${race.id}_2027.pdf`, site);
  writeFileSync(source, html);
  try {
    execFileSync(CHROME, [
      "--headless", "--disable-gpu", "--no-pdf-header-footer", "--allow-file-access-from-files",
      `--print-to-pdf=${fileURLToPath(target)}`, source.href,
    ], { stdio: "ignore" });
  } finally {
    rmSync(source);
  }
  const pages = pageCount(readFileSync(target));
  if (pages < MIN_PAGES) throw new Error(`${fileURLToPath(target)} has ${pages} page(s). Expected ${MIN_PAGES} or more.`);
  console.log(`Wrote ${fileURLToPath(target)} (${pages} pages)`);
}
