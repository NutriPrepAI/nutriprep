import { useEffect, useRef, useState } from "react";
import {
  LocateFixed,
  Maximize,
  Expand,
  X,
  Map as MapIcon,
  Navigation,
  Trash2,
  MapPin,
  Plus,
  Minus,
} from "lucide-react";
import { Button, Modal, useApp } from "./ui";
import { formatDay, number } from "./model";
import { clock, paceSplits, walkPace } from "./walk";

// Coordinates are deliberately kept out of the synced record, exports and
// crash recovery. Only an explicit choice on Finish writes a local route.
const routeKey = (user, date) =>
  "nutriprep:route:" + (user?.id || "sample") + ":" + date;
export function keepRoute(user, date, route) {
  try {
    localStorage.setItem(routeKey(user, date), JSON.stringify(route));
    return true;
  } catch {
    return false;
  }
}
function readRoute(user, date) {
  try {
    const lines = JSON.parse(localStorage.getItem(routeKey(user, date)));
    if (
      Array.isArray(lines) &&
      lines.length &&
      lines.every(
        (line) =>
          Array.isArray(line) &&
          line.length &&
          line.every(
            (p) =>
              Array.isArray(p) &&
              p.length === 2 &&
              p.every(Number.isFinite) &&
              Math.abs(p[0]) <= 90 &&
              Math.abs(p[1]) <= 180,
          ),
      )
    )
      return lines;
  } catch {}
  return null;
}
const tiles = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const controls = { animate: false };
function fit(map, route) {
  map.fitBounds(route.flat(), {
    ...controls,
    paddingTopLeft: [32, 74],
    paddingBottomRight: [64, 38],
    maxZoom: 18,
  });
}

// Project each segment separately. Unwrap longitude to keep routes crossing
// the date line near their actual location instead of spanning the globe.
function projected(route) {
  let last = route[0][0][1];
  return route.map((line) =>
    line.map(([lat, lon]) => {
      last = lon + 360 * Math.round((last - lon) / 360);
      return [lat, last];
    }),
  );
}

