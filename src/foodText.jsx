import { useEffect, useRef, useState } from "react";
import { Sparkles, Trash2, ArrowRight, Pencil } from "lucide-react";
import { useApp, Modal, Tabs, Button, Message } from "./ui";
import { estimate, keys, names, round } from "./model";
import {
  checkDetection,
  mealType,
  sampleDescription,
  mealExamples,
} from "./mealText";
import { invoke } from "./cloud";

export function ScanTabs() {
  const { modal, open } = useApp();
  return (
    <Tabs
      items={["Photo", "Text"]}
      value={modal.id === "scan" ? "Photo" : "Text"}
      onChange={(tab) =>
        open({ id: tab === "Photo" ? "scan" : "food-text", type: modal.type })
      }
    />
  );
}
export function TextMeal() {
  const { modal, user, open, exit } = useApp();
  const [description, setDescription] = useState(modal.description ?? "");
  const [data, setData] = useState(modal.data ?? null);
  const [weights, setWeights] = useState(modal.weights ?? []);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef();
  const box = useRef();
  useEffect(() => () => request.current?.abort(), []);
  function edit(value) {
    setDescription(value);
    setData(null);
    setError("");
  }
  async function detect(e) {
    e.preventDefault();
    if (!description.trim() || busy) return;
    setBusy(true);
    setError("");
    request.current = new AbortController();
    try {
      const response = user
        ? await invoke(
            "food-text",
            { description: description.trim() },
            request.current.signal,
          )
        : sampleDescription(description);
      const result = checkDetection(response);
      setWeights(result.items.map((x) => String(x.grams)));
      setData(result);
      box.current?.closest("dialog").scrollTo(0, 0);
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  const grams = weights.map((x) => round(+x));
  const valid =
    !!data &&
    weights.length > 0 &&
    weights.every((w, i) => w !== "" && grams[i] > 0 && grams[i] <= 10000);
  const meal = valid ? estimate(data, grams) : null;
  const tooMuch =
    meal && keys.some((k) => meal[k] > (k === "cal" ? 50000 : 5000));
  function remove(i) {
    if (data.items.length === 1) return edit(description);
    setData({
      ...data,
      items: data.items.filter((_, j) => j !== i),
      mealName: data.items
        .filter((_, j) => j !== i)
        .map((x) => x.name)
        .join(", ")
        .slice(0, 140),
    });
    setWeights(weights.filter((_, j) => j !== i));
  }
  function review() {
    const detectedFoods = data.items.map((x, i) => ({
      name: x.name,
      grams: grams[i],
    }));
    open({
      id: "log",
      detection: { description, data, weights, type: modal.type },
      m: { ...meal, detectedFoods },
      type: modal.type || mealType(description),
    });
  }
  return (
    <Modal title="AI Meal Scan">
      <ScanTabs />
      <div ref={box} className="stack text-meal">
        {!data ? (
          <form onSubmit={detect}>
            <label>
              <span className="text-meal-label">
                <Sparkles /> Describe your meal
              </span>
              <textarea
                rows={4}
                value={description}
                maxLength={1000}
                required
                disabled={busy}
                placeholder={"e.g. " + mealExamples[0]}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
            <small>
              Include portions and how it was cooked for a better estimate.
            </small>
            <div className="meal-examples">
              <b>Try an example</b>
              {mealExamples.map((t) => (
                <button
                  type="button"
                  key={t}
                  disabled={busy}
                  onClick={() => edit(t)}
                >
                  {t}
                  <ArrowRight />
                </button>
              ))}
            </div>
            <small>
              {user
                ? "Only the description goes to Google Gemini when you tap Detect foods. Leave out personal details. Free-tier submissions may be used to improve Google’s services."
                : "Sample mode uses a small food list on this device. Sign in for Gemini to recognise more foods."}
            </small>
            <Message>{error}</Message>
            <Button
              type="submit"
              className="primary"
              icon={Sparkles}
              disabled={busy || !description.trim()}
            >
              {busy ? "Detecting foods…" : "Detect foods"}
            </Button>
            {!user && (
              <Button disabled={busy} onClick={exit}>
                Sign in for Gemini
              </Button>
            )}
          </form>
        ) : (
          <>
            <div className="spread">
              <h3>{data.mealName}</h3>
              <button className="link" onClick={() => edit(description)}>
                <Pencil />
                Edit text
              </button>
            </div>
            <small>
              {user ? "Gemini estimate" : "Sample estimate"} · Check portions
              before logging.
            </small>
            <div className="food-results">
              {data.items.map((x, i) => {
                const item =
                  grams[i] > 0 && grams[i] <= 10000
                    ? estimate({ items: [x] }, [grams[i]])
                    : null;
                return (
                  <div className="portion-row" key={i}>
                    <span>
                      <b>{x.name}</b>
                      <small>
                        {item
                          ? item.cal + " kcal · " + item.protein + " g protein"
                          : "Check grams"}
                      </small>
                    </span>
                    <label>
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0.1"
                        max="10000"
                        step="0.1"
                        aria-label={x.name + " (g)"}
                        value={weights[i]}
                        onChange={(e) =>
                          setWeights(
                            weights.map((v, j) =>
                              j === i ? e.target.value : v,
                            ),
                          )
                        }
                      />
                      g
                    </label>
                    <button
                      className="icon"
                      aria-label={"Remove " + x.name}
                      onClick={() => remove(i)}
                    >
                      <Trash2 />
                    </button>
                  </div>
                );
              })}
            </div>
            {meal && !tooMuch ? (
              <div className="estimate-total" aria-live="polite">
                <div className="spread">
                  <b>Estimated total</b>
                  <b>{meal.cal} kcal</b>
                </div>
                <div>
                  {keys.slice(1).map((k, i) => (
                    <span key={k}>
                      <small>{names[i + 1]}</small>
                      <b>{meal[k]} g</b>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <Message>
                Check the quantities. Each portion needs a weight between 0.1
                and 10,000 g.
              </Message>
            )}
            {data.notes && <small>{String(data.notes)}</small>}
            <Button
              className="primary"
              disabled={!meal || tooMuch}
              onClick={review}
            >
              Review &amp; log <ArrowRight />
            </Button>
          </>
        )}
        <button
          className="link"
          onClick={() => open({ id: "log", type: modal.type })}
        >
          Enter manually
        </button>
      </div>
    </Modal>
  );
}
