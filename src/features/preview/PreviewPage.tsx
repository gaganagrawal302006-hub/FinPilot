import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity, ArrowDownLeft, ArrowRight, CalendarClock, ChartNoAxesCombined,
  ChevronRight, CreditCard, LayoutDashboard, LockKeyhole, PiggyBank,
  ReceiptText, Search, ShieldCheck, Sparkles, Target, Wallet,
} from "lucide-react";
import { BrandMark } from "../../components/ui/BrandMark";

type PreviewTab = "overview" | "activity" | "bills" | "budgets" | "savings" | "guide";

const money = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(amount);

const tabs: { id: PreviewTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "activity", label: "Activity", icon: Activity },
  { id: "bills", label: "Bills & subscriptions", icon: CalendarClock },
  { id: "budgets", label: "Spending limits", icon: ChartNoAxesCombined },
  { id: "savings", label: "Savings goals", icon: Target },
  { id: "guide", label: "AI money guide", icon: Sparkles },
];

const transactions = [
  { name: "Monthly salary", category: "Income", date: "Today · 9:15 AM", method: "Bank transfer", amount: 42000, income: true },
  { name: "Groceries", category: "Food & groceries", date: "Today · 8:42 AM", method: "UPI", amount: 1250, income: false },
  { name: "Metro and auto", category: "Transport", date: "Yesterday", method: "UPI", amount: 185, income: false },
  { name: "Internet plan", category: "Bills", date: "Yesterday", method: "UPI", amount: 799, income: false },
  { name: "Tea and snacks", category: "Food & groceries", date: "Dec 29", method: "Cash · No receipt", amount: 90, income: false },
  { name: "Streaming plan", category: "Subscriptions", date: "Dec 28", method: "Card", amount: 299, income: false },
];

const bills = [
  { name: "Home rent", detail: "Monthly · Jan 5", amount: 12000, tag: "Due soon" },
  { name: "Mobile plan", detail: "Monthly · Jan 8", amount: 499, tag: "Upcoming" },
  { name: "Internet", detail: "Monthly · Jan 12", amount: 799, tag: "Upcoming" },
  { name: "Music subscription", detail: "Monthly · Jan 18", amount: 119, tag: "Upcoming" },
];

const categories = [
  { name: "Food & groceries", value: 6400, share: 42, tone: "violet" },
  { name: "Transport", value: 2800, share: 19, tone: "blue" },
  { name: "Bills", value: 2400, share: 16, tone: "lime" },
  { name: "Shopping", value: 1900, share: 13, tone: "pink" },
];

const budgets = [
  { name: "Food & groceries", spent: 6400, limit: 9000, pct: 71 },
  { name: "Transport", spent: 2800, limit: 3500, pct: 80 },
  { name: "Entertainment", spent: 850, limit: 2000, pct: 43 },
  { name: "Shopping", spent: 1900, limit: 2500, pct: 76 },
];

const goals = [
  { name: "New laptop", saved: 24500, target: 60000, date: "Target: June 2027", pct: 41 },
  { name: "Emergency savings", saved: 18000, target: 50000, date: "Target: December 2027", pct: 36 },
];

function SectionTitle({ eyebrow, title, detail }: { eyebrow: string; title: string; detail: string }) {
  return <div className="mb-6"><p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--primary)]">{eyebrow}</p><h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1><p className="mt-2 text-sm text-[var(--text-secondary)]">{detail}</p></div>;
}

function Metric({ label, value, note, icon: Icon, trend }: { label: string; value: string; note: string; icon: typeof Wallet; trend?: string }) {
  return <div className="fp-preview-panel rounded-2xl p-4 sm:p-5"><div className="flex items-center justify-between"><span className="text-xs text-[var(--text-secondary)]">{label}</span><span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]"><Icon size={17}/></span></div><p className="mt-4 text-2xl font-semibold tracking-tight tabular-nums">{value}</p><p className="mt-1 text-xs text-[var(--text-muted)]">{trend ? <span className="mr-1 font-semibold text-[var(--success)]">{trend}</span> : null}{note}</p></div>;
}