function RouteViewer({ walk, setStreets }) {
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef(null);
  const trigger = useRef(null);
  const km = walk.metres / 1000;
  useEffect(() => {
    if (!expanded) return;
    const el = dialog.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = overflow;
      trigger.current?.focus({ preventScroll: true });
    };
  }, [expanded]);
  const map = (
    <MapView
      route={walk.route}
      live={walk.running}
      streets={walk.streets}
      setStreets={setStreets}
    />
  );
  return (
    <>
      <div className="route-frame">
        {!expanded && map}
        <button
          ref={trigger}
          type="button"
          className="route-expand"
          aria-label="Open full-screen map"
          onClick={() => setExpanded(true)}
        >
          <Expand /> Full screen
        </button>
      </div>
      {expanded && (
        <dialog
          ref={dialog}
          className="route-screen"
          aria-label="Full-screen route"
          onCancel={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setExpanded(false);
          }}
        >
          <div className="route-top">
            <strong>
              {walk.kind || walk.day || "Route"}
              {walk.running ? " · Live" : ""}
            </strong>
            <button
              type="button"
              aria-label="Exit full-screen map"
              onClick={() => setExpanded(false)}
            >
              <X />
            </button>
          </div>
          {map}
          <div className="route-readout">
            <div>
              Distance (km)<b>{km.toFixed(2)}</b>
            </div>
            <div>
              Time<b>{clock(walk.seconds)}</b>
            </div>
            <div>
              Avg pace /km<b>{walkPace(walk.seconds, km)}</b>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}

function MapView({ route, live, streets, setStreets }) {
  const host = useRef(null);
  const [view, setView] = useState(null);
  const [failed, setFailed] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [follow, setFollow] = useState(live ? "follow" : "fit");
  useEffect(() => {
    let cancelled = false,
      map,
      resize;
    import("leaflet")
      .then(({ default: L }) => {
        if (cancelled) return;
        map = L.map(host.current, {
          attributionControl: false,
          zoomControl: false,
          scrollWheelZoom: false,
          zoomAnimation: false,
          fadeAnimation: false,
          markerZoomAnimation: false,
          minZoom: 1,
          maxZoom: 19,
        });
        L.control.scale({ imperial: false, maxWidth: 72 }).addTo(map);
        const line = (color, weight, opacity) =>
          L.polyline([], {
            color,
            weight,
            opacity,
            interactive: false,
            lineCap: "round",
            lineJoin: "round",
          }).addTo(map);
        const pin = (name) =>
          L.marker([0, 0], {
            interactive: false,
            keyboard: false,
            icon: L.divIcon({
              className: "route-pin " + name,
              iconSize: [19, 19],
            }),
          }).addTo(map);
        const start = pin("route-start"),
          end = pin("route-end").setZIndexOffset(1000);
        const outline = line("#ffffff", 10, 0.98),
          path = line("#fc4c02", 6, 1);
        map.on("dragstart", () => setFollow("free"));
        map.on("zoomstart", (e) => {
          if (e.pinch || map.touchZoom?._zooming) setFollow("free");
        });
        resize = new ResizeObserver(() => {
          map.invalidateSize({ animate: false });
          map.fire("routeResize");
        });
        resize.observe(host.current);
        setView({ map, L, outline, path, start, end });
      })
      .catch(() => {
        if (!cancelled) setUnavailable(true);
      });
    return () => {
      cancelled = true;
      resize?.disconnect();
      map?.remove();
    };
  }, []);
  useEffect(() => {
    if (!view) return;
    const { map, start, end, outline, path } = view;
    const lines = projected(route),
      first = lines[0][0],
      last = lines.at(-1).at(-1);
    const refit = () => {
      if (follow === "fit") fit(map, lines);
      else if (follow === "follow") map.panTo(last, controls);
    };
    map.on("routeResize", refit);
    if (follow === "fit") fit(map, lines);
    else if (follow === "follow" || !map.getZoom())
      map.setView(last, 17, controls);
    start.setLatLng(first);
    end.setLatLng(last);
    start.setOpacity(route.length === 1 && route[0].length === 1 ? 0 : 1);
    path.setLatLngs(lines);
    outline.setLatLngs(lines);
    return () => {
      map.off("routeResize", refit);
    };
  }, [route, view, follow]);
  useEffect(() => {
    if (!view || !streets || failed) return;
    const layer = view.L.tileLayer(tiles, {
      maxZoom: 19,
      keepBuffer: 0,
      updateWhenIdle: true,
      referrerPolicy: "origin",
    });
    const error = () => setFailed(true);
    layer.on("tileerror", error).addTo(view.map);
    return () => {
      layer.off("tileerror", error);
      layer.remove();
    };
  }, [view, streets, failed]);
  function toggle() {
    if (
      !streets &&
      !confirm(
        "Show streets? OpenStreetMap will receive your IP address and the map areas you view. Your route is drawn on this device.",
      )
    )
      return;
    setFailed(false);
    setStreets(!streets);
  }
  function zoom(amount) {
    setFollow("free");
    view.map.setZoom(view.map.getZoom() + amount, controls);
  }
  return (
    <div
      className={"route-map" + (live ? " is-live" : "")}
      role="group"
      aria-label={live ? "Live route map" : "Route map"}
    >
      <div className="route-layer" ref={host} />
      {!view && (
        <span className="route-loading">
          {unavailable
            ? "Map unavailable. Your totals are still tracked."
            : "Loading map…"}
        </span>
      )}
      {view && (
        <>
          <div className="map-modes">
            <button type="button" aria-pressed={!!streets} onClick={toggle}>
              <MapIcon />
              Streets
            </button>
            <button
              type="button"
              aria-label="Fit whole route"
              title="Fit whole route"
              aria-pressed={follow === "fit"}
              onClick={() => setFollow("fit")}
            >
              <Maximize />
            </button>
            {live && (
              <button
                type="button"
                aria-label="Follow my location"
                title="Follow my location"
                aria-pressed={follow === "follow"}
                onClick={() => setFollow("follow")}
              >
                <LocateFixed />
              </button>
            )}
          </div>
          <div className="map-zoom">
            <button type="button" aria-label="Zoom in" onClick={() => zoom(1)}>
              <Plus />
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => zoom(-1)}
            >
              <Minus />
            </button>
          </div>
          {streets && !failed && (
            <a
              className="route-credit"
              href="https://www.openstreetmap.org/copyright"
              rel="noopener noreferrer"
              target="_blank"
            >
              © OpenStreetMap contributors
            </a>
          )}
          {failed && (
            <button
              type="button"
              className="retry-tiles"
              onClick={() => setFailed(false)}
            >
              Streets unavailable · Retry
            </button>
          )}
        </>
      )}
    </div>
  );
}
export function RouteMap({ walk, setStreets }) {
  if (!walk.outdoor) return null;
  if (!walk.route?.length)
    return (
      <div className="route-wait">
        <Navigation />
        <b>
          {walk.running
            ? walk.gps === "Denied"
              ? "GPS access blocked"
              : "Waiting for GPS"
            : "No route recorded"}
        </b>
        <small>
          {walk.running
            ? "Your route appears after a reliable GPS fix."
            : "You can still save the activity totals."}
        </small>
      </div>
    );
  return (
    <>
      <RouteViewer walk={walk} setStreets={setStreets} />
      {walk.partial && (
        <small>Only the route since reopening the app is shown.</small>
      )}
    </>
  );
}

