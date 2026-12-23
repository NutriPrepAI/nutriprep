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
      apikey: window.NP_CONFIG.key,
      Authorization: "Bearer " + s.access_token,
    };
  }

  async function call(action) {
    const response = await fetch(
      window.NP_PREVIEW
        ? "./send-push"
        : window.NP_CONFIG.url + "/functions/v1/send-push",
      {
        method: "POST",
        headers: await headers(),
        body: JSON.stringify({ action }),
      },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Request failed");
    }

    return data;
  }

  function convertKey(key) {
    const base64 = (key + "=".repeat((4 - (key.length % 4)) % 4))
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  }

  async function reminderRequest(query = "", method = "GET", body) {
    const response = await fetch(
      window.NP_CONFIG.url + "/rest/v1/push_reminders" + query,
      {
        method,
        headers: {
          ...(await headers()),
          Prefer: "return=representation",
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      },
    );

    if (!response.ok) {
      throw new Error("Reminder request failed: " + response.status);
    }

    return await response.json();
  }

  async function registerDevice(registration, publicKey, expected) {
    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: publicKey,
      });
    }

    const s = await session();

    if (expected && s.user.id !== expected)
      throw Error("Account changed. Please retry.");
    const response = await fetch(
      window.NP_CONFIG.url + "/rest/v1/push_subscriptions?on_conflict=endpoint",
      {
        method: "POST",
        headers: {
          ...(await headers()),
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify({
          user_id: s.user.id,
          endpoint: subscription.endpoint,
          subscription: subscription.toJSON(),
          device_name: "NutriPrep device",
          enabled: true,
        }),
      },
    );

    if (!response.ok) {
      throw new Error("Registration failed: " + response.status);
    }
  }

  // Use the existing scheduler. Only time, timezone and a generic message
  // are stored. The installed service worker rotates the message locally.
  window.npDailyPush = {
    async get() {
      const rows = await reminderRequest(
        "?select=*&reminder_type=eq.daily_cheer&order=enabled.desc",
      );
      return rows[0] || null;
    },
    async save({ enabled, time, zone, userId }) {
      if (enabled) {
        if (!(
          "Notification" in window &&
          "PushManager" in window &&
          "serviceWorker" in navigator
        ))
          throw Error(
            "Open the installed Home Screen app in a browser that supports notifications.",
          );
        if ((await Notification.requestPermission()) !== "granted")
          throw Error(
            "Notifications are off. Allow them in your device settings to receive cheers.",
          );
        await navigator.serviceWorker.register("./sw.js");
        const registration = await navigator.serviceWorker.ready;
        const { publicKey } = await call("public-key");
        await registerDevice(registration, convertKey(publicKey), userId);
      }
      if ((await session()).user.id !== userId)
        throw Error("Account changed. Please retry.");
      const existing = await this.get();
      if (!enabled && !existing) return null;
      const settings = enabled
        ? {
            reminder_type: "daily_cheer",
            title: "NutriPrep · Daily cheer",
            message: "Small steps count. Take a moment for yourself today.",
            reminder_time: time,
            timezone: zone,
            days: [1, 2, 3, 4, 5, 6, 7],
            enabled: true,
          }
        : { enabled: false };
      const rows = existing
        ? await reminderRequest(
            "?reminder_type=eq.daily_cheer",
            "PATCH",
            settings,
          )
        : await reminderRequest("", "POST", { ...settings, user_id: userId });
      if (!rows.length)
        throw Error(
          "Your setting could not be confirmed. Reopen reminders to check.",
        );
      return rows[0];
    },
  };

  function install() {
    const profile = document.getElementById("profile");

    if (!profile || !window.npAuth) {
      setTimeout(install, 1000);
      return;
    }

    if (document.getElementById("npNotifications")) return;

    const panel = document.createElement("section");
    panel.id = "npNotifications";

    panel.innerHTML = `
      <style>
        #npNotifications {
          padding: 16px;
          margin-bottom: 16px;
          border: 1px solid rgba(128,128,128,.25);
          border-radius: 18px;
        }

        #npNotifications button {
          margin: 4px 2px;
          cursor: pointer;
        }

        #npNotifications input:not([type=checkbox]),
        #npNotifications select,
        #npNotifications textarea {
          width: 100%;
          box-sizing: border-box;
          margin: 6px 0 12px;
          padding: 12px;
          border: 1px solid rgba(128,128,128,.35);
          border-radius: 10px;
          font: inherit;
          color: inherit;
          background: transparent;
        }

        .np-reminder-card {
          border: 1px solid rgba(128,128,128,.25);
          border-radius: 14px;
          padding: 14px;
          margin: 10px 0;
        }

        .np-reminder-time {
          font-size: 24px;
          font-weight: 700;
          margin: 8px 0;
        }

        .np-days {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin: 10px 0;
        }

        .np-day {
          display: flex;
          align-items: center;
          gap: 4px;
          padding: 8px;
          border: 1px solid rgba(128,128,128,.25);
          border-radius: 10px;
        }

        #npReminderForm {
          padding: 14px;
          border: 1px solid rgba(128,128,128,.25);
          border-radius: 14px;
          margin-top: 12px;
        }

        #npReminderForm[hidden] {
          display: none;
        }

        .np-reminder-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
        }
      </style>

      <h2>Push notifications</h2>
      <p>Enable reminders on this device.</p>

      <button id="npEnable">Enable Notifications</button>
      <button id="npRegister" disabled>Register Device</button>
      <button id="npTest" disabled>Send Test Notification</button>

      <p id="npPushStatus" role="status">Ready</p>

      <hr>

      <h2>Daily reminders</h2>
      <p>Manage your nutrition and fitness routine.</p>
      <small>Timezone: Australia/Sydney</small>

      <div>
        <button id="npAddReminder">+ Add Reminder</button>
        <button id="npRefreshReminders">Refresh</button>
      </div>

      <p id="npReminderStatus" role="status"></p>

      <form id="npReminderForm" hidden>

        <h3 id="npFormTitle">New reminder</h3>

        <label for="npReminderType">Reminder type</label>
        <select id="npReminderType">
          <option value="breakfast">Breakfast</option>
          <option value="lunch">Lunch</option>
          <option value="dinner">Dinner</option>
          <option value="water">Drink water</option>
          <option value="supplements">Supplements</option>
          <option value="workout">Gym workout</option>
          <option value="calories">Log calories</option>
          <option value="weight">Weight check-in</option>
          <option value="custom">Custom reminder</option>
        </select>

        <label for="npReminderTitle">Reminder name</label>
        <input id="npReminderTitle"
          required maxlength="80">

        <label for="npReminderMessage">Notification message</label>
        <textarea id="npReminderMessage"
          required maxlength="200" rows="2"></textarea>

        <label for="npReminderTime">Notification time</label>
        <input type="time" id="npReminderTime" required>

        <label>Repeat on</label>
        <div id="npReminderDays" class="np-days"></div>

        <label>
          <input type="checkbox" id="npReminderEnabled" checked>
          Enable reminder
        </label>

        <div>
          <button type="submit" id="npSaveReminder">
            Save Reminder
          </button>
          <button type="button" id="npCancelReminder">
            Cancel
          </button>
        </div>

      </form>

      <div id="npReminderList"></div>
    `;

    profile.prepend(panel);

    const $ = (id) => panel.querySelector("#" + id);
    const show = (text) => ($("npPushStatus").textContent = text);
    const reminderStatus = (text) => ($("npReminderStatus").textContent = text);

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
        if (
          !("Notification" in window) ||
          !("PushManager" in window) ||
          !("serviceWorker" in navigator)
        ) {
          throw new Error("Open the installed NutriPrep Home Screen app.");
        }

        const permission = await window.Notification.requestPermission();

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

        await registerDevice(registration, publicKey);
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

        show(
          result.success
            ? "Notification sent successfully!"
            : "Notification delivery failed.",
        );
      } catch (error) {
        show(error.message);
      }
    };

    // REMINDER MANAGEMENT

    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    const presets = {
      breakfast: ["Breakfast", "Time for breakfast!", "07:00"],
      lunch: ["Lunch", "Time for a healthy lunch!", "12:30"],
      dinner: ["Dinner", "Time for dinner!", "19:00"],
      water: ["Drink water", "Stay hydrated!", "10:00"],
      supplements: ["Supplements", "Time for your supplements.", "08:00"],
      workout: ["Gym workout", "Time for your workout!", "17:00"],
      calories: ["Log calories", "Remember to log your meals.", "21:00"],
      weight: ["Weight check-in", "Record your weight today.", "07:00"],
      custom: ["", "", "09:00"],
    };

    let editingId = null;

    days.forEach((day, index) => {
      const label = document.createElement("label");
      label.className = "np-day";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = index + 1;
      checkbox.checked = true;

      label.append(checkbox, document.createTextNode(day));
      $("npReminderDays").appendChild(label);
    });

    function dayInputs() {
      return Array.from($("npReminderDays").querySelectorAll("input"));
    }

    function applyPreset() {
      const preset = presets[$("npReminderType").value];

      $("npReminderTitle").value = preset[0];
      $("npReminderMessage").value = preset[1];
      $("npReminderTime").value = preset[2];
    }

    $("npReminderType").onchange = applyPreset;

    function openForm(reminder = null) {
      editingId = reminder ? reminder.id : null;

      $("npFormTitle").textContent = reminder
        ? "Edit reminder"
        : "New reminder";

      if (reminder) {
        $("npReminderType").value = presets[reminder.reminder_type]
          ? reminder.reminder_type
          : "custom";

        $("npReminderTitle").value = reminder.title;
        $("npReminderMessage").value = reminder.message;
        $("npReminderTime").value = reminder.reminder_time.slice(0, 5);

        $("npReminderEnabled").checked = reminder.enabled;

        dayInputs().forEach((input) => {
          input.checked = reminder.days.includes(Number(input.value));
        });
      } else {
        $("npReminderType").value = "breakfast";
        applyPreset();
        $("npReminderEnabled").checked = true;
        dayInputs().forEach((input) => (input.checked = true));
      }

      $("npReminderForm").hidden = false;
    }

    function closeForm() {
      editingId = null;
      $("npReminderForm").hidden = true;
    }

    $("npAddReminder").onclick = () => openForm();
    $("npCancelReminder").onclick = closeForm;
    $("npRefreshReminders").onclick = loadReminders;

    function formatTime(time) {
      const [hour, minute] = time.split(":").map(Number);

      return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
    }

    async function loadReminders() {
      reminderStatus("Loading reminders...");

      try {
        const reminders = await reminderRequest(
          "?select=*&reminder_type=neq.daily_cheer&order=reminder_time.asc",
        );

        const list = $("npReminderList");
        list.replaceChildren();

        if (!reminders.length) {
          list.textContent =
            "No reminders yet. Tap Add Reminder to create one.";
        }

        reminders.forEach((reminder) => {
          const card = document.createElement("div");
          card.className = "np-reminder-card";

          const title = document.createElement("strong");
          title.textContent = reminder.title;

          const time = document.createElement("div");
          time.className = "np-reminder-time";
          time.textContent = formatTime(reminder.reminder_time);

          const message = document.createElement("p");
          message.textContent = reminder.message;

          const repeat = document.createElement("p");
          repeat.textContent =
            reminder.days.length === 7
              ? "Every day"
              : days
                  .filter((day, i) => reminder.days.includes(i + 1))
                  .join(", ");

          const actions = document.createElement("div");
          actions.className = "np-reminder-actions";

          const toggleLabel = document.createElement("label");
          const toggle = document.createElement("input");

          toggle.type = "checkbox";
          toggle.checked = reminder.enabled;

          toggleLabel.append(toggle, document.createTextNode(" Enabled"));

          toggle.onchange = async () => {
            toggle.disabled = true;

            try {
              await reminderRequest(
                "?id=eq." + encodeURIComponent(reminder.id),
                "PATCH",
                { enabled: toggle.checked },
              );

              await loadReminders();
            } catch (error) {
              toggle.checked = !toggle.checked;
              reminderStatus(error.message);
            } finally {
              toggle.disabled = false;
            }
          };

          const edit = document.createElement("button");
          edit.textContent = "Edit";
          edit.onclick = () => openForm(reminder);

          const remove = document.createElement("button");
          remove.textContent = "Delete";

          remove.onclick = async () => {
            if (!confirm("Delete this reminder?")) return;

            remove.disabled = true;

            try {
              await reminderRequest(
                "?id=eq." + encodeURIComponent(reminder.id),
                "DELETE",
              );

              if (editingId === reminder.id) closeForm();

              await loadReminders();
            } catch (error) {
              reminderStatus(error.message);
              remove.disabled = false;
            }
          };

          actions.append(toggleLabel, edit, remove);
          card.append(title, time, message, repeat, actions);
          list.appendChild(card);
        });

        reminderStatus(reminders.length + " reminder(s) synced");
      } catch (error) {
        reminderStatus(error.message);
      }
    }

    $("npReminderForm").onsubmit = async (event) => {
      event.preventDefault();

      const selectedDays = dayInputs()
        .filter((input) => input.checked)
        .map((input) => Number(input.value));

      if (!selectedDays.length) {
        reminderStatus("Select at least one day.");
        return;
      }

      const title = $("npReminderTitle").value.trim();
      const message = $("npReminderMessage").value.trim();

      if (!title || !message) {
        reminderStatus("Enter a name and message.");
        return;
      }

      $("npSaveReminder").disabled = true;
      reminderStatus("Saving reminder...");

      try {
        const s = await session();

        const payload = {
          reminder_type: $("npReminderType").value,
          title,
          message,
          reminder_time: $("npReminderTime").value,
          timezone: "Australia/Sydney",
          days: selectedDays,
          enabled: $("npReminderEnabled").checked,
        };

        if (editingId) {
          await reminderRequest(
            "?id=eq." + encodeURIComponent(editingId),
            "PATCH",
            payload,
          );
        } else {
          await reminderRequest("", "POST", {
            ...payload,
            user_id: s.user.id,
          });
        }

        closeForm();
        await loadReminders();
      } catch (error) {
        reminderStatus(error.message);
      } finally {
        $("npSaveReminder").disabled = false;
      }
    };

    loadReminders();
  }

  if (document.getElementById("root")) {
    window.installNotifications = install;
  } else {
    install();
  }
})();
