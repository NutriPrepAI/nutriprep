import { useEffect, useMemo, useRef, useState } from "react";
import { Upload, HeartPulse, Check } from "lucide-react";
import { Button, useApp, Message, Field } from "./ui";
import { reviewActivities, saveActivities } from "./activityImports";
function Review({ data, reset }) {
  const { s, change, dismiss, user } = useApp();
  const dates = useMemo(
    () =>
      [
        ...data.devices.flatMap((d) => d.days.map(([day]) => day)),
        ...data.workouts.map((w) => w.localDate),
      ].sort(),
    [data],
  );
  const [device, setDevice] = useState(
    data.devices.length === 1 ? data.devices[0].name : "",
  );
  const [replace, setReplace] = useState(false);
  const [includeWorkouts, setIncludeWorkouts] = useState(
    !!data.workouts.length,
  );
  const [from, setFrom] = useState(dates[0]),
    [to, setTo] = useState(dates.at(-1));
  const [shown, setShown] = useState(50);
  const valid =
    from && to && from <= to && from >= dates[0] && to <= dates.at(-1);
  const options = useMemo(
    () => ({ from, to, device, replace, includeWorkouts }),
    [from, to, device, replace, includeWorkouts],
  );
  const { steps, workouts, duplicates, skippedSteps } = useMemo(
    () => reviewActivities(s, data, options),
    [s, data, options],
  );
  function save() {
    change((d) => {
      const confirmed = reviewActivities(d, data, options);
      saveActivities(d, confirmed);
    }, "Activities imported");
    dismiss();
  }
  return (
    <div className="stack connections">
      <h3>Review Apple Health import</h3>
      <p>
        {user
          ? "Only the summaries you confirm will be saved to your NutriPrep account."
          : "These summaries will stay in the sample profile on this browser."}
      </p>
      <div className="pair">
        <Field
          label="From"
          type="date"
          value={from}
          min={dates[0]}
          max={dates.at(-1)}
          onChange={(e) => setFrom(e.target.value)}
        />
        <Field
          label="To"
          type="date"
          value={to}
          min={dates[0]}
          max={dates.at(-1)}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>
      {!valid && <Message>Choose a valid date range.</Message>}
      {!!data.devices.length && (
        <>
          <label>
            Step source
            <select
              value={device}
              onChange={(e) => {
                setDevice(e.target.value);
                setReplace(false);
              }}
            >
              <option value="">Skip steps</option>
              {data.devices.map((d) => (
                <option value={d.name} key={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <small>
            Choose one source to avoid adding phone and watch steps together.
            Totals may differ from Apple Health’s combined count.
          </small>
          {device && (
            <label className="check">
              <input
                type="checkbox"
                checked={replace}
                onChange={(e) => setReplace(e.target.checked)}
              />
              Replace existing step totals on matching dates
            </label>
          )}
        </>
      )}
      {!!data.workouts.length && (
        <label className="check">
          <input
            type="checkbox"
            checked={includeWorkouts}
            onChange={(e) => setIncludeWorkouts(e.target.checked)}
          />
          Include workouts
        </label>
      )}
      <div className="adapt-summary">
        <b>
          {!!data.devices.length && (
            <>
              {steps.length} {steps.length === 1 ? "day" : "days"} of steps
              ·{" "}
            </>
          )}
          {workouts.length} {workouts.length === 1 ? "workout" : "workouts"}
        </b>
        {!!skippedSteps && (
          <small>
            {skippedSteps} existing step{" "}
            {skippedSteps === 1 ? "total" : "totals"} kept
          </small>
        )}
        {!!duplicates && (
          <small>
            {duplicates} matching {duplicates === 1 ? "workout" : "workouts"}{" "}
            skipped
          </small>
        )}
        {steps.length + workouts.length === 0 && (
          <small>No new entries in this selection.</small>
        )}
        <div className="import-list">
          {steps
            .slice(-shown)
            .reverse()
            .map(([day, v]) => (
              <div key={day} className="spread">
                <span>{day}</span>
                <b>{v.steps.toLocaleString()} steps</b>
              </div>
            ))}
          {workouts.slice(0, shown).map((w, i) => (
            <div className="spread" key={i}>
              <span>
                {w.localDate} · {w.day}
              </span>
              <b>{w.minutes} min</b>
            </div>
          ))}
        </div>
        {(workouts.length > shown || steps.length > shown) && (
          <>
            <small>
              Showing up to {shown} entries per category. Selections include
              entries beyond this list.
            </small>
            <button className="link" onClick={() => setShown((v) => v + 100)}>
              Show more
            </button>
          </>
        )}
      </div>
      <Button
        icon={Check}
        className="primary"
        disabled={!valid || (!steps.length && !workouts.length)}
        onClick={save}
      >
        Import selected
      </Button>
      <Button onClick={reset}>Cancel import</Button>
    </div>
  );
}

export function Connections() {
  const { user } = useApp();
  const [data, setData] = useState(null),
    [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const worker = useRef(null);
  useEffect(() => () => worker.current?.terminate(), []);
  function stop() {
    worker.current?.terminate();
    setBusy("");
  }
  function upload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setError(null);
    setBusy("Reading Apple Health" + "…");
    try {
      const task = (worker.current = new Worker("./dist/importWorker.js", {
        type: "module",
      }));
      task.onmessage = ({ data }) => {
        if (data.progress != null)
          return setBusy("Reading Apple Health" + " · " + data.progress + "%");
        stop();
        if (data.error) return setError(data.error);
        setData(data.result);
      };
      task.onerror = () => {
        stop();
        setError(
          "Couldn’t read the export. Try the original ZIP or export.xml.",
        );
      };
      task.postMessage(file);
    } catch {
      stop();
      setError("File import is unavailable in this browser.");
    }
  }
  if (busy)
    return (
      <div className="stack">
        <p role="status">{busy}</p>
        <Button onClick={stop}>Cancel</Button>
      </div>
    );
  if (data)
    return (
      <Review
        data={data}
        reset={() => {
          setError(null);
          setData(null);
        }}
      />
    );
  const apple = (
    <div className="adapt-summary">
      <h3>
        <HeartPulse /> Import from iPhone
      </h3>
      <p>
        Import steps and workouts. In Health on iPhone, tap your profile
        picture, then Export All Health Data. Save the ZIP to Files.
      </p>
      <label className="file btn primary">
        <Upload />
        Choose Apple Health export
        <input
          aria-label="Apple Health export"
          type="file"
          accept=".zip,.xml"
          onChange={upload}
        />
      </label>
      <Message>{error}</Message>
      <small>ZIP or XML · Your file stays on this device.</small>
    </div>
  );
  return (
    <div className="stack connections">
      {apple}
      <small>
        {user
          ? "Review before importing."
          : "Sample imports stay in this browser. Sign in first to save to your account."}{" "}
        Find saved workouts in Workout → History. Sessions starting within one
        minute of an existing workout are skipped.
      </small>
    </div>
  );
}
