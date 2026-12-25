import { gentleGuide, guidedOptions } from "./gentle.js";

// Rules for light activity options. No diagnosis or inference from free-text notes.
// An exercise must be explicitly listed here before it can appear in an adjusted plan.
export const regions = {
  "Knee pain": [
    "knee",
    "Skip loaded knee bends, leg machines that bend the knee and cycling. Avoid standing work if weight bearing hurts.",
  ],
  "Shoulder injury": [
    "shoulder",
    "Skip presses, rows, overhead movements and supporting your weight on your arms.",
  ],
  "Back pain": [
    "back",
    "Avoid loaded bending, twisting, unsupported rows and floor work that loads the trunk.",
  ],
  "Neck pain": [
    "neck",
    "Leave out overhead and upper-body work. Keep your head comfortably supported or neutral.",
  ],
  "Wrist or elbow injury": [
    "grip",
    "Avoid gripping resistance and supporting weight through your hands or elbows.",
  ],
  "Hip or ankle injury": [
    "lower",
    "Skip standing resistance, lower-body loading and cycling. Use only comfortable, supported positions.",
  ],
};
export const conditions = {
  Arthritis: [
    "joint",
    "Choose a comfortable range and skip painful or swollen joints. Select the affected area above too.",
  ],
  Asthma: [
    "aerobic",
    "Build up gradually with a longer warm-up. Follow your asthma action plan and stop for chest tightness or wheezing.",
  ],
  "High blood pressure": [
    "pressure",
    "Use light, moving repetitions. Breathe out on effort and avoid straining or holding your breath. Seek guidance first if your pressure is uncontrolled.",
  ],
  Diabetes: [
    "aerobic",
    "Follow your glucose and medication plan. If you are at risk of low blood sugar, keep fast-acting carbohydrate nearby and stop if symptoms occur.",
  ],
  PCOS: [
    "aerobic",
    "Combine easy aerobic activity with light strength work. Choose a pace you can repeat comfortably.",
  ],
  "High cholesterol": [
    "aerobic",
    "Prioritise regular, easy aerobic work alongside light strength exercises.",
  ],
};
export const review = [
  "New or worsening injury",
  "Recent surgery",
  "Heart condition",
  "Kidney disease",
  "Pregnancy or postpartum",
  "Other restriction",
];
export const limits = {
  "No standing": ["standing", "Use seated or floor positions only."],
  "No floor work": [
    "floor",
    "Skip movements that require getting down to the floor.",
  ],
  "No gripping": ["grip", "Skip handles, hand weights and bands."],
  "No overhead work": ["overhead", "Keep your arms below shoulder level."],
};
const rules = new Map(Object.entries({ ...regions, ...conditions, ...limits }));
const aliases = new Map([
  ["knee injury", "Knee pain"],
  ["shoulder pain", "Shoulder injury"],
  ["lower back pain", "Back pain"],
  ["back injury", "Back pain"],
  ["hypertension", "High blood pressure"],
  ["type 1 diabetes", "Diabetes"],
  ["type 2 diabetes", "Diabetes"],
  ...["hip", "ankle"].flatMap((x) =>
    ["pain", "injury"].map((y) => [x + " " + y, "Hip or ankle injury"]),
  ),
  ...["wrist", "elbow"].flatMap((x) =>
    ["pain", "injury"].map((y) => [x + " " + y, "Wrist or elbow injury"]),
  ),
  ...[...rules.keys(), ...review].map((key) => [key.toLowerCase(), key]),
]);
export function canonical(label) {
  const text = String(label).trim();
  return aliases.get(text.toLowerCase()) || text;
}
export const labels = (values) => {
  const list = Array.isArray(values) ? values : values ? [values] : [];
  return [...new Set(list.map(canonical).filter(Boolean))];
};
export function preferences(s) {
  const prefs = s.trainingPrefs || {};
  const selected = [
    ...new Set([
      ...labels(s.settings.conditions),
      ...labels(prefs.conditions),
      ...labels(prefs.limits),
    ]),
  ];
  const notes = Boolean(s.settings.healthnotes?.trim() || prefs.notes?.trim());
  const needsReview = notes || selected.some((name) => !rules.has(name));
  const flags = new Set(selected.map((name) => rules.get(name)?.[0]));
  const enabled = Boolean(prefs.tailor && (selected.length || notes));
  return {
    selected,
    flags,
    enabled,
    needsReview,
    notes,
    guidance: selected.map((name) => rules.get(name)?.[1]).filter(Boolean),
  };
}

