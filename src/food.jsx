import { useEffect, useState, useRef, useMemo } from "react";
import {
  Camera,
  Plus,
  Star,
  Copy,
  History,
  Trash2,
  ScanBarcode,
  Sparkles,
  ImagePlus,
  Utensils,
  Shuffle,
  CirclePlus,
  Check,
  ShoppingCart,
  BookOpen,
  Save,
} from "lucide-react";
import { recipes, cookingGuides } from "./catalog";
import {
  useApp,
  Modal,
  DatePicker,
  Button,
  Field,
  Select,
  Message,
  Tabs,
  PageTop,
  SectionTitle,
  Row,
  photo,
  Nutrition,
} from "./ui";
import {
  generatePlan,
  keys,
  names,
  types,
  fromRecipe,
  total,
  groceries,
  delta,
  localDay,
  round,
  matches,
  diets,
  formatDay,
} from "./model";
import { Scan } from "./photoScan";
import { TextMeal } from "./foodText";
import { barcodeProduct, scaleBarcode, validBarcode, portionLabel } from "./barcode";

function foodImage(m) {
  if (/^data:image\/(jpeg|png|webp);base64,/.test(m.photo)) return m.photo;
  const n = m.name.toLowerCase();
  const file = /yogurt|oat/.test(n)
    ? "yogurt"
    : /shake|whey/.test(n)
      ? "shake"
      : /paneer/.test(n)
        ? "paneer"
        : /egg/.test(n)
          ? "eggs"
          : /tofu/.test(n)
            ? "tofu"
            : /bowl|salad/.test(n)
              ? "bowl"
              : /curry|dal|rajma|tarkari/.test(n)
                ? "curry"
                : /rice/.test(n)
                  ? "rice"
                  : null;
  return file ? "./assets/" + file + ".jpg" : null;
}
const same = (a, b) => a.name === b.name && +a.cal === +b.cal;
function Description({ m }) {
  return (
    <>
      {m.name}
      <small>
        {portionLabel(m)} · Protein{" "}
        {round(+m.protein || 0)} g
      </small>
    </>
  );
}
export function MealRows({ compact = false }) {
  const { s, date, open } = useApp(),
    meals = s.meals[date] || [];
  if (!compact)
    return types.map((t, i) => {
      const entries = meals
        .map((m, j) => ({ m, j }))
        .filter(({ m }) => (types.includes(m.type) ? m.type === t : i === 3));
      return (
        <div className="food-group" key={t}>
          <div className="spread">
            <h3>{t === "Snack" ? "Snacks" : t}</h3>
            <span className="inline">
              {Math.round(total(entries.map((x) => x.m)).cal)} kcal
              <button
                aria-label={"Add " + t}
                className="icon link"
                onClick={() => open({ id: "log", type: t })}
              >
                <CirclePlus />
              </button>
            </span>
          </div>
          {entries.map(({ m, j }) => (
            <Row
              key={j}
              icon={Utensils}
              image={foodImage(m)}
              right={<b>{Math.round(m.cal)} kcal</b>}
              onClick={() => open({ id: "edit", m, j })}
            >
              <Description m={m} />
            </Row>
          ))}
          {!entries.length && (
            <button
              className="empty"
              onClick={() => open({ id: "log", type: t })}
            >
              Add a {t.toLowerCase()} entry
            </button>
          )}
        </div>
      );
    });
  return meals.length ? (
    meals.map((m, i) => (
      <Row
        key={i}
        icon={Utensils}
        image={foodImage(m)}
        sub={(m.type || "Meal") + " · " + round(m.protein || 0) + " g protein"}
        right={<b>{Math.round(m.cal)} kcal</b>}
        onClick={() => open({ id: "edit", j: i, m })}
      >
        {m.name}
      </Row>
    ))
  ) : (
    <Button icon={Plus} className="full" onClick={() => open({ id: "log" })}>
      Log your first meal
    </Button>
  );
}
export function Food() {
  const { foodTab, setFoodTab, date, open, s } = useApp();
  const today = localDay();
  const yesterday = delta(date, -1);
  return (
    <>
      <PageTop title="Food">
        <DatePicker />
      </PageTop>
      <Tabs
        items={["Diary", "Meal Plan", "Grocery List"]}
        value={foodTab}
        onChange={setFoodTab}
      />
      {foodTab === "Diary" ? (
        <div className="columns diary-grid">
          <section className="card">
            <div className="spread">
              <h2>Food Diary</h2>
              <div className="inline">
                <button
                  className="icon"
                  aria-label="Favourites"
                  onClick={() => open({ id: "favourites" })}
                >
                  <Star />
                </button>
                <button
                  className="history-button"
                  onClick={() => open({ id: "previous-meals" })}
                >
                  <History /> Previous meals
                </button>
              </div>
            </div>
            <button
              className="describe-meal"
              onClick={() => open({ id: "food-text" })}
            >
              <Sparkles />
              <span>Describe your meal</span>
              <b>AI Text</b>
            </button>
            <MealRows />
            {date < today && !!s.meals[date]?.length && (
              <Button
                className="full copy-today"
                icon={Copy}
                onClick={() =>
                  open({ id: "previous-meals", source: date, target: today })
                }
              >
                Copy to today
              </Button>
            )}
            <div className="pair">
              <Button
                className="primary"
                icon={Plus}
                onClick={() => open({ id: "log" })}
              >
                Add Food
              </Button>
              <Button
                icon={Camera}
                className="primary"
                onClick={() => open({ id: "scan" })}
              >
                AI Scan
              </Button>
            </div>
          </section>
          <div className="stack">
            <section className="card">
              <SectionTitle
                action="Edit Goals"
                onClick={() => open({ id: "goals" })}
              >
                Daily Nutrition
              </SectionTitle>
              <Nutrition />
            </section>
            <section className="card">
              <Row icon={ScanBarcode} onClick={() => open({ id: "barcode" })}>
                Scan barcode
              </Row>
              <Row
                icon={Star}
                color="gold"
                onClick={() => open({ id: "favourites" })}
              >
                Favourites
              </Row>
              {!!s.meals[yesterday]?.length && (
                <Row
                  icon={Copy}
                  color="purple"
                  onClick={() =>
                    open({ id: "previous-meals", source: yesterday, all: true })
                  }
                >
                  {date === today ? "Copy yesterday" : "Copy previous day"}
                </Row>
              )}
              <Row
                icon={BookOpen}
                color="green"
                onClick={() => setFoodTab("Meal Plan")}
              >
                Browse recipes
              </Row>
            </section>
          </div>
        </div>
      ) : (
        <Planner key={date + foodTab} />
      )}
    </>
  );
}
function Planner() {
  const { s, change, date, cfg, open, foodTab, setFoodTab, notify } = useApp();
  const saved = s.dailyPlans.filter((p) => p.date === date).at(-1);
  const [diet, setDiet] = useState(cfg.diet),
    [query, setQuery] = useState(""),
    [high, setHigh] = useState(!!cfg.pcosFriendly);
  const [items, setItems] = useState(
    saved?.items?.filter((x) => recipes[x.i]) || [],
  );
  const [cuisine, setCuisine] = useState("All");
  const pool = recipes
    .map((r, i) => i)
    .filter(
      (i) =>
        matches(recipes[i], diet) &&
        (!high || (recipes[i][3][4] >= 5 && recipes[i][3][1] >= 15)) &&
        (cuisine === "All" || recipes[i][5] === cuisine),
    );
  const list = groceries(items);
  function generate() {
    setItems(generatePlan(pool, cfg));
  }
  const sums = total(items.map(fromRecipe));
  const setItem = (j, updates) =>
    setItems(items.map((v, i) => (j === i ? { ...v, ...updates } : v)));
  function savePlan() {
    change((d) => {
      d.dailyPlans.push({ date, items });
    }, "Meal plan saved");
  }
  if (foodTab === "Grocery List")
    return (
      <section className="card medium">
        <SectionTitle
          icon={ShoppingCart}
          action="Meal Plan"
          onClick={() => setFoodTab("Meal Plan")}
        >
          Grocery List
        </SectionTitle>
        {list.length ? (
          <>
            <p>From the saved plan for {formatDay(date)}</p>
            {list.map(([name, g]) => (
              <label className="check list" key={name}>
                <input
                  type="checkbox"
                  checked={!!s.groceries[date]?.[name]}
                  onChange={(e) =>
                    change((d) => {
                      (d.groceries[date] ??= {})[name] = e.target.checked;
                    })
                  }
                />
                <span className="grow">{name}</span>
                {g} g
              </label>
            ))}
            <Button
              onClick={() =>
                change((d) => {
                  d.groceries[date] = {};
                })
              }
            >
              Uncheck all
            </Button>
          </>
        ) : (
          <p>Save a meal plan for this date to build a shopping list.</p>
        )}
      </section>
    );
  return (
    <div className="columns">
      <section className="card stack">
        <h2>Meal Planner</h2>
        <div className="pair">
          <Select
            label="Diet"
            items={diets}
            value={diet}
            onChange={(e) => setDiet(e.target.value)}
          />
          <Select
            label="Cuisine"
            items={["All", ...new Set(recipes.map((r) => r[5]))]}
            value={cuisine}
            onChange={(e) => setCuisine(e.target.value)}
          />
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={high}
            onChange={(e) => setHigh(e.target.checked)}
          />
          15+ g protein &amp; 5+ g fibre per serving
        </label>
        <Button
          className="primary"
          icon={Shuffle}
          disabled={!pool.length}
          onClick={generate}
        >
          Generate day plan
        </Button>
        {items.map(({ i, t, q }, j) => (
          <div key={j} className="plan-entry">
            <Select
              label={t}
              value={recipes[i][0]}
              items={[...new Set([i, ...pool])].map((k) => recipes[k][0])}
              onChange={(e) =>
                setItem(j, {
                  i: recipes.findIndex((r) => r[0] === e.target.value),
                })
              }
            />
            <Select
              label="Servings"
              items={Array.from({ length: 20 }, (_, k) => (k + 1) / 4)}
              value={q}
              onChange={(e) => setItem(j, { q: +e.target.value })}
            />
            <button
              className="icon"
              aria-label={"Remove " + t}
              onClick={() => setItems(items.filter((_, k) => k !== j))}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        {!!items.length && (
          <>
            <b>
              {Math.round(sums.cal)} / {cfg.cal} kcal ·{" "}
              {Math.round(sums.protein)} g protein
            </b>
            <div className="pair">
              <Button icon={Save} onClick={savePlan}>
                Save plan
              </Button>
              <Button
                icon={Plus}
                onClick={() => {
                  if (
                    confirm("Log " + items.length + " meals for " + date + "?")
                  ) {
                    change((d) => {
                      (d.meals[date] ??= []).push(...items.map(fromRecipe));
                    }, "Meals logged");
                    setFoodTab("Diary");
                  }
                }}
              >
                Log plan
              </Button>
            </div>
            <Button
              onClick={() => {
                savePlan();
                setFoodTab("Grocery List");
              }}
            >
              Save &amp; view grocery list
            </Button>
          </>
        )}
        <p>
          Plans use your calorie, protein and fibre goals. Regenerate to apply
          changed filters. Check labels for allergens. Nutrition values are
          estimates.
        </p>
        {s.dailyPlans.length > 0 && (
          <details>
            <summary>Previous plans</summary>
            {s.dailyPlans
              .slice()
              .reverse()
              .map((p, i) => (
                <Row
                  key={i}
                  sub={p.items.map((x) => recipes[x.i]?.[0]).join(", ")}
                  onClick={() => setItems(p.items.filter((x) => recipes[x.i]))}
                >
                  {p.date}
                </Row>
              ))}
          </details>
        )}
      </section>
      <section className="card">
        <SectionTitle icon={BookOpen}>Recipes</SectionTitle>
        <Field
          type="search"
          aria-label="Find recipes"
          placeholder="Find a recipe"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {pool
          .filter((i) =>
            recipes[i][0].toLowerCase().includes(query.toLowerCase()),
          )
          .map((i) => (
            <Row
              image={foodImage(fromRecipe({ i }))}
              icon={Utensils}
              key={i}
              sub={
                Math.round(recipes[i][3][0]) +
                " kcal · " +
                recipes[i][5] +
                " · " +
                cookingGuides[i][0] +
                " min"
              }
              onClick={() =>
                open({
                  id: "recipe",
                  i,
                  add: (item) => setItems([...items, item]),
                })
              }
            >
              {recipes[i][0]}
            </Row>
          ))}
        {!pool.length && <p>No recipes match those filters.</p>}
      </section>
    </div>
  );
}
function Recipe() {
  const {
      open,
      modal: { i, add },
      dismiss,
    } = useApp(),
    r = recipes[i],
    [q, setQ] = useState(1),
    [t, setT] = useState(r[6][0]);
  const m = fromRecipe({ i, q, t });
  return (
    <Modal title={r[0]}>
      <div className="stack">
        <div className="pair">
          <Select
            label="Meal"
            items={types}
            value={t}
            onChange={(e) => setT(e.target.value)}
          />
          <Select
            label="Servings"
            items={Array.from({ length: 20 }, (_, j) => (j + 1) / 4)}
            value={q}
            onChange={(e) => setQ(+e.target.value)}
          />
        </div>
        <b>
          {m.cal} kcal · {m.protein} g protein · {cookingGuides[i][0]} min
        </b>
        <div>
          {r[2].map(([k, v]) => (
            <p key={k} className="spread">
              {k}
              <b>{round(v * q)} g</b>
            </p>
          ))}
        </div>
        <ol>
          {cookingGuides[i][1].split("|").map((step, j) => (
            <li key={j}>{step}</li>
          ))}
        </ol>
        <div className="pair">
          <Button
            onClick={() => {
              add({ i, t, q });
              dismiss();
            }}
          >
            Add to plan
          </Button>
          <Button className="primary" onClick={() => open({ id: "log", m })}>
            Log food
          </Button>
        </div>
      </div>
    </Modal>
  );
}
function MealEditor() {
  const {
    modal: { m = {}, j, type, detection },
    open,
    s,
    date,
    change,
    dismiss,
  } = useApp();
  const edit = j != null,
    fav = s.studioFavourites.some((x) => same(x, m));
  const measured = !!m.barcode && !m.supplementId;
  const initialAmount = measured ? (m.barcodeQuantity || (m.servings || 1) * 100) : (m.servings || 1);
  const [unit, setUnit] = useState(m.barcodeUnit === "mL" ? "mL" : "g");
  const [pic, setPic] = useState(m.photo || ""),
    [error, setError] = useState(""),
    [portion, setPortion] = useState(initialAmount);
  const [values, setValues] = useState(
    Object.fromEntries(keys.map((k) => [k, m[k] ?? ""])),
  );
  const [base, setBase] = useState(measured && m.barcodeBase ? m.barcodeBase : values);
  const [size, setSize] = useState(measured && m.barcodeBase ? 100 : initialAmount);
  function scale(q) {
    setPortion(q);
    if (q > 0)
      setValues(
        Object.fromEntries(
          keys.map((k) => [
            k,
            base[k] === "" ? "" : round((base[k] * q) / size),
          ]),
        ),
      );
  }
  function save(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.target));
    const meal = {
      ...m,
      ...fields,
      name: fields.name.trim(),
      photo: pic,
      servings: measured ? +portion / 100 : +portion,
      ...(measured ? { barcodeQuantity: +portion, barcodeUnit: unit, barcodeBase: Object.fromEntries(keys.map(k => [k, base[k] === "" ? "" : Number(base[k]) * 100 / size])) } : {}),
    };
    if (!edit) delete meal.supplementId;
    if (!meal.name) return setError("Enter a food name.");
    keys.forEach((k) => (meal[k] = +values[k]));
    change(
      (d) => {
        const list = (d.meals[date] ??= []);
        if (edit) list[j] = meal;
        else list.push(meal);
        if (fields.favourite) {
          delete meal.favourite;
          if (!d.studioFavourites.some((x) => same(x, meal)))
            d.studioFavourites.push({ ...meal });
        }
      },
      edit ? "Meal updated" : "Food logged",
    );
    dismiss();
  }
  return (
    <Modal title={edit ? "Edit food" : "Log Food"}>
      {detection && (
        <button
          className="link"
          onClick={() => open({ id: "food-text", ...detection })}
        >
          Adjust detected portions
        </button>
      )}
      {!edit && !detection && (
        <div className="mini-actions log-actions">
          {[
            [Sparkles, "AI Text", "food-text"],
            [Camera, "AI Scan", "scan"],
            [ScanBarcode, "Barcode", "barcode"],
            [Star, "Favourites", "favourites"],
            [History, "Previous meals", "previous-meals"],
          ].map(([Icon, label, id]) => (
            <Button key={id} icon={Icon} onClick={() => open({ id, type })}>
              {label}
            </Button>
          ))}
        </div>
      )}
      <form onSubmit={save}>
        <Field
          label="Food name"
          name="name"
          placeholder="e.g. Greek yogurt"
          defaultValue={measured ? (m.name || "").replace(/\s*\(100 g\/ml\)$/i, "") : m.name}
          required
          maxLength={140}
        />
        {Array.isArray(m.detectedFoods) && (
          <small>
            {m.detectedFoods
              .map(
                (x) => x.name + " · " + round(x.grams * (portion || 0)) + " g",
              )
              .join("  /  ")}
          </small>
        )}
        <div className="pair">
          <Select
            label="Meal"
            items={types}
            name="type"
            defaultValue={type || m.type || "Snack"}
          />
          {measured ? (
            <Field label="Amount consumed" type="number" min=".1" max="10000" step="any" required value={portion} onChange={(e) => scale(e.target.value)} />
          ) : (
            <Field label="Servings" type="number" min=".01" max="100" step="any" required value={portion} onChange={(e) => scale(e.target.value)} />
          )}
        </div>
        {measured && (
          <Select label="Unit" items={["g", "mL"]} value={unit} onChange={(e) => setUnit(e.target.value)} />
        )}
        <small>
          {measured ? `Total for ${portion || 0} ${unit} · Automatically scaled from the nutrition label. Choose the unit printed on the label; no density conversion is applied.` : `Total for ${portion} serving(s) · ${formatDay(date)}`}
        </small>
        {measured && keys.some(k => values[k] === "") && <Message>Some nutrition values are unavailable. Check the package label and fill in missing values before logging.</Message>}
        <div className="pair">
          {keys.map((k, i) => (
            <Field
              key={k}
              label={names[i] + (i ? " (g)" : " (kcal)")}
              min="0"
              max={i ? 5000 : 50000}
              step="any"
              type="number"
              required={!i || (measured && i < 4)}
              placeholder={measured ? "Not available" : "0"}
              value={values[k]}
              onChange={(e) => {
                const next = { ...values, [k]: e.target.value };
                setValues(next);
                setBase(next);
                setSize(+portion || 1);
              }}
            />
          ))}
        </div>
        {pic ? (
          <div className="inline">
            <img className="thumb" src={pic} alt="Meal" />
            <button type="button" onClick={() => setPic("")}>
              Remove photo
            </button>
          </div>
        ) : (
          <label className="file link">
            <ImagePlus />
            Attach photo
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                try {
                  setPic(await photo(e.target.files[0], 480));
                } catch (err) {
                  setError(err.message);
                }
              }}
            />
          </label>
        )}
        {!fav ? (
          <label className="check">
            <input name="favourite" type="checkbox" />
            Save as favourite
          </label>
        ) : (
          <button
            type="button"
            className="link"
            onClick={() =>
              change((d) => {
                d.studioFavourites = d.studioFavourites.filter(
                  (x) => !same(x, m),
                );
              })
            }
          >
            Remove from favourites
          </button>
        )}
        <Message>{error}</Message>
        <Button className="primary" type="submit">
          {edit ? "Save changes" : "Add to diary"}
        </Button>
        {edit && (
          <Button
            className="danger"
            icon={Trash2}
            onClick={() => {
              if (confirm("Remove this food from your diary?")) {
                change((d) => {
                  d.meals[date].splice(j, 1);
                }, "Entry removed");
                dismiss();
              }
            }}
          >
            Delete entry
          </Button>
        )}
      </form>
    </Modal>
  );
}
export function Barcode({ onProduct }) {
  const [code, setCode] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [camera, setCamera] = useState(false),
    [cameraStatus, setCameraStatus] = useState("");
  const video = useRef(null), activeRequest = useRef(null);
  useEffect(() => () => activeRequest.current?.abort(), []);
  async function lookup(raw = code) {
    const value = String(raw).trim();
    if (!validBarcode(value)) return setError("Enter a valid 8, 12, 13 or 14-digit barcode.");
    if (activeRequest.current) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    const timer = setTimeout(() => controller.abort(), 15000);
    setBusy(true);
    setError("");
    setCamera(false);
    try {
      const response = await fetch(
        "https://world.openfoodfacts.org/api/v2/product/" + value +
        ".json?fields=product_name,nutriments,image_front_small_url,product_quantity_unit,quantity,serving_size",
        { signal: controller.signal },
      );
      if (response.status === 404) throw Error("Product not found. Check the barcode or enter manually.");
      if (!response.ok) throw Error("Product database unavailable. Try again or enter the label manually.");
      const data = await response.json();
      if (data.status === 0) throw Error("Product not found. Check the barcode or enter manually.");
      onProduct(barcodeProduct(value, data.product));
    } catch (e) {
      setError(e.name === "AbortError" ? "Lookup timed out. Try again or enter manually." : e.message);
    } finally {
      clearTimeout(timer);
      if (activeRequest.current === controller) activeRequest.current = null;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!camera) return;
    let stopped = false, controls, matched = false;
    setCameraStatus("Opening camera…");
    const stopTracks = () => video.current?.srcObject?.getTracks().forEach(track => track.stop());
    const hide = () => { if (document.hidden) setCamera(false); };
    document.addEventListener("visibilitychange", hide);
    import("@zxing/browser")
      .then(async ({ BrowserMultiFormatOneDReader }) => {
        if (stopped || !video.current) return;
        controls = await new BrowserMultiFormatOneDReader().decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
          video.current,
          (result, err, ctrl) => {
            if (stopped || matched || !result) return;
            const detected = result.getText().trim();
            if (!validBarcode(detected)) return;
            matched = true;
            setCode(detected);
            ctrl?.stop();
            stopTracks();
            setCamera(false);
            lookup(detected);
          },
        );
        if (stopped || matched) controls.stop();
        else setCameraStatus("Hold the barcode steady inside the frame.");
      })
      .catch(() => {
        if (stopped) return;
        stopTracks();
        setError("Camera unavailable. Allow camera access or enter the barcode below.");
        setCamera(false);
      });
    return () => {
      stopped = true;
      controls?.stop();
      stopTracks();
      document.removeEventListener("visibilitychange", hide);
    };
  }, [camera]);
  return (
    <div className="stack">
      {camera && (
        <div className="barcode-camera">
          <video muted autoPlay playsInline ref={video} className="preview" />
          <div className="barcode-guide" aria-hidden="true" />
        </div>
      )}
      {camera && <small role="status">{cameraStatus}</small>}
      <Button className="primary" icon={ScanBarcode} disabled={busy} onClick={() => { setError(""); setCamera(!camera); }}>
        {camera ? "Stop camera" : "Scan with camera"}
      </Button>
      <Field
        label="Product barcode"
        inputMode="numeric"
        maxLength={14}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
      />
      <Button disabled={busy} onClick={() => lookup()}>
        {busy ? "Looking up…" : "Find product"}
      </Button>
      <Message>{error}</Message>
      <small>Open Food Facts · Verify nutrition against your package label.</small>
    </div>
  );
}
export function FoodDialog() {
  const { modal, open, s, change } = useApp(),
    { id, type } = modal;
  if (id === "log" || id === "edit") return <MealEditor />;
  if (id === "scan") return <Scan />;
  if (id === "food-text") return <TextMeal />;
  if (id === "recipe") return <Recipe />;
  if (id === "barcode")
    return (
      <Modal title="Barcode lookup">
        <Barcode
          onProduct={(m) =>
            open({ id: "log", m, type })
          }
        />
        <Button className="full" onClick={() => open({ id: "log", type })}>
          Enter manually
        </Button>
      </Modal>
    );
  if (id === "previous-meals") return <PreviousMeals />;
  return (
    <Modal title="Favourites">
      {s.studioFavourites.length ? (
        s.studioFavourites.map((m, i) => (
          <div key={i} className="inline">
            <Row
              icon={Star}
              image={foodImage(m)}
              sub={m.cal + " kcal"}
              onClick={() => open({ id: "log", m, type })}
            >
              {m.name}
            </Row>
            <button
              className="icon"
              aria-label="Remove favourite"
              onClick={() =>
                change((d) => {
                  d.studioFavourites.splice(i, 1);
                })
              }
            >
              <Trash2 />
            </button>
          </div>
        ))
      ) : (
        <p>Choose “Save as favourite” when you log or edit food.</p>
      )}
    </Modal>
  );
}

