import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { findOpenLoansForRecipient, findOutstandingLoans, getLoanOutstandingMinor, isOutstandingLoanQuestion, parseLoanRepaymentIntent } from "./loan-tracking";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { getTodayIsoDate } from "../../lib/dates";
import type { Transaction } from "../../types/finance";
import { formatMoney } from "../../lib/formatters";
import { buildFallbackMoneyAnswer,buildMoneyAgentPrompt,buildMoneyAgentSnapshot,moneyAgentToolLabel,selectMoneyAgentTool,type MoneyAgentTool } from "../../lib/money-agent";
import { buildPipSampleSnapshot } from "./pip-sample-data";
import { parseRecentPipTopics } from "./recent-topics";
import { getMascotActionForTool,type MascotAction } from "./mascot-behavior";
import { getPipFinancialState } from "./financial-mascot-state";
import { detectPipLanguage, getSpeechRecognitionLocale, isBareLoanTopic, validateModelIntent, type PipLanguage } from "./conversation-language";
import { formatVoiceTranscript } from "./speech-script";
import { getPipVoiceAudioLevel, PIP_VOICE_RMS_THRESHOLD, shouldAutoSendPipVoice } from "./voice-conversation";
import { getConversationalTransactionFollowUp, isReferencedTransactionRequest, parseConversationalTransaction, parseConversationalTransactionBatch, parsePipMerchantFollowUp, type ConversationalTransactionDraft } from "./conversational-transactions";
import { findCommitmentTarget, findGoalTarget, findTransactionTarget, parsePipFinanceAction, type PipFinanceActionDraft } from "./finance-actions";
import { clearPipMemory, loadPipMemory, rememberPipAlias } from "./pip-personal-memory";
import { PipAssistantContext,type PipInputMode,type PipMessage,type PipSuggestion } from "./PipAssistantContext";
import { getPipSpeechDelivery, splitPipSpeechText } from "./speech-emotion";
import { buildUrgentCashPlanReply, calculateUrgentCashPlan, classifyPersonTransferPurpose, detectUrgentCashDeadline, detectUrgentCashNeed, type UrgentCashGoalOption } from "./urgent-cash-planner";
import { findPendingPersonOutflow, findShortfallMatch, getSavingsTargetMinor, isSavingsPlanningRequest, isShortfallQuestion } from "./historical-shortfall";
import { buildTargetedSavingsPlan, buildTargetedSavingsPlanReply } from "./savings-goal-planner";
import { buildPurchasePlanReply, calculatePurchaseAffordability, detectFuturePurchaseIdea, parsePurchasePrice } from "./purchase-planner";
import { supabase } from "../../lib/supabase";

type PendingUrgentCashNeed = {
 amountMinor: number | null;
 deadlineDays: number | null;
 stage: "amount" | "classify_transfer" | "loan_direction" | "verify_direction" | "repayment" | "deadline" | "available_balance" | "goal_review";
 transfer: Transaction | null;
 goalOptions?: UrgentCashGoalOption[];
 monthlyPotentialMinor?: number;
 monthsAtSuggestedSavingsRate?: number | null;
};
function requireUrgentAmount(need: PendingUrgentCashNeed): number {
 if (need.amountMinor === null) throw new Error("The urgent cash amount has not been provided yet.");
 return need.amountMinor;
}

type PendingOptionalEntryDetail = {
 id: string;
 description: string;
 amountMinor: number;
 createdAt: number;
 note?: string;
 merchant?: string;
};
type OptionalEntryDetailUpdate = { patch: Partial<Transaction>; label: string };

