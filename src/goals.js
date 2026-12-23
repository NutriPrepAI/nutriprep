import { defaults, localDay, water, total, sessionDay } from "./model.js";
import { dailySteps } from "./walk.js";
import { programStatus } from "./program.js";

export const messages = [
  "Start small. One good choice counts.",
  "Set your own pace today.",
  "A little practice adds up.",
  "Take a moment to notice your progress.",
  "Consistency starts with showing up.",
  "Give yourself credit for the effort.",
  "Rest is part of training too.",
  "Make time for one habit you enjoy.",
  "A fresh day, a fresh chance.",
  "Keep it simple and keep going.",
  "Every check-in helps you learn.",
  "Your effort matters, even on quiet days.",
  "Choose a goal that fits today.",
  "Take it one step at a time.",
];
export const dailyMessage = (day) =>
  messages[
    Math.floor(Date.parse(day + "T00:00:00Z") / 86400000) % messages.length
  ];

export function dailyTargets(s, day = localDay()) {
  const cfg = { ...defaults, ...s.settings };
  const list = [
    [
      "stepGoal",
      "Steps",
      dailySteps(s, day),
      "",
      "Step target reached! Every step added up.",
    ],
    [
      "waterGoal",
      "Water",
      water(s, day),
      "ml",
      "Hydration target reached. Nicely done!",
    ],
    [
      "protein",
      "Protein",
      total(s.meals[day]).protein,
      "g",
      "Protein target reached. Great planning!",
    ],
    [
      "sleepGoal",
      "Sleep",
      s.habits[day]?.sleep || 0,
      "h",
      "Sleep target reached. Nice work!",
    ],
  ].map(([key, label, value, unit, praise]) => ({
    key,
    label,
    value: +value,
    unit,
    praise,
    target: +cfg[key],
    hit: +cfg[key] > 0 && +value >= +cfg[key],
  }));
  const saved =
    s.studioSessions.some(
      (w) =>
        sessionDay(w) === day && w.items?.some((item) => item.sets?.length),
    ) || s.studioWalks.some((w) => w.localDate === day && w.seconds > 0);
  const count = list.filter((x) => x.hit).length;
  return {
    list,
    count,
    saved,
    headline:
      count === 4
        ? "All four goals reached!"
        : saved
          ? "Activity saved. Way to show up!"
          : count
            ? count +
              (count === 1 ? " goal" : " goals") +
              " reached. Well done!"
            : dailyMessage(day),
  };
}
export function milestone(previous, current, day = localDay()) {
  const before = dailyTargets(previous, day),
    after = dailyTargets(current, day);
  const oldPlan = programStatus(previous, day),
    plan = programStatus(current, day);
  if (
    plan?.target > 0 &&
    oldPlan?.target === plan.target &&
    oldPlan.done < plan.target &&
    plan.done >= plan.target
  )
    return { key: "program", text: "You reached your training-day target!" };
  const earned = after.list.filter(
    (x, i) =>
      x.hit && !before.list[i].hit && before.list[i].target === x.target,
  );
  if (earned.length)
    return {
      key: earned.map((x) => x.key).join(","),
      text:
        after.count === 4 || earned.length > 1
          ? after.headline
          : earned[0].praise,
    };
  if (!before.saved && after.saved)
    return { key: "session", text: "You showed up today. Great work!" };
  return null;
}
