import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState } from "react";
import {
  House,
  Utensils,
  Dumbbell,
  ChartNoAxesColumn,
  UserRound,
  Bell,
  ChevronDown,
  Plus,
  ClipboardList,
  ChevronRight,
  Sparkles,
  Flame,
  Footprints,
  Droplets,
  Moon,
} from "lucide-react";
import {
  localDay,
  formatDay,
  demo,
  defaults,
  water,
  plan,
  weekday,
  active,
  number,
} from "./model";
import {
  takePhoneReading,
  client,
  redirect,
  loadCloud,
  loadSample,
  session,
} from "./cloud";
import {
  Context,
  useApp,
  Brand,
  Robot,
  Avatar,
  DatePicker,
  Button,
  Field,
  Message,
  Meter,
  Nutrition,
  SectionTitle,
  exportData,
} from "./ui";
import { Food, FoodDialog, MealRows } from "./food";
import { dailyTargets, milestone } from "./goals";
import { TargetSheet, TrainerSheet } from "./motivation";
import { OfflineLibrary } from "./exerciseGuide";
import { Workout, WorkoutDialog, WorkoutHero } from "./workout";
import { Profile, Progress, ProfileDialog } from "./profile";
import { InstallProvider, InstallLink } from "./install";
import { useGpsAccess } from "./gps";
import { Coach } from "./coach";
import { clock, widgetReading } from "./walk";
import { SavedActivity } from "./routeMap";
import { StepCard, useWalk, WalkDialog } from "./walkTracker";

