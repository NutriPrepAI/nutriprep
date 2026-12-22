import { useEffect, useMemo, useRef, useState } from "react";
import {
  Upload,
  HeartPulse,
  Activity,
  ArrowUpRight,
  ChevronRight,
  Check,
} from "lucide-react";
import { Button, useApp, Message, Field } from "./ui";
import { reviewActivities, saveActivities } from "./activityImports";
import { invoke } from "./cloud";
import { startStrava, readStrava } from "./strava";

function StravaLogin({ compact = false }) {
  return (
    <a
      href="https://www.strava.com/login"
      target="_blank"
      rel="noopener noreferrer"
      className={compact ? "strava-entry" : "btn strava-connect"}
      aria-label="Log in to Strava"
    >
      {compact && <Activity />}
      <span>Log in to Strava{compact && <small>Opens strava.com</small>}</span>
      <ArrowUpRight aria-hidden="true" />
    </a>
  );
}
export function StravaShortcut() {
  const { user, open, status } = useApp();
  function show() {
    open({
      id: "connections",
      stravaFirst: true,
      autoConnect: !!user && status === "saved",
    });
  }
  return (
    <div className="strava-shortcut">
      {user ? (
        <button
          className="strava-entry"
          aria-label="Connect with Strava"
          onClick={show}
        >
          <Activity />
          <span>
            Connect with Strava<small>Review recent workouts</small>
          </span>
          <ChevronRight />
        </button>
      ) : (
        <>
          <StravaLogin compact />
          <button
            className="link"
            aria-label="Strava import options"
            onClick={show}
          >
            Import <ChevronRight />
          </button>
        </>
      )}
    </div>
  );
}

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
  const strava = data.provider === "Strava";
  const [selection, setSelection] = useState(
    () =>
      new Set(
        strava && !data.stravaFile
          ? data.workouts.map((w) => w.externalId)
          : [],
      ),
  );
  const selected = (w) => !strava || selection.has(w.externalId);
  function select(items, checked) {
    setSelection((prev) => {
      const next = new Set(prev);
      for (const { externalId } of items) {
        if (checked) next.add(externalId);
        else next.delete(externalId);
      }
      return next;
    });
  }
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
  const count = workouts.filter(selected).length;
  function save() {
    change((d) => {
      const confirmed = reviewActivities(d, data, options);
      confirmed.workouts = confirmed.workouts.filter(selected);
      saveActivities(d, confirmed);
    }, "Activities imported");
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
      {data.stravaFile && (
        <small>
          Exports can include private activities. Choose the workouts you want
          to keep. Dates use this device’s time zone.
        </small>
      )}
      {!!data.skippedRows && (
        <small>
          {data.skippedRows} invalid {data.skippedRows === 1 ? "row" : "rows"}{" "}
          skipped.
        </small>
      )}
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
      {!strava && !!data.workouts.length && (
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
          {strava ? count + " of " : ""}
          {workouts.length} {workouts.length === 1 ? "workout" : "workouts"}
          {strava ? " selected" : ""}
        </b>
        {strava && !!workouts.length && (
          <label className="check">
            <input
              type="checkbox"
              checked={count === workouts.length}
              onChange={(e) => select(workouts, e.target.checked)}
            />
            Select all in date range
          </label>
        )}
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
          {workouts.slice(0, shown).map((w, i) =>
            strava ? (
              <label className="spread import-activity" key={w.externalId}>
                <input
                  type="checkbox"
                  aria-label={
                    w.day + " " + w.localDate + " " + w.minutes + " min"
                  }
                  checked={selected(w)}
                  onChange={(e) => select([w], e.target.checked)}
                />
                <span className="grow">
                  <b>{w.day}</b>
                  <small>{w.localDate}</small>
                </span>
                <span>
                  <b>{w.minutes} min</b>
                  {w.distanceKm > 0 && <small>{w.distanceKm} km</small>}
                </span>
              </label>
            ) : (
              <div className="spread" key={i}>
                <span>
                  {w.localDate} · {w.day}
                </span>
                <b>{w.minutes} min</b>
              </div>
            ),
          )}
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
        disabled={!valid || (!steps.length && !count)}
        onClick={save}
      >
        Import selected
      </Button>
      <Button onClick={reset}>Cancel import</Button>
    </div>
  );
}

function StravaSetup() {
  const project = new URL(window.NP_CONFIG.url).hostname.split(".")[0];
  return (
    <div role="status" className="strava-setup">
      <b>Strava setup required</b>
      <p>
        The app owner needs to finish connecting NutriPrep to Strava. You can
        still import a ZIP or CSV below.
      </p>
      <details>
        <summary>App owner setup</summary>
        <ol>
          <li>
            Register NutriPrep in{" "}
            <a
              href="https://www.strava.com/settings/api"
              target="_blank"
              rel="noreferrer"
            >
              Strava API settings
            </a>
            . Use this authorization callback domain
            <code>{location.hostname}</code>
          </li>
          <li>
            In{" "}
            <a
              href={
                "https://supabase.com/dashboard/project/" +
                project +
                "/functions/secrets"
              }
              target="_blank"
              rel="noreferrer"
            >
              Supabase Edge Function Secrets
            </a>
            , save the Client ID and Client Secret under these names
            <code>STRAVA_CLIENT_ID</code>
            <code>STRAVA_CLIENT_SECRET</code>
          </li>
          <li>Return here and select Retry connection.</li>
        </ol>
      </details>
    </div>
  );
}

export function Connections() {
  const { user, exit, modal, status } = useApp();
  const [data, setData] = useState(null),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(null);
  const worker = useRef(null);
  const controller = useRef();
  useEffect(() => {
    if (modal.callback || (modal.autoConnect && user)) connect(modal.callback);
    const onReturn = (event) => {
      if (event.persisted && controller.current) stop();
    };
    window.addEventListener("pageshow", onReturn);
    return () => {
      window.removeEventListener("pageshow", onReturn);
      worker.current?.terminate();
      controller.current?.abort();
    };
  }, []);
  function stop() {
    worker.current?.terminate();
    controller.current?.abort();
    setBusy("");
  }
  function upload(e, provider) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setError(null);
    setBusy("Reading " + provider + "…");
    try {
      const task = (worker.current = new Worker("./dist/importWorker.js", {
        type: "module",
      }));
      task.onmessage = ({ data }) => {
        if (data.progress != null)
          return setBusy("Reading " + provider + " · " + data.progress + "%");
        stop();
        if (data.error) return setError({ provider, message: data.error });
        setData({
          ...data.result,
          provider,
          stravaFile: provider === "Strava",
        });
      };
      task.onerror = () => {
        stop();
        setError({
          provider,
          message:
            "Couldn’t read the export. Check your connection and try again.",
        });
      };
      task.postMessage({ file, provider });
    } catch {
      stop();
      setError({
        provider,
        message: "File import is unavailable in this browser.",
      });
    }
  }
  async function connect(callback) {
    setError(null);
    setBusy(callback ? "Reading Strava activities…" : "Connecting to Strava…");
    const { signal } = (controller.current = new AbortController());
    try {
      if (!callback) return await startStrava(user, invoke, signal);
      const workouts = await readStrava(user, callback, invoke, signal);
      if (!signal.aborted) {
        setData({ devices: [], workouts, provider: "Strava" });
        setBusy("");
      }
    } catch (e) {
      if (signal.aborted) return;
      setError({
        provider: "Strava",
        code: e.code,
        message:
          e instanceof TypeError
            ? "Couldn’t reach the Strava connection service. Check your internet connection and try again."
            : e.message,
      });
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
          setError(null);
          setData(null);
        }}
      />
    );
  const apple = (
    <div className="adapt-summary">
      <h3>
        <HeartPulse /> Apple Health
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
          onChange={(e) => upload(e, "Apple Health")}
        />
      </label>
      {error?.provider === "Apple Health" && <Message>{error.message}</Message>}
      <small>ZIP or XML · Your file stays on this device.</small>
    </div>
  );
  const needsSetup = error?.code === "STRAVA_SETUP_REQUIRED";
  const strava = (
    <div className="adapt-summary strava-panel">
      <h3>
        <Activity /> Strava
      </h3>
      {(!user || needsSetup) && (
        <>
          <StravaLogin />
          <small>
            Opens Strava in a new tab. Logging in alone won’t share your
            activities.
          </small>
        </>
      )}
      {needsSetup ? (
        <StravaSetup />
      ) : (
        <p>
          {user
            ? "Approve read-only access on Strava, then choose workouts from the last 90 days."
            : "To import recent workouts, sign in to NutriPrep and approve access on Strava."}
        </p>
      )}
      <Button
        className={user && !needsSetup ? "strava-connect" : ""}
        disabled={status !== "saved"}
        onClick={() => (user ? connect() : exit("strava"))}
      >
        {needsSetup
          ? "Retry connection"
          : user
            ? "Connect with Strava"
            : "Sign in to NutriPrep"}{" "}
        <ChevronRight />
      </Button>
      {status !== "saved" && (
        <small>Save your latest changes before connecting.</small>
      )}
      {error?.provider === "Strava" && !needsSetup && (
        <Message>{error.message}</Message>
      )}
      <div className="file-alternative">Or use a file</div>
      <label className="file btn">
        <Upload />
        Import Strava export
        <input
          aria-label="Strava export"
          type="file"
          accept=".zip,.csv"
          onChange={(e) => upload(e, "Strava")}
        />
      </label>
      <small>ZIP or activities.csv · Your file stays on this device.</small>
      <details className="export-help">
        <summary>How do I get my Strava file?</summary>
        <p>
          In Strava on the web, open Settings → My Account. Under Download or
          Delete Your Account, choose Get Started and request your archive. Use
          the download link in Strava’s email. You can select the ZIP here.
        </p>
      </details>
    </div>
  );
  const stravaFirst = error ? error.provider === "Strava" : modal.stravaFirst;
  return (
    <div className="stack connections">
      {stravaFirst ? strava : apple}
      {!modal.stravaFirst && (stravaFirst ? apple : strava)}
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
