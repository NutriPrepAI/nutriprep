import Papa from "papaparse";
import { readExport } from "./exportFile.js";

const badFile =
  "Choose your Strava export ZIP or its original activities.csv with English column headings.";
const tooLarge =
  "Choose an activities.csv under 16 MB with at most 50,000 activities.";
const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");

// Strava's archive records times in UTC. Parse common English export formats
// explicitly because Date.parse of a month name differs between iOS and Chrome.
function startTime(value) {
  const date = value.replace(/[\s,]+/g, " ").trim();
  const english =
    /^(?:([a-z]+) (\d\d?)|(\d\d?) ([a-z]+)) (\d{4}) (\d\d?):(\d\d):(\d\d)(?: (AM|PM))?$/i.exec(
      date,
    );
  let iso = date.replace(/^(\d{4}-\d\d-\d\d) /, "$1T");
  if (english) {
    const [, m1, d1, d2, m2, year, h, min, sec, meridiem] = english;
    const month = months.indexOf((m1 || m2).slice(0, 3).toLowerCase()) + 1;
    if (!month || (meridiem && (+h < 1 || +h > 12))) return;
    const hour = meridiem
      ? (+h % 12) + (meridiem.toLowerCase() === "pm" ? 12 : 0)
      : +h;
    const pad = (v) => String(v).padStart(2, "0");
    iso =
      year +
      "-" +
      pad(month) +
      "-" +
      pad(d1 || d2) +
      "T" +
      pad(hour) +
      ":" +
      min +
      ":" +
      sec;
  }
  const match =
    /^((?:19|20)\d\d-\d\d-\d\d)T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(Z|[+-]\d\d:?\d\d)?$/.exec(
      iso,
    );
  if (!match) return;
  const calendar = new Date(match[1] + "T00:00:00Z");
  if (
    !Number.isFinite(+calendar) ||
    calendar.toISOString().slice(0, 10) !== match[1]
  )
    return;
  const start = new Date(iso + (match[2] ? "" : "Z"));
  if (Number.isFinite(+start)) return start;
}

function columns(header) {
  const names = header.map((name) => name.trim().toLowerCase());
  const index = (name) => names.indexOf(name);
  const id = index("activity id"),
    date = index("activity date"),
    type = index("activity type");
  const moving = index("moving time"),
    elapsed = index("elapsed time");
  if ([id, date, type].includes(-1) || (moving < 0 && elapsed < 0))
    throw Error(badFile);
  // In the standard archive the first Distance is in display units and
  // the second is in metres. A single unlabelled distance is ambiguous.
  const last = names.lastIndexOf("distance");
  const metres = last > index("distance") ? last : index("distance (m)");
  return {
    id,
    date,
    type,
    moving,
    elapsed,
    metres,
    km: index("distance (km)"),
  };
}

function summary(row, cols) {
  const field = (index) => row[index]?.trim() || "";
  const number = (index) =>
    /^\d+(?:\.\d+)?$/.test(field(index)) ? Number(field(index)) : 0;
  const id = field(cols.id);
  const date = startTime(field(cols.date));
  const seconds = number(cols.moving) || number(cols.elapsed);
  if (
    !/^[1-9]\d{0,19}$/.test(id) ||
    !date ||
    !(seconds > 0 && seconds <= 604800)
  )
    return;
  const type = field(cols.type);
  const km = number(cols.metres) / 1000 || number(cols.km);
  const local = new Date(+date - date.getTimezoneOffset() * 60000);
  return {
    source: "Strava",
    externalId: "strava-" + id,
    date: date.toISOString(),
    localDate: local.toISOString().slice(0, 10),
    day: /^[a-z][a-z -]{0,63}$/i.test(type)
      ? type.replace(/([a-z])([A-Z])/g, "$1 $2")
      : "Workout",
    minutes: Math.max(1, Math.round(seconds / 60)),
    ...(km > 0 && km < 10000 ? { distanceKm: Math.round(km * 100) / 100 } : {}),
  };
}

export async function readStravaExport(file, progress = () => {}) {
  if (!/\.(csv|zip)$/i.test(file.name)) throw Error(badFile);
  let csv = "";
  await readExport(file, {
    entryName: /(^|\/)activities\.csv$/i,
    maxExpanded: 16 * 1024 ** 2,
    badFile,
    tooLarge,
    progress,
    onText: (text) => {
      csv += text;
    },
  });
  let cols,
    skippedRows = 0;
  const workouts = [];
  Papa.parse(csv, {
    delimiter: ",",
    skipEmptyLines: "greedy",
    step({ data, errors }) {
      if (errors.length) throw Error(badFile);
      if (!cols) {
        cols = columns(data);
        return;
      }
      if (workouts.length + skippedRows >= 50000) throw Error(tooLarge);
      const candidate = summary(data, cols);
      if (candidate) workouts.push(candidate);
      else skippedRows++;
    },
  });
  if (!workouts.length)
    throw Error(
      "No valid activities found. Choose the original Strava activities.csv or ZIP.",
    );
  workouts.sort((a, b) => b.date.localeCompare(a.date));
  return { devices: [], workouts, skippedRows };
}