function PreviousMeals() {
  const { s, date, setDate, modal, change, dismiss } = useApp();
  const target = modal.target || date;
  const today = localDay();
  const days = useMemo(() => {
    const yesterday = delta(today, -1);
    const year = today.slice(0, 4);
    const short = new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
    const full = new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return Object.keys(s.meals)
      .filter(
        (day) =>
          day < target &&
          s.meals[day].length &&
          /^\d{4}-\d{2}-\d{2}$/.test(day) &&
          Number.isFinite(Date.parse(day)),
      )
      .sort()
      .reverse()
      .map((day) => {
        const label =
          day === yesterday ? "Yesterday" : day === today ? "Today" : null;
        return {
          day,
          label: label
            ? label + " · " + formatDay(day, { day: "numeric", month: "short" })
            : (day.startsWith(year) ? short : full).format(
                new Date(day + "T12:00"),
              ),
        };
      });
  }, [target, today, s.meals]);
  const [source, setSource] = useState(modal.source || days[0]?.day);
  const entries = s.meals[source] || [];
  const [selected, setSelected] = useState(() =>
    modal.all ? entries.map((_, i) => i) : [],
  );
  const [category, setCategory] = useState(modal.type || "");
  const submitted = useRef(false);
  const when = (day) =>
    formatDay(day, {
      day: "numeric",
      month: "short",
      ...(day.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}),
    });
  const destination = target === today ? "today" : when(target);
  const chosen = entries.filter((_, i) => selected.includes(i));
  const all = chosen.length === entries.length;
  const totals = total(chosen);
  const duplicates = chosen.some((entry) =>
    s.meals[target]?.some(
      (current) =>
        same(current, entry) && current.type === (category || entry.type),
    ),
  );

  function add() {
    if (submitted.current || !chosen.length || source >= target) return;
    submitted.current = true;
    const copies = structuredClone(chosen);
    for (const meal of copies) {
      // Logging the food again must not mark an earlier supplement as taken.
      delete meal.supplementId;
      if (category) meal.type = category;
    }
    change(
      (d) => {
        (d.meals[target] ??= []).push(...copies);
      },
      copies.length +
        (copies.length === 1 ? " entry" : " entries") +
        " added to " +
        destination,
    );
    if (date !== target) setDate(target);
    dismiss();
  }
  return (
    <Modal title="Previous meals">
      {!days.length ? (
        <div className="stack">
          <p>
            No meals logged before {when(target)}. Once you log food, you can
            reuse it on later days.
          </p>
          <Button onClick={dismiss}>Back to diary</Button>
        </div>
      ) : (
        <div className="meal-history">
          <div className="history-options">
            <label>
              From
              <select
                aria-label="Previous date"
                value={source}
                onChange={(e) => {
                  setSource(e.target.value);
                  setSelected([]);
                }}
              >
                {days.map(({ day, label }) => (
                  <option value={day} key={day}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Log as
              <select
                aria-label="Log as"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Keep original</option>
                {types.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="spread history-heading">
            <b>
              {entries.length} {entries.length === 1 ? "entry" : "entries"}
            </b>
            <button
              type="button"
              className="link"
              onClick={() => setSelected(all ? [] : entries.map((_, i) => i))}
            >
              {all ? "Clear all" : "Select all"}
            </button>
          </div>
          <div className="history-entries" key={source}>
            {entries.map((meal, i) => {
              const image = foodImage(meal);
              return (
                <label className="history-entry" key={i}>
                  <input
                    type="checkbox"
                    checked={selected.includes(i)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setSelected((prior) =>
                        checked ? [...prior, i] : prior.filter((j) => j !== i),
                      );
                    }}
                  />
                  {image ? (
                    <img className="thumb" src={image} alt="" />
                  ) : (
                    <span className="tile">
                      <Utensils />
                    </span>
                  )}
                  <span className="grow">
                    <b>{meal.name}</b>
                    <small>
                      {types.includes(meal.type) ? meal.type : "Snack"} ·{" "}
                      {portionLabel(meal)}
                    </small>
                  </span>
                  <span className="history-cal">
                    {round(+meal.cal || 0)} kcal
                  </span>
                </label>
              );
            })}
          </div>
          <div className="history-save">
            <div className="spread" aria-live="polite">
              <b>{chosen.length} selected</b>
              <small>
                {totals.cal} kcal · {totals.protein} g protein
              </small>
            </div>
            {duplicates && (
              <small className="history-match">
                A matching meal is already logged for {destination}. Adding it
                again creates a separate entry.
              </small>
            )}
            <Button
              className="primary full"
              icon={Plus}
              onClick={add}
              disabled={!chosen.length}
            >
              {modal.all && source === modal.source && target === today
                ? "Copy meals"
                : "Add to " + destination}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
