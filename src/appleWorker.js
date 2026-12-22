import { readAppleHealth } from "./appleHealth.js";
self.onmessage = async ({ data }) => {
  try {
    const result = await readAppleHealth(data, (progress) =>
      self.postMessage({ progress }),
    );
    self.postMessage({ result });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
