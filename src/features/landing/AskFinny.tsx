import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Bot, Cpu, LockKeyhole, Send, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { buildFallbackMoneyAnswer, buildMoneyAgentPrompt, buildMoneyAgentSnapshot, moneyAgentToolLabel, selectMoneyAgentTool } from "../../lib/money-agent";

interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
  source: "local-model" | "verified-rules";
  tool?: string;
}

type ModelStatus = "available" | "unsupported" | "loading" | "ready" | "error";
type WorkerResponse =
  | { type: "progress"; status: string; progress?: number; file?: string }
  | { type: "ready" }
  | { type: "answer"; text: string }
  | { type: "error"; message: string };

const RECENT_QUESTIONS_KEY = "finpilot.ask-finny.recent-questions.v1";
const GENERAL_SUGGESTIONS = [
  "How do I start a monthly budget?",
  "How can I save more consistently?",
  "What is a recurring payment?",
  "How do expense forecasts work?",
];
const PERSONAL_SUGGESTIONS = [
  "Which bills are coming up?",
  "What is my biggest spending category?",
  "Forecast my expenses for next month",
  "Did any spending look unusual?",
];
const PRIVATE_DATA_QUESTION = /\b(?:my|mine|our)\b.*\b(?:spending|expenses?|transactions?|income|bills?|subscriptions?|budgets?|savings?|payments?)\b|\bhow much (?:did|do) i spend\b|\bbased on my records\b/i;

function createMessageId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function readRecentQuestions(key: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const saved = window.localStorage.getItem(key);
    const parsed: unknown = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0).slice(0, 7)
      : [];
  } catch {
    return [];
  }
}

