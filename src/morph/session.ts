import type { ModuleId } from "../data/workspaceIds.ts";
import {
  planObjective,
  safeBlueprint,
  type PlanResult,
} from "../engine/compose.ts";
import { resolveContext, type EngineContext } from "../engine/context.ts";
import type { Intent } from "../engine/intent.ts";
import { isWidgetId, registry } from "../engine/registry.ts";
import {
  describeSelection,
  validateBlueprint,
  type Blueprint,
} from "../engine/validate.ts";

const clarifications: Record<NonNullable<Intent["clarification"]>, string> = {
  empty: "Enter a goal to arrange this workspace.",
  "too-long": "Shorten the goal to 500 characters and try again.",
  unsupported:
    "Try a coursework goal, such as studying for a midterm, completing an assignment, or planning your week.",
  "low-confidence":
    "Add an action and a course or task name, such as “Prepare for the Data Structures midterm.”",
  contradictory:
    "The goal includes conflicting directions. Choose one option and try again.",
  "ambiguous-target": "Name the course or assignment you want to work on.",
  "ambiguous-time": "Choose one deadline or time window and try again.",
  partial:
    "Part of this request is outside the workspace. Try the academic task on its own.",
  "unavailable-practice":
    "The available practice quiz covers graph traversal. Try reviewing study resources for your course.",
};

export function requestMorph(
  text: string,
  context: EngineContext,
  previous?: Blueprint,
  planner: typeof planObjective = planObjective,
): PlanResult {
  const result = planner(text, context, previous);
  if (
    result.decision === "apply" &&
    validateBlueprint(result.blueprint, resolveContext(context, result.intent))
  ) {
    return result;
  }
  return {
    intent: result.intent,
    decision: "preserve",
    reason:
      result.reason === "clarification" ? "clarification" : "invalid-blueprint",
    blueprint: safeBlueprint(context, previous),
  };
}

// A submission changes the available hints while the current placement stays stable.
export function refreshBlueprint(result: PlanResult, context: EngineContext) {
  const resolved = resolveContext(context, result.intent);
  const { primaryIds, secondaryIds } = result.blueprint;
  if (
    !Array.isArray(primaryIds) ||
    !Array.isArray(secondaryIds) ||
    ![...primaryIds, ...secondaryIds].every(isWidgetId)
  )
    return undefined;
  const blueprint = {
    ...result.blueprint,
    ...describeSelection(primaryIds, secondaryIds, resolved),
  };
  return validateBlueprint(blueprint, resolved) ? blueprint : undefined;
}

export function sameLayout(left: Blueprint, right: Blueprint) {
  return (
    left.assignmentId === right.assignmentId &&
    left.courseId === right.courseId &&
    left.primaryIds.join() === right.primaryIds.join() &&
    left.secondaryIds.join() === right.secondaryIds.join() &&
    left.navigationIds.join() === right.navigationIds.join() &&
    left.preferences.focusMode === right.preferences.focusMode &&
    left.preferences.reducedMotion === right.preferences.reducedMotion &&
    left.preferences.contrast === right.preferences.contrast &&
    left.preferences.textScale === right.preferences.textScale
  );
}

export function requestMessage(result: PlanResult, same: boolean) {
  if (result.decision === "apply") {
    if (same) return "This layout already fits your goal.";
    const lead = result.blueprint.primaryIds[0];
    return lead
      ? `Workspace arranged for your goal. ${registry[lead].title} is first.`
      : "Workspace arranged for your goal.";
  }
  const explanation =
    result.intent.clarification && clarifications[result.intent.clarification];
  return `${explanation || "The proposed layout did not pass validation."} Your current workspace is unchanged.`;
}

export type WorkspaceSelection = Pick<
  EngineContext,
  "courseId" | "assignmentId"
>;

export function selectionFor(
  intent: Intent,
  current?: WorkspaceSelection,
): WorkspaceSelection {
  if (!current || intent.needsClarification) return {};
  const assignments = intent.goals.filter(({ type }) => type === "assignment");
  const courses = intent.goals.filter(
    ({ type }) => type === "course" || type === "exam" || type === "notes",
  );
  return {
    assignmentId:
      assignments.length &&
      assignments.every(
        ({ assignmentId, courseId }) => !assignmentId && !courseId,
      )
        ? current.assignmentId
        : undefined,
    courseId:
      courses.length && intent.goals.every(({ courseId }) => !courseId)
        ? current.courseId
        : undefined,
  };
}

export function studyCourse(intent: Intent, fallback?: Blueprint["courseId"]) {
  const courses = new Set(
    intent.goals
      .filter(({ type }) => type === "exam" || type === "practice")
      .flatMap(({ courseId }) => (courseId ? [courseId] : [])),
  );
  return courses.size > 0
    ? courses.size === 1
      ? [...courses][0]
      : undefined
    : fallback;
}

export function priorityTarget(module: ModuleId, blueprint: Blueprint) {
  if (module === "assignments") return blueprint.assignmentId;
  if (module === "courses") return blueprint.courseId;
}
