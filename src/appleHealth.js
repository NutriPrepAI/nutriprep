import { Unzip, UnzipInflate } from "fflate";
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
  const zipped = /\.zip$/i.test(file.name);
  if (!zipped && !/\.xml$/i.test(file.name)) throw Error(badFile);
  if (file.size > maxXml) throw Error(tooLarge);
  const steps = new Map(),
    workouts = [];
  let depth = 0,
    total = 0,
    found = false,
    complete = false;
  const xml = new SaxesParser();
  xml.on("opentag", ({ name, attributes: a }) => {
    depth++;
    if (depth === 1 && name !== "HealthData") throw Error(badFile);
    if (depth !== 2) return;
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
  const decoder = new TextDecoder("utf-8", { fatal: true });
  function consume(bytes, final) {
    total += bytes.byteLength;
    if (total > maxXml) throw Error(tooLarge);
    xml.write(decoder.decode(bytes, { stream: !final }));
    if (final) {
      xml.close();
      complete = true;
    }
  }
  const zip = zipped
    ? new Unzip((entry) => {
        if (!/(^|\/)export\.xml$/i.test(entry.name) || found) return;
        if (entry.originalSize > maxXml) throw Error(tooLarge);
        found = true;
        entry.ondata = (error, chunk, final) => {
          if (error) throw error;
          consume(chunk, final);
        };
        entry.start();
      })
    : null;
  zip?.register(UnzipInflate);
  let last = -1;
  try {
    // Keep compressed input chunks small even for very large iPhone exports.
    const block = zipped ? 65536 : 524288;
    for (let pos = 0; pos < file.size; pos += block) {
      const bytes = new Uint8Array(
        await file.slice(pos, pos + block).arrayBuffer(),
      );
      const final = pos + block >= file.size;
      if (zip) zip.push(bytes, final);
      else consume(bytes, final);
      const percent = Math.floor((100 * (pos + bytes.length)) / file.size);
      if (percent !== last) {
        last = percent;
        progress(percent);
      }
    }
  } catch (e) {
    throw Error(e.message === tooLarge ? tooLarge : badFile);
  }
  if (!complete) throw Error(badFile);
  const devices = [...steps]
    .map(([name, days]) => ({
      name,
      days: [...days]
        .filter(([, v]) => v.count <= 200000)
        .map(([day, v]) => [day, v.count])
        .sort(([a], [b]) => a.localeCompare(b)),
    }))
    .filter((x) => x.days.length);
  if (!devices.length && !workouts.length)
    throw Error("No step counts or workouts were found in this export.");
  return { devices, workouts };
}
