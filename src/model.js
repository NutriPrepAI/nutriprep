import { coachPlan, programStatus } from "./program.js";
import { preferences, adjustedPlan } from "./adaptations.js";
import { recipes, library } from "./catalog.js";
export const keys = ["cal", "protein", "carbs", "fat", "fibre"];
export const names = ["Calories", "Protein", "Carbs", "Fat", "Fibre"];
export const defaults = {
  cal: 1800,
  protein: 125,
  carbs: 200,
  fat: 55,
  fibre: 30,
  stepGoal: 8000,
  waterGoal: 2500,
  sleepGoal: 8,
  diet: "All",
  goal: "Body recomposition",
};
export const types = ["Breakfast", "Lunch", "Dinner", "Snack"];
export const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const diets = [
  "All",
  "Vegetarian",
  "Vegan",
  "Chicken",
  "Egg-inclusive vegetarian",
  "Dairy-free",
  "Gluten-free ingredients",
];
export const localDay = (d = new Date()) =>
  new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const delta = (date, n) => {
  const d = new Date(date + "T12:00");
  d.setDate(d.getDate() + n);
  return localDay(d);
};
export const weekday = (d) => (new Date(d + "T12:00").getDay() + 6) % 7;
export const formatDay = (
  d,
  opt = { weekday: "short", day: "numeric", month: "short" },
) => new Date(d + "T12:00").toLocaleDateString("en-GB", opt);
export const round = (n) => Math.round(n * 10) / 10;
export const number = (n) => Math.round(n).toLocaleString("en-US");
export const total = (meals) =>
  Object.fromEntries(
    keys.map((k) => [
      k,
      round((meals || []).reduce((s, m) => s + (Number(m[k]) || 0), 0)),
    ]),
  );
export const water = (s, d) =>
  s.studioWater[d] ?? (s.habits[d]?.water || 0) * 250;