export function ActivitySummary({ walk, setStreets }) {
  const km = walk.metres / 1000;
  const splits = paceSplits(
    walk.seconds,
    Math.round(walk.metres),
    walk.kmTimes,
  );
  const best = Math.min(
    ...splits.filter((row) => row.km === 1).map((row) => row.seconds),
  );
  return (
    <div className="activity-summary">
      <div className="summary-heading">
        <MapPin />
        {formatDay(walk.localDate)} ·{" "}
        {new Date(walk.date).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })}
      </div>
      <RouteMap walk={walk} setStreets={setStreets} />
      <div className="route-stats">
        <div>
          <small>Distance</small>
          <b>
            {km.toFixed(2)} <span>km</span>
          </b>
        </div>
        <div>
          <small>Avg pace</small>
          <b>
            {walkPace(walk.seconds, km)} <span>/km</span>
          </b>
        </div>
        <div>
          <small>Active time</small>
          <b>{clock(walk.seconds)}</b>
        </div>
        <div>
          <small>Steps</small>
          <b>{number(walk.steps)}</b>
        </div>
      </div>
      {splits.length > 0 && (
        <div className="route-splits">
          <div className="spread">
            <b>Kilometre splits</b>
            <small>min/km</small>
          </div>
          {splits.map(({ km, seconds }, i) => (
            <div className="split-line" key={i}>
              <span>{km === 1 ? "Km " + (i + 1) : km.toFixed(2) + " km"}</span>
              <div>
                <i
                  style={{
                    width: Math.min(100, (100 * best * km) / seconds) + "%",
                  }}
                />
              </div>
              <b>{walkPace(seconds, km)}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SavedActivity() {
  const {
    user,
    modal: { record },
    notify,
  } = useApp();
  const [route, setRoute] = useState(() => readRoute(user, record.date));
  const [streets, setStreets] = useState(false);
  function remove() {
    if (
      !confirm(
        "Remove this route from this device? Your workout totals will stay.",
      )
    )
      return;
    try {
      localStorage.removeItem(routeKey(user, record.date));
      setRoute(null);
    } catch {
      notify("Could not remove the route. Check device storage.");
    }
  }
  return (
    <Modal title={record.day + " summary"}>
      <div className="stack">
        <ActivitySummary
          walk={{
            ...record,
            metres: record.distanceKm * 1000,
            route,
            streets,
            outdoor: !!route,
          }}
          setStreets={setStreets}
        />
        {route ? (
          <Button icon={Trash2} onClick={remove}>
            Remove route from device
          </Button>
        ) : (
          <small>No saved route on this device.</small>
        )}
      </div>
    </Modal>
  );
}
