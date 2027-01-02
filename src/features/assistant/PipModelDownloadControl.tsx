import { useState } from "react";
import { CheckCircle2, Download, Info, Maximize2, Minimize2, RefreshCw, Sparkles, Trash2, X } from "lucide-react";
import { usePipAssistant } from "./PipAssistantContext";

type PipModelDownloadControlProps = { variant: "dock" | "drawer" | "settings"; hidden?: boolean };

export function PipModelDownloadControl({ variant, hidden = false }: PipModelDownloadControlProps) {
  const { modelStatus, modelProgress, modelStatusText, modelError, modelInstalled, startLocalModel, cancelLocalModel, deleteLocalModel } = usePipAssistant();
  const [infoOpen, setInfoOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const isLoading = modelStatus === "loading";
  const isError = modelStatus === "error";
  const isUnsupported = modelStatus === "unsupported";
  const shouldShowDock = isLoading || isError || (!modelInstalled && (modelStatus === "available" || modelStatus === "ready"));

  if (hidden && variant !== "settings") return <div aria-hidden="true" className="fp-pip-model-control fp-pip-model-control--hidden"/>;
  if (variant !== "settings" && !shouldShowDock) return null;

  const handleDelete = async () => {
    if (!modelInstalled || isLoading) return;
    if (!window.confirm("Delete the optional Pip AI model from this browser? Pip's core finance features will still work.")) return;
    try { await deleteLocalModel(); } catch { /* Shared model status displays the fallback state. */ }
  };

  const progress = Math.max(0, Math.min(100, Math.round(modelProgress)));
  const info = "One-time 0.5–0.8 GB download. Runs in this browser; may improve wording and intent understanding. Core finance tools work without it.";

  if (isLoading && minimized) {
    return (
      <div className="fp-pip-model-control fp-pip-model-control--minimized" role="status" aria-live="polite">
        <button type="button" className="fp-pip-model-minimized-main" onClick={() => setMinimized(false)} aria-label="Expand Pip AI download status">
          <Sparkles size={15}/><span>Downloading Pip AI · {progress}%</span><Maximize2 size={14}/>
        </button>
        <button type="button" className="fp-pip-model-icon-button" onClick={cancelLocalModel} aria-label="Cancel model download" title="Cancel download"><X size={15}/></button>
      </div>
    );
  }

  return (
    <section className={[
      "fp-pip-model-control",
      variant === "settings" ? "fp-pip-model-control--settings" : "",
      variant === "drawer" ? "fp-pip-model-control--drawer" : "fp-pip-model-control--dock",
      hidden ? "fp-pip-model-control--hidden" : "",
    ].filter(Boolean).join(" ")} aria-label="Optional Pip AI model">
      <div className="fp-pip-model-control-heading">
        <span className="fp-pip-model-sparkle" aria-hidden="true">
          {modelStatus === "ready" ? <CheckCircle2 size={17}/> : <Sparkles size={17}/>}
        </span>
        <div className="min-w-0 flex-1">
          <p className="fp-pip-model-title">
            {isLoading ? "Downloading Pip AI" : isError ? "Pip AI needs a retry" : isUnsupported ? "Optional AI unavailable" : modelStatus === "ready" && !modelInstalled ? "Qwen download is no longer saved" : modelStatus === "ready" ? "Pip AI is ready" : modelInstalled ? "Pip AI is downloaded" : "Make Pip smarter"}
          </p>
          <p className="fp-pip-model-subtitle">
            {isLoading ? "Switch pages freely. Download continues while FinPilot stays open." : isError ? "Pip's verified finance tools still work normally." : isUnsupported ? "This browser cannot run the optional local model." : modelStatus === "ready" && !modelInstalled ? "Your browser cache was cleared. Download Qwen again for future visits." : modelInstalled ? "Saved on this browser · activates when needed." : "Optional on-device AI for more flexible replies."}
          </p>
        </div>
        <button type="button" className="fp-pip-model-icon-button" onClick={() => setInfoOpen((open) => !open)} aria-label="About the Pip AI model download" aria-expanded={infoOpen} title="About this download"><Info size={16}/></button>
        {isLoading ? <button type="button" className="fp-pip-model-icon-button" onClick={() => setMinimized(true)} aria-label="Minimize download panel" title="Minimize; download continues"><Minimize2 size={16}/></button> : null}
      </div>

      {infoOpen ? <p className="fp-pip-model-info">{info}</p> : null}

      {isLoading ? (
        <div className="fp-pip-model-progress">
          <div className="flex items-center justify-between gap-3 text-[11px] text-[var(--text-secondary)]">
            <span className="min-w-0 truncate" title={modelStatusText}>{modelStatusText || "Preparing the local model…"}</span>
            <span className="shrink-0 font-semibold tabular-nums">{progress}%</span>
          </div>
          <div className="fp-pip-model-progress-track" role="progressbar" aria-label="Pip AI model download" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <div className="fp-pip-model-progress-fill" style={{ width: Math.max(progress, 4) + "%" }}/>
          </div>
          <button type="button" className="fp-pip-model-secondary-action" onClick={cancelLocalModel}>Cancel download</button>
        </div>
      ) : null}

      {isError ? <p role="status" className="fp-pip-model-error">{modelStatusText || modelError || "The local model could not start. Try again."}</p> : null}
      {isUnsupported ? <p className="fp-pip-model-info">Pip's verified finance calculations and normal chat continue without the model.</p> : null}

      {!isLoading && !isUnsupported && !isError && !modelInstalled && (modelStatus === "available" || modelStatus === "ready") ? (
        <button type="button" className="fp-pip-model-download-button" onClick={() => { setMinimized(false); startLocalModel(); }}>
          <Download size={15}/> {modelStatus === "ready" ? "Download Qwen again" : "Download for better replies"}
        </button>
      ) : null}

      {isError ? <button type="button" className="fp-pip-model-download-button" onClick={() => { setMinimized(false); startLocalModel(); }}><RefreshCw size={15}/> Retry model</button> : null}

      {modelInstalled && !isLoading && variant === "settings" ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--success)]"><CheckCircle2 size={14}/> Downloaded on this browser</p>
          <button type="button" className="fp-pip-model-secondary-action" onClick={() => void handleDelete()}><Trash2 size={13}/> Delete model</button>
        </div>
      ) : null}
    </section>
  );
}
