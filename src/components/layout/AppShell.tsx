import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  Bell,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Compass,
  Home,
  Menu,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Sun,
  User,
  X,
} from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { formatMonthLabel } from "../../lib/dates";
import { BrandMark } from "../ui/BrandMark";
import { Button } from "../ui/Button";
import { Drawer } from "../ui/Drawer";
import { StatusBadge } from "../ui/StatusBadge";
import { QuickEntryModal } from "../transactions/QuickEntryModal";
import { OnboardingModal } from "./OnboardingModal";
import { APP_NAV_ITEMS, findNavMeta } from "./nav-config";

export function AppShell({ children }: { children: ReactNode }) {
  const {
    preferences,
    updatePreferences,
    toggleTheme,
    activeMonth,
    setActiveMonth,
    availableMonths,
    globalSearch,
    setGlobalSearch,
    openQuickAdd,
    notifications,
    markAllNotificationsRead,
    setOnboardingOpen,
    resetDemoDataset,
  } = useFinPilot();

  const location = useLocation();
  const navigate = useNavigate();
  const pageMeta = findNavMeta(location.pathname);
  const collapsed = preferences.sidebarCollapsed;

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // Show welcome experience once on first /app entry if not yet completed
  useEffect(() => {
    if (!preferences.onboardingCompleted) {
      setOnboardingOpen(true);
    }
  }, [preferences.onboardingCompleted, setOnboardingOpen]);

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (location.pathname !== "/app/transactions") {
      navigate("/app/transactions");
    }
  };

  const primaryItems = APP_NAV_ITEMS.filter((i) => i.group === "primary");
  const secondaryItems = APP_NAV_ITEMS.filter((i) => i.group === "secondary");

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)] flex">
      <a
        href="#app-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded-lg focus:bg-[var(--primary)] focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--primary-contrast)]"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary sidebar"
        className={`no-print hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen lg:shrink-0 border-r border-[var(--border)] bg-[var(--surface)] transition-[width] duration-200 ease-out ${
          collapsed ? "w-[76px]" : "w-[248px]"
        }`}
      >
        <div className="flex h-16 items-center justify-between gap-2 border-b border-[var(--border)] px-4">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none"
          >
            <BrandMark size={30} />
            {!collapsed && (
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-base font-semibold tracking-tight text-[var(--text-primary)]">
                  FinPilot
                </span>
                <span className="rounded-md border border-[var(--warning)]/30 bg-[var(--warning-soft)] px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[var(--warning)]">
                  DEMO
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() =>
              updatePreferences({ sidebarCollapsed: !collapsed })
            }
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3">
          {primaryItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                title={collapsed ? item.label : undefined}
                aria-label={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                    collapsed ? "justify-center px-2" : ""
                  } ${
                    isActive
                      ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 ${
                        isActive
                          ? "text-[var(--primary)]"
                          : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {collapsed && (
                      <span className="pointer-events-none invisible absolute left-full z-40 ml-2 whitespace-nowrap rounded-lg border border-[var(--border-strong)] bg-[var(--surface-raised)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] opacity-0 shadow-[var(--shadow-md)] transition-opacity group-hover:visible group-hover:opacity-100">
                        {item.label}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}

          <div className="my-3 border-t border-[var(--border)]" />

          {secondaryItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                title={collapsed ? item.label : undefined}
                aria-label={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                    collapsed ? "justify-center px-2" : ""
                  } ${
                    isActive
                      ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 ${
                        isActive
                          ? "text-[var(--primary)]"
                          : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {collapsed && (
                      <span className="pointer-events-none invisible absolute left-full z-40 ml-2 whitespace-nowrap rounded-lg border border-[var(--border-strong)] bg-[var(--surface-raised)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] opacity-0 shadow-[var(--shadow-md)] transition-opacity group-hover:visible group-hover:opacity-100">
                        {item.label}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom User Profile Area */}
        <div className="border-t border-[var(--border)] p-3">
          <Link
            to="/app/settings"
            title={collapsed ? preferences.profileName : undefined}
            className={`flex items-center gap-2.5 rounded-xl p-2 transition-colors hover:bg-[var(--surface-hover)] ${
              collapsed ? "justify-center" : ""
            }`}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-xs font-semibold text-[var(--primary)]">
              A
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {preferences.profileName}
                </p>
                <p className="truncate text-[11px] text-[var(--text-muted)]">
                  Local browser session
                </p>
              </div>
            )}
          </Link>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Persistent Discreet Demo Notice */}
        <div className="no-print border-b border-[var(--border)] bg-[var(--surface-soft)] px-4 py-1.5 text-center text-[11px] text-[var(--text-secondary)]">
          <span className="font-semibold text-[var(--warning)]">DEMO MODE</span>{" "}
          — Sample data only. Changes are not synced to a secure account.
        </div>

        {/* Topbar */}
        <header className="no-print sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
            {/* Left: Mobile logo + Breadcrumb / Page Title */}
            <div className="flex min-w-0 items-center gap-3">
              <Link to="/" className="lg:hidden">
                <BrandMark size={28} />
              </Link>
              <div className="min-w-0">
                <p className="hidden text-[11px] font-medium text-[var(--text-muted)] sm:block">
                  FinPilot / {pageMeta.label}
                </p>
                <h1 className="truncate text-base font-semibold text-[var(--text-primary)] sm:text-lg">
                  {pageMeta.label}
                </h1>
              </div>
            </div>

            {/* Center/Right Controls */}
            <div className="flex items-center gap-2 sm:gap-2.5">
              {/* Quick Search */}
              <form
                onSubmit={handleGlobalSearchSubmit}
                className="relative hidden md:block"
              >
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search spending..."
                  aria-label="Search transactions"
                  className="h-9 w-44 rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface-soft)] pr-3 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:outline-none xl:w-56"
                />
              </form>

              {/* Month Selector */}
              {pageMeta.showMonthSelector && (
                <select
                  aria-label="Select month"
                  value={activeMonth}
                  onChange={(e) => setActiveMonth(e.target.value)}
                  className="h-9 rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface-soft)] px-2.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                >
                  {availableMonths.map((m) => (
                    <option key={m} value={m}>
                      {formatMonthLabel(m)}
                    </option>
                  ))}
                </select>
              )}

              {/* Notifications */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setProfileOpen(false);
                  }}
                  aria-label="Notifications"
                  aria-expanded={notifOpen}
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--warning)]" />
                  )}
                </button>

                {notifOpen && (
                  <div className="animate-modal-enter absolute right-0 mt-2 w-80 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-raised)] p-3 shadow-[var(--shadow-lg)]">
                    <div className="mb-2 flex items-center justify-between px-1">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        Notifications
                      </span>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-medium text-[var(--primary)] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="px-2 py-4 text-center text-xs text-[var(--text-muted)]">
                        No alerts right now.
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {notifications.map((n) => (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                navigate(n.route);
                              }}
                              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-left transition-colors hover:border-[var(--primary)]/50 cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-[var(--text-primary)]">
                                  {n.title}
                                </span>
                                {!n.read && (
                                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--warning)]" />
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                                {n.detail}
                              </p>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={
                  preferences.theme === "dark"
                    ? "Switch to light theme"
                    : "Switch to dark theme"
                }
                title={
                  preferences.theme === "dark"
                    ? "Switch to light theme"
                    : "Switch to dark theme"
                }
                className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {preferences.theme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              {/* Profile Menu */}
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  aria-label="Open profile menu"
                  aria-expanded={profileOpen}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <User className="h-4 w-4" />
                </button>

                {profileOpen && (
                  <div className="animate-modal-enter absolute right-0 mt-2 w-60 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-raised)] p-2 shadow-[var(--shadow-lg)]">
                    <div className="border-b border-[var(--border)] px-3 py-2">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        {preferences.profileName}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Synthetic demo session
                      </p>
                    </div>
                    <div className="mt-1 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          setOnboardingOpen(true);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <Compass className="h-3.5 w-3.5" />
                        Welcome & quick tour
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          resetDemoDataset();
                          setProfileOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset demo data
                      </button>
                      <Link
                        to="/app/settings"
                        onClick={() => setProfileOpen(false)}
                        className="block rounded-lg px-3 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                      >
                        Settings & preferences
                      </Link>
                      <Link
                        to="/login"
                        onClick={() => setProfileOpen(false)}
                        className="block rounded-lg px-3 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                      >
                        Sign in preview
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Primary Add Expense CTA */}
              <Button
                variant="primary"
                size="sm"
                onClick={() => openQuickAdd("expense")}
                className="hidden sm:inline-flex"
              >
                <Plus className="h-4 w-4" />
                Add expense
              </Button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main
          id="app-main-content"
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-5 pb-24 sm:px-6 sm:pt-6 lg:pb-10"
        >
          <div key={location.pathname} className="animate-page-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed right-0 bottom-0 left-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-5 items-center px-1 py-1.5">
          <NavLink
            to="/app/overview"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 rounded-lg py-1 text-[11px] font-medium ${
                isActive
                  ? "text-[var(--primary)]"
                  : "text-[var(--text-secondary)]"
              }`
            }
          >
            <Home className="h-5 w-5" />
            <span>Home</span>
          </NavLink>

          <NavLink
            to="/app/transactions"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 rounded-lg py-1 text-[11px] font-medium ${
                isActive
                  ? "text-[var(--primary)]"
                  : "text-[var(--text-secondary)]"
              }`
            }
          >
            <ArrowLeftRight className="h-5 w-5" />
            <span>Transactions</span>
          </NavLink>

          <button
            type="button"
            onClick={() => openQuickAdd("expense")}
            aria-label="Add expense"
            className="mx-auto flex h-11 w-11 -translate-y-1.5 items-center justify-center rounded-full bg-[var(--primary)] text-[var(--primary-contrast)] shadow-[var(--shadow-md)] transition-transform active:scale-95 cursor-pointer"
          >
            <Plus className="h-5 w-5" />
          </button>

          <NavLink
            to="/app/commitments"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 rounded-lg py-1 text-[11px] font-medium ${
                isActive
                  ? "text-[var(--primary)]"
                  : "text-[var(--text-secondary)]"
              }`
            }
          >
            <CalendarClock className="h-5 w-5" />
            <span>Bills</span>
          </NavLink>

          <button
            type="button"
            onClick={() => setMobileMoreOpen(true)}
            aria-label="More pages"
            className="flex flex-col items-center gap-0.5 rounded-lg py-1 text-[11px] font-medium text-[var(--text-secondary)] cursor-pointer"
          >
            <Menu className="h-5 w-5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Menu Drawer/Sheet */}
      <Drawer
        open={mobileMoreOpen}
        onClose={() => setMobileMoreOpen(false)}
        title="All sections"
        subtitle="Navigate to any part of FinPilot"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3.5 py-2.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Session status
            </span>
            <StatusBadge tone="amber">Demo mode</StatusBadge>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {APP_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMoreOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-xl border px-3 py-3 text-xs font-medium ${
                      isActive
                        ? "border-[var(--primary)]/40 bg-[var(--primary-soft)] text-[var(--primary)]"
                        : "border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-primary)]"
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border)] pt-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setMobileMoreOpen(false);
                setOnboardingOpen(true);
              }}
            >
              <Compass className="h-4 w-4" />
              Quick tour
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMobileMoreOpen(false)}
            >
              <X className="h-4 w-4" />
              Close
            </Button>
          </div>
        </div>
      </Drawer>

      {/* Global Quick Expense / Income Modal & Onboarding */}
      <QuickEntryModal />
      <OnboardingModal />
    </div>
  );
}
