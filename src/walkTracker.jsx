import { GoalShortcut } from "./motivation";
import { phone, openSteps, recording } from "./phone";
import { RouteMap, ActivitySummary, keepRoute } from "./routeMap";
import { GpsAccess } from "./gps";
import { useEffect, useRef, useState } from "react";
import {
  Footprints,
  Navigation,
  Pause,
  Play,
  Check,
  Smartphone,
  Flag,
  ChevronRight,
} from "lucide-react";
import { localDay, number, formatDay } from "./model";
import { useApp, Modal, Button, Field, Message, Tabs } from "./ui";
import {
  pedometer,
  routeTracker,
  dailySteps,
  walkPace,
  clock,
  saveWalk,
} from "./walk";

function totals(w) {
  // Recovery holds only metrics. Exact coordinates and street map consent
  // never enter session storage or the signed-in record.
  const { date, localDate, steps, metres, seconds, outdoor, kind, kmTimes } = w;
  return { date, localDate, steps, metres, seconds, outdoor, kind, kmTimes };
}

function restore(key) {
  try {
    const w = JSON.parse(sessionStorage.getItem(key));
    if (
      w &&
      w.localDate === localDay(new Date(w.date)) &&
      [w.seconds, w.metres, w.steps].every((n) => Number.isFinite(n) && n >= 0)
    ) {
      return {
        ...totals(w),
        partial: w.outdoor && w.metres > 0,
        reason: "Recovered your totals. The map restarts when you resume.",
      };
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
    leg.stop();
    active.current = null;
    const w = { ...leg.snapshot(), running: false, reason };
    checkpoint(w);
    setWalk(w);
  }
  useEffect(() => {
    const hide = () => {
      if (!document.hidden) active.current?.refresh();
      else if (!active.current?.locked)
        pause(
          "Activity paused in the background. Resume to continue recording.",
        );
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
  function start(outdoor, kind = "Walk", streets = false, locked = false) {
    if (active.current || (walk && walk.localDate !== localDay())) return;
    const started = performance.now();
    const base = walk?.seconds || 0;
    const step = pedometer();
    const w = {
      ...(walk
        ? walk
        : {
            date: new Date().toISOString(),
            localDate: localDay(),
            steps: 0,
            metres: 0,
            seconds: 0,
            outdoor,
            kind,
            streets,
            route: [],
            kmTimes: [],
          }),
      locked: !!(outdoor && phone && (walk?.locked ?? locked)),
      reason: "",
      running: true,
      awake: false,
      motion: "Waiting",
      gps: outdoor ? "Finding signal" : "Off",
    };
    const track = routeTracker(w);
    let recorder;
    if (outdoor && phone && w.locked) {
      try {
        recorder = recording(w, track);
      } catch {
        setWalk({
          ...w,
          running: false,
          locked: false,
          reason: "Phone recorder unavailable. Resume with the screen on.",
        });
        return;
      }
    }
    const elapsed = () => base + (performance.now() - started) / 1000;
    let timer,
      watcher,
      lock,
      lastReading,
      lastCheckpoint = 0;
    const valid = () => active.current === leg;
    function refreshNative() {
      if (!recorder || !valid() || document.hidden) return;
      try {
        const state = recorder();
        if (state === "paused") return pause("Recording paused on your phone.");
        if (state === "error") {
          w.locked = false;
          return pause(
            "Locked-screen tracking needs precise location and notifications. Resume with the screen on or start again after allowing access.",
          );
        }
        refresh();
      } catch {
        w.locked = false;
        pause("Recording interrupted. Resume with the screen on.");
      }
    }
    function refresh() {
      if (!valid()) return;
      if (w.localDate !== localDay())
        return pause(
          "A new day has started. Finish this activity before starting another.",
        );
      const now = performance.now();
      if (w.motion === "Waiting" && now - started > 7000)
        w.motion = "No signal";
      if (!recorder && w.motion === "Counting" && now - lastReading > 6000)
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
      locked: w.locked,
      refresh: refreshNative,
      streets: (value) => {
        w.streets = value;
      },
      snapshot: () => ({
        ...w,
        seconds: Math.floor(recorder ? w.seconds : elapsed()),
        pace: track.pace(Date.now()),
      }),
      stop: () => {
        clearInterval(timer);
        window.removeEventListener("devicemotion", movement);
        if (watcher != null) navigator.geolocation.clearWatch(watcher);
        lock?.release().catch(() => {});
        try {
          recorder?.(true);
        } catch {}
      },
    });
    checkpoint(w);
    if (recorder) {
      timer = setInterval(refreshNative, 750);
      refresh();
      refreshNative();
      return;
    }
    // iOS requires requesting motion from the original tap.
    motionPermission();
    if (outdoor) {
      try {
        if (!navigator.geolocation) w.gps = "Unavailable";
        else
          watcher = navigator.geolocation.watchPosition(
            (pos) => {
              const age = Date.now() - pos.timestamp;
              if (!valid() || age > 20000 || age < -1000) return;
              const metres = track.fix(pos, elapsed());
              w.gps = metres == null ? "Weak signal" : "Active";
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
        if (valid()) {
          lock = value;
          w.awake = true;
          value.addEventListener?.("release", () => {
            w.awake = false;
          });
        } else value.release().catch(() => {});
      })
      .catch(() => {});
    timer = setInterval(refresh, 500);
    refresh();
  }
  function setStreets(value) {
    if (active.current) active.current.streets(value);
    setWalk((current) => current && { ...current, streets: value });
  }
  return { walk, start, pause, clear, setStreets };
}

function WalkStats({ walk }) {
  const km = walk.metres / 1000;
  return (
    <div className="walk-stats">
      <div>
        <b>{km.toFixed(2)}</b>
        <small>Distance · km</small>
      </div>
      <div>
        <b>{clock(walk.seconds)}</b>
        <small>Active time</small>
      </div>
      <div>
        <b>{walkPace(walk.seconds, km)}</b>
        <small>Avg min/km</small>
      </div>
    </div>
  );
}

function BackgroundSteps() {
  const { open } = useApp();
  const native = !!window.NP_NATIVE;
  const [phoneCount, setPhone] = useState(null);
  useEffect(() => {
    if (!native || !phone) return;
    function update() {
      if (document.hidden) return;
      try {
        const count = phone.count();
        setPhone(count >= 0 ? count : null);
      } catch {
        setPhone(null);
      }
    }
    update();
    const timer = setInterval(update, 4000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [native]);
  return (
    <button
      className="background-steps"
      onClick={() => (native ? openSteps() : open({ id: "steps-help" }))}
    >
      <Smartphone />{" "}
      {phoneCount != null
        ? "Phone counter · " + number(phoneCount) + " steps today"
        : "Background steps"}
      <ChevronRight />
    </button>
  );
}

export function StepCard() {
  const {
    s,
    cfg,
    tracker: { walk, pause, start, setStreets },
    modal,
    open,
    setDate,
  } = useApp();
  const today = localDay(),
    count = dailySteps(s, today) + (walk?.localDate === today ? walk.steps : 0);
  const kind = walk?.kind === "Run" ? "run" : "walk";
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
                ? "+" + number(walk.steps) + " this " + kind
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
            Walk / Run
          </Button>
        )}
      </div>
      {!walk && (
        <div className="step-links">
          <BackgroundSteps />
          <GoalShortcut />
        </div>
      )}
      {walk && (
        <>
          {modal?.id !== "walk" && (
            <RouteMap walk={walk} setStreets={setStreets} />
          )}
          <WalkStats walk={walk} />
          {walk.running && walk.outdoor && (
            <div className="live-pace spread">
              <b>{walk.kind === "Run" ? "Run" : "Walk"} · Live pace</b>
              <b>
                {walk.pace || "—"} <span>min/km</span>
              </b>
            </div>
          )}
          {walk.running && (
            <>
              <small>
                Motion · {walk.motion}
                {walk.outdoor && "　 GPS · " + walk.gps}
              </small>
              <small>
                {!walk.locked &&
                  (walk.awake ? "Screen kept awake. " : "Keep the screen on. ")}
                {["No signal", "Denied", "Unavailable"].includes(walk.motion)
                  ? "Steps aren’t being counted. You can enter them when you finish."
                  : walk.locked
                    ? "Recording continues when you lock your screen."
                    : "Step counts are estimates."}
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
                Resume {kind}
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
              Finish {kind}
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
    tracker: { walk, start, clear, setStreets },
    gps,
    change,
    dismiss,
    user,
    open,
    go,
  } = useApp();
  const [mode, setMode] = useState("Outdoor");
  const [kind, setKind] = useState(walk?.kind || "Walk");
  const [streets, showStreets] = useState(false);
  const [locked, setLocked] = useState(false);
  const [keep, setKeep] = useState(false);
  const [steps, setSteps] = useState(walk?.steps || "");
  const [km, setKm] = useState(
    walk?.metres ? (walk.metres / 1000).toFixed(3) : "",
  );
  const [add, setAdd] = useState(true);
  const [error, setError] = useState("");
  const saved = useRef(false);
  const total = walk ? dailySteps(s, walk.localDate) : 0;
  const outdoor = mode === "Outdoor";
  const useGPS = outdoor && gps.state === "granted";
  const canKeep =
    !!walk?.route?.some((line) => line.length > 1) && !walk.partial;
  const name = kind.toLowerCase();
  const metres = Math.round(+km * 1000);
  const changed = walk && metres !== Math.round(walk.metres);
  const summary = walk && {
    ...walk,
    steps: +steps,
    metres,
    kmTimes: changed ? [] : walk.kmTimes,
  };
  function save(e) {
    e.preventDefault();
    if (saved.current) return;
    try {
      change((d) => {
        saveWalk(d, summary, add);
        if (keep && !keepRoute(user, walk.date, walk.route)) {
          throw Error(
            "No space for this route. Free some space or uncheck Keep route to save the totals.",
          );
        }
      }, kind + " saved to History");
      saved.current = true;
      clear();
      dismiss();
    } catch (err) {
      setError(err.message);
    }
  }
  if (!walk)
    return (
      <Modal title="Walk or run">
        <div className="stack walk-intro">
          <Tabs items={["Walk", "Run"]} value={kind} onChange={setKind} />
          <Tabs items={["Outdoor", "Indoor"]} value={mode} onChange={setMode} />
          <div className="walk-hero">
            {outdoor ? <Navigation /> : <Footprints />}
            <b>
              {outdoor ? "Live route, distance & pace" : "Count steps indoors"}
            </b>
            <p>
              {outdoor
                ? "GPS draws your route as you " +
                  name +
                  ". Save a private copy on this device at the finish if you like."
                : "Motion only. Enter treadmill distance at the finish to see your pace."}
            </p>
          </div>
          {outdoor && <GpsAccess gps={gps} />}
          {useGPS && (
            <label className="check street-choice">
              <input
                type="checkbox"
                checked={streets}
                onChange={(e) => showStreets(e.target.checked)}
              />
              <span>
                Show streets on the map
                <small>
                  OpenStreetMap receives your IP address and the map area. Leave
                  off for a route-only view.
                </small>
              </span>
            </label>
          )}
          {phone && useGPS && (
            <label className="check street-choice">
              <input
                type="checkbox"
                checked={locked}
                onChange={(e) => setLocked(e.target.checked)}
              />
              <span>
                Track with screen locked
                <small>
                  Keep GPS active during this {name} until you pause or finish.
                  You can pause from the recording notification. This uses more
                  battery.
                </small>
              </span>
            </label>
          )}
          {useGPS && locked ? (
            <small>
              Start before locking your phone. Leave the app installed and
              running. Force quitting interrupts recording.
            </small>
          ) : (
            <small>
              Keep NutriPrep visible and the screen awake. Locking your phone or
              switching apps pauses this {name}.
            </small>
          )}
          <Button
            icon={Play}
            disabled={outdoor && gps.checking}
            className="primary"
            onClick={() => {
              start(useGPS, kind, useGPS && streets, useGPS && locked);
              go("Run/Walk");
            }}
          >
            {outdoor && !useGPS
              ? "Start without GPS"
              : kind === "Run"
                ? "Start run"
                : "Start counting"}
          </Button>
          <button
            type="button"
            className="link"
            onClick={() => open({ id: "steps" })}
          >
            Enter a daily total instead <ChevronRight />
          </button>
        </div>
      </Modal>
    );
  return (
    <Modal title={kind + " summary"}>
      <form onSubmit={save}>
        <ActivitySummary walk={summary} setStreets={setStreets} />
        {changed && !!walk.route?.length && (
          <small>
            Distance edited. The map still shows the GPS track. Splits are
            hidden.
          </small>
        )}
        <div className="pair">
          <Field
            label={kind + " steps"}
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
        {canKeep && (
          <label className="check">
            <input
              type="checkbox"
              checked={keep}
              onChange={(e) => setKeep(e.target.checked)}
            />
            Keep route on this device
          </label>
        )}
        <small>
          {+steps > 0 &&
            "Leave steps unchecked if your daily total already includes them. "}
          {user
            ? "Only totals and splits sync to your account."
            : "Saved in this sample profile. "}
          {canKeep && !keep && " The route will be cleared after saving."}
        </small>
        <Message>
          {error ||
            (!walk.seconds && "Resume for at least one second before saving.")}
        </Message>
        <Button
          type="submit"
          className="primary"
          disabled={!walk.seconds}
          icon={Check}
        >
          Save {name}
        </Button>
        <Button onClick={dismiss}>Keep paused</Button>
        <button
          type="button"
          className="link"
          onClick={() => {
            if (confirm("Discard this " + name + " without saving?")) {
              clear();
              dismiss();
            }
          }}
        >
          Discard {name}
        </button>
      </form>
    </Modal>
  );
}
