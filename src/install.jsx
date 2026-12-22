import { createContext, useContext, useEffect, useState } from "react";
import {
  Download,
  Share,
  SquarePlus,
  Check,
  EllipsisVertical,
  Copy,
  Smartphone,
  MonitorDown,
  Compass,
} from "lucide-react";
import { Modal, Button, Row, Tabs } from "./ui";

const Install = createContext(null);
const ios =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const platform = ios
  ? "iPhone"
  : /Android/.test(navigator.userAgent)
    ? "Android"
    : "Desktop";
const display = matchMedia("(display-mode: standalone)");
const standalone = () =>
  !!(window.NP_NATIVE || navigator.standalone || display.matches);
const requested = () =>
  new URLSearchParams(location.search).get("view") === "install";
const link = new URL("./?view=install", location.href).href;

export function InstallProvider({ children }) {
  const [show, setShow] = useState(() => requested() && !standalone());
  const [installed, setInstalled] = useState(standalone);
  const [offer, setOffer] = useState(null);
  useEffect(() => {
    function ready(e) {
      if (standalone() || platform === "iPhone") return;
      e.preventDefault();
      setOffer(e);
    }
    function complete() {
      setInstalled(true);
      setOffer(null);
    }
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", complete);
    display.addEventListener?.("change", sync);
    function sync() {
      setInstalled(standalone());
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", complete);
      display.removeEventListener?.("change", sync);
    };
  }, []);
  function close() {
    if (requested()) {
      const url = new URL(location.href);
      url.searchParams.delete("view");
      history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    setShow(false);
  }
  return (
    <Install.Provider value={installed ? null : () => setShow(true)}>
      {children}
      {show && (
        <InstallSheet
          offer={offer}
          clear={() => setOffer(null)}
          installed={installed}
          close={close}
        />
      )}
    </Install.Provider>
  );
}

export function InstallLink({ placement }) {
  const open = useContext(Install);
  if (!open) return null;
  if (placement === "profile")
    return (
      <Row
        icon={Smartphone}
        color="cyan"
        sub="Add to your Home Screen"
        onClick={open}
      >
        Install NutriPrep
      </Row>
    );
  if (placement === "auth")
    return (
      <Button icon={Download} onClick={open}>
        Install NutriPrep
      </Button>
    );
  return (
    <button
      className="install-chip"
      aria-label="Install NutriPrep"
      onClick={open}
    >
      <Download />
      Install
    </button>
  );
}

function InstallSheet({ offer, clear, installed, close }) {
  const [target, setTarget] = useState(platform);
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState("");
  const [busy, setBusy] = useState(false);
  const android = target === "Android";
  const apple = target === "iPhone";
  const canPrompt = !!offer && platform === target && !apple;
  async function ask() {
    if (!canPrompt || busy) return;
    setBusy(true);
    try {
      await offer.prompt();
      const choice = await offer.userChoice;
      setMessage(
        choice.outcome === "accepted"
          ? "Installation requested. Follow the prompts on this device."
          : "You can install later from your browser menu.",
      );
    } catch {
      setMessage("Use the steps below to install from your browser.");
    } finally {
      clear();
      setBusy(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("yes");
    } catch {
      setCopied("manual");
    }
  }
  const steps = apple
    ? [
        [
          Compass,
          <>
            Open NutriPrep in <b>Safari</b> on your iPhone.
          </>,
        ],
        [
          Share,
          <>
            Tap <b>Share</b>, then <b>Add to Home Screen</b>. If needed, open
            the ••• menu first.
          </>,
        ],
        [
          SquarePlus,
          <>
            Keep <b>Open as Web App</b> on if shown, then tap <b>Add</b>.
          </>,
        ],
      ]
    : android
      ? [
          [
            Smartphone,
            <>
              Open NutriPrep in <b>Chrome</b> on Android.
            </>,
          ],
          [
            EllipsisVertical,
            <>
              Tap <b>⋮</b> and choose <b>Add to Home screen</b> or{" "}
              <b>Install app</b>.
            </>,
          ],
          [
            SquarePlus,
            <>
              Confirm <b>Install</b> or <b>Add</b>.
            </>,
          ],
        ]
      : [
          [
            MonitorDown,
            <>
              Open NutriPrep in <b>Chrome</b> or <b>Edge</b>. Use the install
              icon in the address bar or the browser’s apps menu.
            </>,
          ],
          [
            Compass,
            <>
              In Safari on Mac, choose <b>File → Add to Dock</b>.
            </>,
          ],
        ];
  return (
    <Modal title="Install NutriPrep" close={close}>
      <div className="stack install-sheet">
        <div className="install-brand">
          <img src="./assets/icon-192.png" alt="" width="60" height="60" />
          <div>
            <strong>
              Nutri<span>Prep</span>
            </strong>
            <small>AI Fitness &amp; Nutrition</small>
          </div>
        </div>
        {installed ? (
          <>
            <p role="status">NutriPrep is installed on this device.</p>
            <Button className="primary" icon={Check} onClick={close}>
              Done
            </Button>
          </>
        ) : (
          <>
            <Tabs
              items={["iPhone", "Android", "Desktop"]}
              value={target}
              onChange={(t) => {
                setTarget(t);
                setCopied("");
              }}
            />
            {canPrompt && (
              <Button
                icon={Download}
                className="primary"
                onClick={ask}
                disabled={busy}
              >
                Install on this device
              </Button>
            )}
            {target === platform && message && (
              <small role="status">{message}</small>
            )}
            <ol className="install-steps">
              {steps.map(([Icon, text], i) => (
                <li key={i}>
                  <span>
                    <Icon aria-hidden="true" />
                  </span>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
            {android && window.NP_APK_SIZE > 0 && (
              <div className="apk-choice">
                <a
                  href="./NutriPrep-Android.apk"
                  className="btn primary"
                  download="NutriPrep-Android.apk"
                >
                  <Download />
                  Download Android APK ·{" "}
                  {Math.ceil(window.NP_APK_SIZE / 1048576)} MB
                </a>
                <small>
                  Optional test build with a step counter widget. Android 8 or
                  later. Open the downloaded file on your phone to install.
                </small>
              </div>
            )}
            <Button icon={copied === "yes" ? Check : Copy} onClick={copy}>
              {copied === "yes" ? "Install link copied" : "Copy install link"}
            </Button>
            {copied === "manual" && (
              <input
                aria-label="Install link"
                readOnly
                value={link}
                onFocus={(e) => e.target.select()}
              />
            )}
            <small>
              {window.NP_PREVIEW
                ? "This private preview may ask you to sign in to ChatGPT. "
                : ""}
              Sign in to NutriPrep with the same account to see your saved data.
            </small>
          </>
        )}
      </div>
    </Modal>
  );
}
