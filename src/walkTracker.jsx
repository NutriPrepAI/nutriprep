import { CourseLibrary, plansFor } from "./planner";
import { RunInsights } from "./running";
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
import { localDay, number, formatDay, delta } from "./model";
import { useApp, Modal, Button, Field, Message, Tabs } from "./ui";
import {
  pedometer,
  routeTracker,
  motionClock,
  climbMeter,
  dailySteps,
  walkPace,
  clock,
  saveWalk,
} from "./walk";

function totals(w) {
  // Recovery holds only metrics. Exact coordinates and street map consent
  // never enter session storage or the signed-in record.
  const { date, localDate, steps, metres, seconds, outdoor, kind, kmTimes } = w;
  return {
    date,
    localDate,
    steps,
    metres,
    seconds,
    outdoor,
    kind,
    kmTimes,
    gain: w.gain,
    autoPause: w.autoPause,
  };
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
  function start(
    outdoor,
    kind = "Walk",
    streets = false,
    locked = walk?.locked ?? false,
    autoPause = false,
    guide = null,
  ) {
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
            autoPause,
            guide,
            route: [],
            kmTimes: [],
          }),
      locked: !!(outdoor && phone && locked),
      recorderReady: false,
      reason: "",
      running: true,
      awake: false,
      motion: "Waiting",
      gps: outdoor ? "Finding signal" : "Off",
    };
    if (w.locked) w.autoPause = false;
    let track = routeTracker(w);
    const watch = motionClock(
      w.autoPause && outdoor && !w.locked,
      () => performance.now(),
      base,
    );
    const climb = climbMeter(w.gain);
    let lastAltitudeAt;
    delete w.height;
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
    const elapsed = watch.seconds;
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
        w.recorderReady = state === "tracking";
        if (state === "paused") return pause("Recording paused on your phone.");
        if (state === "error") {
          w.locked = false;
          return pause(
            "Check precise location, GPS and notifications. Allow access in Android settings before trying locked-screen recording again.",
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
      disableAuto: () => {
        watch.disable();
        w.autoPause = false;
        track = routeTracker(w);
        refresh();
      },
      streets: (value) => {
        w.streets = value;
      },
      snapshot: () => ({
        ...w,
        seconds: Math.floor(recorder ? w.seconds : elapsed()),
        pace: watch.paused() ? "—" : track.pace(Date.now()),
        height: Date.now() - lastAltitudeAt < 20000 ? w.height : undefined,
        speed: watch.paused() ? 0 : track.speed(Date.now()),
        still: watch.paused(),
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
              const state = watch.observe(pos, w.kind === "Run");
              if (state === "restart") track = routeTracker(w);
              if (watch.paused()) {
                refresh();
                return;
              }
              const metres = track.fix(pos, elapsed());
              if (metres != null) {
                const elevation = climb(pos);
                if (elevation) {
                  Object.assign(w, elevation);
                  lastAltitudeAt = pos.timestamp;
                }
              }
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
  return {
    walk,
    start,
    pause,
    clear,
    setStreets,
    disableAuto: () => active.current?.disableAuto(),
  };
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
    tracker: { walk, pause, start, setStreets, disableAuto },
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
            {walk.running ? (walk.still ? "Auto-paused" : "Live") : "Paused"}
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
            <>
              <div className="gps-metrics">
                <span>
                  Speed
                  <b>{walk.speed == null ? "—" : walk.speed.toFixed(1)} km/h</b>
                </span>
                <span>
                  Elevation
                  <b>{walk.height == null ? "—" : walk.height + " m"}</b>
                </span>
                <span>
                  Ascent
                  <b>{walk.gain == null ? "—" : "+" + walk.gain + " m"}</b>
                </span>
              </div>
              {walk.autoPause && (
                <button className="link" onClick={disableAuto}>
                  {walk.still
                    ? "Timer stopped · Move to resume or disable auto-pause"
                    : "Disable auto-pause"}
                </button>
              )}
            </>
          )}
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
                {walk.locked
                  ? walk.recorderReady
                    ? "Recording continues when you lock your screen. "
                    : "Keep NutriPrep open until the recording notification appears. "
                  : walk.awake
                    ? "Screen kept awake. "
                    : "Keep the screen on. "}
                {(!walk.locked || walk.recorderReady) &&
                  (["No signal", "Denied", "Unavailable"].includes(walk.motion)
                    ? "Steps aren’t being counted. You can enter them when you finish."
                    : !walk.locked && "Step counts are estimates.")}
              </small>
            </>
          )}
          {walk.reason && <small>{walk.reason}</small>}
          {phone &&
            walk.outdoor &&
            !walk.running &&
            !walk.locked &&
            walk.localDate === today && (
              <>
                <small>
                  Keep GPS recording until you pause or finish. Wait for the
                  Android notification before locking. Auto-pause will be off.
                </small>
                <Button
                  icon={Smartphone}
                  onClick={() => start(true, walk.kind, walk.streets, true)}
                >
                  Resume with screen locked
                </Button>
              </>
            )}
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
  const [autoPause, setAutoPause] = useState(false);
  const [courses] = useState(() => plansFor(user));
  const [chosen, choose] = useState("");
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
          {useGPS && courses.length > 0 && (
            <label>
              Route guide
              <select value={chosen} onChange={(e) => choose(e.target.value)}>
                <option value="">No guide</option>
                {courses.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <small>
                Dashed line only. Follow marked paths. No turn directions.
              </small>
            </label>
          )}
          {useGPS && !locked && (
            <label className="check street-choice">
              <input
                type="checkbox"
                checked={autoPause}
                onChange={(e) => setAutoPause(e.target.checked)}
              />
              <span>
                Auto-pause
                <small>
                  Pause the timer after about 12 seconds of stillness with a
                  good GPS signal. Move to resume. Keep the screen on.
                </small>
              </span>
            </label>
          )}
          {useGPS && locked ? (
            <small>
              Start with the app open. Wait for the recording notification
              before locking. Removing NutriPrep from recent apps stops
              recording.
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
              start(
                useGPS,
                kind,
                useGPS && streets,
                useGPS && locked,
                useGPS && !locked && autoPause,
                useGPS ? courses.find((p) => p.id === chosen)?.points : null,
              );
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

function TrailArt() {
  return (
    <svg
      aria-hidden="true"
      className="trail-art"
      viewBox="0 0 520 180"
      preserveAspectRatio="xMaxYMid slice"
    >
      <defs>
        <linearGradient id="dawn" x2="0" y2="1">
          <stop stopColor="#176494" />
          <stop offset=".67" stopColor="#84dfd2" />
          <stop offset="1" stopColor="#ffe19d" />
        </linearGradient>
        <linearGradient id="haze">
          <stop stopColor="#10283c" />
          <stop offset=".72" stopColor="#10283c" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="520" height="180" fill="url(#dawn)" />
      <circle cx="401" cy="68" r="39" fill="#fff1ba" />
      <path
        fill="#388698"
        d="M0 119L187 61 250 89 299 45 319 57 340 48 426 111 520 47V180H0Z"
      />
      <path
        fill="#96dbd6"
        d="M276 65L299 45 319 57 340 48 371 71 343 60 334 67 307 55 301 63 296 57Z"
      />
      <path
        fill="#14657b"
        d="M0 83L220 73 324 106 381 85 429 101 520 64V180H0Z"
      />
      <path fill="#114458" d="M0 79Q202 67 335 121Q421 114 520 81V180H0Z" />
      <path fill="#0e303f" d="M0 119Q232 94 360 138Q440 124 520 102V180H0Z" />
      <path
        fill="#72e4cb"
        d="M392 111Q321 122 382 131T347 151Q309 160 289 180H352Q362 164 399 154T378 128Q342 122 392 111"
      />
      {[245, 266, 285, 460, 484, 507, 445].map((x, i) => (
        <path
          key={x}
          transform={`translate(${x} ${i < 3 ? 128 : 139}) scale(${[1.2, 0.8, 0.52, 0.8, 1.25, 1.6, 0.5][i]})`}
          fill="#0a293a"
          d="M0 -57L-9 -32H-5L-13 -17H-8L-17 0H17L8 -17H13L5 -32H9Z"
        />
      ))}
      <rect width="520" height="180" fill="url(#haze)" />
    </svg>
  );
}

export function ActivityPage() {
  const {
    s,
    cfg,
    tracker: { walk },
    open,
  } = useApp();
  const today = localDay();
  const [selected, select] = useState(null);
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = delta(today, i - 6);
    const live = walk?.localDate === date ? walk.steps : 0;
    const recorded =
      s.steps[date] != null ||
      s.health[date]?.steps != null ||
      live > 0 ||
      date === today;
    return { date, recorded, steps: dailySteps(s, date) + live };
  });
  const day = week.find((d) => d.date === selected) || week[6];
  const max = Math.max(1, cfg.stepGoal, ...week.map((d) => d.steps));
  const [history, showHistory] = useState(false);
  const sessions = (s.studioWalks || []).slice().reverse();
  const [filter, setFilter] = useState("All");
  const recent = history
    ? sessions.filter(
        (r) =>
          filter === "All" ||
          (filter === "Favourites" ? r.favourite : r.day === filter),
      )
    : sessions.slice(0, 3);
  return (
    <section className="activity-page" aria-label="Run and walk tracking">
      <div className="spread activity-title">
        <h1>{history ? "Run/Walk history" : "Run/Walk"}</h1>
        <button className="link inline" onClick={() => showHistory(!history)}>
          {history ? "Back" : "View history"} <ChevronRight />
        </button>
      </div>
      <div
        className={
          history
            ? "activity-history"
            : "activity-layout" + (walk ? " tracking" : "")
        }
      >
        {!history && (
          <div>
            {!walk && (
              <div className="trail-banner">
                <TrailArt />
                <div>
                  <span>{formatDay(today)}</span>
                  <strong>
                    {week[6].steps >= cfg.stepGoal
                      ? "100%"
                      : number(cfg.stepGoal - week[6].steps)}
                  </strong>
                  <p>
                    {week[6].steps >= cfg.stepGoal
                      ? "Daily goal reached"
                      : "steps to your goal"}
                  </p>
                </div>
              </div>
            )}
            <StepCard />
            {!walk && <RunInsights />}
          </div>
        )}
        <div className="activity-side">
          {!history && (
            <section className="card step-week">
              <div className="spread">
                <h2>Last 7 days</h2>
                <small>Steps</small>
              </div>
              <p aria-live="polite">
                {formatDay(day.date)} ·{" "}
                <b>{day.recorded ? number(day.steps) : "No entry"}</b>
              </p>
              <div className="step-bars">
                {week.map((d) => (
                  <button
                    key={d.date}
                    aria-pressed={day.date === d.date}
                    aria-label={
                      formatDay(d.date) +
                      ", " +
                      (d.recorded ? number(d.steps) + " steps" : "no entry")
                    }
                    onClick={() => select(d.date)}
                  >
                    <span>
                      <i style={{ height: (100 * d.steps) / max + "%" }} />
                    </span>
                    {formatDay(d.date, { weekday: "short" })}
                  </button>
                ))}
              </div>
            </section>
          )}
          {!history && !walk && <CourseLibrary />}
          <section className="card recent-activity">
            <h2>{history ? "Session history" : "Recent sessions"}</h2>
            {history && (
              <label className="session-filter">
                Show sessions
                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  {["All", "Run", "Walk", "Favourites"].map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
            )}
            {!recent.length && (
              <p>
                {history && filter !== "All"
                  ? "No sessions match this filter."
                  : "Start a walk or run indoors or use GPS outdoors. Saved sessions will appear here."}
              </p>
            )}
            {recent.map((w) => (
              <button
                key={w.date}
                onClick={() => open({ id: "activity-summary", record: w })}
              >
                <Footprints />
                <span>
                  <b>
                    {w.day}
                    {w.favourite ? " ★" : ""}
                  </b>
                  <small>
                    {history
                      ? formatDay(w.localDate, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : formatDay(w.localDate)}
                  </small>
                </span>
                <span>
                  {clock(w.seconds)}
                  <small>
                    {w.distanceKm > 0
                      ? w.distanceKm + " km"
                      : number(w.steps) + " steps"}
                  </small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </section>
        </div>
      </div>
    </section>
  );
}
