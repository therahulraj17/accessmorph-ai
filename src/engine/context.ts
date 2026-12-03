import {
  assignmentIds,
  courses,
  type AssignmentId,
  type CourseId,
  type Fixture,
} from "../data/fixtures.ts";
import { modules, type WidgetId } from "../data/workspaceIds.ts";
import type { Workspace } from "../store/domain.ts";
import {
  intentAssignment,
  type GoalType,
  type Intent,
  type Preferences,
} from "./intent.ts";
import {
  demoPermissions,
  isWidgetId,
  registry,
  registryGraphValid,
  widgetOrder,
  type Density,
  type Permission,
  type Viewport,
} from "./registry.ts";

export const defaultPreferences: Preferences = {
  contrast: "standard",
  textScale: 1,
  reducedMotion: false,
  focusMode: false,
};
export const neutral = 0.5;
export const densityOrder: readonly Density[] = ["low", "balanced", "dense"];

export type EngineContext = {
  now?: Date;
  viewport?: Viewport;
  preferences?: Partial<Preferences>;
  requirements?: {
    keyboard?: boolean;
    noMotion?: boolean;
    maxDensity?: Density;
  };
  permissions?: readonly Permission[];
  pinnedIds?: readonly WidgetId[];
  deadlineUrgencyById?: Readonly<Partial<Record<WidgetId, number>>>;
  feedbackByIntent?: Readonly<
    Partial<Record<GoalType, Readonly<Partial<Record<WidgetId, number>>>>>
  >;
  previousOrder?: readonly WidgetId[];
  assignmentId?: AssignmentId;
  courseId?: CourseId;
  fixture?: Fixture;
  workspace?: Pick<Workspace, "assignments">;
};

export function bounded(value: number | undefined, fallback = neutral) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : fallback;
}

export function resolveContext(context: EngineContext, intent?: Intent) {
  const preferences = { ...defaultPreferences, ...intent?.preferences };
  const requested = context.preferences;
  if (requested?.contrast === "high" || requested?.contrast === "standard")
    preferences.contrast = requested.contrast;
  if (
    requested?.textScale === 1 ||
    requested?.textScale === 1.25 ||
    requested?.textScale === 1.5
  )
    preferences.textScale = requested.textScale;
  if (typeof requested?.focusMode === "boolean")
    preferences.focusMode = requested.focusMode;
  if (typeof requested?.reducedMotion === "boolean")
    preferences.reducedMotion = requested.reducedMotion;
  if (context.requirements?.noMotion) preferences.reducedMotion = true;
  const viewportKnown =
    context.viewport === "compact" || context.viewport === "wide";
  const viewport: Viewport =
    context.viewport === "compact" ? "compact" : "wide";
  const assignmentId =
    context.assignmentId && assignmentIds.includes(context.assignmentId)
      ? context.assignmentId
      : intent && intentAssignment(intent);
  const courseId =
    courses.find(({ id }) => id === context.courseId)?.id ?? intent?.courseId;
  const permissions = new Set(context.permissions ?? demoPermissions);
  const hasPermissions = (id: WidgetId) =>
    registry[id].permissions.every((permission) => permissions.has(permission));
  const courseGoals =
    intent?.goals.filter(
      ({ type }) => type === "exam" || type === "practice",
    ) ?? [];
  const primaryLimit = preferences.focusMode
    ? viewport === "compact"
      ? 2
      : 3
    : viewport === "compact"
      ? 3
      : 5;
  const maxDensity = context.requirements?.maxDensity;
  const densityLimit = maxDensity ? densityOrder.indexOf(maxDensity) : -1;

  const excluded = new Map<WidgetId, string>();
  const eligible = new Set<WidgetId>();
  for (const id of widgetOrder) {
    const meta = registry[id];
    let reason: string | undefined;
    if (!registryGraphValid)
      reason = "The component registry did not pass validation.";
    else if (!hasPermissions(id))
      reason = "Required workspace access is unavailable.";
    else if (meta.viewport[viewport] === undefined)
      reason = "This tool is unavailable at the current screen size.";
    else if (meta.assignmentSelection && !assignmentId)
      reason = "Choose an assignment before showing this tool.";
    else if (context.requirements?.keyboard && !meta.accessibility.keyboard)
      reason = "This tool does not meet the keyboard requirement.";
    else if (preferences.reducedMotion && !meta.accessibility.motionFree)
      reason = "This tool does not meet the reduced-motion requirement.";
    else if (
      preferences.contrast === "high" &&
      !meta.accessibility.contrastTokens
    )
      reason = "This tool does not support the required contrast.";
    else if (
      densityLimit >= 0 &&
      densityOrder.indexOf(meta.accessibility.density) > densityLimit
    )
      reason = "This tool exceeds the required density limit.";
    else if (
      meta.courseScope &&
      courseGoals.length &&
      !courseGoals.some(
        ({ courseId }) => !courseId || courseId === meta.courseScope,
      )
    )
      reason = "This quiz is only available for Data Structures.";
    if (reason) excluded.set(id, reason);
    else eligible.add(id);
  }
  const checked = new Set<WidgetId>();
  function checkDependencies(id: WidgetId): boolean {
    if (!eligible.has(id)) return false;
    if (checked.has(id)) return true;
    checked.add(id);
    if (registry[id].dependencies.every(checkDependencies)) return true;
    eligible.delete(id);
    excluded.set(id, "A required component is unavailable.");
    return false;
  }
  for (const id of eligible) checkDependencies(id);

  const pinnedIds = [
    ...new Set((context.pinnedIds ?? []).filter(isWidgetId)),
  ].filter((id) => eligible.has(id));
  // The directory only exposes modules with trusted permission. Unlike ranking, it stays available
  // when a requested course, density, or lack of selection makes a widget ineligible for promotion.
  const permittedModules = new Set(
    widgetOrder.filter(hasPermissions).map((id) => registry[id].module),
  );
  permittedModules.add("overview");
  const allModules = modules
    .map(({ id }) => id)
    .filter((id) => permittedModules.has(id));
  return {
    ...context,
    viewport,
    viewportKnown,
    preferences,
    assignmentId,
    courseId,
    primaryLimit,
    eligible,
    excluded,
    pinnedIds,
    allModules,
  };
}

