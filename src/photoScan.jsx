import { useEffect, useRef, useState } from "react";
import {
  Camera,
  ImagePlus,
  Sparkles,
  Plus,
  ScanLine,
  Flame,
} from "lucide-react";
import { Modal, Button, Message, photo, useApp, Select } from "./ui";
import { keys, names, types, estimate, formatDay, round } from "./model";
import { ScanTabs } from "./foodText";
import { invoke } from "./cloud";

const demo = {
  mealName: "Sample salad bowl",
  notes: "Sample values for practice. Your photo was not sent.",
  items: [
    {
      name: "Chickpeas",
      grams: 150,
      calories: 246,
      protein: 13.5,
      carbs: 41,
      fat: 3.9,
      fibre: 11.4,
    },
    {
      name: "Avocado",
      grams: 80,
      calories: 128,
      protein: 1.6,
      carbs: 6.8,
      fat: 11.8,
      fibre: 5.4,
    },
    {
      name: "Vegetables",
      grams: 90,
      calories: 30,
      protein: 1,
      carbs: 6,
      fat: 0.3,
      fibre: 2,
    },
  ],
};
function MagicScan({ image, sample }) {
  return (
    <div className="magic-scan" role="status">
      <div className="scan-stage">
        <img src={image} alt="Meal being scanned" />
        <div aria-hidden="true" className="scan-grid" />
        <div aria-hidden="true" className="scan-sweep" />
        <div aria-hidden="true" className="scan-frame" />
        {Array.from({ length: 20 }, (_, i) => (
          <i
            aria-hidden="true"
            key={i}
            style={{
              left: 8 + ((i * 37) % 84) + "%",
              top: 10 + ((i * 61) % 80) + "%",
              animationDelay: -(i * 0.19) + "s",
              width: (i % 3) * 4 + 7 + "px",
            }}
          />
        ))}
      </div>
      <h3>
        <Sparkles />
        {sample ? "Scanning a sample meal" : "Analysing your meal"}
      </h3>
      <p>
        {sample
          ? "Previewing example portions"
          : "Identifying foods and estimating nutrients"}
      </p>
    </div>
  );
}
function ResultBanner({ image, meal, sample }) {
  return (
    <section
      className="scan-result"
      aria-label="Nutrition estimate"
      aria-live="polite"
    >
      <div className="result-picture">
        <img src={image} alt="Scanned meal" />
        <div>
          <span>
            <Sparkles />
            {sample ? "Sample estimate" : "Gemini estimate"}
          </span>
          <h3>{meal.name}</h3>
          <strong>
            <Flame />
            {meal.cal} <small>kcal</small>
          </strong>
        </div>
      </div>
      <div className="scan-nutrients">
        {keys.slice(1).map((k, i) => (
          <div key={k}>
            <small>{names[i + 1]}</small>
            <b>{meal[k]} g</b>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Scan() {
  const { user, exit, modal, date, open, dismiss, change } = useApp();
  const [image, setImage] = useState(""),
    [result, setResult] = useState(null),
    [portions, setPortions] = useState([]);
  const [phase, setPhase] = useState("idle"),
    [error, setError] = useState("");
  const [type, setType] = useState(modal.type || "Snack");
  const request = useRef(),
    box = useRef(),
    timer = useRef(),
    logged = useRef(false);
  const sample = image === "./assets/bowl.jpg";
  const scanning = phase === "scan";
  function cancel() {
    clearTimeout(timer.current);
    request.current?.abort();
  }
  useEffect(() => cancel, []);
  useEffect(() => {
    box.current?.closest("dialog")?.scrollTo(0, 0);
  }, [phase, result]);
  function reset() {
    cancel();
    setResult(null);
    setPhase("idle");
    setError("");
    setImage("");
  }
  async function choose(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    reset();
    setPhase("prepare");
    try {
      setImage(await photo(file));
    } catch (err) {
      setError(err.message);
    } finally {
      setPhase("idle");
    }
  }
  function complete(data) {
    estimate(data);
    setPortions(data.items.map((x) => String(x.grams)));
    setResult(data);
    setPhase("idle");
  }
  async function scan() {
    if (phase !== "idle") return;
    setPhase("scan");
    setError("");
    if (!user) {
      setImage("./assets/bowl.jpg");
      timer.current = setTimeout(
        () => complete(demo),
        matchMedia("(prefers-reduced-motion: reduce)").matches ? 200 : 2200,
      );
      return;
    }
    const { signal } = (request.current = new AbortController());
    try {
      const data = await invoke(
        "food-scan",
        { image: image.split(",")[1], mimeType: "image/jpeg" },
        signal,
      );
      if (!signal.aborted) complete(data);
    } catch (err) {
      if (!signal.aborted) {
        setError(err.message);
        setPhase("idle");
      }
    }
  }
  const grams = portions.map((n) => round(+n));
  const valid =
    !!result &&
    portions.every((v, i) => v !== "" && grams[i] >= 0 && grams[i] <= 10000) &&
    grams.some((n) => n > 0);
  const totals = valid ? estimate(result, grams) : null;
  const meal =
    totals && !keys.some((k) => totals[k] > (k === "cal" ? 50000 : 5000))
      ? {
          ...totals,
          name: totals.name.trim().slice(0, 140) || "Scanned meal",
          type,
          servings: 1,
          detectedFoods: result.items
            .map((x, i) => ({ name: x.name, grams: grams[i] }))
            .filter((x) => x.grams > 0),
        }
      : null;
  function save() {
    if (!meal || logged.current) return;
    logged.current = true;
    change(
      (d) => {
        (d.meals[date] ??= []).push(meal);
      },
      meal.name + " added to " + type,
    );
    dismiss();
  }
  return (
    <Modal title="AI Meal Scan">
      <ScanTabs />
      <div ref={box} className="stack photo-scan">
        {scanning ? (
          <>
            <MagicScan image={image} sample={sample} />
            <Button
              onClick={() => {
                cancel();
                setPhase("idle");
                if (sample) setImage("");
              }}
            >
              Cancel scan
            </Button>
          </>
        ) : result ? (
          <>
            {meal ? (
              <ResultBanner image={image} meal={meal} sample={sample} />
            ) : (
              <Message>
                Check the portions. Enter up to 10,000 g per food and include at
                least one food.
              </Message>
            )}
            <div className="scan-log">
              <Select
                label="Meal"
                items={types}
                value={type}
                onChange={(e) => setType(e.target.value)}
              />
              <Button
                icon={Plus}
                className="primary"
                onClick={save}
                disabled={!meal}
              >
                Add to log
              </Button>
            </div>
            <div className="spread scan-meta">
              <small>{formatDay(date)} · 1 serving</small>
              <button
                type="button"
                className="link"
                disabled={!meal}
                onClick={() => open({ id: "log", m: meal, type })}
              >
                Review &amp; log
              </button>
            </div>
            <div className="photo-portions">
              <h3>Adjust portions</h3>
              {result.items.map((item, i) => (
                <label key={i}>
                  <span>{item.name}</span>
                  <input
                    aria-label={item.name + " (g)"}
                    type="number"
                    min="0"
                    step="any"
                    max="10000"
                    inputMode="decimal"
                    value={portions[i]}
                    onChange={(e) =>
                      setPortions(
                        portions.map((v, j) => (j === i ? e.target.value : v)),
                      )
                    }
                  />
                  g
                </label>
              ))}
            </div>
            <small>
              {String(
                result.notes ||
                  "Check the portions before logging. Set a food to 0 g to leave it out.",
              )}
            </small>
            <Button icon={Camera} onClick={reset}>
              Scan another meal
            </Button>
          </>
        ) : (
          <>
            {image ? (
              <img className="preview" alt="Meal preview" src={image} />
            ) : (
              <div className="scan-idle">
                <ScanLine />
                <div>
                  <h3>Scan a meal</h3>
                  <small>Keep the whole plate in the frame.</small>
                </div>
              </div>
            )}
            <div className="stack" style={{ gap: 10 }}>
              <label className="btn file primary" style={{ justifyContent: "center", minHeight: 54, borderRadius: 16 }}>
                <Camera />
                Scan Meal · Open Camera
                <input
                  aria-label="Scan Meal with camera"
                  disabled={phase !== "idle"}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={choose}
                />
              </label>
              <label className="btn file" style={{ alignSelf: "center", fontSize: 13, padding: "8px 14px" }}>
                <ImagePlus />
                Upload photo instead
                <input
                  aria-label="Upload meal photo"
                  disabled={phase !== "idle"}
                  type="file"
                  accept="image/*"
                  onChange={choose}
                />
              </label>
            </div>
            <Message>
              {error || (phase === "prepare" ? "Preparing photo…" : "")}
            </Message>
            {user ? (
              <>
                <small>
                  Only tap Analyse photo if you’re comfortable sharing this
                  image with Google Gemini. Free-tier images may be used to
                  improve Google’s services.
                </small>
                <Button
                  icon={Sparkles}
                  className="primary"
                  disabled={!image || phase !== "idle"}
                  onClick={scan}
                >
                  Analyse photo
                </Button>
              </>
            ) : (
              <>
                <small>
                  Sign in for Gemini to analyse your photo. Try the sample to
                  see the scan and edit a prefilled meal on this device.
                </small>
                <Button
                  className="primary"
                  icon={Sparkles}
                  onClick={scan}
                  disabled={phase !== "idle"}
                >
                  Try sample portions
                </Button>
                <Button onClick={exit}>Sign in for AI Scan</Button>
              </>
            )}
            <Button onClick={() => open({ id: "log", type: modal.type })}>
              Enter manually
            </Button>
          </>
        )}
      </div>
    </Modal>
  );
}
