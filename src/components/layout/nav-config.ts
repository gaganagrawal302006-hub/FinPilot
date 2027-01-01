import { ArrowLeftRight, CalendarClock, Home, PiggyBank, Settings, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItemConfig {
  path: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  group: "primary" | "secondary";
  showMonthSelector?: boolean;
}

export const APP_NAV_ITEMS: readonly NavItemConfig[] = [
  { path: "/app/overview", label: "Home", shortLabel: "Home", icon: Home, group: "primary", showMonthSelector: true },
  { path: "/app/transactions", label: "Activity", shortLabel: "Activity", icon: ArrowLeftRight, group: "primary", showMonthSelector: true },
  { path: "/app/commitments", label: "Bills", shortLabel: "Bills", icon: CalendarClock, group: "primary" },
  { path: "/app/goals", label: "Savings", shortLabel: "Savings", icon: PiggyBank, group: "primary" },
  { path: "/app/insights", label: "AI money guide", shortLabel: "AI guide", icon: Sparkles, group: "primary", showMonthSelector: true },
  { path: "/app/settings", label: "Settings", icon: Settings, group: "secondary" },
];

export function findNavMeta(pathname: string): NavItemConfig {
  if (pathname.startsWith("/app/transactions/")) return APP_NAV_ITEMS[1]!;
  return APP_NAV_ITEMS.find((item) => item.path === pathname) ?? {
    path: "/app/overview", label: "Home", shortLabel: "Home", icon: Home,
    group: "primary", showMonthSelector: true,
  };
}
