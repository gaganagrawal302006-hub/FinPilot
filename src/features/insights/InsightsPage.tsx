import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Bot, CalendarDays, CheckCircle2, ClipboardList, LockKeyhole, Repeat2, Send, ShieldCheck, Sparkles, Target, TrendingUp, UserRound, WalletCards } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { formatMonthLabel } from "../../lib/dates";
import { formatMoney } from "../../lib/formatters";
import { supabase } from "../../lib/supabase";
import {
  buildFallbackMoneyAnswer,
  buildMoneyAgentPrompt,
  buildMoneyAgentSnapshot,
  buildMonthlyReview,
  getVerifiedMoneyFacts,
  moneyAgentToolLabel,
  selectMoneyAgentTool,
} from "../../lib/money-agent";

interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
  source: "hosted-ai" | "verified-rules";
  tool?: string;
}

const SUGGESTIONS = [
  "Which subscriptions might be recurring?",
  "Did any spending look unusual this month?",
  "Forecast my expenses for next month",
  "Which bills are coming up?",
];

async function callHostedMoneyCoach(prompt:string):Promise<string>{
  const {data,error}=await supabase.functions.invoke("money-coach",{body:{mode:"answer",prompt}});
  if(error)throw new Error(error.message||"Hosted Pip AI is unavailable.");
  if(!data||typeof data!=="object"||typeof (data as {answer?:unknown}).answer!=="string")throw new Error("Hosted Pip AI returned an invalid response.");
  const answer=(data as {answer:string}).answer.trim();
  if(!answer)throw new Error("Hosted Pip AI returned an empty response.");
  return answer;
}

function ForecastIllustration() {
  return (
    <div className="fp-forecast-illustration hidden h-24 w-32 shrink-0 items-center justify-center sm:flex" aria-hidden="true">
      <svg viewBox="0 0 128 96" className="h-full w-full" fill="none">
        <circle cx="94" cy="25" r="20" fill="var(--primary-soft)" />
        <circle cx="94" cy="25" r="12" stroke="var(--primary)" strokeOpacity=".65" strokeWidth="1.5" />
        <path d="M89 25h10M94 20v10" stroke="var(--primary)" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M12 75h104" stroke="var(--border-strong)" strokeWidth="1.2" strokeLinecap="round" />
        <rect x="20" y="52" width="13" height="23" rx="4" fill="var(--primary-soft)" />
        <rect x="41" y="41" width="13" height="34" rx="4" fill="var(--primary-soft)" />
        <rect x="62" y="29" width="13" height="46" rx="4" fill="var(--primary)" fillOpacity=".72" />
        <path d="m18 43 23-9 20 2 18-16 12 3" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="3 4" />
        <circle cx="79" cy="20" r="3" fill="var(--hero-spark)" />
        <circle cx="18" cy="36" r="2" fill="var(--hero-spark)" />
      </svg>
    </div>
  );
}

function forecastHistoryLabel(confidence: string): string {
  if (confidence === "high") return "Based on a steady history";
  if (confidence === "medium") return "Based on some history";
  if (confidence === "low") return "Early estimate";
  return "Add more history to see an estimate";
}

function goalStatusLabel(status: string): string {
  switch (status) {
    case "on_track": return "Looks on track";
    case "at_risk": return "May need a new plan";
    case "past_due": return "Date has passed";
    case "reached": return "Goal reached";
    default: return "Need more history";
  }
}

