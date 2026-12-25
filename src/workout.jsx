import { ProgressionPrompt } from "./progression";
import { nextTarget } from "./trainingStats";
import { StrengthPage, RestTools, SessionOrder, SetFeedback } from "./strength";
import { TrainerLink } from "./motivation";
import { useState, useEffect } from "react";
import {
  Dumbbell,
  Download,
  Play,
  Clock3,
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
  musclePairs,
  trainingFocus,
  active,
  lookup,
  movements,
  setsOf,
  sessionDay,
  restricted,
} from "./model";
import { useDownloads } from "./offlineVideos";
import { exerciseDemo } from "./exerciseDemos";
import { DemoIcon, ExerciseGuide, exercisePoster } from "./exerciseGuide";
import { warm } from "./catalog";
import { allWorkouts } from "./activityImports";
import { clock, walkPace } from "./walk";
import { gentleGuide } from "./gentle";
import { gentlePoster } from "./gentlePoster";
import {
  Adjustments,
  AdjustButton,
  PlanGuidance,
  GuidedInfo,
} from "./adjustments";
import { preferences, tailoredPool, unitFor } from "./adaptations";
const groupNames = [...new Set(movements.map((x) => x.group))];
const equipment = [...new Set(movements.map((x) => x.equipment))];
const picture = (x) =>
  gentleGuide(x)
    ? gentlePoster(gentleGuide(x))
    : exercisePoster(x.name) ||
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
  "Back & Biceps": "Rows and curls",
  "Chest & Triceps": "Presses and triceps work",
  "Legs & Core": "Lower body and core stability",
  Push: "Chest, shoulders & triceps",
  Pull: "Back & biceps",
  Upper: "Chest, back, shoulders & arms",
  Lower: "Legs, glutes & core",
  Legs: "Quads, hamstrings & glutes",
};
const targets = (x, s) =>
  ((x.target || 3) === 1 ? "1 set · " : (x.target || 3) + " sets · ") +
  (x.reps ||
    (x.name === "Cycling"
      ? "Easy minutes"
      : x.name === "Plank"
        ? "30 sec"
        : s.trainingPrefs?.goal === "Strength"
          ? "6–8 reps"
          : "8–12 reps"));