export function AskFinny() {
  const {
    user,
    authReady,
    dataReady,
    transactions,
    commitments,
    budgets,
    goals,
    activeMonth,
  } = useFinPilot();

  const snapshot = useMemo(
    () => buildMoneyAgentSnapshot(transactions, commitments, budgets, goals, activeMonth),
    [transactions, commitments, budgets, goals, activeMonth],
  );

  const storageKey = RECENT_QUESTIONS_KEY + ":" + (user?.id ?? "guest");
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [recentQuestions, setRecentQuestions] = useState<string[]>(() => readRecentQuestions(storageKey));
  const [suggestionOffset, setSuggestionOffset] = useState(0);
  const supportsWebGpu = typeof navigator !== "undefined"
    && Boolean((navigator as Navigator & { gpu?: unknown }).gpu);
  const [modelStatus, setModelStatus] = useState<ModelStatus>(supportsWebGpu ? "available" : "unsupported");
  const [modelProgress, setModelProgress] = useState(0);
  const [modelStatusText, setModelStatusText] = useState(
    supportsWebGpu
      ? "Optional free on-device AI is available. You can ask questions now without downloading it."
      : "This browser does not offer WebGPU. Verified finance answers are still available.",
  );
  const [modelError, setModelError] = useState("");
  const workerRef = useRef<Worker | null>(null);
  const pendingAnswerRef = useRef<{
    resolve: (value: string) => void;
    reject: (reason: Error) => void;
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const suggestionPool = useMemo(() => {
    const defaults = user ? PERSONAL_SUGGESTIONS : GENERAL_SUGGESTIONS;
    return [...new Set([...recentQuestions, ...defaults])].slice(0, 8);
  }, [recentQuestions, user]);
  const visibleSuggestions = useMemo(() => {
    const count = Math.min(4, suggestionPool.length);
    return Array.from({ length: count }, (_, index) =>
      suggestionPool[(suggestionOffset + index) % suggestionPool.length],
    ).filter((item): item is string => Boolean(item));
  }, [suggestionOffset, suggestionPool]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setRecentQuestions(readRecentQuestions(storageKey));
      setSuggestionOffset(0);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [storageKey]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setSuggestionOffset((current) => (current + 1) % Math.max(1, suggestionPool.length));
    }, 7000);
    return () => window.clearInterval(interval);
  }, [suggestionPool.length]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
      pendingAnswerRef.current?.reject(new Error("The AI worker was closed."));
      pendingAnswerRef.current = null;
    };
  }, []);

  const startModel = () => {
    if (modelStatus === "loading" || modelStatus === "ready" || modelStatus === "unsupported") return;
    workerRef.current?.terminate();
    workerRef.current = null;
    setModelStatus("loading");
    setModelProgress(0);
    setModelError("");
    setModelStatusText("Preparing the free on-device model…");

    const worker = new Worker(new URL("../../workers/money-agent.worker.ts", import.meta.url), { type: "module" });
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data;
      if (message.type === "progress") {
        setModelStatusText(message.status);
        if (typeof message.progress === "number") {
          setModelProgress(Math.max(0, Math.min(100, message.progress)));
        }
      } else if (message.type === "ready") {
        setModelStatus("ready");
        setModelProgress(100);
        setModelStatusText("Ready. Explanations run on this device.");
      } else if (message.type === "answer") {
        pendingAnswerRef.current?.resolve(message.text);
        pendingAnswerRef.current = null;
      } else {
        setModelError(message.message);
        if (pendingAnswerRef.current) {
          pendingAnswerRef.current.reject(new Error(message.message));
          pendingAnswerRef.current = null;
        }
        setModelStatus("error");
        setModelStatusText("The local model could not start. Verified answers remain available.");
      }
    };
    worker.onerror = (event) => {
      const error = new Error(event.message || "The on-device model failed to load.");
      setModelError(error.message);
      setModelStatus("error");
      setModelStatusText("The local model could not start. Verified answers remain available.");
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

  const rememberQuestion = (prompt: string) => {
    const next = [prompt, ...recentQuestions.filter((item) => item.toLowerCase() !== prompt.toLowerCase())].slice(0, 7);
    setRecentQuestions(next);
    setSuggestionOffset(0);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Suggestions still work for this visit when browser storage is unavailable.
    }
  };

  const ask = async (value: string) => {
    const prompt = value.trim().slice(0, 500);
    if (!prompt || loading || !authReady || (user && !dataReady)) return;

    setQuestion("");
    rememberQuestion(prompt);
    const userMessage: Message = {
      id: createMessageId(),
      role: "user",
      text: prompt,
      source: "verified-rules",
    };

    if (!user && PRIVATE_DATA_QUESTION.test(prompt)) {
      setMessages((previous) => [
        ...previous,
        userMessage,
        {
          id: createMessageId(),
          role: "assistant",
          text: "I can analyse your own spending, bills, budgets and savings after you sign in. Until then, you can ask me general money-management questions.",
          source: "verified-rules",
          tool: "Account privacy",
        },
      ]);
      return;
    }

    setMessages((previous) => [...previous, userMessage]);
    setLoading(true);
    const selectedTool = moneyAgentToolLabel(selectMoneyAgentTool(prompt));
    const verifiedAnswer = buildFallbackMoneyAnswer(prompt, snapshot);

    try {
      if (modelStatus === "ready") {
        const answer = await askLocalModel(buildMoneyAgentPrompt(prompt, snapshot));
        setMessages((previous) => [...previous, {
          id: createMessageId(),
          role: "assistant",
          text: answer,
          source: "local-model",
          tool: selectedTool,
        }]);
      } else {
        setMessages((previous) => [...previous, {
          id: createMessageId(),
          role: "assistant",
          text: verifiedAnswer,
          source: "verified-rules",
          tool: selectedTool,
        }]);
      }
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "The local model is unavailable.";
      setModelError(reason);
      setModelStatus("error");
      setMessages((previous) => [...previous, {
        id: createMessageId(),
        role: "assistant",
        text: verifiedAnswer,
        source: "verified-rules",
        tool: selectedTool,
      }]);
    } finally {
      setLoading(false);
    }
  };

  const canEnableModel = modelStatus === "available" || modelStatus === "error";
  const readyToAsk = authReady && (!user || dataReady) && !loading;

  return (
    <section id="ask-finny" className="border-t border-[var(--border)] bg-[var(--surface)]/35 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--primary)]/25 bg-[var(--primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--primary)]">
            <Sparkles size={14} /> Your personal money problem-solver
          </div>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            Meet Finny. Ask the money questions you actually have.
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            From a confusing bill to next month’s expenses, Finny turns your records into clear answers and practical next steps.
          </p>
        </div>

        <div className="mt-9 grid items-stretch gap-5 lg:grid-cols-[0.82fr_1.18fr]">
          <div className="relative flex min-h-[420px] flex-col items-center justify-between overflow-hidden rounded-[28px] border border-[var(--hero-border)] p-5 text-center sm:p-7" style={{ background: "var(--hero-bg)" }}>
            <div className="absolute -left-16 -top-16 h-56 w-56 rounded-full bg-[var(--hero-glow)] blur-3xl" aria-hidden="true" />
            <div className="absolute -bottom-20 -right-12 h-64 w-64 rounded-full bg-[var(--hero-glow)] blur-3xl" aria-hidden="true" />
            <div className="relative z-10 flex w-full items-center justify-between gap-3">
              <span className="rounded-full border border-[var(--hero-border)] bg-black/5 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--hero-muted)]">FinPilot assistant</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1.5 text-[10px] font-semibold text-[var(--hero-muted)]"><ShieldCheck size={12} /> Privacy first</span>
            </div>
            <div className="relative z-10 flex flex-1 items-center justify-center py-2">
              <img
                src="/finny-mascot.svg"
                alt="Finny, FinPilot’s friendly piggy-bank money guide"
                className="fp-finny-mascot h-[300px] w-full max-w-[310px] object-contain sm:h-[350px]"
                loading="lazy"
              />
              <span className="absolute left-0 top-10 rounded-full border border-[var(--hero-border)] bg-[var(--surface)]/80 px-3 py-2 text-[10px] font-semibold text-[var(--text-primary)] shadow-sm">Plan ahead</span>
              <span className="absolute bottom-8 right-0 rounded-full border border-[var(--hero-border)] bg-[var(--surface)]/80 px-3 py-2 text-[10px] font-semibold text-[var(--text-primary)] shadow-sm">Spend smarter</span>
            </div>
            <div className="relative z-10">
              <h3 className="text-xl font-semibold text-[var(--hero-text)]">“Let’s make money make sense.”</h3>
              <p className="mt-1 text-xs text-[var(--hero-muted)]">Friendly explanations. Verified figures. No judgement.</p>
            </div>
          </div>

          <div className="flex min-w-0 flex-col overflow-hidden rounded-[28px] border border-[var(--border-strong)] bg-[var(--surface)] shadow-[var(--shadow-md)]">
            <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-4 sm:px-5">
              <div className="relative grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
                <Bot size={22} />
                <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[var(--surface)] bg-[var(--success)]" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--text-primary)]">Ask Finny</p>
                <p className="text-[11px] text-[var(--text-muted)]">{user ? "Using your private FinPilot records" : "General money questions are open to everyone"}</p>
              </div>
              <div className="ml-auto hidden items-center gap-1.5 rounded-full bg-[var(--success-soft)] px-2.5 py-1.5 text-[10px] font-semibold text-[var(--success)] sm:flex">
                <LockKeyhole size={12} /> On-device
              </div>
            </div>

            <div ref={scrollRef} aria-live="polite" aria-relevant="additions" className="min-h-[220px] max-h-[360px] flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              {messages.length === 0 && (
                <div className="flex items-start gap-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"><Bot size={16} /></span>
                  <div className="max-w-[92%] rounded-2xl rounded-tl-md border border-[var(--border)] bg-[var(--surface-soft)] px-4 py-3">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">Hey, I’m Finny. What’s on your mind?</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      Ask about budgeting, spending patterns, upcoming bills, subscriptions, savings or future expenses. I’ll keep the figures grounded in your records.
                    </p>
                  </div>
                </div>
              )}
              {messages.map((message) => (
                <div key={message.id} className={"flex gap-2.5 " + (message.role === "user" ? "justify-end" : "justify-start")}>
                  {message.role === "assistant" && <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"><Bot size={15} /></span>}
                  <div className={"max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed " + (message.role === "user"
                    ? "bg-[var(--chat-user-bg)] text-[var(--chat-user-text)]"
                    : "border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-primary)]")}>
                    <p className="whitespace-pre-wrap">{message.text}</p>
                    {message.role === "assistant" && (
                      <p className="mt-2 text-[10px] text-[var(--text-muted)]">
                        {message.tool ?? "Money guide"} · {message.source === "local-model" ? "Explained by the on-device model; figures calculated by FinPilot" : "Verified local answer"}
                      </p>
                    )}
                  </div>
                  {message.role === "user" && <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--surface-hover)] text-[var(--text-secondary)]"><UserRound size={15} /></span>}
                </div>
              ))}
              {loading && <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]"><span className="h-2 w-2 animate-pulse rounded-full bg-[var(--primary)]" />Finny is checking your records…</div>}
            </div>

            <div className="border-t border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">Try one of these</p>
                <span className="text-[10px] text-[var(--text-muted)]">Suggestions refresh · your recent prompts stay on this device</span>
              </div>
              <div className="mb-3 flex flex-wrap gap-2">
                {visibleSuggestions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    disabled={!readyToAsk}
                    onClick={() => void ask(item)}
                    className="rounded-full border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {item}
                  </button>
                ))}
              </div>
              <form onSubmit={(event) => { event.preventDefault(); void ask(question); }} className="flex items-center gap-2">
                <input
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  maxLength={500}
                  placeholder={authReady && user && !dataReady ? "Loading your private records…" : "Ask Finny about money…"}
                  aria-label="Ask Finny a money question"
                  className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--primary)]"
                />
                <button type="submit" disabled={!question.trim() || !readyToAsk} aria-label="Send question" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--primary)] text-[var(--primary-contrast)] transition-colors hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-45">
                  <Send size={17} />
                </button>
              </form>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[10px] text-[var(--text-muted)]">
                  <ShieldCheck size={13} className="text-[var(--success)]" />
                  Questions and calculations stay in this browser.
                  <span className="text-[10px] text-[var(--text-muted)]">{modelStatusText}</span>
                </div>
                {canEnableModel && (
                  <button type="button" onClick={startModel} className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[var(--primary)] hover:underline">
                    <Cpu size={13} /> {modelStatus === "error" ? "Retry free AI setup" : "Enable free on-device AI"}
                  </button>
                )}
                {modelStatus === "loading" && <span className="text-[10px] font-semibold text-[var(--primary)]">Preparing model… {Math.round(modelProgress)}%</span>}
                {modelStatus === "ready" && <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--success)]"><ShieldCheck size={12} /> Free local AI ready</span>}
              </div>
              {modelStatus === "loading" && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-hover)]"><div className="h-full rounded-full bg-[var(--primary)] transition-[width]" style={{ width: modelProgress + "%" }} /></div>}
              {modelError && <p role="status" className="mt-2 text-[10px] text-[var(--warning)]">{modelError}</p>}
              {!user && <p className="mt-2 text-[10px] text-[var(--text-muted)]">Sign in to ask questions about your own spending, bills and savings. <Link to="/login" className="font-semibold text-[var(--primary)] hover:underline">Sign in <ArrowUpRight className="inline" size={11} /></Link></p>}
            </div>
          </div>
        </div>
        <p className="mx-auto mt-4 max-w-4xl text-center text-[11px] leading-relaxed text-[var(--text-muted)]">
          Voice questions and spoken replies in English and Hindi are planned for a future update. Finny is a budgeting guide, not an investment, tax or legal adviser.
        </p>
      </div>
    </section>
  );
}
