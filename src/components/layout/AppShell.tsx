import type { ReactNode } from "react";
import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Home, LogOut, Moon, MoreHorizontal, Search, Settings, Sun, UserRound } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { formatMonthLabel } from "../../lib/dates";
import { BrandMark } from "../ui/BrandMark";
import { QuickEntryModal } from "../transactions/QuickEntryModal";
import { APP_NAV_ITEMS, findNavMeta } from "./nav-config";

export function AppShell({ children }: { children: ReactNode }) {
  const {
    user, signOut, dataError, preferences, toggleTheme, activeMonth, setActiveMonth,
    availableMonths, globalSearch, setGlobalSearch,
  } = useFinPilot();
  const location = useLocation();
  const navigate = useNavigate();
  const pageMeta = findNavMeta(location.pathname);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const moreActive = APP_NAV_ITEMS.some((item) => item.group === "secondary" && item.path === location.pathname);

  const handleSignOut = async () => {
    setSigningOut(true);
    try { await signOut(); navigate("/login", { replace: true }); }
    finally { setSigningOut(false); }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)] lg:flex">
      <a href="#app-main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-[var(--primary)] focus:px-3 focus:py-2 focus:text-[var(--primary-contrast)]">Skip to content</a>
      <aside className="no-print hidden w-64 shrink-0 border-r border-[var(--border)] bg-[var(--surface)] lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <Link to="/app/overview" className="flex h-[76px] items-center gap-3 border-b border-[var(--border)] px-6">
          <BrandMark size={38}/><div><p className="text-base font-bold tracking-tight">FinPilot</p><p className="text-[11px] text-[var(--text-muted)]">Your money, made clearer</p></div>
        </Link>
        <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-5">
          <div className="space-y-1">
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">Your finances</p>
            {APP_NAV_ITEMS.filter((item) => item.group === "primary").map((item) => {
              const Icon = item.icon;
              return <NavLink key={item.path} to={item.path} className={({isActive}) => `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition-colors ${isActive ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"}`}>
                <Icon size={18}/><span>{item.label}</span>
              </NavLink>;
            })}
          </div>
          <div className="mt-7 space-y-1">
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">More tools</p>
            {APP_NAV_ITEMS.filter((item) => item.group === "secondary").map((item) => {
              const Icon = item.icon;
              return <NavLink key={item.path} to={item.path} className={({isActive}) => `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${isActive ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"}`}>
                <Icon size={17}/><span>{item.label}</span>
              </NavLink>;
            })}
          </div>
        </nav>
        <div className="border-t border-[var(--border)] p-4">
          <div className="mb-3 flex min-w-0 items-center gap-2.5 rounded-xl bg-[var(--surface-soft)] p-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"><UserRound size={17}/></div>
            <div className="min-w-0"><p className="truncate text-xs font-semibold">{preferences.profileName || "Your account"}</p><p className="truncate text-[11px] text-[var(--text-muted)]">{user?.email}</p></div>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-xl">
          <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                to="/"
                aria-label="Go to FinPilot home page"
                title="Home"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
              >
                <Home size={16}/>
                <span>Home</span>
              </Link>
              <div className="min-w-0"><p className="hidden text-[10px] font-semibold uppercase tracking-[0.13em] text-[var(--text-muted)] sm:block">FinPilot</p><h1 className="truncate text-base font-semibold">{pageMeta.label}</h1></div>
            </div>
            <div className="flex items-center gap-2">
              {pageMeta.showMonthSelector && <select aria-label="Choose month" value={activeMonth} onChange={(e) => setActiveMonth(e.target.value)} className="h-9 max-w-[132px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface-soft)] px-2 text-xs font-medium text-[var(--text-primary)] sm:max-w-none sm:px-3">{availableMonths.map((month) => <option key={month} value={month}>{formatMonthLabel(month)}</option>)}</select>}
              <form onSubmit={(e) => {e.preventDefault(); navigate("/app/transactions");}} className="group relative hidden sm:block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"/>
                <input type="search" value={globalSearch} onChange={(e) => setGlobalSearch(e.target.value)} placeholder="Search activity" aria-label="Search your activity" className="h-9 w-10 rounded-xl border border-transparent bg-[var(--surface-soft)] pl-9 pr-3 text-xs text-[var(--text-primary)] outline-none transition-all duration-300 placeholder:text-transparent focus:w-48 focus:border-[var(--border-strong)] focus:placeholder:text-[var(--text-muted)] md:focus:w-60"/>
              </form>
              <button type="button" onClick={toggleTheme} aria-label="Change appearance" className="grid h-9 w-9 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">{preferences.theme === "dark" ? <Sun size={17}/> : <Moon size={17}/>}</button>
              <div className="relative">
                <button type="button" onClick={() => setProfileOpen((v) => !v)} aria-label="Account menu" aria-expanded={profileOpen} className="grid h-9 w-9 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-secondary)]"><UserRound size={17}/></button>
                {profileOpen && <div className="absolute right-0 top-11 z-50 w-56 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-raised)] p-2 shadow-[var(--shadow-lg)]">
                  <p className="truncate px-3 py-2 text-xs text-[var(--text-secondary)]">{user?.email}</p>
                  <Link to="/app/settings" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[var(--surface-hover)]"><Settings size={15}/> Settings</Link>
                  <button type="button" onClick={() => void handleSignOut()} disabled={signingOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:opacity-50"><LogOut size={15}/> {signingOut ? "Signing out…" : "Sign out"}</button>
                </div>}
              </div>
            </div>
          </div>
        </header>

        <main id="app-main-content" className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:pb-10">
          {dataError && <div role="alert" className="mb-4 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">We couldn’t sync your latest changes: {dataError}</div>}
          <div key={location.pathname} className="animate-page-enter">{children}</div>
        </main>
      </div>

      <nav aria-label="Mobile navigation" className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        {mobileMoreOpen && (
          <div id="mobile-more-menu" className="absolute bottom-full right-3 z-50 mb-2 w-60 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-raised)] p-2 shadow-[var(--shadow-lg)]">
            <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">More tools</p>
            {APP_NAV_ITEMS.filter((item) => item.group === "secondary").map((item) => {
              const Icon = item.icon;
              return <NavLink key={item.path} to={item.path} onClick={() => setMobileMoreOpen(false)} className={({isActive}) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${isActive ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"}`}>
                <Icon size={17}/><span>{item.label}</span>
              </NavLink>;
            })}
          </div>
        )}
        <div className="grid grid-cols-6 px-1 py-2">
          {APP_NAV_ITEMS.filter((item) => item.group === "primary").map((item) => {
            const Icon = item.icon;
            return <NavLink key={item.path} to={item.path} className={({isActive}) => `flex flex-col items-center gap-1 rounded-lg py-1 text-[10px] font-semibold ${isActive ? "text-[var(--nav-active-text)]" : "text-[var(--text-muted)]"}`}><Icon size={19}/><span>{item.shortLabel ?? item.label}</span></NavLink>;
          })}
          <button type="button" onClick={() => setMobileMoreOpen((open) => !open)} aria-label="More workspace pages" aria-controls="mobile-more-menu" aria-expanded={mobileMoreOpen} className={`flex flex-col items-center gap-1 rounded-lg py-1 text-[10px] font-semibold ${mobileMoreOpen || moreActive ? "text-[var(--nav-active-text)]" : "text-[var(--text-muted)]"}`}>
            <MoreHorizontal size={19}/><span>More</span>
          </button>
        </div>
      </nav>
      <QuickEntryModal/>
    </div>
  );
}
