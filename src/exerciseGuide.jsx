import { useRef, useState } from "react";
import {
  canDownload,
  storeClip,
  useDownloads,
  useVideoSource,
} from "./offlineVideos";
import { gentleGuide } from "./gentle";
import { gentlePoster } from "./gentlePoster";
import {
  BookOpen,
  Play,
  Repeat,
  RefreshCw,
  Download,
  CheckCircle2,
} from "lucide-react";
import { useApp, Modal, Tabs, Button, Row } from "./ui";
import { lookup, sessionDay, setsOf, movements } from "./model";
import { exerciseDemo } from "./exerciseDemos";
import { movementPhotos } from "./movementPhotos";

const mediaPath = (clip) => "./assets/videos/" + clip;
export function exercisePoster(name) {
  const demo = exerciseDemo(name);
  return demo && mediaPath(demo.clip) + ".jpg";
}

export function DemoIcon({ guide }) {
  return (
    <span className="demo-icon" aria-hidden="true">
      {guide ? <BookOpen size={16} /> : <Play size={14} fill="currentColor" />}
    </span>
  );
}

function OfflineControl({ clip, offline }) {
  const [stored, setStored] = useState(offline);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  async function toggle() {
    if (busy) return;
    setBusy(true);
    setIssue("");
    try {
      await storeClip(clip, stored);
      setStored(!stored);
    } catch {
      setIssue("Check your connection and device storage, then try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="save-video"
        type="button"
        disabled={busy}
        onClick={toggle}
      >
        {stored ? <CheckCircle2 /> : <Download />}
        {busy
          ? stored
            ? "Removing…"
            : "Saving…"
          : stored
            ? "Remove offline video"
            : "Save video offline"}
      </button>
      {issue && <small role="alert">{issue}</small>}
    </>
  );
}

function DemoPlayer({ name, clip }) {
  const [attempt, retry] = useState(0);
  const source = useVideoSource(clip, attempt);
  const [failed, setFailed] = useState(false);
  const ref = useRef(null);
  const [repeat, setRepeat] = useState(true);
  const [speed, setSpeed] = useState(1);
  const path = mediaPath(clip);
  return (
    <div className="demo-player">
      {!source ? (
        <img src={path + ".jpg"} alt="Loading exercise video" />
      ) : failed ? (
        <>
          <img src={path + ".jpg"} alt={name + " demonstration"} />
          <div className="spread demo-error" role="status">
            <small>
              Video unavailable. Check your connection or use the steps below.
            </small>
            <Button
              icon={RefreshCw}
              onClick={() => {
                setSpeed(1);
                setFailed(false);
                retry((n) => n + 1);
              }}
            >
              Retry
            </Button>
          </div>
        </>
      ) : (
        <>
          <video
            ref={ref}
            aria-label={name + " demonstration"}
            poster={path + ".jpg"}
            src={source.src}
            muted
            playsInline
            controls
            loop={repeat}
            autoPlay={
              !window.matchMedia("(prefers-reduced-motion: reduce)").matches
            }
            preload="metadata"
            onRateChange={(event) => setSpeed(event.currentTarget.playbackRate)}
            onError={() => setFailed(true)}
          />
          <div className="spread demo-controls">
            <div role="group" aria-label="Playback speed">
              {[0.5, 0.75, 1].map((rate) => (
                <button
                  key={rate}
                  aria-pressed={speed === rate}
                  onClick={() => {
                    ref.current.playbackRate = rate;
                  }}
                >
                  {rate}×
                </button>
              ))}
            </div>
            <button aria-pressed={repeat} onClick={() => setRepeat(!repeat)}>
              <Repeat size={16} /> Loop
            </button>
          </div>
        </>
      )}
      {canDownload && source && (!failed || source.offline) && (
        <OfflineControl key={attempt} clip={clip} offline={source.offline} />
      )}
    </div>
  );
}

function ExerciseHistory({ name }) {
  const { s } = useApp();
  const history = [...s.studioSessions, ...s.work]
    .map((session) => ({
      date: sessionDay(session),
      sets: (session.entries || setsOf(session)).filter(
        (entry) => entry.name === name,
      ),
    }))
    .filter(({ sets }) => sets.length)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!history.length)
    return (
      <p>
        Your sets will appear here when you save a workout with this exercise.
      </p>
    );
  return history.map(({ date, sets }, i) => (
    <div className="exercise-history" key={i}>
      <b>{date}</b>
      <p>
        {sets
          .map(
            ({ weight, reps, unit }) =>
              (weight ? weight + " kg × " : "") + reps + " " + (unit || "reps"),
          )
          .join(" · ")}
      </p>
    </div>
  ));
}

// A network error during sign-in must not strand clips saved for the gym.
// This viewer reads public video assets only, without opening a user record.
export function OfflineLibrary() {
  const clips = useDownloads();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  if (selected)
    return (
      <ExerciseGuide x={selected} offlineClose={() => setSelected(null)} />
    );
  if (open)
    return (
      <Modal title="Offline videos" close={() => setOpen(false)}>
        <small>
          Saved on this device. Sign in for your plan, personal limits and set
          history.
        </small>
        {clips.length === 0 && <p>No videos left on this device.</p>}
        {movements
          .filter((x) => clips.includes(exerciseDemo(x.name)?.clip))
          .map((x) => (
            <Row
              key={x.name}
              image={exercisePoster(x.name)}
              sub={x.group + " · " + x.equipment}
              onClick={() => setSelected(x)}
            >
              {x.name}
            </Row>
          ))}
      </Modal>
    );
  return clips.length > 0 ? (
    <Button icon={Download} onClick={() => setOpen(true)}>
      Offline videos
    </Button>
  ) : null;
}

export function ExerciseGuide({ x, offlineClose }) {
  const { name } = x;
  const movement = { ...lookup(name), ...x };
  const demo = exerciseDemo(name);
  const guide = gentleGuide(x);
  const photos = demo && movementPhotos[name];
  const [view, setView] = useState("Instructions");
  const items = photos
    ? ["Instructions", "Photos", "My sets"]
    : ["Instructions", "My sets"];
  return (
    <Modal title={name} close={offlineClose}>
      <div className="exercise-guide stack">
        {demo && <DemoPlayer name={name} clip={demo.clip} />}
        {guide && (
          <>
            <img className="guide-poster" alt="" src={gentlePoster(guide)} />
            <p>{guide.why}</p>
            <small>
              Only try this if your clinician has cleared the movement. Use no
              added weight and stop if symptoms change.
            </small>
          </>
        )}
        <div className="exercise-tags">
          <b>{movement.targetMuscle || movement.group}</b>
          {movement.equipment && <span>{movement.equipment}</span>}
        </div>
        {!offlineClose && (
          <Tabs items={items} value={view} onChange={setView} />
        )}
        {view === "My sets" ? (
          <ExerciseHistory name={name} />
        ) : view === "Photos" ? (
          <div className="sequence">
            {photos.map((file, i) => (
              <img
                key={file}
                className="preview"
                src={"./assets/exercises/" + file}
                alt={name + " position " + (i + 1)}
              />
            ))}
          </div>
        ) : demo || guide ? (
          <ol className="exercise-steps">
            {(demo || guide).steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        ) : (
          <p>
            {movement.guide ||
              "This custom exercise has no video. Follow your personal training instructions."}
          </p>
        )}
        {demo && demo.clip.startsWith("wger-") && (
          <small className="demo-credit">
            Adapted from footage by Goulart via{" "}
            <a
              href="https://wger.de/"
              target="_blank"
              rel="noopener noreferrer"
            >
              wger
            </a>{" "}
            ·{" "}
            <a
              href="https://creativecommons.org/licenses/by-sa/4.0/"
              target="_blank"
              rel="noopener noreferrer"
            >
              CC BY-SA 4.0
            </a>
          </small>
        )}
      </div>
    </Modal>
  );
}
