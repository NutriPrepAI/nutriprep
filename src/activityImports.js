import { applyHealth } from "./health.js";
import { sessionDay } from "./model.js";
export const allWorkouts = (s) => [
  ...s.studioSessions,
  ...s.work,
  ...(s.studioWalks || []),
  ...(s.importedWorkouts || []),
];

export function reviewActivities(
  s,
  data,
  { device, from, to, includeWorkouts, replace, fatDevice, replaceFat },
) {
  const inRange = (day) => day >= from && day <= to;
  const steps = [],
    workouts = [];
  let skippedSteps = 0,
    duplicates = 0;
  for (const [day, value] of data.devices.find((d) => d.name === device)
    ?.days || []) {
    if (!inRange(day)) continue;
    const old = s.steps[day] ?? s.health[day]?.steps;
    if (old != null && (!replace || value === old)) {
      skippedSteps++;
      continue;
    }
    steps.push([day, { steps: value }]);
  }
  const bodyFat = [];
  let keptFat = 0;
  for (const [day, fat] of data.bodyFat?.find(
    (source) => source.name === fatDevice,
  )?.days || []) {
    if (!inRange(day)) continue;
    const old = s.health[day]?.fat;
    if (old != null && (!replaceFat || old === fat)) keptFat++;
    else bodyFat.push([day, { fat }]);
  }
  const dates = new Map();
  const ids = new Set();
  function remember(w) {
    if (w.externalId) ids.add(w.externalId);
    const date = sessionDay(w);
    if (!dates.has(date)) dates.set(date, []);
    dates.get(date).push(Date.parse(w.date));
  }
  allWorkouts(s).forEach(remember);
  if (includeWorkouts)
    for (const w of data.workouts) {
      if (!inRange(w.localDate)) continue;
      if (
        (w.externalId && ids.has(w.externalId)) ||
        dates
          .get(w.localDate)
          ?.some((start) => Math.abs(start - Date.parse(w.date)) <= 60000)
      ) {
        duplicates++;
        continue;
      }
      workouts.push(w);
      remember(w);
    }
  return { steps, workouts, skippedSteps, duplicates, bodyFat, keptFat };
}
export function saveActivities(s, proposed) {
  applyHealth(s, proposed.steps);
  applyHealth(s, proposed.bodyFat || []);
  if (proposed.workouts.length) {
    s.importedWorkouts ??= [];
    s.importedWorkouts.push(...proposed.workouts);
  }
}
