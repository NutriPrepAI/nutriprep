const pendingKey = "nutriprep:strava:pending";
export function stravaCallback(url) {
  const params = url.searchParams;
  const state = params.get("state");
  if (!state?.startsWith("np-strava-")) return null;
  const result = {
    state,
    code: params.get("code"),
    error: params.get("error"),
    scope: params.get("scope"),
  };
  for (const k of ["code", "error", "error_description", "state", "scope"])
    params.delete(k);
  history.replaceState(null, "", url.pathname + url.search + url.hash);
  return result;
}
export async function startStrava(user, invoke, signal) {
  if (!user) throw Error("Sign in before connecting Strava.");
  const { clientId } = await invoke(
    "strava-sync",
    { action: "configure" },
    signal,
  );
  signal?.throwIfAborted();
  if (!clientId || !/^\d+$/.test(clientId))
    throw Error(
      "Strava setup is incomplete. The app owner needs to configure the client ID and secret.",
    );
  const state = "np-strava-" + crypto.randomUUID();
  sessionStorage.setItem(
    pendingKey,
    JSON.stringify({ state, user: user.id, started: Date.now() }),
  );
  const url = new URL("https://www.strava.com/oauth/authorize");
  url.search = new URLSearchParams({
    client_id: String(clientId),
    redirect_uri: location.origin + location.pathname,
    response_type: "code",
    approval_prompt: "force",
    scope: "activity:read",
    state,
  });
  location.assign(url.href);
}
export async function readStrava(user, callback, invoke, signal) {
  let pending;
  try {
    pending = JSON.parse(sessionStorage.getItem(pendingKey) || "null");
  } catch {
    pending = null;
  }
  sessionStorage.removeItem(pendingKey);
  if (
    !user ||
    !pending ||
    pending.user !== user.id ||
    pending.state !== callback.state ||
    !Number.isFinite(pending.started) ||
    pending.started > Date.now() ||
    Date.now() - pending.started > 900000
  )
    throw Error("Strava connection expired. Connect again from this account.");
  if (
    callback.error ||
    !callback.code ||
    !callback.scope?.split(/[ ,]/).includes("activity:read")
  )
    throw Error("Activity access was not granted. No activities imported.");
  const result = await invoke(
    "strava-sync",
    { action: "activities", code: callback.code },
    signal,
  );
  if (!result.workouts?.length)
    throw Error("No shared Strava activities found in the last 90 days.");
  return result.workouts;
}
