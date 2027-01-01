import type { MoneyAgentTool } from "../../lib/money-agent";
export type MascotAction = "idle" | "thinking" | "counting" | "coin-toss" | "reviewing" | "celebrating";
export function getMascotActionForTool(tool: MoneyAgentTool): MascotAction {
  if (tool === "savings_planner") return "coin-toss";
  if (tool === "recurring_detector" || tool === "anomaly_monitor") return "reviewing";
  return "counting";
}
export function shouldShowPipCompanion(pathname: string, authenticated: boolean, enabled: boolean): boolean {
  return authenticated && enabled && pathname.startsWith("/app/");
}
