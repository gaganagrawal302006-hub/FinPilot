import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { getTodayIsoDate } from "../../lib/dates";
import { formatMoney } from "../../lib/formatters";
import { buildFallbackMoneyAnswer,buildMoneyAgentPrompt,buildMoneyAgentSnapshot,moneyAgentToolLabel,selectMoneyAgentTool,type MoneyAgentTool } from "../../lib/money-agent";
import { buildPipSampleSnapshot } from "./pip-sample-data";
import { parseRecentPipTopics } from "./recent-topics";
import { getMascotActionForTool,type MascotAction } from "./mascot-behavior";
import { getPipFinancialState } from "./financial-mascot-state";
import { detectPipLanguage, getSpeechRecognitionLocale, validateModelIntent, type PipLanguage } from "./conversation-language";
import { parseConversationalTransaction, type ConversationalTransactionDraft } from "./conversational-transactions";
import { PipAssistantContext,type PipMessage,type PipModelStatus,type PipSuggestion } from "./PipAssistantContext";

type BrowserSpeechRecognition = {
 lang:string; continuous:boolean; interimResults:boolean; maxAlternatives:number; processLocally?:boolean;
 onresult:((event:{resultIndex:number;results:ArrayLike<ArrayLike<{transcript:string}> & {isFinal:boolean}>})=>void)|null;
 onerror:((event:{error:string})=>void)|null; onend:(()=>void)|null; start:()=>void; stop:()=>void; abort:()=>void;
};
type BrowserSpeechRecognitionConstructor = {
 new():BrowserSpeechRecognition;
 available?:(options:{langs:string[];processLocally:boolean})=>Promise<string>;
};
type PipSpeechWindow = Window & {SpeechRecognition?:BrowserSpeechRecognitionConstructor;webkitSpeechRecognition?:BrowserSpeechRecognitionConstructor};
type WorkerResponse =
 | {type:"progress";status:string;progress?:number;file?:string}
 | {type:"ready"} | {type:"answer";text:string} | {type:"interpretation";text:string} | {type:"error";message:string};
const RECENT_TOPICS_KEY="finpilot_ask_ai_recent_topics_v1";
function loadRecentPipTopics(): MoneyAgentTool[] {
 try {
  return parseRecentPipTopics(window.localStorage.getItem(RECENT_TOPICS_KEY));
 } catch {
  return [];
 }
}
const SUGGESTIONS:PipSuggestion[]=[
 {tool:"spending_forecast",text:"What could next month cost?"},
 {tool:"bill_tracker",text:"Which bills are coming up?"},
 {tool:"budget_monitor",text:"How much of my budget is left?"},
 {tool:"savings_planner",text:"How can I reach my savings goal?"},
 {tool:"category_comparison",text:"Which spending category is rising?"},
 {tool:"recurring_detector",text:"Do I have recurring payments?"},
 {tool:"anomaly_monitor",text:"Does anything look unusual?"}
];
const FOLLOW_UPS:Partial<Record<MoneyAgentTool,MoneyAgentTool[]>>={
 monthly_overview:["spending_forecast","budget_monitor","savings_planner"],
 recurring_detector:["bill_tracker","budget_monitor","spending_forecast"],
 anomaly_monitor:["category_comparison","budget_monitor","spending_forecast"],
 category_comparison:["budget_monitor","spending_forecast","savings_planner"],
 bill_tracker:["spending_forecast","budget_monitor","savings_planner"],
 budget_monitor:["category_comparison","bill_tracker","spending_forecast"],
 savings_planner:["budget_monitor","spending_forecast","monthly_overview"],
 spending_forecast:["bill_tracker","budget_monitor","savings_planner"]
};
const PROMPT_BY_TOOL=new Map(SUGGESTIONS.map(item=>[item.tool,item.text]));
const WELCOME:PipMessage={id:"welcome",role:"assistant",text:"Hi, I'm Pip! You can ask in English or हिन्दी. Tell me about income you received or an expense you made (for example, “I spent ₹45 on tea via UPI”), or ask about bills, budgets, savings and future spending. I'll ask when an important detail is missing."};
function getSuggestions(topics:MoneyAgentTool[]):PipSuggestion[] {
 const ordered=[...(FOLLOW_UPS[topics[0]??"monthly_overview"]??[]),...SUGGESTIONS.map(item=>item.tool)];
 const used=new Set(topics.slice(0,2)); const result:PipSuggestion[]=[];
 for(const tool of ordered){if(used.has(tool)||result.some(item=>item.tool===tool))continue;const text=PROMPT_BY_TOOL.get(tool);if(text)result.push({tool,text});if(result.length===3)break;}
 return result.length?result:SUGGESTIONS.slice(0,3);
}

