import { Sparkles } from "lucide-react";
import { PipChatPanel } from "../assistant/PipChatPanel";
import { PipMascot } from "../assistant/PipMascot";
import { usePipAssistant } from "../assistant/PipAssistantContext";

export function AskFinPilotSection() {
  const { mascotAction, motionKey, financialState } = usePipAssistant();
  const actionCaption = mascotAction === "counting"
    ? "Pip is counting notes and checking the numbers."
    : mascotAction === "coin-toss"
      ? "Pip is checking your savings progress."
      : mascotAction === "reviewing"
        ? "Pip is carefully reviewing the payment patterns."
        : mascotAction === "celebrating"
          ? "Pip has an update for you."
          : "Your friendly money companion is ready to help.";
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
              <PipMascot variant="hero" action={mascotAction} motionKey={motionKey} expression={financialState.expression} outfit={financialState.outfit}/>
              <div className="relative z-10 -mt-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface)]/90 px-4 py-2 text-sm font-semibold text-[var(--text-primary)] shadow-lg backdrop-blur">Hey, I’m Pip. Let’s make money clearer.</div>
              <p className="relative z-10 mt-3 max-w-xs text-center text-xs text-[var(--text-muted)]" aria-live="polite">{actionCaption}</p>
            </div>
            <div className="relative flex min-w-0 flex-col p-4 sm:p-6 lg:p-7"><PipChatPanel variant="home"/></div>
          </div>
        </div>
      </div>
    </section>
  );
}