export function InsightsPage() {
  const { user, transactions, commitments, budgets, goals, activeMonth } = useFinPilot();
  const snapshot = useMemo(
    () => buildMoneyAgentSnapshot(transactions, commitments, budgets, goals, activeMonth),
    [transactions, commitments, budgets, goals, activeMonth],
  );
  const verifiedFacts = useMemo(() => getVerifiedMoneyFacts(snapshot), [snapshot]);
  const monthlyReview = useMemo(() => buildMonthlyReview(snapshot), [snapshot]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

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
    setModelStatusText("Starting the free model download…");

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
        setModelStatusText("Ready. Questions are answered on this device.");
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
        setModelStatusText("The local model could not start. Your private insights are still available.");
      }
    };
    worker.onerror = (event) => {
      const error = new Error(event.message || "The on-device model failed to load.");
      setModelError(error.message);
      setModelStatus("error");
      setModelStatusText("The local model could not start. Your private insights are still available.");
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

  const ask = async (text: string) => {
    const prompt = text.trim();
    if (!prompt || loading) return;
    setQuestion("");
    setLoading(true);
    setMessages((previous) => [...previous, {
      id: crypto.randomUUID(), role: "user", text: prompt, source: "verified-rules",
    }]);

    const selectedTool = moneyAgentToolLabel(selectMoneyAgentTool(prompt));
    const verifiedAnswer = buildFallbackMoneyAnswer(prompt, snapshot);
    let answer = verifiedAnswer;
    let source: Message["source"] = "verified-rules";
    if (user) {
      try {
        answer = await callHostedMoneyCoach(buildMoneyAgentPrompt(prompt, snapshot));
        source = "hosted-ai";
      } catch {
        // Verified local answers remain available when hosted AI is unavailable or out of quota.
      }
    }
    setMessages((previous) => [...previous, {
      id: crypto.randomUUID(), role: "assistant", text: answer, source, tool: selectedTool,
    }]);
    setLoading(false);
  };

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <section className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-4 shadow-sm animate-page-enter sm:px-5">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]"><Sparkles size={19}/></span>
            <h2 className="text-2xl font-bold tracking-tight">Your AI money guide</h2>
            <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-1 text-[10px] font-semibold text-[var(--primary)]">Hosted Qwen · fallback included</span>
          </div>
          <p className="max-w-2xl text-sm text-[var(--text-secondary)]">A friendly view of where your money goes, which payments may repeat, and what could be coming up in {formatMonthLabel(activeMonth)}.</p>
        </div>
        <ForecastIllustration />
      </section>

      <Card padding="none" className="overflow-hidden">
        <div className="flex items-center gap-3 border-b border-[var(--border)] bg-[var(--surface-soft)] px-4 py-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"><Bot size={19}/></span>
          <div><p className="text-sm font-semibold">FinPilot Money Agent</p><p className="text-[11px] text-[var(--text-muted)]">Spending · bills · budgets · savings</p></div>
          <span className="ml-auto flex items-center gap-1.5 text-[10px] font-semibold text-[var(--primary)]"><LockKeyhole size={13}/> Hosted AI · verified calculations</span>
        </div>

        <div ref={scrollRef} className="max-h-[min(52vh,540px)] min-h-[260px] space-y-4 overflow-y-auto p-4 sm:p-5">
          {messages.length === 0 && <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-4">
            <p className="text-sm font-semibold">I can help you understand your money.</p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">{buildFallbackMoneyAnswer("Give me a monthly overview.", snapshot)}</p>
            <p className="mt-3 text-[11px] text-[var(--text-muted)]">Try one of the suggested questions below, or ask in your own words.</p>
          </div>}
          {messages.map((message) => <div key={message.id} className={`flex gap-2.5 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
            {message.role === "assistant" && <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"><Bot size={15}/></span>}
            <div className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${message.role === "user" ? "bg-[var(--chat-user-bg)] text-[var(--chat-user-text)]" : "border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-primary)]"}`}>
              <p className="whitespace-pre-wrap">{message.text}</p>
              {message.role === "assistant" && <p className="mt-2 text-[10px] text-[var(--text-muted)]">Tool: {message.tool ?? "Monthly overview"} · {message.source === "hosted-ai" ? "Explained by hosted Qwen; figures calculated by FinPilot" : "Verified deterministic answer from your saved records"}</p>}
            </div>
            {message.role === "user" && <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--surface-hover)] text-[var(--text-secondary)]"><UserRound size={15}/></span>}
          </div>)}
          {loading && <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]"><span className="h-2 w-2 animate-pulse rounded-full bg-[var(--primary)]"/><span>Checking your financial records…</span></div>}
        </div>

        <div className="border-t border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4">
          <p className="mb-2 text-[11px] font-medium text-[var(--text-muted)]">Try asking</p>
          <div className="mb-3 flex flex-wrap gap-2">{SUGGESTIONS.map((item) => <button key={item} type="button" disabled={loading} onClick={() => void ask(item)} className="rounded-full border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3 py-1.5 text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:text-[var(--text-primary)] disabled:opacity-50">{item}</button>)}</div>
          <form onSubmit={(event) => { event.preventDefault(); void ask(question); }} className="flex items-center gap-2">
            <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask about spending, bills or savings…" aria-label="Ask FinPilot Money Agent" className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--primary)]"/>
            <Button type="submit" variant="primary" magnetic loading={loading} loadingLabel="Thinking…" disabled={!question.trim()} aria-label="Send question"><Send size={16}/></Button>
          </form>
        </div>
      </Card>

      <Card className="space-y-4">
        <div>
          <div className="flex items-center gap-2"><ClipboardList size={17} className="text-[var(--primary)]"/><h3 className="text-sm font-semibold text-[var(--text-primary)]">Monthly money check-in · {formatMonthLabel(activeMonth)}</h3></div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">A few things worth knowing, followed by simple next steps.</p>
        </div>
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]"><CheckCircle2 size={14} className="text-[var(--success)]"/> What's happening</p>
          {monthlyReview.observations.slice(0, 6).map((item, index) => (
            <div key={index} className="flex items-start gap-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)]" />
              <span>{item}</span>
            </div>
          ))}
        </div>
        <div className="space-y-2 border-t border-[var(--border)] pt-3">
          <p className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]"><Target size={14} className="text-[var(--primary)]"/> A few helpful next steps</p>
          {monthlyReview.actionItems.map((item, index) => (
            <div key={index} className="flex items-start gap-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[var(--primary-soft)] text-[9px] font-semibold text-[var(--primary)]">{index + 1}</span>
              <span>{item}</span>
            </div>
          ))}
        </div>
        {snapshot.goals.length > 0 && (
          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <p className="text-xs font-semibold text-[var(--text-primary)]">Savings goal pace</p>
            {snapshot.goals.map((goal) => (
              <div key={goal.name} className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[var(--text-primary)]">{goal.name}</p>
                  <span className="rounded-full bg-[var(--surface)] px-2 py-1 text-[10px] text-[var(--text-secondary)]">{goalStatusLabel(goal.feasibilityStatus)}</span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {formatMoney(goal.savedMinor)} saved · {formatMoney(goal.remainingMinor)} remaining · target {goal.targetDate}
                </p>
                <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                  Aim for about {formatMoney(goal.requiredMonthlySavingMinor)} each month · recent monthly difference: {goal.averageMonthlySurplusMinor === null ? "not enough history yet" : formatMoney(goal.averageMonthlySurplusMinor)}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-4">
        <div>
          <div className="flex items-center gap-2"><TrendingUp size={17} className="text-[var(--primary)]"/><h3 className="text-sm font-semibold text-[var(--text-primary)]">What may be coming up</h3></div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">A simple look ahead using the activity and bills you've added. Estimates can change.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
            <div className="mb-1 flex items-center gap-2 text-[var(--primary)]"><TrendingUp size={14}/><p className="text-[11px] text-[var(--text-muted)]">Likely expenses next month</p></div>
            <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--text-primary)]">
              {snapshot.expenseForecast.totalForecastMinor === null ? "Not enough data" : formatMoney(snapshot.expenseForecast.totalForecastMinor)}
            </p>
            <p className="mt-1 text-[10px] text-[var(--text-muted)]">
              {snapshot.expenseForecast.monthsObserved} months with expense records
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
            <div className="mb-1 flex items-center gap-2 text-[var(--primary)]"><CalendarDays size={14}/><p className="text-[11px] text-[var(--text-muted)]">Bills already scheduled</p></div>
            <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--text-primary)]">
              {formatMoney(snapshot.expenseForecast.scheduledCommitmentsMinor)}
            </p>
            <p className="mt-1 text-[10px] text-[var(--text-muted)]">
              {snapshot.expenseForecast.scheduledCommitments.length} scheduled next month
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
            <div className="mb-1 flex items-center gap-2 text-[var(--primary)]"><Repeat2 size={14}/><p className="text-[11px] text-[var(--text-muted)]">Payments that look regular</p></div>
            <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--text-primary)]">
              {snapshot.recurringPayments.length}
            </p>
            <p className="mt-1 text-[10px] text-[var(--text-muted)]">Suggestions for you to check</p>
          </div>
          <div className="fp-insight-tile rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
            <div className="mb-1 flex items-center gap-2 text-[var(--primary)]"><WalletCards size={14}/><p className="text-[11px] text-[var(--text-muted)]">Already used or planned</p></div>
            <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--text-primary)]">
              {snapshot.budgets.length > 0
                ? formatMoney(snapshot.budgets.reduce((sum, item) => sum + item.committedMinor, 0))
                : "No limits set"}
            </p>
            <p className="mt-1 text-[10px] text-[var(--text-muted)]">
              {snapshot.budgets.length > 0
                ? "Includes recorded spending and upcoming bills in budgeted categories."
                : "Add a spending limit to see what you have already planned."}
            </p>
          </div>
        </div>

        {snapshot.expenseForecast.totalForecastMinor !== null && (
          <div className="rounded-xl border border-[var(--border)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[var(--text-primary)]">Estimated range for {snapshot.expenseForecast.nextMonthKey}</p>
              <span className="rounded-full bg-[var(--surface-soft)] px-2 py-1 text-[10px] text-[var(--text-secondary)]">
                {forecastHistoryLabel(snapshot.expenseForecast.confidence)}
              </span>
            </div>
            <p className="mt-1 text-sm tabular-nums text-[var(--text-primary)]">
              {formatMoney(snapshot.expenseForecast.lowerBoundMinor ?? 0)} – {formatMoney(snapshot.expenseForecast.upperBoundMinor ?? 0)}
            </p>
            <p className="mt-1 text-[10px] text-[var(--text-muted)]">
              About {formatMoney(snapshot.expenseForecast.baseForecastMinor ?? 0)} from past spending, plus {formatMoney(snapshot.expenseForecast.scheduledCommitmentsMinor)} in scheduled bills. Regular payments are counted once, not twice.
            </p>
            {snapshot.expenseForecast.categories.length > 0 && (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {snapshot.expenseForecast.categories.slice(0, 4).map((item) => (
                  <div key={item.category} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--text-secondary)]">{item.category}</span>
                    <span className="font-medium tabular-nums text-[var(--text-primary)]">{formatMoney(item.estimatedAmountMinor)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {snapshot.anomalies.length > 0 ? (
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]"><AlertTriangle size={15} className="text-[var(--warning)]"/> Worth a second look</p>
            {snapshot.anomalies.slice(0, 4).map((item) => (
              <div key={item.id} className="rounded-xl border border-[var(--warning)]/30 bg-[var(--warning-soft)] p-3">
                <p className="text-xs font-semibold text-[var(--text-primary)]">{item.title}</p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{item.detail}</p>
                <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                  {formatMoney(item.amountMinor)} recorded vs {formatMoney(item.baselineMinor)} historical baseline
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--text-muted)]">Nothing has stood out in the records checked so far. FinPilot can spot more as you add activity over time.</p>
        )}

        {snapshot.recurringPayments.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--text-primary)]">Possible recurring payments</p>
            {snapshot.recurringPayments.slice(0, 4).map((item) => (
              <div key={item.key} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[var(--text-secondary)]">{item.merchant} · {item.frequency} · {item.occurrences} payments</span>
                <span className="font-medium tabular-nums text-[var(--text-primary)]">{formatMoney(item.expectedAmountMinor)}</span>
              </div>
            ))}
            <p className="text-[10px] text-[var(--text-muted)]">These payments look regular, but they are not confirmed subscriptions. Review them in Bills before adding them.</p>
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <div><h3 className="text-sm font-semibold">Verified from your records</h3><p className="mt-1 text-xs text-[var(--text-muted)]">These figures are calculated by FinPilot, not guessed by the language model.</p></div>
        <ul className="space-y-2">{verifiedFacts.slice(0, 7).map((fact, index) => <li key={index} className="flex items-start gap-2 text-xs leading-relaxed text-[var(--text-secondary)]"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--success)]"/>{fact}</li>)}</ul>
      </Card>

      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-[var(--text-muted)]"><ShieldCheck size={14} className="mt-0.5 shrink-0"/> FinPilot calculates the figures shown above. For signed-in AI explanations, your question and relevant verified financial summary are sent to the configured hosted AI provider. Use synthetic records in public demos. If hosted AI is unavailable or out of quota, verified deterministic answers remain available.</p>
    </div>
  );
}
