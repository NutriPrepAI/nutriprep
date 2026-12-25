import { useMemo, useState } from "react";
import {
  Trophy,
  CalendarDays,
  Activity,
  ArrowUp,
  ArrowDown,
  GripVertical,
  Timer,
} from "lucide-react";
import { useApp, Button, Row } from "./ui";
import { localDay, delta, formatDay, weekday, days, sessionDay } from "./model";
import {
  trainingStats,
  estimate,
  nextTarget,
  reorderSession,
} from "./trainingStats";

const regions = {
  Chest: "M49 46 Q39 40 29 45 L26 57 Q29 66 48 62Z",
  Shoulders: "M36 37 Q17 37 17 59 L26 55Q26 43 36 37Z",
  Biceps: "M24 59 Q14 59 14 81 L20 85 Q28 73 24 59Z",
  Core: "M48 66 L31 64 Q35 77 34 90 L48 101Z",
  Legs: "M31 96 Q23 111 32 144 L41 144 Q49 126 47 106Z",
  Back: "M49 34 L37 36 Q23 52 30 70 L36 92 L49 95Z",
  Triceps: "M25 57 Q14 60 14 81L21 83 Q27 71 25 57Z",
  Glutes: "M34 94 Q28 98 29 112 Q38 119 49 110 L49 98Z",
  Hamstrings: "M30 116 L32 144 L42 144 L47 115 Q39 120 30 116Z",
  Calves: "M32 150 Q28 159 38 182 L42 180 Q47 156 41 150Z",
};
const front = ["Chest", "Shoulders", "Biceps", "Core", "Legs"];
const back = ["Back", "Shoulders", "Triceps", "Glutes", "Hamstrings", "Calves"];
function Figure({ groups, colour }) {
  return (
    <svg viewBox="0 0 100 205" aria-hidden="true">
      <ellipse cx="50" cy="16" rx="12" ry="15" fill="#41596f" />
      {[1, -1].map((side) => (
        <g
          key={side}
          transform={side === 1 ? "" : "translate(100 0) scale(-1 1)"}
        >
          <path
            fill="#344c63"
            d="M50 25H43L42 32 26 37Q15 39 14 61L10 80Q6 86 6 103L1 117 5 123 13 114 14 105 22 86 29 69 32 88Q23 111 28 134L30 148Q24 157 35 182L32 191 25 197 27 201H44L45 182 46 155 45 143 50 117Z"
          />
          {groups.map((g) => (
            <path key={g} d={regions[g]} fill={colour(g)} />
          ))}
        </g>
      ))}
    </svg>
  );
}

