// Orchestrator: reads data/*.json and writes calendar/<race>.ics.
// Run it after each change to the data, then commit the .ics files:
//   node --experimental-default-type=module make_calendars.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildSchedule } from "./js/schedule.js";
import { renderCalendar } from "./js/ics.js";

const SITE_URL = "https://alonsojasl.github.io/resources/trackandcore/";
const STAMP = "20261130T000000Z";

const site = new URL("./", import.meta.url);
const load = (name) => JSON.parse(readFileSync(new URL(`data/${name}.json`, site), "utf8"));
const data = {
  phases: load("phases"), weeks: load("weeks"), weekTemplate: load("week_template"),
  distances: load("distances"), baseBuild: load("base_build"), track: load("track"), gym: load("gym"),
};

mkdirSync(new URL("calendar/", site), { recursive: true });
for (const race of load("races")) {
  const text = renderCalendar({
    raceId: race.id,
    raceName: race.name,
    schedule: buildSchedule({ race, ...data }),
    planUrl: `${SITE_URL}plan/`,
    stamp: STAMP,
  });
  const target = new URL(`calendar/${race.id}.ics`, site);
  writeFileSync(target, text);
  console.log(`Wrote ${target.pathname}`);
}