function Progress({ value, color = "primary" }: { value: number; color?: string }) {
  return <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-hover)]"><div className={"h-full rounded-full " + (color === "lime" ? "bg-[var(--accent-lime)]" : "bg-[var(--primary)]")} style={{ width: value + "%" }}/></div>;
}

function Overview() {
  return <div className="space-y-6">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric label="Recorded income" value={money(42000)} note="This month" icon={ArrowDownLeft} trend="+8.2%"/>
      <Metric label="Money spent" value={money(15320)} note="Across 24 entries" icon={CreditCard}/>
      <Metric label="Left from recorded income" value={money(26680)} note="Estimate, not bank balance" icon={Wallet}/>
      <Metric label="Bills coming up" value={money(13417)} note="Across 4 payments" icon={CalendarClock}/>
    </div>
    <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
      <section className="fp-preview-panel rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">Your spending, over time</h2><p className="mt-1 text-xs text-[var(--text-muted)]">A simple view of this month so far</p></div><span className="rounded-lg bg-[var(--surface-soft)] px-3 py-1.5 text-xs text-[var(--text-secondary)]">January 2027</span></div>
        <div className="mt-6 flex h-48 items-end justify-between gap-3 border-b border-[var(--border)] px-1">
          {[46, 62, 52, 78, 58, 86, 69, 48, 74, 61, 90, 67].map((height, index) => <div key={index} className="flex h-full flex-1 items-end"><div className={"fp-preview-bar w-full rounded-t-lg " + (index === 10 ? "fp-preview-bar-active" : "")} style={{ height: height + "%" }}/></div>)}
        </div>
        <div className="mt-3 flex justify-between text-[10px] text-[var(--text-muted)]"><span>Jan 1</span><span>Jan 7</span><span>Jan 14</span><span>Jan 21</span><span>Today</span></div>
      </section>
      <section className="fp-preview-panel rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between"><div><h2 className="font-semibold">Where it goes</h2><p className="mt-1 text-xs text-[var(--text-muted)]">Your biggest spending areas</p></div><ChartNoAxesCombined size={18} className="text-[var(--primary)]"/></div>
        <div className="mt-5 space-y-4">{categories.map((item) => <div key={item.name}><div className="mb-2 flex justify-between gap-3 text-xs"><span>{item.name}</span><strong className="tabular-nums">{money(item.value)}</strong></div><Progress value={item.share} color={item.tone}/></div>)}</div>
      </section>
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="fp-preview-panel rounded-2xl p-5"><div className="mb-4 flex items-center justify-between"><div><h2 className="font-semibold">Next payments</h2><p className="mt-1 text-xs text-[var(--text-muted)]">A little heads-up before due dates</p></div><CalendarClock size={18} className="text-[var(--primary)]"/></div>{bills.slice(0,3).map((bill) => <div key={bill.name} className="flex items-center justify-between border-t border-[var(--border)] py-3"><div><p className="text-sm font-medium">{bill.name}</p><p className="mt-1 text-xs text-[var(--text-muted)]">{bill.detail}</p></div><p className="text-sm font-semibold tabular-nums">{money(bill.amount)}</p></div>)}</section>
      <section className="fp-preview-feature rounded-2xl p-5"><div className="flex items-center gap-2 text-[var(--accent-lime)]"><Sparkles size={18}/><span className="text-xs font-semibold uppercase tracking-[0.14em]">Your money guide</span></div><h2 className="mt-3 text-xl font-semibold">A clearer plan starts with a better picture.</h2><p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--hero-muted)]">See what may be coming next month, spot patterns in your spending and understand the numbers without finance jargon.</p><div className="mt-5 flex items-center gap-2 text-sm font-semibold text-[var(--accent-lime)]">Explore the sample guide <ArrowRight size={16}/></div></section>
    </div>
    <section className="fp-preview-panel rounded-2xl p-5"><div className="mb-3 flex items-center justify-between"><div><h2 className="font-semibold">Latest activity</h2><p className="mt-1 text-xs text-[var(--text-muted)]">A quick look at money moving in and out</p></div><Activity size={18} className="text-[var(--primary)]"/></div>{transactions.slice(0,4).map((tx) => <div key={tx.name} className="flex items-center justify-between gap-3 border-t border-[var(--border)] py-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{tx.name}</p><p className="mt-1 text-xs text-[var(--text-muted)]">{tx.category} · {tx.date}</p></div><strong className={"shrink-0 text-sm tabular-nums " + (tx.income ? "text-[var(--success)]" : "")}>{tx.income ? "+" : "−"}{money(tx.amount)}</strong></div>)}</section>
  </div>;
}

function ActivityView() {
  return <div><SectionTitle eyebrow="Everyday money" title="Activity" detail="A sample of how income and daily spending can look together."/><div className="fp-preview-panel overflow-hidden rounded-2xl"><div className="flex items-center justify-between border-b border-[var(--border)] p-4"><div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]"><Search size={15}/> All activity · January 2027</div><span className="text-xs text-[var(--text-muted)]">6 sample entries</span></div>{transactions.map((tx) => <div key={tx.name} className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-4 last:border-0"><div className="flex min-w-0 items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--surface-soft)] text-[var(--primary)]">{tx.income ? <ArrowDownLeft size={18}/> : <ReceiptText size={17}/>}</span><div className="min-w-0"><p className="truncate text-sm font-medium">{tx.name}</p><p className="mt-1 text-xs text-[var(--text-muted)]">{tx.category} · {tx.method}</p><p className="mt-1 text-[10px] text-[var(--text-muted)]">{tx.date}</p></div></div><strong className={"shrink-0 text-sm tabular-nums " + (tx.income ? "text-[var(--success)]" : "")}>{tx.income ? "+" : "−"}{money(tx.amount)}</strong></div>)}</div><p className="mt-3 text-xs text-[var(--text-muted)]">Cash purchases can be recorded without a receipt or shop name.</p></div>;
}