export function StrengthPage() {
  const { s } = useApp();
  const today = localDay();
  const {
    muscles,
    lifts,
    days: training,
    streak,
  } = useMemo(() => trainingStats(s, today), [s, today]);
  const [query, search] = useState("");
  const [selected, select] = useState("");
  const entries = selected
    ? s.studioSessions
        .filter(
          (w) =>
            (w.localDate || Number.isFinite(Date.parse(w.date))) &&
            sessionDay(w) === selected,
        )
        .flatMap((w) => w.items.filter((it) => it.sets.length))
    : [];
  const rows = [...lifts.values()]
    .filter((x) => x.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date));
  const first = delta(today, -weekday(today) - 21);
  const recent = [...muscles.entries()].sort((a, b) =>
    b[1].date.localeCompare(a[1].date),
  );
  const colour = (g) => {
    const date = muscles.get(g)?.date;
    return date === today
      ? "#ffaf65"
      : date >= delta(today, -2)
        ? "#5de6d0"
        : date >= delta(today, -6)
          ? "#519edf"
          : "#526e86";
  };
  return (
    <div className="columns strength-page">
      <div className="stack">
        <section className="card activity-calendar">
          <h2>
            <CalendarDays /> Training weeks
          </h2>
          <div className="distance-total">
            {streak} <span>{streak === 1 ? "week" : "weeks"} in a row</span>
          </div>
          <small>
            One or more saved gym sessions per week. This week is still open.
          </small>
          <div className="streak-days">
            {days.map((d) => (
              <b key={d}>{d.slice(0, 2)}</b>
            ))}
            {Array.from({ length: 28 }, (_, i) => {
              const date = delta(first, i),
                logged = training.has(date);
              return (
                <button
                  type="button"
                  disabled={!logged}
                  aria-pressed={selected === date}
                  onClick={() => select(selected === date ? "" : date)}
                  key={date}
                  aria-label={formatDay(date) + (logged ? ", trained" : "")}
                  aria-current={date === today ? "date" : undefined}
                  className={logged ? "trained" : date > today ? "future" : ""}
                >
                  {Number(date.slice(-2))}
                </button>
              );
            })}
          </div>
          {selected ? (
            <div className="day-detail">
              <b>{formatDay(selected)}</b>
              {entries.map((it, i) => (
                <div className="spread" key={i}>
                  <span>{it.name}</span>
                  <small>
                    {it.sets.length} {it.sets.length === 1 ? "set" : "sets"}
                  </small>
                </div>
              ))}
            </div>
          ) : (
            training.size > 0 && (
              <small>Tap a training day to see your exercises.</small>
            )
          )}
        </section>
        <section className="card muscle-map">
          <h2>
            <Activity /> Muscle recovery
          </h2>
          <p>
            See which muscles you trained recently. Rest if you feel sore or
            fatigued. Colours show time since training and cannot measure
            recovery.
          </p>
          <div className="anatomy">
            <Figure groups={front} colour={colour} />
            <Figure groups={back} colour={colour} />
            <div>
              {[
                ["Today", "#ffaf65"],
                ["1–2 days", "#5de6d0"],
                ["3–6 days", "#519edf"],
                ["Earlier or none", "#526e86"],
              ].map(([text, c]) => (
                <small key={text}>
                  <i style={{ background: c }} />
                  {text}
                </small>
              ))}
            </div>
          </div>
          {recent.length === 0 && (
            <small>
              Save a workout with at least one set to see muscle groups here.
            </small>
          )}
          {recent.map(([group, entry]) => (
            <div key={group} className="muscle-line">
              <i style={{ background: colour(group) }} />
              <b>{group}</b>
              <small>
                {entry.count} {entry.count === 1 ? "set" : "sets"} ·{" "}
                {formatDay(entry.date)}
              </small>
            </div>
          ))}
        </section>
      </div>
      <section className="card best-lifts">
        <h2>
          <Trophy /> Strength records
        </h2>
        <p>
          Heaviest logged set for each exercise and best estimated one-rep max
          (1RM).
        </p>
        {!!lifts.size && (
          <input
            type="search"
            placeholder="Find a lift"
            aria-label="Find a lift"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        )}
        {!rows.length && (
          <small>
            {lifts.size
              ? "No matching lifts."
              : "Log a weighted set and save your workout to see your personal bests."}
          </small>
        )}
        {rows.map((r) => (
          <div className="lift-best" key={r.name}>
            <b>{r.name}</b>
            <small>
              {formatDay(r.date, {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </small>
            <strong>
              {r.max} kg × {r.reps}
            </strong>
            <small>
              {r.best ? "Est. 1RM " + r.best + " kg" : "No estimate"}
            </small>
          </div>
        ))}
        <details>
          <summary>How are estimates calculated?</summary>
          <p>
            For sets of 2–10 reps the Epley formula multiplies load by (1 + reps
            / 30). Single reps use the logged weight. Timed exercises,
            bodyweight-only sets and longer sets are excluded. Use estimates to
            compare trends on the same equipment. A maximum attempt can cause
            injury.
          </p>
        </details>
      </section>
    </div>
  );
}

export function SetFeedback({ x, a }) {
  const { s } = useApp();
  const stats = useMemo(() => trainingStats(s), [s]);
  const previous = stats.lifts.get(x.name);
  const tip = nextTarget(s, x, a);
  const last = x.sets.at(-1);
  const best = last && estimate(last, x.name);
  const heavy =
    best != null ||
    (last && (!last.unit || last.unit === "reps") && last.weight > 0);
  const pr =
    previous &&
    heavy &&
    +last.weight > previous.max &&
    x.sets.slice(0, -1).every((set) => set.weight < last.weight);
  if (!tip && !best && !pr) return null;
  return (
    <div className="set-feedback" role="status">
      {pr && (
        <b>
          <Trophy /> New heaviest set · {last.weight} kg
        </b>
      )}
      {best != null && <span>Estimated 1RM · {best} kg</span>}
      {tip && <small>{tip}</small>}
    </div>
  );
}

export function RestTools({ a, x, edit, left }) {
  const value = a.restSeconds ?? x.rest ?? 90;
  const { change, cfg } = useApp();
  return (
    <div className="rest-tools">
      <div className="spread">
        <span className="inline">
          <Timer /> Rest per set
        </span>
        <select
          aria-label="Rest per set"
          value={a.restSeconds ?? "plan"}
          onChange={(e) => {
            const v = e.target.value;
            edit((rec) => {
              if (v === "plan") delete rec.restSeconds;
              else rec.restSeconds = +v;
            });
          }}
        >
          <option value="plan">Plan · {x.rest || 90}s</option>
          {[30, 45, 60, 75, 90, 120, 150, 180].map((n) => (
            <option value={n} key={n}>
              {n}s
            </option>
          ))}
        </select>
      </div>
      {typeof navigator.vibrate === "function" && (
        <label className="check">
          <input
            type="checkbox"
            checked={!!cfg.restBuzz}
            onChange={(e) => {
              const v = e.target.checked;
              change((d) => {
                d.settings.restBuzz = v;
              });
            }}
          />
          Vibrate when rest ends
        </label>
      )}
      {left > 0 && (
        <>
          <progress
            aria-label="Rest remaining"
            value={left}
            max={Math.max(value, left)}
          />
          <div className="spread">
            <b>Rest · {left}s</b>
            {[-15, 15].map((n) => (
              <button
                type="button"
                key={n}
                className="link"
                aria-label={n > 0 ? "Add 15 seconds" : "Subtract 15 seconds"}
                onClick={() =>
                  edit((rec) => {
                    rec.restUntil = Math.max(
                      Date.now(),
                      rec.restUntil + 1000 * n,
                    );
                  })
                }
              >
                {n > 0 ? "+" : "−"}15s
              </button>
            ))}
            <button
              type="button"
              className="link"
              onClick={() =>
                edit((rec) => {
                  delete rec.restUntil;
                })
              }
            >
              Skip rest
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function SessionOrder({ a, edit, picture }) {
  const [moving, setMoving] = useState(false);
  const [from, drag] = useState(null);
  const move = (i, j) => edit((rec) => reorderSession(rec, i, j));
  return (
    <section className="card session-order">
      <div className="spread">
        <h2>Session</h2>
        {a.items.length > 1 && (
          <button className="link" onClick={() => setMoving(!moving)}>
            {moving ? "Done reordering" : "Reorder"}
          </button>
        )}
      </div>
      {moving && (
        <small>
          Drag exercises or use the arrows. This changes only this session.
        </small>
      )}
      {a.items.map((it, i) =>
        moving ? (
          <div
            className="sort-row"
            key={i}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData("text/plain", String(i));
              drag(i);
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (from != null) move(from, i);
              drag(null);
            }}
            onDragEnd={() => drag(null)}
          >
            <GripVertical />
            <b>{it.name}</b>
            <Button
              aria-label={"Move " + it.name + " up"}
              disabled={!i}
              onClick={() => move(i, i - 1)}
              icon={ArrowUp}
            />
            <Button
              aria-label={"Move " + it.name + " down"}
              disabled={i === a.items.length - 1}
              onClick={() => move(i, i + 1)}
              icon={ArrowDown}
            />
          </div>
        ) : (
          <Row
            key={i}
            image={picture(it)}
            sub={it.sets.length + " / " + (it.target || 3) + " sets"}
            onClick={() =>
              edit((rec) => {
                rec.index = i;
              })
            }
          >
            {it.name}
          </Row>
        ),
      )}
    </section>
  );
}