export type ResolvedContext = ReturnType<typeof resolveContext>;

function proximity(date: Date, now: Date, allowOverdue = false) {
  const hours = (date.getTime() - now.getTime()) / 3_600_000;
  if (!Number.isFinite(hours)) return 0;
  if (hours < 0) return allowOverdue ? 1 : 0;
  if (hours <= 24) return 0.9;
  if (hours <= 48) return 0.72;
  if (hours <= 24 * 7) return 0.48;
  return 0.18;
}

export function deadlineFactors(context: ResolvedContext, intent: Intent) {
  const { fixture, now, workspace, assignmentId } = context;
  const values: Record<"assignment" | "exam" | "calendar", number> = {
    assignment: neutral,
    exam: neutral,
    calendar: neutral,
  };
  if (!fixture || !now || !Number.isFinite(now.getTime())) return values;
  const assignmentCourses = new Set(
    intent.goals
      .filter(({ type }) => type === "assignment" || type === "deadlines")
      .flatMap(({ courseId }) => (courseId ? [courseId] : [])),
  );
  const examCourses = new Set(
    intent.goals
      .filter(({ type }) => type === "exam" || type === "practice")
      .flatMap(({ courseId }) => (courseId ? [courseId] : [])),
  );
  const open = fixture.assignments.filter(
    ({ id }) => !workspace?.assignments[id]?.submittedAt,
  );
  const scoped = open.filter(({ id, courseId }) =>
    assignmentId
      ? id === assignmentId
      : !assignmentCourses.size || assignmentCourses.has(courseId),
  );
  values.assignment = scoped.reduce(
    (max, { dueAt }) => Math.max(max, proximity(dueAt, now, true)),
    0,
  );
  values.exam = fixture.events
    .filter(
      ({ kind, courseId }) =>
        kind === "Exam" && (!examCourses.size || examCourses.has(courseId)),
    )
    .reduce((max, { date }) => Math.max(max, proximity(date, now)), 0);
  values.calendar = [
    ...fixture.events.map(({ date }) => date),
    ...open.map(({ dueAt }) => dueAt),
  ].reduce((max, date) => Math.max(max, proximity(date, now)), 0);
  return values;
}