export function PipAssistantProvider({children}:{children:ReactNode}) {
 const {user,authReady,dataReady,transactions,commitments,budgets,goals,activeMonth,addTransaction,setActiveMonth}=useFinPilot();
 const sample=useMemo(()=>buildPipSampleSnapshot(activeMonth),[activeMonth]);
 const snapshot=useMemo(()=>{
  if(!authReady)return null;
  if(!user)return sample;
  if(!dataReady)return null;
  return buildMoneyAgentSnapshot(transactions,commitments,budgets,goals,activeMonth);
 },[authReady,user,dataReady,transactions,commitments,budgets,goals,activeMonth,sample]);
 const isPersonal=Boolean(user&&dataReady);
 const financialState=useMemo(()=>getPipFinancialState(isPersonal?snapshot:null),[isPersonal,snapshot]);
 const [question,setQuestion]=useState("");
 const [messages,setMessages]=useState<PipMessage[]>([WELCOME]);
 const [recentTopics,setRecentTopics]=useState<MoneyAgentTool[]>(loadRecentPipTopics);
 const [loading,setLoading]=useState(false);
 const [mascotAction,setMascotAction]=useState<MascotAction>("idle");
 const [motionKey,setMotionKey]=useState(0);
 const supportsWebGpu=typeof navigator!=="undefined"&&Boolean((navigator as Navigator&{gpu?:unknown}).gpu);
 const [modelStatus,setModelStatus]=useState<PipModelStatus>(supportsWebGpu?"available":"unsupported");
 const [modelProgress,setModelProgress]=useState(0);
 const [modelStatusText,setModelStatusText]=useState(supportsWebGpu?"Optional: download the free model once for more natural answers. It runs on this device.":"WebGPU is not available here. Verified finance calculations still work privately in this browser.");
 const [modelError,setModelError]=useState("");
 const workerRef=useRef<Worker|null>(null);
 const pendingAnswerRef=useRef<{resolve:(value:string)=>void;reject:(reason:Error)=>void}|null>(null);
 const requestVersionRef=useRef(0);
 const pendingTransactionRef=useRef<ConversationalTransactionDraft|null>(null);
 const recognitionRef=useRef<BrowserSpeechRecognition|null>(null);
 const [voiceLanguage,setVoiceLanguage]=useState<PipLanguage>("en");
 const [localSpeechAvailable,setLocalSpeechAvailable]=useState(false);
 const [voiceReplies,setVoiceReplies]=useState(false);
 const [isListening,setIsListening]=useState(false);
 const [isSpeaking,setIsSpeaking]=useState(false);
 const [voiceError,setVoiceError]=useState("");
 const [voiceDisclosure,setVoiceDisclosure]=useState("Your browser may use its speech service for recognition. FinPilot does not store microphone audio.");
 const actionTimerRef=useRef<number|null>(null);
 const triggerMascotAction=useCallback((action:MascotAction)=>{
  if(actionTimerRef.current!==null)window.clearTimeout(actionTimerRef.current);
  setMascotAction(action);setMotionKey(value=>value+1);
 },[]);

 useEffect(()=>{
  const onVisibilityChange=()=>{if(document.hidden){recognitionRef.current?.abort();recognitionRef.current=null;setIsListening(false);if("speechSynthesis" in window)window.speechSynthesis.cancel();setIsSpeaking(false);}};
  document.addEventListener("visibilitychange",onVisibilityChange);
  return ()=>{document.removeEventListener("visibilitychange",onVisibilityChange);recognitionRef.current?.abort();recognitionRef.current=null;if("speechSynthesis" in window)window.speechSynthesis.cancel();workerRef.current?.terminate();workerRef.current=null;pendingAnswerRef.current?.reject(new Error("The on-device model was closed."));pendingAnswerRef.current=null;if(actionTimerRef.current!==null)window.clearTimeout(actionTimerRef.current);};
 },[]);

 useEffect(()=>{
  const voiceWindow=window as PipSpeechWindow;
  const Recognition=voiceWindow.SpeechRecognition??voiceWindow.webkitSpeechRecognition;
  if(!Recognition||typeof Recognition.available!=="function"){
   return undefined;
  }
  let active=true;
  void Recognition.available({langs:[getSpeechRecognitionLocale(voiceLanguage)],processLocally:true})
   .then((status)=>{if(active)setLocalSpeechAvailable(status==="available"||status==="installed");})
   .catch(()=>{if(active)setLocalSpeechAvailable(false);});
  return ()=>{active=false;};
 },[voiceLanguage]);

 const suggestions=useMemo(()=>getSuggestions(recentTopics),[recentTopics]);
 const startLocalModel=()=>{
  if(modelStatus==="loading"||modelStatus==="ready"||modelStatus==="unsupported")return;
  workerRef.current?.terminate();workerRef.current=null;setModelStatus("loading");setModelProgress(0);setModelError("");setModelStatusText("Starting the free on-device model download…");
  const worker=new Worker(new URL("../../workers/money-agent.worker.ts",import.meta.url),{type:"module"});workerRef.current=worker;
  worker.onmessage=(event:MessageEvent<WorkerResponse>)=>{
   const message=event.data;
   if(message.type==="progress"){setModelStatusText(message.status);if(typeof message.progress==="number")setModelProgress(Math.max(0,Math.min(100,message.progress)));}
   else if(message.type==="ready"){setModelStatus("ready");setModelProgress(100);setModelStatusText("Ready. Your questions and finance summary stay on this device.");}
   else if(message.type==="answer"||message.type==="interpretation"){pendingAnswerRef.current?.resolve(message.text);pendingAnswerRef.current=null;}
   else{setModelError(message.message);setModelStatus("error");setModelStatusText("The local model could not start. Verified answers are still available.");pendingAnswerRef.current?.reject(new Error(message.message));pendingAnswerRef.current=null;}
  };
  worker.onerror=event=>{const error=new Error(event.message||"The on-device model failed to load.");setModelError(error.message);setModelStatus("error");setModelStatusText("The local model could not start. Verified answers are still available.");pendingAnswerRef.current?.reject(error);pendingAnswerRef.current=null;};
  worker.postMessage({type:"initialize"});
 };
 const askLocalModel=(prompt:string,mode:"generate"|"interpret"="generate")=>new Promise<string>((resolve,reject)=>{
  if(!workerRef.current){reject(new Error("The on-device model is not ready."));return;}
  if(pendingAnswerRef.current){reject(new Error("The model is already answering a question."));return;}
  pendingAnswerRef.current={resolve,reject};workerRef.current.postMessage({type:mode,prompt});
 });
 const ask=async(value:string)=>{
  const prompt=value.trim();if(!prompt||!snapshot||loading)return;
  const version=++requestVersionRef.current;
  const language=detectPipLanguage(prompt);
  const userMessage:PipMessage={id:crypto.randomUUID(),role:"user",text:prompt};
  setMessages(previous=>[...previous,userMessage].slice(-7));
  setQuestion("");setVoiceError("");setLoading(true);
  let answer: string;
  let source="Verified local calculation";
  let tool=selectMoneyAgentTool(prompt);
  try{
   let modelIntent:null|ReturnType<typeof validateModelIntent>=null;
   if(modelStatus==="ready"){
    try{
     const rawIntent=await askLocalModel(prompt,"interpret");
     modelIntent=validateModelIntent(rawIntent);
     if(modelIntent)tool=modelIntent.tool as MoneyAgentTool;
    }catch(cause){
     const reason=cause instanceof Error?cause.message:"The local model is unavailable.";
     setModelError(reason);setModelStatus("error");
     setModelStatusText("The local model stopped. FinPilot will use its verified local understanding.");
    }
   }
   if(version!==requestVersionRef.current)return;
   const parsed=parseConversationalTransaction(prompt,pendingTransactionRef.current,getTodayIsoDate(),modelIntent?.intent);
   if(parsed.kind==="cancelled"){
    pendingTransactionRef.current=null;
    answer=language==="hi"?"ठीक है, यह एंट्री रद्द कर दी गई है। कुछ भी सेव नहीं हुआ।":"Okay, I cancelled that entry. Nothing was saved.";
    source="Transaction entry";
   }else if(parsed.kind==="needs-clarification"){
    answer=parsed.question;
    source="Transaction details";
   }else if(parsed.kind==="needs-details"){
    pendingTransactionRef.current=parsed.draft;
    answer=parsed.question;
    source="Transaction details";
   }else if(parsed.kind==="ready"){
    pendingTransactionRef.current=null;
    if(!user||!isPersonal){
     answer=language==="hi"?"मैंने एंट्री समझ ली है, लेकिन उसे सेव करने के लिए आपको साइन इन करना होगा। प्रीव्यू के सैंपल रिकॉर्ड नहीं बदले जाएंगे।":"I understood the entry, but you need to sign in before I can save it. Preview sample records will not be changed.";
     source="Sign-in required";
    }else{
     triggerMascotAction("counting");
     try{
      await addTransaction(parsed.transaction);
      setActiveMonth(parsed.transaction.date.slice(0,7));
      const label=parsed.transaction.type==="income"?(language==="hi"?"आय":"income"):(language==="hi"?"खर्च":"expense");
      answer=language==="hi"
       ? `हो गया! ${formatMoney(parsed.transaction.amountMinor)} की ${parsed.transaction.description} वाली ${label} एंट्री ${parsed.transaction.date} को ${parsed.transaction.paymentMethod==="other"?"अनिर्दिष्ट भुगतान तरीके":parsed.transaction.paymentMethod.toUpperCase()+" के माध्यम से"} सेव हो गई है। डैशबोर्ड और गतिविधि अपडेट हो गए हैं।`
       : `Saved! Your ${formatMoney(parsed.transaction.amountMinor)} ${parsed.transaction.description} ${label} for ${parsed.transaction.date} is now in FinPilot. Payment method: ${parsed.transaction.paymentMethod==="other"?"Not specified":parsed.transaction.paymentMethod.replace("_"," ")}. Your dashboard and activity have been updated.`;
      source="Saved to your private account";
     }catch(cause){
      const detail=cause instanceof Error?cause.message:"The database did not confirm the save.";
      answer=language==="hi"?`मैं इस एंट्री को सेव नहीं कर पाया, इसलिए इसे सेव हुआ नहीं मानें। त्रुटि: ${detail}`:`I could not save this entry, so it has not been recorded. Error: ${detail}`;
      source="Save failed";
     }
    }
   }else{
    triggerMascotAction(getMascotActionForTool(tool));
    answer=buildFallbackMoneyAnswer(prompt,snapshot,language);
    if(modelStatus==="ready"){
     try{
      answer=await askLocalModel(buildMoneyAgentPrompt(prompt,snapshot,language));
      source="Optional on-device AI explanation";
     }catch(cause){
      const reason=cause instanceof Error?cause.message:"The local model is unavailable.";
      setModelError(reason);setModelStatus("error");
      setModelStatusText("The model stopped. This answer uses the verified calculation fallback.");
     }
    }
   }
   if(version!==requestVersionRef.current)return;
   const assistantMessage:PipMessage={id:crypto.randomUUID(),role:"assistant",text:answer,source,tool:source==="Transaction details"||source==="Transaction entry"||source==="Saved to your private account"||source==="Save failed"||source==="Sign-in required"?"Pip · Transaction assistant":moneyAgentToolLabel(tool)};
   setMessages(previous=>[...previous,assistantMessage].slice(-7));
   triggerMascotAction("celebrating");
   actionTimerRef.current=window.setTimeout(()=>triggerMascotAction("idle"),1250);
   if(voiceReplies)speakReply(answer,language);
   const next=[tool,...recentTopics.filter(topic=>topic!==tool)].slice(0,5);
   setRecentTopics(next);
   try{window.localStorage.setItem(RECENT_TOPICS_KEY,JSON.stringify(next));}catch{/* Only non-sensitive topic labels are stored. */}
  }finally{if(version===requestVersionRef.current)setLoading(false);}
 };
 const speakReply=(text:string,language:PipLanguage)=>{
  if(typeof window==="undefined"||!("speechSynthesis" in window)||typeof SpeechSynthesisUtterance==="undefined")return;
  window.speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(text);
  const locale=getSpeechRecognitionLocale(language);
  utterance.lang=locale;
  const voices=window.speechSynthesis.getVoices();
  const selected=voices.find((voice)=>voice.lang.toLowerCase()===locale.toLowerCase())
   ??voices.find((voice)=>voice.lang.toLowerCase().startsWith(language==="hi"?"hi":"en"));
  if(selected)utterance.voice=selected;
  utterance.onstart=()=>setIsSpeaking(true);
  utterance.onend=()=>setIsSpeaking(false);
  utterance.onerror=()=>setIsSpeaking(false);
  window.speechSynthesis.speak(utterance);
 };
 const stopSpeaking=useCallback(()=>{
  if(typeof window!=="undefined"&&"speechSynthesis" in window)window.speechSynthesis.cancel();
  setIsSpeaking(false);
 },[]);
 const stopVoiceInput=useCallback(()=>{
  recognitionRef.current?.stop();
  recognitionRef.current=null;
  setIsListening(false);
 },[]);
 const startVoiceInput=useCallback(()=>{
  setVoiceError("");
  setVoiceReplies(true);
  const voiceWindow=window as PipSpeechWindow;
  const Recognition=voiceWindow.SpeechRecognition??voiceWindow.webkitSpeechRecognition;
  if(!Recognition){
   setVoiceError("Voice input is not supported in this browser. You can still type to Pip.");
   return;
  }
  recognitionRef.current?.abort();
  const recognition=new Recognition();
  const locale=getSpeechRecognitionLocale(voiceLanguage);
  recognition.lang=locale;
  recognition.continuous=false;
  recognition.interimResults=true;
  recognition.maxAlternatives=1;
  if(localSpeechAvailable){
   recognition.processLocally=true;
   setVoiceDisclosure("Your browser is using on-device speech recognition. FinPilot does not store audio.");
  }else{
   recognition.processLocally=false;
   setVoiceDisclosure("Your browser may send audio to its speech service for recognition. FinPilot does not store microphone audio.");
  }
  recognition.onresult=(event)=>{
   let transcript="";
   for(let index=event.resultIndex;index<event.results.length;index+=1){
    transcript+=(event.results[index]?.[0]?.transcript??"")+" ";
   }
   const clean=transcript.trim();
   if(clean)setQuestion(clean);
  };
  recognition.onerror=(event)=>{
   setIsListening(false);
   if(event.error==="not-allowed"||event.error==="service-not-allowed")setVoiceError("Microphone permission was denied. Allow microphone access in your browser settings or type your message.");
   else if(event.error!=="no-speech"&&event.error!=="aborted")setVoiceError("Voice recognition could not finish. Please try again or type your message.");
  };
  recognition.onend=()=>{setIsListening(false);recognitionRef.current=null;};
  recognitionRef.current=recognition;
  try{
   recognition.start();
   setIsListening(true);
  }catch{
   recognitionRef.current=null;
   setVoiceError("The microphone could not start. Check browser permission and try again.");
   setIsListening(false);
  }
 },[voiceLanguage,localSpeechAvailable]);

 const personalLink=isPersonal?"/app/insights":"/login";
 const modeLabel=!authReady?"Preparing your assistant…":user&&!dataReady?"Loading your private records…":isPersonal?"Private · your records":"Preview · fictional sample records";
 return <PipAssistantContext.Provider value={{messages,question,setQuestion,ask,suggestions,loading,snapshotReady:Boolean(snapshot),isPersonal,modeLabel,personalLink,modelStatus,modelProgress,modelStatusText,modelError,startLocalModel,mascotAction,motionKey,financialState,voiceLanguage,setVoiceLanguage,voiceReplies,setVoiceReplies,isListening,isSpeaking,voiceError,voiceDisclosure,startVoiceInput,stopVoiceInput,stopSpeaking}}>{children}</PipAssistantContext.Provider>;
}
