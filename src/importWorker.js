import { readAppleHealth } from "./appleHealth.js";
import { readStravaExport } from "./stravaExport.js";
self.onmessage = async ({ data: { file, provider } }) => {
  try {
    const read = provider === "Strava" ? readStravaExport : readAppleHealth;
    const result = await read(file, (progress) =>
      self.postMessage({ progress }),
    );
    self.postMessage({ result });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
