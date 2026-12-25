import { useState } from "react";
import { Trophy, Target, ChevronRight, Download } from "lucide-react";
import { Button, Field, useApp, Tabs } from "./ui";
import { formatDay, localDay, delta, number } from "./model";
import { weekDistance, recordsFor } from "./trainingStats";
import { clock, walkPace } from "./walk";

export function RunInsights() {
  const { s, cfg, change, open } = useApp();
  const [editing, edit] = useState(false),
    [kind, choose] = useState("Run");
  const today = localDay(),
    week = weekDistance(s.studioWalks, today);
  const goal = Number(cfg.weekKm) || 0;
  const { longest, fastest, mostSteps } = recordsFor(s.studioWalks, kind);
  const best = [
    [longest, "Longest distance", longest?.distanceKm.toFixed(2) + " km"],
    [
      fastest?.record,
      "Fastest kilometre",
      fastest ? clock(Math.round(fastest.time)) : "",
    ],
    [mostSteps, "Most steps", number(mostSteps?.steps || 0)],
  ].filter((row) => row[0]);
  return (
    <>
      <section className="card weekly-km">
        <div className="spread">
          <h2>
            <Target /> This week
          </h2>
          <button className="link" onClick={() => edit(!editing)}>
            {editing ? "Cancel" : goal ? "Edit goal" : "Set goal"}
          </button>
        </div>
        {editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const value = +new FormData(e.currentTarget).get("target");
              change((d) => {
                d.settings.weekKm = value;
              }, "Weekly goal saved");
              edit(false);
            }}
          >
            <Field
              label="Weekly distance (km)"
              name="target"
              type="number"
              min="0.1"
              max="1000"
              step="0.1"
              required
              defaultValue={goal || ""}
            />
            <div className="pair">
              <Button type="submit" className="primary">
                Save goal
              </Button>
              {!!goal && (
                <Button
                  onClick={() => {
                    change((d) => {
                      delete d.settings.weekKm;
                    });
                    edit(false);
                  }}
                >
                  Remove goal
                </Button>
              )}
            </div>
          </form>
        ) : (
          <>
            <div className="distance-total">
              {week.km.toFixed(2)}{" "}
              <span>{goal ? "/ " + goal + " km" : "km"}</span>
            </div>
            {!!goal && (
              <>
                <progress
                  max={goal}
                  value={Math.min(goal, week.km)}
                  aria-label="Weekly distance progress"
                />
                <small>
                  {week.km >= goal
                    ? "Goal reached!"
                    : (goal - week.km).toFixed(2) + " km to go"}
                </small>
              </>
            )}
            <small>
              {formatDay(week.monday, { day: "numeric", month: "short" })} –{" "}
              {formatDay(delta(week.monday, 6), {
                day: "numeric",
                month: "short",
              })}{" "}
              · {week.count} saved {week.count === 1 ? "session" : "sessions"} ·{" "}
              {clock(week.seconds)}
            </small>
          </>
        )}
      </section>
      <section className="card activity-bests">
        <h2>
          <Trophy /> Personal bests
        </h2>
        <Tabs
          items={["Runs", "Walks"]}
          value={kind + "s"}
          onChange={(v) => choose(v.slice(0, -1))}
        />
        {best.length ? (
          best.map(([record, title, value]) => (
            <button
              key={title}
              onClick={() => open({ id: "activity-summary", record })}
            >
              <span>
                {title}
                <small>{formatDay(record.localDate)}</small>
              </span>
              <b>{value}</b>
              <ChevronRight />
            </button>
          ))
        ) : (
          <small>
            Save a {kind.toLowerCase()} with steps or distance to start your
            record book.
          </small>
        )}
      </section>
    </>
  );
}

export function ActivityCard({ record }) {
  const { notify } = useApp();
  function save() {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1080;
    const c = canvas.getContext("2d");
    const gradient = c.createLinearGradient(0, 0, 1080, 1080);
    gradient.addColorStop(0, "#07253b");
    gradient.addColorStop(1, "#0c514f");
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1080, 1080);
    for (let i = 0; i < 24; i++) {
      c.beginPath();
      c.moveTo(-10, 580 + i * 13);
      c.bezierCurveTo(495, 735 + i * 13, 510, 145 + i * 17, 1120, 420 + i * 16);
      c.strokeStyle = "rgba(126,248,222,0.15)";
      c.lineWidth = 3;
      c.stroke();
    }
    const label = (text, x, y, size, color = "white") => {
      c.font = "bold " + size + "px sans-serif";
      c.fillStyle = color;
      c.fillText(text, x, y, 930);
    };
    label("NutriPrep", 72, 110, 52, "#70ffda");
    label(record.day.toUpperCase(), 72, 277, 56);
    label(
      record.distanceKm > 0
        ? record.distanceKm.toFixed(2) + " km"
        : number(record.steps) + " steps",
      65,
      474,
      154,
    );
    label(clock(record.seconds), 72, 849, 70);
    label("Active time", 72, 915, 37, "#b6e6ed");
    label(walkPace(record.seconds, record.distanceKm), 585, 849, 70);
    label("Avg min/km", 585, 915, 37, "#b6e6ed");
    canvas.toBlob((blob) => {
      if (!blob) {
        notify("Image unavailable");
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "NutriPrep-" + record.day + ".png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    });
  }
  return (
    <div className="activity-image">
      <Button icon={Download} onClick={save}>
        Download activity card
      </Button>
      <small>
        PNG with totals only. Your name, date and route stay private.
      </small>
    </div>
  );
}
