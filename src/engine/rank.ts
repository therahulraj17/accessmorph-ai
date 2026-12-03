import type { WidgetId } from "../data/workspaceIds.ts";
import {
  bounded,
  deadlineFactors,
  neutral,
  type ResolvedContext,
} from "./context.ts";
import type { Intent } from "./intent.ts";
import { registry, widgetOrder } from "./registry.ts";

export const weights = {
  relevance: 0.4,
  urgency: 0.2,
  preferences: 0.2,
  history: 0.1,
  device: 0.1,
} as const;
type Factor = keyof typeof weights;
const factorsList = Object.keys(weights) as Factor[];
export type ScoreFactors = Record<Factor, number>;
export type RankedWidget = {
  id: WidgetId;
  factors: ScoreFactors;
  score: number;
  explanation: string;
};
const scoreBandWidth = 0.025;
const priority = new Map(widgetOrder.map((id, index) => [id, index]));

export function weightedScore(factors: ScoreFactors) {
  return Number(
    factorsList
      .reduce((score, factor) => score + weights[factor] * factors[factor], 0)
      .toFixed(6),
  );
}

const descriptions: Record<Factor, string> = {
  relevance: "task relevance",
  urgency: "deadline or request urgency",
  preferences: "fit for accessibility preferences",
  history: "interaction-history factor",
  device: "fit for the viewport",
};

export function explainScore(factors: ScoreFactors) {
  const strongest = [...factorsList]
    .sort((a, b) => weights[b] * factors[b] - weights[a] * factors[a])
    .slice(0, 2);
  const lines = strongest.map((factor) => {
    const points = (weights[factor] * factors[factor] * 100).toFixed(1);
    return `${descriptions[factor]} added ${points} of 100 possible score points`;
  });
  return `${lines.join(". ")}.`;
}

export function rankWidgets(
  intent: Intent,
  context: ResolvedContext,
): RankedWidget[] {
  const activeGoals = intent.goals;
  const deadlines = deadlineFactors(context, intent);
  const previous = new Map(
    context.previousOrder?.map((id, index) => [id, index]),
  );
  const preference = context.preferences;
  const ranked: RankedWidget[] = [];
  for (const id of context.eligible) {
    const meta = registry[id];
    const relevance = bounded(
      activeGoals.reduce(
        (sum, { type, weight }) => sum + (meta.relevance[type] ?? 0) * weight,
        0,
      ),
    );
    const deadline = bounded(
      context.deadlineUrgencyById?.[id],
      meta.deadlineKind ? deadlines[meta.deadlineKind] : neutral,
    );
    const requestUrgency = activeGoals.reduce(
      (sum, { type, weight, urgency }) =>
        sum + bounded(urgency, 0) * (meta.relevance[type] ?? 0) * weight,
      0,
    );
    const urgency = Math.max(deadline, bounded(requestUrgency, 0));
    const readability = { low: 1, balanced: 0.72, dense: 0.32 }[
      meta.accessibility.density
    ];
    const preferenceFits = [
      ...(preference.focusMode ? [readability] : []),
      ...(preference.textScale > 1 ? [readability] : []),
      ...(preference.contrast === "high"
        ? [Number(meta.accessibility.contrastTokens)]
        : []),
      ...(preference.reducedMotion
        ? [Number(meta.accessibility.motionFree)]
        : []),
    ];
    const suitability = preferenceFits.length
      ? preferenceFits.reduce((sum, value) => sum + value, 0) /
        preferenceFits.length
      : neutral;
    const history = activeGoals.length
      ? activeGoals.reduce((sum, { type, weight }) => {
          const feedback = context.feedbackByIntent?.[type]?.[id];
          const normalized =
            typeof feedback === "number" && Number.isFinite(feedback)
              ? bounded((feedback + 1) / 2)
              : neutral;
          return sum + normalized * weight;
        }, 0)
      : neutral;
    const device = context.viewportKnown
      ? bounded(meta.viewport[context.viewport])
      : neutral;
    const factors = {
      relevance,
      urgency,
      preferences: bounded(suitability),
      history: bounded(history),
      device,
    };
    ranked.push({
      id,
      factors,
      score: weightedScore(factors),
      explanation: explainScore(factors),
    });
  }
  return ranked.sort((a, b) => {
    const band =
      Math.floor(b.score / scoreBandWidth) -
      Math.floor(a.score / scoreBandWidth);
    if (band) return band;
    const previousA = previous.get(a.id);
    const previousB = previous.get(b.id);
    if (previousA !== undefined && previousB === undefined) return -1;
    if (previousB !== undefined && previousA === undefined) return 1;
    return (
      (previousA ?? 0) - (previousB ?? 0) ||
      b.score - a.score ||
      (priority.get(a.id) ?? 0) - (priority.get(b.id) ?? 0)
    );
  });
}