export function normalise(record) {
  if (!record || typeof record !== "object" || Array.isArray(record))
    throw Error("Unrecognised NutriPrep record. No changes made.");
  const s = structuredClone(record);
  for (const k of [
    "meals",
    "settings",
    "steps",
    "weights",
    "health",
    "habits",
    "studioWater",
    "groceries",
  ]) {
    s[k] ??= {};
    if (typeof s[k] !== "object" || Array.isArray(s[k]))
      throw Error("Invalid " + k + " record.");
  }
  for (const k of [
    "studioFavourites",
    "work",
    "studioSessions",
    "importedWorkouts",
    "studioWalks",
    "dailyPlans",
    "progressPhotos",
  ]) {
    s[k] ??= [];
    if (!Array.isArray(s[k])) throw Error("Invalid " + k + " history.");
  }
  if (
    Object.values(s.meals).some(
      (a) =>
        !Array.isArray(a) ||
        a.some(
          (m) =>
            !m ||
            typeof m.name !== "string" ||
            keys.some((k) => m[k] != null && !Number.isFinite(+m[k])),
        ),
    )
  )
    throw Error("Invalid diary entries.");
  s.supplements ??= { items: [], logs: {}, time: "07:00" };
  s.studioTraining ??= {
    days: [0, 1, 3, 4],
    split: "Upper / Lower",
    ...s.schedule,
  };
  s.studioTraining.custom ??= {};
  return s;
}
export function backup(raw) {
  const record = JSON.parse(raw);
  if (!record?.settings || !record?.meals || !Array.isArray(record.work))
    throw Error("Choose an unlocked NutriPrep JSON backup.");
  const s = normalise(record);
  const badDay = (day) =>
    typeof day !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    delta(day, 0) !== day;
  const sessions = [
    ...s.studioSessions,
    s.studioActive,
    s.activeTraining,
  ].filter(Boolean);
  const invalidSessions = sessions.some(
    (a) =>
      !Array.isArray(a.items) ||
      a.items.some(
        (it) =>
          typeof it?.name !== "string" ||
          !Array.isArray(it.sets) ||
          it.sets.some(
            (set) =>
              !set ||
              typeof set !== "object" ||
              !Number.isFinite(+set.reps) ||
              !Number.isFinite(+(set.weight ?? 0)),
          ),
      ),
  );
  const invalidRoutine = (items) =>
    !Array.isArray(items) ||
    items.some((x) => typeof x !== "string" && typeof x?.name !== "string");
  const invalidWorkouts = [
    s.studioTraining,
    ...Object.values(s.studioTraining.variants ?? {}),
  ].some(
    (split) =>
      !split ||
      Object.values(split.custom ?? {}).some(invalidRoutine) ||
      Object.values(split.focusWorkouts ?? {}).some(
        (day) =>
          !day ||
          typeof day !== "object" ||
          Object.values(day).some(invalidRoutine),
      ),
  );
  if (
    invalidSessions ||
    invalidWorkouts ||
    s.studioWalks.some(
      (w) =>
        !w ||
        w.source !== "NutriPrep" ||
        (w.gain != null && (!Number.isFinite(w.gain) || w.gain < 0)) ||
        (w.favourite != null && typeof w.favourite !== "boolean") ||
        !["Walk", "Run"].includes(w.day) ||
        (w.kmTimes != null &&
          (!Array.isArray(w.kmTimes) ||
            w.kmTimes.length > 500 ||
            w.kmTimes.some(
              (time, i) =>
                !Number.isFinite(time) ||
                time <= (w.kmTimes[i - 1] || 0) ||
                time > w.seconds + 1,
            ))) ||
        !Number.isFinite(Date.parse(w.date)) ||
        badDay(w.localDate) ||
        !Number.isInteger(w.steps) ||
        w.steps < 0 ||
        w.steps > 200000 ||
        !Number.isFinite(w.seconds) ||
        w.seconds < 1 ||
        !Number.isFinite(w.minutes) ||
        w.minutes <= 0 ||
        !Number.isFinite(w.distanceKm) ||
        w.distanceKm < 0 ||
        w.distanceKm > 500,
    ) ||
    s.importedWorkouts.some(
      (w) =>
        !w ||
        !["Apple Health", "Strava"].includes(w.source) ||
        typeof w.day !== "string" ||
        !Number.isFinite(Date.parse(w.date)) ||
        badDay(w.localDate) ||
        !(w.minutes > 0) ||
        !Number.isFinite(w.minutes),
    ) ||
    [s.studioActive, s.activeTraining].some(
      (a) => a != null && (!Number.isInteger(a.index) || !a.items?.[a.index]),
    ) ||
    s.work.some(
      (w) =>
        !Array.isArray(w?.entries) ||
        w.entries.some((entry) => typeof entry?.name !== "string"),
    ) ||
    s.studioFavourites.some((m) => typeof m?.name !== "string") ||
    s.dailyPlans.some(
      (p) =>
        !Array.isArray(p?.items) ||
        p.items.some((x) => !recipes[x?.i] || !(x.q > 0)),
    ) ||
    !Array.isArray(s.studioTraining.days) ||
    !Array.isArray(s.supplements.items) ||
    !s.supplements.logs ||
    s.progressPhotos.some(
      (p) => badDay(p.date) || !/^data:image\/jpeg;base64,/.test(p.data),
    ) ||
    Object.keys(s.meals).some(badDay)
  )
    throw Error("Backup validation failed. No data was changed.");
  return s;
}
export const matches = (r, diet) => {
  const list = r[2].map((x) => x[0]).join(" ");
  const egg = /\beggs?\b/i.test(list),
    dairy = /paneer|yogurt|cheese|whey/i.test(list),
    wheat = /flour|wheat|pasta/i.test(list);
  return (
    !diet ||
    diet === "All" ||
    (diet === "Chicken" && r[1] === "Chicken") ||
    (diet === "Vegetarian" && r[1] === "Vegetarian" && !egg) ||
    (diet === "Egg-inclusive vegetarian" && r[1] === "Vegetarian") ||
    (diet === "Vegan" && r[1] === "Vegetarian" && !egg && !dairy) ||
    (diet === "Dairy-free" && !dairy) ||
    (diet === "Gluten-free ingredients" && !wheat)
  );
};
export function fromRecipe({ i, q = 1, t }) {
  const r = recipes[i];
  return {
    name: r[0],
    servings: q,
    type: t || r[6][0],
    recipe: i,
    ...Object.fromEntries(keys.map((k, j) => [k, round(r[3][j] * q)])),
  };
}
export function groceries(items) {
  const list = new Map();
  for (const { i, q } of items)
    for (const [n, g] of recipes[i][2])
      list.set(n, round((list.get(n) || 0) + g * q));
  return [...list.entries()];
}
export function estimate(data, portions) {
  if (
    data.isFood === false ||
    !Array.isArray(data.items) ||
    !data.items.length ||
    data.items.length > 60
  )
    throw Error("No foods detected. Try a clearer photo.");
  const meals = data.items.map((x, i) => {
    if (
      !x ||
      !Number.isFinite(x.grams) ||
      x.grams <= 0 ||
      typeof x.name !== "string"
    )
      throw Error("Invalid portion estimate.");
    const ratio = (portions?.[i] ?? x.grams) / x.grams;
    return Object.fromEntries(
      keys.map((k) => {
        const value = x[k === "cal" ? "calories" : k];
        if (
          !Number.isFinite(value) ||
          value < 0 ||
          !Number.isFinite(value * ratio) ||
          ratio < 0
        )
          throw Error("Invalid nutrition estimate.");
        return [k, value * ratio];
      }),
    );
  });
  return { name: String(data.mealName || "Scanned meal"), ...total(meals) };
}
export const musclePairs = ["Back & Biceps", "Chest & Triceps", "Legs & Core"];
// Prioritise different movement patterns before filling from available equipment.
const preferredExercises = {
  "Back & Biceps": [
    "Lat pulldown",
    "Seated row",
    "Dumbbell row",
    "Dumbbell curl",
    "Hammer curl",
  ],
  "Chest & Triceps": [
    "Bench press",
    "Incline dumbbell press",
    "Cable fly",
    "Triceps pushdown",
    "Overhead triceps extension",
  ],
  "Legs & Core": [
    "Leg press",
    "Leg curl",
    "Hip abduction",
    "Dead bug",
    "Plank",
  ],
};
export const splits = {
  "Muscle pairs": musclePairs,
  "Full body": ["Full body"],
  "Upper / Lower": ["Upper", "Lower"],
  "Push / Pull / Legs": ["Push", "Pull", "Legs"],
  Arnold: ["Chest & back", "Shoulders & arms", "Legs"],
  Bro: ["Chest", "Back", "Shoulders", "Legs", "Arms"],
  "PPL + Upper / Lower": ["Push", "Pull", "Legs", "Upper", "Lower"],
  "Upper / Lower / Full body": ["Upper", "Lower", "Full body"],
  "Strength & hypertrophy": ["Upper", "Lower", "Push", "Pull"],
  Custom: ["Full body"],
};
const groups = {
  "Back & Biceps": ["Back", "Back", "Back", "Biceps", "Biceps"],
  "Chest & Triceps": ["Chest", "Chest", "Chest", "Triceps", "Triceps"],
  "Legs & Core": ["Legs", "Hamstrings", "Glutes", "Core", "Core"],
  Push: ["Chest", "Shoulders", "Triceps", "Chest", "Shoulders", "Triceps"],
  Pull: ["Back", "Biceps", "Back", "Shoulders", "Biceps", "Back"],
  Upper: ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Back"],
  Lower: ["Legs", "Hamstrings", "Glutes", "Calves", "Legs", "Core"],
  Arms: ["Biceps", "Triceps", "Biceps", "Triceps"],
  "Full body": ["Legs", "Chest", "Back", "Hamstrings", "Shoulders", "Core"],
  "Chest & back": ["Chest", "Back", "Chest", "Back"],
  "Shoulders & arms": ["Shoulders", "Biceps", "Triceps", "Shoulders"],
};
library.push(
  [
    "Bench press",
    "Chest",
    "Barbells",
    "Plant your feet and lower the bar with control. Use safety arms or a spotter.",
  ],
  [
    "Squat",
    "Legs",
    "Barbells",
    "Brace and keep your heels planted. Use safety arms.",
  ],
  ["Bicep curl", "Biceps", "Dumbbells", "Keep elbows steady and lower slowly."],
  ["Pull-up", "Back", "Bodyweight", "Pull smoothly without swinging."],
  [
    "Pike push-up",
    "Shoulders",
    "Bodyweight",
    "Keep hips high and lower slowly.",
  ],
  [
    "Close-grip push-up",
    "Triceps",
    "Bodyweight",
    "Keep your elbows close to your torso.",
  ],
);
export const movements = library.map(
  ([name, group, equipment, guide, target]) => ({
    name,
    group,
    equipment,
    guide,
    targetMuscle: target || group,
  }),
);
export const lookup = (name) =>
  movements.find((x) => x.name === name) || { name, group: "Custom" };
