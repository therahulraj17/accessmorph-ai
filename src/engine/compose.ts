import { assignmentIds, courses } from "../data/fixtures.ts";
import type { WidgetId } from "../data/workspaceIds.ts";
import {
  resolveContext,
  type EngineContext,
  type ResolvedContext,
} from "./context.ts";
import { interpretIntent, type Intent, type Preferences } from "./intent.ts";
import { rankWidgets, weightedScore } from "./rank.ts";
import { baselineIds, registry } from "./registry.ts";
import {
  describeSelection,
  record,
  validateBlueprint,
  type Blueprint,
} from "./validate.ts";

const overview: Intent = {
  source: "rules",
  goals: [{ type: "overview", weight: 1, urgency: 0, times: [] }],
  confidence: 1,
  urgency: 0,
  preferences: {},
  needsClarification: false,
};

function assemble(
  intent: Intent,
  context: ResolvedContext,
  baseline = false,
): Blueprint {
  const ranking = rankWidgets(intent, context);
  const candidates = baseline
    ? baselineIds.filter((id) => context.eligible.has(id))
    : ranking
        .filter(({ factors }) => factors.relevance >= 0.12)
        .map(({ id }) => id);
  const primary = new Set(context.pinnedIds);
  for (const id of candidates) {
    if (primary.size >= context.primaryLimit) break;
    primary.add(id);
  }
  const secondary = new Set<WidgetId>();
  if (!baseline) {
    for (const { type } of intent.goals) {
      let representative: WidgetId | undefined;
      let best = 0;
      let bestRelevance = 0;
      for (const { id, factors } of ranking) {
        const relevance = registry[id].relevance[type] ?? 0;
        const score = weightedScore({ ...factors, relevance });
        if (
          relevance >= 0.12 &&
          (relevance > bestRelevance ||
            (relevance === bestRelevance && score > best))
        ) {
          best = score;
          bestRelevance = relevance;
          representative = id;
        }
      }
      if (representative && !primary.has(representative))
        secondary.add(representative);
    }
  }
  const secondaryLimit = context.preferences.focusMode ? 2 : 4;
  for (const id of candidates) {
    if (!baseline && secondary.size >= secondaryLimit) break;
    if (!primary.has(id)) secondary.add(id);
  }
  function includeDependencies(id: WidgetId) {
    for (const dependency of registry[id].dependencies) {
      if (primary.has(dependency) || secondary.has(dependency)) continue;
      secondary.add(dependency);
      includeDependencies(dependency);
    }
  }
  for (const id of [...primary, ...secondary]) includeDependencies(id);
  const primaryIds = [...primary];
  const secondaryIds = baseline
    ? [...secondary]
    : ranking.map(({ id }) => id).filter((id) => secondary.has(id));
  return {
    version: 1,
    ...(context.assignmentId ? { assignmentId: context.assignmentId } : {}),
    ...(context.courseId ? { courseId: context.courseId } : {}),
    preferences: context.preferences,
    ranking,
    primaryIds,
    secondaryIds,
    hiddenIds: ranking
      .map(({ id }) => id)
      .filter((id) => !primary.has(id) && !secondary.has(id)),
    allModules: context.allModules,
    ...describeSelection(primaryIds, secondaryIds, context),
  };
}

export type PlanResult = {
  decision: "apply" | "preserve";
  reason: "ranked" | "clarification" | "invalid-blueprint";
  intent: Intent;
  blueprint: Blueprint;
};

function validPrevious(context: EngineContext, previous: unknown) {
  if (record(previous)) {
    const priorAssignment = assignmentIds.find(
      (id) => id === previous.assignmentId,
    );
    const priorCourse = courses.find(({ id }) => id === previous.courseId)?.id;
    const preferences = record(previous.preferences)
      ? (previous.preferences as Partial<Preferences>)
      : {};
    const priorContext = resolveContext({
      ...context,
      assignmentId: context.assignmentId ?? priorAssignment,
      courseId: context.courseId ?? priorCourse,
      preferences: { ...preferences, ...context.preferences },
    });
    if (validateBlueprint(previous, priorContext)) return previous;
  }
  return undefined;
}

export function safeBlueprint(
  context: EngineContext,
  previous?: unknown,
): Blueprint {
  const previousSafe = validPrevious(context, previous);
  if (previousSafe) return previousSafe;
  const resolved = resolveContext(context);
  const baseline = assemble(overview, resolved, true);
  if (validateBlueprint(baseline, resolved)) return baseline;
  // Keep the workspace directory available even if an internal invariant fails.
  return assemble(overview, resolveContext({ permissions: [] }), true);
}

export function chooseBlueprint(
  candidate: unknown,
  intent: Intent,
  context: EngineContext,
  previous?: unknown,
): PlanResult {
  if (
    !intent.needsClarification &&
    validateBlueprint(candidate, resolveContext(context, intent))
  ) {
    return {
      decision: "apply",
      reason: "ranked",
      intent,
      blueprint: candidate,
    };
  }
  return {
    decision: "preserve",
    reason: intent.needsClarification ? "clarification" : "invalid-blueprint",
    intent,
    blueprint: safeBlueprint(context, previous),
  };
}

export function planObjective(
  input: string,
  context: EngineContext = {},
  previous?: unknown,
): PlanResult {
  return planIntent(interpretIntent(input, context.now), context, previous);
}

export function planIntent(
  intent: Intent,
  context: EngineContext,
  previous?: unknown,
): PlanResult {
  if (intent.needsClarification)
    return chooseBlueprint(null, intent, context, previous);
  const prior = context.previousOrder
    ? undefined
    : validPrevious(context, previous);
  const previousOrder = prior
    ? [
        ...new Set([
          ...prior.primaryIds,
          ...prior.secondaryIds,
          ...prior.ranking.map(({ id }) => id),
        ]),
      ]
    : context.previousOrder;
  const resolved = resolveContext({ ...context, previousOrder }, intent);
  const candidate = assemble(intent, resolved);
  return chooseBlueprint(candidate, intent, context, previous);
}
