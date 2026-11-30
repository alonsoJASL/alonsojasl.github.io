import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildSchedule } from "./schedule.js";
import {
  mobilityContent, renderLongRunTable, renderPrintPage, renderStrengthImages, renderWeekTable,
} from "./render/print.js";

const site = new URL("../", import.meta.url);
const readText = (path) => readFileSync(new URL(path, site), "utf8");
const load = (name) => JSON.parse(readText(`data/${name}.json`));
const data = {
  phases: load("phases"), weeks: load("weeks"), weekTemplate: load("week_template"),
  distances: load("distances"), baseBuild: load("base_build"), track: load("track"), gym: load("gym"),
};
const races = load("races");
const SITE_URL = "https://alonsojasl.github.io/resources/trackandcore/";
const raceOf = (id) => races.find((race) => race.id === id);
const cellsOf = (row) => [...row.matchAll(/<td class="kind-\w+">([^<]+)</g)].map((match) => match[1]);

test("print: the week table has base build, the normal week and race week, in this order", () => {
  const html = renderWeekTable({ weekTemplate: data.weekTemplate, baseBuild: data.baseBuild, raceWeekDays: raceOf("brighton").raceWeekDays });
  const rows = html.split("<tr>").slice(2);
  assert.match(rows[0], /Base build[\s\S]*/);
  assert.deepEqual(cellsOf(rows[0]), ["Rest", "Easy 5 km + Strength A", "Rest", "Speed", "Strength B", "Rest", "Long run 10 km"]);
  assert.match(rows[1], /Weeks 1–15/);
  assert.deepEqual(cellsOf(rows[1]), ["Rest", "Easy + Strength A", "Steady", "Speed", "Strength B", "Optional", "Long run"]);
  assert.match(rows[2], /Race week/);
  assert.deepEqual(cellsOf(rows[2]), ["Rest", "Optional", "Rest", "Easy 5 km", "Rest", "Shakeout 5 km", "Race 42.2 km"]);
});

test("print: one long run for each week, in km and mi, with the race date", () => {
  const schedule = buildSchedule({ race: raceOf("london"), ...data });
  const html = renderLongRunTable(schedule);
  assert.equal(html.split("<tr class=").length - 1, schedule.length);
  assert.match(html, /<th scope="row">11<\/th>[\s\S]*?35 km<\/td><td class="number">21\.7 mi</);
  assert.match(html, /<th scope="row">16<\/th>[\s\S]*?Sat 24 Apr 2027[\s\S]*?42\.2 km/);
});

test("print: strength has the pictures only, not the exercise text", () => {
  const html = renderStrengthImages({ gym: data.gym, root: "./" });
  assert.equal(html.split("<img ").length - 1, 2);
  assert.doesNotMatch(html, /Romanian|\bsets\b|<li|list above/);
});

test("print: mobility text with links to the live site", () => {
  const html = mobilityContent({ html: readText("mobility/index.html"), siteUrl: SITE_URL });
  assert.match(html, /id="toolkit"/);
  assert.match(html, /href="https:\/\/alonsojasl\.github\.io\/resources\/trackandcore\/resources\/#coaches"/);
  for (const [, href] of html.matchAll(/href="([^"]+)"/g)) assert.match(href, /^https:\/\//);
  assert.throws(() => mobilityContent({ html: "<p></p>", siteUrl: SITE_URL }), /cannot find/);
});

test("print: the date and the link are at the top, and the link is at the bottom", () => {
  const html = renderPrintPage({
    race: raceOf("brighton"), schedule: buildSchedule({ race: raceOf("brighton"), ...data }),
    weekTemplate: data.weekTemplate, baseBuild: data.baseBuild, gym: data.gym, mobilityHtml: "",
    generated: "2026-11-30", siteUrl: SITE_URL, root: "./",
  });
  assert.match(html, /<header class="print-header">[\s\S]*Generated on Mon 30 Nov 2026\. Check <a href="https:\/\/alonsojasl[^"]+">/);
  assert.match(html, /<footer class="print-footer">[\s\S]*https:\/\/alonsojasl\.github\.io\/resources\/trackandcore\//);
  assert.match(html, /<body data-race="brighton">/);
});