export const restricted = (s) =>
  Boolean(
    s.settings.conditions?.length ||
    s.settings.healthnotes?.trim() ||
    s.trainingPrefs?.conditions?.length ||
    s.trainingPrefs?.limits?.length ||
    s.trainingPrefs?.notes?.trim(),
  );
export function trainingFocus(p, day) {
  const index = p.days.indexOf(day);
  if (index < 0) return "Rest & recovery";
  const split =
    {
      "Arnold split": "Arnold",
      "Bro split": "Bro",
      "Body-part split": "Bro",
      Automatic:
        p.days.length <= 3
          ? "Full body"
          : p.days.length === 4
            ? "Upper / Lower"
            : "Push / Pull / Legs",
    }[p.split] || p.split;
  const cycle = splits[split] || splits["Full body"];
  return (
    (p.assign?.[day] === "Rest" ? null : p.assign?.[day]) ||
    cycle[index % cycle.length]
  ).replace(/^(Upper|Lower) body$/, "$1");
}

export function plan(s, day, today = localDay()) {
  const base = basePlan(s, day);
  if (
    !s.trainerGoal ||
    restricted(s) ||
    base.adjusted ||
    base.blocked ||
    !base.items.length
  )
    return base;
  const equipment = s.trainingPrefs?.equipment;
  const pool = movements.filter(
    (x) => !equipment?.length || equipment.includes(x.equipment),
  );
  return coachPlan(
    base,
    programStatus(s, today),
    pool,
    s.trainingPrefs?.duration,
  );
}

