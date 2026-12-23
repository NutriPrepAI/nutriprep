import { useEffect, useState } from "react";

// Cache only public exercise clips the user chose, shared on this device.
// Keep them separate from the versioned shell and all account data.
export const canDownload = (() => {
  try {
    return !window.NP_NATIVE && !!window.caches;
  } catch {
    return false;
  }
})();
const videoCache = "nutriprep-exercises-v1";
const event = "nutriprep-offline-change";
const clipURL = (clip) =>
  new URL("./assets/videos/" + clip + ".mp4", document.baseURI).href;

export function useDownloads() {
  const [clips, setClips] = useState([]);
  useEffect(() => {
    if (!canDownload) return;
    let current = 0;
    async function refresh() {
      const request = ++current;
      try {
        const keys = await (await caches.open(videoCache)).keys();
        if (request === current)
          setClips(keys.map((k) => k.url.split("/").pop().slice(0, -4)));
      } catch {
        if (request === current) setClips([]);
      }
    }
    refresh();
    window.addEventListener(event, refresh);
    window.addEventListener("focus", refresh);
    return () => {
      current++;
      window.removeEventListener(event, refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return clips;
}

export async function storeClip(clip, remove) {
  const cache = await caches.open(videoCache);
  const url = clipURL(clip);
  if (remove) await cache.delete(url);
  else {
    const response = await fetch(url, {
      credentials: "same-origin",
      redirect: "error",
    });
    if (
      response.status !== 200 ||
      !response.headers.get("Content-Type")?.startsWith("video/mp4")
    )
      throw Error("Missing video");
    await cache.put(url, response);
  }
  window.dispatchEvent(new Event(event));
}

export function useVideoSource(clip, attempt) {
  const [source, setSource] = useState(null);
  useEffect(() => {
    let active = true,
      local;
    async function load() {
      const url = clipURL(clip);
      try {
        const cached =
          canDownload && (await (await caches.open(videoCache)).match(url));
        if (cached) {
          const file = await cached.blob();
          if (active) local = URL.createObjectURL(file);
        }
      } catch {}
      if (active)
        setSource({ src: local || url, offline: !!local, clip, attempt });
    }
    load();
    return () => {
      active = false;
      if (local) URL.revokeObjectURL(local);
    };
  }, [clip, attempt]);
  return source?.clip === clip && source.attempt === attempt ? source : null;
}
