import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bot, Mic, Send, ShieldCheck, Sparkles } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import {
  buildFallbackMoneyAnswer,
  buildMoneyAgentPrompt,
  buildMoneyAgentSnapshot,
  moneyAgentToolLabel,
  selectMoneyAgentTool,
  type MoneyAgentTool,
} from "../../lib/money-agent";
import type { Budget, Commitment, SavingsGoal, Transaction } from "../../types/finance";

type ModelStatus = "available" | "unsupported" | "loading" | "ready" | "error";
type WorkerResponse =
  | { type: "progress"; status: string; progress?: number; file?: string }
  | { type: "ready" }
  | { type: "answer"; text: string }
  | { type: "error"; message: string };

interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
  source?: string;
  tool?: string;
}

interface Suggestion {
  tool: MoneyAgentTool;
  text: string;
}

const RECENT_TOPICS_KEY = "finpilot_ask_ai_recent_topics_v1";
const TOOL_KEYS: MoneyAgentTool[] = [
  "recurring_detector",
  "anomaly_monitor",
  "category_comparison",
  "bill_tracker",
  "budget_monitor",
  "savings_planner",
  "spending_forecast",
  "monthly_overview",
];

const SUGGESTIONS: Suggestion[] = [
  { tool: "spending_forecast", text: "What could next month cost?" },
  { tool: "bill_tracker", text: "Which bills are coming up?" },
  { tool: "budget_monitor", text: "How much of my budget is left?" },
  { tool: "savings_planner", text: "How can I reach my savings goal?" },
  { tool: "category_comparison", text: "Which spending category is rising?" },
  { tool: "recurring_detector", text: "Do I have recurring payments?" },
  { tool: "anomaly_monitor", text: "Does anything look unusual?" },
];

const FOLLOW_UPS: Partial<Record<MoneyAgentTool, MoneyAgentTool[]>> = {
  monthly_overview: ["spending_forecast", "budget_monitor", "savings_planner"],
  recurring_detector: ["bill_tracker", "budget_monitor", "spending_forecast"],
  anomaly_monitor: ["category_comparison", "budget_monitor", "spending_forecast"],
  category_comparison: ["budget_monitor", "spending_forecast", "savings_planner"],
  bill_tracker: ["spending_forecast", "budget_monitor", "savings_planner"],
  budget_monitor: ["category_comparison", "bill_tracker", "spending_forecast"],
  savings_planner: ["budget_monitor", "spending_forecast", "monthly_overview"],
  spending_forecast: ["bill_tracker", "budget_monitor", "savings_planner"],
};

const PROMPT_BY_TOOL = new Map(SUGGESTIONS.map((item) => [item.tool, item.text]));

function getSuggestions(recentTopics: MoneyAgentTool[]): Suggestion[] {
  const priority = FOLLOW_UPS[recentTopics[0] ?? "monthly_overview"] ?? [];
  const ordered = [
    ...priority,
    ...SUGGESTIONS.map((item) => item.tool),
  ];
  const used = new Set(recentTopics.slice(0, 2));
  const result: Suggestion[] = [];
  for (const tool of ordered) {
    if (used.has(tool) || result.some((item) => item.tool === tool)) continue;
    const text = PROMPT_BY_TOOL.get(tool);
    if (text) result.push({ tool, text });
    if (result.length === 3) break;
  }
  return result.length ? result : SUGGESTIONS.slice(0, 3);
}

