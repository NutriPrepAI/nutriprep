import { useEffect, useRef, useState } from "react";
import { Navigation, LocateFixed, Check } from "lucide-react";
import { Button } from "./ui";

export function useGpsAccess() {
  const [state, setState] = useState(() =>
    navigator.geolocation ? "prompt" : "unavailable",
  );
  const [issue, setIssue] = useState("");
  const [checking, setChecking] = useState(false);
  const generation = useRef(0);
  useEffect(() => {
    let permission,
      closed = false;
    function update() {
      if (!closed && permission) {
        setState(permission.state);
        setIssue("");
      }
    }
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((p) => {
        if (closed) return;
        permission = p;
        if (!generation.current && navigator.geolocation) update();
        p.addEventListener?.("change", update);
      })
      .catch(() => {});
    return () => {
      closed = true;
      generation.current++;
      permission?.removeEventListener?.("change", update);
    };
  }, []);
  function request() {
    if (checking || !navigator.geolocation) return;
    const number = ++generation.current;
    setChecking(true);
    setIssue("");
    // A single fix checks access. No coordinates are retained or sent.
    function complete(err) {
      if (number !== generation.current) return;
      setChecking(false);
      if (!err) setState("granted");
      else if (err.code === 1) setState("denied");
      else
        setIssue(
          "No GPS fix yet. Check Location Services or try again outdoors.",
        );
    }
    try {
      navigator.geolocation.getCurrentPosition(() => complete(), complete, {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 12000,
      });
    } catch {
      complete({ code: 1 });
    }
  }
  return { state, issue, checking, request };
}
export function GpsAccess({ gps }) {
  const { state, issue, checking, request } = gps;
  const enabled = state === "granted";
  return (
    <div className="gps-panel">
      <div className="inline">
        <LocateFixed />
        <b>GPS access</b>
        <span role="status">
          {checking
            ? "Checking…"
            : enabled
              ? "Allowed"
              : state === "denied"
                ? "Blocked"
                : state === "unavailable"
                  ? "Unavailable"
                  : "Optional"}
        </span>
      </div>
      <small>
        {issue ||
          (state === "denied"
            ? "Allow Location for NutriPrep in your phone or browser settings, then retry. You can still count steps without GPS."
            : state === "unavailable"
              ? "Open NutriPrep in a secure browser or the mobile app to use location."
              : enabled
                ? "Outdoor walks can use GPS. Indoor walks keep it off."
                : "Use location for distance and pace. Your route stays private.")}
      </small>
      {state !== "unavailable" && (
        <Button
          icon={enabled ? Check : Navigation}
          disabled={checking}
          onClick={request}
        >
          {enabled
            ? "Check GPS"
            : state === "denied" || issue
              ? "Retry GPS"
              : "Allow GPS"}
        </Button>
      )}
    </div>
  );
}