function BillsView() {
  return <div><SectionTitle eyebrow="Stay one step ahead" title="Bills & subscriptions" detail="Keep the regular payments you have told FinPilot about in one place."/><div className="grid gap-3 sm:grid-cols-2">{bills.map((bill, index) => <div key={bill.name} className="fp-preview-panel rounded-2xl p-5"><div className="flex items-start justify-between"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]"><CalendarClock size={18}/></span><span className={"rounded-full px-2.5 py-1 text-[10px] font-semibold " + (index === 0 ? "bg-[var(--warning-soft)] text-[var(--warning)]" : "bg-[var(--surface-soft)] text-[var(--text-muted)]")}>{bill.tag}</span></div><h2 className="mt-4 font-semibold">{bill.name}</h2><p className="mt-1 text-xs text-[var(--text-muted)]">{bill.detail}</p><p className="mt-4 text-2xl font-semibold tabular-nums">{money(bill.amount)}</p></div>)}</div><div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-4 text-xs text-[var(--text-secondary)]">These are reminders, not automatic payments. FinPilot never moves money from your bank account.</div></div>;
}

function BudgetsView() {
  return <div><SectionTitle eyebrow="Spend with a plan" title="Spending limits" detail="Choose a comfortable amount for each category and keep an eye on it."/><div className="fp-preview-panel space-y-5 rounded-2xl p-5 sm:p-6">{budgets.map((item) => <div key={item.name}><div className="mb-2 flex items-end justify-between gap-4"><div><p className="text-sm font-semibold">{item.name}</p><p className="mt-1 text-xs text-[var(--text-muted)]">{money(item.spent)} spent of {money(item.limit)}</p></div><strong className="text-sm tabular-nums">{item.pct}%</strong></div><Progress value={item.pct} color={item.pct >= 80 ? "lime" : "primary"}/><p className="mt-2 text-[11px] text-[var(--text-muted)]">{money(item.limit - item.spent)} left in this sample limit</p></div>)}</div></div>;
}

function SavingsView() {
  return <div><SectionTitle eyebrow="Small steps add up" title="Savings goals" detail="Track the things you are putting money aside for."/><div className="grid gap-4 md:grid-cols-2">{goals.map((goal) => <div key={goal.name} className="fp-preview-panel rounded-2xl p-5 sm:p-6"><div className="flex items-center justify-between"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]"><PiggyBank size={20}/></span><span className="text-xs font-semibold text-[var(--primary)]">{goal.pct}% saved</span></div><h2 className="mt-4 text-lg font-semibold">{goal.name}</h2><p className="mt-1 text-xs text-[var(--text-muted)]">{goal.date}</p><div className="mt-5 flex items-end justify-between"><strong className="text-xl tabular-nums">{money(goal.saved)}</strong><span className="text-xs text-[var(--text-muted)]">of {money(goal.target)}</span></div><div className="mt-3"><Progress value={goal.pct}/></div><p className="mt-3 text-xs text-[var(--text-secondary)]">{money(goal.target - goal.saved)} more to reach this goal.</p></div>)}</div><p className="mt-4 text-xs text-[var(--text-muted)]">A tracker only. Updating progress does not transfer or hold real money.</p></div>;
}

function GuideView() {
  const [question, setQuestion] = useState("Forecast my expenses for next month");
  const [answer, setAnswer] = useState("Based on this sample, next month's spending could be around ₹16,800. This is an estimate from the spending pattern and known bills shown here, not a guarantee. Your real FinPilot guide uses the records in your account.");
  const ask = () => {
    const value = question.toLowerCase();
    if (value.includes("bill")) setAnswer("You have four sample payments coming up, totalling ₹13,417. Home rent is the largest one at ₹12,000 and is marked due soon. These are reminders only, not automatic payments.");
    else if (value.includes("save") || value.includes("goal")) setAnswer("Your sample laptop goal is 41% complete and your emergency savings goal is 36% complete. You can change a target or date to make a plan that feels manageable.");
    else if (value.includes("subscription") || value.includes("recurring")) setAnswer("The sample includes a music subscription of ₹119 and an internet bill of ₹799. In your real account, FinPilot looks for repeated payments and marks uncertain matches as possible patterns, not confirmed bills.");
    else setAnswer("The sample shows ₹15,320 spent and ₹42,000 received this month. The difference is ₹26,680, based only on the sample records. It is not your bank balance.");
  };
  return <div><SectionTitle eyebrow="Plain-language help" title="Your AI money guide" detail="Ask a question about the sample figures and see how FinPilot explains them."/><div className="fp-preview-feature rounded-2xl p-5 sm:p-7"><div className="flex items-center gap-2 text-[var(--accent-lime)]"><Sparkles size={19}/><span className="text-xs font-semibold uppercase tracking-[0.15em]">FinPilot guide · sample mode</span></div><p className="mt-4 text-lg font-medium leading-relaxed text-white">“What might I need to pay next month?”</p><p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--hero-muted)]">The guide works with recorded amounts and dates. It explains estimates in everyday language and tells you when there is not enough history.</p></div><div className="fp-preview-panel mt-4 rounded-2xl p-5"><label htmlFor="preview-question" className="text-sm font-semibold">Try a question</label><div className="mt-3 flex flex-col gap-2 sm:flex-row"><input id="preview-question" value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") ask(); }} className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-4 py-3 text-sm outline-none focus:border-[var(--primary)]" placeholder="Ask about your sample spending..."/><button type="button" onClick={ask} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-[var(--primary-contrast)] transition hover:brightness-110">Ask guide <ArrowRight size={15}/></button></div><div className="mt-4 flex flex-wrap gap-2">{["Which bills are due?","How are my savings goals?","Any recurring payments?"].map((item) => <button key={item} type="button" onClick={() => { setQuestion(item); }} className="rounded-full border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--text-primary)]">{item}</button>)}</div><div className="mt-5 rounded-xl border border-[var(--primary)]/25 bg-[var(--primary-soft)] p-4"><p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--primary)]">Sample answer</p><p className="whitespace-pre-line text-sm leading-relaxed">{answer}</p></div><p className="mt-3 text-[11px] text-[var(--text-muted)]">This interactive preview uses example answers, not an AI model or your personal financial data.</p></div></div>;
}

