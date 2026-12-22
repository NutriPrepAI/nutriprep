const CACHE="nutriprep-pwa-v23-c6eae6236d4b";
const FILES=["index.html","studio23.html","manifest.webmanifest","icon-ocean-192.png","icon-ocean-512.png","src/style.css","cloud-config.js","notifications.js","dist/app.js","dist/chunk.js","dist/esm.js","assets/arms.jpg","assets/barbell.jpg","assets/berries.jpg","assets/bowl.jpg","assets/core.jpg","assets/curry.jpg","assets/eggs.jpg","assets/inter.woff2","assets/legs.jpg","assets/lift.jpg","assets/mark.svg","assets/paneer.jpg","assets/press.jpg","assets/profile.jpg","assets/pushup.jpg","assets/rice.jpg","assets/salmon.jpg","assets/shake.jpg","assets/studio.png","assets/tofu.jpg","assets/yogurt.jpg","assets/exercises/Barbell_Bench_Press_-_Medium_Grip-0.jpg","assets/exercises/Barbell_Bench_Press_-_Medium_Grip-1.jpg","assets/exercises/Barbell_Hip_Thrust-0.jpg","assets/exercises/Barbell_Hip_Thrust-1.jpg","assets/exercises/Barbell_Squat-0.jpg","assets/exercises/Barbell_Squat-1.jpg","assets/exercises/Bicycling_Stationary-0.jpg","assets/exercises/Bicycling_Stationary-1.jpg","assets/exercises/Butt_Lift_Bridge-0.jpg","assets/exercises/Butt_Lift_Bridge-1.jpg","assets/exercises/Cable_Crunch-0.jpg","assets/exercises/Cable_Crunch-1.jpg","assets/exercises/Dead_Bug-0.jpg","assets/exercises/Dead_Bug-1.jpg","assets/exercises/Decline_Barbell_Bench_Press-0.jpg","assets/exercises/Decline_Barbell_Bench_Press-1.jpg","assets/exercises/Dumbbell_Bench_Press-0.jpg","assets/exercises/Dumbbell_Bench_Press-1.jpg","assets/exercises/Dumbbell_Bicep_Curl-0.jpg","assets/exercises/Dumbbell_Bicep_Curl-1.jpg","assets/exercises/Dumbbell_Shoulder_Press-0.jpg","assets/exercises/Dumbbell_Shoulder_Press-1.jpg","assets/exercises/Dumbbell_Shrug-0.jpg","assets/exercises/Dumbbell_Shrug-1.jpg","assets/exercises/Flat_Bench_Cable_Flyes-0.jpg","assets/exercises/Flat_Bench_Cable_Flyes-1.jpg","assets/exercises/Goblet_Squat-0.jpg","assets/exercises/Goblet_Squat-1.jpg","assets/exercises/Hammer_Curls-0.jpg","assets/exercises/Hammer_Curls-1.jpg","assets/exercises/Incline_Dumbbell_Press-0.jpg","assets/exercises/Incline_Dumbbell_Press-1.jpg","assets/exercises/Lateral_Raise_-_With_Bands-0.jpg","assets/exercises/Lateral_Raise_-_With_Bands-1.jpg","assets/exercises/Leg_Extensions-0.jpg","assets/exercises/Leg_Extensions-1.jpg","assets/exercises/Leg_Press-0.jpg","assets/exercises/Leg_Press-1.jpg","assets/exercises/Machine_Bench_Press-0.jpg","assets/exercises/Machine_Bench_Press-1.jpg","assets/exercises/One-Arm_Dumbbell_Row-0.jpg","assets/exercises/One-Arm_Dumbbell_Row-1.jpg","assets/exercises/Plank-0.jpg","assets/exercises/Plank-1.jpg","assets/exercises/Pullups-0.jpg","assets/exercises/Pullups-1.jpg","assets/exercises/Push-Ups_-_Close_Triceps_Position-0.jpg","assets/exercises/Push-Ups_-_Close_Triceps_Position-1.jpg","assets/exercises/Pushups-0.jpg","assets/exercises/Pushups-1.jpg","assets/exercises/Reverse_Flyes-0.jpg","assets/exercises/Reverse_Flyes-1.jpg","assets/exercises/Seated_Cable_Rows-0.jpg","assets/exercises/Seated_Cable_Rows-1.jpg","assets/exercises/Seated_Calf_Raise-0.jpg","assets/exercises/Seated_Calf_Raise-1.jpg","assets/exercises/Seated_Leg_Curl-0.jpg","assets/exercises/Seated_Leg_Curl-1.jpg","assets/exercises/Side_Lateral_Raise-0.jpg","assets/exercises/Side_Lateral_Raise-1.jpg","assets/exercises/Standing_Biceps_Cable_Curl-0.jpg","assets/exercises/Standing_Biceps_Cable_Curl-1.jpg","assets/exercises/Standing_Dumbbell_Triceps_Extension-0.jpg","assets/exercises/Standing_Dumbbell_Triceps_Extension-1.jpg","assets/exercises/Thigh_Abductor-0.jpg","assets/exercises/Thigh_Abductor-1.jpg","assets/exercises/Triceps_Pushdown-0.jpg","assets/exercises/Triceps_Pushdown-1.jpg","assets/exercises/Wide-Grip_Lat_Pulldown-0.jpg","assets/exercises/Wide-Grip_Lat_Pulldown-1.jpg"];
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

  const title = data.title || "NutriPrep";

  const options = {
    body: data.body || "You have a new reminder.",
    tag: data.tag || "nutriprep-reminder",
    renotify: true,
    data: {
      url: self.registration.scope,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const url = self.registration.scope;

  event.waitUntil(
    clients
      .matchAll({
        type: "window",
        includeUncontrolled: true,
      })
      .then(async (windows) => {
        for (const client of windows) {
          if (client.url.startsWith(url)) {
            return client.focus();
          }
        }

        return clients.openWindow(url);
      }),
  );
});
