import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildSchedule } from "./schedule.js";
import { renderCalendar } from "./ics.js";

const site = new URL("../", import.meta.url);
const load = (name) => JSON.parse(readFileSync(new URL(`data/${name}.json`, site), "utf8"));
const data = {
  phases: load("phases"), weeks: load("weeks"), weekTemplate: load("week_template"),
  distances: load("distances"), baseBuild: load("base_build"), track: load("track"), gym: load("gym"),
};
const races = load("races");
const calendarOf = (race) => renderCalendar({
  raceId: race.id, raceName: race.name, schedule: buildSchedule({ race, ...data }),
  planUrl: "https://alonsojasl.github.io/resources/trackandcore/plan/", stamp: "20261130T000000Z",
});

test("each committed calendar agrees with the data (run make_calendars.mjs)", () => {
  for (const race of races) {
    const committed = readFileSync(new URL(`calendar/${race.id}.ics`, site), "utf8");
    assert.equal(committed, calendarOf(race), `calendar/${race.id}.ics is stale`);
  }
});

test("calendar: no rest or optional day, one event per other day, stable UIDs", () => {
  for (const race of races) {
    const schedule = buildSchedule({ race, ...data });
    const wanted = schedule.flatMap((week) => week.content.days).filter((day) => !["rest", "optional"].includes(day.kind));
    const uids = [...calendarOf(race).matchAll(/^UID:(.+)\r$/gm)].map((match) => match[1]);
    assert.deepEqual(uids, wanted.map((day) => `${race.id}-${day.date}@trackandcore`));
  }
});

test("calendar: summaries, race day and time-trial text", () => {
  const london = calendarOf(races.find((race) => race.id === "london"));
  assert.match(london, /UID:london-2027-01-10@trackandcore[\s\S]*?SUMMARY:T&C Long run 9\.7 km \(6 mi\)\r\n/);
  assert.match(london, /UID:london-2027-01-05@trackandcore[\s\S]*?SUMMARY:T&C Easy 3\.2 km \(2 mi\) \+ Strength A\r\n/);
  assert.match(london, /UID:london-2027-01-08@trackandcore[\s\S]*?SUMMARY:T&C Strength B\r\n/);
  assert.match(london, /UID:london-2027-04-24@trackandcore[\s\S]*?SUMMARY:T&C Race 42\.2 km/);
  assert.match(london.replace(/\r\n /g, ""), /Building to a 1 mile time trial/);
});

test("calendar: CRLF lines of 75 octets or fewer", () => {
  const text = calendarOf(races[0]);
  assert.ok(text.endsWith("\r\n"));
  for (const line of text.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75, line);
  assert.doesNotMatch(text.replace(/\r\n/g, ""), /\n/);
});