const getDay = (s, day) => (day === weekday(localDay()) ? "Today" : days[day]);
export function WorkoutHero({ home, p, day, onStart }) {
  const { s, go, open, date } = useApp(),
    a = active(s);
  const title = a?.day || (p.chairYoga ? "Chair yoga" : p.focus);
  const adjusted = a ? a.adjusted : p.adjusted;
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
          {!a && !p.chairYoga && p.items.length > 0 && home ? " Day" : ""}
        </h2>
        <p>
          {p.blocked
            ? "Personal plan required"
            : adjusted
              ? "Light effort · Comfortable range"
              : detail[title] ||
                (!p.items.length && !a
                  ? "Take time to recharge."
                  : "Strength training")}
        </p>
        {(a || p.items.length > 0) && (
          <div className="inline meta">
            <Clock3 />
            {adjusted
              ? "Self-paced"
              : (s.trainingPrefs?.duration || 45) + " min"}{" "}
            <span>·</span>
            <Dumbbell />
            {a?.items.length || p.items.length}{" "}
            {(a?.items.length || p.items.length) === 1
              ? "exercise"
              : "exercises"}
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
                : p.blocked
                  ? "Review limits"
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
  const { open, s } = useApp(),
    [offline, onlyOffline] = useState(false),
    [all, showAll] = useState(false),
    [search, setSearch] = useState(""),
    [group, setGroup] = useState("All"),
    [gear, setGear] = useState("All");
  const profile = preferences(s);
  const pool =
    profile.enabled && (!all || select)
      ? tailoredPool(s, movements, profile)
      : movements;
  const groups = [...new Set([...groupNames, ...pool.map((x) => x.group)])];
  const saved = useDownloads();
  const available = (x) => saved.includes(exerciseDemo(x.name)?.clip);
  const terms = search.trim().toLowerCase().split(/\s+/);
  const list = pool.filter(
    (x) =>
      (group === "All" || x.group === group) &&
      (gear === "All" || x.equipment === gear) &&
      (!offline || available(x)) &&
      terms.every((term) =>
        [x.name, x.group, x.targetMuscle, x.equipment].some((text) =>
          text.toLowerCase().includes(term),
        ),
      ),
  );
  return (
    <div>
      {profile.enabled && (
        <div className="spread pool-notice">
          <small>
            {all
              ? "Full library · Some movements are outside your limits."
              : "Filtered by your limits and equipment"}
          </small>
          {!select && (
            <button
              className="link"
              onClick={() => {
                showAll(!all);
                if (!groupNames.includes(group)) setGroup("All");
              }}
            >
              {all ? "My options" : "All demos"}
            </button>
          )}
        </div>
      )}
      {pool.some((x) => x.gentle) && (
        <p className="guided-note">
          Seated guides and chair yoga · Only use movements your clinician has
          cleared.
        </p>
      )}
      <div className="exercise-filters">
        <Field
          label="Find an exercise"
          placeholder="Name, muscle or equipment"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          type="search"
        />
        <Select
          label="Muscle group"
          items={["All", ...groups]}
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
      {(saved.length > 0 ||
        offline ||
        search ||
        group !== "All" ||
        gear !== "All") && (
        <div className="library-actions">
          {(saved.length > 0 || offline) && (
            <button
              type="button"
              aria-pressed={offline}
              onClick={() => onlyOffline(!offline)}
            >
              <Download /> Offline videos
            </button>
          )}
          {(offline || search || group !== "All" || gear !== "All") && (
            <button
              type="button"
              className="link"
              onClick={() => {
                onlyOffline(false);
                setGroup("All");
                setGear("All");
                setSearch("");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}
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
              {list.length}{" "}
              {list.some((x) => x.gentle)
                ? list.length === 1
                  ? "option"
                  : "options"
                : list.length === 1
                  ? "demo"
                  : "demos"}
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
                  {available(x) && (
                    <Download
                      className="downloaded"
                      aria-label="Saved offline"
                    />
                  )}
                  <DemoIcon guide={x.gentle} />
                </span>
                <b>{x.name}</b>
                <small>
                  {x.group} · {x.gentle ? "Guide" : x.equipment}
                </small>
              </button>
            ))}
          </div>
        </>
      )}
      {!list.length && (
        <p>
          {offline
            ? "No saved videos match these filters. Open a demo and choose Save video offline."
            : "No matching exercises."}
        </p>
      )}
    </div>
  );
}
const setLabel = (set) =>
  (set.unit === "min" || set.unit === "breaths" || !set.weight
    ? ""
    : set.weight + " kg × ") +
  set.reps +
  " " +
  (set.unit || "reps");
// Retired providers keep their original records without exposing a connection option.
const sourceLabel = (w) =>
  ["Apple Health", "NutriPrep"].includes(w.source) ? w.source : "Imported";
function HistoryList() {
  const { s, open } = useApp();
  const [source, setSource] = useState("All");
  const [shown, setShown] = useState(40);
  const imported = [...(s.importedWorkouts || []), ...(s.studioWalks || [])];
  const sources = [...new Set(imported.map(sourceLabel))].sort();
  const records = (
    source === "All"
      ? allWorkouts(s)
      : imported.filter((w) => sourceLabel(w) === source)
  ).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const minutes =
    source === "All" ? 0 : records.reduce((sum, w) => sum + w.minutes, 0);
  const distance =
    source === "All"
      ? 0
      : records.reduce(
          (sum, w) => sum + (Number.isFinite(w.distanceKm) ? w.distanceKm : 0),
          0,
        );
  return (
    <section className="card medium training-history">
      <SectionTitle
        icon={History}
        action="Import"
        onClick={() => open({ id: "connections" })}
      >
        Training History
      </SectionTitle>
      {!!sources.length && (
        <div className="history-filter">
          <Tabs
            items={["All", ...sources]}
            value={source}
            onChange={(value) => {
              setSource(value);
              setShown(40);
            }}
          />
          {source !== "All" && (
            <div className="history-stats">
              <div>
                <b>{records.length.toLocaleString()}</b>
                <small>Workouts</small>
              </div>
              <div>
                <b>{minutes.toLocaleString()}</b>
                <small>Minutes</small>
              </div>
              {distance > 0 && (
                <div>
                  <b>
                    {distance.toLocaleString(undefined, {
                      maximumFractionDigits: 2,
                    })}
                  </b>
                  <small>km logged</small>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {records.slice(0, shown).map((w, i) => {
        if (w.source && w.minutes && !w.items && !w.entries)
          return (
            <div className="imported-session" key={i}>
              <b>
                {w.day} · {sessionDay(w)} ·{" "}
                {w.source === "NutriPrep"
                  ? clock(w.seconds)
                  : w.minutes + " min"}
              </b>
              <small>
                <span>{sourceLabel(w)}</span>
                {w.distanceKm > 0 && <> · {w.distanceKm} km</>}
                {w.source === "NutriPrep" && (
                  <>
                    {w.steps > 0 && <> · {w.steps.toLocaleString()} steps</>}
                    {w.distanceKm >= 0.01 && (
                      <> · {walkPace(w.seconds, w.distanceKm)} /km</>
                    )}
                  </>
                )}
              </small>
              {w.source === "NutriPrep" && (
                <button
                  className="link view-route"
                  onClick={() => open({ id: "activity-summary", record: w })}
                >
                  View {w.day.toLowerCase()} summary <ChevronRight />
                </button>
              )}
            </div>
          );
        const sets = w.entries || setsOf(w);
        return (
          <details key={i}>
            <summary>
              {w.day || "Workout"} · {sessionDay(w)} · {sets.length} sets
            </summary>
            {sets.map((v, k) => (
              <p className="spread" key={k}>
                <span>{v.name}</span>
                <b>{setLabel(v)}</b>
              </p>
            ))}
          </details>
        );
      })}
      {records.length > shown && (
        <Button onClick={() => setShown((n) => n + 40)}>
          Show more workouts
        </Button>
      )}
      {!records.length && <p>Completed sessions will appear here.</p>}
    </section>
  );
}
export function Workout() {
  const { s, open, date, workTab, setWorkTab, workDay, setWorkDay } = useApp();
  const day = workDay ?? weekday(date);
  const [paused, pause] = useState(false);
  const p = plan(s, day),
    a = active(s);
  const start = () => {
    if (a) pause(false);
    else
      open({
        id: p.items.length ? "start" : p.blocked ? "adapt" : "plan",
        day,
      });
  };
  return (
    <>
      <PageTop title="Workout">
        <Button icon={SquarePen} onClick={() => open({ id: "plan", day })}>
          Change Plan
        </Button>
      </PageTop>
      <div className="work-nav">
        <Tabs
          items={["My Plan", "Exercises", "Insights", "History"]}
          value={workTab}
          onChange={setWorkTab}
        />
      </div>
      {workTab === "Insights" ? (
        <StrengthPage />
      ) : workTab === "Exercises" ? (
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
              <div className="spread">
                <div>
                  <h2>My Training Plan</h2>
                  <small>
                    {s.studioTraining.split} · {s.studioTraining.days.length}{" "}
                    days
                  </small>
                </div>
                <button
                  className="link"
                  onClick={() => open({ id: "plan", day })}
                >
                  Edit split <ChevronRight />
                </button>
              </div>
              <div className="week">
                {days.map((n, i) => (
                  <button
                    key={n}
                    aria-pressed={day === i}
                    onClick={() => setWorkDay(i)}
                  >
                    <b>{n}</b>
                    <small>{plan(s, i).focus.split(/[ &]/)[0]}</small>
                  </button>
                ))}
              </div>
              <TrainerLink />
              <AdjustButton day={day} />
            </section>
            <WorkoutHero p={p} day={day} onStart={start} />
            {p.coached && !a && (
              <small>
                {p.phase} · {p.goal} · {p.items[0]?.rest || 90}s rest between
                sets. Stop if you feel pain or dizziness.
              </small>
            )}
            {!p.blocked && (
              <details className="card warmup">
                <summary>Warm-up · 5–10 min</summary>
                <p>
                  Start with easy movement, then do lighter practice sets. Stop
                  for pain, dizziness or unusual breathlessness.
                </p>
                {p.adjusted ? (
                  <small>
                    Use only comfortable movements you already tolerate. Follow
                    your clinician’s limits and take extra time as needed.
                  </small>
                ) : (
                  [...new Set(p.items.map((x) => x.group))]
                    .filter((g) => warm[g])
                    .map((g) => (
                      <small key={g}>
                        {g} · {warm[g]}
                      </small>
                    ))
                )}
              </details>
            )}
          </div>
          <section className="card">
            <SectionTitle
              action={p.adjusted ? "Adjust" : "Edit"}
              onClick={() =>
                open({ id: p.adjusted ? "adapt" : "editPlan", day })
              }
            >
              {days[day]} · {p.focus}
            </SectionTitle>
            <PlanGuidance p={p} day={day} />
            {p.missing && (
              <p>
                No {p.missing.join(" or ").toLowerCase()} exercises match your
                equipment. Use Change Plan to review your equipment or Edit to
                add a movement.
              </p>
            )}
            {p.items.map((x, i) => (
              <Row
                key={i}
                image={picture(x)}
                sub={<PlanTarget x={x} p={p} />}
                right={
                  (x.gentle || exercisePoster(x.name)) && (
                    <DemoIcon guide={x.gentle} />
                  )
                }
                onClick={() => open({ id: "exercise", x })}
              >
                {x.name}
              </Row>
            ))}
            {!p.items.length && !p.adjusted && !p.missing && (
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
  if (p.split === split) return p;
  const variants = {
    ...p.variants,
    [p.split]: {
      assign: p.assign || {},
      custom: p.custom,
      focusWorkouts: p.focusWorkouts,
      ignoreLegacy: p.ignoreLegacy || false,
    },
  };
  return {
    ...p,
    variants,
    split,
    focusWorkouts: undefined,
    ...(variants[split] || { assign: {}, custom: {}, ignoreLegacy: true }),
  };
}
function PlanEditor() {
  const { s, modal, change, dismiss } = useApp(),
    [p, set] = useState(() =>
      modal.pairs
        ? switchSplit(s.studioTraining, "Muscle pairs")
        : s.studioTraining,
    ),
    [error, setError] = useState("");
  const paired = p.split === "Muscle pairs";
  const custom = p.split === "Custom";
  function assignDay(i, focus) {
    const assign = { ...p.assign, [i]: focus };
    const exercises =
      p.custom[i] ?? (p.ignoreLegacy ? null : s.customWorkouts?.[i]);
    if (exercises && !p.focusWorkouts?.[i]) {
      // Keep previously edited days available when switching back to that focus.
      const saved = { [trainingFocus(p, i)]: exercises };
      set({ ...p, assign, focusWorkouts: { ...p.focusWorkouts, [i]: saved } });
    } else {
      set({ ...p, assign });
    }
  }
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
        {active(s) && (
          <small>
            Your current exercises and logged sets stay in this session. A new
            split applies to future workouts.
          </small>
        )}
        <Select
          label="Training split"
          items={choices}
          value={p.split}
          onChange={(e) => set(switchSplit(p, e.target.value))}
        />
        {!paired && !custom && (
          <button
            type="button"
            className="pair-shortcut"
            onClick={() => set(switchSplit(p, "Muscle pairs"))}
          >
            <Dumbbell />
            <span className="grow">
              <b>Muscle pairs</b>
              <small>{musclePairs.join(" · ")}</small>
            </span>
            <ChevronRight className="arrow" />
          </button>
        )}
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
        {(custom || paired) && (
          <div className="day-assignments">
            <b>{paired ? "Muscle pairs" : "Daily focus"}</b>
            <small>
              {paired
                ? "Each training day gets a pair. Tap a day’s menu to change it."
                : "Choose a muscle, a pair or a full routine for each day."}
            </small>
            {p.days.map((i) => (
              <Select
                key={i}
                label={days[i]}
                items={
                  paired
                    ? musclePairs
                    : [
                        ...new Set([
                          ...musclePairs,
                          "Full body",
                          "Push",
                          "Pull",
                          "Upper",
                          "Lower",
                          "Arms",
                          ...splits.Arnold,
                          ...groupNames,
                          trainingFocus(p, i),
                        ]),
                      ]
                }
                value={trainingFocus(p, i)}
                onChange={(e) => assignDay(i, e.target.value)}
              />
            ))}
          </div>
        )}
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
        <div className="review-footer">
          <Button className="primary full" type="submit">
            Save plan
          </Button>
        </div>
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
            if (!p.days.includes(day)) p.days.push(day);
            p.days.sort();
            if (p.split === "Muscle pairs" || p.split === "Custom") {
              p.focusWorkouts ??= {};
              p.focusWorkouts[day] ??= {};
              p.focusWorkouts[day][trainingFocus(p, day)] = items;
            } else {
              p.custom[day] = items;
            }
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
function SetEntry({ x, a, last, edit, tick }) {
  const { s } = useApp();
  const first = x.sets.length === 0;
  const cycling = x.name === "Cycling";
  const guided = gentleGuide(x);
  const unloaded = cycling || guided;
  const target = first ? nextTarget(s, x, a) : null;
  const defaultReps = target
    ? Math.min(target.cap, Math.max(10, target.floor))
    : 10;
  const [weight, setWeight] = useState(first ? (last?.weight ?? 0) : "");
  const [reps, setReps] = useState(
    !first
      ? ""
      : cycling
        ? last?.unit === "min"
          ? last.reps
          : 3
        : guided
          ? 3
          : (x.suggested ?? last?.reps ?? (x.light ? 6 : defaultReps)),
  );
  const [choice, choose] = useState(null);
  function apply(kg, count, action) {
    setWeight(kg);
    setReps(count);
    choose(action);
  }
  function save(e) {
    e.preventDefault();
    edit((rec) => {
      rec.items[rec.index].sets.push({
        weight: unloaded ? 0 : +weight,
        reps: +reps,
        unit: guided ? x.unit : unitFor(x.name),
      });
      rec.restUntil = Date.now() + (rec.restSeconds ?? x.rest ?? 90) * 1000;
    });
    tick(Date.now());
  }
  return (
    <>
      {target && (
        <ProgressionPrompt target={target} apply={apply} choice={choice} />
      )}
      <form onSubmit={save}>
        <div className={unloaded ? "" : "pair"}>
          {!unloaded && (
            <Field
              label="Weight (kg)"
              name="weight"
              type="number"
              required
              value={weight}
              onChange={(e) => {
                setWeight(e.target.value);
                choose(null);
              }}
              min="0"
              max="1000"
              step="any"
            />
          )}
          <Field
            label={
              guided?.breaths
                ? "Breaths"
                : cycling
                  ? "Minutes"
                  : x.name === "Plank"
                    ? "Seconds"
                    : "Reps"
            }
            name="reps"
            required
            type="number"
            value={reps}
            onChange={(e) => {
              setReps(e.target.value);
              choose(null);
            }}
            min="1"
            max="3600"
          />
        </div>
        <Button type="submit" className="primary" icon={Plus}>
          Log set
        </Button>
      </form>
    </>
  );
}

function PlanTarget({ x, p }) {
  const { s } = useApp();
  const target = nextTarget(s, x, p);
  return (
    <>
      {targets(x, s)}
      {target?.stage === "raise" && (
        <span className="plan-raise">
          Try {target.load} kg × {target.reps} reps
        </span>
      )}
    </>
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
  useEffect(() => {
    if (
      a.restUntil &&
      left === 0 &&
      now - a.restUntil < 1500 &&
      s.settings.restBuzz
    )
      navigator.vibrate?.([180, 75, 180]);
  }, [left, a.restUntil]);
  const edit = (fn) => change((d) => fn(active(d)));
  const last = x.light ? null : prev?.sets.at(-1);

  const profile = preferences(s);
  const outdated =
    (profile.enabled || x.gentle) &&
    (!x.light ||
      !tailoredPool(s, movements, profile).some(
        (item) => item.name === x.name,
      ));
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
        {outdated ? (
          <p className="warning">
            Your limits changed. Skip this movement or finish the workout to
            review your plan.
          </p>
        ) : (
          <>
            <button
              className="link"
              onClick={() => open({ id: "exercise", x })}
            >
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
              {x.tip && (
                <>
                  {x.tip}
                  <br />
                </>
              )}
              Previous session ·{" "}
              {prev ? prev.sets.map(setLabel).join(", ") : "No previous sets"}
            </small>
            {!x.light && <SetFeedback x={x} />}
            {x.gentle && x.sets.length ? (
              <small>Movement logged. Rest or move on when comfortable.</small>
            ) : (
              <SetEntry
                key={x.name + "-" + x.sets.length}
                x={x}
                a={a}
                last={last}
                edit={edit}
                tick={tick}
              />
            )}
          </>
        )}
        <RestTools a={a} x={x} edit={edit} left={left} />
        {x.sets.map((set, i) => (
          <div className="spread" key={i}>
            Set {i + 1} · {setLabel(set)}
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
      <SessionOrder a={a} edit={edit} picture={picture} />{" "}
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
  if (id === "adapt") return <Adjustments />;
  if (id === "plan") return <PlanEditor />;
  if (id === "editPlan") return <EditExercises day={day} />;
  if (id === "exercise") return <ExerciseGuide key={x.name} x={x} />;
  if (id === "swap")
    return (
      <Modal title="Choose replacement">
        <Exercises
          select={(v) => {
            const guide = gentleGuide(v);
            if (
              guide &&
              !confirm(
                v.name +
                  "\n\n" +
                  guide.why +
                  "\n\nOnly try this if your clinician has cleared it. Add this movement?",
              )
            )
              return;
            change((d) => {
              const a = active(d),
                item = a.items[a.index],
                next = {
                  ...v,
                  sets: [],
                  target: v.light ? 1 : item.target || 3,
                };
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
            {sets.reduce(
              (v, x) =>
                v +
                (x.unit && x.unit !== "reps" ? 0 : (x.weight || 0) * x.reps),
              0,
            )}{" "}
            kg total volume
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
  return <StartWorkout p={plan(s, day)} />;
}

function StartWorkout({ p }) {
  const { s, change, go } = useApp();
  const [cleared, setCleared] = useState([]);
  const guided = p.items.some((x) => x.gentle);
  const items = p.items.filter((x) => !x.gentle || cleared.includes(x.name));
  return (
    <Modal
      title={p.chairYoga ? "Chair yoga · " + p.focus : p.focus + " workout"}
    >
      <div className="stack">
        <PlanGuidance p={p} />
        <p>
          {p.adjusted
            ? "Only start if you are symptom-free at rest and cleared for light exercise. Warm up gradually. Stop for pain, dizziness, chest discomfort or unusual breathlessness."
            : "Warm up for 5–10 minutes. Stop if you feel pain or dizziness."}
        </p>
        {guided && (
          <b>
            Select only the guided movements your clinician has cleared for you.
          </b>
        )}
        {p.items.map((it, i) =>
          it.gentle ? (
            <div key={it.name} className="guided-pick">
              <GuidedInfo x={it} />
              <label className="check">
                <input
                  type="checkbox"
                  aria-label={"Include " + it.name}
                  checked={cleared.includes(it.name)}
                  onChange={(event) =>
                    setCleared(
                      event.target.checked
                        ? [...cleared, it.name]
                        : cleared.filter((name) => name !== it.name),
                    )
                  }
                />
                Include in session
              </label>
            </div>
          ) : (
            <div key={i} className="spread">
              <b>{it.name}</b>
              <small>{targets(it, s)}</small>
            </div>
          ),
        )}
        <Button
          icon={Play}
          className="primary"
          disabled={p.blocked || !items.length}
          onClick={() => {
            if (!active(s))
              change((d) => {
                d.studioActive = {
                  date: new Date().toISOString(),
                  localDate: localDay(),
                  day: p.chairYoga ? "Chair yoga · " + p.focus : p.focus,
                  adjusted: !!p.adjusted,
                  ...(p.coached ? { phase: p.phase } : {}),
                  items: items.map((it) => ({ ...it, sets: [] })),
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
