import { useState, useEffect } from "react";
import {
  Dumbbell,
  Play,
  Clock3,
  Timer,
  Plus,
  ChevronRight,
  ArrowLeftRight,
  SquarePen,
  CalendarDays,
  X,
  Trash2,
  History,
} from "lucide-react";
import {
  useApp,
  Modal,
  Button,
  Select,
  Field,
  Row,
  SectionTitle,
  PageTop,
  Tabs,
  Message,
  calendar,
  Meter,
} from "./ui";
import {
  days,
  localDay,
  weekday,
  delta,
  plan,
  splits,
  active,
  lookup,
  movements,
  setsOf,
  sessionDay,
  restricted,
} from "./model";
import { DemoIcon, ExerciseGuide, exercisePoster } from "./exerciseGuide";
import { warm } from "./catalog";
const groupNames = [...new Set(movements.map((x) => x.group))];
const equipment = [...new Set(movements.map((x) => x.equipment))];
const picture = (x) =>
  exercisePoster(x.name) ||
  "./assets/" +
    ({
      Chest: "press",
      Shoulders: "lift",
      Back: "barbell",
      Legs: "legs",
      Core: "core",
      Biceps: "arms",
      Triceps: "pushup",
      Glutes: "legs",
      Hamstrings: "barbell",
      Cardio: "core",
    }[x.group] || "press") +
    ".jpg";
const detail = {
  Push: "Chest, shoulders & triceps",
  Pull: "Back & biceps",
  Upper: "Chest, back, shoulders & arms",
  Lower: "Legs, glutes & core",
  Legs: "Quads, hamstrings & glutes",
};
const targets = (x, s) =>
  (x.target || 3) +
  " sets · " +
  (x.reps ||
    (x.name === "Plank"
      ? "30 sec"
      : s.trainingPrefs?.goal === "Strength"
        ? "6–8 reps"
        : "8–12 reps"));
