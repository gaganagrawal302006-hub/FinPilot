import { useEffect, useState } from "react";
import { MessageCircle, X } from "lucide-react";
import { PipMascot } from "./PipMascot";
import { PipChatPanel } from "./PipChatPanel";
import { usePipAssistant } from "./PipAssistantContext";
import { useFinPilot } from "../../app/providers/FinPilotContext";

export function PipCompanion() {
  const [open,setOpen]=useState(false);
  const {mascotAction,motionKey,financialState}=usePipAssistant();
  const {preferences}=useFinPilot();
  const pipDisplayName=preferences.pipDisplayName || "Pip";
  useEffect(()=>{
    if(!open)return undefined;
    const closeOnEscape=(event:KeyboardEvent)=>{if(event.key==="Escape")setOpen(false);};
    window.addEventListener("keydown",closeOnEscape);
    return ()=>window.removeEventListener("keydown",closeOnEscape);
  },[open]);
  return <div className="fp-pip-companion">
    {open ? <div id="pip-companion-panel" className="fp-pip-companion-drawer" role="dialog" aria-label={`Ask ${pipDisplayName}, your FinPilot money guide`} aria-modal="false"><PipChatPanel variant="drawer" onClose={()=>setOpen(false)}/></div> : null}
    <button type="button" className="fp-pip-companion-trigger" onClick={()=>setOpen(value=>!value)} aria-expanded={open} aria-controls="pip-companion-panel" aria-label={open?"Close money assistant":`Ask ${pipDisplayName} for money help`}>
      <span className="fp-pip-companion-avatar"><PipMascot variant="avatar" action={mascotAction} motionKey={motionKey} expression={financialState.expression} outfit={financialState.outfit}/></span>
      <span className="fp-pip-companion-label">{open?"Close":`Ask ${pipDisplayName}`}</span>
      <span className="fp-pip-companion-icon" aria-hidden="true">{open?<X size={15}/>:<MessageCircle size={15}/>}</span>
    </button>
  </div>;
}