function basePlan(s, day) {
  const p = s.studioTraining;
  const focus = trainingFocus(p, day);
  if (!p.days.includes(day)) return { focus, items: [] };
  const saved = p.focusWorkouts?.[day];
  const custom = saved
    ? saved[focus]
    : (p.custom[day] ?? (p.ignoreLegacy ? null : s.customWorkouts?.[day]));
  const profile = preferences(s);
  const original = custom?.map((i) =>
    typeof i === "string" ? lookup(i) : { ...lookup(i.name), ...i },
  );
  if (!profile.enabled) {
    if (original) return { focus, items: original, custom: true };
    if (restricted(s)) return { focus, items: [], blocked: true };
  }
  const items = [];
  const pool = movements.filter(
    (x) =>
      !s.trainingPrefs?.equipment?.length ||
      s.trainingPrefs.equipment.includes(x.equipment),
  );
  const key = focus === "Legs" ? "Lower" : focus;
  const list = Object.hasOwn(groups, key) ? groups[key] : Array(5).fill(focus);
  const preferred = musclePairs.includes(focus)
    ? preferredExercises[focus]
    : [];
  const ordered = [
    ...preferred
      .map((name) => pool.find((x) => x.name === name))
      .filter(Boolean),
    ...pool,
  ];
  for (const g of list) {
    const match = ordered.find((x) => x.group === g && !items.includes(x));
    if (match) items.push(match);
  }
  if (profile.enabled)
    return adjustedPlan(
      s,
      profile,
      movements,
      focus,
      list,
      original || items,
      day,
    );
  if (preferred.length) {
    const missing = focus
      .split(" & ")
      .filter(
        (group) =>
          !items.some(
            (x) =>
              x.group === group ||
              (group === "Legs" && ["Hamstrings", "Glutes"].includes(x.group)),
          ),
      );
    if (missing.length) return { focus, items, missing };
  }
  return { focus, items };
}
export const sessionDay = (a) =>
  a.localDate ||
  (!a.date
    ? localDay()
    : a.date.length === 10
      ? a.date
      : localDay(new Date(a.date)));
export const active = (s) => s.studioActive || s.activeTraining;
export const setsOf = (a) =>
  a.items.flatMap((it) => it.sets.map((set) => ({ ...set, name: it.name })));
