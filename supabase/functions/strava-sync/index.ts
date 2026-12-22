// One read-only authorisation per import. No credential is returned or persisted.
const reply = (body: object, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "https://nutriprepai.github.io",
      "Access-Control-Allow-Headers":
        "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
    },
  });
const buckets = new Map<string, { count: number; until: number }>();
function config() {
  const clientId = Deno.env.get("STRAVA_CLIENT_ID")?.trim();
  const secret = Deno.env.get("STRAVA_CLIENT_SECRET")?.trim();
  const idReady = !!clientId && /^\d+$/.test(clientId);
  return { clientId, secret, idReady };
}
// One diagnostic per worker. Never log credentials, account IDs or codes.
function logReadiness() {
  const { idReady, secret } = config();
  console.info(`strava_config id_ready=${idReady} secret_present=${!!secret}`);
}
logReadiness();
const limited = () =>
  reply({ error: "Strava request limit reached. Try again later." }, 429);
type Activity = {
  id: number;
  start_date: string;
  start_date_local: string;
  private?: boolean;
  visibility?: string;
  elapsed_time: number;
  moving_time: number;
  distance: number;
  sport_type: string;
  type?: string;
};
function summary(a: Activity) {
  if (
    !a ||
    a.private ||
    a.visibility === "only_me" ||
    !Number.isSafeInteger(a.id) ||
    !Number.isFinite(Date.parse(a.start_date)) ||
    typeof a.start_date_local !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T/.test(a.start_date_local)
  )
    return [];
  const seconds = a.moving_time || a.elapsed_time;
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 604800) return [];
  const sport = a.sport_type || a.type || "Workout";
  return [
    {
      externalId: "strava-" + a.id,
      source: "Strava",
      date: new Date(a.start_date).toISOString(),
      localDate: a.start_date_local.slice(0, 10),
      day: /^[a-zA-Z]{1,64}$/.test(sport)
        ? sport.replace(/([a-z])([A-Z])/g, "$1 $2")
        : "Workout",
      minutes: Math.max(1, Math.round(seconds / 60)),
      ...(Number.isFinite(a.distance) && a.distance > 0 && a.distance < 10000000
        ? { distanceKm: Math.round(a.distance / 10) / 100 }
        : {}),
    },
  ];
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return reply({});
  if (req.method !== "POST") return reply({ error: "POST required." }, 405);
  const authorization = req.headers.get("authorization");
  if (!authorization?.startsWith("Bearer "))
    return reply({ error: "Sign in to connect Strava." }, 401);
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return reply({ error: "Expected JSON." }, 415);
  try {
    const auth = await fetch(Deno.env.get("SUPABASE_URL") + "/auth/v1/user", {
      headers: { authorization, apikey: Deno.env.get("SUPABASE_ANON_KEY")! },
      signal: AbortSignal.timeout(8000),
    });
    if (!auth.ok) return reply({ error: "Please sign in again." }, 401);
    const user = await auth.json();
    if (!user.id || user.is_anonymous)
      return reply({ error: "A registered account is required." }, 403);
    const now = Date.now();
    for (const [id, b] of buckets) if (b.until <= now) buckets.delete(id);
    const bucket = buckets.get(user.id) ?? { count: 0, until: now + 60000 };
    buckets.set(user.id, bucket);
    if (++bucket.count > 12) return limited();
    if (Number(req.headers.get("content-length")) > 2048)
      return reply({ error: "Request too large." }, 413);
    const raw = await req.text();
    if (raw.length > 2048) return reply({ error: "Request too large." }, 413);
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return reply({ error: "Expected JSON." }, 400);
    }
    const { clientId, secret, idReady } = config();
    if (!idReady || !clientId || !secret)
      return reply(
        {
          code: "STRAVA_SETUP_REQUIRED",
          error:
            "Strava is awaiting setup. The app owner needs to add the Strava credentials in Supabase.",
        },
        503,
      );
    if (body?.action === "configure") return reply({ clientId });
    if (
      body?.action !== "activities" ||
      typeof body.code !== "string" ||
      !/^[a-zA-Z0-9._~-]{8,512}$/.test(body.code)
    )
      return reply({ error: "Connect Strava again." }, 400);
    const token = await fetch("https://www.strava.com/oauth/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: secret,
        code: body.code,
        grant_type: "authorization_code",
      }),
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (token.status === 429) return limited();
    if (!token.ok)
      return reply(
        { error: "Strava could not authorise this import. Please reconnect." },
        400,
      );
    const { access_token } = await token.json();
    if (!access_token)
      return reply({ error: "Strava authorisation failed." }, 502);
    const after = Math.floor(now / 1000) - 90 * 86400;
    const response = await fetch(
      "https://www.strava.com/api/v3/athlete/activities?per_page=200&after=" +
        after,
      {
        headers: { authorization: "Bearer " + access_token },
        redirect: "error",
        signal: AbortSignal.timeout(18000),
      },
    );
    if (response.status === 429) return limited();
    if (!response.ok)
      return reply(
        {
          error:
            "Could not read Strava activities. Check activity access and try again.",
        },
        502,
      );
    const activities = await response.json();
    if (!Array.isArray(activities))
      return reply({ error: "Unexpected activity data." }, 502);
    return reply({ workouts: activities.slice(0, 200).flatMap(summary) });
  } catch {
    return reply({ error: "Strava connection interrupted. Try again." }, 503);
  }
});
