import { useEffect, useState } from "react";
import {
  Trophy,
  Sparkles,
  BellRing,
  Footprints,
  Droplets,
  Moon,
  Beef,
  CheckCircle2,
  ChevronRight,
  Dumbbell,
  Target,
} from "lucide-react";
import { useApp, Button, Meter, Modal, Field, Select, Message } from "./ui";
import {
  localDay,
  weekday,
  delta,
  formatDay,
  days,
  plan,
  number,
  active,
  restricted,
} from "./model";
import { dailyTargets, dailyMessage } from "./goals";
import { programStatus, horizons, aims } from "./program";

export function GoalShortcut() {
  const { s, open } = useApp();
  const { count } = dailyTargets(s);
  return (
    <button className="goal-link" onClick={() => open({ id: "cheers" })}>
      <Trophy /> Goals · {count}/4 <ChevronRight />
    </button>
  );
}

export function TargetSheet() {
  const { s, open, change } = useApp();
  const today = localDay();
  const { list, headline, count, saved } = dailyTargets(s, today);
  const [preview, tryGoal] = useState(false);
  const [edit, editing] = useState(false);
  const [day, chooseDay] = useState(0);
  const icons = [Footprints, Droplets, Beef, Moon];
  const previewText = dailyMessage(delta(today, day));
  return (
    <Modal title="Goals & achievements">
      <div className="stack goal-sheet">
        <div className={"goal-award" + (preview ? " won" : "")} role="status">
          <Trophy />
          <div>
            <small>
              {preview
                ? "Preview · Sample achievement"
                : count + " of 4 daily goals"}
            </small>
            <h2>{preview ? "Step goal reached! You did it." : headline}</h2>
          </div>
        </div>
        {edit ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              change((d) => {
                for (const item of list)
                  d.settings[item.key] = Number(data.get(item.key));
              }, "Daily targets saved");
              editing(false);
            }}
          >
            <div className="pair">
              {list.map((x, i) => (
                <Field
                  key={x.key}
                  type="number"
                  required
                  name={x.key}
                  min="1"
                  max={[200000, 20000, 2000, 24][i]}
                  step={i === 0 ? 1 : "any"}
                  label={x.label + (x.unit ? " (" + x.unit + ")" : "")}
                  defaultValue={x.target}
                />
              ))}
            </div>
            <small>
              Choose realistic targets that fit your health needs. These update
              My Goals.
            </small>
            <div className="pair">
              <Button onClick={() => editing(false)}>Cancel</Button>
              <Button type="submit" className="primary">
                Save targets
              </Button>
            </div>
          </form>
        ) : (
          <>
            <div className="spread">
              <h3>Today’s targets</h3>
              <button
                className="link"
                onClick={() => {
                  tryGoal(false);
                  editing(true);
                }}
              >
                Edit targets
              </button>
            </div>
            {list.map((x, i) => {
              const Icon = icons[i],
                v = preview && !i ? x.target : x.value;
              return (
                <div
                  key={x.key}
                  className={"goal-line" + (v >= x.target ? " achieved" : "")}
                >
                  <Icon />
                  <div className="grow">
                    <div className="spread">
                      <b>{x.label}</b>
                      <small>
                        {i ? v : number(v)} / {i ? x.target : number(x.target)}{" "}
                        {x.unit}
                      </small>
                    </div>
                    <Meter value={v} max={x.target} />
                  </div>
                  {v >= x.target && <CheckCircle2 />}
                </div>
              );
            })}
            {saved && <small>✓ Activity saved today</small>}
            <button className="link" onClick={() => tryGoal(!preview)}>
              {preview ? "Back to my progress" : "Preview a goal celebration"}
            </button>
          </>
        )}
        <Button icon={Dumbbell} onClick={() => open({ id: "trainer" })}>
          Set a training goal
        </Button>
        <div className="cheer-preview">
          <div className="spread">
            <small>
              <BellRing /> Notification preview
            </small>
            <button className="link" onClick={() => chooseDay(day + 1)}>
              Next message
            </button>
          </div>
          <b>NutriPrep · Daily cheer</b>
          <p>{previewText}</p>
        </div>
        <Button
          className="primary"
          icon={BellRing}
          onClick={() => open({ id: "reminders" })}
        >
          Daily cheer settings
        </Button>
        <small>Previews never change your diary or send a notification.</small>
      </div>
    </Modal>
  );
}

