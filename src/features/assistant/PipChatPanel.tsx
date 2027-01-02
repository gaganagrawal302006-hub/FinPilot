import { useEffect, useRef } from "react";
import { ArrowRight, Bot, Mic, MicOff, Send, ShieldCheck, Sparkles, Volume2, X } from "lucide-react";
import { Link } from "react-router-dom";
import { usePipAssistant } from "./PipAssistantContext";
import { PipMascot } from "./PipMascot";

interface PipChatPanelProps { variant?: "home" | "drawer"; onClose?: () => void; }

export function PipChatPanel({ variant = "home", onClose }: PipChatPanelProps) {
  const { messages, question, setQuestion, questionInputMode, setQuestionInputMode, ask, suggestions, loading, snapshotReady, isPersonal, modeLabel, personalLink, modelStatus, modelProgress, modelStatusText, modelError, startLocalModel, mascotAction, motionKey, financialState,voiceLanguage,setVoiceLanguage,learnedAliases,clearLearnedAliases,isListening,isSpeaking,voiceError,voiceDisclosure,startVoiceInput,stopVoiceInput,stopSpeaking } = usePipAssistant();
  const scrollRef = useRef<HTMLDivElement>(null);
  const compact = variant === "drawer";
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  return (
    <div className={compact ? "fp-pip-chat-panel fp-pip-chat-panel--drawer" : "fp-pip-chat-panel fp-pip-chat-panel--home"}>
      <header className="flex items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <PipMascot variant="avatar" action={mascotAction} motionKey={motionKey} expression={financialState.expression} outfit={financialState.outfit}/>
          <div className="min-w-0"><h3 className="truncate text-base font-bold text-[var(--text-primary)]">Ask Pip</h3><p className="truncate text-xs text-[var(--text-secondary)]">{modeLabel}</p></div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-[var(--success)]/25 bg-[var(--success-soft)] px-2.5 py-1 text-[10px] font-semibold text-[var(--success)] sm:inline-flex"><ShieldCheck size={12}/> Free · private by design</span>
          {onClose ? <button type="button" onClick={onClose} aria-label="Close Pip assistant" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"><X size={17}/></button> : null}
        </div>
      </header>
      <div ref={scrollRef} className="fp-pip-messages mt-4 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--bg)]/80 p-3 sm:p-4" aria-live="polite">
        {messages.map((message) => (
          <div key={message.id} className={"flex " + (message.role === "user" ? "justify-end" : "justify-start")}>
            <div className={"max-w-[92%] rounded-2xl px-3.5 py-3 text-sm leading-relaxed " + (message.role === "user" ? "rounded-br-md bg-[var(--primary)] text-[var(--primary-contrast)]" : "rounded-bl-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]")}>
              {message.role === "assistant" ? <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--primary)]"><Bot size={12}/>{message.tool ?? "Pip · Money Guide"}</div> : null}
              <p className="whitespace-pre-line">{message.text}</p>
              {message.source ? <p className="mt-2 text-[10px] text-[var(--text-muted)]">{message.source}</p> : null}
            </div>
          </div>
        ))}
        {loading ? <div className="flex items-center gap-2 px-2 py-1 text-xs text-[var(--text-muted)]"><span className="h-2 w-2 animate-pulse rounded-full bg-[var(--primary)]"/> Pip is checking the numbers…</div> : null}
        {!snapshotReady ? <p className="text-xs text-[var(--text-muted)]">Your records are being prepared. You can ask as soon as they are ready.</p> : null}
      </div>
      <div className="mt-3">
        <div className="mb-2 flex items-center justify-between gap-2"><p className="text-xs font-semibold text-[var(--text-secondary)]">Suggested next questions</p><span className="text-[10px] text-[var(--text-muted)]">Adapts to recent topics</span></div>
        <div className="flex flex-wrap gap-2">
          {suggestions.map((item) => <button key={item.tool} type="button" onClick={() => void ask(item.text,"text")} disabled={!snapshotReady || loading} className="rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--primary)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50">{item.text}</button>)}
        </div>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); void ask(question,questionInputMode); }} className="mt-3 flex items-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-2 shadow-sm focus-within:border-[var(--primary)]">
        <input value={question} onChange={(event) => {setQuestion(event.target.value);setQuestionInputMode("text");}} disabled={!snapshotReady || loading} maxLength={500} aria-label="Ask Pip a money question" placeholder={snapshotReady ? "Try: chai par 50rs kharch kiye, gajar li 46rs…" : "Loading your records…"} className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] disabled:opacity-60"/>
        <button type="submit" aria-label="Send question to Pip" disabled={!snapshotReady || loading || !question.trim()} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--primary)] text-[var(--primary-contrast)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"><Send size={16}/></button>
      </form>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {modelStatus === "available" || modelStatus === "error" ? <button type="button" onClick={startLocalModel} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--primary)]/25 bg-[var(--primary-soft)] px-3 py-2 text-xs font-semibold text-[var(--primary)] hover:border-[var(--primary)]"><Sparkles size={13}/>{modelStatus === "error" ? "Retry free AI model" : "Enable free on-device AI"}</button> : null}
          {modelStatus === "ready" ? <span className="rounded-lg bg-[var(--success-soft)] px-3 py-2 text-xs font-semibold text-[var(--success)]">On-device AI ready</span> : null}
          {modelStatus === "unsupported" ? <span className="text-[11px] text-[var(--text-muted)]">Verified-answer mode available</span> : null}
          {modelStatus === "loading" ? <span className="text-[11px] text-[var(--text-secondary)]">{modelStatusText} · {modelProgress}%</span> : null}
          {modelError ? <span role="status" className="text-[11px] text-[var(--warning)]">{modelError}</span> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={isListening?stopVoiceInput:startVoiceInput} disabled={!snapshotReady||loading} aria-pressed={isListening} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50">{isListening?<MicOff size={14}/>:<Mic size={14}/>} {isListening?"Stop listening":"Speak to Pip"}</button>
          <select aria-label="Voice input language" value={voiceLanguage} onChange={(event)=>setVoiceLanguage(event.target.value as "en"|"hi")} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-xs text-[var(--text-primary)]"><option value="en">English</option><option value="hi">हिन्दी</option></select>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)]">{questionInputMode==="voice"?<Volume2 size={14}/>:<Mic size={14}/>} {questionInputMode==="voice"?"Spoken reply for this voice turn":"Text reply for typed messages"}</span>{isSpeaking?<button type="button" onClick={stopSpeaking} className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)]">Stop voice</button>:null}
        </div>
      </div>
      {voiceError ? <p role="status" className="mt-2 text-xs text-[var(--warning)]">{voiceError}</p> : null}
      <p className="mt-2 text-[10px] leading-relaxed text-[var(--text-muted)]">{voiceDisclosure} Voice transcripts stay in the input until you send them; FinPilot does not store audio. Replies follow the way you sent each message.</p>
      {modelStatus === "loading" ? <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-hover)]"><div className="h-full rounded-full bg-[var(--primary)] transition-all" style={{ width: modelProgress + "%" }}/></div> : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
        <div className="max-w-lg text-[10px] leading-relaxed text-[var(--text-muted)]"><p>{isPersonal ? "Your answers use your signed-in records. The optional language model runs locally in your browser." : "This public preview uses fictional sample records. Sign in to ask about your own finances. No sample records are saved."}{" "}Only recent topic labels and up to 24 saved item/category names are kept in this browser; full chats and transaction amounts are not stored as memory.</p>{isPersonal&&learnedAliases.length>0?<button type="button" onClick={clearLearnedAliases} className="mt-1 text-[var(--primary)] hover:underline">Clear Pip's learned words ({learnedAliases.length})</button>:null}</div>
        <Link to={personalLink} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline">{isPersonal ? "Open private guide" : "Sign in for your data"} <ArrowRight size={13}/></Link>
      </div>
    </div>
  );
}
