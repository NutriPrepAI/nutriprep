// Calendar arithmetic stays on whole civil days across daylight-saving changes.
const dayMs = 86400000;
const civil = (date) => Date.parse(date + "T00:00:00Z");
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
export const horizons = [1, 3, 6, 9, 12];
export const aims = [
  "General fitness",
  "Strength",
  "Build muscle",
  "Endurance",
];
export function endDate(start, months) {
  const date = new Date(civil(start));
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const last = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
  date.setUTCDate(Math.min(last, day));
  return iso(date);
}

export function programStatus(s, today) {
  const selected = s.trainerGoal;
  if (
    !horizons.includes(selected?.months) ||
    !/^\d{4}-\d\d-\d\d$/.test(selected.start) ||
    !Number.isFinite(civil(selected.start)) ||
    selected.start > today ||
    selected.start < "2000-01-01" ||
    selected.start > "9900-01-01"
  )
    return null;
  const { start, months } = selected;
  const goal = aims.includes(s.trainingPrefs?.goal)
    ? s.trainingPrefs.goal
    : aims[0];
  const end = endDate(start, months);
  const length = (civil(end) - civil(start)) / dayMs;
  const days = s.studioTraining.days;
  const offset = (new Date(civil(start)).getUTCDay() + 6) % 7;
  const target = days.reduce(
    (total, d) => total + Math.floor((length + 6 - ((d + 7 - offset) % 7)) / 7),
    0,
  );
  const elapsed = Math.round((civil(today) - civil(start)) / dayMs);
  const complete = today >= end;
  const week = Math.min(Math.ceil(length / 7), 1 + Math.floor(elapsed / 7));
  const sessions = s.studioSessions.filter((w) => {
    const date = w.localDate || w.date?.slice(0, 10);
    return (
      date >= start &&
      date < end &&
      date <= today &&
      w.items?.some((x) => x.sets?.length)
    );
  });
  const trained = new Set(
    sessions.map((w) => w.localDate || w.date.slice(0, 10)),
  );
  const since = iso(civil(today) - 14 * dayMs);
  const recent = [...trained].some((d) => d >= since);
  const check = s.habits[today] || {};
  const tired =
    check.energy === "Low" ||
    check.stress >= 4 ||
    (check.sleep != null && check.sleep < 6);
  const easy = tired || week % 4 === 0;
  const phase = complete
    ? "Complete"
    : tired
      ? "Recovery"
      : easy
        ? "Lighter week"
        : week === 1 || !recent || trained.size < 2
          ? "Foundation"
          : elapsed >= length * 0.75
            ? "Consolidate"
            : "Build";
  return {
    start,
    end,
    months,
    goal,
    week,
    weeks: Math.ceil(length / 7),
    complete,
    target,
    done: trained.size,
    sessions,
    phase,
    easy,
    tired,
    trainedToday: trained.has(today),
  };
}

const favourites = {
  Strength: [
    "Chest press",
    "Leg press",
    "Seated row",
    "Dumbbell press",
    "Lat pulldown",
    "Machine shoulder press",
    "Hammer curl",
    "Triceps pushdown",
    "Glute bridge",
    "Leg curl",
    "Dead bug",
  ],
  "Build muscle": [
    "Incline dumbbell press",
    "Chest-supported machine row",
    "Leg press",
    "Hip thrust",
    "Seated row",
    "Lateral raise",
    "Cable curl",
    "Overhead cable triceps extension",
    "Lying leg curl",
    "Cable crunch",
  ],
  Endurance: [
    "Push-up",
    "Sit to stand",
    "Band row",
    "Band lateral raise",
    "Band curl",
    "Band pushdown",
    "Glute bridge",
    "Dead bug",
  ],
  "General fitness": [
    "Dumbbell press",
    "Seated row",
    "Goblet squat",
    "Lateral raise",
    "Dumbbell curl",
    "Triceps pushdown",
    "Glute bridge",
    "Dead bug",
  ],
};

// Only re-order the user's available movements inside their existing muscle groups.
// Never override the limited pool selected by injury and health rules.
export function coachPlan(base, status, pool, minutes = 45) {
  if (
    !status ||
    status.complete ||
    base.adjusted ||
    base.blocked ||
    !base.items.length
  )
    return base;
  const { goal, phase, easy, sessions } = status;
  const preferred = favourites[goal];
  const foundation = phase === "Foundation";
  const sets = easy ? 1 : foundation || phase === "Consolidate" ? 2 : 3;
  const rest = goal === "Strength" ? 120 : goal === "Endurance" ? 60 : 90;
  const maxCount = Math.max(
    1,
    Math.floor((Number(minutes) - 5) / ((sets * (45 + rest)) / 60)),
  );
  const picked = [];
  const choices = [
    ...preferred.map((n) => pool.find((x) => x.name === n)).filter(Boolean),
    ...base.items,
    ...pool,
  ];
  const groups = [...new Set(base.items.map((x) => x.group))];
  const ordered = groups.map((g) => base.items.find((x) => x.group === g));
  ordered.push(...base.items.filter((x) => !ordered.includes(x)));
  const source = base.custom ? base.items : ordered.slice(0, maxCount);
  for (const original of source) {
    const x = base.custom
      ? original
      : choices.find(
          (x) =>
            x.group === original.group &&
            !picked.some((p) => p.name === x.name),
        );
    if (!x) continue;
    if (base.custom && (x.target || x.reps || x.group === "Custom")) {
      picked.push(x);
      continue;
    }
    const last = sessions
      .slice()
      .reverse()
      .flatMap((w) => w.items)
      .find((i) => i.name === x.name && i.sets?.length);
    let [min, max] =
      goal === "Strength"
        ? [6, 8]
        : goal === "Endurance"
          ? [12, 15]
          : goal === "Build muscle"
            ? [8, 12]
            : [8, 10];
    if (easy) {
      min = 6;
      max = 8;
    }
    if (x.name === "Plank") {
      min = easy ? 10 : 15;
      max = easy ? 15 : 30;
    }
    if (x.name === "Cycling") {
      min = easy ? 3 : 5;
      max = easy ? 5 : 10;
    }
    const increment = x.name === "Plank" ? 5 : 1;
    const prior = last && Math.min(...last.sets.map((set) => +set.reps));
    const progressed =
      last &&
      last.sets.length >= (last.target || sets) &&
      prior >= min &&
      phase !== "Consolidate" &&
      !easy;
    const suggested = progressed ? Math.min(max, prior + increment) : min;
    const unit =
      x.name === "Plank" ? "sec" : x.name === "Cycling" ? "easy min" : "reps";
    const tip = easy
      ? "Keep the effort easy. Rest instead if needed."
      : progressed && prior < max
        ? "Last session complete. Try " +
          suggested +
          " " +
          unit +
          " if form feels steady."
        : "Choose a comfortable load. Finish with a few reps in reserve.";
    picked.push({
      ...x,
      target: sets,
      reps: min + "–" + max + " " + unit,
      suggested,
      rest,
      tip,
    });
  }
  return { ...base, items: picked, coached: true, phase, goal };
}
