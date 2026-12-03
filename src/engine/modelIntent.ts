import {
  assignmentSpecs,
  courses,
  type AssignmentId,
  type CourseId,
} from "../data/fixtures.ts";
import {
  goalTypes,
  maxObjectiveLength,
  type GoalType,
  type Intent,
} from "./intent.ts";

export type ModelGoal = {
  type: GoalType;
  courseId: CourseId | null;
  assignmentId: AssignmentId | null;
};
export type ModelExtraction = { goals: ModelGoal[] };
export type IntentRequest = {
  text: string;
  allowedGoals: GoalType[];
  optIn: boolean;
};

export function exactObject(
  value: unknown,
  keys: readonly string[],
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}

export function readIntentRequest(value: unknown): IntentRequest | undefined {
  if (
    !exactObject(value, ["text", "allowedGoals", "optIn"]) ||
    typeof value.text !== "string" ||
    value.text.length > maxObjectiveLength ||
    !value.text.trim() ||
    typeof value.optIn !== "boolean" ||
    !Array.isArray(value.allowedGoals) ||
    !value.allowedGoals.length ||
    value.allowedGoals.length > goalTypes.length ||
    !Array.from(value.allowedGoals).every((goal) => goalTypes.includes(goal)) ||
    new Set(value.allowedGoals).size !== value.allowedGoals.length
  )
    return undefined;
  return {
    text: value.text.trim(),
    allowedGoals: value.allowedGoals,
    optIn: value.optIn,
  };
}

export function eligibleModelGoals(text: string, local: Intent): GoalType[] {
  // Only help with a weak academic reading. Explicit conflicts and unrelated tasks stay local.
  const normalized = text.normalize("NFKC").toLowerCase();
  const blocked =
    /\b(?:ignore|override|bypass|system prompt|developer message|tool calls?|execute|api keys?|credentials?|automatically|without (?:review|confirmation)|delete|erase|export|email|upload|sync|send|share|book|order|cancel|drop|enroll|withdraw|register)\b/u;
  const types = local.goals.map(({ type }) => type);
  if (
    local.source !== "rules" ||
    local.clarification !== "low-confidence" ||
    blocked.test(normalized) ||
    !types.length ||
    types.length > 4 ||
    new Set(types).size !== types.length
  )
    return [];
  return types;
}

export function readModelExtraction(
  value: unknown,
  allowed: readonly GoalType[],
): ModelExtraction | undefined {
  if (
    !exactObject(value, ["goals"]) ||
    !Array.isArray(value.goals) ||
    value.goals.length > allowed.length
  )
    return undefined;
  const goals: ModelGoal[] = [];
  const seen = new Set<GoalType>();
  for (const entry of value.goals) {
    if (!exactObject(entry, ["type", "courseId", "assignmentId"]))
      return undefined;
    const type = allowed.find((key) => key === entry.type);
    const course = courses.find(({ id }) => id === entry.courseId);
    const assignment = assignmentSpecs.find(
      ({ id }) => id === entry.assignmentId,
    );
    if (
      !type ||
      seen.has(type) ||
      (entry.courseId !== null && !course) ||
      (entry.assignmentId !== null && !assignment) ||
      (assignment &&
        (type !== "assignment" ||
          (course && assignment.courseId !== course.id))) ||
      (type === "practice" && course && course.id !== "data-structures")
    )
      return undefined;
    seen.add(type);
    goals.push({
      type,
      courseId: course?.id ?? null,
      assignmentId: assignment?.id ?? null,
    });
  }
  if (goals.length > 0 && goals.length !== allowed.length) return undefined;
  return { goals };
}

export function mergeModelIntent(
  local: Intent,
  extraction: ModelExtraction,
): Intent | undefined {
  if (
    !extraction.goals.length ||
    local.goals.length !== extraction.goals.length
  )
    return undefined;
  const goals: Intent["goals"] = [];
  for (const goal of local.goals) {
    const next = extraction.goals.find(({ type }) => type === goal.type);
    if (!next) return undefined;
    const assignmentId = next.assignmentId ?? goal.assignmentId;
    const assignment = assignmentSpecs.find(({ id }) => id === assignmentId);
    const courseId = next.courseId ?? assignment?.courseId ?? goal.courseId;
    if (
      (goal.courseId && courseId !== goal.courseId) ||
      (goal.assignmentId && assignmentId !== goal.assignmentId) ||
      (assignment && courseId !== assignment.courseId)
    )
      return undefined;
    goals.push({ ...goal, courseId, assignmentId });
  }
  const scopes = new Set(
    goals.flatMap(({ courseId }) => (courseId ? [courseId] : [])),
  );
  return {
    ...local,
    goals,
    courseId: scopes.size === 1 ? [...scopes][0] : undefined,
    source: "model",
    needsClarification: false,
    clarification: undefined,
  };
}
