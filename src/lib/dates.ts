import type { DateFormatPreference } from "../types/finance";

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function getCurrentMonthKey(): string {
  return getMonthKey(getTodayIsoDate());
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number.parseInt(yStr ?? "2027", 10);
  const m = Number.parseInt(mStr ?? "1", 10) - 1;
  const dt = new Date(y, m + deltaMonths, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

export function clampDayToMonth(monthKey: string, day: number): string {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number.parseInt(yStr ?? "2027", 10);
  const m = Number.parseInt(mStr ?? "1", 10);
  const lastDay = new Date(y, m, 0).getDate();
  const safeDay = Math.min(Math.max(1, day), lastDay);
  return `${monthKey}-${String(safeDay).padStart(2, "0")}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number.parseInt(yStr ?? "2027", 10);
  const m = Number.parseInt(mStr ?? "1", 10) - 1;
  const dt = new Date(y, m, 1);
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
  }).format(dt);
}

export function formatShortMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number.parseInt(yStr ?? "2027", 10);
  const m = Number.parseInt(mStr ?? "1", 10) - 1;
  const dt = new Date(y, m, 1);
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "2-digit",
  }).format(dt);
}

export function formatDisplayDate(
  isoDate: string,
  preference: DateFormatPreference = "dd_mmm_yyyy"
): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return isoDate;
  }
  const today = getTodayIsoDate();
  if (isoDate === today) {
    return "Today";
  }

  const [yStr, mStr, dStr] = isoDate.split("-");
  const y = Number.parseInt(yStr ?? "2027", 10);
  const m = Number.parseInt(mStr ?? "1", 10) - 1;
  const d = Number.parseInt(dStr ?? "1", 10);
  const dt = new Date(y, m, d);

  if (preference === "yyyy_mm_dd") {
    return isoDate;
  }
  if (preference === "dd_mm_yyyy") {
    return `${String(d).padStart(2, "0")}/${String(m + 1).padStart(2, "0")}/${y}`;
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(dt);
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
