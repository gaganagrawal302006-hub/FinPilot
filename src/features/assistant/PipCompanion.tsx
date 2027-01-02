import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { MessageCircle, X } from "lucide-react";
import { PipMascot } from "./PipMascot";
import { PipChatPanel } from "./PipChatPanel";
import { PipModelDownloadControl } from "./PipModelDownloadControl";
import { usePipAssistant } from "./PipAssistantContext";

export function PipCompanion() {
  const [open,setOpen]=useState(false);
  const {mascotAction,motionKey,financialState,modelStatus,modelInstalled}=usePipAssistant();
  const location=useLocation();
  const isSettingsPage=location.pathname==="/app/settings";
  const modelPanelVisible=modelStatus==="loading"||modelStatus==="error"||(!modelInstalled&&(modelStatus==="available"||modelStatus==="ready"));
  useEffect(()=>{
    if(!open)return undefined;
    const closeOnEscape=(event:KeyboardEvent)=>{if(event.key==="Escape")setOpen(false);};
    window.addEventListener("keydown",closeOnEscape);
    return ()=>window.removeEventListener("keydown",closeOnEscape);
  },[open]);
  return <div className={"fp-pip-companion"+(modelPanelVisible?" fp-pip-companion--model-visible":"")}>
    <PipModelDownloadControl variant={open?"drawer":"dock"} hidden={isSettingsPage}/>
    {open ? <div id="pip-companion-panel" className="fp-pip-companion-drawer" role="dialog" aria-label="Ask Pip, your FinPilot money guide" aria-modal="false"><PipChatPanel variant="drawer" onClose={()=>setOpen(false)}/></div> : null}
    <button type="button" className="fp-pip-companion-trigger" onClick={()=>setOpen(value=>!value)} aria-expanded={open} aria-controls="pip-companion-panel" aria-label={open?"Close Pip assistant":"Ask Pip for money help"}>
      <span className="fp-pip-companion-avatar"><PipMascot variant="avatar" action={mascotAction} motionKey={motionKey} expression={financialState.expression} outfit={financialState.outfit}/></span>
      <span className="fp-pip-companion-label">{open?"Close Pip":"Ask Pip"}</span>
      <span className="fp-pip-companion-icon" aria-hidden="true">{open?<X size={15}/>:<MessageCircle size={15}/>}</span>
    </button>
  </div>;
}