const nav = {
  Home: House,
  Food: Utensils,
  "Run/Walk": Footprints,
  Workout: Dumbbell,
  Progress: ChartNoAxesColumn,
  Profile: UserRound,
};
const recoveryLink = location.hash.includes("type=recovery");
function Auth({ onSample, onLogin, initial, error }) {
  const [mode, setMode] = useState(initial || "Sign in"),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState(error || "");
  const [email, setEmail] = useState("");
  const go = (m) => {
    setMode(m);
    setMsg("");
  };
  const code = mode === "Verify recovery code",
    reset = mode === "Reset password",
    link = mode === "Email me a link",
    signup = mode === "Create account",
    update = mode === "Set new password";
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMsg("");
    const { password, token } = Object.fromEntries(new FormData(e.target));
    const creds = { email: email.trim(), password };
    const emailRedirectTo = redirect;
    try {
      const { data, error } = await (signup
        ? client.auth.signUp({
            ...creds,
            options: { emailRedirectTo },
          })
        : link
          ? client.auth.signInWithOtp({
              email,
              options: { emailRedirectTo },
            })
          : reset
            ? client.auth.resetPasswordForEmail(email, { redirectTo: redirect })
            : code
              ? client.auth.verifyOtp({ email, token, type: "recovery" })
              : update
                ? client.auth.updateUser({ password })
                : client.auth.signInWithPassword(creds));
      if (error) throw error;
      if (code) go("Set new password");
      else if (reset) {
        go("Verify recovery code");
        setMsg("Check your email for a reset link or code.");
      } else if (link || (signup && !data.session))
        setMsg("Check your email for the confirmation link.");
      else await onLogin(data.user);
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="gate">
      <section className="card">
        <Brand />
        <h1>{mode}</h1>
        <form onSubmit={submit}>
          {!update && (
            <Field
              label="Email address"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
          {code ? (
            <Field
              label="Recovery code"
              name="token"
              autoComplete="one-time-code"
              required
              pattern="[0-9]{6,10}"
            />
          ) : (
            !link &&
            !reset && (
              <Field
                key={mode}
                label={
                  signup || update ? "Password (10+ characters)" : "Password"
                }
                required
                minLength={signup || update ? 10 : 1}
                type="password"
                name="password"
                autoComplete={
                  signup || update ? "new-password" : "current-password"
                }
              />
            )
          )}
          {mode === "Sign in" && (
            <button
              type="button"
              className="link"
              onClick={() => go("Reset password")}
            >
              Forgot password?
            </button>
          )}
          <Message>{msg}</Message>
          <Button type="submit" className="primary" disabled={busy}>
            {busy ? "Please wait…" : mode}
          </Button>
        </form>
        <div className="stack">
          {(mode === "Sign in"
            ? window.NP_NATIVE
              ? ["Create account"]
              : ["Create account", "Email me a link"]
            : reset
              ? ["Verify recovery code", "Sign in"]
              : ["Sign in"]
          ).map((m) => (
            <button key={m} className="link" onClick={() => go(m)}>
              {m}
            </button>
          ))}
          {mode === "Sign in" && <OfflineLibrary />}
          {mode === "Sign in" && <InstallLink placement="auth" />}
          {!update && (
            <Button onClick={onSample}>Explore sample profile</Button>
          )}
        </div>
      </section>
    </main>
  );
}

function App() {
  const [account, setAccount] = useState(null),
    [status, setStatus] = useState("saved"),
    [gate, setGate] = useState(null);
  const authUser = useRef(null);
  async function enter(user) {
    const a = await loadCloud(user, setStatus);
    authUser.current = user.id;
    setAccount(a);
    setGate(null);
  }
  function sample() {
    try {
      setAccount(loadSample(demo, setStatus));
      setGate(null);
    } catch (e) {
      setGate({ error: e.message });
    }
  }
  useEffect(() => {
    let recovery = recoveryLink;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, sess) => {
      if (event === "PASSWORD_RECOVERY") {
        recovery = true;
        setGate({ initial: "Set new password" });
      }
      if (authUser.current && (!sess || sess.user.id !== authUser.current)) {
        authUser.current = null;
        setAccount(null);
        setGate({ error: "Session changed. Please sign in again." });
      }
    });
    client.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) throw error;
        if (recovery && data.session)
          return setGate({ initial: "Set new password" });
        if (data.session) return enter(data.session.user);
        if (
          window.NP_PREVIEW &&
          !navigator.standalone &&
          !matchMedia("(display-mode: standalone)").matches &&
          sessionStorage.getItem("np:auth") !== "yes" &&
          !location.hash.includes("error")
        )
          sample();
        else setGate({});
      })
      .catch((e) => setGate({ error: e.message }));
    return () => subscription.unsubscribe();
  }, []);
  if (gate)
    return (
      <Auth
        {...gate}
        onSample={() => {
          sessionStorage.removeItem("np:auth");
          sample();
        }}
        onLogin={enter}
      />
    );
  if (!account)
    return (
      <div className="gate">
        <Brand />
        {!navigator.onLine && <OfflineLibrary />}
      </div>
    );
  return (
    <Studio
      account={account}
      status={status}
      exit={async () => {
        await account.queue.flush();
        if (account.queue.dirty()) return;
        if (account.user) {
          const { error } = await client.auth.signOut({ scope: "local" });
          if (error) {
            alert(error.message);
            return;
          }
        }
        authUser.current = null;
        setAccount(null);
        setGate({});
        setStatus("saved");
        sessionStorage.setItem("np:auth", "yes");
        history.replaceState(null, "", location.pathname);
      }}
    />
  );
}

