// Only the installed Android app exposes this interface.
export const phone = window.NP_NATIVE === "android" && window.NutriPrepSteps;
export const openSteps = () => location.assign("nutriprep://steps");

export function recording(walk, track) {
  const previous = { steps: walk.steps, seconds: walk.seconds };
  phone.begin();
  return function read(stop = false) {
    const value = JSON.parse(stop ? phone.stop() : phone.read());
    for (const [
      latitude,
      longitude,
      accuracy,
      timestamp,
      elapsed,
    ] of value.points) {
      const metres = track.fix(
        { coords: { latitude, longitude, accuracy }, timestamp },
        previous.seconds + elapsed,
      );
      walk.gps = metres == null ? "Weak signal" : "Active";
    }
    if (value.noSignal) walk.gps = "No signal";
    walk.motion = value.sensor ? "Counting" : "Unavailable";
    walk.steps = previous.steps + value.steps;
    walk.seconds = previous.seconds + value.seconds;
    return value.state;
  };
}
