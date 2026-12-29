import { useState } from "react";
import { Check, ChevronRight, HeartPulse, ShieldCheck } from "lucide-react";
import { gentleGuide } from "./gentle";
import { gentlePoster } from "./gentlePoster";
import { useApp, Button, Modal, Tabs } from "./ui";
import { days, weekday, plan, active, trainingFocus } from "./model";
import {
  conditions,
  regions,
  review,
  limits,
  preferences,
  labels,
  canonical,
  withYogaDay,
} from "./adaptations";

export function AdjustButton({ day }) {
  const { s, open } = useApp();
  const profile = preferences(s);
  return (
    <button className="adjust-link" onClick={() => open({ id: "adapt", day })}>
      <HeartPulse />
      <span className="grow">
        <b>Injuries &amp; health</b>
        <small>
          {profile.enabled
            ? profile.needsReview
              ? "Individual guidance needed"
              : "Workout adjustments on"
            : "Tailor exercises to your needs"}
        </small>
      </span>
      <ChevronRight className="arrow" />
    </button>
  );
}

function Choices({ title, options, values, onChange }) {
  return (
    <fieldset className="adapt-options">
      <legend>{title}</legend>
      <div>
        {options.map((name) => {
          const checked = values.includes(name);
          return (
            <button
              type="button"
              key={name}
              aria-pressed={checked}
              onClick={() =>
                onChange(
                  checked
                    ? values.filter((x) => x !== name)
                    : [...values, name],
                )
              }
            >
              {checked && <Check />}
              {name}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function RoutineChoice({ p, day, onChange }) {
  if (p.bodyweightOff)
    return (
      <small>
        To include seated options and chair yoga, select Bodyweight in Change
        Plan.
      </small>
    );
  if (!p.canChooseYoga) return p.chairYoga ? <b>Chair yoga</b> : null;
  return (
    <div className="routine-choice">
      <small>Routine for {days[day]} · Repeats weekly</small>
      <Tabs
        items={["Tailored", "Chair yoga"]}
        value={p.chairYoga ? "Chair yoga" : "Tailored"}
        onChange={(v) => onChange(v === "Chair yoga")}
      />
    </div>
  );
}

export function GuidedInfo({ x }) {
  const guide = gentleGuide(x);
  return (
    <details className="guided-info">
      <summary>
        <span>
          <img src={gentlePoster(guide)} alt="" />
          <span className="grow">
            <b>{x.name}</b>
            <small>{x.reps} · View steps</small>
          </span>
          <ChevronRight />
        </span>
      </summary>
      <p>{guide.why}</p>
      <ol className="exercise-steps">
        {guide.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </details>
  );
}

export function Adjustments() {
  const { s, change, date, modal, go, user } = useApp();
  const prefs = s.trainingPrefs || {};
  const inherited = labels(s.settings.conditions);
  const [selected, setSelected] = useState(() =>
    labels([...inherited, ...labels(prefs.conditions)]),
  );
  const [avoid, setAvoid] = useState(() => labels(prefs.limits));
  const [notes, setNotes] = useState(prefs.notes || "");
  const [stage, setStage] = useState(0);
  const known = [
    ...Object.keys(regions),
    ...Object.keys(conditions),
    ...review,
  ];
  const additional = labels([
    ...inherited,
    ...labels(prefs.conditions),
  ]).filter((v) => !known.includes(v));
  const [routine, setRoutine] = useState(prefs);
  const removedFromGoals = inherited.filter((v) => !selected.includes(v));
  const retainedGoals = inherited.filter((v) => selected.includes(v));
  const rawGoals = Array.isArray(s.settings.conditions)
    ? s.settings.conditions
    : s.settings.conditions
      ? [s.settings.conditions]
      : [];
  const updatedGoals = rawGoals.filter((v) =>
    retainedGoals.includes(canonical(v)),
  );
  const config = {
    ...routine,
    conditions: selected.filter((v) => !retainedGoals.includes(v)),
    limits: avoid,
    notes,
    tailor: true,
  };
  const draft = {
    ...s,
    settings: {
      ...s.settings,
      ...(removedFromGoals.length ? { conditions: updatedGoals } : {}),
    },
    trainingPrefs: config,
  };
  const profile = preferences(draft);
  const current = modal.day ?? weekday(date);
  const [day, setDay] = useState(() =>
    Array.from({ length: 7 }, (_, i) => (current + i) % 7).find((n) =>
      s.studioTraining.days.includes(n),
    ),
  );
  const preview = day == null ? null : plan(draft, day);
  const tailoring = profile.enabled;
  function save() {
    change(
      (d) => {
        if (removedFromGoals.length)
          d.settings.conditions = updatedGoals;
        d.trainingPrefs = { ...config, tailor: tailoring };
        if (!tailoring) delete d.trainingPrefs.yogaDays;
        if (
          removedFromGoals.length ||
          labels(prefs.conditions).join() !== config.conditions.join() ||
          labels(prefs.limits).join() !== avoid.join() ||
          prefs.notes !== notes
        )
          d.trainingPrefs.cleared = false;
      },
      tailoring ? "Workout preferences saved" : "Original routine restored",
    );
    go("Workout", "My Plan", day);
  }
  return (
    <Modal title="Injuries & health">
      <div className="adjust-form stack">
        {!stage ? (
          <>
            <p>
              Choose all that apply. Tap again to unselect an option. For a new
              injury or unstable condition,
              select an option under “Needs individual guidance”.
            </p>
            <Choices
              title="Injuries & pain"
              options={Object.keys(regions)}
              values={selected}
              onChange={setSelected}
            />
            <Choices
              title="Health conditions"
              options={Object.keys(conditions)}
              values={selected}
              onChange={setSelected}
            />
            <Choices
              title="Movement limits"
              options={Object.keys(limits)}
              values={avoid}
              onChange={setAvoid}
            />
            <Choices
              title="Needs individual guidance"
              options={[...review, ...additional]}
              values={selected}
              onChange={setSelected}
            />
            {(!!inherited.length || s.settings.healthnotes?.trim()) && (
              <small>
                Included from My Goals ·{" "}
                {[
                  ...inherited,
                  ...(s.settings.healthnotes?.trim()
                    ? ["Health restrictions"]
                    : []),
                ].join(", ")}
                . Tap a selected condition to remove it. Saving updates My Goals
                too. Written health restrictions can still be edited in My Goals.
              </small>
            )}
            {prefs.notes && (
              <label>
                Existing training restrictions
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
            )}
            <small>
              Only try light exercise if you have clearance. This tool cannot
              assess pain or diagnose an injury.
            </small>
            <small>
              {user
                ? "Saved with your profile."
                : "Sample selections stay in this browser."}{" "}
              These selections are not sent to Gemini.
            </small>
            <div className="review-footer">
              <Button
                className="primary full"
                onClick={(e) => {
                  e.currentTarget.closest("dialog").scrollTop = 0;
                  setStage(1);
                }}
              >
                Review workout <ChevronRight />
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="adapt-summary" aria-live="polite">
              <h3>
                <ShieldCheck />{" "}
                {profile.needsReview
                  ? "Individual guidance needed"
                  : preview?.blocked
                    ? "No matching exercises"
                    : tailoring
                      ? "Your adjusted workout"
                      : "Original routine"}
              </h3>
              {preview && !profile.needsReview && (
                <select
                  aria-label="Review training day"
                  value={day}
                  onChange={(e) => setDay(Number(e.target.value))}
                >
                  {s.studioTraining.days.map((d) => (
                    <option key={d} value={d}>
                      {days[d]} · {trainingFocus(s.studioTraining, d)}
                    </option>
                  ))}
                </select>
              )}
              {preview?.adjusted && (
                <RoutineChoice
                  p={preview}
                  day={day}
                  onChange={(yoga) =>
                    setRoutine(withYogaDay(routine, day, yoga))
                  }
                />
              )}
              {preview?.items.map((x) =>
                gentleGuide(x) ? (
                  <GuidedInfo key={x.name} x={x} />
                ) : (
                  <div className="spread" key={x.name}>
                    <b>{x.name}</b>
                    <small>{x.light ? x.reps : x.equipment}</small>
                  </div>
                ),
              )}
              {preview?.reason && <p>{preview.reason}</p>}
              {!preview && (
                <p>
                  Select training days in Change Plan to see your exercises.
                </p>
              )}
            </div>
            {!!preview?.omitted?.length && (
              <small>
                Paused for this session · {preview.omitted.join(", ")}
              </small>
            )}
            {profile.notes && (
              <p>
                Written restrictions need a clinician’s review. Your notes have
                not been interpreted as exercise instructions.
              </p>
            )}
            {!!profile.guidance.length && !profile.needsReview && (
              <ul className="adapt-tips">
                {profile.guidance.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
            {active(s) && (
              <p>
                You can end your session now using Finish workout and save any
                logged sets. Then return here to update your restrictions.
              </p>
            )}
            <small>
              {tailoring
                ? "Your limits apply to all training days. Chair yoga is saved by weekday. Your original routine stays saved."
                : "Your existing training schedule and exercises will be used."}
            </small>
            <Button className="primary" onClick={save} disabled={!!active(s)}>
              {tailoring ? "Save preferences" : "Use original routine"}
            </Button>
            <Button
              onClick={(e) => {
                e.currentTarget.closest("dialog").scrollTop = 0;
                setStage(0);
              }}
            >
              Edit selections
            </Button>
          </>
        )}
      </div>
    </Modal>
  );
}

export function PlanGuidance({ p, day }) {
  const { s, change } = useApp();
  if (!p.adjusted) return null;
  return (
    <div className="plan-guidance">
      <h3>
        <HeartPulse />
        {p.blocked ? "Review needed" : "Adjusted for you"}
      </h3>
      {day != null && !active(s) && (
        <RoutineChoice
          p={p}
          day={day}
          onChange={(yoga) =>
            change((d) => {
              d.trainingPrefs = withYogaDay(d.trainingPrefs, day, yoga);
            }, days[day] + " routine updated")
          }
        />
      )}
      <p>{p.reason}</p>
      {!p.blocked && (
        <details>
          <summary>Why these exercises?</summary>
          <ul className="adapt-tips">
            {p.guidance.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          {!!p.omitted.length && (
            <small>Left out · {p.omitted.join(", ")}</small>
          )}
        </details>
      )}
    </div>
  );
}
