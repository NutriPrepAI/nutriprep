import { useMemo, useState } from "react";
import { TrendingUp, Check, ArrowRight } from "lucide-react";
import { useApp, Button } from "./ui";
import { days, localDay, plan, weekday } from "./model";
import { nextTarget } from "./trainingStats";

const rule = (t) =>
  `Reach ${t.cap} reps on ${t.n === 1 ? "your set" : "all " + t.n + " sets"} at one weight in two workouts in a row.`;
const count = (n) => (n === 1 ? "1 set" : n + " sets");
const range = (t) => t.floor + "–" + t.cap + " reps";
const goal = (t) => t.weight + " kg × " + t.reps + " reps";

function description(t) {
  switch (t.stage) {
    case "start":
      return `Choose a comfortable weight for ${count(t.n)} of ${range(t)}. Save your workout to get a personalised target.`;
    case "mixed":
      return "You used different weights last time. Use the same comfortable weight across your working sets to compare workouts.";
    case "repeat":
      return t.completed < t.required
        ? `You logged ${t.completed} of ${t.required} sets last time. Aim for ${count(t.n)} of ${range(t)} at a comfortable weight before adding more.`
        : `Try ${range(t)} on each set. Choose a lighter weight if needed to keep good form.`;
    case "reps":
      return `Last time you did at least ${t.lastReps} reps per set. Aim for ${t.reps} or more on every set if it feels comfortable.`;
    case "confirm":
      return `You reached ${t.cap} reps on every set once. Repeat that at ${t.weight} kg for one more workout before adding weight.`;
    case "hold":
      return "Keep your current weight. No suggested increase fits within the weight limits.";
    case "raise":
      return `You hit ${t.cap}+ reps on every set at ${t.weight} kg twice in a row. If both workouts felt comfortable, try a small increase and start at ${t.floor} reps.`;
  }
}

export function ProgressionPrompt({ target: t, apply, choice }) {
  const [selected, select] = useState(null);
  const raise = t.stage === "raise";
  const step = t.options?.includes(selected) ? selected : t.step;
  const adjustable = raise && t.options.length > 1;
  const weight = raise ? +(t.weight + step).toFixed(3) : t.weight;
  return (
    <section
      className={"load-prompt " + t.stage}
      aria-label="Progressive overload"
    >
      <div className="load-title">
        <TrendingUp /> Progressive overload
      </div>
      <strong>
        {raise
          ? "Ready for more weight?"
          : t.stage === "reps"
            ? "Add one rep"
            : t.stage === "confirm"
              ? "One more workout"
              : t.stage === "start"
                ? "Find your starting weight"
                : "Build consistency"}
      </strong>
      {raise && (
        <div className="weight-step">
          <span>{t.weight} kg</span>
          <ArrowRight />
          <b>{weight} kg</b>
          <span>× {t.floor} reps</span>
        </div>
      )}
      {!raise && t.reps && <b className="rep-aim">{goal(t)}</b>}
      <p>{description(t)}</p>
      {t.reps && (
        <>
          <div className="load-buttons">
            <Button
              className="try-set"
              aria-pressed={choice === "try"}
              onClick={() => apply(weight, t.reps, "try")}
            >
              {raise ? "Try " + weight + " kg" : "Use " + t.reps + " reps"}
            </Button>
            {raise && (
              <Button
                aria-pressed={choice === "keep"}
                onClick={() => apply(t.weight, t.cap, "keep")}
              >
                Keep {t.weight} kg
              </Button>
            )}
          </div>
          <small role="status">
            {choice ? (
              <>
                <Check /> Set filled. Edit as needed, then tap Log set.
              </>
            ) : (
              "Fills this set only. Log the reps you actually complete."
            )}
          </small>
        </>
      )}
      <details>
        <summary>
          {adjustable
            ? "Adjust the increase"
            : raise
              ? "How much should I add?"
              : "When do I add weight?"}
        </summary>
        {adjustable && (
          <label>
            Available increase
            <select
              value={step}
              onChange={(e) => {
                const v = +e.target.value;
                select(v);
                if (choice === "try")
                  apply(+(t.weight + v).toFixed(3), t.floor, "try");
              }}
            >
              {t.options.map((v) => (
                <option key={v} value={v}>
                  +{v} kg → {+(t.weight + v).toFixed(3)} kg
                </option>
              ))}
            </select>
          </label>
        )}
        <p>
          {!raise && rule(t) + " "}Choose a small increase of 5% or less. If no
          weight fits, stay at your current load. Stop if you feel pain.
        </p>
      </details>
    </section>
  );
}

export function ProgressionOverview() {
  const { s } = useApp(),
    today = localDay();
  const [expanded, expand] = useState(false);
  const entries = useMemo(() => {
    const next = [];
    const seen = new Set();
    for (let i = 0; i < 7; i++) {
      const day = (weekday(today) + i) % 7;
      const session = plan(s, day, today);
      for (const item of session.items) {
        if (seen.has(item.name)) continue;
        const target = nextTarget(s, item, session, today);
        if (!target?.weight && target?.stage !== "mixed") continue;
        next.push({ ...target, name: item.name, day: days[day] });
        seen.add(item.name);
      }
    }
    return next.sort(
      (a, b) => Number(b.stage === "raise") - Number(a.stage === "raise"),
    );
  }, [s, today]);
  return (
    <section className="card overload-overview">
      <h2>
        <TrendingUp /> Progressive overload
      </h2>
      <p>
        Build reps first. When you reach the top of your rep range on every set
        at the same weight in two workouts in a row, try a small increase if it
        feels comfortable.
      </p>
      {entries.length === 0 && (
        <small>
          Log a weighted exercise from your plan and save the workout to track
          it here. Lighter and restricted sessions skip weight increases.
        </small>
      )}
      {(expanded ? entries : entries.slice(0, 3)).map((t) => (
        <div key={t.name} className="overload-row">
          <div>
            <b>{t.name}</b>
            <small>
              {t.day} · {count(t.n)} · {range(t)}
            </small>
          </div>
          <div>
            <b>
              {t.stage === "raise"
                ? "Try " + t.load + " kg"
                : t.stage === "reps"
                  ? "Try " + t.reps + " reps"
                  : t.stage === "confirm"
                    ? "Repeat once"
                    : t.stage === "mixed"
                      ? "Use one weight"
                      : "Build consistency"}
            </b>
            <small>
              {t.stage === "raise"
                ? "Up from " + t.weight + " kg"
                : t.stage === "mixed"
                  ? "Across all sets"
                  : t.reps
                    ? goal(t)
                    : "Last time · " + t.weight + " kg"}
            </small>
          </div>
        </div>
      ))}
      {entries.length > 3 && (
        <button className="link" onClick={() => expand(!expanded)}>
          {expanded ? "Show fewer" : "See all " + entries.length + " exercises"}
        </button>
      )}
    </section>
  );
}
