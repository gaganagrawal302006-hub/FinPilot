import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, CalendarDays, PiggyBank, Plus, Sparkles } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ProgressBar } from "../../components/ui/ProgressBar";
import { calculateCategoryBreakdown, calculateMonthlySummary } from "../../lib/calculations";
import { formatDisplayDate, formatMonthLabel } from "../../lib/dates";
import { formatMoney } from "../../lib/formatters";

export function DashboardPage() {
  const { user, transactions, commitments, goals, budgets, activeMonth, openQuickAdd, preferences } = useFinPilot();
  const summary = useMemo(() => calculateMonthlySummary(transactions, budgets, commitments, activeMonth), [transactions, budgets, commitments, activeMonth]);
  const categories = useMemo(() => calculateCategoryBreakdown(transactions, activeMonth).slice(0, 3), [transactions, activeMonth]);
  const recent = useMemo(() => transactions.filter((tx) => tx.date.startsWith(activeMonth)).slice(0, 5), [transactions, activeMonth]);
  const upcoming = useMemo(() => commitments.filter((bill) => bill.status === "active").sort((a,b) => a.nextDueDate.localeCompare(b.nextDueDate)).slice(0, 3), [commitments]);
  const activeGoal = goals.find((goal) => goal.status === "active");
  const hasIncome = summary.incomeCount > 0;
  const moneyLeft = summary.receivedMinor - summary.spentMinor;

  return (
    <div className="space-y-6 sm:space-y-8">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-sm font-medium text-[var(--text-muted)]">Good to see you, {preferences.profileName || user?.email?.split("@")[0] || "there"}</p><h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Your money at a glance</h2><p className="mt-1 text-sm text-[var(--text-secondary)]">{formatMonthLabel(activeMonth)} · Everything you’ve recorded in one place.</p></div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => openQuickAdd("income")}><ArrowDownLeft size={16}/> Add income</Button>
          <Button variant="primary" onClick={() => openQuickAdd("expense")}><Plus size={16}/> Add expense</Button>
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
        <Card className="relative min-h-[250px] overflow-hidden border-[var(--hero-border)] bg-[image:var(--hero-bg)] p-5 sm:p-7">
          <div className="relative z-10 max-w-[56%] sm:max-w-[58%]">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--hero-muted)]">Money left this month</p>
            {hasIncome ? <p className="mt-3 text-3xl font-bold tracking-tight text-[var(--hero-text)] sm:text-4xl">{formatMoney(moneyLeft)}</p> : <p className="mt-3 text-2xl font-bold text-[var(--hero-text)] sm:text-3xl">Add your income</p>}
            <p className="mt-2 max-w-sm text-xs leading-relaxed text-[var(--hero-muted)] sm:text-sm">{hasIncome ? moneyLeft >= 0 ? "This is what remains from the income and expenses you’ve recorded. It is an estimate, not your bank balance." : "Your recorded spending is higher than the income entered for this month. Check your activity to see why." : "Record money received to see what remains after your expenses. You can still track expenses without adding income."}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="primary" size="sm" onClick={() => openQuickAdd("income")}>Add income</Button>
              <Button variant="secondary" size="sm" onClick={() => openQuickAdd("expense")}>Add expense</Button>
            </div>
          </div>
          <div className="pointer-events-none absolute right-0 bottom-2 flex h-[150px] w-[150px] items-center justify-center rounded-full bg-[var(--hero-glow)] sm:right-4 sm:bottom-[-28px] sm:h-[220px] sm:w-[220px]">
            <PiggyBank className="h-[104px] w-[104px] text-[var(--hero-pig)] drop-shadow-xl sm:h-[160px] sm:w-[160px]" strokeWidth={1.15}/>
            <span className="absolute right-9 top-7 h-3 w-3 rounded-full bg-[var(--hero-spark)] shadow-[0_0_24px_var(--hero-spark)]"/>
            <span className="absolute left-8 top-12 h-2 w-2 rounded-full bg-[var(--hero-spark)]"/>
          </div>
          <div className="absolute bottom-4 left-5 z-10 hidden items-center gap-4 text-[11px] text-[var(--hero-muted)] sm:left-7 sm:flex">
            <span className="flex items-center gap-1"><ArrowDownLeft size={13}/> In {formatMoney(summary.receivedMinor)}</span><span className="flex items-center gap-1"><ArrowUpRight size={13}/> Out {formatMoney(summary.spentMinor)}</span>
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-1">
          <Card className="flex flex-col justify-between"><div className="flex items-center justify-between"><span className="text-xs font-medium text-[var(--text-secondary)]">Spent this month</span><ArrowUpRight size={17} className="text-[var(--danger)]"/></div><p className="mt-3 text-xl font-bold tabular-nums sm:text-2xl">{formatMoney(summary.spentMinor)}</p><p className="mt-1 text-[11px] text-[var(--text-muted)]">{summary.expenseCount} {summary.expenseCount === 1 ? "expense" : "expenses"} recorded</p></Card>
          <Card className="flex flex-col justify-between"><div className="flex items-center justify-between"><span className="text-xs font-medium text-[var(--text-secondary)]">Income received</span><ArrowDownLeft size={17} className="text-[var(--success)]"/></div><p className="mt-3 text-xl font-bold tabular-nums sm:text-2xl">{formatMoney(summary.receivedMinor)}</p><p className="mt-1 text-[11px] text-[var(--text-muted)]">{summary.incomeCount} {summary.incomeCount === 1 ? "entry" : "entries"}</p></Card>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-4">
          <div className="flex items-center justify-between"><div><h3 className="font-semibold">Where your money goes</h3><p className="text-xs text-[var(--text-muted)]">Your biggest spending areas</p></div><div className="flex items-center gap-3"><Link to="/app/budgets" className="text-xs font-semibold text-[var(--primary)] hover:underline">Set limits</Link><Link to="/app/transactions" className="text-xs font-semibold text-[var(--primary)] hover:underline">View activity</Link></div></div>
          {categories.length ? <div className="space-y-4">{categories.map((item) => <div key={item.category} className="space-y-1.5"><div className="flex justify-between gap-3 text-sm"><span>{item.category}</span><span className="font-semibold tabular-nums">{formatMoney(item.amountMinor)}</span></div><ProgressBar value={item.sharePercent} label={item.category}/></div>)}</div> : <p className="rounded-xl bg-[var(--surface-soft)] p-4 text-sm text-[var(--text-secondary)]">Your spending categories will appear here after you add an expense.</p>}
        </Card>
        <Card className="space-y-4">
          <div className="flex items-center justify-between"><div><h3 className="font-semibold">Bills coming up</h3><p className="text-xs text-[var(--text-muted)]">Payments you’ve told FinPilot about</p></div><Link to="/app/commitments" className="text-xs font-semibold text-[var(--primary)] hover:underline">View bills</Link></div>
          {upcoming.length ? <div className="space-y-2.5">{upcoming.map((bill) => <div key={bill.id} className="flex items-center justify-between gap-3 rounded-xl bg-[var(--surface-soft)] p-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{bill.name}</p><p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--text-muted)]"><CalendarDays size={12}/>{formatDisplayDate(bill.nextDueDate, preferences.dateFormat)}</p></div><p className="shrink-0 text-sm font-semibold tabular-nums">{formatMoney(bill.expectedAmountMinor)}</p></div>)}</div> : <p className="rounded-xl bg-[var(--surface-soft)] p-4 text-sm text-[var(--text-secondary)]">No bills added yet. Add rent, mobile, internet or subscriptions to see what’s due.</p>}
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <Card className="space-y-4">
          <div className="flex items-center justify-between"><div className="flex items-center gap-2"><PiggyBank className="text-[var(--primary)]" size={20}/><h3 className="font-semibold">Your savings goal</h3></div><Link to="/app/goals" className="text-xs font-semibold text-[var(--primary)] hover:underline">Manage</Link></div>
          {activeGoal ? <><div className="flex items-end justify-between gap-2"><div><p className="text-xl font-bold">{formatMoney(activeGoal.currentMinor)}</p><p className="text-xs text-[var(--text-muted)]">of {formatMoney(activeGoal.targetMinor)}</p></div><span className="text-sm font-semibold text-[var(--primary)]">{Math.min(100, Math.round(activeGoal.currentMinor * 100 / activeGoal.targetMinor))}%</span></div><ProgressBar value={activeGoal.currentMinor} max={activeGoal.targetMinor} label="Savings goal progress"/><p className="text-xs text-[var(--text-secondary)]">You need {formatMoney(Math.max(0, activeGoal.targetMinor - activeGoal.currentMinor))} more to reach {activeGoal.name}.</p></> : <p className="rounded-xl bg-[var(--surface-soft)] p-4 text-sm text-[var(--text-secondary)]">Give your savings a purpose—create a goal for something you’re planning.</p>}
        </Card>
        <Card className="space-y-4">
          <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Sparkles className="text-[var(--primary)]" size={19}/><h3 className="font-semibold">A clearer view of your money</h3></div><Link to="/app/insights" className="text-xs font-semibold text-[var(--primary)] hover:underline">Ask AI <ArrowRight className="inline" size={13}/></Link></div>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">FinPilot can explain which categories are rising, spot bills that changed and estimate what next month may look like using the records you enter.</p>
          <Link to="/app/insights" className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-soft)] px-3.5 py-2.5 text-sm font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft-strong)]">Explore your money insights <ArrowRight size={15}/></Link>
        </Card>
      </section>

      <Card className="space-y-3">
        <div className="flex items-center justify-between"><div><h3 className="font-semibold">Recent activity</h3><p className="text-xs text-[var(--text-muted)]">Your latest recorded income and expenses</p></div><Link to="/app/transactions" className="text-xs font-semibold text-[var(--primary)] hover:underline">See all</Link></div>
        {recent.length ? <div className="divide-y divide-[var(--border)]">{recent.map((tx) => <div key={tx.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{tx.description}</p><p className="text-xs text-[var(--text-muted)]">{tx.category} · {formatDisplayDate(tx.date, preferences.dateFormat)}</p></div><p className={`shrink-0 text-sm font-semibold tabular-nums ${tx.type === "income" ? "text-[var(--success)]" : "text-[var(--text-primary)]"}`}>{tx.type === "income" ? "+" : "−"}{formatMoney(tx.amountMinor)}</p></div>)}</div> : <div className="rounded-xl bg-[var(--surface-soft)] p-5 text-center"><p className="text-sm font-medium">Your activity will show up here</p><p className="mt-1 text-xs text-[var(--text-secondary)]">Start by recording a small purchase. No receipt or shop name needed.</p><Button className="mt-3" size="sm" variant="primary" onClick={() => openQuickAdd("expense")}>Add expense</Button></div>}
      </Card>
    </div>
  );
}