export function TrainerLink() {
  const { s, open } = useApp();
  const status = programStatus(s, localDay());
  return (
    <button className="trainer-link" onClick={() => open({ id: "trainer" })}>
      <Sparkles />
      <span className="grow">
        <b>Auto Trainer</b>
        <small>
          {status
            ? status.goal +
              " · " +
              (status.complete
                ? "Finished"
                : "Week " +
                  status.week +
                  " of " +
                  status.weeks +
                  " · " +
                  status.phase)
            : "Set a goal for 1 to 12 months"}
        </small>
      </span>
      <ChevronRight />
    </button>
  );
}

export function TrainerSheet() {
  const { s, change, dismiss, open } = useApp();
  const today = localDay();
  const saved = programStatus(s, today);
  const [months, setMonths] = useState(saved?.months || 3);
  const [goal, setGoal] = useState(
    saved?.goal ||
      (aims.includes(s.trainingPrefs?.goal) ? s.trainingPrefs.goal : aims[0]),
  );
  const [editing, setEditing] = useState(!saved);
  const picked = { months, start: editing ? today : saved.start };
  const sample = {
    ...s,
    trainerGoal: picked,
    trainingPrefs: { ...s.trainingPrefs, goal },
  };
  const status = programStatus(sample, today);
  const p = s.studioTraining;
  const daysAhead = Array.from({ length: 7 }, (_, i) => delta(today, i)).filter(
    (day) => p.days.includes(weekday(day)),
  );
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      daysAhead.findIndex((date) => !plan(sample, weekday(date), date).custom),
    ),
  );
  const date = daysAhead[index] || today;
  const preview = plan(sample, weekday(date), date);
  const limited = restricted(s) || preview.adjusted;
  function save() {
    change((d) => {
      d.trainerGoal = picked;
      d.trainingPrefs = { ...d.trainingPrefs, goal };
    }, "Auto Trainer started");
    dismiss();
  }
  return (
    <Modal title="Auto Trainer">
      <div className="stack program">
        <div className="program-banner">
          <small>
            <Sparkles />{" "}
            {editing
              ? "Plan preview"
              : status.complete
                ? "Program finished"
                : "Week " + status.week + " of " + status.weeks}
          </small>
          <h2>
            {goal} · {months} {months === 1 ? "month" : "months"}
          </h2>
          <p>
            {formatDay(status.start, {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}{" "}
            –{" "}
            {formatDay(delta(status.end, -1), {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </p>
          <Meter value={status.done} max={status.target || 1} />
          <div className="spread">
            <small>
              {status.done} / {status.target} training days
            </small>
            <small>{status.phase}</small>
          </div>
        </div>
        {editing && (
          <>
            <Select
              label="Training focus"
              items={aims}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
            />
            <div>
              <b>Goal length</b>
              <small>Months</small>
            </div>
            <div className="duration-picks">
              {horizons.map((n) => (
                <button
                  key={n}
                  aria-label={n + (n === 1 ? " month" : " months")}
                  aria-pressed={months === n}
                  onClick={() => setMonths(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="spread">
          <b>
            {p.split} · {p.days.length} days/week
          </b>
          <button
            className="link"
            onClick={() => open({ id: "plan", day: weekday(today) })}
          >
            Edit split
          </button>
        </div>
        {active(s) && <small>Changes apply after your current workout.</small>}
        {status.complete && !editing ? (
          <p>
            {status.done >= status.target
              ? "Goal reached. Congratulations!"
              : "You logged " +
                status.done +
                " training days. Take a moment to appreciate the work."}{" "}
            Your saved split continues.
          </p>
        ) : (
          <>
            <div className="program-days">
              {daysAhead.map((d, i) => (
                <button
                  key={d}
                  aria-pressed={index === i}
                  onClick={() => setIndex(i)}
                >
                  {days[weekday(d)]}
                </button>
              ))}
            </div>
            <section className="program-list">
              <div className="spread">
                <h3>{preview.focus}</h3>
                <small>{formatDay(date)}</small>
              </div>
              {preview.items.map((x, i) => (
                <div key={i} className="spread">
                  <b>{x.name}</b>
                  <small>
                    {x.target || 3} ×{" "}
                    {x.reps ||
                      (x.name === "Plank" ? "30 sec" : "reps as planned")}
                  </small>
                </div>
              ))}
              {(!preview.items.length || preview.blocked) && (
                <p>
                  Review your limits and available equipment before training.
                </p>
              )}
            </section>
            {limited ? (
              <small>
                Health adjustments take priority. Auto Trainer keeps approved
                movements and limits unchanged.
              </small>
            ) : (
              <>
                {preview.custom && (
                  <small>
                    Your custom exercises and explicit set targets stay in
                    place.
                  </small>
                )}
                <small>
                  {status.tired
                    ? "Your check-in suggests a lighter session. Rest if needed. "
                    : ""}
                  Start with technique, then build from logged sets. Every
                  fourth week is lighter. The trainer never raises your weight
                  automatically.
                </small>
              </>
            )}
            <small>
              One saved gym workout with logged sets counts per day. Training
              days follow your current weekly split. Rest whenever you need it.
            </small>
          </>
        )}
        {editing ? (
          <>
            <Button
              className="primary"
              icon={Target}
              disabled={!p.days.length}
              onClick={save}
            >
              {saved ? "Restart from today" : "Start training goal"}
            </Button>
            {saved && (
              <small>
                Restarting replaces the target period. Your workout history
                stays intact.
              </small>
            )}
          </>
        ) : (
          <>
            <Button className="primary" onClick={() => setEditing(true)}>
              Set a new goal
            </Button>
            <button
              className="link"
              onClick={() => {
                if (
                  confirm(
                    "Stop Auto Trainer? Your split and saved workouts will stay.",
                  )
                ) {
                  change((d) => {
                    delete d.trainerGoal;
                  }, "Auto Trainer stopped");
                  dismiss();
                }
              }}
            >
              Stop Auto Trainer
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}

export function CheerSettings() {
  const { user } = useApp();
  const [state, setState] = useState("loading");
  const [record, setRecord] = useState(null);
  const [time, setTime] = useState("08:00");
  const [msg, setMsg] = useState("");
  const zone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || "Australia/Sydney";
  const api = window.npDailyPush;
  async function load() {
    setState("loading");
    try {
      const saved = await api.get();
      setRecord(saved);
      if (saved) setTime(saved.reminder_time.slice(0, 5));
      setMsg("");
      setState("ready");
    } catch {
      setMsg("Couldn’t load daily cheers. Check your connection.");
      setState("error");
    }
  }
  useEffect(() => {
    if (user && !window.NP_NATIVE) load();
  }, []);
  async function update(enabled) {
    setState("saving");
    try {
      const result = await api.save({ enabled, time, zone, userId: user.id });
      setRecord(result);
      setMsg(enabled ? "Daily cheers scheduled." : "Daily cheers paused.");
    } catch (e) {
      setMsg(e.message);
    } finally {
      setState("ready");
    }
  }
  const busy = state !== "ready";
  return (
    <section className="cheer-preview">
      <h3>
        <BellRing /> Daily cheers
      </h3>
      <p>{dailyMessage(localDay())}</p>
      {user && !window.NP_NATIVE ? (
        <>
          <small>
            {record?.enabled
              ? "On · " +
                record.reminder_time.slice(0, 5) +
                " · " +
                record.timezone
              : "Off"}{" "}
            · One encouraging message a day. No health details appear on the
            lock screen.
          </small>
          <Field
            type="time"
            label={"Cheer time · " + zone}
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
          <small>
            Enables reminders on this device. Cheers go to all devices
            registered to your account. On iPhone, open NutriPrep from your Home
            Screen first.
          </small>
          {state === "error" ? (
            <Button onClick={load}>Retry cheers</Button>
          ) : (
            <>
              <Button
                className="primary"
                onClick={() => update(true)}
                disabled={!time || busy}
              >
                {state === "saving"
                  ? "Saving…"
                  : record?.enabled
                    ? "Update daily cheers"
                    : "Enable daily cheers"}
              </Button>
              {record?.enabled && (
                <Button disabled={busy} onClick={() => update(false)}>
                  Pause daily cheers
                </Button>
              )}
            </>
          )}
          <Message>{msg}</Message>
        </>
      ) : (
        <small>
          {window.NP_NATIVE
            ? "Use the installed web app for push notifications."
            : "Sign in to choose a time and turn on daily push notifications."}
        </small>
      )}
    </section>
  );
}