const getDay = (s, day) => (day === weekday(localDay()) ? "Today" : days[day]);
export function WorkoutHero({ home, p, day, onStart }) {
  const { s, go, open, date } = useApp(),
    a = active(s);
  const title = a?.day || p.focus;
  return (
    <section className={"workout-hero " + (home ? "home-hero" : "")}>
      <div>
        <span className="eyebrow">
          <Dumbbell />
          {a
            ? "Workout in progress"
            : home
              ? date === localDay()
                ? "Today’s Workout"
                : "Workout"
              : getDay(s, day) + " · " + s.studioTraining.split}
        </span>
        <h2>
          {title}
          {!a && p.items.length > 0 && home ? " Day" : ""}
        </h2>
        <p>
          {p.blocked
            ? "Personal plan required"
            : detail[title] ||
              (!p.items.length && !a
                ? "Take time to recharge."
                : "Strength training")}
        </p>
        {(a || p.items.length > 0) && (
          <div className="inline meta">
            <Clock3 />
            {s.trainingPrefs?.duration || 45} min <span>·</span>
            <Dumbbell />
            {a?.items.length || p.items.length} exercises
          </div>
        )}
        <Button
          className="primary"
          icon={a || p.items.length ? Play : CalendarDays}
          onClick={onStart}
        >
          {a
            ? "Resume Workout"
            : p.items.length
              ? "Start Workout"
              : home
                ? "View Plan"
                : "Change Plan"}
        </Button>
      </div>
      {home && (
        <button
          className="icon corner"
          aria-label="View workout plan"
          onClick={() => go("Workout")}
        >
          <ChevronRight />
        </button>
      )}
    </section>
  );
}
function Exercises({ select }) {
  const { open } = useApp(),
    [search, setSearch] = useState(""),
    [group, setGroup] = useState("All"),
    [gear, setGear] = useState("All");
  const list = movements.filter(
    (x) =>
      (group === "All" || x.group === group) &&
      (gear === "All" || x.equipment === gear) &&
      x.name.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <div>
      <div className="exercise-filters">
        <Field
          label="Find an exercise"
          placeholder="Search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          type="search"
        />
        <Select
          label="Muscle group"
          items={["All", ...groupNames]}
          value={group}
          onChange={(e) => setGroup(e.target.value)}
        />
        <Select
          label="Equipment"
          items={["All", ...equipment]}
          value={gear}
          onChange={(e) => setGear(e.target.value)}
        />
      </div>
      {select ? (
        list.map((x) => (
          <Row
            key={x.name}
            image={picture(x)}
            sub={x.group + " · " + x.equipment}
            onClick={() => select(x)}
          >
            {x.name}
          </Row>
        ))
      ) : (
        <>
          <div className="spread library-title">
            <h2>Exercise library</h2>
            <small aria-live="polite">
              {list.length} {list.length === 1 ? "demo" : "demos"}
            </small>
          </div>
          <div className="exercise-grid">
            {list.map((x) => (
              <button
                key={x.name}
                className="exercise-tile"
                onClick={() => open({ id: "exercise", x })}
              >
                <span className="exercise-frame">
                  <img src={picture(x)} loading="lazy" alt="" />
                  <DemoIcon />
                </span>
                <b>{x.name}</b>
                <small>
                  {x.group} · {x.equipment}
                </small>
              </button>
            ))}
          </div>
        </>
      )}
      {!list.length && <p>No matching exercises.</p>}
    </div>
  );
}
function HistoryList() {
  const { s } = useApp();
  const records = [...s.studioSessions, ...s.work].sort((a, b) =>
    (b.date || "").localeCompare(a.date || ""),
  );
  return (
    <section className="card medium">
      <SectionTitle icon={History}>Training History</SectionTitle>
      {records.map((w, i) => {
        const sets = w.entries || setsOf(w);
        return (
          <details key={i}>
            <summary>
              {w.day || "Workout"} · {sessionDay(w)} · {sets.length} sets
            </summary>
            {sets.map((v, k) => (
              <p className="spread" key={k}>
                <span>{v.name}</span>
                <b>
                  {v.weight || 0} kg × {v.reps} {v.unit || "reps"}
                </b>
              </p>
            ))}
          </details>
        );
      })}
      {!records.length && <p>Completed sessions will appear here.</p>}
    </section>
  );
}
export function Workout() {
  const { s, open, date, workTab, setWorkTab, modal } = useApp();
  const [day, setDay] = useState(weekday(date)),
    [paused, pause] = useState(false);
  const p = plan(s, day),
    a = active(s);
  const start = () => {
    if (a) pause(false);
    else open({ id: p.items.length ? "start" : "plan", day });
  };
  return (
    <>
      <PageTop title="Workout">
        {!a && (
          <Button icon={SquarePen} onClick={() => open({ id: "plan", day })}>
            Change Plan
          </Button>
        )}
      </PageTop>
      <Tabs
        items={["My Plan", "Exercises", "History"]}
        value={workTab}
        onChange={setWorkTab}
      />
      {workTab === "Exercises" ? (
        <section className="exercise-library">
          <Exercises />
        </section>
      ) : workTab === "History" ? (
        <HistoryList />
      ) : a && !paused ? (
        <Session a={a} pause={() => pause(true)} />
      ) : (
        <div className="columns training">
          <div className="stack">
            <section className="card stack">
              <div>
                <h2>My Training Plan</h2>
                <small>
                  {s.studioTraining.split} · {s.studioTraining.days.length} days
                </small>
              </div>
              <div className="week">
                {days.map((n, i) => (
                  <button
                    key={n}
                    aria-pressed={day === i}
                    onClick={() => setDay(i)}
                  >
                    <b>{n}</b>
                    <small>{plan(s, i).focus.split(/[ &]/)[0]}</small>
                  </button>
                ))}
              </div>
            </section>
            <WorkoutHero p={p} day={day} onStart={start} />
            <details className="card warmup">
              <summary>Warm-up · 5–10 min</summary>
              <p>
                Start with easy movement, then do lighter practice sets. Stop
                for pain, dizziness or unusual breathlessness.
              </p>
              {[...new Set(p.items.map((x) => x.group))]
                .filter((g) => warm[g])
                .map((g) => (
                  <small key={g}>
                    {g} · {warm[g]}
                  </small>
                ))}
            </details>
          </div>
          <section className="card">
            <SectionTitle
              action="Edit"
              onClick={() => open({ id: "editPlan", day })}
            >
              {days[day]} · {p.focus}
            </SectionTitle>
            {p.items.map((x, i) => (
              <Row
                key={i}
                image={picture(x)}
                sub={targets(x, s)}
                right={exercisePoster(x.name) && <DemoIcon />}
                onClick={() => open({ id: "exercise", x })}
              >
                {x.name}
              </Row>
            ))}
            {!p.items.length && (
              <p>
                {p.blocked
                  ? "Health restrictions are recorded. Build a custom routine with exercises cleared by your clinician."
                  : p.focus.startsWith("Rest")
                    ? "No exercises scheduled. Change your plan to add a training day."
                    : "Select exercises to build your workout."}
              </p>
            )}
            {!!p.items.length && (
              <Button className="primary full" icon={Play} onClick={start}>
                {a ? "Resume Workout" : "Start Workout"}
              </Button>
            )}
          </section>
        </div>
      )}
    </>
  );
}
function switchSplit(p, split) {
  const variants = {
    ...p.variants,
    [p.split]: {
      assign: p.assign || {},
      custom: p.custom,
      ignoreLegacy: p.ignoreLegacy || false,
    },
  };
  return {
    ...p,
    variants,
    split,
    ...(variants[split] || { assign: {}, custom: {}, ignoreLegacy: true }),
  };
}
function PlanEditor() {
  const { s, change, dismiss } = useApp(),
    [p, set] = useState(s.studioTraining),
    [error, setError] = useState("");
  const prefs = s.trainingPrefs || {};
  const [eq, setEq] = useState(prefs.equipment || equipment);
  const toggle = (list, v) =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  function submit(e) {
    e.preventDefault();
    if (!p.days.length || !eq.length)
      return setError("Choose at least one day and one equipment type.");
    const fields = Object.fromEntries(new FormData(e.target));
    change((d) => {
      d.studioTraining = { ...p, time: fields.time };
      d.trainingPrefs = {
        ...prefs,
        ...fields,
        equipment: eq,
        voice: !!fields.voice,
      };
      d.schedule = {
        ...d.schedule,
        days: p.days,
        split: p.split,
        assign: p.assign,
        time: fields.time,
      };
    }, "Training plan saved");
    dismiss();
  }
  const choices = Object.keys(splits);
  if (!choices.includes(p.split)) choices.push(p.split);
  return (
    <Modal title="Change Plan">
      <form onSubmit={submit}>
        <Select
          label="Training split"
          items={choices}
          value={p.split}
          onChange={(e) => set(switchSplit(p, e.target.value))}
        />
        <span>Training days</span>
        <div className="week">
          {days.map((d, i) => (
            <button
              type="button"
              key={d}
              aria-pressed={p.days.includes(i)}
              onClick={() => set({ ...p, days: toggle(p.days, i).sort() })}
            >
              {d}
            </button>
          ))}
        </div>
        {p.split === "Custom" &&
          p.days.map((i) => (
            <Select
              key={i}
              label={days[i]}
              items={[
                "Full body",
                "Push",
                "Pull",
                "Upper",
                "Lower",
                "Arms",
                ...groupNames,
              ]}
              value={p.assign?.[i] || "Full body"}
              onChange={(e) =>
                set({ ...p, assign: { ...p.assign, [i]: e.target.value } })
              }
            />
          ))}
        {p.split !== s.studioTraining.split && (
          <small>
            Custom exercises stay with their split. Switch back to use them
            again.
          </small>
        )}
        <div className="pair">
          <Select
            label="Goal"
            name="goal"
            defaultValue={prefs.goal}
            items={["General fitness", "Strength", "Build muscle", "Endurance"]}
          />
          <Field
            label="Minutes"
            name="duration"
            type="number"
            min="5"
            max="240"
            required
            defaultValue={prefs.duration || 45}
          />
        </div>
        <div className="pair">
          {equipment.map((k) => (
            <label className="check" key={k}>
              <input
                type="checkbox"
                checked={eq.includes(k)}
                onChange={() => setEq(toggle(eq, k))}
              />
              {k}
            </label>
          ))}
        </div>
        <label className="check">
          <input type="checkbox" name="voice" defaultChecked={prefs.voice} />
          Speak rest alerts
        </label>
        <Field
          name="time"
          label="Reminder time"
          type="time"
          required
          defaultValue={p.time || "07:00"}
        />
        <Button
          icon={CalendarDays}
          disabled={!p.days.length}
          onClick={(e) => {
            const date = localDay(),
              n = Array.from({ length: 7 }, (_, i) => i).find((i) =>
                p.days.includes(weekday(delta(date, i))),
              );
            calendar(
              "NutriPrep workout",
              delta(date, n),
              e.currentTarget.form.elements.time.value,
              p.days,
            );
          }}
        >
          Export calendar reminders
        </Button>
        <Message>{error}</Message>
        <Button className="primary" type="submit">
          Save plan
        </Button>
      </form>
    </Modal>
  );
}
function EditExercises({ day }) {
  const { s, change, dismiss } = useApp();
  const [items, set] = useState(plan(s, day).items),
    [name, setName] = useState("");
  function add(x) {
    if (x.name.trim() && !items.some((i) => i.name === x.name))
      set([...items, x]);
  }
  return (
    <Modal title={days[day] + " exercises"}>
      {restricted(s) && <p>Use only movements cleared by your clinician.</p>}
      {items.map((x, i) => (
        <div className="spread chosen" key={i}>
          <b>{x.name}</b>
          <div className="inline">
            <select
              aria-label={x.name + " sets"}
              value={x.target || 3}
              onChange={(e) =>
                set(
                  items.map((item, j) =>
                    i === j ? { ...item, target: +e.target.value } : item,
                  ),
                )
              }
            >
              {[1, 2, 3, 4, 5, 6].map((k) => (
                <option key={k} value={k}>
                  {k} sets
                </option>
              ))}
            </select>
            <button
              aria-label={"Remove " + x.name}
              className="icon"
              onClick={() => set(items.filter((_, j) => j !== i))}
            >
              <X />
            </button>
          </div>
        </div>
      ))}
      <Button
        className="primary full"
        disabled={!items.length}
        onClick={() => {
          change((d) => {
            const p = d.studioTraining;
            p.custom[day] = items;
            if (!p.days.includes(day)) p.days.push(day);
            p.days.sort();
          }, "Exercises saved");
          dismiss();
        }}
      >
        Save exercises
      </Button>
      <div className="inline">
        <Field
          label="Custom exercise"
          placeholder="Exercise name"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button
          icon={Plus}
          onClick={() => {
            add(lookup(name.trim()));
            setName("");
          }}
        >
          Add
        </Button>
      </div>
      <Exercises select={add} />
    </Modal>
  );
}
function Session({ a, pause }) {
  const { s, change, open } = useApp(),
    x = a.items[a.index],
    prev = s.studioSessions
      .slice()
      .reverse()
      .flatMap((w) => w.items)
      .find((i) => i.name === x.name && i.sets.length);
  const [now, tick] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  const left = Math.max(0, Math.ceil(((a.restUntil || 0) - now) / 1000));
  useEffect(() => {
    if (
      a.restUntil &&
      left === 0 &&
      s.trainingPrefs?.voice &&
      window.speechSynthesis
    )
      speechSynthesis.speak(new SpeechSynthesisUtterance("Rest complete"));
  }, [left, a.restUntil]);
  const edit = (fn) => change((d) => fn(active(d)));
  const last = x.sets.at(-1) || prev?.sets.at(-1);
  return (
    <div className="columns">
      <section className="card stack">
        <div className="spread">
          <h2>{a.day || "Live workout"}</h2>
          <button className="link" onClick={pause}>
            Pause &amp; save
          </button>
        </div>
        <Meter
          className="cyan"
          value={a.items.filter((i) => i.sets.length >= (i.target || 3)).length}
          max={a.items.length}
        />
        <span>
          Exercise {a.index + 1} of {a.items.length}
        </span>
        <h2>{x.name}</h2>
        <button className="link" onClick={() => open({ id: "exercise", x })}>
          {exercisePoster(x.name) ? (
            <>
              <Play fill="currentColor" /> Watch demo
            </>
          ) : (
            "Exercise guide"
          )}
        </button>
        <small>
          {targets(x, s)} · {x.guide || lookup(x.name).guide}
        </small>
        <small>
          Previous session ·{" "}
          {prev
            ? prev.sets.map((z) => z.weight + " kg × " + z.reps).join(", ")
            : "No previous sets"}
        </small>
        <form
          key={a.index + "-" + x.sets.length}
          onSubmit={(e) => {
            e.preventDefault();
            const fields = Object.fromEntries(new FormData(e.target));
            edit((rec) => {
              rec.items[rec.index].sets.push({
                weight: +fields.weight,
                reps: +fields.reps,
                unit: x.name === "Plank" ? "sec" : "reps",
              });
              rec.restUntil = Date.now() + 90000;
            });
            tick(Date.now());
          }}
        >
          <div className="pair">
            <Field
              label="Weight (kg)"
              name="weight"
              type="number"
              required
              defaultValue={last?.weight ?? 0}
              min="0"
              max="1000"
              step="any"
            />
            <Field
              label={x.name === "Plank" ? "Seconds" : "Reps"}
              name="reps"
              required
              type="number"
              defaultValue={last?.reps ?? 10}
              min="1"
              max="3600"
            />
          </div>
          <Button type="submit" className="primary" icon={Plus}>
            Log set
          </Button>
        </form>
        {left > 0 && (
          <div className="spread">
            <span className="inline">
              <Timer /> Rest · {left}s
            </span>
            <button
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
        )}
        {x.sets.map((set, i) => (
          <div className="spread" key={i}>
            Set {i + 1} · {set.weight} kg × {set.reps} {set.unit || "reps"}
            <button
              aria-label="Remove set"
              className="icon"
              onClick={() =>
                edit((rec) => {
                  rec.items[rec.index].sets.splice(i, 1);
                })
              }
            >
              <Trash2 />
            </button>
          </div>
        ))}
        <div className="pair">
          <Button
            disabled={!a.index}
            onClick={() => edit((rec) => rec.index--)}
          >
            Previous
          </Button>
          <Button
            disabled={a.index === a.items.length - 1}
            onClick={() => edit((rec) => rec.index++)}
          >
            Next
          </Button>
        </div>
        <Button icon={ArrowLeftRight} onClick={() => open({ id: "swap" })}>
          Swap exercise
        </Button>
        <Button className="primary" onClick={() => open({ id: "finish" })}>
          Finish workout
        </Button>
      </section>
      <section className="card">
        <h2>Session</h2>
        {a.items.map((it, i) => (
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
        ))}
      </section>
    </div>
  );
}
export function WorkoutDialog() {
  const {
    s,
    open,
    modal: { id, x, day },
    change,
    dismiss,
    go,
  } = useApp();
  if (id === "plan") return <PlanEditor />;
  if (id === "editPlan") return <EditExercises day={day} />;
  if (id === "exercise") return <ExerciseGuide key={x.name} x={x} />;
  if (id === "swap")
    return (
      <Modal title="Choose replacement">
        <Exercises
          select={(v) => {
            change((d) => {
              const a = active(d),
                item = a.items[a.index],
                next = { ...v, sets: [], target: item.target || 3 };
              if (item.sets.length) a.items.splice(++a.index, 0, next);
              else a.items[a.index] = next;
            });
            dismiss();
          }}
        />
      </Modal>
    );
  if (id === "finish") {
    const sets = setsOf(active(s));
    function finish(discard) {
      change(
        (d) => {
          const a = active(d);
          if (!discard)
            d.studioSessions.push({ ...a, finished: new Date().toISOString() });
          if (d.studioActive) delete d.studioActive;
          else delete d.activeTraining;
        },
        discard ? "Session discarded" : "Workout saved",
      );
      go("Workout", discard ? "My Plan" : "History");
    }
    return (
      <Modal title="Finish workout?">
        <div className="stack">
          <p>
            {sets.length} sets logged ·{" "}
            {sets.reduce((v, x) => v + x.weight * x.reps, 0)} kg total volume
          </p>
          <Button
            className="primary"
            disabled={!sets.length}
            onClick={() => finish(false)}
          >
            Save workout
          </Button>
          <Button onClick={dismiss}>Keep training</Button>
          <Button
            className="danger"
            onClick={() => {
              if (confirm("Discard this session and all its sets?"))
                finish(true);
            }}
          >
            Discard session
          </Button>
        </div>
      </Modal>
    );
  }
  const p = plan(s, day);
  return (
    <Modal title={p.focus + " workout"}>
      <div className="stack">
        <p>Warm up for 5–10 minutes. Stop if you feel pain or dizziness.</p>
        {p.items.map((it, i) => (
          <div key={i} className="spread">
            <b>{it.name}</b>
            <small>{targets(it, s)}</small>
          </div>
        ))}
        <Button
          icon={Play}
          className="primary"
          onClick={() => {
            if (!active(s))
              change((d) => {
                d.studioActive = {
                  date: new Date().toISOString(),
                  localDate: localDay(),
                  day: p.focus,
                  items: p.items.map((it) => ({ ...it, sets: [] })),
                  index: 0,
                };
              });
            go("Workout");
          }}
        >
          Begin session
        </Button>
      </div>
    </Modal>
  );
}
