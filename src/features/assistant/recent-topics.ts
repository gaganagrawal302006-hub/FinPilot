import type { MoneyAgentTool } from "../../lib/money-agent";

const TOOL_KEYS: MoneyAgentTool[] = [
  "recurring_detector",
  "anomaly_monitor",
  "category_comparison",
  "bill_tracker",
  "budget_monitor",
  "savings_planner",
  "spending_forecast",
  "monthly_overview",
];

export function parseRecentPipTopics(raw: string | null): MoneyAgentTool[] {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((value): value is MoneyAgentTool => TOOL_KEYS.includes(value as MoneyAgentTool))
      .slice(0, 5);
  } catch {
    return [];
  }
}
