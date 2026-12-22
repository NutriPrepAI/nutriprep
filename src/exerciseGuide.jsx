import { useRef, useState } from "react";
import { Play, Repeat, RefreshCw } from "lucide-react";
import { useApp, Modal, Tabs, Button } from "./ui";
import { lookup, sessionDay, setsOf } from "./model";
import { exerciseDemo } from "./exerciseDemos";
import { movementPhotos } from "./movementPhotos";

const mediaPath = (clip) => "./assets/videos/" + clip;
export function exercisePoster(name) {
  const demo = exerciseDemo(name);
  return demo && mediaPath(demo.clip) + ".jpg";
}

export function DemoIcon() {
  return (
    <span className="demo-icon" aria-hidden="true">
      <Play size={14} fill="currentColor" />
    </span>
  );
}

function DemoPlayer({ name, clip }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef(null);
  const [repeat, setRepeat] = useState(true);
  const [speed, setSpeed] = useState(1);
  const path = mediaPath(clip);
  return (
    <div className="demo-player">
      {failed ? (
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
            src={path + ".mp4"}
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

export function ExerciseGuide({ x }) {
  const { name } = x;
  const movement = { ...lookup(name), ...x };
  const demo = exerciseDemo(name);
  const photos = demo && movementPhotos[name];
  const [view, setView] = useState("Instructions");
  const items = photos
    ? ["Instructions", "Photos", "My sets"]
    : ["Instructions", "My sets"];
  return (
    <Modal title={name}>
      <div className="exercise-guide stack">
        {demo && <DemoPlayer name={name} clip={demo.clip} />}
        <div className="exercise-tags">
          <b>{movement.targetMuscle || movement.group}</b>
          {movement.equipment && <span>{movement.equipment}</span>}
        </div>
        <Tabs items={items} value={view} onChange={setView} />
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
        ) : demo ? (
          <ol className="exercise-steps">
            {demo.steps.map((step) => (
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
