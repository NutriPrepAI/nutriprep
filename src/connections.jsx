import { useEffect, useRef, useState } from "react";
import {
  Upload,
  HeartPulse,
  Activity,
  ChevronRight,
  Check,
} from "lucide-react";
import { Button, useApp, Message, Field } from "./ui";
import { reviewActivities, saveActivities } from "./activityImports";
import { invoke } from "./cloud";
import { startStrava, readStrava } from "./strava";

function Review({ data, reset }) {
  const { s, change, dismiss, user } = useApp();
  const dates = [
    ...data.devices.flatMap((d) => d.days.map(([day]) => day)),
    ...data.workouts.map((w) => w.localDate),
  ].sort();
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
  const options = { from, to, device, replace, includeWorkouts };
  const proposed = reviewActivities(s, data, options);
  const { steps, workouts, duplicates, skippedSteps } = proposed;
  function save() {
    change(
      (d) => saveActivities(d, reviewActivities(d, data, options)),
      "Activities imported",
    );
    dismiss();
  }
  return (
    <div className="stack connections">
      <h3>Review {data.provider} import</h3>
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
          {steps.length} {steps.length === 1 ? "day" : "days"} of steps ·{" "}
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
              The full selected range will be imported. The list shows up to{" "}
              {shown} entries per category.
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
  const { user, exit, modal, status } = useApp();
  const [data, setData] = useState(null),
    [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const worker = useRef(null);
  const controller = useRef();
  useEffect(() => {
    if (modal.callback) {
      controller.current = new AbortController();
      setBusy("Reading Strava activities…");
      readStrava(user, modal.callback, invoke, controller.current.signal)
        .then((items) =>
          setData({ devices: [], workouts: items, provider: "Strava" }),
        )
        .catch((e) => setError(e.message))
        .finally(() => setBusy(""));
    }
    return () => {
      worker.current?.terminate();
      controller.current?.abort();
    };
  }, []);
  function stop() {
    worker.current?.terminate();
    controller.current?.abort();
    setBusy("");
  }
  function apple(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setError("");
    setBusy("Reading Apple Health…");
    try {
      const task = (worker.current = new Worker("./dist/appleWorker.js", {
        type: "module",
      }));
      task.onmessage = ({ data }) => {
        if (data.progress != null)
          return setBusy("Reading Apple Health · " + data.progress + "%");
        stop();
        if (data.error) return setError(data.error);
        setData({ ...data.result, provider: "Apple Health" });
      };
      task.onerror = () => {
        stop();
        setError(
          "Couldn’t read the export. Try export.xml in a current browser.",
        );
      };
      task.postMessage(file);
    } catch {
      stop();
      setError("File import is unavailable in this browser.");
    }
  }
  async function connect() {
    setError("");
    setBusy("Connecting to Strava…");
    controller.current = new AbortController();
    try {
      await startStrava(user, invoke, controller.current.signal);
    } catch (e) {
      setError(e.message);
      setBusy("");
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
          setError("");
          setData(null);
        }}
      />
    );
  return (
    <div className="stack connections">
      <div className="adapt-summary">
        <h3>
          <HeartPulse />
          Apple Health
        </h3>
        <p>
          Import your steps and workouts. On iPhone, open Health, tap your
          profile picture, then Export All Health Data. Save the ZIP to Files.
        </p>
        <label className="file btn primary">
          <Upload />
          Choose Apple Health export
          <input
            aria-label="Apple Health export"
            type="file"
            accept=".zip,.xml"
            onChange={apple}
          />
        </label>
        <small>
          ZIP or XML · Read on this device. The original file stays private.
          Repeat the import to update.
        </small>
      </div>
      <div className="adapt-summary strava-panel">
        <h3>
          <Activity />
          Strava
        </h3>
        <p>
          Import up to 200 recent activities from the past 90 days. Approve read
          access for each sync. Private activities and routes are excluded.
        </p>
        {user ? (
          <Button
            className="strava-connect"
            disabled={status !== "saved"}
            onClick={connect}
          >
            Connect with Strava <ChevronRight />
          </Button>
        ) : (
          <Button onClick={exit}>Sign in to connect Strava</Button>
        )}
        {user && status !== "saved" && (
          <small>Save your latest changes before connecting.</small>
        )}
      </div>
      <Message>{error}</Message>
      <small>
        Review before importing. New workouts appear in Workout → History.
        Workouts starting within a minute of an existing session are skipped.
      </small>
    </div>
  );
}