export function PreviewPage() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("overview");
  const ActiveIcon = tabs.find((tab) => tab.id === activeTab)?.icon ?? LayoutDashboard;
  const activeLabel = tabs.find((tab) => tab.id === activeTab)?.label ?? "Overview";
  return <div className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)]">
    <div className="border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-xl"><div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6"><Link to="/" className="flex items-center gap-3"><BrandMark size={34}/><span className="text-base font-bold tracking-tight">FinPilot</span><span className="hidden rounded-full border border-[var(--accent-lime)]/40 bg-[var(--accent-lime)]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--accent-lime)] sm:inline-flex">Preview</span></Link><div className="flex items-center gap-2"><Link to="/login" className="rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]">Sign in</Link><Link to="/signup" className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-[var(--primary-contrast)] hover:brightness-110">Create account <ArrowRight size={15}/></Link></div></div></div>
    <div className="border-b border-[var(--accent-lime)]/20 bg-[var(--accent-lime)]/5 px-4 py-2.5 text-center text-xs text-[var(--text-secondary)]"><ShieldCheck className="mr-1.5 inline h-3.5 w-3.5 text-[var(--accent-lime)]"/> You’re exploring fictional sample data. Nothing here is saved, uploaded or connected to a bank.</div>
    <div className="mx-auto flex max-w-[1440px] gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <aside className="hidden w-60 shrink-0 lg:block"><p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">Sample workspace</p><nav className="space-y-1">{tabs.map((tab) => { const Icon = tab.icon; return <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} className={"flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-medium transition " + (activeTab === tab.id ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]")}><Icon size={17}/>{tab.label}{activeTab === tab.id ? <ChevronRight size={15} className="ml-auto"/> : null}</button>; })}</nav><div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><LockKeyhole size={17} className="text-[var(--primary)]"/><p className="mt-3 text-sm font-semibold">Your own money stays private</p><p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">Create an account to save your records securely.</p><Link to="/signup" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)]">Get started <ArrowRight size={13}/></Link></div></aside>
      <main className="min-w-0 flex-1"><div className="mb-5 flex items-center gap-2 text-xs text-[var(--text-muted)]"><ActiveIcon size={14}/><span>Sample workspace</span><ChevronRight size={13}/><span className="text-[var(--text-secondary)]">{activeLabel}</span></div><div className="mb-5 flex gap-2 overflow-x-auto pb-1 lg:hidden">{tabs.map((tab) => { const Icon = tab.icon; return <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} className={"flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold " + (activeTab === tab.id ? "border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]" : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]")}><Icon size={14}/>{tab.label}</button>; })}</div>
        {activeTab === "overview" ? <><SectionTitle eyebrow="Your money, made clearer" title="Good morning. Here's the picture." detail="A sample dashboard to explore before you create an account."/><Overview/></> : null}
        {activeTab === "activity" ? <ActivityView/> : null}
        {activeTab === "bills" ? <BillsView/> : null}
        {activeTab === "budgets" ? <BudgetsView/> : null}
        {activeTab === "savings" ? <SavingsView/> : null}
        {activeTab === "guide" ? <GuideView/> : null}
        <div className="mt-8 flex flex-col items-start justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center"><div><p className="text-sm font-semibold">Ready to use your own numbers?</p><p className="mt-1 text-xs text-[var(--text-muted)]">Create an account to keep your activity, bills and goals private.</p></div><Link to="/signup" className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-[var(--primary-contrast)] hover:brightness-110">Create your account <ArrowRight size={15}/></Link></div>
      </main>
    </div>
  </div>;
}
