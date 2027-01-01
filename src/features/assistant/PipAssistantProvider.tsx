import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { buildFallbackMoneyAnswer,buildMoneyAgentPrompt,buildMoneyAgentSnapshot,moneyAgentToolLabel,selectMoneyAgentTool,type MoneyAgentTool } from "../../lib/money-agent";
import { buildPipSampleSnapshot } from "./pip-sample-data";
import { getMascotActionForTool,type MascotAction } from "./mascot-behavior";
import { PipAssistantContext,type PipMessage,type PipModelStatus,type PipSuggestion } from "./PipAssistantContext";

type WorkerResponse =
 | {type:"progress";status:string;progress?:number;file?:string}
 | {type:"ready"} | {type:"answer";text:string} | {type:"error";message:string};
const RECENT_TOPICS_KEY="finpilot_ask_ai_recent_topics_v1";
const TOOL_KEYS:MoneyAgentTool[]=["recurring_detector","anomaly_monitor","category_comparison","bill_tracker","budget_monitor","savings_planner","spending_forecast","monthly_overview"];

export function parseRecentPipTopics(raw: string | null): MoneyAgentTool[] {
 try {
  const parsed: unknown = raw ? JSON.parse(raw) : [];
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((value): value is MoneyAgentTool => TOOL_KEYS.includes(value as MoneyAgentTool)).slice(0,5);
 } catch {
  return [];
 }
}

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
const WELCOME:PipMessage={id:"welcome",role:"assistant",text:"Hi, I'm Pip! Ask about upcoming bills, spending changes, budgets, savings goals or what next month might look like. I'll show what the records support—and tell you when there isn't enough history."};
function getSuggestions(topics:MoneyAgentTool[]):PipSuggestion[] {
 const ordered=[...(FOLLOW_UPS[topics[0]??"monthly_overview"]??[]),...SUGGESTIONS.map(item=>item.tool)];
 const used=new Set(topics.slice(0,2)); const result:PipSuggestion[]=[];
 for(const tool of ordered){if(used.has(tool)||result.some(item=>item.tool===tool))continue;const text=PROMPT_BY_TOOL.get(tool);if(text)result.push({tool,text});if(result.length===3)break;}
 return result.length?result:SUGGESTIONS.slice(0,3);
}

