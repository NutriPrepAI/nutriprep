import { useState, useRef, useEffect } from "react";
import { Route, LocateFixed, Trash2, Undo2, Plus } from "lucide-react";
import { useApp, Button, Modal, Field } from "./ui";
import { courseLength } from "./walk";

const key = (user) => "nutriprep:plans:" + (user?.id || "sample");

export function plansFor(user) {
  try {
    const plans = JSON.parse(localStorage.getItem(key(user)) || "[]");
    return plans.filter(
      (p) =>
        typeof p.name === "string" &&
        p.name.length > 0 &&
        typeof p.id === "string" &&
        Array.isArray(p.points) &&
        p.points.length >= 2 &&
        p.points.length <= 300 &&
        p.points.every(
          (pt) =>
            Array.isArray(pt) &&
            pt.length === 2 &&
            pt.every(Number.isFinite) &&
            Math.abs(pt[0]) <= 85 &&
            Math.abs(pt[1]) <= 180,
        ),
    );
  } catch {
    return [];
  }
}

function CourseEditor({ initial, save, close }) {
  const host = useRef(null);
  const [view, setView] = useState(null);
  const [points, setPoints] = useState(initial?.points || []);
  const [issue, setIssue] = useState("");
  const [tiles, enable] = useState(false);
  const [tileError, failed] = useState(false);
  const [name, rename] = useState(initial?.name || "");
  const [locating, locate] = useState(false);
  const distance = courseLength(points);
  const addPoint = (p) => {
    if (Math.abs(p.lat) <= 85)
      setPoints((old) =>
        old.length < 300 ? [...old, [p.lat, p.wrap().lng]] : old,
      );
  };
  useEffect(() => {
    let canceled = false,
      map,
      observer;
    import("leaflet")
      .then(({ default: L }) => {
        if (canceled) return;
        map = L.map(host.current, {
          attributionControl: false,
          maxZoom: 19,
          minZoom: 2,
          scrollWheelZoom: false,
          doubleClickZoom: false,
        });
        if (initial)
          map.fitBounds(initial.points, { padding: [26, 26], maxZoom: 17 });
        else map.setView([20, 0], 2);
        map.on("click", (e) => addPoint(e.latlng));
        L.control.scale({ imperial: false }).addTo(map);
        observer = new ResizeObserver(() =>
          map.invalidateSize({ animate: false }),
        );
        observer.observe(host.current);
        setView({ map, L });
      })
      .catch(() => {
        if (!canceled) setIssue("Map unavailable. Reconnect and try again.");
      });
    return () => {
      canceled = true;
      observer?.disconnect();
      map?.remove();
    };
  }, []);
  useEffect(() => {
    if (!view || !tiles || tileError) return;
    const layer = view.L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        keepBuffer: 0,
        referrerPolicy: "origin",
        updateWhenIdle: true,
      },
    );
    const onError = () => failed(true);
    layer.on("tileerror", onError).addTo(view.map);
    return () => {
      layer.off("tileerror", onError);
      layer.remove();
    };
  }, [view, tiles, tileError]);
  useEffect(() => {
    if (!view) return;
    const { map, L } = view;
    const group = L.layerGroup().addTo(map);
    L.polyline(points, {
      color: "#0361d1",
      weight: 4,
      interactive: false,
    }).addTo(group);
    points.forEach((point, i) =>
      L.circleMarker(point, {
        interactive: false,
        stroke: true,
        color: "#fff",
        weight: 2,
        fillOpacity: 1,
        fillColor:
          i === 0 ? "#03805a" : i === points.length - 1 ? "#ef5721" : "#0361d1",
        radius: 6,
      }).addTo(group),
    );
    return () => {
      group.remove();
    };
  }, [view, points]);
  function position() {
    locate(true);
    setIssue("");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (!host.current) return;
        locate(false);
        view.map.setView([p.coords.latitude, p.coords.longitude], 16);
      },
      () => {
        locate(false);
        setIssue("Location unavailable. Pan and zoom to your starting point.");
      },
      { timeout: 10000 },
    );
  }
  return (
    <Modal title={initial ? "Edit route" : "Plan a route"} close={close} wide>
      <div className="course-editor stack">
        <small>
          Tap the map to add points. Lines connect points directly. Check actual
          paths and crossings before heading out.
        </small>
        <div className="course-canvas">
          <div ref={host} className="course-host" />
          {tiles && !tileError && (
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
            >
              © OpenStreetMap contributors
            </a>
          )}
          {navigator.geolocation && (
            <button
              className="course-locate"
              aria-label="Centre on my location"
              disabled={!view || locating}
              onClick={position}
            >
              <LocateFixed />
            </button>
          )}
        </div>
        <div className="spread">
          <b>{distance.toFixed(2)} km</b>
          <small>{points.length} / 300 points</small>
        </div>
        <div className="pair">
          <Button
            icon={Undo2}
            disabled={!points.length}
            onClick={() => setPoints(points.slice(0, -1))}
          >
            Undo point
          </Button>
          <Button
            icon={Plus}
            disabled={!view || points.length >= 300}
            onClick={() => addPoint(view.map.getCenter())}
          >
            Add centre
          </Button>
        </div>
        <label className="check street-choice">
          <input
            type="checkbox"
            checked={tiles}
            onChange={(e) => {
              enable(e.target.checked);
              failed(false);
            }}
          />
          <span>
            Show streets
            <small>
              OpenStreetMap receives your IP address and map area. Your
              waypoints stay on this device.
            </small>
          </span>
        </label>
        {tileError && (
          <button className="link" onClick={() => failed(false)}>
            Streets unavailable · Retry
          </button>
        )}
        <Field
          label="Route name"
          value={name}
          maxLength={50}
          onChange={(e) => rename(e.target.value)}
        />
        <small>
          Saved only in this browser. Clearing site data removes plans. Choose
          your plan when you start an outdoor activity.
        </small>
        {issue && <small role="alert">{issue}</small>}
        <Button
          className="primary"
          disabled={
            !name.trim() ||
            points.length < 2 ||
            distance < 0.01 ||
            distance > 500
          }
          onClick={() => {
            const plan = {
              id: initial?.id || crypto.randomUUID(),
              name: name.trim(),
              points,
            };
            if (save(plan)) close();
            else setIssue("Unable to save. Check available storage.");
          }}
        >
          Save route
        </Button>
        {points.length >= 2 && (distance < 0.01 || distance > 500) && (
          <small>Choose a route between 10 m and 500 km.</small>
        )}
      </div>
    </Modal>
  );
}

