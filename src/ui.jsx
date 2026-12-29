import { createContext, useContext, useEffect, useRef } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  X,
  UserRound,
} from "lucide-react";
import {
  localDay,
  delta,
  formatDay,
  keys,
  names,
  total,
  number,
} from "./model";
export const Context = createContext(null);
export const useApp = () => useContext(Context);
export const Brand = () => (
  <div className="brand">
    <span className="emblem" />
    <div>
      Nutri<span>Prep</span>
    </div>
  </div>
);
export const Robot = () => <span className="robot" aria-hidden="true" />;
export function Avatar() {
  const { user, cfg } = useApp();
  return (
    <span className="avatar">
      {cfg.avatar?.startsWith("data:image/jpeg;") ? (
        <img src={cfg.avatar} alt="" />
      ) : !user ? (
        <img src="./assets/profile.jpg" alt="" />
      ) : (
        <UserRound />
      )}
    </span>
  );
}
export function Button({ icon: Icon, children, className = "", ...props }) {
  return (
    <button type="button" className={"btn " + className} {...props}>
      {Icon && <Icon />}
      {children}
    </button>
  );
}
export function Row({
  icon: Icon,
  children,
  sub,
  onClick,
  right,
  color = "blue",
  image,
}) {
  return (
    <button type="button" className="row" onClick={onClick}>
      {image ? (
        <img loading="lazy" className="thumb" alt="" src={image} />
      ) : (
        Icon && (
          <span className={"tile " + color}>
            <Icon />
          </span>
        )
      )}
      <span className="grow">
        <b>{children}</b>
        {sub && <small>{sub}</small>}
      </span>
      {right}
      <ChevronRight className="arrow" />
    </button>
  );
}
export function Modal({ title, children, close, wide }) {
  const { dismiss } = useApp() || {},
    ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      className={wide ? "wide" : ""}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        (close || dismiss)();
      }}
      onClick={(e) => {
        if (e.target === ref.current) (close || dismiss)();
      }}
      aria-label={title}
    >
      <div className="dialog-inner">
        <div className="spread dialog-title">
          <h2>{title}</h2>
          <button
            className="icon"
            aria-label="Close"
            onClick={close || dismiss}
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Tabs({ items, value, onChange }) {
  return (
    <div className="tabs">
      {items.map((i) => (
        <button key={i} aria-pressed={i === value} onClick={() => onChange(i)}>
          {i}
        </button>
      ))}
    </div>
  );
}
export function DatePicker() {
  const { date, setDate } = useApp();
  return (
    <div className="date-bar">
      <button
        aria-label="Previous day"
        onClick={() => setDate(delta(date, -1))}
      >
        <ChevronLeft />
      </button>
      <label>
        <CalendarDays />
        <span>
          {date === localDay() ? "Today, " : ""}
          {formatDay(
            date,
            date === localDay()
              ? { day: "numeric", month: "short" }
              : undefined,
          )}
        </span>
        <input
          type="date"
          aria-label="Diary date"
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          onClick={(e) => {
            // Embedded previews may only allow the native input to handle the tap.
            try {
              e.currentTarget.showPicker?.();
            } catch {}
          }}
        />
      </label>
      <button aria-label="Next day" onClick={() => setDate(delta(date, 1))}>
        <ChevronRight />
      </button>
    </div>
  );
}
export function Select({ label, items, ...props }) {
  return (
    <label>
      {label}
      <select {...props}>
        {items.map((i) => (
          <option key={i}>{i}</option>
        ))}
      </select>
    </label>
  );
}
export function Field({ label, ...props }) {
  return (
    <label>
      {label}
      <input {...props} />
    </label>
  );
}
export function PageTop({ title, children }) {
  return (
    <div className="spread page-top">
      <h1>{title}</h1>
      {children}
    </div>
  );
}
export function SectionTitle({ children, action, onClick, icon: Icon }) {
  return (
    <div className="spread section-title">
      <h2>
        {Icon && <Icon />}
        {children}
      </h2>
      {action && (
        <button className="link" onClick={onClick}>
          {action}
          <ChevronRight />
        </button>
      )}
    </div>
  );
}
export function Message({ children }) {
  return children ? (
    <p role="status" className="message">
      {children}
    </p>
  ) : null;
}
export function Meter({ value, max, className }) {
  return (
    <div className={"meter " + className}>
      <span
        style={{ width: Math.min(100, Math.max(0, (value / max) * 100)) + "%" }}
      />
    </div>
  );
}
export function Nutrition() {
  const { s, date, cfg } = useApp(),
    v = total(s.meals[date]),
    pct = Math.min(1, v.cal / cfg.cal);
  return (
    <div className="nutrition">
      <div className="ring">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <defs>
            <linearGradient id="arc" x1="0" y1="0" x2="0.6" y2="1">
              <stop stopColor="#047fff" />
              <stop offset=".56" stopColor="#00baff" />
              <stop offset="1" stopColor="#19efff" />
            </linearGradient>
          </defs>
          <circle
            cx="100"
            cy="100"
            r="91"
            fill="none"
            stroke="#1e3b55"
            strokeWidth="13"
          />
          {pct > 0 && (
            <circle
              cx="100"
              cy="100"
              r="91"
              transform="rotate(-90 100 100)"
              fill="none"
              pathLength="100"
              stroke="url(#arc)"
              strokeWidth="13"
              strokeDasharray={pct * 100 + " 100"}
              strokeLinecap="round"
            />
          )}
        </svg>
        <div>
          <strong>{number(v.cal)}</strong>
          <small>/ {number(cfg.cal)} kcal</small>
        </div>
      </div>
      <div className="macros">
        {keys.slice(1).map((k, i) => (
          <div key={k} className={k}>
            <div className="spread">
              <b>{names[i + 1]}</b>
              <span>
                <b>{Math.round(v[k])}</b> / {cfg[k]} g
              </span>
            </div>
            <Meter value={v[k]} max={cfg[k]} />
          </div>
        ))}
      </div>
    </div>
  );
}
export async function photo(file, width = 1200) {
  if (!file || file.size > 20000000)
    throw Error("Choose an image under 20 MB.");
  // Older iOS/WebKit versions and some camera formats cannot use
  // createImageBitmap. Fall back to the browser's native image decoder.
  let source, objectURL;
  try {
    if (typeof createImageBitmap === "function") {
      try {
        source = await createImageBitmap(file);
      } catch {
        // Try HTMLImageElement below.
      }
    }
    if (!source) {
      objectURL = URL.createObjectURL(file);
      source = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = objectURL;
      });
    }
    const w = source.naturalWidth || source.width;
    const h = source.naturalHeight || source.height;
    if (!w || !h) throw Error("Empty image");
    const ratio = Math.min(1, width / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * ratio));
    c.height = Math.max(1, Math.round(h * ratio));
    c.getContext("2d").drawImage(source, 0, 0, c.width, c.height);
    const jpeg = c.toDataURL("image/jpeg", 0.78);
    if (!jpeg.startsWith("data:image/jpeg;base64,")) throw Error("Invalid image");
    return jpeg;
  } catch {
    throw Error("Unable to read photo. Try a JPEG or PNG.");
  } finally {
    source?.close?.();
    if (objectURL) URL.revokeObjectURL(objectURL);
  }
}
export function download(name, data, type = "application/json") {
  if (window.NP_NATIVE === "android")
    return window.NutriPrepFiles.save(name, data);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export function exportData(s) {
  download("nutriprep-" + localDay() + ".json", JSON.stringify(s));
}
export function calendar(title, date, time, weekly) {
  const start = date.replaceAll("-", "") + "T" + time.replace(":", "") + "00";
  const rules = weekly
    ? "WEEKLY;BYDAY=" +
      weekly.map((i) => ["MO", "TU", "WE", "TH", "FR", "SA", "SU"][i]).join(",")
    : "DAILY";
  download(
    "nutriprep.ics",
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//NutriPrep//Studio//EN",
      "BEGIN:VEVENT",
      "UID:" + crypto.randomUUID() + "@nutriprep",
      "DTSTAMP:" +
        new Date().toISOString().replace(/[-:]/g, "").split(".")[0] +
        "Z",
      "DTSTART:" + start,
      "RRULE:FREQ=" + rules,
      "SUMMARY:" + title,
      "BEGIN:VALARM",
      "TRIGGER:PT0M",
      "ACTION:DISPLAY",
      "DESCRIPTION:" + title,
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n"),
    "text/calendar",
  );
}
