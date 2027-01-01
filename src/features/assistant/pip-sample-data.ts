import type { Budget, Commitment, SavingsGoal, Transaction } from "../../types/finance";
import { buildMoneyAgentSnapshot } from "../../lib/money-agent";
function monthKeyAt(offset: number): string {
  const date = new Date(); date.setDate(1); date.setMonth(date.getMonth() + offset);
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
}
function dateInMonth(offset: number, day: number): string { return monthKeyAt(offset) + "-" + String(day).padStart(2, "0"); }
function sampleTransactions(): Transaction[] {
  const categories = [
    { name: "Groceries", category: "Groceries", method: "upi" as const, amounts: [5000,5400,5900,6400] },
    { name: "Transport", category: "Transport", method: "cash" as const, amounts: [2100,2300,2600,2800] },
    { name: "Bills and utilities", category: "Bills and utilities", method: "upi" as const, amounts: [1900,2000,2200,2400] },
    { name: "Shopping", category: "Shopping", method: "upi" as const, amounts: [1200,1400,1650,1900] },
    { name: "Entertainment", category: "Entertainment", method: "card" as const, amounts: [900,1100,1250,1820] },
  ];
  const salaries = [40000,40500,41000,42000]; const items: Transaction[] = [];
  for (let i=0;i<4;i+=1) {
    const offset=i-3;
    items.push({ id:"pip-salary-"+offset,type:"income",amountMinor:salaries[i]!*100,currency:"INR",description:"Monthly salary",category:"Salary",date:dateInMonth(offset,1),paymentMethod:"bank_transfer",source:"manual",verificationStatus:"user_entered",hasReceipt:false });
    categories.forEach((item,index)=>items.push({ id:"pip-tx-"+offset+"-"+index,type:"expense",amountMinor:item.amounts[i]!*100,currency:"INR",description:item.name,category:item.category,date:dateInMonth(offset,[5,10,15,20,24][index]!),paymentMethod:item.method,source:"manual",verificationStatus:"user_entered",hasReceipt:false }));
  }
  return items;
}
function sampleCommitments(): Commitment[] {
  return [
    {id:"pip-rent",name:"Home rent",kind:"bill",category:"Housing",expectedAmountMinor:1200000,amountMode:"fixed",frequency:"monthly",nextDueDate:dateInMonth(1,5),status:"active",history:[]},
    {id:"pip-mobile",name:"Mobile plan",kind:"bill",category:"Bills and utilities",expectedAmountMinor:49900,amountMode:"fixed",frequency:"monthly",nextDueDate:dateInMonth(1,8),status:"active",history:[]},
    {id:"pip-internet",name:"Internet",kind:"bill",category:"Bills and utilities",expectedAmountMinor:79900,amountMode:"fixed",frequency:"monthly",nextDueDate:dateInMonth(1,12),status:"active",history:[]},
    {id:"pip-music",name:"Music subscription",kind:"subscription",category:"Subscriptions",expectedAmountMinor:11900,amountMode:"fixed",frequency:"monthly",nextDueDate:dateInMonth(1,18),status:"active",history:[]}
  ];
}
function sampleBudgets(monthKey:string):Budget[] { return [
  {id:"pip-groceries",category:"Groceries",limitMinor:900000,monthKey},
  {id:"pip-transport",category:"Transport",limitMinor:350000,monthKey},
  {id:"pip-entertainment",category:"Entertainment",limitMinor:200000,monthKey},
  {id:"pip-shopping",category:"Shopping",limitMinor:250000,monthKey}
];}
function sampleGoals():SavingsGoal[] { return [
  {id:"pip-laptop",name:"New laptop",targetMinor:6000000,currentMinor:2450000,targetDate:dateInMonth(5,1),status:"active"},
  {id:"pip-emergency",name:"Emergency savings",targetMinor:5000000,currentMinor:1800000,targetDate:dateInMonth(11,1),status:"active"}
];}
export function buildPipSampleSnapshot(monthKey:string) {
  return buildMoneyAgentSnapshot(sampleTransactions(),sampleCommitments(),sampleBudgets(monthKey),sampleGoals(),monthKey);
}
