import { readAppleHealth } from "./appleHealth.js";
self.onmessage = async ({ data: file }) => {
  try {
    const result = await readAppleHealth(file, (progress) =>
      self.postMessage({ progress }),
    );
    self.postMessage({ result });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
