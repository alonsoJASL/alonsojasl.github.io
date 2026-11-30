// Pure: one race and its data -> a complete HTML document, which make_pdf.mjs prints to PDF.
import { distanceInMiles, findLongRun, parseDistance } from "../schedule.js";
import { KIND_TAGS } from "./card.js";
import { escapeHtml, formatKm, formatLongDate, formatMi, weekShort } from "./format.js";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** "Easy + Strength A", "Long run 10 km" or "Strength B" */
function cellText(day) {
  if (day.kind === "gym" && day.gym) return `Strength ${day.gym}`;
  const distance = day.distance ? ` ${formatKm(distanceInMiles(parseDistance(day.distance)))}` : "";
  const gym = day.gym ? ` + Strength ${day.gym}` : "";
  return `${KIND_TAGS[day.kind]}${distance}${gym}`;
}

const weekRow = ({ name, days }) => `<tr><th scope="row">${escapeHtml(name)}</th>${
  days.map((day) => `<td class="kind-${day.kind}">${escapeHtml(cellText(day))}</td>`).join("")}</tr>`;

/** Week template: the day labels, then base build, the normal week and race week. */
export function renderWeekTable({ weekTemplate, baseBuild, raceWeekDays }) {
  return `<table class="week-table">
    <thead><tr><td></td>${DAY_LABELS.map((label) => `<th scope="col">${label}</th>`).join("")}</tr></thead>
    <tbody>
      ${weekRow({ name: "Base build", days: baseBuild.days })}
      ${weekRow({ name: "Weeks 1–15", days: weekTemplate })}
      ${weekRow({ name: "Race week", days: raceWeekDays })}
    </tbody></table>`;
}

/** One line for each week: the long run (or the race) in km and mi. */
export function renderLongRunTable(schedule) {
  const rows = schedule.map((week) => {
    const run = findLongRun(week);
    const miles = distanceInMiles(run.distance);
    const deload = week.content.type === "deload" ? " (deload)" : "";
    return `<tr class="phase-${week.content.phase.id}"><th scope="row">${weekShort(week)}</th>
      <td>${escapeHtml(week.content.phase.name)}${deload}</td><td>${formatLongDate(run.date)}</td>
      <td class="number">${formatKm(miles)}</td><td class="number">${formatMi(miles)}</td></tr>`;
  });
  return `<table class="long-runs">
    <thead><tr><th scope="col">Week</th><th scope="col">Phase</th><th scope="col">Date</th>
      <th scope="col" class="number">km</th><th scope="col" class="number">mi</th></tr></thead>
    <tbody>${rows.join("")}</tbody></table>`;
}

/** The pictures of sessions A and B only. A session without a picture is left out. */
export function renderStrengthImages({ gym, root }) {
  return Object.entries(gym.sessions).filter(([, details]) => details.image).map(([session, { image }]) => `<figure>
    <img src="${escapeHtml(`${root}assets/exercises/${image.file}`)}" alt="Session ${escapeHtml(session)}: pictures of the exercises.">
    <figcaption>Session ${escapeHtml(session)}${image.credit ? `. Source: ${escapeHtml(image.credit.text)}` : ""}</figcaption>
  </figure>`).join("");
}

/**
 * The inside of <div id="content"> of the Mobility page. Each relative link goes to the live site,
 * so that the PDF has no link to the local file.
 */
export function mobilityContent({ html, siteUrl }) {
  const match = /<div id="content" class="text">([\s\S]*)<\/div>\s*<noscript>/.exec(html);
  if (!match) throw new Error('mobility/index.html: cannot find <div id="content" class="text">.');
  return match[1].replace(/href="([^"]+)"/g, (_, href) => `href="${new URL(href, `${siteUrl}mobility/`).href}"`);
}

/** @param {import("../contracts.js").PrintInput} input */
export function renderPrintPage({ race, schedule, weekTemplate, baseBuild, gym, mobilityHtml, generated, siteUrl, root }) {
  const link = `<a href="${escapeHtml(siteUrl)}">${escapeHtml(siteUrl)}</a>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(race.name)}: Track &amp; Core Marathon Plan 2027</title>
  <link rel="stylesheet" href="${root}css/print.css">
</head>
<body data-race="${escapeHtml(race.id)}"><main>
    <header class="print-header">
      <h1>Track &amp; Core <span>${escapeHtml(race.name)} Marathon 2027</span></h1>
      <p class="generated">Generated on ${formatLongDate(generated)}. Check ${link} for updates.</p>
    </header>
    <section class="print-plan">
      <h2>The week</h2>
      ${renderWeekTable({ weekTemplate, baseBuild, raceWeekDays: race.raceWeekDays })}
      <h2>The long runs</h2>
      ${renderLongRunTable(schedule)}
    </section>
    <section class="print-strength">
      <h2>Strength</h2>
      ${renderStrengthImages({ gym, root })}
    </section>
    <section class="print-mobility">
      <h2>Mobility</h2>
      ${mobilityHtml}
    </section>
    <footer class="print-footer">The full plan, day by day: ${link}</footer>
</main></body>
</html>
`;
}