function parseOptionalEntryDetail(input: string): OptionalEntryDetailUpdate | null {
 const value=input.trim().replace(/[.!?]+$/,"").trim();
 const payment=value.match(/^(?:(?:paid|payment was|used|via|with|in)\s+)?(cash|upi|gpay|google pay|phonepe|paytm|card|debit card|credit card|bank transfer|neft|imps|rtgs)(?:\s+(?:payment|mode))?$/i);
 if(payment){
  const method=payment[1]!.toLowerCase();
  const paymentMethod=/(?:upi|gpay|google pay|phonepe|paytm)/i.test(method)?"upi"
   :/^cash$/i.test(method)?"cash"
   :/card/i.test(method)?"card"
   :/bank transfer|neft|imps|rtgs/i.test(method)?"bank_transfer":"other";
  const label=paymentMethod==="bank_transfer"?"bank transfer":paymentMethod.toUpperCase()==="UPI"?"UPI":paymentMethod[0]!.toUpperCase()+paymentMethod.slice(1);
  return {patch:{paymentMethod},label:"payment method: "+label};
 }
 const merchant=value.match(/^(?:at|from|merchant(?: is)?|store(?: is)?)\s+([\p{L}\p{N}][\p{L}\p{N}&'’ .-]{1,78})$/iu);
 if(merchant?.[1]){
  const name=merchant[1].trim().replace(/[,.!?]+$/,"");
  if(name.length>=2)return {patch:{merchant:name},label:"merchant: "+name};
 }
 const note=value.match(/^(?:note|purpose|detail|details)\s*[:=-]\s*(.{2,160})$/i);
 if(note?.[1])return {patch:{note:note[1].trim()},label:"additional note"};
 return null;
}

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
const WELCOME:PipMessage={id:"welcome",role:"assistant",text:"Hi, I'm Piggy! Ask in English, हिन्दी or Hinglish. You can say “Maine chai par 50 rs kharch kiye”, “46 rs gajar li”, or simply “20 rs diye” — I’ll ask what’s missing before saving. Typed messages get text replies; voice messages get spoken replies.",createdAt:Date.now()};
const HINDI_PURPOSE_LABELS:Record<string,string>={
 "tea":"चाय","coffee":"कॉफी","carrots":"गाजर","vegetables":"सब्ज़ी","fruit":"फल","car purchase":"कार की खरीद",
 "milk":"दूध","auto":"ऑटो","groceries":"किराना","samosa":"समोसा","snacks":"नाश्ता"
};
function getPipPurposeLabel(description:string,language:PipLanguage):string{
 return language==="hi"?(HINDI_PURPOSE_LABELS[description]??description):description;
}
function getSuggestions(topics:MoneyAgentTool[]):PipSuggestion[] {
 const ordered=[...(FOLLOW_UPS[topics[0]??"monthly_overview"]??[]),...SUGGESTIONS.map(item=>item.tool)];
 const used=new Set(topics.slice(0,2)); const result:PipSuggestion[]=[];
 for(const tool of ordered){if(used.has(tool)||result.some(item=>item.tool===tool))continue;const text=PROMPT_BY_TOOL.get(tool);if(text)result.push({tool,text});if(result.length===3)break;}
 return result.length?result:SUGGESTIONS.slice(0,3);
}

async function callHostedMoneyCoach(mode:"interpret"|"answer",prompt:string):Promise<string>{
 const {data,error}=await supabase.functions.invoke("money-coach",{body:{mode,prompt}});
 if(error)throw new Error(error.message||"Hosted Piggy AI is unavailable.");
 if(!data||typeof data!=="object")throw new Error("Piggy returned an invalid response.");
 const field=mode==="interpret"?(data as {result?:unknown}).result:(data as {answer?:unknown}).answer;
 if(typeof field!=="string"||!field.trim())throw new Error("Piggy returned an empty response.");
 return field.trim();
}
function getFriendlyVoiceError(cause: unknown): string {
 const message=cause instanceof Error?cause.message:"";
 const normalized=message.toLowerCase();
 if(/edge function|supabase|groq|whisper|unauthori[sz]ed|\b401\b|failed to send|fetch failed|transcription service/.test(normalized)){
  return "Piggy couldn't process your voice message just now. Please try again or type your message instead.";
 }
 return message||"Piggy couldn't process your voice message. Please try again or type your message instead.";
}
function isExplicitFinancialQuestion(message:string):boolean {
 return /\b(?:who|whose|which person|borrower|how much|how many|show me|tell me|give me|what is|what are|what was|summari[sz]e|summary|report|overview|breakdown|forecast|budget|balance|spent|spending|expenses?|income|transactions?|loans?|upcoming bills?|save|saving|savings|collect|borrowed|lent|goal|target)\b|किसने|कौन|नाम|कितना|कितनी|खर्च|बजट|रिपोर्ट|सारांश|बचत|बचाना|जमा|उधार|लोन/i.test(message);
}

function couldBeCompletedTransaction(message:string):boolean{
 return /\b(?:spent|spend|expended|expend|expenditure|paid|bought|purchased|received|earned|salary came|got paid|debit|credited|expense|kharch|kharcha|khareeda|kharida|kharidi|liya|diya|mila)\b|(?:₹|\brs\.?\s*\d+|\b\d[\d,]*(?:\.\d{1,2})?\s*(?:rupees?|inr)\b)/i.test(message);
}

export function PipAssistantProvider({children}:{children:ReactNode}) {
 const {user,authReady,dataReady,transactions,commitments,budgets,goals,activeMonth,addTransaction,updateTransaction,setActiveMonth,financialProfile,updateFinancialProfile,addCommitment,updateCommitment,setCommitmentStatus,upsertBudget,addGoal,updateGoal}=useFinPilot();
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
 const [questionInputMode,setQuestionInputMode]=useState<PipInputMode>("text");
 const [messages,setMessages]=useState<PipMessage[]>([WELCOME]);
 const [memoryRevision,setMemoryRevision]=useState(0);
 const userId=user?.id;
 const learnedAliases=useMemo(()=>userId?loadPipMemory(userId):[],[userId,memoryRevision]);
 const [recentTopics,setRecentTopics]=useState<MoneyAgentTool[]>(loadRecentPipTopics);
 const [loading,setLoading]=useState(false);
 const [mascotAction,setMascotAction]=useState<MascotAction>("idle");
 const [motionKey,setMotionKey]=useState(0);
 const requestVersionRef=useRef(0);
 const pendingTransactionRef=useRef<ConversationalTransactionDraft|null>(null);
 const pendingOptionalEntryDetailRef=useRef<PendingOptionalEntryDetail|null>(null);
  const pendingSavedVehicleRef=useRef<{id:string;description:string;note?:string}|null>(null);
 const pendingFinanceActionRef=useRef<PipFinanceActionDraft|null>(null);
 const pendingTransactionQueueRef=useRef<ConversationalTransactionDraft[]>([]);
 const pendingBatchActiveRef=useRef(false);
 const pendingBatchSavedCountRef=useRef(0);
 const pendingShortfallRef=useRef<import("../../types/finance").Transaction|null>(null);
 const pendingUrgentCashNeedRef=useRef<PendingUrgentCashNeed|null>(null);
 const pendingPurchaseRef=useRef<{item:string;amountMinor:number|null;awaiting:"price"|"balance"}|null>(null);
 const mediaRecorderRef=useRef<MediaRecorder|null>(null);
 const mediaStreamRef=useRef<MediaStream|null>(null);
 const recordedChunksRef=useRef<Blob[]>([]);
 const recordingTimeoutRef=useRef<number|null>(null);
 const audioContextRef=useRef<AudioContext|null>(null);
 const analyserRef=useRef<AnalyserNode|null>(null);
 const voiceMonitorRef=useRef<number|null>(null);
 const voiceSessionActiveRef=useRef(false);
 const voiceProcessingRef=useRef(false);
 const voiceSpeechDetectedRef=useRef(false);
 const voiceLastSpeechAtRef=useRef(0);
 const voiceDiscardRef=useRef(false);
 const askRef=useRef<(value:string,inputMode?:PipInputMode)=>Promise<void>>(async()=>{});
 const speechResolveRef=useRef<(()=>void)|null>(null);
 const [voiceLanguage,setVoiceLanguage]=useState<PipLanguage>("en");
 const [isTranscribing,setIsTranscribing]=useState(false);
 const [isListening,setIsListening]=useState(false);
 const [isSpeaking,setIsSpeaking]=useState(false);
 const [voiceTranscript,setVoiceTranscript]=useState("");
 const [voiceError,setVoiceError]=useState("");
 const [voiceDisclosure,setVoiceDisclosure]=useState("When you use voice chat, your recording is sent to a transcription service to turn it into text. FinPilot does not store audio recordings.");
 const clearLearnedAliases=()=>{
  if(userId)clearPipMemory(userId);
  setMemoryRevision((revision)=>revision+1);
 };
 const actionTimerRef=useRef<number|null>(null);
 const triggerMascotAction=useCallback((action:MascotAction)=>{
  if(actionTimerRef.current!==null)window.clearTimeout(actionTimerRef.current);
  setMascotAction(action);setMotionKey(value=>value+1);
 },[]);

 useEffect(()=>{
  const stopRecorder=()=>{
   voiceSessionActiveRef.current=false;
   voiceDiscardRef.current=true;
   if(voiceMonitorRef.current!==null){window.cancelAnimationFrame(voiceMonitorRef.current);voiceMonitorRef.current=null;}
   if(recordingTimeoutRef.current!==null){window.clearTimeout(recordingTimeoutRef.current);recordingTimeoutRef.current=null;}
   const recorder=mediaRecorderRef.current;
   if(recorder&&recorder.state!=="inactive"){try{recorder.stop();}catch{/* already stopping */}}
   mediaStreamRef.current?.getTracks().forEach(track=>track.stop());mediaStreamRef.current=null;
   const context=audioContextRef.current;audioContextRef.current=null;analyserRef.current=null;
   if(context&&context.state!=="closed")void context.close();
  };
  const onVisibilityChange=()=>{if(document.hidden){stopRecorder();setIsListening(false);if("speechSynthesis" in window)window.speechSynthesis.cancel();speechResolveRef.current?.();setIsSpeaking(false);}};
  document.addEventListener("visibilitychange",onVisibilityChange);
  return ()=>{document.removeEventListener("visibilitychange",onVisibilityChange);stopRecorder();if("speechSynthesis" in window)window.speechSynthesis.cancel();speechResolveRef.current?.();if(actionTimerRef.current!==null)window.clearTimeout(actionTimerRef.current);};
 },[]);

 useEffect(()=>{
  const expireOldMessages=()=>{
   const cutoff=Date.now()-5*60*1000;
   setMessages(current=>{
    const next=current.filter(message=>message.id==="welcome"||message.createdAt>cutoff);
    return next.length===current.length?current:next;
   });
   if(pendingOptionalEntryDetailRef.current&&pendingOptionalEntryDetailRef.current.createdAt<=cutoff){
    pendingOptionalEntryDetailRef.current=null;
   }
  };
  const timer=window.setInterval(expireOldMessages,10_000);
  return ()=>window.clearInterval(timer);
 },[]);

 const suggestions=useMemo(()=>getSuggestions(recentTopics),[recentTopics]);
 const ask=async(value:string,inputMode:PipInputMode="text")=>{
  const prompt=value.trim();if(!prompt||!snapshot||loading)return;
  setQuestionInputMode(inputMode);
  const version=++requestVersionRef.current;
  let language=detectPipLanguage(prompt);
  if(inputMode==="voice"&&language==="en"&&voiceLanguage==="hi")language="hi";
  const userMessage:PipMessage={id:crypto.randomUUID(),role:"user",text:prompt,createdAt:Date.now()};
  setMessages(previous=>[...previous,userMessage].slice(-7));
  setQuestion("");setVoiceError("");setLoading(true);
  let answer = "I could not complete that request. Please try again.";
  let source="Verified local calculation";
  let tool=selectMoneyAgentTool(prompt);
  const isReferencedEntryCommand=isReferencedTransactionRequest(prompt);
  const previousEntryMessage=isReferencedEntryCommand
   ? [...messages].reverse().find(message=>message.role==="user"&&Date.now()-message.createdAt<5*60*1000&&couldBeCompletedTransaction(message.text))
   : undefined;
  const referencedEntryResult=previousEntryMessage
   ? parseConversationalTransaction(previousEntryMessage.text,null,getTodayIsoDate(),undefined,learnedAliases)
   : null;
  const pendingOptionalCandidate=pendingOptionalEntryDetailRef.current;
  const pendingOptionalDetail=pendingOptionalCandidate&&Date.now()-pendingOptionalCandidate.createdAt<5*60*1000?pendingOptionalCandidate:null;
  if(!pendingOptionalDetail)pendingOptionalEntryDetailRef.current=null;
  const isOptionalDetailDecline=Boolean(pendingOptionalDetail&&/^(?:no|nope|nah|nothing|no thanks|not now|skip|n|नहीं|ना)$/i.test(prompt));
  const isOptionalDetailAffirmation=Boolean(pendingOptionalDetail&&/^(?:yes|yeah|yep|sure|okay|ok|हाँ|हां)$/i.test(prompt));
  const optionalDetailUpdate=pendingOptionalDetail&&!isOptionalDetailDecline&&!isOptionalDetailAffirmation?parseOptionalEntryDetail(prompt):null;
  if(pendingOptionalDetail&&!isOptionalDetailDecline&&!isOptionalDetailAffirmation&&!optionalDetailUpdate){
   pendingOptionalEntryDetailRef.current=null;
  }
  try{
   const savedVehicleContext=pendingSavedVehicleRef.current;
   const merchantFollowUp=savedVehicleContext?parsePipMerchantFollowUp(prompt):null;
   const isMerchantFollowUp=Boolean(savedVehicleContext&&merchantFollowUp);
   if(savedVehicleContext&&!isMerchantFollowUp)pendingSavedVehicleRef.current=null;
   const purchaseIdea=detectFuturePurchaseIdea(prompt);
   const pendingPurchase=pendingPurchaseRef.current;
   const parsedPurchaseAmount=pendingPurchase ? parsePurchasePrice(prompt) : null;
   const purchasePriceReply=pendingPurchase?.awaiting==="price" ? parsedPurchaseAmount : null;
   const availableBalanceReply=pendingPurchase?.awaiting==="balance" ? parsedPurchaseAmount : null;
   const purchaseRecheck=Boolean(pendingPurchase && /\b(check|again|now|safe|updated|update|reassess|saved|done)\b|फिर से|अब बताओ|अब देखो/i.test(prompt));
   const isPurchaseFlow=Boolean(purchaseIdea || pendingPurchase && (purchasePriceReply !== null || availableBalanceReply !== null || purchaseRecheck || /\b(cancel|nevermind|never mind)\b|रद्द/i.test(prompt)));
   let modelIntent:null|ReturnType<typeof validateModelIntent>=null;
   let pendingUrgent=pendingUrgentCashNeedRef.current;
   const targetedSavingsTargetMinor=isSavingsPlanningRequest(prompt)?getSavingsTargetMinor(prompt):null;
   const isTargetedSavingsPlan=targetedSavingsTargetMinor!==null;
   const urgentNeedIntent=isPersonal&&!isTargetedSavingsPlan?detectUrgentCashNeed(prompt):null;
   const continuesUrgentDeadline=Boolean(
    pendingUrgent?.stage==="deadline"
    && pendingUrgent.amountMinor!==null
    && urgentNeedIntent
    && (urgentNeedIntent.amountMinor===null || urgentNeedIntent.amountMinor===pendingUrgent.amountMinor)
    && detectUrgentCashDeadline(prompt).days!==null
   );
   const urgentStageReply=Boolean(pendingUrgent && (
    pendingUrgent.stage==="classify_transfer" && prompt.trim().length>0
    || pendingUrgent.stage==="loan_direction" && /\b(?:i lent|i borrowed|he lent|he borrowed|he sent|i sent|he gave|i gave|gave|borrowed|sent me|sent to me|came to me|came in|received from|liya|lia|diya|dii|money came in|money went out|paise aaye|paise diye|udh(?:a)?ar diya|udh(?:a)?ar liya|maine diya|maine liya)\b|(?:उधार दिया|उधार लिया|पैसे आए|पैसे दिए|उसने मुझे भेजे|उसने मुझे दिया|मेरे खाते में आए)/i.test(prompt)
    || pendingUrgent.stage==="verify_direction" && /\b(?:yes|no|haan|nahi|हाँ|नहीं|it left|it came|sent|received|debit|credit|money came|money left|sent me|sent to me|came to me|came in|received from|mere account mein aaye|mere account se gaye|usne mujhe bheje|mere account mein paise aaye)\b|(?:हाँ|नहीं|पैसे आए|मुझे भेजे|खाते में आए)/i.test(prompt.trim())
    || pendingUrgent.stage==="repayment" && /\b(?:yes|no|maybe|promised|will return|won't return|not sure|don't know|not confirmed|before|after|tomorrow|today|next week)\b|हाँ|नहीं|पता नहीं|वापस|लौटा/i.test(prompt)
    || pendingUrgent.stage==="deadline" && detectUrgentCashDeadline(prompt).days!==null
    || pendingUrgent.stage==="amount" && (parsePurchasePrice(prompt)!==null || detectUrgentCashDeadline(prompt).days!==null)
    || pendingUrgent.stage==="available_balance" && parsePurchasePrice(prompt)!==null
    || pendingUrgent.stage==="goal_review" && (/^(?:yes|no|haan|nahi|हाँ|नहीं|use it|use the goal|don't touch|do not touch|protect it|delay it|reallocate)\b|\b(?:use|touch|protect|delay|reallocate)\b/i.test(prompt.trim()) || Boolean(pendingUrgent.goalOptions?.some((goal)=>prompt.toLocaleLowerCase("en-IN").includes(goal.name.toLocaleLowerCase("en-IN")))))
    || /^(?:cancel|stop|never mind|nevermind|रद्द|रद्द करो)$/i.test(prompt.trim())
   ));
   if(pendingUrgent && !urgentStageReply && !urgentNeedIntent){
    pendingUrgentCashNeedRef.current=null;
    pendingUrgent=null;
   }
   const isUrgentCashFlow=Boolean(urgentNeedIntent||urgentStageReply);
   const explicitShortfall=isPersonal && !isTargetedSavingsPlan && !isUrgentCashFlow && isShortfallQuestion(prompt);
   const financeActionResult=!isMerchantFollowUp && !isTargetedSavingsPlan && !explicitShortfall && !isPurchaseFlow && !isUrgentCashFlow
    ? parsePipFinanceAction(prompt,getTodayIsoDate(),activeMonth,pendingFinanceActionRef.current,language)
    : {kind:"not-action" as const};
   const savingsReviewMatch=isPersonal && !isTargetedSavingsPlan && financeActionResult.kind==="not-action" && !isPurchaseFlow && !isUrgentCashFlow && isSavingsPlanningRequest(prompt)
    ?findPendingPersonOutflow(transactions,getTodayIsoDate())
    :null;
   const isShortfall=explicitShortfall||Boolean(savingsReviewMatch);
   if(financeActionResult.kind==="not-action" && pendingFinanceActionRef.current){
    pendingFinanceActionRef.current=null;
   }
   const loanRepaymentIntent=isPersonal?parseLoanRepaymentIntent(prompt,getTodayIsoDate()):null;
   const matchedRepaymentLoans=loanRepaymentIntent?findOpenLoansForRecipient(transactions,loanRepaymentIntent.recipient):[];
   const isLoanRepayment=Boolean(loanRepaymentIntent);
   const isLoanLookupQuery=isOutstandingLoanQuestion(prompt);
   if(isPersonal && couldBeCompletedTransaction(prompt) && !isLoanRepayment && !isLoanLookupQuery && !isTargetedSavingsPlan && !isMerchantFollowUp && tool!=="budget_monitor" && !isShortfall && !isPurchaseFlow && !isUrgentCashFlow && financeActionResult.kind==="not-action"){
    try{
     const rawIntent=await callHostedMoneyCoach("interpret",prompt);
     modelIntent=validateModelIntent(rawIntent,prompt);
     if(modelIntent){tool=modelIntent.tool as MoneyAgentTool;if(modelIntent.language)language=modelIntent.language;}
    }catch{
     // The deterministic transaction parser remains the fallback when hosted AI is unavailable.
    }
   }
   if(version!==requestVersionRef.current)return;
   const transactionPrompt=modelIntent?.normalizedText??prompt;
   const batch=!isReferencedEntryCommand && !isLoanRepayment && !isLoanLookupQuery && !isTargetedSavingsPlan && !isMerchantFollowUp && !isShortfall && !isPurchaseFlow && !isUrgentCashFlow && financeActionResult.kind==="not-action" && !pendingTransactionRef.current
     ? parseConversationalTransactionBatch(transactionPrompt,getTodayIsoDate(),modelIntent?.intent,learnedAliases)
     : null;
    const parsed=isReferencedEntryCommand || isLoanRepayment || isLoanLookupQuery || isTargetedSavingsPlan || isMerchantFollowUp || isShortfall || isPurchaseFlow || isUrgentCashFlow || financeActionResult.kind!=="not-action" || batch ? {kind:"not-transaction" as const}:parseConversationalTransaction(transactionPrompt,pendingTransactionRef.current,getTodayIsoDate(),modelIntent?.intent,learnedAliases);
   const purposeConfirmation=/\b(?:loan|lent|loaned|borrowed|borrow|owe|owing|udhaar|udhar|purchase|bought|kharida|kharidi|khareeda|khareedi|payment|paid|gift|transfer|transferred|own account|apne account|khud ke account|pending)\b|(?:उधार|उधार दिया|उधार लिया|खरीद|पेमेंट|भुगतान|गिफ्ट|अपने खाते|खुद के खाते|बाकी|लंबित)/i.test(prompt);
   const purposeLabel=/\b(?:i lent|lent to|i loaned|loaned to|money i lent|loan given)\b|\b(?:borrowed|borrows?)\b.*\bfrom me\b|\budh(?:a)?ar\s+(?:diya|diye|de diya|de di)\b|(?:उधार दिया|उधार दे दिया|उधार दे दी)/i.test(prompt)?"loan given"
    :/\b(?:i borrowed|borrowed from|i took a loan|loan from|i owe|owe him|owe her|owing|amount owed|still owe|pending to|pay .* back)\b|\budh(?:a)?ar\s+(?:liya|liye|li|lii)\b|(?:उधार लिया|उधार ली|देना बाकी|बाकी देना|मुझे .* देना है)/i.test(prompt)?"loan received / amount owed"
    :/\b(?:gift)\b|गिफ्ट/i.test(prompt)?"gift"
    :/\b(?:own account|apne account|khud ke account|transfer|transferred)\b|अपने खाते|खुद के खाते/i.test(prompt)?"own-account transfer"
    :/\b(?:purchase|bought|kharida|kharidi|khareeda|khareedi|payment|paid)\b|(?:खरीद|पेमेंट|भुगतान)/i.test(prompt)?"purchase or payment"
    :null;
   const finishUrgentPlan=(need:PendingUrgentCashNeed,profile=financialProfile)=>{
    if(need.amountMinor===null||need.amountMinor<=0){
     pendingUrgentCashNeedRef.current=null;
     answer=language==="hi"?"कितनी राशि चाहिए? रुपये में बताएं, जैसे ₹5,000।":"How much do you need? Tell me the amount, for example ₹5,000.";
     source="Urgent cash details";
     return;
    }
    const plan=calculateUrgentCashPlan(
     need.amountMinor,transactions,commitments,budgets,goals,profile,getTodayIsoDate(),need.deadlineDays,
    );
    answer=buildUrgentCashPlanReply(plan,language);
    source="Urgent cash planning";
    if(plan.affordability.status==="needs_balance"||plan.affordability.status==="stale_balance"){
     pendingUrgentCashNeedRef.current={...need,stage:"available_balance",transfer:null};
     answer+="\n\n"+(language==="hi"
      ?"अगला जरूरी सवाल: आज आपके बैंक और वॉलेट में कुल कितना पैसा वास्तव में उपलब्ध है? सिर्फ वही बताएं जिसे अभी इस्तेमाल कर सकते हैं। किसी को दिया हुआ उधार या सिर्फ लक्ष्य में दर्ज बचत इसमें न जोड़ें।"
      :"One important detail before I can judge affordability: how much money is actually available across your bank accounts and wallet today? Include only funds you can access now; don't include money lent to someone or amounts merely shown in a savings-goal tracker.");
     source="Urgent cash · available balance required";
     return;
    }
    const goalOptions=plan.goalOptions.slice(0,4);
    if(goalOptions.length){
     pendingUrgentCashNeedRef.current={
      ...need,stage:"goal_review",transfer:null,goalOptions,
      monthlyPotentialMinor:plan.monthlySavingsPotentialMinor,
      monthsAtSuggestedSavingsRate:plan.monthsAtSuggestedSavingsRate,
     };
     const goalSummary=goalOptions.map((goal)=>goal.name+" ("+formatMoney(goal.savedMinor)+" marked saved)").join("; ");
     answer+="\n\n"+(language==="hi"
      ?"आपके सक्रिय लक्ष्य: "+goalSummary+"। क्या किसी एक लक्ष्य में दर्ज बचत को अस्थायी रूप से इस्तेमाल करने का विकल्प देखना चाहेंगे, या सभी लक्ष्यों को सुरक्षित रखना है? बताएं कौन-सा लक्ष्य। यह ट्रैकर की रकम है, बैंक में उपलब्ध बैलेंस की पुष्टि नहीं।"
      :"Your active savings goals are: "+goalSummary+". Would you like to explore temporarily reallocating from one goal, or protect all of them? Tell me which goal. These tracker amounts do not confirm that the money is available in your bank account.");
    }else{
     pendingUrgentCashNeedRef.current=null;
    }
    triggerMascotAction("reviewing");
   };

   if(isBareLoanTopic(prompt)){
    pendingOptionalEntryDetailRef.current=null;
    answer=language==="hi"
     ?"क्या आप यह देखना चाहते हैं कि किसने आपका उधार लौटाना है, नया दिया/लिया हुआ उधार दर्ज करना है, या किसी उधार की वापसी/किस्त देखनी है?"
     :"Do you want to check who still owes you money, record money you lent or borrowed, or review a loan repayment?";
    source="Loan clarification";
   }else if(isOptionalDetailDecline&&pendingOptionalDetail){
    pendingOptionalEntryDetailRef.current=null;
    answer=language==="hi"
     ?"ठीक है, आपकी "+getPipPurposeLabel(pendingOptionalDetail.description,language)+" वाली एंट्री सेव है। क्या किसी और चीज़ में मदद चाहिए?"
     :"Okay, your "+pendingOptionalDetail.description+" entry is saved. Anything else you'd like me to help you with?";
    source="Transaction detail declined";
   }else if(isOptionalDetailAffirmation&&pendingOptionalDetail){
    answer=language==="hi"?"ज़रूर। कौन-सी जानकारी जोड़नी है?":"Sure. What detail would you like me to add?";
    source="Transaction details";
   }else if(pendingOptionalDetail&&!optionalDetailUpdate&&!isExplicitFinancialQuestion(prompt)){
    pendingOptionalEntryDetailRef.current=null;
    answer=language==="hi"
     ?"कोई बात नहीं — आपकी "+getPipPurposeLabel(pendingOptionalDetail.description,language)+" वाली एंट्री सेव है। क्या किसी और चीज़ में मदद चाहिए?"
     :"No problem — your "+pendingOptionalDetail.description+" entry is saved. Anything else you'd like me to help you with?";
    source="Transaction detail declined";
   }else if(pendingOptionalDetail&&optionalDetailUpdate){
    try{
     const patch={...optionalDetailUpdate.patch};
     if(typeof patch.note==="string"){
      patch.note=[pendingOptionalDetail.note,patch.note].filter(Boolean).join("\\n");
     }
     await updateTransaction(pendingOptionalDetail.id,patch);
     pendingOptionalEntryDetailRef.current=null;
     answer=language==="hi"
      ?"आपकी "+getPipPurposeLabel(pendingOptionalDetail.description,language)+" वाली एंट्री अपडेट हो गई है। "+(optionalDetailUpdate.label==="additional note"?"नोट जोड़ दिया है।":optionalDetailUpdate.label+" जोड़ दिया है।")
      :"Updated your "+pendingOptionalDetail.description+" entry. Added "+optionalDetailUpdate.label+".";
     source="Transaction detail updated";
    }catch{
     answer=language==="hi"?"एंट्री पहले की तरह सेव है, लेकिन नई जानकारी अपडेट नहीं हो पाई। कृपया दोबारा कोशिश करें।":"Your entry is still saved as before, but I couldn't update the new detail. Please try again.";
     source="Transaction detail update failed";
    }
   }else if(isReferencedEntryCommand){
     if(!previousEntryMessage||!referencedEntryResult||referencedEntryResult.kind==="not-transaction"||referencedEntryResult.kind==="cancelled"){
      answer=language==="hi"
       ?"मुझे इस बातचीत में जोड़ने के लिए कोई पिछली पूरी एंट्री नहीं मिली। कृपया राशि, विवरण और तारीख दोबारा बताएं।"
       :"I couldn't identify a completed entry earlier in this conversation. Please repeat its amount, description and date so I can record the right one.";
      source="Transaction details";
     }else if(referencedEntryResult.kind==="needs-details"||referencedEntryResult.kind==="needs-clarification"){
      if(referencedEntryResult.kind==="needs-details")pendingTransactionRef.current=referencedEntryResult.draft;
      answer=referencedEntryResult.question;
      source="Transaction details";
     }else if(!user||!isPersonal){
      answer=language==="hi"?"इस एंट्री को आपके निजी रिकॉर्ड में सेव करने के लिए पहले साइन इन करें।":"Sign in first so I can save that earlier entry to your private records.";
      source="Sign-in required";
     }else{
      const entry=referencedEntryResult.transaction;
      const normaliseLabel=(value:string)=>value.toLocaleLowerCase("en-IN").replace(/[^\p{L}\p{N}]+/gu," ").trim();
      const duplicate=transactions.find(item=>
       item.type===entry.type
       && item.amountMinor===entry.amountMinor
       && item.date===entry.date
       && normaliseLabel(item.description)===normaliseLabel(entry.description)
      );
      const dateLabel=new Date(entry.date+"T12:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"});
      const amountLabel=formatMoney(entry.amountMinor);
      const purposeLabel=getPipPurposeLabel(entry.description,language);
      setActiveMonth(entry.date.slice(0,7));
      if(duplicate){
       answer=language==="hi"
        ?dateLabel+" की "+purposeLabel+" वाली "+amountLabel+" की एंट्री पहले से सेव है। मैंने डुप्लिकेट नहीं बनाया।"
        :"That "+amountLabel+" "+purposeLabel+" entry dated "+dateLabel+" is already saved. I haven't created a duplicate.";
       source="Transaction entry";
      }else{
       try{
        const savedTransaction=await addTransaction(entry);
        const isPersonTransfer=/person-to-person payment/i.test(entry.note??"");
        pendingOptionalEntryDetailRef.current=isPersonTransfer?null:{
         id:savedTransaction.id,description:savedTransaction.description,amountMinor:savedTransaction.amountMinor,createdAt:Date.now(),
         ...(savedTransaction.note?{note:savedTransaction.note}:{}),...(savedTransaction.merchant?{merchant:savedTransaction.merchant}:{})
        };
        if(isPersonTransfer)pendingShortfallRef.current=savedTransaction;
        rememberPipAlias(user.id,entry.description,entry.description,entry.category);
        setMemoryRevision(revision=>revision+1);
        answer=isPersonTransfer
         ?"I've recorded the "+amountLabel+" payment to "+purposeLabel+" as an unclassified person-to-person outflow. Was it a loan, a purchase/payment, a gift or a transfer between your own accounts?"
         :language==="hi"
          ?dateLabel+" की "+purposeLabel+" वाली "+amountLabel+" की एंट्री सेव हो गई है। कोई अतिरिक्त जानकारी जोड़नी है?"
          :"Saved your "+purposeLabel+" entry — "+amountLabel+" — for "+dateLabel+". Want to add any extra detail?";
        source="Saved to your private account";
       }catch(cause){
        const detail=cause instanceof Error?cause.message:"The database did not confirm the save.";
        answer=language==="hi"?"पिछली एंट्री सेव नहीं हो पाई। कोई रिकॉर्ड नहीं जोड़ा गया। कृपया दोबारा कोशिश करें।":"I couldn't save that earlier entry, so no record was added. Please try again. "+detail;
        source="Save failed";
       }
      }
     }
   }else if(isTargetedSavingsPlan){
    if(!user||!isPersonal){
     answer=language==="hi"
      ?"आपके निजी रिकॉर्ड से उधार, सब्सक्रिप्शन और खर्च देखकर बचत योजना बनाने के लिए पहले साइन इन करें।"
      :"Sign in so I can build a savings plan from your private loans, subscriptions and spending records.";
     source="Sign-in required";
    }else{
     const plan=buildTargetedSavingsPlan(
      targetedSavingsTargetMinor!,transactions,commitments,budgets,getTodayIsoDate().slice(0,7),getTodayIsoDate(),
     );
     answer=buildTargetedSavingsPlanReply(plan,language,getTodayIsoDate());
     source="Targeted savings plan";
     triggerMascotAction("reviewing");
    }
   }else if(isLoanLookupQuery){
    if(!user||!isPersonal){
     answer=language==="hi"
      ?"अपने निजी रिकॉर्ड में उधार की जानकारी देखने के लिए पहले साइन इन करें।"
      :"Sign in to check borrower names and outstanding loans in your private records.";
     source="Sign-in required";
    }else{
     const outstandingLoans=findOutstandingLoans(transactions);
     if(!outstandingLoans.length){
      answer=language==="hi"
       ?"आपके रिकॉर्ड में अभी कोई बकाया दिया हुआ उधार नहीं मिला।"
       :"I couldn't find any currently outstanding loans in your records.";
     }else{
      const loanLines=outstandingLoans.map((loan)=>{
       const borrower=loan.loanRecipient?.trim()||null;
       const dateLabel=new Date(loan.date+"T12:00:00").toLocaleDateString(language==="hi"?"hi-IN":"en-IN",{day:"numeric",month:"long",year:"numeric"});
       const outstandingLabel=formatMoney(getLoanOutstandingMinor(loan,transactions));
       if(language==="hi"){
        return "• "+(borrower??"उधार लेने वाले का नाम दर्ज नहीं")+" — "+outstandingLabel+" अभी वापस आना बाकी है ("+dateLabel+" को दिया था)।";
       }
       return "• "+(borrower??"Borrower name not recorded")+" — "+outstandingLabel+" still to be collected (lent on "+dateLabel+").";
      });
      answer=language==="hi"
       ?"आपके रिकॉर्ड में "+outstandingLoans.length+" बकाया दिए हुए उधार हैं:\n"+loanLines.join("\n")
       :"You have "+outstandingLoans.length+" outstanding "+(outstandingLoans.length===1?"loan":"loans")+":\n"+loanLines.join("\n");
     }
     source="Loan lookup";
     triggerMascotAction("reviewing");
    }
   }else if(isLoanRepayment && loanRepaymentIntent){
    if(!user||!isPersonal){
     answer="Sign in to match this repayment to your private loan records.";source="Sign-in required";
    }else if(matchedRepaymentLoans.length===0){
     answer="I couldn’t find an outstanding loan recorded for "+loanRepaymentIntent.recipient+". I haven’t saved this as income because it may be a loan repayment. Check the recipient or record the original loan first.";source="Loan repayment match";
    }else if(matchedRepaymentLoans.length>1){
     answer="I found multiple outstanding loans to "+loanRepaymentIntent.recipient+". Which one is this ₹"+(loanRepaymentIntent.amountMinor/100).toLocaleString("en-IN")+" repayment for? Please mention the original loan date or amount.";source="Loan repayment clarification";
    }else{
     const loan=matchedRepaymentLoans[0]!;
     const outstanding=getLoanOutstandingMinor(loan,transactions);
     if(loanRepaymentIntent.amountMinor>outstanding){
      answer="The outstanding amount for "+loan.loanRecipient+" is ₹"+(outstanding/100).toLocaleString("en-IN")+", but you mentioned a repayment of ₹"+(loanRepaymentIntent.amountMinor/100).toLocaleString("en-IN")+". Is there another loan, or is the repayment amount different? I haven’t saved it yet.";source="Loan repayment amount check";
     }else{
      const duplicate=transactions.find((item)=>item.relatedLoanTransactionId===loan.id&&item.amountMinor===loanRepaymentIntent.amountMinor&&item.date===loanRepaymentIntent.date);
      if(duplicate){
       answer="This repayment of "+formatMoney(duplicate.amountMinor)+" from "+(loan.loanRecipient??loanRepaymentIntent.recipient)+" is already recorded on "+duplicate.date+". Outstanding balance remains "+formatMoney(outstanding)+".";
       source="Duplicate loan repayment prevented";
      }else{
       const repaymentMethod=/\b(?:upi|gpay|google pay|phonepe|paytm)\b/i.test(prompt)?"upi":/\b(?:cash|cash mein|cash me|nakad)\b/i.test(prompt)?"cash":/\b(?:card|debit card|credit card)\b/i.test(prompt)?"card":/\b(?:bank transfer|neft|imps|rtgs)\b/i.test(prompt)?"bank_transfer":"other";
       const saved=await addTransaction({type:"income",amountMinor:loanRepaymentIntent.amountMinor,currency:"INR",description:"Loan repayment from "+(loan.loanRecipient??loanRepaymentIntent.recipient),category:"Loan repayments",date:loanRepaymentIntent.date,paymentMethod:repaymentMethod,source:"manual",verificationStatus:"user_entered",hasReceipt:false,relatedLoanTransactionId:loan.id,note:"Linked repayment for loan dated "+loan.date+". Original message: "+prompt.slice(0,180)});
       const remaining=getLoanOutstandingMinor(loan,[...transactions,saved]);
       setActiveMonth(saved.date.slice(0,7));setMemoryRevision((revision)=>revision+1);
       answer="Matched this to your loan given to "+(loan.loanRecipient??loanRepaymentIntent.recipient)+" on "+loan.date+". Recorded the "+formatMoney(saved.amountMinor)+" repayment. Outstanding balance: "+formatMoney(remaining)+". The original loan entry remains unchanged.";
       source="Loan repayment recorded";
      }
     }
    }
   }else if(isMerchantFollowUp&&savedVehicleContext&&merchantFollowUp){
    const noteLines=(savedVehicleContext.note??"").split("\n").filter((line)=>!/^Seller:/i.test(line.trim()));
    noteLines.push("Seller: "+merchantFollowUp);
    await updateTransaction(savedVehicleContext.id,{merchant:merchantFollowUp,note:noteLines.filter(Boolean).join("\n")});
    pendingSavedVehicleRef.current=null;
    answer=language==="hi"
     ?"ठीक है। मैंने "+merchantFollowUp+" को आपकी कार खरीद की मौजूदा एंट्री में विक्रेता के रूप में जोड़ दिया है। कोई नया खर्च नहीं बनाया।"
     :"Got it. I added "+merchantFollowUp+" as the seller on your existing car purchase. I updated that entry and did not create another expense.";
    source="Transaction detail updated";
   }else if(isUrgentCashFlow){
    const cancelUrgent=/^(?:cancel|stop|never mind|nevermind|रद्द|रद्द करो)$/i.test(prompt.trim());
    if(!user||!isPersonal){
     pendingUrgentCashNeedRef.current=null;
     answer=language==="hi"?"आपकी निजी आय, खर्च, बिल और बचत लक्ष्यों के आधार पर आपातकालीन रकम की योजना बनाने के लिए पहले साइन इन करें।":"Sign in first so I can use your private transactions, upcoming bills and savings goals to plan this cash need.";
     source="Sign-in required";
    }else if(cancelUrgent){
     pendingUrgentCashNeedRef.current=null;
     answer=language==="hi"?"ठीक है, ₹ वाली आपातकालीन रकम की योजना रोक दी। कोई रिकॉर्ड नहीं बदला।":"Okay, I've stopped this urgent cash plan. No financial records were changed.";
     source="Urgent cash planning cancelled";
    }else if(urgentNeedIntent && !continuesUrgentDeadline){
     if(urgentNeedIntent.amountMinor===null){
      const need:PendingUrgentCashNeed={amountMinor:null,deadlineDays:urgentNeedIntent.deadlineDays,stage:"amount",transfer:null};
      pendingUrgentCashNeedRef.current=need;
      answer=language==="hi"?"कितनी रकम चाहिए? रुपये में बताएं, जैसे ₹5,000।":"How much do you need? Tell me the amount in rupees, for example ₹5,000.";
      source="Urgent cash · amount required";
     }else{
      const need:PendingUrgentCashNeed={
       amountMinor:urgentNeedIntent.amountMinor,deadlineDays:urgentNeedIntent.deadlineDays,stage:"deadline",transfer:null,
      };
      const recentOutflow=findPendingPersonOutflow(transactions,getTodayIsoDate());
      if(recentOutflow){
       need.stage="classify_transfer";
       need.transfer=recentOutflow.transaction;
       const dateLabel=new Date(recentOutflow.transaction.date+"T12:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
       answer=language==="hi"
        ?"समझ गया — आपको "+formatMoney(requireUrgentAmount(need))+" की जरूरत है। मुझे "+dateLabel+" को "+(recentOutflow.counterparty?recentOutflow.counterparty+" को ":"")+"भेजे गए "+formatMoney(recentOutflow.transaction.amountMinor)+" का रिकॉर्ड मिला। क्या यह उन्हें दिया हुआ उधार था, कोई खरीदारी/पेमेंट, गिफ्ट या आपके अपने खातों के बीच ट्रांसफर? अभी मैं इसे वापस मिलने वाली रकम नहीं मान रहा।"
        :"I understand this is urgent. I found a "+formatMoney(recentOutflow.transaction.amountMinor)+" outgoing payment "+(recentOutflow.counterparty?"to "+recentOutflow.counterparty+" ":"")+"dated "+dateLabel+" in your records. Was this money you lent them, a purchase/payment, a gift, or a transfer between your own accounts? I won't count it as recoverable cash until you confirm.";
       source="Urgent cash · transaction clarification";
       pendingUrgentCashNeedRef.current=need;
       triggerMascotAction("reviewing");
      }else if(need.deadlineDays===null){
       need.stage="deadline";
       pendingUrgentCashNeedRef.current=need;
       answer=language==="hi"
        ?"आपको "+formatMoney(requireUrgentAmount(need))+" किस समय तक चाहिए — आज, कल या अगले 7 दिनों में?"
        :"When do you need "+formatMoney(requireUrgentAmount(need))+" — today, tomorrow, or within the next 7 days?";
       source="Urgent cash · deadline details";
      }else{
       finishUrgentPlan(need);
      }
     }
    }else if(pendingUrgent?.stage==="amount"){
     const amountMinor=parsePurchasePrice(prompt);
     const suppliedDeadline=detectUrgentCashDeadline(prompt);
     if(amountMinor===null){
      if(suppliedDeadline.days!==null){
       pendingUrgent.deadlineDays=suppliedDeadline.days;
       answer=language==="hi"?"ठीक है, समय नोट कर लिया। अब कितनी रकम चाहिए? रुपये में बताएं, जैसे ₹5,000।":"Got it, I've noted the deadline. How much money do you need? Enter the amount in rupees.";
      }else{
       answer=language==="hi"?"रुपये में सही रकम बताएं, जैसे ₹5,000।":"Please enter a valid amount in rupees, for example ₹5,000.";
      }
      pendingUrgentCashNeedRef.current=pendingUrgent;
      source="Urgent cash · amount required";
     }else{
      pendingUrgent.amountMinor=amountMinor;
      if(pendingUrgent.deadlineDays===null&&suppliedDeadline.days!==null)pendingUrgent.deadlineDays=suppliedDeadline.days;
      if(pendingUrgent.deadlineDays===null){
       pendingUrgent.stage="deadline";
       pendingUrgentCashNeedRef.current=pendingUrgent;
       answer=language==="hi"?"आपको "+formatMoney(amountMinor)+" कब तक चाहिए — आज, कल या कितने दिनों में?":"When do you need "+formatMoney(amountMinor)+" — today, tomorrow or within how many days?";
       source="Urgent cash · deadline details";
      }else{
       finishUrgentPlan(pendingUrgent);
      }
     }
    }else if(pendingUrgent?.stage==="classify_transfer"&&pendingUrgent.transfer){
     const purpose=classifyPersonTransferPurpose(prompt);
     const transfer=pendingUrgent.transfer;
     const recipient=transfer.description||transfer.merchant||"that person";
     if(purpose==="ambiguous"){
      answer=language==="hi"
       ?"मैं गलत दिशा मानकर रिकॉर्ड नहीं बदलना चाहता। क्या आपने "+recipient+" को उधार दिया था (वह आपको लौटाएगा), या आपने उनसे उधार लिया था (आपको लौटाना है)?"
       :"I don't want to guess the direction. Did you lend money to "+recipient+" (they owe you), or did you borrow from them (you owe them)?";
      pendingUrgent.stage="loan_direction";
      pendingUrgentCashNeedRef.current=pendingUrgent;
      source="Urgent cash · loan clarification";
     }else if(purpose==="unknown"){
      answer=language==="hi"
       ?"मैं इस भुगतान का उद्देश्य पक्का नहीं समझ पाया। क्या यह खरीदारी/पेमेंट, दिया हुआ उधार, लिया हुआ उधार, गिफ्ट या अपने खातों के बीच ट्रांसफर था? आप अपने शब्दों में भी बता सकते हैं। अभी रकम या तारीख नहीं बदलूँगा।"
       :"I couldn't confidently classify that payment. Was it a purchase/payment, money you lent, money you borrowed, a gift, or a transfer between your own accounts? You can also describe it in your own words. I won't change its amount or date.";
      pendingUrgent.stage="classify_transfer";
      pendingUrgentCashNeedRef.current=pendingUrgent;
      source="Urgent cash · transaction clarification";
     }else if(purpose==="loan_received"){
      answer=language==="hi"
       ?"यह सेव रिकॉर्ड आपके खाते से "+recipient+" को पैसा भेजा गया दिखाता है, जबकि 'उधार लिया' का मतलब पैसा आपके पास आना होता है। क्या ₹"+(transfer.amountMinor/100).toLocaleString("en-IN")+" आपके खाते से बाहर गए थे या "+recipient+" ने आपको भेजे थे?"
       :"The saved entry shows money leaving your account to "+recipient+", but 'I borrowed' normally means money came to you. Did ₹"+(transfer.amountMinor/100).toLocaleString("en-IN")+" leave your account, or did "+recipient+" send it to you?";
      pendingUrgent.stage="verify_direction";
      pendingUrgentCashNeedRef.current=pendingUrgent;
      source="Urgent cash · verify payment direction";
     }else{
      const purposeText=purpose==="loan_given"?"loan given":purpose==="purchase"?"purchase or payment":purpose==="gift"?"gift":"own-account transfer";
      const updatedNote=[transfer.note,"User confirmed transaction purpose: "+purposeText+"."].filter(Boolean).join("\n");
      try{
       await updateTransaction(transfer.id,{note:updatedNote});
       pendingUrgent.transfer={...transfer,note:updatedNote};
       if(purpose==="loan_given"){
        pendingUrgent.stage="repayment";
        pendingUrgentCashNeedRef.current=pendingUrgent;
        answer=language==="hi"
         ?recipient+" को दिया गया "+formatMoney(transfer.amountMinor)+" उधार के रूप में नोट कर लिया है। क्या "+recipient+" ने आपकी जरूरत की तारीख से पहले यह रकम लौटाने का पक्का वादा किया है? जब तक पैसा आपके खाते में नहीं आता, मैं इसे उपलब्ध कैश में नहीं जोड़ूँगा।"
         :"I've marked the "+formatMoney(transfer.amountMinor)+" to "+recipient+" as a loan you gave. Has "+recipient+" clearly agreed to repay it before you need the money? I won't count it as available cash until it actually reaches your account.";
        source="Urgent cash · repayment follow-up";
       }else if(pendingUrgent.deadlineDays===null){
        pendingUrgent.stage="deadline";
        pendingUrgentCashNeedRef.current=pendingUrgent;
        answer=language==="hi"
         ?"समझ गया। अब बताएं, आपको "+formatMoney(requireUrgentAmount(pendingUrgent))+" कब तक चाहिए — आज, कल या अगले 7 दिनों में?"
         :"Got it. When do you need "+formatMoney(requireUrgentAmount(pendingUrgent))+" — today, tomorrow, or within the next 7 days?";
        source="Urgent cash · deadline details";
       }else{
        finishUrgentPlan(pendingUrgent);
       }
      }catch(cause){
       answer=language==="hi"?"मैं इस भुगतान का उद्देश्य सेव नहीं कर पाया, इसलिए इसे नहीं बदला। "+(cause instanceof Error?cause.message:"कृपया दोबारा कोशिश करें।"):"I couldn't save that clarification, so I left the transaction unchanged. "+(cause instanceof Error?cause.message:"Please try again.");
       source="Urgent cash · transaction update failed";
       pendingUrgentCashNeedRef.current=pendingUrgent;
      }
     }
    }else if(pendingUrgent?.stage==="loan_direction"&&pendingUrgent.transfer){
     if(/\b(?:i lent|i gave|i sent|maine diya|maine bheja|usko diya|unko diya|udh(?:a)?ar diya|vishal ne mujhse udh(?:a)?ar liya)\b|(?:मैंने दिया|मैंने भेजा|उसने मुझसे उधार लिया)/i.test(prompt)){
      pendingUrgent.stage="classify_transfer";
      answer=language==="hi"?"ठीक है, पैसा आपकी तरफ से गया था। क्या यह उधार था जो वापस मिलेगा, या खरीदारी/पेमेंट, गिफ्ट या अपना ट्रांसफर?":"Okay, the money went out from you. Was it a loan you expect back, a purchase/payment, a gift, or your own-account transfer?";
     }else{
      pendingUrgent.stage="verify_direction";
      answer=language==="hi"?"एक बार पुष्टि करें: क्या यह रकम आपके खाते से बाहर गई थी या आपके खाते में आई थी?":"Please confirm one thing: did this amount leave your account or arrive in your account?";
     }
     pendingUrgentCashNeedRef.current=pendingUrgent;
     source="Urgent cash · loan direction";
    }else if(pendingUrgent?.stage==="verify_direction"&&pendingUrgent.transfer){
     const outgoing=/\b(?:yes|it left|left|sent|debit|outgoing|maine diya|mere account se gaye|money left|i sent|i gave)\b|(?:मैंने दिया|मेरे खाते से गया|पैसे दिए)/i.test(prompt.trim());
     const incoming=/\b(?:no|it came|received|credit|sent me|sent to me|came to me|came in|received from|money came|mere account mein aaye|usne mujhe bheje)\b|(?:नहीं|पैसे आए|मुझे भेजे|खाते में आए)/i.test(prompt.trim());
     if(outgoing&&!incoming){
      pendingUrgent.stage="classify_transfer";
      pendingUrgentCashNeedRef.current=pendingUrgent;
      answer=language==="hi"?"ठीक है, रिकॉर्ड के अनुसार पैसा आपके खाते से बाहर गया था। अब बताएं, क्या यह उधार था जो वापस मिलेगा, खरीदारी/पेमेंट, गिफ्ट या अपना ट्रांसफर?":"Understood — the money left your account, matching the saved record. Was it a loan you expect back, a purchase/payment, a gift, or your own-account transfer?";
     }else if(incoming&&!outgoing){
      answer=language==="hi"?"धन्यवाद, आपने बताया कि पैसा आपके खाते में आया था, जबकि सेव रिकॉर्ड इसे आउटगोइंग दिखा रहा है। मैंने राशि या तारीख नहीं बदली। पहले बैंक स्टेटमेंट से पुष्टि करें; गलत रिकॉर्ड को आय में बदलने से पहले हम उसे सही कर सकते हैं।":"Thanks — you say the money arrived in your account, but the saved record is outgoing. I haven't changed its amount, date or type. Please verify the bank statement before correcting it; I won't turn borrowed money into earned income automatically.";
      pendingUrgentCashNeedRef.current=null;
     }else{
      answer=language==="hi"?"एक बार स्पष्ट करें: क्या पैसा आपके खाते से बाहर गया था या आपके खाते में आया था?":"Please confirm one thing: did the money leave your account, or did it arrive in your account?";
      pendingUrgentCashNeedRef.current=pendingUrgent;
     }
     source="Urgent cash · verify transaction";
    }else if(pendingUrgent?.stage==="repayment"){
     const promised=/\b(?:yes|haan|हाँ|हां|promised|will return|confirmed|tomorrow|today|before)\b|(?:वादा|लौटा|वापस करेगा|कल|आज)/i.test(prompt);
     answer=language==="hi"
      ?(promised?"ठीक है, संभावित वापसी नोट कर ली। फिर भी "+formatMoney(pendingUrgent.transfer?.amountMinor??0)+" को तब तक उपलब्ध न मानें जब तक वह वास्तव में खाते में न आ जाए।":"ठीक है, मैं उस उधार की वापसी को पक्का नहीं मानूँगा।")
      :(promised?"Thanks. Treat that as a possible repayment, not cash you already have. We should count it only after it reaches your account.":"Understood. I won't rely on that repayment in the urgent cash plan.");
     if(pendingUrgent.deadlineDays===null){
      pendingUrgent.stage="deadline";
      answer+="\n\n"+(language==="hi"?"अब बताएं, आपको "+formatMoney(requireUrgentAmount(pendingUrgent))+" कब तक चाहिए — आज, कल या अगले 7 दिनों में?":"Now, when do you need "+formatMoney(requireUrgentAmount(pendingUrgent))+" — today, tomorrow, or within the next 7 days?");
      pendingUrgentCashNeedRef.current=pendingUrgent;
      source="Urgent cash · deadline details";
     }else{
      finishUrgentPlan(pendingUrgent);
     }
    }else if(pendingUrgent?.stage==="deadline"){
     const deadline=detectUrgentCashDeadline(prompt);
     if(deadline.days===null){
      answer=language==="hi"?"समय बताएं: आज, कल या कितने दिनों के भीतर?":"Please give me a timeframe such as today, tomorrow, or within 3 days.";
      source="Urgent cash · deadline details";
      pendingUrgentCashNeedRef.current=pendingUrgent;
     }else{
      pendingUrgent.deadlineDays=deadline.days;
      finishUrgentPlan(pendingUrgent);
     }

    }else if(pendingUrgent?.stage==="available_balance"){
     const availableBalanceMinor=parsePurchasePrice(prompt);
     if(availableBalanceMinor===null){
      answer=language==="hi"?"आज वास्तव में उपलब्ध बैलेंस रुपये में बताएं, जैसे ₹8,500।":"Please enter the amount actually available today, for example ₹8,500.";
      source="Urgent cash · available balance required";
      pendingUrgentCashNeedRef.current=pendingUrgent;
     }else{
      const updatedProfile={...financialProfile,availableBalanceMinor,balanceAsOfDate:getTodayIsoDate()};
      try{
       await updateFinancialProfile(updatedProfile);
       pendingUrgentCashNeedRef.current=pendingUrgent;
       finishUrgentPlan(pendingUrgent,updatedProfile);
      }catch{
       answer=language==="hi"?"मैं आज का बैलेंस सेव नहीं कर पाया। Settings → Money planning में इसे अपडेट करें, या फिर से बताएं।":"I couldn't save today's available-balance snapshot. Please update it in Settings → Money planning and retry.";
       source="Urgent cash · balance update failed";
       pendingUrgentCashNeedRef.current=pendingUrgent;
      }
     }
    }else if(pendingUrgent?.stage==="goal_review"){
     const options=pendingUrgent.goalOptions??[];
     const selectedGoal=options.find((goal)=>prompt.toLocaleLowerCase("en-IN").includes(goal.name.toLocaleLowerCase("en-IN")));
     const keepAll=/\b(?:no|nahi|nope|protect all|keep all|don't touch|do not touch|keep them|safe)\b|(?:नहीं|सुरक्षित रखें|नहीं छूना)/i.test(prompt.trim());
     const keepSelectedGoal=/\b(?:protect|keep|preserve|don't use|do not use|leave|save)\b|(?:सुरक्षित|मत इस्तेमाल|नहीं छूना)/i.test(prompt);
     const wantsReallocation=/\b(?:yes|haan|हाँ|हां|use|reallocate|delay|touch|goal)\b|(?:इस्तेमाल|उपयोग|लक्ष्य)/i.test(prompt);
     if(selectedGoal && keepSelectedGoal){
      answer=language==="hi"
       ?"ठीक है, "+selectedGoal.name+" लक्ष्य सुरक्षित रखेंगे। हाल के लचीले खर्चों से लगभग "+formatMoney(pendingUrgent.monthlyPotentialMinor??0)+" प्रति माह बचाने का विकल्प है। कोई लक्ष्य या वित्तीय रिकॉर्ड नहीं बदला गया।"
       :"Okay, we'll protect the "+selectedGoal.name+" goal. Recent flexible-spending patterns suggest about "+formatMoney(pendingUrgent.monthlyPotentialMinor??0)+" per month in possible reductions. No goal or financial record was changed.";
      pendingUrgentCashNeedRef.current=null;
      source="Urgent cash · goal decision";
     }else if(selectedGoal || (options.length===1 && wantsReallocation)){
      const goal=selectedGoal??options[0]!;
      answer=language==="hi"
       ?"आपके "+goal.name+" लक्ष्य में "+formatMoney(goal.savedMinor)+" सेव दर्ज हैं। इस लक्ष्य की रकम तभी उपयोग करने पर विचार करें जब वह वास्तव में आपके बैंक/UPI में उपलब्ध हो। इससे लक्ष्य की तारीख आगे बढ़ सकती है। FinPilot पैसा ट्रांसफर नहीं करेगा; अभी कोई रिकॉर्ड नहीं बदला है।"
       :"Your "+goal.name+" goal shows "+formatMoney(goal.savedMinor)+" marked saved. Consider reallocating from it only if the money is actually available in your bank/UPI account; it may delay this goal. FinPilot will not move the funds, and no records have been changed.";
      pendingUrgentCashNeedRef.current=null;
      source="Urgent cash · goal decision";
     }else if(keepAll){
      answer=language==="hi"
       ?"ठीक है, आपके बचत लक्ष्यों को सुरक्षित रखते हैं। हाल के लचीले खर्चों से लगभग "+formatMoney(pendingUrgent.monthlyPotentialMinor??0)+" प्रति माह बचाने का विकल्प था"+(pendingUrgent.monthsAtSuggestedSavingsRate!==null&&pendingUrgent.monthsAtSuggestedSavingsRate!==undefined?" और अनुमानित समय लगभग "+pendingUrgent.monthsAtSuggestedSavingsRate+" महीने है।":"।")+" यह आज की जरूरत का तुरंत समाधान नहीं है।"
       :"Okay, we'll protect your savings goals. Your recent flexible-spending pattern suggested about "+formatMoney(pendingUrgent.monthlyPotentialMinor??0)+" per month in possible reductions"+(pendingUrgent.monthsAtSuggestedSavingsRate!==null&&pendingUrgent.monthsAtSuggestedSavingsRate!==undefined?", with an estimated build-up time of about "+pendingUrgent.monthsAtSuggestedSavingsRate+" months.":".")+" That is not instant emergency cash.";
      pendingUrgentCashNeedRef.current=null;
      source="Urgent cash · goal decision";
     }else if(wantsReallocation && options.length>1){
      answer=language==="hi"?"किस लक्ष्य पर विचार करें? "+options.map((goal)=>goal.name).join(", ")+" में से एक चुनें।":"Which goal should we explore? Choose one: "+options.map((goal)=>goal.name).join(", ")+".";
      pendingUrgentCashNeedRef.current=pendingUrgent;
      source="Urgent cash · goal choice";
     }else{
      answer=language==="hi"?"कृपया किसी एक लक्ष्य का नाम बताएं, या कहें कि सभी लक्ष्यों को सुरक्षित रखना है।":"Please name one goal to explore, or say that you want to protect all goals.";
      pendingUrgentCashNeedRef.current=pendingUrgent;
      source="Urgent cash · goal choice";
     }
    }
   }else if(financeActionResult.kind==="cancelled"){
    pendingFinanceActionRef.current=null;
    answer=language==="hi"?"ठीक है, वित्तीय बदलाव रद्द कर दिया गया। कोई रिकॉर्ड नहीं बदला।":"Okay, I cancelled that finance change. No records were changed.";
    source="Finance action cancelled";
   }else if(financeActionResult.kind==="pending"){
    pendingFinanceActionRef.current=financeActionResult.draft;
    answer=financeActionResult.question;
    source="Finance action details";
   }else if(financeActionResult.kind==="ready"){
    const draft=financeActionResult.draft;
    if(!user||!isPersonal){
     pendingFinanceActionRef.current=null;
     answer=language==="hi"?"बजट, बिल या बचत लक्ष्य सेव करने के लिए पहले साइन इन करें।":"Sign in first so I can save changes to your budgets, bills or savings goals.";
     source="Sign-in required";
    }else{
     try{
      if(draft.kind==="transaction"){
       const target=findTransactionTarget(draft,transactions);
       if(!target){
        pendingFinanceActionRef.current={...draft,targetName:undefined};
        answer=language==="hi"?"मैं इस लेन-देन को एक रिकॉर्ड से नहीं मिला पाया। कृपया उसका पूरा विवरण और जरूरत हो तो तारीख बताएं।":"I couldn't uniquely match that transaction. Please give its full description or merchant and, if needed, the transaction date.";
        source="Finance action details";
       }else{
        const patch={
         ...(draft.amountMinor!==undefined?{amountMinor:draft.amountMinor}:{}),
         ...(draft.category?{category:draft.category}:{}),
         ...(draft.date?{date:draft.date}:{}),
         ...(draft.description?{description:draft.description}:{}),
         ...(draft.paymentMethod?{paymentMethod:draft.paymentMethod}:{}),
        };
        await updateTransaction(target.id,patch);
        answer=language==="hi"
         ?target.description+" का रिकॉर्ड "+(draft.amountMinor!==undefined?"नई राशि ₹"+(draft.amountMinor/100).toLocaleString("en-IN")+" के साथ ":"")+"अपडेट कर दिया है। मूल तारीख वही रखी है।"
         :"Updated "+target.description+" dated "+target.date+" in your transactions.";
       }
      }else if(draft.kind==="budget"){
       if(!draft.category||draft.amountMinor===undefined)throw new Error("The budget category or amount is missing.");
       await upsertBudget(draft.category,draft.amountMinor,draft.monthKey);
       answer="Saved your "+draft.category+" budget of "+formatMoney(draft.amountMinor)+" for "+draft.monthKey+".";
      }else if(draft.kind==="commitment"&&draft.operation==="create"){
       if(!draft.name||draft.amountMinor===undefined||!draft.frequency||!draft.dueDate||!draft.commitmentKind)throw new Error("The bill or subscription details are incomplete.");
       const category=draft.category??(draft.commitmentKind==="subscription"?"Subscriptions":draft.commitmentKind==="other"?"Other":"Bills and utilities");
       await addCommitment({
        name:draft.name,
        kind:draft.commitmentKind,
        category,
        expectedAmountMinor:draft.amountMinor,
        amountMode:"fixed",
        frequency:draft.frequency,
        ...(draft.frequency==="custom"?{customFrequencyLabel:"Custom schedule"}:{}),
        nextDueDate:draft.dueDate,
        status:"active",
       });
       answer="Added "+draft.name+" to Bills & subscriptions: "+formatMoney(draft.amountMinor)+", "+draft.frequency+", next due "+draft.dueDate+". It is recorded as an expected payment, not as paid.";
      }else if(draft.kind==="commitment"){
       const target=findCommitmentTarget(draft,commitments);
       if(!target){
        pendingFinanceActionRef.current={...draft,targetName:undefined};
        answer=language==="hi"?"मैं इस बिल या सब्सक्रिप्शन को एक रिकॉर्ड से नहीं मिला पाया। कृपया उसका पूरा नाम बताएं।":"I couldn't uniquely match that bill or subscription. Please give me its exact name as shown in Bills & subscriptions.";
        source="Finance action details";
       }else if(draft.operation==="cancel"||draft.operation==="pause"||draft.operation==="resume"){
        const status=draft.operation==="cancel"?"cancelled":draft.operation==="pause"?"paused":"active";
        await setCommitmentStatus(target.id,status);
        answer=target.name+" is now "+status+".";
       }else{
        const patch={
         ...(draft.amountMinor!==undefined?{expectedAmountMinor:draft.amountMinor}:{}),
         ...(draft.frequency?{frequency:draft.frequency,...(draft.frequency==="custom"?{customFrequencyLabel:"Custom schedule"}:{})}:{}),
         ...(draft.dueDate?{nextDueDate:draft.dueDate}:{}),
         ...(draft.category?{category:draft.category}:{}),
        };
        await updateCommitment(target.id,patch);
        answer="Updated "+target.name+" in Bills & subscriptions.";
       }
      }else if(draft.kind==="goal"&&draft.operation==="create"){
       if(!draft.name||draft.amountMinor===undefined||!draft.targetDate)throw new Error("The savings goal details are incomplete.");
       await addGoal({name:draft.name,targetMinor:draft.amountMinor,currentMinor:0,targetDate:draft.targetDate,status:"active"});
       answer="Created your "+draft.name+" savings goal: target "+formatMoney(draft.amountMinor)+" by "+draft.targetDate+". No money has been moved; this is a progress target.";
      }else if(draft.kind==="goal"){
       const target=findGoalTarget(draft,goals);
       if(!target){
        pendingFinanceActionRef.current={...draft,targetName:undefined};
        answer=language==="hi"?"मैं इस बचत लक्ष्य को एक रिकॉर्ड से नहीं मिला पाया। कृपया उसका पूरा नाम बताएं।":"I couldn't uniquely match that savings goal. Please give me its exact name as shown in Savings goals.";
        source="Finance action details";
       }else if(draft.operation==="contribute"){
        if(draft.amountMinor===undefined)throw new Error("The contribution amount is missing.");
        await updateGoal(target.id,{currentMinor:target.currentMinor+draft.amountMinor});
        answer="Updated "+target.name+" progress by "+formatMoney(draft.amountMinor)+". This only updates the amount you have recorded as saved; it does not move money between accounts.";
       }else{
        await updateGoal(target.id,{
         ...(draft.amountMinor!==undefined?{targetMinor:draft.amountMinor}:{}),
         ...(draft.targetDate?{targetDate:draft.targetDate}:{}),
        });
        answer="Updated the target for your "+target.name+" savings goal.";
       }
      }
      if(source!=="Finance action details"){
       pendingFinanceActionRef.current=null;
       source="Finance action saved";
      }
     }catch(cause){
      answer=language==="hi"?"यह बदलाव सेव नहीं हो पाया, इसलिए मैंने इसे सफल नहीं बताया। "+(cause instanceof Error?cause.message:"कृपया दोबारा कोशिश करें।"):"I couldn't save that change, so it has not been recorded as successful. "+(cause instanceof Error?cause.message:"Please try again.");
      source="Finance action failed";
      pendingFinanceActionRef.current=draft;
     }
    }
   }else if(isPurchaseFlow){
    const cancelPurchase=/^(?:cancel|nevermind|never mind|stop|रद्द|रद्द करो)$/i.test(prompt.trim());
    if(!user || !isPersonal){
     pendingPurchaseRef.current=null;
     answer=language==="hi"?"अपनी निजी आय, बिल और बजट के आधार पर खरीद की सलाह पाने के लिए पहले साइन इन करें।":"Sign in first so I can check this purchase against your private income, bills and budgets.";
     source="Sign-in required";
    }else if(cancelPurchase){
     pendingPurchaseRef.current=null;
     answer=language==="hi"?"ठीक है, खरीद की जाँच रद्द कर दी। कोई खर्च सेव नहीं हुआ।":"Okay, I cancelled the purchase check. No expense was saved.";
     source="Purchase planning";
    }else{
     const storedPrice=pendingPurchase && pendingPurchase.amountMinor !== null && pendingPurchase.amountMinor > 0 ? pendingPurchase.amountMinor : null;
     const item=purchaseIdea?.item && purchaseIdea.item!=="this purchase" ? purchaseIdea.item : pendingPurchase?.item ?? "this purchase";
     const genericPurchaseIdea=!purchaseIdea || purchaseIdea.item==="this purchase";
     const samePendingItem=Boolean(pendingPurchase && item.toLocaleLowerCase("en-IN")===pendingPurchase.item.toLocaleLowerCase("en-IN"));
     const canReusePendingPrice=genericPurchaseIdea || samePendingItem;
     const price=purchaseIdea?.amountMinor ?? (canReusePendingPrice && pendingPurchase?.awaiting==="balance" ? storedPrice : purchasePriceReply);
     if(price===null){
      pendingPurchaseRef.current={item,amountMinor:null,awaiting:"price"};
      answer=language==="hi"?item+" की अनुमानित कीमत कितनी है? ₹ में बताएं, जैसे 50,000 या 50k।":"What price are you expecting for "+item+"? Tell me the amount in rupees, for example ₹50,000 or 50k.";
      source="Purchase details";
     }else{
      let profileForPlan=financialProfile;
      if(pendingPurchase?.awaiting==="balance" && availableBalanceReply!==null){
       profileForPlan={...financialProfile,availableBalanceMinor:availableBalanceReply,balanceAsOfDate:getTodayIsoDate()};
       await updateFinancialProfile(profileForPlan);
       answer=language==="hi"?"ठीक है, मैं आज के उपलब्ध बैलेंस के रूप में "+formatMoney(availableBalanceReply)+" का उपयोग करूँगा। यह आपकी बताई हुई राशि है, बैंक से सत्यापित नहीं।\n\n":"Okay, I’ll use "+formatMoney(availableBalanceReply)+" as your available funds for today. This is the amount you provided, not a bank-verified balance.\n\n";
      }else{
       answer="";
      }
      const plan=calculatePurchaseAffordability(item,price,transactions,commitments,budgets,goals,profileForPlan,getTodayIsoDate());
      answer+=buildPurchasePlanReply(plan,language);
      source="Purchase affordability plan";
      pendingPurchaseRef.current=plan.status==="needs_balance" || plan.status==="stale_balance" ? {item,amountMinor:price,awaiting:"balance"} : null;
     }
    }
   }else if(batch){
    pendingTransactionRef.current=null;
    pendingTransactionQueueRef.current=[...batch.pendingDrafts];
    if(!user||!isPersonal){
     pendingTransactionQueueRef.current=[];
     pendingBatchActiveRef.current=false;
     pendingBatchSavedCountRef.current=0;
     answer=language==="hi"
      ?"मैंने कई अलग-अलग एंट्री पहचानी हैं। उन्हें सेव करने के लिए पहले साइन इन करें।"
      :"I recognised multiple separate entries. Please sign in before I save them.";
     source="Sign-in required";
    }else{
     triggerMascotAction("counting");
     const savedDescriptions:string[]=[];
     const failedDescriptions:string[]=[];
     for(const transaction of batch.transactions){
      try{
       await addTransaction(transaction);
       savedDescriptions.push(transaction.description);
       setActiveMonth(transaction.date.slice(0,7));
       rememberPipAlias(user.id,transaction.description,transaction.description,transaction.category);
      }catch{
       failedDescriptions.push(transaction.description+" ("+formatMoney(transaction.amountMinor)+")");
      }
     }
     if(savedDescriptions.length)setMemoryRevision((revision)=>revision+1);
     const nextDraft=pendingTransactionQueueRef.current.shift()??null;
     pendingTransactionRef.current=nextDraft;
     pendingBatchActiveRef.current=Boolean(nextDraft);
     pendingBatchSavedCountRef.current=nextDraft?savedDescriptions.length:0;
     const savedSummary=savedDescriptions.length
      ? language==="hi"
       ?savedDescriptions.length+" अलग-अलग एंट्री अलग-अलग सेव हो गई हैं: "+savedDescriptions.join(", ")+"."
       :"Saved "+savedDescriptions.length+" separate entries: "+savedDescriptions.join(", ")+"."
      :"";
     const failedSummary=failedDescriptions.length
      ? language==="hi"
       ?"इन एंट्री को सेव नहीं किया जा सका: "+failedDescriptions.join(", ")+"."
       :"I couldn't save these entries: "+failedDescriptions.join(", ")+"."
      :"";
     const followUp=nextDraft?getConversationalTransactionFollowUp(nextDraft,language):"";
     answer=[savedSummary,failedSummary,followUp].filter(Boolean).join("\n\n");
     source=nextDraft?"Transaction details":failedDescriptions.length&&!savedDescriptions.length?"Save failed":"Saved to your private account";
    }
   }else if(pendingShortfallRef.current && purposeConfirmation && !purposeLabel){
    answer=language==="hi"
     ?"क्या आपने उन्हें उधार दिया था (पैसे वापस मिलने हैं), या उनसे उधार लिया था (पैसे आपको लौटाने हैं)?"
     :"Was it money you lent them and expect back, or money you borrowed and still owe them?";
    source="Transaction details";
   }else if(pendingShortfallRef.current && purposeConfirmation && purposeLabel){
    const matched=pendingShortfallRef.current;
    const recipient=matched.description || matched.merchant || "the recipient";
    const updatedNote=[matched.note,"User confirmed transaction purpose: "+purposeLabel+"."].filter(Boolean).join("\n");
    await updateTransaction(matched.id,{note:updatedNote});
    pendingShortfallRef.current=null;
    answer=language==="hi"
     ? "समझ गया। मैंने "+recipient+" वाली एंट्री को "+(purposeLabel==="loan given"?"दिया हुआ उधार":purposeLabel==="gift"?"गिफ्ट":purposeLabel==="own-account transfer"?"अपने खाते में ट्रांसफर":"पेमेंट") +" के रूप में नोट कर लिया है। मूल राशि और तारीख वही रखी है।"
     : "Understood. I've labelled the "+recipient+" transaction as "+purposeLabel+". The original amount and date are unchanged.";
    source="Historical transaction classified";
   }else if(pendingShortfallRef.current && /^(?:yes|haan|हाँ|हां|correct|right|exactly)$/i.test(prompt.trim())){
    answer=language==="hi"?"कृपया बताएं: उधार, खरीदारी/पेमेंट, गिफ्ट या अपने खाते में ट्रांसफर?":"Please specify whether it was a loan, purchase/payment, gift, or transfer between your own accounts.";
    source="Transaction details";
   }else if(parsed.kind==="cancelled"){
    const previouslySaved=pendingBatchSavedCountRef.current;
    pendingTransactionRef.current=null;
    pendingTransactionQueueRef.current=[];
    pendingBatchActiveRef.current=false;
    pendingBatchSavedCountRef.current=0;
    answer=previouslySaved>0
     ?language==="hi"?"ठीक है, बाकी एंट्री रद्द कर दी गईं। पहले से सेव "+previouslySaved+" एंट्री आपके रिकॉर्ड में रहेंगी।":"Okay, I cancelled the remaining entries. The "+previouslySaved+" entries already saved will stay in your records."
     :language==="hi"?"ठीक है, यह एंट्री रद्द कर दी गई है। कुछ भी सेव नहीं हुआ।":"Okay, I cancelled that entry. Nothing was saved.";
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
     const amountLabel=formatMoney(parsed.transaction.amountMinor);
     const purposeLabel=getPipPurposeLabel(parsed.transaction.description,language);
     const isPersonTransfer=/person-to-person payment/i.test(parsed.transaction.note ?? "");
     try{
      const savedTransaction=await addTransaction(parsed.transaction);
      pendingOptionalEntryDetailRef.current=/person-to-person payment/i.test(parsed.transaction.note ?? "")?null:{
       id:savedTransaction.id,
       description:savedTransaction.description,
       amountMinor:savedTransaction.amountMinor,
       createdAt:Date.now(),
       ...(savedTransaction.note?{note:savedTransaction.note}:{}),
       ...(savedTransaction.merchant?{merchant:savedTransaction.merchant}:{})
      };
      if(/person-to-person payment/i.test(parsed.transaction.note ?? ""))pendingShortfallRef.current=savedTransaction;
      const isVehiclePurchase=parsed.transaction.type==="expense"&&/\b(?:car|vehicle|automobile)\b/i.test(prompt+" "+parsed.transaction.description);
      pendingSavedVehicleRef.current=isVehiclePurchase?{id:savedTransaction.id,description:savedTransaction.description,...(savedTransaction.note?{note:savedTransaction.note}:{})}:null;
      setActiveMonth(parsed.transaction.date.slice(0,7));
      rememberPipAlias(user.id,parsed.transaction.description,parsed.transaction.description,parsed.transaction.category);
      setMemoryRevision((revision)=>revision+1);
      const label=parsed.transaction.type==="income"?(language==="hi"?"आय":"income"):(language==="hi"?"खर्च":"expense");
      answer=isPersonTransfer
       ? (language==="hi"
          ? "मैंने "+amountLabel+" का "+purposeLabel+" को भेजा गया भुगतान सेव कर लिया है। अभी इसे खरीदारी नहीं माना है। क्या यह उधार था, कोई पेमेंट, गिफ्ट या आपका अपना अकाउंट ट्रांसफर?"
          : "I've recorded the "+amountLabel+" payment to "+purposeLabel+" as an unclassified person-to-person outflow, not a purchase. Was it a loan, a payment, a gift, or a transfer between your own accounts?")
       : language==="hi"
          ? "आपकी "+purposeLabel+" वाली "+amountLabel+" की "+label+" एंट्री सेव हो गई है। कोई अतिरिक्त जानकारी जोड़नी है?"
          : "Recorded your "+purposeLabel+" entry — "+amountLabel+". Want to add any additional detail?";
      source="Saved to your private account";
     }catch(cause){
      const detail=cause instanceof Error?cause.message:"The database did not confirm the save.";
      answer=language==="hi"?"एंट्री सेव नहीं हो पाई, इसलिए इसे रिकॉर्ड नहीं किया गया। कृपया दोबारा कोशिश करें। विवरण: "+detail:"The entry could not be saved, so it has not been recorded. Please try again. Details: "+detail;
      source="Save failed";
     }
     if(source==="Saved to your private account"){
      if(pendingBatchActiveRef.current)pendingBatchSavedCountRef.current+=1;
      const nextDraft=pendingTransactionQueueRef.current.shift()??null;
      pendingTransactionRef.current=nextDraft;
      if(nextDraft){
       pendingOptionalEntryDetailRef.current=null;
       answer+="\n\n"+getConversationalTransactionFollowUp(nextDraft,language);
       source="Transaction details";
      }else{
       pendingBatchActiveRef.current=false;
       pendingBatchSavedCountRef.current=0;
      }
     }else if(source==="Save failed"){
      pendingTransactionRef.current={
       type:parsed.transaction.type,
       amountMinor:parsed.transaction.amountMinor,
       description:parsed.transaction.description,
       category:parsed.transaction.category,
       date:parsed.transaction.date,
       paymentMethod:parsed.transaction.paymentMethod,
       ...(parsed.transaction.merchant?{merchant:parsed.transaction.merchant}:{}),
       ...(parsed.transaction.note?{note:parsed.transaction.note}:{})
      };
     }
    }
   }else if(isShortfall){
    const match=savingsReviewMatch??findShortfallMatch(prompt,transactions,getTodayIsoDate());
    if(!match){
     answer=language==="hi"?"मुझे ऐसा कोई हाल का UPI या व्यक्ति-से-व्यक्ति भुगतान नहीं मिला जिसे अभी वर्गीकृत करना बाकी हो। किस व्यक्ति या तारीख वाला ट्रांजैक्शन देखना है?":"I couldn't find a recent unclassified UPI or person-to-person payment to review. Which person or date should I check?";
     source="Historical transaction search";
    }else{
    pendingShortfallRef.current=match.transaction;
    const dateLabel=new Date(match.transaction.date+"T12:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
    const amountLabel=formatMoney(match.transaction.amountMinor);
    const person=match.counterparty;
    const targetMinor=savingsReviewMatch?getSavingsTargetMinor(prompt):null;
    const contextEnglish=targetMinor!==null?"You want to save "+formatMoney(targetMinor)+". Before I estimate how comfortably you can do that, ":"Before I update your shortfall estimate, ";
    const contextHindi=targetMinor!==null?"आप "+formatMoney(targetMinor)+" बचाना चाहते हैं। सही बचत योजना बनाने से पहले ":"आपकी कमी का अनुमान अपडेट करने से पहले ";
    answer=language==="hi"
     ? contextHindi+"मुझे "+dateLabel+" को "+(person?person+" को ":"")+"भेजे गए "+amountLabel+" का रिकॉर्ड मिला। क्या यह "+(person?person+" को ":"")+"दिया हुआ उधार था (जो वापस मिलना है), खरीदारी/पेमेंट, आपको "+(person?person+" को ":"")+"देना बाकी है, गिफ्ट या आपका अपना अकाउंट ट्रांसफर? अभी मैंने कोई रिकॉर्ड नहीं बदला है।"
     : contextEnglish+"I found a "+amountLabel+" entry "+(person?"to "+person+" ":"")+"dated "+dateLabel+". Was this money you lent "+(person?person+" ":"")+"and expect back, a purchase/payment, money you still owe "+(person?person:"them")+", a gift, or a transfer between your own accounts? I haven't changed any record.";
    source=savingsReviewMatch?"Savings plan · transaction clarification":"Historical transaction match · confirmation needed";
    triggerMascotAction("reviewing");
    }
   }else{
    triggerMascotAction(getMascotActionForTool(tool));
    answer=buildFallbackMoneyAnswer(prompt,snapshot,language);
    if(isPersonal){
     try{
      answer=await callHostedMoneyCoach("answer",buildMoneyAgentPrompt(prompt,snapshot,language));
      source="Hosted AI explanation";
     }catch{
      // Never block Pip's verified finance answer on model availability or free-tier quota.
     }
    }
   }
   if(version!==requestVersionRef.current)return;
   const assistantMessage:PipMessage={id:crypto.randomUUID(),role:"assistant",text:answer,createdAt:Date.now(),source,tool:source.startsWith("Urgent cash")?"Piggy · Urgent cash planner":source==="Purchase details"||source==="Purchase planning"||source==="Purchase affordability plan"?"Piggy · Purchase planner":source==="Transaction details"||source==="Transaction entry"||source==="Transaction detail updated"||source==="Saved to your private account"||source==="Save failed"?"Piggy · Transaction assistant":source==="Finance action saved"||source==="Finance action details"||source==="Finance action failed"||source==="Finance action cancelled"?"Piggy · Finance assistant":source==="Sign-in required"?"Piggy · Account required":source==="Loan lookup"||source==="Loan clarification"?"Piggy · Loan tracker":source==="Targeted savings plan"?"Piggy · Savings planner":moneyAgentToolLabel(tool)};
   setMessages(previous=>[...previous,assistantMessage].slice(-7));
   const finalMascotAction=source==="Loan clarification" ? "thinking" : source==="Targeted savings plan"||source==="Loan lookup" ? "reviewing" : source.startsWith("Urgent cash") ? "reviewing" : source==="Purchase affordability plan"||source==="Purchase details" ? "reviewing" : source==="Saved to your private account" ? "counting" : source==="Finance action saved"
    ? "celebrating"
    : source==="Save failed" ? "reviewing"
    : source==="Transaction details"||source==="Finance action details"||source==="Sign-in required" ? "thinking" : source==="Transaction detail updated" ? "counting"
    : getMascotActionForTool(tool);
   triggerMascotAction(finalMascotAction);
   if(inputMode==="voice"){
    if(actionTimerRef.current!==null){window.clearTimeout(actionTimerRef.current);actionTimerRef.current=null;}
    await speakReply(answer,language,prompt);
   }else{
    actionTimerRef.current=window.setTimeout(()=>triggerMascotAction("idle"),2200);
   }
   const next=[tool,...recentTopics.filter(topic=>topic!==tool)].slice(0,5);
   setRecentTopics(next);
   try{window.localStorage.setItem(RECENT_TOPICS_KEY,JSON.stringify(next));}catch{/* Only non-sensitive topic labels are stored. */}
  }finally{if(version===requestVersionRef.current)setLoading(false);}
 };
 useEffect(()=>{askRef.current=ask;},[ask]);
 const speakReply=(text:string,language:PipLanguage,context="")=>new Promise<void>((resolve)=>{
  if(typeof window==="undefined"||!("speechSynthesis" in window)||typeof SpeechSynthesisUtterance==="undefined"){resolve();return;}
  const synthesis=window.speechSynthesis;
  const previousFinish=speechResolveRef.current;
  speechResolveRef.current=null;
  previousFinish?.();
  synthesis.cancel();
  setIsSpeaking(false);
  const chunks=splitPipSpeechText(text,280,language);
  if(!chunks.length){resolve();return;}
  const locale=getSpeechRecognitionLocale(language);
  const delivery=getPipSpeechDelivery(text+" "+context);
  const emotionAction:MascotAction=delivery.emotion==="joyful"?"celebrating"
   :delivery.emotion==="empathetic"?"reviewing"
   :delivery.emotion==="thinking"?"thinking"
   :delivery.emotion==="encouraging"?"counting":"idle";
  triggerMascotAction(emotionAction);

  let completed=false;
  const finish=()=>{
   if(completed)return;
   completed=true;
   if(speechResolveRef.current===finish)speechResolveRef.current=null;
   setIsSpeaking(false);
   triggerMascotAction("idle");
   resolve();
  };
  speechResolveRef.current=finish;

  void (async()=>{
   let voices=synthesis.getVoices();
   if(!voices.length){
    await new Promise<void>((done)=>{
     let finished=false;
     const complete=()=>{
      if(finished)return;
      finished=true;
      synthesis.removeEventListener("voiceschanged",onVoicesChanged);
      window.clearTimeout(timeout);
      done();
     };
     const onVoicesChanged=()=>complete();
     const timeout=window.setTimeout(complete,700);
     synthesis.addEventListener("voiceschanged",onVoicesChanged,{once:true});
    });
    voices=synthesis.getVoices();
   }
   if(completed)return;
   const languagePrefix=language==="hi"?"hi":"en";
   const selected=voices.find((voice)=>voice.lang.toLowerCase()===locale.toLowerCase())
    ??voices.find((voice)=>voice.lang.toLowerCase().startsWith(languagePrefix));

   const speakNext=(index:number)=>{
    if(completed)return;
    if(index>=chunks.length){finish();return;}
    const utterance=new SpeechSynthesisUtterance(chunks[index]??"");
    utterance.lang=locale;
    utterance.pitch=delivery.pitch;
    utterance.rate=delivery.rate;
    utterance.volume=1;
    if(selected)utterance.voice=selected;
    utterance.onstart=()=>{if(!completed)setIsSpeaking(true);};
    utterance.onend=()=>speakNext(index+1);
    utterance.onerror=()=>speakNext(index+1);
    synthesis.speak(utterance);
   };
   speakNext(0);
  })().catch(finish);
 });
 const stopSpeaking=useCallback(()=>{
  if(typeof window!=="undefined"&&"speechSynthesis" in window)window.speechSynthesis.cancel();
  speechResolveRef.current?.();
  setIsSpeaking(false);
 },[]);
 const releaseVoiceResources=useCallback(()=>{
  voiceSessionActiveRef.current=false;
  if(voiceMonitorRef.current!==null){window.cancelAnimationFrame(voiceMonitorRef.current);voiceMonitorRef.current=null;}
  if(recordingTimeoutRef.current!==null){window.clearTimeout(recordingTimeoutRef.current);recordingTimeoutRef.current=null;}
  const context=audioContextRef.current;audioContextRef.current=null;analyserRef.current=null;
  if(context&&context.state!=="closed")void context.close();
  mediaStreamRef.current?.getTracks().forEach(track=>track.stop());mediaStreamRef.current=null;
  mediaRecorderRef.current=null;
  setIsListening(false);
 },[]);
 const stopVoiceInput=useCallback(()=>{
  voiceSessionActiveRef.current=false;
  if(voiceMonitorRef.current!==null){window.cancelAnimationFrame(voiceMonitorRef.current);voiceMonitorRef.current=null;}
  stopSpeaking();
  const recorder=mediaRecorderRef.current;
  if(recorder&&recorder.state!=="inactive"){try{recorder.stop();}catch{/* already stopping */}return;}
  if(!voiceProcessingRef.current)releaseVoiceResources();
 },[releaseVoiceResources,stopSpeaking]);
 const startVoiceInput=useCallback(()=>{
  if(voiceSessionActiveRef.current)return;
  setVoiceError("");setVoiceTranscript("");setQuestionInputMode("voice");
  if(!user||!isPersonal){setVoiceError("Sign in to use voice chat with your own records. You can still type in the sample workspace.");return;}
  if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined"){setVoiceError("This browser does not support microphone recording. Use the latest Chrome or Edge, or type your message.");return;}
  voiceDiscardRef.current=false;
  voiceProcessingRef.current=false;
  voiceSessionActiveRef.current=true;
  setIsListening(true);
  setVoiceDisclosure("Connecting to your microphone…");
  void (async()=>{
   try{
    if(typeof window.AudioContext==="undefined")throw new Error("Automatic pause detection is unavailable in this browser. Please use the latest Chrome or Edge.");
    const context=new window.AudioContext();
    audioContextRef.current=context;
    await context.resume();
    if(!voiceSessionActiveRef.current)return;
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    if(!voiceSessionActiveRef.current){stream.getTracks().forEach(track=>track.stop());return;}
    const analyser=context.createAnalyser();
    analyser.fftSize=2048;
    context.createMediaStreamSource(stream).connect(analyser);
    mediaStreamRef.current=stream;audioContextRef.current=context;analyserRef.current=analyser;
    setIsListening(true);
    setVoiceDisclosure("Your microphone stays active while voice chat is on. Each spoken turn is sent for transcription after about 2 seconds of silence. FinPilot does not store audio recordings. Press Stop voice chat to send the current turn.");
    const mimeTypes=["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/ogg"].filter(type=>MediaRecorder.isTypeSupported(type));
    const mimeOptions:MediaRecorderOptions|undefined=mimeTypes.length?{mimeType:mimeTypes[0]!}:undefined;
    const audioSamples=new Float32Array(analyser.fftSize);
    const startMonitoring=()=>{
     if(!voiceSessionActiveRef.current||!analyserRef.current)return;
     if(voiceMonitorRef.current!==null)window.cancelAnimationFrame(voiceMonitorRef.current);
     const monitor=()=>{
      const activeAnalyser=analyserRef.current;
      if(!voiceSessionActiveRef.current||!activeAnalyser||voiceProcessingRef.current){voiceMonitorRef.current=null;return;}
      activeAnalyser.getFloatTimeDomainData(audioSamples);
      const now=performance.now();
      if(getPipVoiceAudioLevel(audioSamples)>=PIP_VOICE_RMS_THRESHOLD){
       voiceSpeechDetectedRef.current=true;
       voiceLastSpeechAtRef.current=now;
      }else if(shouldAutoSendPipVoice(voiceSpeechDetectedRef.current,voiceLastSpeechAtRef.current,now)){
       voiceProcessingRef.current=true;
       voiceMonitorRef.current=null;
       const activeRecorder=mediaRecorderRef.current;
       if(activeRecorder&&activeRecorder.state!=="inactive"){try{activeRecorder.stop();}catch{voiceProcessingRef.current=false;}}
       else voiceProcessingRef.current=false;
       return;
      }
      voiceMonitorRef.current=window.requestAnimationFrame(monitor);
     };
     voiceMonitorRef.current=window.requestAnimationFrame(monitor);
    };
    const startRecorder=()=>{
     if(!voiceSessionActiveRef.current)return;
     recordedChunksRef.current=[];voiceSpeechDetectedRef.current=false;voiceLastSpeechAtRef.current=0;
     const recorder=new MediaRecorder(stream,mimeOptions);
     mediaRecorderRef.current=recorder;
     recorder.ondataavailable=event=>{if(event.data.size>0)recordedChunksRef.current.push(event.data);};
     recorder.onerror=()=>{
      setVoiceError("Microphone recording failed. Check permission and try again.");
      if(recorder.state!=="inactive"){try{recorder.stop();}catch{/* handled by browser recorder */}}
     };
     recorder.onstop=async()=>{
      if(mediaRecorderRef.current===recorder)mediaRecorderRef.current=null;
      if(recordingTimeoutRef.current!==null){window.clearTimeout(recordingTimeoutRef.current);recordingTimeoutRef.current=null;}
      const speechDetected=voiceSpeechDetectedRef.current;voiceSpeechDetectedRef.current=false;
      const blob=new Blob(recordedChunksRef.current,{type:recorder.mimeType||"audio/webm"});recordedChunksRef.current=[];
      if(voiceDiscardRef.current){
       voiceProcessingRef.current=false;
       mediaStreamRef.current?.getTracks().forEach(track=>track.stop());mediaStreamRef.current=null;
       const activeContext=audioContextRef.current;audioContextRef.current=null;analyserRef.current=null;
       if(activeContext&&activeContext.state!=="closed")void activeContext.close();
       return;
      }
      voiceProcessingRef.current=true;
      try{
       if(!speechDetected||!blob.size)return;
       if(blob.size>10_000_000)throw new Error("That spoken turn exceeded 10 MB. Please speak in shorter turns.");
       setIsTranscribing(true);
       setVoiceDisclosure("Turning your last spoken message into text. FinPilot does not store the recording.");
       const extension=blob.type.includes("mp4")?"m4a":blob.type.includes("ogg")?"ogg":"webm";
       const form=new FormData();form.append("file",new File([blob],"pip-voice."+extension,{type:blob.type||"audio/webm"}));
       const {data,error}=await supabase.functions.invoke("money-coach",{body:form});
       if(error)throw new Error(error.message||"Groq Whisper could not transcribe this recording.");
       const transcript=data&&typeof data==="object"?(data as {transcript?:unknown}).transcript:null;
       if(typeof transcript!=="string"||!transcript.trim())throw new Error("Whisper returned no text. Please try speaking again.");
       const formattedTranscript=formatVoiceTranscript(transcript.trim(),detectPipLanguage(transcript));
       setVoiceTranscript(formattedTranscript);
       setVoiceError("");
       await askRef.current(formattedTranscript,"voice");
      }catch(cause){
       setVoiceError(getFriendlyVoiceError(cause));
      }finally{
       setIsTranscribing(false);
       voiceProcessingRef.current=false;
       if(voiceSessionActiveRef.current&&stream.getAudioTracks().some(track=>track.readyState==="live")){startRecorder();startMonitoring();}
       else{
        if(voiceSessionActiveRef.current)setVoiceError("The microphone connection ended. Start voice chat again to continue.");
        releaseVoiceResources();
       }
      }
     };
     recorder.start(250);
     recordingTimeoutRef.current=window.setTimeout(()=>{
      if(recorder.state==="recording"){setVoiceError("This spoken turn reached 90 seconds and is being sent to Piggy.");recorder.stop();}
     },90_000);
    };
    startRecorder();startMonitoring();
   }catch(cause){
    voiceSessionActiveRef.current=false;
    mediaStreamRef.current?.getTracks().forEach(track=>track.stop());mediaStreamRef.current=null;
    const context=audioContextRef.current;audioContextRef.current=null;analyserRef.current=null;
    if(context&&context.state!=="closed")void context.close();
    setIsListening(false);
    setVoiceError(cause instanceof Error?cause.message:"Microphone access unavailable. Check browser permissions.");
   }
  })();
 },[user,isPersonal,releaseVoiceResources]);

 const personalLink=isPersonal?"/app/insights":"/login";
 const modeLabel=!authReady?"Getting Piggy ready…":user&&!dataReady?"Loading your records…":isPersonal?"Your records":"Sample data";
 return <PipAssistantContext.Provider value={{messages,question,setQuestion,questionInputMode,setQuestionInputMode,ask,suggestions,loading,snapshotReady:Boolean(snapshot),isPersonal,modeLabel,personalLink,mascotAction,motionKey,financialState,voiceLanguage,setVoiceLanguage,learnedAliases,clearLearnedAliases,isListening,isTranscribing,isSpeaking,voiceTranscript,voiceError,voiceDisclosure,startVoiceInput,stopVoiceInput,stopSpeaking}}>{children}</PipAssistantContext.Provider>;
}
