import { createClient } from "@supabase/supabase-js";
import { stravaCallback } from "./strava";
import { writer } from "./store";
import { normalise } from "./model";
import { widgetReading } from "./walk";
let phoneReading = widgetReading(location.hash);
if (phoneReading)
  history.replaceState(null, "", location.pathname + location.search);
export function takePhoneReading() {
  const value = phoneReading;
  phoneReading = null;
  return value;
}
// Remove Strava's temporary code before Supabase inspects authentication URLs.
let returned = stravaCallback(new URL(location.href));
export function takeStravaCallback() {
  const value = returned;
  returned = null;
  return value;
}
const { url, key } = window.NP_CONFIG;
export const client = createClient(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
export const redirect = location.origin + location.pathname;
export async function session() {
  const { data, error } = await client.auth.getSession();
  if (error || !data.session) throw Error("Please sign in to continue.");
  return data.session;
}
export async function invoke(endpoint, body, signal) {
  const { access_token } = await session();
  const base = window.NP_PREVIEW ? "./" : url + "/functions/v1/";
  const res = await fetch(base + endpoint, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: "Bearer " + access_token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data)
    throw Object.assign(
      Error(data?.error || "Service unavailable. Please try again."),
      {
        code: data?.code,
        status: res.status,
      },
    );
  return data;
}
export async function loadCloud(user, status) {
  const table = () => client.from("nutriprep_records");
  let { data: row, error } = await table()
    .select("data,revision")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;
  // Do not create a row until the user explicitly saves.
  const data = normalise(row?.data ?? {});
  const queue = writer(
    row?.revision ?? null,
    async (snapshot, rev) => {
      if ((await session()).user.id !== user.id)
        throw Error("Session changed.");
      const result =
        rev === null
          ? await table()
              .insert({ user_id: user.id, data: snapshot, revision: 1 })
              .select("revision")
              .single()
          : await table()
              .update({ data: snapshot, revision: rev + 1 })
              .eq("user_id", user.id)
              .eq("revision", rev)
              .select("revision")
              .maybeSingle();
      if (result.error?.code === "23505") return null;
      if (result.error) throw result.error;
      return result.data;
    },
    status,
  );
  return { data, queue, user };
}
export const sampleKey = "nutriprep:studio:sample:v23";
export function loadSample(seed, status) {
  const raw = localStorage.getItem(sampleKey);
  const data = raw ? normalise(JSON.parse(raw)) : seed();
  return {
    data,
    queue: writer(
      0,
      async (value) => {
        localStorage.setItem(sampleKey, JSON.stringify(value));
        return { revision: 0 };
      },
      status,
    ),
  };
}
