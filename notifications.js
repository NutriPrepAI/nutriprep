
(() => {
  "use strict";

  async function session() {
    if (!window.npAuth) {
      throw new Error("Account system is not ready.");
    }
    return await window.npAuth.getSession();
  }

  async function headers() {
    const s = await session();
    return {
      "Content-Type": "application/json",
      "apikey": window.NP_CONFIG.key,
      "Authorization": "Bearer " + s.access_token
    };
  }

  async function call(action) {
    const response = await fetch(
      window.NP_CONFIG.url + "/functions/v1/send-push",
      {
        method: "POST",
        headers: await headers(),
        body: JSON.stringify({ action })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Request failed");
    }

    return data;
  }

  function convertKey(key) {
    const base64 = (
      key + "=".repeat((4 - key.length % 4) % 4)
    ).replace(/-/g, "+").replace(/_/g, "/");

    return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  }

  function install() {
    const profile = document.getElementById("profile");

    if (!profile || !window.npVault || !window.npAuth) {
      setTimeout(install, 1000);
      return;
    }

    if (document.getElementById("npNotifications")) return;

    const panel = document.createElement("section");
    panel.id = "npNotifications";

    panel.innerHTML = `
      <h2>Push notifications</h2>
      <p>Enable reminders on this device.</p>

      <button id="npEnable">Enable Notifications</button>
      <button id="npRegister" disabled>Register Device</button>
      <button id="npTest" disabled>Send Test Notification</button>

      <p id="npPushStatus" role="status">Ready</p>
    `;

    profile.prepend(panel);

    const $ = id => document.getElementById(id);
    const show = text => $("npPushStatus").textContent = text;

    let registration;
    let publicKey;

    async function prepare() {
      registration = await navigator.serviceWorker.register("./sw.js");
      await registration.update();
      registration = await navigator.serviceWorker.ready;

      const result = await call("public-key");
      publicKey = convertKey(result.publicKey);

      $("npRegister").disabled = false;
      show("Ready to register your device.");
    }

    $("npEnable").onclick = async () => {
      try {
        if (!("Notification" in window) ||
            !("PushManager" in window) ||
            !("serviceWorker" in navigator)) {
          throw new Error(
            "Open the installed NutriPrep Home Screen app."
          );
        }

        const permission =
          await window.Notification.requestPermission();

        if (permission !== "granted") {
          throw new Error("Notification permission not granted.");
        }

        show("Preparing notifications...");
        await prepare();

      } catch (error) {
        show(error.message);
      }
    };

    $("npRegister").onclick = async () => {
      try {
        show("Registering device...");

        let subscription =
          await registration.pushManager.getSubscription();

        if (!subscription) {
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: publicKey
          });
        }

        const s = await session();

        const response = await fetch(
          window.NP_CONFIG.url +
          "/rest/v1/push_subscriptions?on_conflict=endpoint",
          {
            method: "POST",
            headers: {
              ...await headers(),
              "Prefer": "resolution=merge-duplicates,return=minimal"
            },
            body: JSON.stringify({
              user_id: s.user.id,
              endpoint: subscription.endpoint,
              subscription: subscription.toJSON(),
              device_name: "NutriPrep device",
              enabled: true
            })
          }
        );

        if (!response.ok) {
          throw new Error(
            "Registration failed: " + response.status
          );
        }

        $("npTest").disabled = false;
        show("Device registered successfully!");

      } catch (error) {
        show(error.message);
      }
    };

    $("npTest").onclick = async () => {
      try {
        show("Sending test notification...");

        const result = await call("test");

        show(result.success
          ? "Notification sent successfully!"
          : "Notification delivery failed.");

      } catch (error) {
        show(error.message);
      }
    };
  }

  install();
})();