// A tag describes a position or demand to exclude, not a diagnosis.
const options = new Map([
  ["Chest press", ["shoulder", "neck", "grip"]],
  ["Seated row", ["shoulder", "neck", "grip", "back", "lower", "knee"]],
  ["Band row", ["shoulder", "neck", "grip", "standing", "lower", "back"]],
  ["Dumbbell curl", ["shoulder", "neck", "grip", "standing", "lower"]],
  ["Band curl", ["shoulder", "neck", "grip", "standing", "lower"]],
  ["Cable curl", ["shoulder", "neck", "grip", "standing", "lower"]],
  ["Hammer curl", ["shoulder", "neck", "grip", "standing", "lower"]],
  [
    "Triceps pushdown",
    ["shoulder", "neck", "grip", "standing", "lower", "back"],
  ],
  ["Band pushdown", ["shoulder", "neck", "grip", "standing", "lower", "back"]],
  [
    "Lateral raise",
    ["shoulder", "neck", "grip", "standing", "lower", "overhead", "joint"],
  ],
  ["Leg curl", ["knee", "lower"]],
  ["Hip abduction", ["lower", "knee"]],
  ["Seated calf raise", ["lower", "knee"]],
  ["Standing calf raise", ["lower", "standing", "grip", "shoulder", "knee"]],
  ["Glute bridge", ["floor", "lower", "knee", "back", "neck", "shoulder"]],
  [
    "Sit to stand",
    ["lower", "standing", "knee", "back", "shoulder", "joint", "overhead"],
  ],
  [
    "Dead bug",
    ["floor", "back", "shoulder", "lower", "neck", "overhead", "knee"],
  ],
  ["Cycling", ["knee", "lower", "back", "neck", "shoulder", "grip"]],
]);

export const unitFor = (name) =>
  name === "Cycling" ? "min" : name === "Plank" ? "sec" : "reps";
export function lightExercise(x) {
  const cycling = x.name === "Cycling";
  return {
    ...x,
    target: 1,
    reps: cycling ? "3–5 easy min" : "6–8 easy reps",
    light: true,
  };
}
export function tailoredPool(s, library, profile = preferences(s)) {
  if (!profile.enabled || profile.needsReview) return [];
  const equipment = s.trainingPrefs?.equipment;
  const standard = library
    .filter((x) => {
      const tags = options.get(x.name);
      return (
        tags &&
        (!equipment?.length || equipment.includes(x.equipment)) &&
        !tags.some((tag) => profile.flags.has(tag))
      );
    })
    .map(lightExercise);
  if (equipment?.length && !equipment.includes("Bodyweight")) return standard;
  return [...guidedOptions(profile), ...standard];
}

export function withYogaDay(prefs, day, yoga) {
  const days = (Array.isArray(prefs.yogaDays) ? prefs.yogaDays : []).filter(
    (d) => d !== day,
  );
  if (yoga) days.push(day);
  return { ...prefs, yogaDays: days };
}

export function adjustedPlan(
  s,
  profile,
  library,
  focus,
  groups,
  original,
  day,
) {
  const pool = tailoredPool(s, library, profile);
  const yoga = pool.filter((x) => x.group === "Chair yoga");
  const standard = pool.filter((x) => !x.gentle);
  const items = [];
  const add = (x) => {
    if (x && !items.some((item) => item.group === x.group)) items.push(x);
  };
  const byName = (name) => standard.find((x) => x.name === name);
  const aerobic = profile.flags.has("aerobic") || profile.flags.has("pressure");
  if (aerobic) add(byName("Cycling"));

  // Keep the requested split. Offer a guided movement only for a relevant
  // part of the day, even when the user's saved exercise has been ruled out.
  const targets = new Set([...groups, ...original.map((x) => x.group)]);
  for (const x of pool) {
    const guide = gentleGuide(x);
    if (guide?.matches?.some((g) => targets.has(g))) add(x);
  }
  if (focus.includes(" & ")) {
    for (const name of focus.split(" & ")) {
      const group = groups.find((g) => g.toLowerCase() === name.toLowerCase());
      if (group) add(standard.find((x) => x.group === group));
    }
  }
  for (const x of original) add(byName(x.name));
  for (const g of groups) add(standard.find((x) => x.group === g));

  const onlyCardio =
    items.length > 0 && items.every((x) => x.group === "Cardio");
  const yogaOnly = yoga.length > 0 && !items.length;
  const chairYoga =
    yogaOnly ||
    (yoga.length > 0 &&
      Array.isArray(s.trainingPrefs?.yogaDays) &&
      s.trainingPrefs.yogaDays.includes(day));
  const selected = chairYoga
    ? yoga
    : items.slice(
        0,
        profile.flags.has("pressure") || profile.flags.has("joint") ? 3 : 4,
      );
  const bodyweightOff = !profile.needsReview && !yoga.length;
  const reason = profile.needsReview
    ? "An individual plan is needed. Ask your clinician which movements, loads and ranges to use before training."
    : !selected.length
      ? "No exercises for this day match your limits and equipment. Keep your restrictions in place."
      : yogaOnly
        ? "No strength movements match this day. If cleared, you can try chair yoga or rest."
        : chairYoga
          ? "Use a stable chair with a back. Breathe naturally and skip any uncomfortable position."
          : onlyCardio
            ? "Strength work is paused for this day. Only easy cycling matches your limits."
            : selected.some((x) => x.gentle)
              ? "Choose only movements your clinician has cleared. Stay in a pain-free range and stop if symptoms change."
              : "Use light resistance and a comfortable range. Stop if symptoms appear or worsen.";
  return {
    focus,
    scheduled: focus,
    items: selected,
    adjusted: true,
    blocked: !selected.length,
    chairYoga,
    canChooseYoga: yoga.length > 0 && !yogaOnly,
    bodyweightOff,
    reason,
    guidance: profile.guidance,
    omitted: original
      .filter((x) => !selected.some((item) => item.name === x.name))
      .map((x) => x.name),
  };
}
