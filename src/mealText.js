import { round, types, estimate, keys } from "./model.js";

// Approximate portions used only for offline practice. Values are per 100 g.
// [food, default grams, grams per cup, kcal, protein, carbs, fat, fibre, aliases]
const foods = [
  [
    "Boiled egg",
    50,
    null,
    155,
    12.6,
    1.1,
    10.6,
    0,
    "egg|eggs|boiled eggs|hard boiled egg|hard boiled eggs",
  ],
  ["Roti", 40, null, 280, 9.6, 48, 6.5, 7, "rotis|chapati|chapatis"],
  ["Dal", 200, 200, 105, 6, 16, 2, 5, "daal|dhal|lentil dal"],
  [
    "Cooked rice",
    150,
    158,
    130,
    2.7,
    28.2,
    0.3,
    0.4,
    "rice|white rice|cooked white rice|bhat",
  ],
  [
    "Chicken breast",
    120,
    140,
    165,
    31,
    0,
    3.6,
    0,
    "chicken|grilled chicken|grilled chicken breast|cooked chicken breast",
  ],
  ["Chicken curry", 200, 240, 150, 13, 6, 8, 1, "chicken tarkari"],
  ["Paneer", 100, 130, 265, 18.3, 1.2, 20.8, 0, "cottage cheese paneer"],
  ["Chickpeas", 100, 164, 164, 8.9, 27.4, 2.6, 7.6, "chana|cooked chickpeas"],
  [
    "Greek yogurt",
    170,
    245,
    73,
    10,
    3.9,
    1.9,
    0,
    "greek yoghurt|plain greek yogurt",
  ],
  ["Dry oats", 40, 80, 379, 13.2, 67.7, 6.5, 10.1, "oats|rolled oats"],
  ["Banana", 118, 150, 89, 1.1, 22.8, 0.3, 2.6, "bananas"],
  ["Apple", 182, 125, 52, 0.3, 13.8, 0.2, 2.4, "apples"],
  ["Whole milk", 250, 245, 61, 3.2, 4.8, 3.3, 0, "milk"],
  [
    "Wholemeal toast",
    30,
    null,
    252,
    12.5,
    43,
    3.5,
    6,
    "toast|bread|wholemeal bread|whole wheat toast",
  ],
  ["Avocado", 150, 150, 160, 2, 8.5, 14.7, 6.7, "avocados"],
];
const aliases = new Map(
  foods.flatMap((row) =>
    [row[0].toLowerCase(), ...row.at(-1).split("|")].map((key) => [key, row]),
  ),
);
export const mealExamples = [
  "2 eggs, 1 roti and a cup of dal",
  "150 g chicken breast, 1 cup of rice",
  "40 g oats, 1 banana and 200 ml milk",
];
const hint =
  "Sample mode recognises a small food list. Try an example, enter manually or sign in for Gemini.";
const counts = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, half: 0.5 };
export function sampleDescription(description) {
  const chunks = description
    .trim()
    .toLowerCase()
    .replace(/^(?:for )?(?:breakfast|lunch|dinner|snack)\s*[:,-]?\s*/, "")
    .replace(/^i (?:had|ate)\s+/, "")
    .replace(/[.!]$/, "")
    .split(/[,;+\n]|\b(?:and|with)\b/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (!chunks.length || chunks.length > 16) throw Error(hint);
  const items = chunks.map((text) => {
    const match =
      /^(?:(1\/2|½|\d+(?:\.\d+)?|an?\b|one\b|two\b|three\b|four\b|half\b)\s*)?(?:(grams?|g|ml|cups?|slices?)\s+(?:of\s+)?)?(.+)$/.exec(
        text,
      );
    if (!match) throw Error(hint);
    const [, amount, unit, food] = match;
    const row = aliases.get(food);
    if (!row) throw Error(hint);
    const [name, serving, cup, ...nutrients] = row;
    const n = !amount
      ? 1
      : (counts[amount] ??
        (["1/2", "½"].includes(amount) ? 0.5 : Number(amount)));
    let size = serving;
    if (unit?.startsWith("cup")) size = cup;
    if (unit?.startsWith("g") || unit === "ml") size = 1;
    if (
      (unit === "ml" && name !== "Whole milk") ||
      (unit?.startsWith("slice") && name !== "Wholemeal toast")
    )
      throw Error(hint);
    const grams = round(size * n);
    if (!grams || grams > 10000) throw Error(hint);
    const values = nutrients.slice(0, 5).map((x) => round((x * grams) / 100));
    const [calories, protein, carbs, fat, fibre] = values;
    return { name, grams, calories, protein, carbs, fat, fibre };
  });
  return {
    isFood: true,
    mealName: items
      .map((x) => x.name)
      .join(", ")
      .slice(0, 140),
    items,
    notes:
      "Approximate sample portions. Check the weights and preparation before logging.",
  };
}

export function mealType(description) {
  return (
    types.find((t) => new RegExp("\\b" + t + "s?\\b", "i").test(description)) ||
    "Snack"
  );
}
export function checkDetection(data) {
  if (
    data?.isFood !== true ||
    !Array.isArray(data.items) ||
    !data.items.length ||
    data.items.length > 16 ||
    data.items.some(
      (x) =>
        !x || typeof x.name !== "string" || !x.name.trim() || x.grams > 10000,
    )
  ) {
    throw Error("No foods detected. Include foods and amounts for one meal.");
  }
  const totals = estimate(data);
  if (keys.some((k) => totals[k] > (k === "cal" ? 50000 : 5000)))
    throw Error("Check the amounts and enter one meal at a time.");
  return data;
}
