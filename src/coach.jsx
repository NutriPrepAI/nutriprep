import { useState, useEffect, useRef } from "react";
import {
  Utensils,
  Dumbbell,
  HeartPulse,
  Flame,
  ChartNoAxesColumn,
  MessageCircle,
  Mic,
  Send,
  Volume2,
  Square,
} from "lucide-react";
import { useApp, Modal, Message, Robot, Row } from "./ui";
import { total, water, plan, weekday, keys } from "./model";
import { invoke } from "./cloud";
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
export function Coach() {
  const { user, s, cfg, date, open, go, exit } = useApp();
  const [messages, setMessages] = useState([]),
    [question, setQuestion] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [listen, setListen] = useState(false),
    [share, setShare] = useState(false);
  const recog = useRef(),
    box = useRef(),
    controller = useRef(new AbortController());
  const amounts = total(s.meals[date]),
    p = plan(s, weekday(date));
  useEffect(
    () => () => {
      controller.current.abort();
      recog.current?.abort();
      window.speechSynthesis?.cancel();
    },
    [],
  );
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [messages, busy]);
  function localAnswer(q) {
    if (/injury|pain|medical|illness|pregnan|dizz/i.test(q))
      return "Stop training if you feel unwell. Get advice from a qualified health professional before resuming.";
    if (/train|workout|exercise|gym/i.test(q))
      return p.blocked
        ? "Open Workout → Injuries & health to review your limits. Use a clinician’s guidance before starting a new routine."
        : p.items.length
          ? p.focus +
            " is scheduled. Start with 5–10 minutes of easy movement. Your plan includes " +
            p.items.map((x) => x.name).join(", ") +
            ". Open Workout to adjust your plan or log sets."
          : "No exercises are scheduled for this day. Check your plan under Workout.";
    if (/meal|food|lunch|dinner|eat|protein/i.test(q))
      return (
        "Your diary shows " +
        amounts.protein +
        " g of your " +
        cfg.protein +
        " g protein goal. Try the Meal Plan tab for recipes matching your diet, with a filter for at least 15 g of protein per serving."
      );
    if (/rest|sleep|water|recover/i.test(q))
      return (
        "You have logged " +
        water(s, date) +
        " ml of water and " +
        (s.habits[date]?.sleep ?? "no") +
        " hours of sleep. Use your daily check-in to track energy and stress alongside training."
      );
    return (
      "You logged " +
      amounts.cal +
      " of " +
      cfg.cal +
      " kcal, " +
      amounts.protein +
      " g protein and " +
      (s.steps[date] || 0) +
      " steps. Ask about workouts, meals or recovery for a local summary. Sign in for open-ended Gemini answers."
    );
  }
  async function send(q) {
    if (!q.trim() || busy) return;
    setBusy(true);
    setError("");
    setQuestion("");
    const history = messages
      .slice(-6)
      .map((x) => ({ ...x, content: x.content.slice(0, 1500) }));
    try {
      const context = share
        ? {
            date,
            totals: amounts,
            targets: Object.fromEntries(keys.map((k) => [k, cfg[k]])),
            goal: cfg.goal,
            diet: cfg.diet,
            workout: p.focus,
            steps: s.steps[date],
            waterMl: water(s, date),
            sleepHours: s.habits[date]?.sleep,
          }
        : undefined;
      const answer = user
        ? (
            await invoke(
              "fitness-coach",
              { question: q, history, context },
              controller.current.signal,
            )
          ).answer
        : localAnswer(q);
      if (!answer || typeof answer !== "string")
        throw Error("No answer received.");
      setMessages([
        ...messages,
        { role: "user", content: q },
        { role: "assistant", content: answer },
      ]);
    } catch (e) {
      setQuestion(q);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function talk() {
    if (listen) {
      recog.current?.stop();
      return;
    }
    const r = (recog.current = new Speech());
    r.lang = navigator.language;
    r.onresult = (e) => setQuestion(e.results[0][0].transcript);
    r.onerror = () => setError("Speech unavailable. Type your question below.");
    r.onend = () => setListen(false);
    try {
      r.start();
      setListen(true);
      setError("");
    } catch {
      setError("Microphone unavailable.");
    }
  }
  const prompts = [
    [Utensils, "Analyse my meal photo", () => open({ id: "scan" })],
    [Dumbbell, "Create a workout plan", () => open({ id: "plan" })],
    [HeartPulse, "Adjust for injuries or health", () => open({ id: "adapt" })],
    [
      Flame,
      "Suggest meals for my goal",
      () =>
        user
          ? send(
              "Suggest meals for my goal. Ask me for any missing preferences.",
            )
          : go("Food", "Meal Plan"),
    ],
    [
      ChartNoAxesColumn,
      "Review my progress",
      () =>
        send(
          "Review my progress for the selected day. Ask for any missing details.",
        ),
    ],
    [
      MessageCircle,
      "Ask anything about fitness, nutrition or recovery",
      () => document.querySelector("#question").focus(),
    ],
  ];
  return (
    <Modal title="AI Coach">
      <div className="coach stack">
        {!messages.length ? (
          <>
            <Robot />
            <h2>How can I help you today?</h2>
            <small>
              {user ? "Powered by Gemini" : "Sample profile · Local guidance"}
            </small>
            <div>
              {prompts.map(([Icon, label, fn], i) => (
                <Row
                  key={i}
                  icon={Icon}
                  color={
                    ["cyan", "blue", "green", "orange", "purple", "cyan"][i]
                  }
                  onClick={fn}
                >
                  {label}
                </Row>
              ))}
            </div>
          </>
        ) : (
          <div className="chat" ref={box}>
            {messages.map((m, i) => (
              <div key={i} className={m.role}>
                {m.content}
                {m.role === "assistant" && window.speechSynthesis && (
                  <button
                    className="icon"
                    aria-label="Read aloud"
                    onClick={() => {
                      speechSynthesis.cancel();
                      speechSynthesis.speak(
                        new SpeechSynthesisUtterance(m.content),
                      );
                    }}
                  >
                    <Volume2 />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {user ? (
          <>
            <label className="check">
              <input
                type="checkbox"
                checked={share}
                onChange={(e) => setShare(e.target.checked)}
              />
              Include daily totals, goals, diet and workout focus
            </label>
            <small>
              Messages and recent chat go to Gemini. Leave out private
              information. Verify advice before acting.
            </small>
          </>
        ) : (
          <button className="link" onClick={exit}>
            Sign in to chat with Gemini
          </button>
        )}
        <Message>{error || (busy ? "Thinking…" : "")}</Message>
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            send(question);
          }}
        >
          {Speech && (
            <button
              type="button"
              className="icon mic"
              aria-label={listen ? "Stop listening" : "Talk to AI"}
              onClick={talk}
            >
              {listen ? <Square /> : <Mic />}
            </button>
          )}
          <input
            id="question"
            maxLength="2000"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={listen ? "Listening…" : "Ask your coach…"}
            aria-label="Question"
          />
          <button
            className="icon"
            disabled={!question.trim() || busy}
            aria-label="Send"
          >
            <Send />
          </button>
        </form>
        {!!messages.length && (
          <button
            className="link"
            disabled={busy}
            onClick={() => setMessages([])}
          >
            Clear conversation
          </button>
        )}
      </div>
    </Modal>
  );
}
