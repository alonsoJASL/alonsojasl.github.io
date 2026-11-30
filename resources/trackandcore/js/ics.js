// Pure: one race schedule -> ICS calendar text. No files, no clock.
// One all-day event for each day that is not rest or optional. Same input, same output.
import { distanceInMiles } from "./schedule.js";
import { formatKm, formatMi, weekTitle } from "./render/format.js";
import { KIND_TAGS } from "./render/card.js";

const MAX_LINE = 75;
const SKIPPED_KINDS = ["rest", "optional"];
const encoder = new TextEncoder();

/** RFC 5545 text: escape backslash, semicolon, comma and new lines. */
const escapeText = (text) => text
  .replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** RFC 5545 folding: lines over 75 octets continue on the next line after one space. */
function foldLine(line) {
  const parts = [];
  let current = "";
  for (const character of line) {
    const limit = parts.length === 0 ? MAX_LINE : MAX_LINE - 1;
    if (encoder.encode(current + character).length > limit) {
      parts.push(current);
      current = "";
    }
    current += character;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

const compactDate = (isoDate) => isoDate.replaceAll("-", "");

function nextDate(isoDate) {
  const time = Date.parse(`${isoDate}T00:00:00Z`) + 86_400_000;
  return new Date(time).toISOString().slice(0, 10);
}

function formatDistance(day) {
  const miles = distanceInMiles(day.distance);
  return `${day.kind === "track" ? "≈ " : ""}${formatKm(miles)} (${formatMi(miles)})`;
}

/** "Long run 30 km (18.6 mi)" or "Easy 3.2 km (2 mi) + Strength A" */
function daySummary(day) {
  if (day.kind === "gym") return day.gym ? `Strength ${day.gym.session}` : KIND_TAGS.gym;
  const distance = day.distance ? ` ${formatDistance(day)}` : "";
  const gym = day.gym ? ` + Strength ${day.gym.session}` : "";
  return `${KIND_TAGS[day.kind]}${distance}${gym}`;
}

function dayDescription({ week, day, planUrl }) {
  return [
    `${weekTitle(week)}, ${week.content.phase.name}.`,
    day.text,
    day.gym ? `Strength ${day.gym.session}, ${day.gym.name}: ${day.gym.load}.` : "",
    planUrl,
  ].filter(Boolean).join("\n");
}

function eventLines({ raceId, week, day, planUrl, stamp }) {
  return [
    "BEGIN:VEVENT",
    `UID:${raceId}-${day.date}@trackandcore`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compactDate(day.date)}`,
    `DTEND;VALUE=DATE:${compactDate(nextDate(day.date))}`,
    `SUMMARY:${escapeText(`T&C ${daySummary(day)}`)}`,
    `DESCRIPTION:${escapeText(dayDescription({ week, day, planUrl }))}`,
    `URL:${planUrl}`,
    "TRANSP:TRANSPARENT",
    "END:VEVENT",
  ];
}

/**
 * @param {import("./contracts.js").CalendarInput} input
 * @returns {string} ICS text with CRLF line ends
 */
export function renderCalendar({ raceId, raceName, schedule, planUrl, stamp }) {
  const events = schedule.flatMap((week) => week.content.days
    .filter((day) => !SKIPPED_KINDS.includes(day.kind))
    .flatMap((day) => eventLines({ raceId, week, day, planUrl, stamp })));
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Track & Core//Marathon Plan 2027//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(`T&C ${raceName} Marathon 2027`)}`,
    "REFRESH-INTERVAL;VALUE=DURATION:P1D",
    "X-PUBLISHED-TTL:P1D",
    ...events,
    "END:VCALENDAR",
  ];
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