export function PipAssistantProvider({children}:{children:ReactNode}) {
 const {user,authReady,dataReady,transactions,commitments,budgets,goals,activeMonth}=useFinPilot();
 const sample=useMemo(()=>buildPipSampleSnapshot(activeMonth),[activeMonth]);
 const snapshot=useMemo(()=>{
  if(!authReady)return null;
  if(!user)return sample;
  if(!dataReady)return null;
  return buildMoneyAgentSnapshot(transactions,commitments,budgets,goals,activeMonth);
 },[authReady,user,dataReady,transactions,commitments,budgets,goals,activeMonth,sample]);
 const isPersonal=Boolean(user&&dataReady);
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
 const identityRef=useRef<string|null|undefined>(undefined);
 const actionTimerRef=useRef<number|null>(null);
 const triggerMascotAction=useCallback((action:MascotAction)=>{
  if(actionTimerRef.current!==null)window.clearTimeout(actionTimerRef.current);
  setMascotAction(action);setMotionKey(value=>value+1);
 },[]);

 useEffect(()=>{
  const identity=user?.id??null;
  if(identityRef.current===undefined){identityRef.current=identity;return;}
  if(identityRef.current!==identity){
   identityRef.current=identity;requestVersionRef.current+=1;
   pendingAnswerRef.current?.reject(new Error("The account changed while Pip was responding."));
   pendingAnswerRef.current=null;setMessages([WELCOME]);setQuestion("");setLoading(false);setModelError("");triggerMascotAction("idle");
  }
 },[user?.id,triggerMascotAction]);
 useEffect(()=>()=>{workerRef.current?.terminate();workerRef.current=null;pendingAnswerRef.current?.reject(new Error("The on-device model was closed."));pendingAnswerRef.current=null;if(actionTimerRef.current!==null)window.clearTimeout(actionTimerRef.current);},[]);

 const suggestions=useMemo(()=>getSuggestions(recentTopics),[recentTopics]);
 const startLocalModel=()=>{
  if(modelStatus==="loading"||modelStatus==="ready"||modelStatus==="unsupported")return;
  workerRef.current?.terminate();workerRef.current=null;setModelStatus("loading");setModelProgress(0);setModelError("");setModelStatusText("Starting the free on-device model download…");
  const worker=new Worker(new URL("../../workers/money-agent.worker.ts",import.meta.url),{type:"module"});workerRef.current=worker;
  worker.onmessage=(event:MessageEvent<WorkerResponse>)=>{
   const message=event.data;
   if(message.type==="progress"){setModelStatusText(message.status);if(typeof message.progress==="number")setModelProgress(Math.max(0,Math.min(100,message.progress)));}
   else if(message.type==="ready"){setModelStatus("ready");setModelProgress(100);setModelStatusText("Ready. Your questions and finance summary stay on this device.");}
   else if(message.type==="answer"){pendingAnswerRef.current?.resolve(message.text);pendingAnswerRef.current=null;}
   else{setModelError(message.message);setModelStatus("error");setModelStatusText("The local model could not start. Verified answers are still available.");pendingAnswerRef.current?.reject(new Error(message.message));pendingAnswerRef.current=null;}
  };
  worker.onerror=event=>{const error=new Error(event.message||"The on-device model failed to load.");setModelError(error.message);setModelStatus("error");setModelStatusText("The local model could not start. Verified answers are still available.");pendingAnswerRef.current?.reject(error);pendingAnswerRef.current=null;};
  worker.postMessage({type:"initialize"});
 };
 const askLocalModel=(prompt:string)=>new Promise<string>((resolve,reject)=>{
  if(!workerRef.current){reject(new Error("The on-device model is not ready."));return;}
  if(pendingAnswerRef.current){reject(new Error("The model is already answering a question."));return;}
  pendingAnswerRef.current={resolve,reject};workerRef.current.postMessage({type:"generate",prompt});
 });
 const ask=async(value:string)=>{
  const prompt=value.trim();if(!prompt||!snapshot||loading)return;
  const version=++requestVersionRef.current;const tool=selectMoneyAgentTool(prompt);
  const userMessage:PipMessage={id:crypto.randomUUID(),role:"user",text:prompt};
  setMessages(previous=>[...previous,userMessage].slice(-7));
  setQuestion("");setLoading(true);triggerMascotAction(getMascotActionForTool(tool));
  const next=[tool,...recentTopics.filter(topic=>topic!==tool)].slice(0,5);setRecentTopics(next);
  try{window.localStorage.setItem(RECENT_TOPICS_KEY,JSON.stringify(next));}catch{/* Do not store question text or records. */}
  try{
   const verified=buildFallbackMoneyAnswer(prompt,snapshot);let answer=verified;let source="Verified local calculation";
   if(modelStatus==="ready"){
    try{answer=await askLocalModel(buildMoneyAgentPrompt(prompt,snapshot));source="Optional on-device AI explanation";}
    catch(cause){const reason=cause instanceof Error?cause.message:"The local model is unavailable.";setModelError(reason);setModelStatus("error");setModelStatusText("The model stopped. This answer uses the verified calculation fallback.");}
   }
   if(version!==requestVersionRef.current)return;
   const assistantMessage:PipMessage={id:crypto.randomUUID(),role:"assistant",text:answer,source,tool:moneyAgentToolLabel(tool)};
   setMessages(previous=>[...previous,assistantMessage].slice(-7));
   triggerMascotAction("celebrating");actionTimerRef.current=window.setTimeout(()=>triggerMascotAction("idle"),1250);
  }finally{if(version===requestVersionRef.current)setLoading(false);}
 };
 const personalLink=isPersonal?"/app/insights":"/login";
 const modeLabel=!authReady?"Preparing your assistant…":user&&!dataReady?"Loading your private records…":isPersonal?"Private · your records":"Preview · fictional sample records";
 return <PipAssistantContext.Provider value={{messages,question,setQuestion,ask,suggestions,loading,snapshotReady:Boolean(snapshot),isPersonal,modeLabel,personalLink,modelStatus,modelProgress,modelStatusText,modelError,startLocalModel,mascotAction,motionKey}}>{children}</PipAssistantContext.Provider>;
}
