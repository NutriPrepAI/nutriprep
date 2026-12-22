import { GpsAccess } from "./gps";
import { useEffect, useRef, useState } from "react";
import {
  Footprints,
  Navigation,
  Pause,
  Play,
  Check,
  Timer,
  Flag,
  ChevronRight,
} from "lucide-react";
import { localDay, number, formatDay } from "./model";
import { useApp, Modal, Button, Field, Message, Tabs } from "./ui";
import {
  pedometer,
  walkingDistance,
  dailySteps,
  walkPace,
  clock,
  saveWalk,
} from "./walk";

function totals(w) {
  const { date, localDate, steps, metres, seconds, outdoor } = w;
  return { date, localDate, steps, metres, seconds, outdoor };
}

function restore(key) {
  try {
    const w = JSON.parse(sessionStorage.getItem(key));
    if (
      w &&
      w.localDate === localDay(new Date(w.date)) &&
      [w.seconds, w.metres, w.steps].every((n) => Number.isFinite(n) && n >= 0)
    ) {
      return { ...totals(w), reason: "Recovered a paused walk from this tab." };
    }
  } catch {}
  return null;
}

export function useWalk(user) {
  const key = "nutriprep:walk:" + (user?.id || "sample");
  const [walk, setWalk] = useState(() => restore(key));
  const active = useRef(null);
  function checkpoint(w) {
    try {
      if (w) sessionStorage.setItem(key, JSON.stringify(totals(w)));
      else sessionStorage.removeItem(key);
    } catch {}
  }
  function pause(reason = "") {
    const leg = active.current;
    if (!leg) return;
    active.current = null;
    leg.stop();
    const w = { ...totals(leg.snapshot()), reason };
    checkpoint(w);
    setWalk(w);
  }
  useEffect(() => {
    const hide = () => {
      if (document.hidden)
        pause("Paused while NutriPrep was in the background.");
    };
    const leave = () => pause("Paused when you left the app.");
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", leave);
      const leg = active.current;
      active.current = null;
      if (leg) {
        leg.stop();
        checkpoint(leg.snapshot());
      }
    };
  }, [key]);
  function clear() {
    pause();
    checkpoint(null);
    setWalk(null);
  }
  function start(outdoor) {
    if (active.current || (walk && walk.localDate !== localDay())) return;
    const started = performance.now();
    const base = walk?.seconds || 0;
    const step = pedometer(),
      distance = walkingDistance();
    const w = {
      ...(walk
        ? totals(walk)
        : {
            date: new Date().toISOString(),
            localDate: localDay(),
            steps: 0,
            metres: 0,
            seconds: 0,
            outdoor,
          }),
      running: true,
      motion: "Waiting",
      gps: outdoor ? "Finding signal" : "Off",
    };
    let timer,
      watcher,
      lock,
      lastReading,
      lastCheckpoint = 0;
    const valid = () => active.current === leg;
    function refresh() {
      if (!valid()) return;
      if (w.localDate !== localDay())
        return pause(
          "A new day has started. Finish this walk before starting another.",
        );
      const now = performance.now();
      if (w.motion === "Waiting" && now - started > 7000)
        w.motion = "No signal";
      if (w.motion === "Counting" && now - lastReading > 6000)
        w.motion = "No signal";
      const current = leg.snapshot();
      if (current.seconds !== lastCheckpoint) {
        lastCheckpoint = current.seconds;
        checkpoint(current);
      }
      setWalk(current);
    }
    function movement(e) {
      if (!valid()) return;
      const now = performance.now();
      const n = step(e.accelerationIncludingGravity, now);
      if (n == null) return;
      lastReading = now;
      w.motion = "Counting";
      w.steps += n;
    }
    async function motionPermission() {
      try {
        const sensor = window.DeviceMotionEvent;
        if (!sensor) {
          w.motion = "Unavailable";
          return;
        }
        if (
          typeof sensor.requestPermission === "function" &&
          (await sensor.requestPermission()) !== "granted"
        ) {
          w.motion = "Denied";
          return;
        }
        if (valid()) window.addEventListener("devicemotion", movement);
      } catch {
        w.motion = "Denied";
      }
    }
    const leg = (active.current = {
      snapshot: () => ({
        ...w,
        seconds: base + Math.floor((performance.now() - started) / 1000),
      }),
      stop: () => {
        clearInterval(timer);
        window.removeEventListener("devicemotion", movement);
        if (watcher != null) navigator.geolocation.clearWatch(watcher);
        lock?.release().catch(() => {});
      },
    });
    checkpoint(w);
    // iOS requires requesting motion from the original tap.
    motionPermission();
    if (outdoor) {
      try {
        if (!navigator.geolocation) w.gps = "Unavailable";
        else
          watcher = navigator.geolocation.watchPosition(
            (pos) => {
              if (!valid() || Date.now() - pos.timestamp > 20000) return;
              const metres = distance(pos);
              w.gps = metres == null ? "Weak signal" : "Active";
              if (metres) w.metres += metres;
              refresh();
            },
            (e) => {
              if (valid()) w.gps = e.code === 1 ? "Denied" : "No signal";
            },
            { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
          );
      } catch {
        w.gps = "Unavailable";
      }
    }
    navigator.wakeLock
      ?.request("screen")
      .then((value) => {
        if (valid()) lock = value;
        else value.release().catch(() => {});
      })
      .catch(() => {});
    timer = setInterval(refresh, 500);
    refresh();
  }
  return { walk, start, pause, clear };
}

