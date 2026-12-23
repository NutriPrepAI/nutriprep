import { readExport } from "./exportFile.js";
import { SaxesParser } from "saxes";

const badFile = "Select Apple Health’s export.zip or export.xml file.";
const tooLarge =
  "This export is too large for this device. Try a smaller export.";
const maxXml = 2 * 1024 ** 3;
function timestamp(date) {
  const pattern = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-]\d\d)(\d\d)$/;
  if (!pattern.test(date)) return NaN;
  return Date.parse(date.replace(pattern, "$1T$2$3:$4"));
}
function workout(attrs) {
  const {
    workoutActivityType,
    startDate,
    endDate,
    duration,
    durationUnit,
    totalDistance,
    totalDistanceUnit,
  } = attrs;
  const start = timestamp(startDate);
  if (
    !/^HKWorkoutActivityType[A-Za-z]+$/.test(workoutActivityType) ||
    !Number.isFinite(start)
  )
    return;
  const scale = { min: 1, s: 1 / 60, hr: 60, h: 60 }[durationUnit];
  const minutes =
    scale && +duration > 0
      ? +duration * scale
      : (timestamp(endDate) - start) / 60000;
  if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 7 * 1440) return;
  const distance =
    +totalDistance * { km: 1, m: 0.001, mi: 1.609344 }[totalDistanceUnit];
  const day = workoutActivityType
    .slice("HKWorkoutActivityType".length)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .slice(0, 60);
  return {
    source: "Apple Health",
    day,
    date: new Date(start).toISOString(),
    localDate: startDate.slice(0, 10),
    minutes: Math.max(1, Math.round(minutes)),
    ...(distance > 0 && distance < 10000
      ? { distanceKm: Math.round(distance * 100) / 100 }
      : {}),
  };
}

// Runs in a worker. Do not read medical records, route files, or archive metadata into the profile.
export async function readAppleHealth(file, progress = () => {}) {
  if (!/\.(xml|zip)$/i.test(file.name)) throw Error(badFile);
  const fatSources = new Map();
  const steps = new Map(),
    workouts = [];
  let depth = 0;
  const xml = new SaxesParser();
  xml.on("opentag", ({ name, attributes: a }) => {
    depth++;
    if (depth === 1 && name !== "HealthData") throw Error(badFile);
    if (depth !== 2) return;
    if (
      name === "Record" &&
      a.type === "HKQuantityTypeIdentifierBodyFatPercentage"
    ) {
      const time = timestamp(a.startDate || "");
      const value = Number(a.value);
      if (
        !Number.isFinite(time) ||
        !(value > 0 && value < 100) ||
        a.unit !== "%"
      )
        return;
      const day = a.startDate.slice(0, 10);
      if (new Date(day + "T00:00:00Z").toISOString().slice(0, 10) !== day)
        return;
      const source = (a.sourceName || "Unknown device").slice(0, 100);
      if (!fatSources.has(source)) fatSources.set(source, new Map());
      const samples = fatSources.get(source);
      if (samples.size >= 30000 || fatSources.size > 100) throw Error(tooLarge);
      // Apple Health percentage quantities may be exported as a fraction.
      const fat = Math.round((value < 1 ? 100 * value : value) * 100) / 100;
      if (
        fat > 0 &&
        fat < 100 &&
        (!samples.has(day) || samples.get(day).time < time)
      )
        samples.set(day, { time, fat });
      return;
    }
    if (name === "Workout") {
      const w = workout(a);
      if (w) workouts.push(w);
      if (workouts.length > 50000) throw Error(tooLarge);
    }
    if (
      name !== "Record" ||
      a.type !== "HKQuantityTypeIdentifierStepCount" ||
      !a.startDate ||
      !a.value
    )
      return;
    const date = a.startDate.slice(0, 10);
    const value = Number(a.value);
    if (
      !Number.isFinite(timestamp(a.startDate)) ||
      !Number.isInteger(value) ||
      value < 0 ||
      value > 200000
    )
      return;
    const source = (a.sourceName || "Unknown device").slice(0, 100);
    if (!steps.has(source)) steps.set(source, new Map());
    const dates = steps.get(source);
    const prev = dates.get(date) || { count: 0 };
    if (
      prev.start === a.startDate &&
      prev.end === a.endDate &&
      prev.last === value
    )
      return;
    dates.set(date, {
      count: prev.count + value,
      start: a.startDate,
      end: a.endDate,
      last: value,
    });
    if (steps.size > 100 || dates.size > 30000) throw Error(tooLarge);
  });
  xml.on("closetag", () => depth--);
  await readExport(file, {
    entryName: /(^|\/)export\.xml$/i,
    maxExpanded: maxXml,
    badFile,
    tooLarge,
    progress,
    onText(text, final) {
      xml.write(text);
      if (final) xml.close();
    },
  });
  const devices = [...steps]
    .map(([name, days]) => ({
      name,
      days: [...days]
        .filter(([, v]) => v.count <= 200000)
        .map(([day, v]) => [day, v.count])
        .sort(([a], [b]) => a.localeCompare(b)),
    }))
    .filter((x) => x.days.length);
  const bodyFat = [...fatSources]
    .map(([name, days]) => ({
      name,
      days: [...days]
        .map(([date, v]) => [date, v.fat])
        .sort(([a], [b]) => a.localeCompare(b)),
    }))
    .filter((x) => x.days.length);
  if (!devices.length && !workouts.length && !bodyFat.length)
    throw Error("No steps, body fat or workouts were found in this export.");
  return { devices, workouts, bodyFat };
}