function Studio({ account, status, exit }) {
  const { user, queue } = account;
  const [s, set] = useState(account.data),
    state = useRef(s);
  const [reading] = useState(takePhoneReading);
  const tracker = useWalk(user);
  const gps = useGpsAccess();
  const view = new URLSearchParams(location.search).get("view");
  const connections = view === "connections";
  const [tab, setTab] = useState(
      connections
        ? "Progress"
        : ["food-text", "scan", "previous-meals"].includes(view)
          ? "Food"
          : ["exercises", "adapt", "plan", "pairs", "trainer"].includes(view)
            ? "Workout"
            : view === "walk"
              ? "Run/Walk"
              : "Home",
    ),
    [date, setDate] = useState(localDay),
    [modal, open] = useState(
      connections
        ? { id: "connections" }
        : reading
          ? { id: "steps", reading }
          : ["cheers", "trainer", "reminders"].includes(view)
            ? { id: view }
            : view === "walk"
              ? { id: "walk" }
              : view === "install"
                ? null
                : user && !Object.keys(s.settings).length
                  ? { id: "goals" }
                  : view === "pairs"
                    ? { id: "plan", pairs: true }
                    : view === "adapt" ||
                        view === "plan" ||
                        view === "food-text" ||
                        view === "scan" ||
                        view === "previous-meals" ||
                        view === "gps"
                      ? { id: view }
                      : null,
    );
  const [toast, notify] = useState(""),
    [foodTab, setFoodTab] = useState("Diary"),
    [workTab, setWorkTab] = useState(
      view === "exercises" ? "Exercises" : "My Plan",
    );
  useEffect(() => {
    if (!window.NP_NATIVE) return;
    function review(event) {
      const value = widgetReading(event.detail);
      if (!value) return;
      setDate(localDay());
      open({ id: "steps", reading: value });
    }
    window.addEventListener("npSteps", review);
    return () => window.removeEventListener("npSteps", review);
  }, []);
  const cfg = { ...defaults, ...s.settings };
  // Hide the seeded name in sample profiles saved before the branding change.
  if (!user && !cfg.sampleNameEdited) cfg.name = "";
  const dismiss = () => {
    if (
      (modal?.id === "connections" && connections) ||
      (modal?.id === "walk" && view === "walk") ||
      [
        "scan",
        "gps",
        "previous-meals",
        "trainer",
        "cheers",
        "reminders",
      ].includes(view)
    ) {
      const url = new URL(location.href);
      url.searchParams.delete("view");
      history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    open(null);
  };
  function change(f, message) {
    const next = structuredClone(state.current);
    const result = f(next);
    const value = result?.settings && result?.meals ? result : next;
    const win = value === next ? milestone(state.current, value) : null;
    state.current = value;
    set(value);
    queue.save(value);
    if (win) notify("🏆 " + win.text);
    else if (message) notify(message);
  }
  function go(name, sub) {
    dismiss();
    setTab(name);
    if (name === "Food") setFoodTab(sub || "Diary");
    if (name === "Workout") setWorkTab(sub || "My Plan");
    if (name === "Home") setDate(localDay());
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    const showGoals = (event) => {
      if (event.data?.type === "daily-cheer" && !modal) {
        go("Home");
        open({ id: "cheers" });
      }
    };
    navigator.serviceWorker?.addEventListener?.("message", showGoals);
    return () =>
      navigator.serviceWorker?.removeEventListener?.("message", showGoals);
  }, [modal]);
  useEffect(() => {
    const warn = (e) => {
      if (queue.dirty()) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    addEventListener("beforeunload", warn);
    addEventListener("online", queue.flush);
    return () => {
      removeEventListener("beforeunload", warn);
      removeEventListener("online", queue.flush);
    };
  }, []);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => notify(""), 2500);
      return () => clearTimeout(t);
    }
  }, [toast]);
  const app = {
    s,
    tracker,
    gps,
    user,
    change,
    cfg,
    go,
    tab,
    foodTab,
    setFoodTab,
    workTab,
    setWorkTab,
    date,
    setDate,
    modal,
    open(next) {
      if (["log", "scan", "barcode"].includes(next?.id)) setTab("Food");
      if (next?.id === "walk") setTab("Run/Walk");
      open(next);
    },
    dismiss,
    notify,
    exit,
    session,
    status,
  };

  return (
    <Context.Provider value={app}>
      <header data-page={tab}>
        <div className="shell header-in">
          <button onClick={() => go("Home")} aria-label="NutriPrep home">
            <Brand />
          </button>
          <nav aria-label="Main">
            {Object.entries(nav).map(([name, Icon]) => (
              <button
                key={name}
                aria-current={name === tab ? "page" : undefined}
                onClick={() => go(name)}
              >
                <Icon />
                {name}
              </button>
            ))}
          </nav>
          <div className="tools">
            <InstallLink placement="header" />
            {!user && (
              <button className="sample" onClick={exit}>
                Sample · Sign in
              </button>
            )}
            <button
              aria-label="Reminders"
              className="icon bell"
              onClick={() => open({ id: "reminders" })}
            >
              <Bell />
            </button>
            <button
              className="user-menu"
              aria-label="Account"
              onClick={() => open({ id: "account" })}
            >
              <Avatar />
              <ChevronDown />
            </button>
          </div>
        </div>
      </header>
      <main className="shell content" data-sync={status}>
        {["error", "conflict"].includes(status) && (
          <div role="alert" className="warning">
            Changes unsaved.{" "}
            {status === "conflict"
              ? "A newer cloud record exists. Export your changes before reloading."
              : "Keep this page open and retry."}{" "}
            <button className="link" onClick={() => exportData(s)}>
              Export backup
            </button>{" "}
            {status !== "conflict" && (
              <button className="link" onClick={queue.flush}>
                Retry save
              </button>
            )}
          </div>
        )}
        {tracker.walk && tab !== "Run/Walk" && (
          <button className="activity-return" onClick={() => go("Run/Walk")}>
            <span>
              {tracker.walk.kind || "Walk"} ·{" "}
              {tracker.walk.running ? "Live" : "Paused"}
            </span>
            <span>
              {(tracker.walk.metres / 1000).toFixed(2)} km ·{" "}
              {clock(tracker.walk.seconds)}
            </span>
            <ChevronRight />
          </button>
        )}
        {tab === "Home" ? (
          <Home />
        ) : tab === "Run/Walk" ? (
          <section aria-label="Run and walk tracking">
            <h1>Run/Walk</h1>
            <StepCard />
            <p>
              Choose an indoor session or head outdoors with GPS. Review saved
              sessions in Workout history.
            </p>
            <Button
              icon={ChartNoAxesColumn}
              onClick={() => go("Workout", "History")}
            >
              View history
            </Button>
          </section>
        ) : tab === "Food" ? (
          <Food />
        ) : tab === "Workout" ? (
          <Workout />
        ) : tab === "Progress" ? (
          <Progress />
        ) : (
          <Profile />
        )}
        {!user && (
          <footer>
            <button className="link" onClick={exit}>
              Sample profile · Sign in
            </button>
          </footer>
        )}
        {user && status !== "saved" && (
          <footer role="status">
            {status === "saving" ? "Saving…" : "Save pending"}
          </footer>
        )}
      </main>
      {modal &&
        (modal.id === "cheers" ? (
          <TargetSheet />
        ) : modal.id === "trainer" ? (
          <TrainerSheet />
        ) : modal.id === "walk" ? (
          <WalkDialog />
        ) : modal.id === "activity-summary" ? (
          <SavedActivity />
        ) : modal.id === "coach" ? (
          <Coach />
        ) : [
            "log",
            "edit",
            "scan",
            "food-text",
            "barcode",
            "recipe",
            "favourites",
            "previous-meals",
            "supplement",
          ].includes(modal.id) ? (
          <FoodDialog />
        ) : [
            "plan",
            "exercise",
            "editPlan",
            "adapt",
            "finish",
            "swap",
            "start",
          ].includes(modal.id) ? (
          <WorkoutDialog />
        ) : (
          <ProfileDialog />
        ))}
      {toast && (
        <div
          className={
            "toast" +
            (typeof toast === "string" && toast.startsWith("🏆")
              ? " award-toast"
              : "")
          }
          role="status"
        >
          {toast}
        </div>
      )}
    </Context.Provider>
  );
}
function Home() {
  const { s, cfg, go, date, open, tracker } = useApp();
  const first = cfg.name?.trim().split(/\s+/)[0];
  const h = new Date().getHours();
  const greeting =
    h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const today = date === localDay();
  const day = weekday(date),
    a = active(s),
    p = plan(s, day);
  const launch = () =>
    a
      ? go("Workout")
      : p.items.length
        ? open({ id: "start", day })
        : go("Workout");
  const actions = [
    [
      Utensils,
      "Log Food",
      "violet",
      () => {
        go("Food");
        open({ id: "log" });
      },
    ],
    [Footprints, "Run/Walk", "cyan", () => go("Run/Walk")],
    [
      Dumbbell,
      a ? "Resume Workout" : p.blocked ? "View Workout" : "Start Workout",
      "blue",
      launch,
    ],
    [ClipboardList, "Meal Plan", "purple", () => go("Food", "Meal Plan")],
  ];
  return (
    <>
      <div className="welcome spread">
        <div>
          <h1>
            {today
              ? greeting + (first ? ", " + first : "")
              : formatDay(date, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
            {today && <span className="wave">👋</span>}
          </h1>
          <p>
            {today ? dailyTargets(s, date).headline : "Your daily overview"}
          </p>
        </div>
        <DatePicker />
      </div>

      <div className="home-grid">
        <section className="card nutrition-card">
          <SectionTitle
            icon={Flame}
            action="My Goals"
            onClick={() => open({ id: "goals" })}
          >
            Daily Nutrition
          </SectionTitle>
          <Nutrition />
        </section>
        <div className="actions">
          {actions.map(([Icon, name, color, fn]) => (
            <button key={name} onClick={fn}>
              <span className={"tile " + color}>
                <Icon />
              </span>
              {name}
            </button>
          ))}
        </div>
        <button className="coach-banner" onClick={() => open({ id: "coach" })}>
          <svg
            className="waves"
            viewBox="0 0 550 160"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {Array.from({ length: 21 }, (_, i) => (
              <path
                key={i}
                d={`M0 ${40 + 4 * i} Q80 ${172 - 6 * i} 180 ${120 + i} T410 ${105 - 3 * i} T560 ${140 - 4 * i}`}
                fill="none"
                stroke={i % 2 ? "#008bff" : "#8355ff"}
                strokeWidth=".9"
                opacity=".46"
              />
            ))}
          </svg>
          <Robot />
          <span className="grow">
            <strong>
              AI Coach <Sparkles />
            </strong>
            <small>
              Your personal fitness &amp;
              <br className="narrow" /> nutrition assistant
            </small>
          </span>
          <span className="coach-arrow">
            <ChevronRight />
          </span>
        </button>
        <WorkoutHero p={p} day={day} onStart={launch} home />
        <section className="card meals">
          <SectionTitle
            icon={Utensils}
            action="View Diary"
            onClick={() => go("Food")}
          >
            {today ? "Today’s Meals" : "Meals"}
          </SectionTitle>
          <MealRows compact />
        </section>
        <section className="card activity">
          <SectionTitle
            icon={ChartNoAxesColumn}
            action="Progress"
            onClick={() => go("Progress")}
          >
            Daily Activity
          </SectionTitle>
          <div className="stats">
            {[
              [
                Footprints,
                "Steps",
                (Number(s.steps[date]) || 0) +
                  (tracker.walk?.localDate === date ? tracker.walk.steps : 0),
                cfg.stepGoal,
                "",
                "green",
              ],
              [
                Droplets,
                "Water",
                water(s, date) / 1000,
                cfg.waterGoal / 1000,
                "L",
                "cyan",
              ],
              [
                Moon,
                "Sleep",
                s.habits[date]?.sleep || 0,
                cfg.sleepGoal,
                "h",
                "purple",
              ],
            ].map(([Icon, name, v, max, unit, c]) => (
              <button
                key={name}
                className={"stat " + c}
                onClick={() =>
                  open({
                    id:
                      name === "Steps"
                        ? "steps"
                        : name === "Water"
                          ? "water"
                          : "checkin",
                  })
                }
              >
                <span>
                  <Icon />
                  {name}
                </span>
                <strong>
                  {name === "Steps" ? number(v) : v}
                  <small>
                    {" "}
                    / {name === "Steps" ? number(max) : max} {unit}
                  </small>
                </strong>
                <Meter value={v} max={max} />
              </button>
            ))}
          </div>
          <div className="pair">
            <Button icon={Plus} onClick={() => open({ id: "checkin" })}>
              Check in
            </Button>
            <Button icon={Droplets} onClick={() => open({ id: "water" })}>
              Log water
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <InstallProvider>
    <App />
  </InstallProvider>,
);
if (!window.NP_NATIVE && "serviceWorker" in navigator && window.isSecureContext)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
