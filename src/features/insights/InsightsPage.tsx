import { useEffect, useRef, useState } from "react";
import { Bot, Send, Sparkles, UserRound } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { supabase } from "../../lib/supabase";
import { formatMonthLabel } from "../../lib/dates";

interface Message { id: string; role: "user" | "assistant"; text: string; }

const SUGGESTIONS = [
  "Which category increased the most?",
  "What should I watch next month?",
  "Are any of my bills higher than expected?",
  "How can I reduce my spending?",
];

export function InsightsPage() {
  const { activeMonth } = useFinPilot();
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [aiConnected, setAiConnected] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const ask = async (text: string) => {
    const prompt = text.trim();
    if (!prompt || loading) return;
    setQuestion("");
    setError("");
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "user", text: prompt }]);
    setLoading(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("money-coach", {
        body: { monthKey: activeMonth, question: prompt },
      });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      if (!data?.answer) throw new Error("FinPilot couldn't prepare an answer. Please try again.");
      setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "assistant", text: data.answer }]);
      setAiConnected(true);
    } catch (cause) {
      setAiConnected(false);
      setError(cause instanceof Error ? cause.message : "The money guide is unavailable right now.");
    } finally { setLoading(false); }
  };

  useEffect(() => {
    if (messages.length === 0) void ask("Review my recorded spending for this month. Tell me what increased, what bills are coming up, and one useful thing I can do next.");
    // Run the first review when the selected month changes only when the chat is empty.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMonth]);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); }, [messages, loading]);

  return <div className="mx-auto max-w-4xl space-y-5">
    <section className="space-y-1"><div className="flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]"><Sparkles size={19}/></span><h2 className="text-2xl font-bold tracking-tight">Your AI money guide</h2></div><p className="text-sm text-[var(--text-secondary)]">Understand what changed, what may be coming next and what you can do about it. Based on your records for {formatMonthLabel(activeMonth)}.</p></section>
    <Card padding="none" className="overflow-hidden">
      <div className="flex items-center gap-3 border-b border-[var(--border)] bg-[var(--surface-soft)] px-4 py-3"><span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"><Bot size={19}/></span><div><p className="text-sm font-semibold">FinPilot</p><p className="text-[11px] text-[var(--text-muted)]">AI-powered explanations from your saved records</p></div><span className={`ml-auto rounded-full px-2.5 py-1 text-[10px] font-semibold ${aiConnected ? "bg-[var(--success-soft)] text-[var(--success)]" : "bg-[var(--warning-soft)] text-[var(--warning)]"}`}>{aiConnected ? "AI ready" : "Setup needed"}</span></div>
      <div ref={scrollRef} className="max-h-[min(60vh,620px)] min-h-[300px] space-y-4 overflow-y-auto p-4 sm:p-5">
        {messages.length === 0 && !loading && <p className="py-12 text-center text-sm text-[var(--text-muted)]">Preparing your money review…</p>}
        {messages.map((message) => <div key={message.id} className={`flex gap-2.5 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
          {message.role === "assistant" && <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"><Bot size={15}/></span>}
          <div className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${message.role === "user" ? "bg-[var(--chat-user-bg)] text-[var(--chat-user-text)]" : "border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-primary)]"}`}>{message.text}</div>
          {message.role === "user" && <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--surface-hover)] text-[var(--text-secondary)]"><UserRound size={15}/></span>}
        </div>)}
        {loading && <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]"><span className="h-2 w-2 animate-pulse rounded-full bg-[var(--primary)]"/><span>Looking at your latest records…</span></div>}
      </div>
      {error && <div role="alert" className="mx-4 mb-3 rounded-xl bg-[var(--danger-soft)] px-3 py-2.5 text-xs text-[var(--danger)]">{error}</div>}
      <div className="border-t border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4">
        <p className="mb-2 text-[11px] font-medium text-[var(--text-muted)]">Try asking</p>
        <div className="mb-3 flex flex-wrap gap-2">{SUGGESTIONS.map((item) => <button key={item} type="button" disabled={loading} onClick={() => void ask(item)} className="rounded-full border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3 py-1.5 text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:text-[var(--text-primary)] disabled:opacity-50">{item}</button>)}</div>
        <form onSubmit={(event) => { event.preventDefault(); void ask(question); }} className="flex items-center gap-2">
          <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask about your spending, bills or savings…" aria-label="Ask your money guide" className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--primary)]"/>
          <Button type="submit" variant="primary" disabled={loading || !question.trim()} aria-label="Send question"><Send size={16}/></Button>
        </form>
      </div>
    </Card>
    <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">FinPilot sends a summary of your recorded income, expenses, bills, budgets and savings goals to OpenAI to prepare answers. It does not send bank credentials. AI explanations can be wrong; check important amounts against your original records.</p>
  </div>;
}
