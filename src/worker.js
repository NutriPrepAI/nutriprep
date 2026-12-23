// Only the public shell belongs in the cache. Never cache sessions, API calls or records.
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("nutriprep-pwa-") && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    !url.href.startsWith(self.registration.scope)
  )
    return;
  const path =
    url.pathname.slice(new URL(self.registration.scope).pathname.length) ||
    "index.html";
  if (!FILES.includes(path)) return;
  event.respondWith(
    fetch(event.request).catch(async () =>
      (await caches.open(CACHE)).match(path),
    ),
  );
});
// NutriPrep Push Notifications

self.addEventListener("push", (event) => {
  let data = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }

  const title = data?.title || "NutriPrep";
  const cheer = title === "NutriPrep · Daily cheer";
  const messages = /*daily-rotation*/ [];
  const today = new Date();
  const day =
    Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000;

  const options = {
    body: cheer
      ? messages[day % messages.length]
      : data?.body || "You have a new reminder.",
    tag: data?.tag || "nutriprep-reminder",
    renotify: true,
    data: {
      cheer,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const url = self.registration.scope;
  const cheer = event.notification.data?.cheer;

  event.waitUntil(
    clients
      .matchAll({
        type: "window",
        includeUncontrolled: true,
      })
      .then(async (windows) => {
        for (const client of windows) {
          if (client.url.startsWith(url)) {
            if (cheer) client.postMessage({ type: "daily-cheer" });
            return client.focus();
          }
        }

        return clients.openWindow(cheer ? url + "?view=cheers" : url);
      }),
  );
});