export function CourseLibrary() {
  const { user } = useApp();
  const [plans, setPlans] = useState(() => plansFor(user));
  const [editing, edit] = useState(null);
  const [error, showError] = useState(false);
  function save(list) {
    try {
      localStorage.setItem(key(user), JSON.stringify(list));
      setPlans(list);
      showError(false);
      return true;
    } catch {
      showError(true);
      return false;
    }
  }
  return (
    <section className="card courses">
      <div className="spread">
        <h2>
          <Route /> Routes
        </h2>
        <button className="link" onClick={() => edit({})}>
          Plan a route
        </button>
      </div>
      {!plans.length && (
        <small>
          Mark waypoints and follow the dashed line on your next outdoor
          session.
        </small>
      )}
      {plans.map((plan) => (
        <div key={plan.id} className="course-row">
          <button onClick={() => edit(plan)}>
            <b>{plan.name}</b>
            <small>{courseLength(plan.points).toFixed(2)} km · Edit</small>
          </button>
          <button
            aria-label={"Delete route " + plan.name}
            className="icon"
            onClick={() => {
              if (confirm("Delete this route plan from this device?"))
                save(plansFor(user).filter((x) => x.id !== plan.id));
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      {error && <small>Unable to change saved routes.</small>}
      {editing && (
        <CourseEditor
          initial={editing.id ? editing : null}
          close={() => edit(null)}
          save={(plan) =>
            save([plan, ...plansFor(user).filter((x) => x.id !== plan.id)])
          }
        />
      )}
    </section>
  );
}
