import type { AssignmentId, CourseId } from "../data/fixtures.ts";
import type { ModuleId, WidgetId } from "../data/workspaceIds.ts";
import type { ResolvedContext } from "./context.ts";
import type { Preferences } from "./intent.ts";
import {
  explainScore,
  weightedScore,
  weights,
  type RankedWidget,
  type ScoreFactors,
} from "./rank.ts";
import { isWidgetId, registry, widgetOrder } from "./registry.ts";

export type Blueprint = {
  version: 1;
  assignmentId?: AssignmentId;
  courseId?: CourseId;
  preferences: Preferences;
  ranking: RankedWidget[];
  primaryIds: WidgetId[];
  secondaryIds: WidgetId[];
  hiddenIds: WidgetId[];
  navigationIds: ModuleId[];
  allModules: ModuleId[];
  dependencies: { id: WidgetId; requires: readonly WidgetId[] }[];
  steps: { componentId: WidgetId; actionId: string; label: string }[];
  focusAnchor: WidgetId | "workspace-content";
};

export function describeSelection(
  primary: WidgetId[],
  secondary: WidgetId[],
  context: ResolvedContext,
) {
  const selected = [...primary, ...secondary];
  const navigationIds = [
    ...new Set<ModuleId>([
      ...selected.map((id) => registry[id].module),
      "overview",
    ]),
  ];
  const dependencies = selected
    .filter((id) => registry[id].dependencies.length)
    .map((id) => ({ id, requires: registry[id].dependencies }));
  const submitted = !!(
    context.assignmentId &&
    context.workspace?.assignments[context.assignmentId]?.submittedAt
  );
  const now = context.now?.getTime();
  const hasNextDeadline =
    !context.fixture ||
    now === undefined ||
    context.fixture.assignments.some(
      ({ id, dueAt }) =>
        dueAt.getTime() >= now &&
        !context.workspace?.assignments[id]?.submittedAt,
    );
  const steps = selected
    .flatMap((id) =>
      registry[id].actions
        .filter(({ when }) => {
          if (when === "draft") return !submitted;
          if (when === "submitted") return submitted;
          return when !== "next-deadline" || hasNextDeadline;
        })
        .map(({ order, id: actionId, label }) => ({
          order,
          componentId: id,
          actionId,
          label,
        })),
    )
    .sort((left, right) => left.order - right.order)
    .map(({ componentId, actionId, label }) => ({
      componentId,
      actionId,
      label,
    }));
  return {
    navigationIds,
    dependencies,
    steps,
    focusAnchor: primary[0] ?? ("workspace-content" as const),
  };
}

export function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, keys: readonly string[]) {
  return Object.keys(value).every((key) => keys.includes(key));
}

function equalArray<T>(
  value: unknown,
  expected: readonly T[],
  matches: (value: unknown, expected: T) => boolean = (a, b) => a === b,
) {
  return (
    Array.isArray(value) &&
    value.length === expected.length &&
    expected.every((item, index) => matches(value[index], item))
  );
}

function uniqueWidgets(value: unknown): value is WidgetId[] {
  return (
    Array.isArray(value) &&
    value.length <= widgetOrder.length &&
    Array.from(value).every(isWidgetId) &&
    new Set(value).size === value.length
  );
}

function unit(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1
  );
}

function validRank(value: unknown): value is RankedWidget {
  if (
    !record(value) ||
    !hasOnlyKeys(value, ["id", "score", "factors", "explanation"]) ||
    !isWidgetId(value.id) ||
    !unit(value.score) ||
    !record(value.factors)
  )
    return false;
  const factors = value.factors;
  const keys = Object.keys(weights);
  if (!hasOnlyKeys(factors, keys) || !keys.every((key) => unit(factors[key])))
    return false;
  const typed = factors as ScoreFactors;
  return (
    value.score === weightedScore(typed) &&
    value.explanation === explainScore(typed)
  );
}

export function validateBlueprint(
  candidate: unknown,
  context: ResolvedContext,
): candidate is Blueprint {
  if (
    !record(candidate) ||
    !hasOnlyKeys(candidate, [
      "version",
      "courseId",
      "assignmentId",
      "preferences",
      "ranking",
      "primaryIds",
      "secondaryIds",
      "hiddenIds",
      "navigationIds",
      "allModules",
      "dependencies",
      "steps",
      "focusAnchor",
    ]) ||
    candidate.version !== 1 ||
    !record(candidate.preferences) ||
    !uniqueWidgets(candidate.primaryIds) ||
    !uniqueWidgets(candidate.secondaryIds) ||
    !Array.isArray(candidate.ranking) ||
    candidate.ranking.length > widgetOrder.length ||
    !Array.from(candidate.ranking).every(validRank) ||
    candidate.assignmentId !== context.assignmentId ||
    candidate.courseId !== context.courseId
  )
    return false;

  const { primaryIds, secondaryIds, ranking } = candidate;
  const prefs = candidate.preferences;
  const preferenceKeys = Object.keys(
    context.preferences,
  ) as (keyof Preferences)[];
  if (
    !hasOnlyKeys(prefs, preferenceKeys) ||
    !preferenceKeys.every((key) => prefs[key] === context.preferences[key])
  )
    return false;
  const selected = new Set([...primaryIds, ...secondaryIds]);
  const ranked = new Set(ranking.map(({ id }) => id));
  if (
    selected.size !== primaryIds.length + secondaryIds.length ||
    ranked.size !== ranking.length ||
    [...ranked].some((id) => !context.eligible.has(id)) ||
    [...selected].some(
      (id) =>
        !ranked.has(id) ||
        !registry[id].dependencies.every((dependency) =>
          selected.has(dependency),
        ),
    )
  )
    return false;
  const primary = new Set(primaryIds);
  const pinned = new Set(context.pinnedIds);
  if (
    context.pinnedIds.some((id) => !primary.has(id)) ||
    primary.size > Math.max(context.primaryLimit, pinned.size)
  )
    return false;

  const expected = describeSelection(primaryIds, secondaryIds, context);
  return (
    candidate.focusAnchor === expected.focusAnchor &&
    equalArray(
      candidate.hiddenIds,
      ranking.map(({ id }) => id).filter((id) => !selected.has(id)),
    ) &&
    equalArray(candidate.navigationIds, expected.navigationIds) &&
    equalArray(candidate.allModules, context.allModules) &&
    equalArray(
      candidate.dependencies,
      expected.dependencies,
      (value, item) =>
        record(value) &&
        hasOnlyKeys(value, ["id", "requires"]) &&
        value.id === item.id &&
        equalArray(value.requires, item.requires),
    ) &&
    equalArray(
      candidate.steps,
      expected.steps,
      (value, item) =>
        record(value) &&
        hasOnlyKeys(value, ["componentId", "actionId", "label"]) &&
        value.componentId === item.componentId &&
        value.actionId === item.actionId &&
        value.label === item.label,
    )
  );
}