function monthKeyAt(offset: number): string {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function dateInMonth(offset: number, day: number): string {
  return `${monthKeyAt(offset)}-${String(day).padStart(2, "0")}`;
}

function makeSampleTransactions(): Transaction[] {
  const categories = [
    { name: "Groceries", category: "Groceries", method: "upi" as const, amounts: [5000, 5400, 5900, 6400] },
    { name: "Transport", category: "Transport", method: "cash" as const, amounts: [2100, 2300, 2600, 2800] },
    { name: "Bills and utilities", category: "Bills and utilities", method: "upi" as const, amounts: [1900, 2000, 2200, 2400] },
    { name: "Shopping", category: "Shopping", method: "upi" as const, amounts: [1200, 1400, 1650, 1900] },
    { name: "Entertainment", category: "Entertainment", method: "card" as const, amounts: [900, 1100, 1250, 1820] },
  ];
  const salaries = [40000, 40500, 41000, 42000];
  const transactions: Transaction[] = [];

  for (let index = 0; index < 4; index += 1) {
    const offset = index - 3;
    transactions.push({
      id: `sample-salary-${offset}`,
      type: "income",
      amountMinor: salaries[index]! * 100,
      currency: "INR",
      description: "Monthly salary",
      category: "Salary",
      date: dateInMonth(offset, 1),
      paymentMethod: "bank_transfer",
      source: "manual",
      verificationStatus: "user_entered",
      hasReceipt: false,
    });
    categories.forEach((item, categoryIndex) => {
      transactions.push({
        id: `sample-${offset}-${categoryIndex}`,
        type: "expense",
        amountMinor: item.amounts[index]! * 100,
        currency: "INR",
        description: item.name,
        category: item.category,
        date: dateInMonth(offset, [5, 10, 15, 20, 24][categoryIndex]!),
        paymentMethod: item.method,
        source: "manual",
        verificationStatus: "user_entered",
        hasReceipt: false,
      });
    });
  }
  return transactions;
}

function makeSampleCommitments(): Commitment[] {
  return [
    { id: "sample-rent", name: "Home rent", kind: "bill", category: "Housing", expectedAmountMinor: 1200000, amountMode: "fixed", frequency: "monthly", nextDueDate: dateInMonth(1, 5), status: "active", history: [] },
    { id: "sample-mobile", name: "Mobile plan", kind: "bill", category: "Bills and utilities", expectedAmountMinor: 49900, amountMode: "fixed", frequency: "monthly", nextDueDate: dateInMonth(1, 8), status: "active", history: [] },
    { id: "sample-internet", name: "Internet", kind: "bill", category: "Bills and utilities", expectedAmountMinor: 79900, amountMode: "fixed", frequency: "monthly", nextDueDate: dateInMonth(1, 12), status: "active", history: [] },
    { id: "sample-music", name: "Music subscription", kind: "subscription", category: "Subscriptions", expectedAmountMinor: 11900, amountMode: "fixed", frequency: "monthly", nextDueDate: dateInMonth(1, 18), status: "active", history: [] },
  ];
}

function makeSampleBudgets(monthKey: string): Budget[] {
  return [
    { id: "sample-groceries", category: "Groceries", limitMinor: 900000, monthKey },
    { id: "sample-transport", category: "Transport", limitMinor: 350000, monthKey },
    { id: "sample-entertainment", category: "Entertainment", limitMinor: 200000, monthKey },
    { id: "sample-shopping", category: "Shopping", limitMinor: 250000, monthKey },
  ];
}

function makeSampleGoals(): SavingsGoal[] {
  return [
    { id: "sample-laptop", name: "New laptop", targetMinor: 6000000, currentMinor: 2450000, targetDate: dateInMonth(5, 1), status: "active" },
    { id: "sample-emergency", name: "Emergency savings", targetMinor: 5000000, currentMinor: 1800000, targetDate: dateInMonth(11, 1), status: "active" },
  ];
}

function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[92%] rounded-2xl px-3.5 py-3 text-sm leading-relaxed ${isUser
        ? "rounded-br-md bg-[var(--primary)] text-[var(--primary-contrast)]"
        : "rounded-bl-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"}`}>
        {!isUser ? <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--primary)]"><Bot size={12}/>{message.tool ?? "Pip · Money Guide"}</div> : null}
        <p className="whitespace-pre-line">{message.text}</p>
        {message.source ? <p className={`mt-2 text-[10px] ${isUser ? "text-[var(--primary-contrast)]/75" : "text-[var(--text-muted)]"}`}>{message.source}</p> : null}
      </div>
    </div>
  );
}

export function AskFinPilotSection() {
  const { user, dataReady, transactions, commitments, budgets, goals, activeMonth } = useFinPilot();
  const sampleMonth = useMemo(() => monthKeyAt(0), []);
  const sampleSnapshot = useMemo(() => {
    const monthKey = sampleMonth;
    return buildMoneyAgentSnapshot(
      makeSampleTransactions(),
      makeSampleCommitments(),
      makeSampleBudgets(monthKey),
      makeSampleGoals(),
      monthKey,
    );
  }, [sampleMonth]);
  const snapshot = useMemo(() => {
    if (!user) return sampleSnapshot;
    if (!dataReady) return null;
    return buildMoneyAgentSnapshot(transactions, commitments, budgets, goals, activeMonth);
  }, [user, dataReady, transactions, commitments, budgets, goals, activeMonth, sampleSnapshot]);
  const isPersonal = Boolean(user && dataReady);

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([{
    id: "welcome",
    role: "assistant",
    text: "Hi, I'm Pip! Ask about upcoming bills, spending changes, budgets, savings goals or what next month might look like. I'll show what the records support—and tell you when there isn't enough history.",
  }]);
  const [recentTopics, setRecentTopics] = useState<MoneyAgentTool[]>([]);
  const [loading, setLoading] = useState(false);

  const supportsWebGpu = typeof navigator !== "undefined"
    && Boolean((navigator as Navigator & { gpu?: unknown }).gpu);
  const [modelStatus, setModelStatus] = useState<ModelStatus>(supportsWebGpu ? "available" : "unsupported");
  const [modelProgress, setModelProgress] = useState(0);
  const [modelStatusText, setModelStatusText] = useState(
    supportsWebGpu
      ? "Optional: download the free model once for more natural answers. It runs on this device."
      : "WebGPU is not available here. The verified finance calculations still work privately in this browser.",
  );
  const [modelError, setModelError] = useState("");
  const workerRef = useRef<Worker | null>(null);
  const pendingAnswerRef = useRef<{ resolve: (value: string) => void; reject: (reason: Error) => void } | null>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(RECENT_TOPICS_KEY);
      const parsed: unknown = stored ? JSON.parse(stored) : [];
      if (Array.isArray(parsed)) {
        setRecentTopics(parsed.filter((value): value is MoneyAgentTool => TOOL_KEYS.includes(value as MoneyAgentTool)).slice(0, 5));
      }
    } catch {
      // Suggestions still work when browser storage is unavailable.
    }
  }, []);

  useEffect(() => () => {
    workerRef.current?.terminate();
    workerRef.current = null;
    pendingAnswerRef.current?.reject(new Error("The on-device model was closed."));
    pendingAnswerRef.current = null;
  }, []);

  const suggestions = useMemo(() => getSuggestions(recentTopics), [recentTopics]);

  const startLocalModel = () => {
    if (modelStatus === "loading" || modelStatus === "ready" || modelStatus === "unsupported") return;
    workerRef.current?.terminate();
    workerRef.current = null;
    setModelStatus("loading");
    setModelProgress(0);
    setModelError("");
    setModelStatusText("Starting the free on-device model download…");

    const worker = new Worker(new URL("../../workers/money-agent.worker.ts", import.meta.url), { type: "module" });
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data;
      if (message.type === "progress") {
        setModelStatusText(message.status);
        if (typeof message.progress === "number") setModelProgress(Math.max(0, Math.min(100, message.progress)));
      } else if (message.type === "ready") {
        setModelStatus("ready");
        setModelProgress(100);
        setModelStatusText("Ready. Your questions and finance summary stay on this device.");
      } else {
        setModelError(message.message);
        setModelStatus("error");
        setModelStatusText("The local model could not start. Verified answers are still available.");
        pendingAnswerRef.current?.reject(new Error(message.message));
        pendingAnswerRef.current = null;
      }
    };
    worker.onerror = (event) => {
      const error = new Error(event.message || "The on-device model failed to load.");
      setModelError(error.message);
      setModelStatus("error");
      setModelStatusText("The local model could not start. Verified answers are still available.");
      pendingAnswerRef.current?.reject(error);
      pendingAnswerRef.current = null;
    };
    worker.postMessage({ type: "initialize" });
  };

  const askLocalModel = (prompt: string) => new Promise<string>((resolve, reject) => {
    if (!workerRef.current) {
      reject(new Error("The on-device model is not ready."));
      return;
    }
    if (pendingAnswerRef.current) {
      reject(new Error("The model is already answering a question."));
      return;
    }
    pendingAnswerRef.current = { resolve, reject };
    workerRef.current.postMessage({ type: "generate", prompt });
  });

  const ask = async (value: string) => {
    const prompt = value.trim();
    if (!prompt || !snapshot || loading) return;

    const selectedTool = selectMoneyAgentTool(prompt);
    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      text: prompt,
    };
    setMessages((previous) => [...previous, userMessage].slice(-7));
    setQuestion("");
    setLoading(true);

    const nextTopics = [selectedTool, ...recentTopics.filter((topic) => topic !== selectedTool)].slice(0, 5);
    setRecentTopics(nextTopics);
    try {
      window.localStorage.setItem(RECENT_TOPICS_KEY, JSON.stringify(nextTopics));
    } catch {
      // No question text or financial data is stored for suggestions.
    }

    const verifiedAnswer = buildFallbackMoneyAnswer(prompt, snapshot);
    let answer = verifiedAnswer;
    let source = "Verified local calculation";
    if (modelStatus === "ready") {
      try {
        answer = await askLocalModel(buildMoneyAgentPrompt(prompt, snapshot));
        source = "Optional on-device AI explanation";
      } catch (cause) {
        const reason = cause instanceof Error ? cause.message : "The local model is unavailable.";
        setModelError(reason);
        setModelStatus("error");
        setModelStatusText("The model stopped. This answer uses the verified calculation fallback.");
      }
    }

    setMessages((previous) => [...previous, {
      id: crypto.randomUUID(),
      role: "assistant",
      text: answer,
      source,
      tool: moneyAgentToolLabel(selectedTool),
    }].slice(-7));
    setLoading(false);
  };

  const personalLink = isPersonal ? "/app/insights" : "/login";
  const modeLabel = user && !dataReady ? "Loading your private records…" : isPersonal ? "Private · your records" : "Preview · fictional sample records";

  return (
    <section id="ask-ai" className="border-t border-[var(--border)] py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-7 max-w-2xl">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--primary)]"><Sparkles size={14}/> Meet your money guide</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">Big questions. Clearer money decisions.</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">Ask in everyday language. FinPilot checks the numbers first, then explains what they mean—without inventing missing details.</p>
        </div>

        <div className="relative isolate overflow-hidden rounded-[28px] border border-[var(--border-strong)] bg-[var(--surface)] shadow-[0_24px_80px_rgba(0,0,0,0.16)]">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_14%_30%,var(--hero-glow),transparent_34%),radial-gradient(circle_at_90%_8%,var(--primary-soft),transparent_32%)] opacity-80"/>
          <div className="relative grid items-stretch lg:grid-cols-[0.82fr_1.18fr]">
            <div className="relative flex min-h-[330px] flex-col items-center justify-center overflow-hidden border-b border-[var(--border)] bg-[linear-gradient(150deg,rgba(13,24,43,0.06),rgba(22,139,126,0.08))] px-5 pt-7 lg:min-h-[590px] lg:border-b-0 lg:border-r">
              <div className="absolute left-8 top-8 h-24 w-24 rounded-full border border-[var(--primary)]/15"/>
              <div className="absolute bottom-12 right-8 h-36 w-36 rounded-full border border-[var(--accent-lime)]/20"/>
              <div className="absolute right-12 top-16 rotate-12 rounded-xl border border-[var(--accent-lime)]/35 bg-[var(--accent-lime)]/10 px-3 py-2 text-sm font-bold text-[var(--accent-lime)]">₹</div>
              <svg viewBox="0 0 360 390" role="img" aria-label="Pip, a friendly pig mascot in a navy blazer holding a rupee coin" className="relative z-10 w-full max-w-[315px] drop-shadow-[0_22px_34px_rgba(0,0,0,0.18)]">
                <defs><linearGradient id="pip-skin" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#FFD1C1"/><stop offset="1" stopColor="#E98E85"/></linearGradient><linearGradient id="pip-jacket" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#243D69"/><stop offset="1" stopColor="#101D3A"/></linearGradient><linearGradient id="pip-coin" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#FFE19A"/><stop offset="1" stopColor="#C98524"/></linearGradient></defs>
                <ellipse cx="176" cy="367" rx="111" ry="13" fill="#071326" opacity=".12"/>
                <path d="M83 98 62 34Q58 15 81 24L137 58M225 57 281 24Q303 16 298 39L278 111" fill="url(#pip-skin)" stroke="#C97873" strokeWidth="5" strokeLinejoin="round"/><path d="M83 72 100 91 119 74M246 74 267 91 283 70" fill="#F5A69C"/>
                <path d="M93 100Q100 56 174 54Q253 54 266 111L276 176Q275 245 179 252Q81 246 79 176Z" fill="url(#pip-skin)" stroke="#C97873" strokeWidth="4"/>
                <path d="M121 120Q140 104 157 117M200 117Q220 104 238 120" fill="none" stroke="#5A342F" strokeWidth="8" strokeLinecap="round"/><ellipse cx="143" cy="144" rx="25" ry="29" fill="white"/><ellipse cx="217" cy="144" rx="25" ry="29" fill="white"/><circle cx="149" cy="147" r="12" fill="#30272B"/><circle cx="211" cy="147" r="12" fill="#30272B"/><circle cx="153" cy="142" r="4" fill="white"/><circle cx="215" cy="142" r="4" fill="white"/>
                <path d="M112 138Q139 104 165 136M194 136Q220 104 247 138" fill="none" stroke="#B47A31" strokeWidth="5"/><path d="M166 160Q180 151 194 160L205 184Q203 207 180 211Q157 207 155 184Z" fill="#F28E8A" stroke="#C97873" strokeWidth="3"/><ellipse cx="169" cy="184" rx="4" ry="7" fill="#8C4A4A"/><ellipse cx="191" cy="184" rx="4" ry="7" fill="#8C4A4A"/><path d="M155 220Q180 240 205 220" fill="none" stroke="#8F4A48" strokeWidth="5" strokeLinecap="round"/>
                <path d="M95 246Q134 222 177 240Q225 221 266 247L304 355Q249 380 180 370Q108 379 49 354Z" fill="url(#pip-jacket)" stroke="#0D1830" strokeWidth="5"/><path d="M146 238 180 279 214 238 232 355 127 355Z" fill="#25AFA4"/><path d="M145 238 180 279 160 306 119 252M214 238 180 279 200 306 241 252" fill="none" stroke="#D6A85E" strokeWidth="4"/><path d="M179 279 179 349" stroke="#D8B56D" strokeWidth="3" strokeDasharray="4 10"/><circle cx="180" cy="309" r="5" fill="#EBC477"/><circle cx="180" cy="337" r="5" fill="#EBC477"/>
                <path d="M53 278Q18 258 14 228Q12 211 28 210Q41 209 49 232L91 267M273 272Q303 251 311 226Q317 207 333 215Q346 223 333 246L306 294" fill="url(#pip-skin)" stroke="#C97873" strokeWidth="4"/><circle cx="299" cy="222" r="43" fill="url(#pip-coin)" stroke="#A96B1C" strokeWidth="5"/><circle cx="299" cy="222" r="34" fill="none" stroke="#FFF0C4" strokeWidth="2" opacity=".8"/><text x="299" y="237" textAnchor="middle" fontSize="42" fontWeight="800" fill="#8A5416">₹</text>
                <path d="M86 348Q67 366 83 380H131Q144 366 129 349M220 349Q205 367 221 380H267Q281 366 264 348" fill="#70413D" stroke="#422A35" strokeWidth="4"/><path d="M155 356H205L199 373H161Z" fill="#C28B46"/><rect x="173" y="355" width="15" height="15" rx="3" fill="#F3D18C"/><path d="M47 88 35 76M308 96 322 83M45 173 33 173" stroke="#2AB9A7" strokeWidth="5" strokeLinecap="round"/><path d="M53 64 57 52 61 64 73 68 61 72 57 84 53 72 41 68Z" fill="#2AB9A7"/>
              </svg>
              <div className="relative z-10 -mt-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface)]/90 px-4 py-2 text-sm font-semibold text-[var(--text-primary)] shadow-lg backdrop-blur">
                Hey, I’m Pip. Let’s make money clearer.
              </div>
              <p className="relative z-10 mt-3 text-center text-xs text-[var(--text-muted)]">Your friendly FinPilot money companion</p>
            </div>

            <div className="relative flex min-w-0 flex-col p-4 sm:p-6 lg:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]"><Bot size={20}/></span>
                  <div>
                    <h3 className="text-base font-bold text-[var(--text-primary)]">Ask AI · FinPilot Money Guide</h3>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{modeLabel}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--success)]/25 bg-[var(--success-soft)] px-2.5 py-1 text-[10px] font-semibold text-[var(--success)]"><ShieldCheck size={12}/> Free · private by design</span>
              </div>

              <div className="mt-5 flex min-h-[220px] flex-1 flex-col gap-3 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--bg)]/80 p-3 sm:p-4" aria-live="polite">
                {messages.map((message) => <MessageBubble key={message.id} message={message}/>)}
                {loading ? <div className="flex items-center gap-2 px-2 py-1 text-xs text-[var(--text-muted)]"><span className="h-2 w-2 animate-pulse rounded-full bg-[var(--primary)]"/> Pip is checking the numbers…</div> : null}
                {!snapshot ? <p className="text-xs text-[var(--text-muted)]">Your private financial records are still loading. You can ask as soon as they are ready.</p> : null}
              </div>

              <div className="mt-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">{recentTopics.length ? "Suggested next questions" : "Try asking Pip"}</p>
                  <span className="text-[10px] text-[var(--text-muted)]">Suggestions adapt to the topics you ask about</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((item) => (
                    <button key={item.tool} type="button" onClick={() => void ask(item.text)} disabled={!snapshot || loading} className="rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--primary)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50">
                      {item.text}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={(event) => { event.preventDefault(); void ask(question); }} className="mt-4 flex items-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-2 shadow-sm focus-within:border-[var(--primary)]">
                <input
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void ask(question); } }}
                  disabled={!snapshot || loading}
                  maxLength={500}
                  aria-label="Ask FinPilot a money question"
                  placeholder={snapshot ? "Ask about bills, budgets or next month…" : "Loading your records…"}
                  className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] disabled:opacity-60"
                />
                <button type="submit" aria-label="Send question" disabled={!snapshot || loading || !question.trim()} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--primary)] text-[var(--primary-contrast)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"><Send size={16}/></button>
              </form>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {modelStatus === "available" || modelStatus === "error" ? (
                    <button type="button" onClick={startLocalModel} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--primary)]/25 bg-[var(--primary-soft)] px-3 py-2 text-xs font-semibold text-[var(--primary)] hover:border-[var(--primary)]">
                      <Sparkles size={13}/>{modelStatus === "error" ? "Retry free AI model" : "Enable free on-device AI"}
                    </button>
                  ) : null}
                  {modelStatus === "ready" ? <span className="rounded-lg bg-[var(--success-soft)] px-3 py-2 text-xs font-semibold text-[var(--success)]">On-device AI ready</span> : null}
                  {modelStatus === "unsupported" ? <span className="text-[11px] text-[var(--text-muted)]">Verified-answer mode available</span> : null}
                  {modelStatus === "loading" ? <span className="text-[11px] text-[var(--text-secondary)]">{modelStatusText} · {modelProgress}%</span> : null}
                  {modelError ? <span role="status" className="text-[11px] text-[var(--warning)]">{modelError}</span> : null}
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--surface-soft)] px-2.5 py-2 text-[10px] font-medium text-[var(--text-muted)]"><Mic size={12}/> Voice · English + Hindi · coming soon</span>
              </div>
              {modelStatus === "loading" ? <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-hover)]"><div className="h-full rounded-full bg-[var(--primary)] transition-all" style={{ width: `${modelProgress}%` }}/></div> : null}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                <p className="max-w-lg text-[10px] leading-relaxed text-[var(--text-muted)]">
                  {isPersonal
                    ? "Your answers use your signed-in records. The optional language model runs locally in your browser."
                    : "This public demo uses fictional sample records. Sign in to ask about your own finances. No sample records are saved."}
                  {" "}Only question-topic labels are stored in this browser to tune suggestions; question text is not saved.
                </p>
                <Link to={personalLink} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline">
                  {isPersonal ? "Open private guide" : "Sign in for your data"} <ArrowRight size={13}/>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
