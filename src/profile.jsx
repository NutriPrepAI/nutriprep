import { Capacitor, registerPlugin } from "@capacitor/core";
import { TrainerLink, CheerSettings, GoalShortcut } from "./motivation";
import { useState, useEffect } from "react";
import {
  Settings,
  Target,
  Camera,
  HeartPulse,
  ShieldCheck,
  Dumbbell,
  Database,
  CalendarDays,
  Pill,
  Plus,
  Scale,
  UserRound,
  Bell,
  LogOut,
  LogIn,
  Download,
  Check,
  Trash2,
  ChartNoAxesColumn,
  ImagePlus,
  Footprints,
  LocateFixed,
} from "lucide-react";
import {
  useApp,
  Avatar,
  Modal,
  Button,
  Select,
  Field,
  Row,
  SectionTitle,
  PageTop,
  Tabs,
  Message,
  photo,
  DatePicker,
  exportData,
  calendar,
} from "./ui";
import {
  keys,
  names,
  number,
  localDay,
  total,
  water,
  delta,
  formatDay,
  round,
  backup,
  diets,
  sessionDay,
} from "./model";
import { InstallLink } from "./install";
import { GpsAccess } from "./gps";
import { Connections } from "./connections";
import { allWorkouts } from "./activityImports";
import { parseHealth, health, applyHealth } from "./health";
import { client } from "./cloud";
import { Barcode } from "./food";
import { openSteps } from "./phone";
const titles = {
  connections: "Apple Health",
  "steps-help": "Background steps",
  gps: "GPS permission",
  goals: "My Goals",
  adapt: "Injuries & health",
  plan: "Change Plan",
  photos: "Progress Photos",
  supps: "Supplements",
  reminders: "Reminders",
  checkin: "Health & Recovery",
  account: "Account & Backup",
  water: "Log Water",
  steps: "Log steps",
};
function weightAt(s, date) {
  return (
    Object.entries(s.weights)
      .filter(([d]) => d <= date)
      .sort()
      .at(-1)?.[1] || s.settings.weight
  );
}
export function Profile() {
  const { cfg, user, s, open, change, notify, exit, status } = useApp();
  const kg = weightAt(s, localDay()),
    fat = Object.values(Object.fromEntries(Object.entries(s.health).sort()))
      .filter((v) => v.fat != null)
      .at(-1)?.fat;
  const list = [
    [
      Target,
      "goals",
      cfg.goal + " · " + cfg.cal + " kcal · " + cfg.protein + " g protein",
      "cyan",
    ],
    [Dumbbell, "plan", "Training split · " + s.studioTraining.split, "blue"],
    [ShieldCheck, "adapt", "Tailor your workouts", "cyan"],
    [Camera, "photos", "Track your transformation", "blue"],
    [Pill, "supps", "Daily intake and nutrition", "purple"],
    [Bell, "reminders", "Routine and notifications", "gold"],
    [HeartPulse, "checkin", "Sleep, stress & readiness", "green"],
    [LocateFixed, "gps", "Outdoor walks and runs", "blue"],
    [HeartPulse, "connections", "Steps, body fat and workouts", "cyan"],
    [Database, "account", "Login, recovery and data", "blue"],
  ];
  return (
    <>
      <PageTop title="Profile">
        <button
          aria-label="Settings"
          className="icon"
          onClick={() => open({ id: "goals" })}
        >
          <Settings />
        </button>
      </PageTop>
      <div className="columns">
        <section className="card profile-card">
          <label className="file" aria-label="Change profile picture">
            <Avatar />
            <span className="badge">
              <Camera />
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                try {
                  const data = await photo(e.target.files[0], 300);
                  change((d) => {
                    d.settings.avatar = data;
                  });
                } catch (err) {
                  notify(err.message);
                }
              }}
            />
          </label>
          <h2>{cfg.name || user?.email?.split("@")[0] || "My profile"}</h2>
          <p>
            {[
              cfg.sex,
              cfg.age && cfg.age + " yrs",
              cfg.height && cfg.height + " cm",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className="metrics">
            {[
              [Scale, kg ? kg + " kg" : "—", "Weight"],
              [
                UserRound,
                kg && cfg.height ? round(kg / (cfg.height / 100) ** 2) : "—",
                "BMI",
              ],
              [HeartPulse, fat != null ? fat + "%" : "—", "Body Fat"],
            ].map(([Icon, v, label]) => (
              <button key={label} onClick={() => open({ id: "checkin" })}>
                <Icon />
                <b>{v}</b>
                <small>{label}</small>
              </button>
            ))}
          </div>
          <Button className="full" icon={user ? LogOut : LogIn} onClick={exit}>
            {user ? "Sign out" : "Sign in to your account"}
          </Button>
        </section>
        <section className="card">
          <InstallLink placement="profile" />
          <TrainerLink />
          {window.NP_NATIVE && (
            <Row
              icon={Footprints}
              color="cyan"
              sub="Count steps on this phone"
              onClick={openSteps}
            >
              Steps widget
            </Row>
          )}
          {list.map(([Icon, id, sub, c]) => (
            <Row
              icon={Icon}
              color={c}
              key={id}
              sub={sub}
              onClick={() => open({ id })}
            >
              {titles[id]}
            </Row>
          ))}
        </section>
      </div>
    </>
  );
}
export function Progress() {
  const { s, date, setDate, go, open } = useApp();
  const [metric, setMetric] = useState("Calories"),
    [period, periodSet] = useState("7 days");
  const dates = Array.from({ length: period === "7 days" ? 7 : 30 }, (_, i) =>
    delta(date, -i),
  ).reverse();
  const values = dates.map((d) => {
    if (metric === "Steps") return s.steps[d];
    if (metric === "Body fat") return s.health[d]?.fat;
    if (metric === "Weight") return s.weights[d];
    if (metric === "Sleep") return s.habits[d]?.sleep;
    if (metric === "Water")
      return s.studioWater[d] != null || s.habits[d]?.water != null
        ? water(s, d)
        : undefined;
    if (!s.meals[d]?.length) return undefined;
    return total(s.meals[d])[metric === "Calories" ? "cal" : "protein"];
  });
  const max = Math.max(1, ...values.map((v) => v || 0)),
    unit =
      {
        Calories: "kcal",
        Protein: "g",
        Weight: "kg",
        "Body fat": "%",
        Steps: "steps",
        Water: "ml",
        Sleep: "h",
      }[metric] || "";
  const entries = values.filter(
      (v) => v != null && v !== "" && Number.isFinite(+v),
    ),
    avg = entries.length
      ? round(entries.reduce((a, b) => a + +b, 0) / entries.length)
      : 0;
  const sessions = allWorkouts(s).filter((w) => dates.includes(sessionDay(w)));
  const habits = s.habits[date] || {};
  return (
    <>
      <PageTop title="Progress">
        <DatePicker />
      </PageTop>
      <div className="columns">
        <div className="stack">
          <section className="card stack">
            <div className="spread">
              <h2>Daily goals</h2>
              <GoalShortcut />
            </div>
            <TrainerLink />
          </section>
          <section className="card stack">
            <div className="spread">
              <h2>Trends</h2>
              <Tabs
                items={["7 days", "30 days"]}
                value={period}
                onChange={periodSet}
              />
            </div>
            <Select
              label="Metric"
              items={[
                "Calories",
                "Protein",
                "Weight",
                "Body fat",
                "Steps",
                "Water",
                "Sleep",
              ]}
              value={metric}
              onChange={(e) => setMetric(e.target.value)}
            />
            <b>
              {entries.length
                ? avg + " " + unit + " · Average on logged days"
                : "No entries for this period"}
            </b>
            <div className="chart">
              {dates.map((d, i) => (
                <button
                  aria-label={
                    d +
                    " " +
                    (values[i] == null ? "Unlogged" : values[i] + " " + unit)
                  }
                  key={d}
                  title={
                    d +
                    " · " +
                    (values[i] == null ? "Unlogged" : values[i] + " " + unit)
                  }
                  onClick={() => setDate(d)}
                >
                  <span
                    style={{ height: ((values[i] || 0) / max) * 85 + "%" }}
                  />
                  {dates.length === 7 && (
                    <small>{formatDay(d, { weekday: "short" })}</small>
                  )}
                </button>
              ))}
            </div>
            <div className="spread">
              <small>{formatDay(dates[0])}</small>
              <small>{formatDay(date)}</small>
            </div>
            <Button
              icon={Plus}
              className="primary"
              onClick={() => open({ id: "checkin" })}
            >
              Daily check-in
            </Button>
          </section>
          <section className="card">
            <h2>Recovery</h2>
            <p>
              {habits.sleep != null
                ? habits.sleep + " h sleep"
                : "Sleep not logged"}{" "}
              · Energy {habits.energy || "—"} · Stress{" "}
              {habits.stress ? habits.stress + "/5" : "—"}
            </p>
            <small>
              {habits.sleep == null || !habits.stress
                ? "Log sleep and stress to review your readiness."
                : habits.stress >= 4 ||
                    habits.sleep < 6 ||
                    habits.energy === "Low"
                  ? "Consider a lighter session or rest today."
                  : "Check how you feel during warm-up before increasing intensity."}
            </small>
          </section>
        </div>
        <div className="stack">
          <section className="card">
            <Row
              icon={HeartPulse}
              color="cyan"
              sub="Steps, body fat and workouts"
              onClick={() => open({ id: "connections" })}
            >
              Apple Health
            </Row>
            <Row
              icon={Camera}
              sub={s.progressPhotos.length + " photos"}
              onClick={() => open({ id: "photos" })}
            >
              Progress Photos
            </Row>
            <Row
              icon={ChartNoAxesColumn}
              sub={sessions.length + " workouts in " + period}
              onClick={() => go("Workout", "History")}
            >
              Training History
            </Row>
          </section>
          <section className="card">
            <SectionTitle
              action="Import"
              onClick={() => open({ id: "import" })}
            >
              Daily History
            </SectionTitle>
            {dates
              .slice()
              .reverse()
              .map((d) => (
                <details key={d}>
                  <summary>
                    {formatDay(d)} · {total(s.meals[d]).cal} kcal ·{" "}
                    {s.steps[d] ?? "—"} steps
                  </summary>
                  <p>
                    {total(s.meals[d]).protein} g protein · {water(s, d)} ml
                    water · {s.weights[d] || "—"} kg
                  </p>
                  {Object.entries(s.health[d] || {}).map(([k, v]) => (
                    <small key={k}>
                      {health[k] || k} · {String(v)}
                    </small>
                  ))}
                  <button
                    className="link"
                    onClick={() => {
                      setDate(d);
                      go("Food");
                    }}
                  >
                    View diary
                  </button>
                </details>
              ))}
          </section>
        </div>
      </div>
    </>
  );
}
function Goals() {
  const { cfg, user, s, change, dismiss } = useApp(),
    [error, setError] = useState("");
  const fields = [...keys, "stepGoal", "waterGoal", "sleepGoal"],
    labels = [...names, "Steps", "Water (ml)", "Sleep (h)"];
  function estimate(e) {
    const form = e.currentTarget.form,
      v = Object.fromEntries(new FormData(form));
    if (
      !v.age ||
      !v.weight ||
      !v.height ||
      !v.sex ||
      v.age < 18 ||
      v.conditions.trim() ||
      v.healthnotes.trim() ||
      s.trainingPrefs?.conditions?.length ||
      s.trainingPrefs?.notes?.trim()
    )
      return setError(
        "Estimates require adult measurements and sex. With health restrictions, review goals with a clinician.",
      );
    const cal =
      Math.round(
        ((10 * v.weight +
          6.25 * v.height -
          5 * v.age +
          (v.sex === "Male" ? 5 : -161)) *
          v.activity +
          (v.goal === "Fat loss" ? -300 : v.goal === "Muscle gain" ? 250 : 0)) /
          10,
      ) * 10;
    const protein = Math.round(v.weight * 1.6),
      fat = Math.round((cal * 0.28) / 9),
      carbs = Math.round((cal - protein * 4 - fat * 9) / 4);
    if (cal < 1400 || cal > 6000 || carbs <= 0)
      return setError("Review these targets with a clinician.");
    Object.entries({ cal, protein, carbs, fat, fibre: 30 }).forEach(
      ([k, v]) => (form.elements[k].value = v),
    );
    setError("Estimated daily targets. Review before saving.");
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.target));
        for (const k of [...fields, "age", "height", "weight"])
          if (f[k]) f[k] = +f[k];
        f.conditions = f.conditions
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean);
        change((d) => {
          if (!user) {
            if (f.name || cfg.sampleNameEdited)
              d.settings.sampleNameEdited = true;
            else delete f.name;
          }
          Object.assign(d.settings, f, { onboarded: true });
          if (f.weight && f.weight !== cfg.weight)
            d.weights[localDay()] = f.weight;
        }, "Profile updated");
        dismiss();
      }}
    >
      <Field label="Name" name="name" maxLength={60} defaultValue={cfg.name} />
      <div className="pair">
        <Field
          label="Age"
          name="age"
          min="1"
          max="120"
          type="number"
          defaultValue={cfg.age}
        />
        <Select
          label="Sex"
          name="sex"
          items={["", "Male", "Female"]}
          defaultValue={cfg.sex}
        />
        <Field
          label="Height (cm)"
          name="height"
          type="number"
          step="any"
          min="50"
          max="260"
          defaultValue={cfg.height}
        />
        <Field
          label="Weight (kg)"
          name="weight"
          type="number"
          step="any"
          min="1"
          max="500"
          defaultValue={cfg.weight}
        />
      </div>
      <Select
        name="goal"
        label="Fitness goal"
        items={[
          "Body recomposition",
          "Fat loss",
          "Muscle gain",
          "Weight maintenance",
          "Strength improvement",
        ]}
        defaultValue={cfg.goal}
      />
      <Select name="diet" label="Diet" items={diets} defaultValue={cfg.diet} />
      <label>
        Activity
        <select name="activity" defaultValue={cfg.activity || 1.375}>
          {["Sedentary", "Light", "Moderate", "Very active"].map((v, i) => (
            <option key={v} value={[1.2, 1.375, 1.55, 1.725][i]}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <Field
        label="Conditions (comma separated)"
        name="conditions"
        defaultValue={
          Array.isArray(cfg.conditions)
            ? cfg.conditions.join(", ")
            : cfg.conditions
        }
      />
      <Field
        label="Health restrictions"
        name="healthnotes"
        defaultValue={cfg.healthnotes}
      />
      <small>
        For exercise adjustments, save your goals, then open Injuries &amp;
        health in Profile.
      </small>
      <Button onClick={estimate}>Estimate nutrition goals</Button>
      <Message>{error}</Message>
      <div className="pair">
        {fields.map((k, i) => (
          <Field
            key={k}
            label={labels[i] + (i === 0 ? " (kcal)" : i < 5 ? " (g)" : "")}
            required
            name={k}
            min="1"
            max={[20000, 2000, 2000, 2000, 500, 200000, 20000, 24][i]}
            type="number"
            step="any"
            defaultValue={cfg[k]}
          />
        ))}
      </div>
      <Button className="primary" type="submit">
        Save goals
      </Button>
    </form>
  );
}
function Steps() {
  const { s, cfg, date, change, dismiss, modal, open, tracker, user } =
    useApp();
  const { reading } = modal;
  const [count, setCount] = useState(reading?.count ?? s.steps[date] ?? "");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        change(
          (d) => applyHealth(d, [[date, { steps: Number(count) }]]),
          "Steps saved",
        );
        dismiss();
      }}
    >
      <div className="spread">
        <b>{formatDay(date)}</b>
        <small>Goal · {number(cfg.stepGoal)} steps</small>
      </div>
      {date === localDay() && !tracker.walk && !reading && (
        <Button icon={Footprints} onClick={() => open({ id: "walk" })}>
          Walk / Run
        </Button>
      )}
      {reading && (
        <Message>
          {reading.error ||
            "Phone reading · " +
              number(reading.count) +
              " steps. Saving replaces " +
              number(s.steps[date] ?? 0) +
              " steps in " +
              (user ? "your account." : "this sample profile.")}
        </Message>
      )}
      <Field
        label="Daily step total"
        type="number"
        inputMode="numeric"
        min="0"
        max="200000"
        step="1"
        required
        value={count}
        onChange={(e) => setCount(e.target.value)}
      />
      <small>
        Enter the total from your phone or watch. This replaces the step count
        for this day. Use Progress → Import for multiple days.
      </small>
      <Button className="primary" type="submit">
        Save steps
      </Button>
      {window.NP_NATIVE ? (
        <Button icon={Footprints} onClick={openSteps}>
          Steps widget
        </Button>
      ) : (
        <details className="widget-instructions">
          <summary>Add a Home Screen widget</summary>
          <p>
            A Home Screen icon opens NutriPrep. A step counter widget needs a
            separate phone installation.
          </p>
          <p>
            <b>iPhone</b> · In the signed companion, connect Apple Health. Touch
            and hold the Home Screen, choose Edit → Add Widget, then search for
            NutriPrep Steps.
          </p>
          <p>
            <b>Android</b> · In the Android app, open Profile → Steps widget,
            allow physical activity, then choose Start counting → Add to Home
            screen. You can also long-press the Home screen and choose Widgets.
          </p>
          <p>
            Choose Review in NutriPrep to bring a daily total here. Save it only
            if you want to replace your existing total.
          </p>
        </details>
      )}
    </form>
  );
}
function CheckIn() {
  const { s, date, change, dismiss, modal } = useApp(),
    a = s.habits[date] || {},
    [ml, setMl] = useState(water(s, date)),
    short = modal.id === "water";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.target));
        change((d) => {
          d.studioWater[date] = +ml;
          d.habits[date] = { ...a, water: +ml / 250 };
          if (!short) {
            for (const k of ["sleep", "stress", "energy"])
              if (f[k]) d.habits[date][k] = k === "energy" ? f[k] : +f[k];
            const values = Object.fromEntries(
              Object.keys(health)
                .filter((k) => f[k])
                .map((k) => [k, +f[k]]),
            );
            applyHealth(d, [[date, values]]);
          }
        }, "Check-in saved");
        dismiss();
      }}
    >
      <b>{formatDay(date)}</b>
      <Field
        type="number"
        label="Water (ml)"
        min="0"
        max="20000"
        required
        value={ml}
        onChange={(e) => setMl(e.target.value)}
      />
      <div className="pair">
        <Button onClick={() => setMl(Math.max(0, +ml - 250))}>− 250 ml</Button>
        <Button onClick={() => setMl(+ml + 250)}>+ 250 ml</Button>
      </div>
      {!short && (
        <div className="pair">
          <Field
            label="Sleep (hours)"
            name="sleep"
            type="number"
            min="0"
            max="24"
            step="any"
            defaultValue={a.sleep}
          />
          <Select
            label="Energy"
            name="energy"
            items={["", "Low", "Good", "High"]}
            defaultValue={a.energy}
          />
          <Select
            label="Stress (1 low – 5 high)"
            name="stress"
            items={["", 1, 2, 3, 4, 5]}
            defaultValue={a.stress}
          />
          {Object.entries(health).map(([k, label]) => (
            <Field
              key={k}
              label={label}
              type="number"
              min={k === "weight" ? 1 : 0}
              max={
                k === "steps"
                  ? 200000
                  : ["fat", "water"].includes(k)
                    ? 100
                    : 500
              }
              step={k === "steps" ? 1 : "any"}
              name={k}
              defaultValue={
                k === "steps"
                  ? s.steps[date]
                  : k === "weight"
                    ? s.weights[date]
                    : s.health[date]?.[k]
              }
            />
          ))}
        </div>
      )}
      <Button className="primary" type="submit">
        Save {short ? "water" : "check-in"}
      </Button>
    </form>
  );
}
function Supplements() {
  const { s, date, change } = useApp(),
    a = s.supplements,
    logs = a.logs[date] || {},
    [product, setProduct] = useState({});
  function toggle(x) {
    const checked = !logs[x.id];
    change((d) => {
      const day = (d.supplements.logs[date] ??= {});
      if (checked) {
        day[x.id] = {
          name: x.name,
          dose: x.dose,
          at: new Date().toISOString(),
        };
        if (x.nutrition)
          (d.meals[date] ??= []).push({
            ...x.nutrition,
            type: "Snack",
            name: x.name,
            supplementId: x.id,
          });
      } else {
        delete day[x.id];
        if (d.meals[date])
          d.meals[date] = d.meals[date].filter((m) => m.supplementId !== x.id);
      }
    });
  }
  return (
    <div className="stack">
      <b>
        {formatDay(date)} · {Object.keys(logs).length} logged
      </b>
      {a.items
        .filter((x) => !x.archived || logs[x.id])
        .map((x) => (
          <div className="spread" key={x.id}>
            <label className="check">
              <input
                type="checkbox"
                checked={!!logs[x.id]}
                onChange={() => toggle(x)}
              />
              {x.name} · {x.dose}
              {x.instructions && " · " + x.instructions}
            </label>
            {!x.archived && (
              <button
                className="link"
                onClick={() =>
                  change((d) => {
                    d.supplements.items.find((i) => i.id === x.id).archived =
                      true;
                  })
                }
              >
                Archive
              </button>
            )}
          </div>
        ))}
      <details>
        <summary>Add supplement</summary>
        <details>
          <summary>Look up a product</summary>
          <Barcode onProduct={setProduct} />
        </details>
        <form
          key={product.barcode}
          onSubmit={(e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.target));
            change((d) => {
              d.supplements.items.push({
                id: crypto.randomUUID(),
                name: f.name,
                dose: f.dose,
                instructions: f.instructions,
                barcode: product.barcode,
                remind: true,
                nutrition: f.track
                  ? Object.fromEntries(keys.map((k) => [k, +f[k]]))
                  : null,
              });
            }, "Supplement added");
            e.target.reset();
            setProduct({});
          }}
        >
          <Field
            label="Name"
            name="name"
            required
            defaultValue={product.name}
          />
          <Field label="Label or prescribed dose" name="dose" required />
          <Field label="Instructions" name="instructions" />
          <label className="check">
            <input type="checkbox" name="track" />
            Include in diary when taken
          </label>
          <small>
            Enter values per dose. Product lookups are per 100 g or ml. Adjust
            to match your dose.
          </small>
          <div className="pair">
            {keys.map((k, i) => (
              <Field
                key={k}
                type="number"
                min="0"
                step="any"
                label={names[i]}
                name={k}
                defaultValue={product[k] || 0}
              />
            ))}
          </div>
          <Button type="submit" className="primary">
            Add supplement
          </Button>
        </form>
      </details>
      <Field
        type="time"
        label="Daily reminder"
        value={a.time}
        onChange={(e) => {
          if (e.target.value)
            change((d) => {
              d.supplements.time = e.target.value;
            });
        }}
      />
      <Button
        onClick={() => calendar("NutriPrep check-in", localDay(), a.time)}
      >
        Export calendar reminder
      </Button>
      <details>
        <summary>Intake history</summary>
        {Object.entries(a.logs)
          .sort()
          .reverse()
          .map(([d, l]) => (
            <p key={d}>
              {d} ·{" "}
              {Object.values(l)
                .map((v) => v.name + " (" + v.dose + ")")
                .join(", ") || "None"}
            </p>
          ))}
      </details>
    </div>
  );
}
function Reminders() {
  const [ready, setReady] = useState(false);
  const { s, open, user, session, exit } = useApp();
  useEffect(() => {
    if (!user || window.NP_NATIVE) return;
    const previous = window.npAuth;
    window.npAuth = { getSession: session };
    window.installNotifications();
    setReady(true);
    return () => {
      window.npAuth = previous;
    };
  }, []);
  return (
    <div className="stack">
      {(!user || window.NP_NATIVE || ready) && <CheerSettings />}
      <Button icon={Pill} onClick={() => open({ id: "supps" })}>
        Supplements &amp; reminders
      </Button>
      <Button icon={CalendarDays} onClick={() => open({ id: "plan" })}>
        Training calendar
      </Button>
      {window.NP_NATIVE ? (
        <p>
          Use the calendar export in Supplements or Training to add reminders to
          your phone.
        </p>
      ) : user ? (
        <div id="profile" />
      ) : (
        <>
          <p>
            Sign in to manage scheduled push notifications. You can also export
            calendar reminders from this sample profile.
          </p>
          <Button className="primary" onClick={exit}>
            Sign in
          </Button>
        </>
      )}
    </div>
  );
}
export function ProfileDialog() {
  const {
      modal: { id, reading },
      setDate,
      gps,
      open,
      s,
      change,
      dismiss,
      user,
      exit,
      date,
      status,
    } = useApp(),
    [message, msg] = useState(""),
    [restored, restore] = useState(null);
  async function importFile(e) {
    restore(null);
    msg("");
    try {
      const f = e.target.files[0];
      if (!f) return;
      const text = await f.text();
      if (id === "account") {
        restore(backup(text));
        msg("Ready to restore. Download your current backup first.");
      } else {
        const rows = parseHealth(text);
        if (
          confirm(
            "Merge " +
              rows.length +
              " measurements? This updates matching fields on those dates.",
          )
        ) {
          change((d) => applyHealth(d, rows), "Health data imported");
          dismiss();
        }
      }
    } catch (err) {
      msg(err.message);
    }
  }
  const [healthBusy, setHealthBusy] = useState(false);

  async function readAppleSteps() {
    setHealthBusy(true);
    msg("");
    try {
      const reading = await registerPlugin("NutriPrepHealth").readToday();
      if (!Number.isInteger(reading.count) ||
          reading.count < 0 ||
          reading.count > 200000 ||
          reading.day !== localDay()) {
        throw new Error("Invalid or outdated step reading.");
      }
      setDate(reading.day);
      open({ id: "steps", reading });
    } catch (error) {
      msg(error.message || "Unable to read Apple Health.");
    } finally {
      setHealthBusy(false);
    }
  }

  const contents = {
    "steps-help": (
      <div className="stack">
        <p>
          Web apps pause motion tracking when the screen locks or you switch
          apps. Use your phone’s daily counter to include those steps.
        </p>
        <h3>iPhone · Apple Health</h3>
        {Capacitor.getPlatform() === "ios" && (
          <>
            <Button className="primary" icon={HeartPulse}
              disabled={healthBusy} onClick={readAppleSteps}>
              {healthBusy ? "Reading steps..." : "Connect Apple Health"}
            </Button>
            <small>Review your total before saving it to NutriPrep. If signed in, saving updates your cloud account.</small>
          </>
        )}
        <p>
          Carry your iPhone with Fitness Tracking enabled. In Health, open Steps
          to check today’s count. Enter that total here or import your Health
          export.
        </p>
        <p>
          For a walk or run under lock, start an outdoor workout in Fitness on
          supported iPhones or Workout on Apple Watch. Import the workout
          summary from Apple Health afterwards.
        </p>
        <Button
          className="primary"
          icon={Footprints}
          onClick={() => {
            setDate(localDay());
            open({ id: "steps" });
          }}
        >
          Enter today’s steps
        </Button>
        <Button icon={HeartPulse} onClick={() => open({ id: "connections" })}>
          Import Apple Health
        </Button>
        <small>
          Use one daily total to avoid counting the same steps twice.
        </small>
        <h3>Android · NutriPrep app</h3>
        <p>
          In the Android app, tap Background steps, then Start counting. Allow
          physical activity and notifications. The phone’s step sensor works
          while the screen is locked. For a route, allow GPS and choose Track
          with screen locked before starting an outdoor walk or run.
        </p>
        {window.NP_APK_SIZE > 0 && (
          <a
            className="btn"
            href="./NutriPrep-Android.apk"
            download="NutriPrep-Android.apk"
          >
            Download Android app
          </a>
        )}
      </div>
    ),
    connections: <Connections />,
    gps: <GpsAccess gps={gps} />,
    goals: <Goals />,
    checkin: <CheckIn />,
    water: <CheckIn />,
    steps: <Steps key={reading?.count ?? "manual"} />,
    supps: <Supplements />,
    reminders: <Reminders />,
  };
  return (
    <Modal title={titles[id] || "Import measurements"}>
      {contents[id] ||
        (id === "photos" ? (
          <div className="stack">
            <p>
              {user
                ? "Photos are saved in your cloud record."
                : "Sample photos stay in this browser."}{" "}
              Only upload images you intend to keep here.
            </p>
            <label className="btn file primary">
              <ImagePlus />
              Add photo · {formatDay(date)}
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  try {
                    const data = await photo(e.target.files[0], 720);
                    change((d) => {
                      d.progressPhotos.unshift({ date, data });
                    });
                  } catch (err) {
                    msg(err.message);
                  }
                }}
              />
            </label>
            <div className="pair">
              {s.progressPhotos.map(({ date, data }, i) => (
                <div key={i}>
                  <img className="preview" src={data} alt="Progress" />
                  <div className="spread">
                    {date}
                    <button
                      className="icon"
                      aria-label="Delete photo"
                      onClick={() => {
                        if (confirm("Delete this photo?"))
                          change((d) => {
                            d.progressPhotos.splice(i, 1);
                          });
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : id === "account" ? (
          <div className="stack">
            <h3>{user?.email || "Sample profile"}</h3>
            <p>
              {user
                ? status === "saved"
                  ? "Cloud records loaded."
                  : "Check the cloud save status before leaving."
                : "Sample data is saved only in this browser. Sign in to access your private records, Gemini and reminders."}
            </p>
            <Button
              className="primary"
              onClick={() => exit().catch((e) => msg(e.message))}
              disabled={["error", "conflict"].includes(status)}
            >
              {user ? "Sign out" : "Sign in or create account"}
            </Button>
            {user && (
              <details>
                <summary>Change password</summary>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const { error } = await client.auth.updateUser({
                      password: e.target.elements.password.value,
                    });
                    msg(error?.message || "Password updated.");
                  }}
                >
                  <Field
                    name="password"
                    label="New password"
                    autoComplete="new-password"
                    type="password"
                    required
                    minLength="10"
                  />
                  <Button type="submit">Update password</Button>
                </form>
              </details>
            )}
            <Button icon={Download} onClick={() => exportData(s)}>
              Export backup
            </Button>
            <small>
              Backups contain private, unencrypted information. Keep them
              secure.
            </small>
            <details>
              <summary>Restore backup</summary>
              <input type="file" accept=".json" onChange={importFile} />
              {restored && (
                <Button
                  className="danger"
                  onClick={() => {
                    if (
                      confirm(
                        "Replace the current profile with this backup? A copy of your current data will download first.",
                      )
                    ) {
                      exportData(s);
                      change(() => restored, "Backup restored");
                      dismiss();
                    }
                  }}
                >
                  Replace with backup
                </Button>
              )}
            </details>
          </div>
        ) : (
          <div className="stack">
            <p>
              Import a CSV or JSON array from your health export. Use YYYY-MM-DD
              dates. Blank fields are skipped.
            </p>
            <small>date,weight,fat,bmi,lean,visceral,water,steps</small>
            <input type="file" accept=".json,.csv" onChange={importFile} />
            <Button onClick={() => open({ id: "connections" })}>
              Import Apple Health
            </Button>
          </div>
        ))}
      <Message>{message}</Message>
    </Modal>
  );
}
