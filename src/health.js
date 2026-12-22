import { delta } from "./model.js";
export const health = {
  weight: "Weight (kg)",
  fat: "Body fat (%)",
  bmi: "BMI",
  lean: "Lean mass (kg)",
  visceral: "Visceral fat",
  water: "Body water (%)",
  steps: "Steps",
};
export function parseHealth(text) {
  let rows;
  if (text.trim().startsWith("[")) rows = JSON.parse(text);
  else {
    const [line, ...lines] = text.trim().split(/\r?\n/);
    const headings = line.split(",").map((s) => s.trim());
    rows = lines.map((row) =>
      Object.fromEntries(row.split(",").map((s, i) => [headings[i], s.trim()])),
    );
  }
  if (!rows.length) throw Error("No measurements found.");
  return rows.map((row) => {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(row.date) ||
      delta(row.date, 0) !== row.date
    )
      throw Error("Check measurement dates.");
    const values = {};
    for (const k in health) {
      if (row[k] == null || row[k] === "") continue;
      const v = Number(row[k]),
        max = k === "steps" ? 200000 : k === "water" || k === "fat" ? 100 : 500;
      if (
        !Number.isFinite(v) ||
        v < 0 ||
        v > max ||
        (k === "weight" && !v) ||
        (k === "steps" && !Number.isInteger(v))
      )
        throw Error("Check " + health[k] + " values.");
      values[k] = v;
    }
    if (!Object.keys(values).length)
      throw Error("No measurements for " + row.date);
    return [row.date, values];
  });
}
export function applyHealth(d, rows) {
  for (const [day, values] of rows) {
    d.health[day] = { ...d.health[day], ...values };
    if (values.steps != null) d.steps[day] = values.steps;
    if (values.weight) d.weights[day] = values.weight;
  }
}
