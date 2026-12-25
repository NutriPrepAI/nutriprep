const CACHE="nutriprep-pwa-v23-c3f3631d77c5";
const FILES=["index.html","studio23.html","manifest.webmanifest","src/style.css","cloud-config.js","notifications.js","dist/app.js","dist/chunk.js","dist/esm.js","dist/importWorker.js","dist/leaflet-src.js","dist/maps.css","assets/arms.jpg","assets/barbell.jpg","assets/berries.jpg","assets/bowl.jpg","assets/core.jpg","assets/curry.jpg","assets/eggs.jpg","assets/exercises/Barbell_Bench_Press_-_Medium_Grip-0.jpg","assets/exercises/Barbell_Bench_Press_-_Medium_Grip-1.jpg","assets/exercises/Barbell_Hip_Thrust-0.jpg","assets/exercises/Barbell_Hip_Thrust-1.jpg","assets/exercises/Barbell_Squat-0.jpg","assets/exercises/Barbell_Squat-1.jpg","assets/exercises/Bicycling_Stationary-0.jpg","assets/exercises/Bicycling_Stationary-1.jpg","assets/exercises/Butt_Lift_Bridge-0.jpg","assets/exercises/Butt_Lift_Bridge-1.jpg","assets/exercises/Cable_Crunch-0.jpg","assets/exercises/Cable_Crunch-1.jpg","assets/exercises/Dead_Bug-0.jpg","assets/exercises/Dead_Bug-1.jpg","assets/exercises/Decline_Barbell_Bench_Press-0.jpg","assets/exercises/Decline_Barbell_Bench_Press-1.jpg","assets/exercises/Dumbbell_Bench_Press-0.jpg","assets/exercises/Dumbbell_Bench_Press-1.jpg","assets/exercises/Dumbbell_Bicep_Curl-0.jpg","assets/exercises/Dumbbell_Bicep_Curl-1.jpg","assets/exercises/Dumbbell_Shoulder_Press-0.jpg","assets/exercises/Dumbbell_Shoulder_Press-1.jpg","assets/exercises/Dumbbell_Shrug-0.jpg","assets/exercises/Dumbbell_Shrug-1.jpg","assets/exercises/Flat_Bench_Cable_Flyes-0.jpg","assets/exercises/Flat_Bench_Cable_Flyes-1.jpg","assets/exercises/Goblet_Squat-0.jpg","assets/exercises/Goblet_Squat-1.jpg","assets/exercises/Hammer_Curls-0.jpg","assets/exercises/Hammer_Curls-1.jpg","assets/exercises/Incline_Dumbbell_Press-0.jpg","assets/exercises/Incline_Dumbbell_Press-1.jpg","assets/exercises/Lateral_Raise_-_With_Bands-0.jpg","assets/exercises/Lateral_Raise_-_With_Bands-1.jpg","assets/exercises/Leg_Extensions-0.jpg","assets/exercises/Leg_Extensions-1.jpg","assets/exercises/Leg_Press-0.jpg","assets/exercises/Leg_Press-1.jpg","assets/exercises/Machine_Bench_Press-0.jpg","assets/exercises/Machine_Bench_Press-1.jpg","assets/exercises/One-Arm_Dumbbell_Row-0.jpg","assets/exercises/One-Arm_Dumbbell_Row-1.jpg","assets/exercises/Plank-0.jpg","assets/exercises/Plank-1.jpg","assets/exercises/Pullups-0.jpg","assets/exercises/Pullups-1.jpg","assets/exercises/Push-Ups_-_Close_Triceps_Position-0.jpg","assets/exercises/Push-Ups_-_Close_Triceps_Position-1.jpg","assets/exercises/Pushups-0.jpg","assets/exercises/Pushups-1.jpg","assets/exercises/Reverse_Flyes-0.jpg","assets/exercises/Reverse_Flyes-1.jpg","assets/exercises/Seated_Cable_Rows-0.jpg","assets/exercises/Seated_Cable_Rows-1.jpg","assets/exercises/Seated_Calf_Raise-0.jpg","assets/exercises/Seated_Calf_Raise-1.jpg","assets/exercises/Seated_Leg_Curl-0.jpg","assets/exercises/Seated_Leg_Curl-1.jpg","assets/exercises/Side_Lateral_Raise-0.jpg","assets/exercises/Side_Lateral_Raise-1.jpg","assets/exercises/Standing_Biceps_Cable_Curl-0.jpg","assets/exercises/Standing_Biceps_Cable_Curl-1.jpg","assets/exercises/Standing_Dumbbell_Triceps_Extension-0.jpg","assets/exercises/Standing_Dumbbell_Triceps_Extension-1.jpg","assets/exercises/Thigh_Abductor-0.jpg","assets/exercises/Thigh_Abductor-1.jpg","assets/exercises/Triceps_Pushdown-0.jpg","assets/exercises/Triceps_Pushdown-1.jpg","assets/exercises/Wide-Grip_Lat_Pulldown-0.jpg","assets/exercises/Wide-Grip_Lat_Pulldown-1.jpg","assets/icon-192.png","assets/icon-512.png","assets/inter.woff2","assets/legs.jpg","assets/lift.jpg","assets/mark.svg","assets/paneer.jpg","assets/press.jpg","assets/profile.jpg","assets/pushup.jpg","assets/rice.jpg","assets/salmon.jpg","assets/shake.jpg","assets/studio.png","assets/tofu.jpg","assets/videos/band-curl.jpg","assets/videos/band-lateral-raise.jpg","assets/videos/band-pushdown.jpg","assets/videos/band-row.jpg","assets/videos/cable-crunch.jpg","assets/videos/cable-fly.jpg","assets/videos/close-grip-push-up.jpg","assets/videos/cycling.jpg","assets/videos/dead-bug.jpg","assets/videos/decline-bench-press.jpg","assets/videos/glute-bridge.jpg","assets/videos/goblet-squat.jpg","assets/videos/leg-extension.jpg","assets/videos/pike-push-up.jpg","assets/videos/plank.jpg","assets/videos/push-up.jpg","assets/videos/sit-to-stand.jpg","assets/videos/standing-calf-raise.jpg","assets/videos/wger-100.jpg","assets/videos/wger-104.jpg","assets/videos/wger-105.jpg","assets/videos/wger-107.jpg","assets/videos/wger-111.jpg","assets/videos/wger-116.jpg","assets/videos/wger-121.jpg","assets/videos/wger-123.jpg","assets/videos/wger-124.jpg","assets/videos/wger-126.jpg","assets/videos/wger-129.jpg","assets/videos/wger-131.jpg","assets/videos/wger-132.jpg","assets/videos/wger-134.jpg","assets/videos/wger-136.jpg","assets/videos/wger-139.jpg","assets/videos/wger-141.jpg","assets/videos/wger-145.jpg","assets/videos/wger-155.jpg","assets/videos/wger-157.jpg","assets/videos/wger-158.jpg","assets/videos/wger-169.jpg","assets/videos/wger-172.jpg","assets/videos/wger-178.jpg","assets/videos/wger-181.jpg","assets/videos/wger-184.jpg","assets/videos/wger-190.jpg","assets/videos/wger-193.jpg","assets/videos/wger-200.jpg","assets/videos/wger-207.jpg","assets/videos/wger-211.jpg","assets/videos/wger-213.jpg","assets/videos/wger-220.jpg","assets/videos/wger-224.jpg","assets/videos/wger-226.jpg","assets/videos/wger-227.jpg","assets/videos/wger-233.jpg","assets/videos/wger-243.jpg","assets/videos/wger-244.jpg","assets/videos/wger-245.jpg","assets/videos/wger-247.jpg","assets/videos/wger-249.jpg","assets/videos/wger-251.jpg","assets/videos/wger-64.jpg","assets/videos/wger-83.jpg","assets/videos/wger-84.jpg","assets/videos/wger-85.jpg","assets/videos/wger-87.jpg","assets/videos/wger-94.jpg","assets/videos/wger-96.jpg","assets/yogurt.jpg"];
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
  const messages = ["Start small. One good choice counts.","Set your own pace today.","A little practice adds up.","Take a moment to notice your progress.","Consistency starts with showing up.","Give yourself credit for the effort.","Rest is part of training too.","Make time for one habit you enjoy.","A fresh day, a fresh chance.","Keep it simple and keep going.","Every check-in helps you learn.","Your effort matters, even on quiet days.","Choose a goal that fits today.","Take it one step at a time."];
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
