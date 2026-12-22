import { useState } from "react";
import { Check, ChevronRight, HeartPulse, ShieldCheck } from "lucide-react";
import { useApp, Button, Modal } from "./ui";
import { days, weekday, plan, active } from "./model";
import {
  conditions,
  regions,
  review,
  limits,
  preferences,
  labels,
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

function Choices({ title, options, values, onChange, locked = [] }) {
  return (
    <fieldset className="adapt-options">
      <legend>{title}</legend>
      <div>
        {options.map((name) => {
          const checked = values.includes(name) || locked.includes(name);
          return (
            <button
              type="button"
              key={name}
              aria-pressed={checked}
              disabled={locked.includes(name)}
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

export function Adjustments() {
  const { s, change, date, modal, go, user } = useApp();
  const prefs = s.trainingPrefs || {};
  const inherited = labels(s.settings.conditions);
  const [selected, setSelected] = useState(() => labels(prefs.conditions));
  const [avoid, setAvoid] = useState(() => labels(prefs.limits));
  const [notes, setNotes] = useState(prefs.notes || "");
  const [stage, setStage] = useState(0);
  const known = [
    ...Object.keys(regions),
    ...Object.keys(conditions),
    ...review,
  ];
  const additional = selected.filter((v) => !known.includes(v));
  const config = {
    ...prefs,
    conditions: selected,
    limits: avoid,
    notes,
    tailor: true,
  };
  const draft = { ...s, trainingPrefs: config };
  const profile = preferences(draft);
  const current = modal.day ?? weekday(date);
  const day = Array.from({ length: 7 }, (_, i) => (current + i) % 7).find((n) =>
    s.studioTraining.days.includes(n),
  );
  const preview = day == null ? null : plan(draft, day);
  const tailoring = profile.enabled;
  function save() {
    change(
      (d) => {
        d.trainingPrefs = { ...config, tailor: tailoring };
        if (
          labels(prefs.conditions).join() !== selected.join() ||
          labels(prefs.limits).join() !== avoid.join() ||
          prefs.notes !== notes
        )
          d.trainingPrefs.cleared = false;
      },
      tailoring ? "Workout preferences saved" : "Original routine restored",
    );
    go("Workout");
  }
  return (
    <Modal title="Injuries & health">
      <div className="adjust-form stack">
        {!stage ? (
          <>
            <p>
              Choose all that apply. For a new injury or unstable condition,
              select an option under “Needs individual guidance”.
            </p>
            <Choices
              title="Injuries & pain"
              options={Object.keys(regions)}
              values={selected}
              onChange={setSelected}
              locked={inherited}
            />
            <Choices
              title="Health conditions"
              options={Object.keys(conditions)}
              values={selected}
              onChange={setSelected}
              locked={inherited}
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
              locked={inherited}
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
                . Update these in My Goals.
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
              {preview && (
                <small>
                  {day !== current && "Next workout · "}
                  {days[day]} · {preview.focus}
                </small>
              )}
              {preview?.items.map((x) => (
                <div className="spread" key={x.name}>
                  <b>{x.name}</b>
                  <small>{x.light ? x.reps : x.equipment}</small>
                </div>
              ))}
              {preview?.reason && <p>{preview.reason}</p>}
              {!preview && (
                <p>
                  Select training days in Change Plan to see your exercises.
                </p>
              )}
            </div>
            {!!preview?.omitted?.length && (
              <small>
                Left out of this session · {preview.omitted.join(", ")}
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
                ? "Your original plan stays saved. Changes apply to each scheduled day."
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

export function PlanGuidance({ p }) {
  if (!p.adjusted) return null;
  return (
    <div className="plan-guidance">
      <h3>
        <HeartPulse />
        {p.blocked ? "Review needed" : "Adjusted for you"}
      </h3>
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
