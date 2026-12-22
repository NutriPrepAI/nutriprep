const CACHE="nutriprep-pwa-v21-pacific-rc2";const FILES=["./", "./index.html","./notifications.js","./barcode-scanner.js?v=4","./ai-scanner.js", "./vault.js?v=21pacific", "./planner.js", "./supplements.js", "./dashboard.js?v=21pacific", "./dashboard.css?v=21pacific", "./cloud-config.js", "./manifest-classic.webmanifest", "./icon-sunset-192.png", "./icon-classic-192.png", "./icon-rose-512.png", "./manifest-graphite.webmanifest", "./icon-192.png", "./icon-graphite-192.png", "./manifest-sunset.webmanifest", "./icon-512.png", "./manifest-ocean.webmanifest", "./manifest.webmanifest", "./icon-classic-512.png", "./icon-ocean-192.png", "./icon-sunset-512.png", "./icon-rose-192.png", "./icon-ocean-512.png", "./icon-graphite-512.png", "./manifest-rose.webmanifest"];self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('nutriprep-pwa-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(fetch(e.request).catch(async()=>await caches.match(e.request)|| (e.request.mode==='navigate'?await caches.match('./index.html'):Response.error())));});

// NutriPrep Push Notifications

self.addEventListener("push", (event) => {
  let data = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }

  const title = data.title || "NutriPrep";

  const options = {
    body: data.body || "You have a new reminder.",
    tag: data.tag || "nutriprep-reminder",
    renotify: true,
    data: {
      url: "https://nutriprepai.github.io/nutriprep/"
    }
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const url = "https://nutriprepai.github.io/nutriprep/";

  event.waitUntil(
    clients.matchAll({
      type: "window",
      includeUncontrolled: true
    }).then(async (windows) => {
      for (const client of windows) {
        if (client.url.startsWith(url)) {
          return client.focus();
        }
      }

      return clients.openWindow(url);
    })
  );
});