function WalkStats({ walk }) {
  const km = walk.metres / 1000;
  return (
    <div className="walk-stats">
      <div>
        <b>{clock(walk.seconds)}</b>
        <small>Time</small>
      </div>
      <div>
        <b>{km.toFixed(2)}</b>
        <small>km</small>
      </div>
      <div>
        <b>{walkPace(walk.seconds, km)}</b>
        <small>min/km</small>
      </div>
    </div>
  );
}

export function StepCard() {
  const {
    s,
    cfg,
    tracker: { walk, pause, start },
    open,
    setDate,
  } = useApp();
  const today = localDay(),
    count = dailySteps(s, today) + (walk?.localDate === today ? walk.steps : 0);
  const progress = Math.min(100, (100 * count) / cfg.stepGoal);
  return (
    <section className="steps-card">
      <div className="spread">
        <button
          type="button"
          className="inline steps-details"
          aria-label="Step total and home-screen widgets"
          onClick={() => {
            setDate(today);
            open({ id: "steps" });
          }}
        >
          <span className="step-ring" style={{ "--steps": progress + "%" }}>
            <Footprints />
          </span>
          <div>
            <b>
              {number(count)} <span>steps</span>
            </b>
            <small>
              {walk
                ? "+" + number(walk.steps) + " this walk"
                : "Goal · " + number(cfg.stepGoal)}
            </small>
          </div>
        </button>
        {walk ? (
          <span className={"walk-state" + (walk.running ? " live" : "")}>
            {walk.running ? "Live" : "Paused"}
          </span>
        ) : (
          <Button
            className="walk-start"
            icon={Play}
            onClick={() => open({ id: "walk" })}
          >
            Start Walk
          </Button>
        )}
      </div>
      {walk && (
        <>
          <WalkStats walk={walk} />
          {walk.running && (
            <>
              <small>
                Motion · {walk.motion}
                {walk.outdoor && "　 GPS · " + walk.gps}
              </small>
              <small>
                {["No signal", "Denied", "Unavailable"].includes(walk.motion)
                  ? "Steps aren’t being counted. You can enter them when you finish."
                  : "Keep NutriPrep visible. Step counts are estimates."}
              </small>
            </>
          )}
          {walk.reason && <small>{walk.reason}</small>}
          <div className="pair">
            {walk.running ? (
              <Button icon={Pause} onClick={() => pause()}>
                Pause
              </Button>
            ) : (
              <Button
                icon={Play}
                disabled={walk.localDate !== today}
                onClick={() => start(walk.outdoor)}
              >
                Resume walk
              </Button>
            )}
            <Button
              icon={Flag}
              className="primary"
              onClick={() => {
                pause();
                open({ id: "walk" });
              }}
            >
              Finish walk
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

export function WalkDialog() {
  const {
    s,
    tracker: { walk, start, clear },
    gps,
    change,
    dismiss,
    user,
    open,
    go,
  } = useApp();
  const [mode, setMode] = useState("Outdoor");
  const [steps, setSteps] = useState(walk?.steps || ""),
    [km, setKm] = useState(walk?.metres ? (walk.metres / 1000).toFixed(3) : "");
  const [add, setAdd] = useState(true);
  const total = walk ? dailySteps(s, walk.localDate) : 0;
  const [error, setError] = useState("");
  const finished = !!walk;
  const outdoor = mode === "Outdoor";
  function save(e) {
    e.preventDefault();
    try {
      change(
        (d) => saveWalk(d, { ...walk, steps: +steps, metres: +km * 1000 }, add),
        "Walk saved to History",
      );
      clear();
      dismiss();
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <Modal title={finished ? "Review walk" : "Start a walk"}>
      {!finished ? (
        <div className="stack walk-intro">
          <Tabs items={["Outdoor", "Indoor"]} value={mode} onChange={setMode} />
          <div className="walk-hero">
            {outdoor ? <Navigation /> : <Footprints />}
            <b>{outdoor ? "Steps, distance & pace" : "Count steps indoors"}</b>
            <p>
              {outdoor
                ? "Allow motion and GPS. Your location stays on this phone and no route is saved."
                : "Motion only. Carry your phone while you walk. GPS stays off."}
            </p>
          </div>
          {outdoor && <GpsAccess gps={gps} />}
          <small>
            Keep the app open and screen awake. Switching apps or locking your
            phone pauses the walk. Review estimates before saving.
          </small>
          <Button
            icon={Play}
            disabled={outdoor && gps.checking}
            className="primary"
            onClick={() => {
              start(outdoor && gps.state === "granted");
              go("Home");
            }}
          >
            {outdoor && gps.state !== "granted"
              ? "Start without GPS"
              : "Start counting"}
          </Button>
          <button className="link" onClick={() => open({ id: "steps" })}>
            Enter a daily total instead <ChevronRight />
          </button>
        </div>
      ) : (
        <form onSubmit={save}>
          <div className="inline">
            <Timer />
            <b>
              {formatDay(walk.localDate)} · {clock(walk.seconds)}
            </b>
          </div>
          <div className="pair">
            <Field
              label="Walk steps"
              type="number"
              inputMode="numeric"
              min="0"
              max="200000"
              step="1"
              value={steps}
              placeholder="Optional"
              onChange={(e) => setSteps(e.target.value)}
            />
            <Field
              label="Distance (km)"
              type="number"
              inputMode="decimal"
              min="0"
              max="500"
              step="0.001"
              value={km}
              placeholder="Optional"
              onChange={(e) => setKm(e.target.value)}
            />
          </div>
          <small>
            Check the sensor estimates or enter your own readings. Empty fields
            count as zero.
          </small>
          {+steps > 0 && (
            <label className="check">
              <input
                type="checkbox"
                checked={add}
                onChange={(e) => setAdd(e.target.checked)}
              />
              Add to {formatDay(walk.localDate)} · {number(total)} →{" "}
              {number(total + (add ? +steps : 0))} steps
            </label>
          )}
          <small>
            {+steps > 0 &&
              "Leave this off if an imported total already includes your walk. "}
            {user
              ? "Only the summary is saved to your account."
              : "This walk stays in your sample profile."}
          </small>
          <Message>
            {error ||
              (!walk.seconds &&
                "Resume and walk for at least one second to save.")}
          </Message>
          <Button
            type="submit"
            className="primary"
            disabled={!walk.seconds}
            icon={Check}
          >
            Save walk
          </Button>
          <Button onClick={dismiss}>Keep paused</Button>
          <button
            type="button"
            className="link"
            onClick={() => {
              if (confirm("Discard this walk without saving?")) {
                clear();
                dismiss();
              }
            }}
          >
            Discard walk
          </button>
        </form>
      )}
    </Modal>
  );
}
