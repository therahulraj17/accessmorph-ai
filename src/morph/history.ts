import { planIntent, type PlanResult } from "../engine/compose.ts";
import type { EngineContext } from "../engine/context.ts";
import {
  refreshBlueprint,
  requestMorph,
  type WorkspaceSelection,
} from "./session.ts";

export const layoutHistoryLimit = 10;
export type LayoutEntry = {
  text: string;
  selection: WorkspaceSelection;
  result: PlanResult;
};
export type LayoutHistory = readonly (LayoutEntry | null)[];

export function rememberLayout(
  history: LayoutHistory,
  current: LayoutEntry | null,
): LayoutHistory {
  if (current && current.result.decision !== "apply") return history;
  return [...history, current].slice(-layoutHistoryLimit);
}

export function restoreLayout(history: LayoutHistory, context: EngineContext) {
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const entry = history[index];
    const remaining = history.slice(0, index);
    if (!entry)
      return {
        entry: null,
        remaining,
        recovered: index !== history.length - 1,
      };
    const scoped = { ...context, ...entry.selection };
    const blueprint =
      entry.result.decision === "apply" &&
      refreshBlueprint(entry.result, scoped);
    if (blueprint)
      return {
        entry: { ...entry, result: { ...entry.result, blueprint } },
        remaining,
        recovered: false,
      };
    const result =
      entry.result.intent.source === "model"
        ? planIntent(entry.result.intent, scoped)
        : requestMorph(entry.text, scoped);
    if (result.decision === "apply")
      return { entry: { ...entry, result }, remaining, recovered: true };
  }
  return { entry: null, remaining: [], recovered: true };
}