export function demo() {
  const d = localDay(),
    day = weekday(d);
  const s = normalise({
    settings: {
      ...defaults,
      name: "",
      weight: 63,
      height: 170,
      age: 29,
      sex: "Male",
      onboarded: true,
    },
    studioTraining: {
      split: "Push / Pull / Legs",
      days: [
        day,
        (day + 1) % 7,
        (day + 2) % 7,
        (day + 4) % 7,
        (day + 5) % 7,
      ].sort((a, b) => a - b),
      assign: Object.fromEntries(
        Array.from({ length: 7 }, (_, i) => [
          i,
          ["Push", "Pull", "Legs", "Rest", "Push", "Pull", "Rest"][
            (i + 7 - day) % 7
          ],
        ]),
      ),
      custom: {
        [day]: [
          "Bench press",
          "Incline dumbbell press",
          "Shoulder press",
          "Triceps pushdown",
          "Lateral raise",
          "Cable fly",
        ],
      },
    },
  });
  const meals = [
    {
      type: "Breakfast",
      name: "Greek Yogurt Bowl",
      cal: 430,
      protein: 32,
      carbs: 50,
      fat: 12,
      fibre: 6,
      servings: 1,
    },
    {
      type: "Lunch",
      name: "Paneer Bowl",
      cal: 646,
      protein: 36,
      carbs: 64,
      fat: 24,
      fibre: 10,
      servings: 1,
    },
    {
      type: "Snack",
      name: "Whey Shake",
      cal: 164,
      protein: 24,
      carbs: 11,
      fat: 3,
      fibre: 2,
      servings: 1,
    },
  ];
  for (let i = 0; i < 7; i++) {
    const date = delta(d, -i);
    s.meals[date] = [
      ...meals,
      ...(i
        ? [
            fromRecipe({
              i: [0, 0, 23, 17, 13, 9, 15][i],
              t: "Dinner",
              q: i % 2 ? 1 : 0.75,
            }),
          ]
        : []),
    ];
    s.steps[date] = [6450, 8120, 7200, 9840, 7952, 6043, 9010][i];
    s.habits[date] = {
      water: i ? 8 : 6,
      sleep: [7.5, 8, 7, 6.5, 8, 7, 7.5][i],
      energy: "Good",
      stress: 2,
    };
    s.weights[date] = [63, 63.1, 63.4, 63.2, 63.6, 63.5, 63.8][i];
  }
  s.health[d] = { weight: 63, fat: 13 };
  s.dailyPlans.push({
    date: d,
    items: [18, 17, 23, 22].map((i, j) => ({ i, q: 1, t: types[j] })),
  });
  s.studioFavourites = [meals[0]];
  s.studioSessions = [
    {
      date: delta(d, -3),
      day: "Pull",
      items: [
        {
          name: "Seated row",
          sets: [
            { reps: 10, weight: 25 },
            { reps: 10, weight: 25 },
          ],
        },
      ],
    },
  ];
  return s;
}

// Fit quarter servings to the saved targets. The chosen recipe pool already reflects diet filters.
export function generatePlan(pool, goals, random = Math.random) {
  if (!pool.length) return [];
  let best,
    lowest = Infinity;
  const choices = types.map((t) => {
    const options = pool.filter((i) => recipes[i][6].includes(t));
    return options.length ? options : pool;
  });
  for (let attempt = 0; attempt < 180; attempt++) {
    const used = new Set();
    const items = choices.map((list, j) => {
      const remaining = list.filter((i) => !used.has(i));
      const options = remaining.length ? remaining : list;
      const i = options[Math.floor(random() * options.length)];
      used.add(i);
      return { i, t: types[j], q: 1 };
    });
    const scale = goals.cal / total(items.map(fromRecipe)).cal;
    for (const m of items)
      m.q = Math.min(
        2,
        Math.max(0.5, Math.round(4 * scale + random() - 0.5) / 4),
      );
    const v = total(items.map(fromRecipe));
    const score =
      3 * Math.abs(v.cal / goals.cal - 1) +
      Math.abs(v.protein / goals.protein - 1) +
      0.4 * Math.max(0, 1 - v.fibre / goals.fibre) +
      0.35 * (items.length - used.size);
    if (score < lowest) {
      lowest = score;
      best = items;
    }
  }
  return best;
}
