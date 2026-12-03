import type { CourseId } from "../data/fixtures.ts";
import {
  widgetIds as id,
  type ModuleId,
  type WidgetId,
} from "../data/workspaceIds.ts";
import type { GoalType } from "./intent.ts";

export type Permission =
  | "coursework.read"
  | "drafts.edit"
  | "notes.edit"
  | "practice.use";
export type Viewport = "compact" | "wide";
export type Density = "low" | "balanced" | "dense";
export type ActionHint = {
  id: string;
  label: string;
  order: number;
  when?: "draft" | "submitted" | "next-deadline";
};
export type WidgetMeta = {
  title: string;
  module: ModuleId;
  relevance: Readonly<Partial<Record<GoalType, number>>>;
  dependencies: readonly WidgetId[];
  permissions: readonly Permission[];
  accessibility: {
    keyboard: boolean;
    contrastTokens: boolean;
    motionFree: boolean;
    density: Density;
  };
  viewport: Readonly<Partial<Record<Viewport, number>>>;
  actions: readonly ActionHint[];
  deadlineKind?: "assignment" | "exam" | "calendar";
  assignmentSelection?: boolean;
  courseScope?: CourseId;
};

export const demoPermissions: readonly Permission[] = [
  "coursework.read",
  "drafts.edit",
  "notes.edit",
  "practice.use",
];

// Ratings describe the implemented baseline widget. A contrast token flag describes
// the CSS contract, not a high-contrast mode or an accessibility certification.
function widget(
  description: Omit<
    WidgetMeta,
    "accessibility" | "dependencies" | "permissions" | "viewport"
  > & {
    density: Density;
    compact: number;
    dependencies?: readonly WidgetId[];
    permissions?: readonly Permission[];
  },
): WidgetMeta {
  const {
    density,
    compact,
    dependencies = [],
    permissions = ["coursework.read"],
    ...metadata
  } = description;
  return {
    ...metadata,
    dependencies,
    permissions,
    viewport: { compact, wide: 1 },
    accessibility: {
      keyboard: true,
      contrastTokens: true,
      motionFree: true,
      density,
    },
  };
}

export const registry = {
  [id.agenda]: widget({
    title: "Agenda",
    module: "overview",
    relevance: {
      overview: 1,
      planning: 0.93,
      deadlines: 0.8,
      exam: 0.45,
      assignment: 0.35,
    },
    density: "balanced",
    compact: 0.9,
    deadlineKind: "calendar",
    actions: [
      {
        id: "inspect-agenda",
        label: "Review upcoming events and deadlines",
        order: 20,
      },
    ],
  }),
  [id.deadline]: widget({
    title: "Next deadline",
    module: "assignments",
    relevance: {
      overview: 0.8,
      assignment: 0.88,
      deadlines: 1,
      planning: 0.65,
    },
    density: "low",
    compact: 1,
    deadlineKind: "assignment",
    actions: [
      {
        id: "open-next-deadline",
        label: "Open the next upcoming assignment",
        order: 20,
        when: "next-deadline",
      },
    ],
  }),
  [id.assignments]: widget({
    title: "Assignment list",
    module: "assignments",
    relevance: {
      overview: 0.85,
      assignment: 0.98,
      deadlines: 0.96,
      planning: 0.5,
      course: 0.45,
    },
    density: "balanced",
    compact: 0.95,
    deadlineKind: "assignment",
    actions: [
      { id: "select-assignment", label: "Select an assignment", order: 10 },
    ],
  }),
  [id.courses]: widget({
    title: "Course list",
    module: "courses",
    relevance: {
      overview: 0.8,
      course: 1,
      exam: 0.79,
      notes: 0.28,
      assignment: 0.28,
    },
    density: "low",
    compact: 1,
    actions: [{ id: "select-course", label: "Open a course", order: 10 }],
  }),
  [id.resources]: widget({
    title: "Study resources",
    module: "courses",
    relevance: {
      overview: 0.6,
      exam: 1,
      course: 0.93,
      practice: 0.73,
      notes: 0.65,
    },
    density: "low",
    compact: 1,
    deadlineKind: "exam",
    actions: [
      { id: "open-resources", label: "Open the study resources", order: 30 },
    ],
  }),
  [id.brief]: widget({
    title: "Assignment brief",
    module: "assignments",
    relevance: { assignment: 0.98, deadlines: 0.46 },
    density: "balanced",
    compact: 0.92,
    deadlineKind: "assignment",
    assignmentSelection: true,
    actions: [
      { id: "read-brief", label: "Read the brief and requirements", order: 30 },
    ],
  }),
  [id.editor]: widget({
    title: "Assignment editor",
    module: "assignments",
    relevance: { assignment: 1 },
    density: "dense",
    compact: 0.8,
    deadlineKind: "assignment",
    assignmentSelection: true,
    dependencies: [id.brief],
    permissions: ["coursework.read", "drafts.edit"],
    actions: [
      {
        id: "edit-draft",
        label: "Write or continue the draft",
        order: 40,
        when: "draft",
      },
      {
        id: "review-draft",
        label: "Review the draft before deciding whether to submit",
        order: 50,
        when: "draft",
      },
      {
        id: "read-submission",
        label: "Read the saved submission",
        order: 40,
        when: "submitted",
      },
    ],
  }),
  [id.calendar]: widget({
    title: "Weekly calendar",
    module: "calendar",
    relevance: { overview: 0.54, planning: 1, deadlines: 0.81, exam: 0.73 },
    density: "dense",
    compact: 0.74,
    deadlineKind: "calendar",
    actions: [
      { id: "review-calendar", label: "Check the weekly calendar", order: 20 },
    ],
  }),
  [id.notes]: widget({
    title: "Study notes",
    module: "notes",
    relevance: {
      overview: 0.6,
      notes: 1,
      exam: 0.87,
      practice: 0.57,
      course: 0.51,
    },
    density: "balanced",
    compact: 0.9,
    permissions: ["coursework.read", "notes.edit"],
    actions: [
      {
        id: "open-note",
        label: "Open an existing note to read or edit",
        order: 30,
      },
    ],
  }),
  [id.practice]: widget({
    title: "Practice quiz",
    module: "practice",
    relevance: { overview: 0.42, practice: 1, exam: 0.94, course: 0.3 },
    density: "balanced",
    compact: 0.88,
    deadlineKind: "exam",
    permissions: ["coursework.read", "practice.use"],
    courseScope: "data-structures",
    actions: [
      {
        id: "answer-quiz",
        label: "Answer the graph traversal questions",
        order: 40,
      },
      {
        id: "check-quiz",
        label: "Check the answers and read the explanations",
        order: 50,
      },
    ],
  }),
} satisfies Record<WidgetId, WidgetMeta>;

export const widgetOrder = Object.values(id);
export const baselineIds = [
  id.agenda,
  id.assignments,
  id.deadline,
  id.courses,
  id.resources,
] as const;

export function isWidgetId(value: unknown): value is WidgetId {
  return typeof value === "string" && Object.hasOwn(registry, value);
}

export function validDependencyGraph(
  graph: Readonly<Record<string, readonly string[]>>,
) {
  const visiting = new Set<string>();
  const done = new Set<string>();
  function visit(id: string): boolean {
    if (done.has(id)) return true;
    if (visiting.has(id) || !Object.hasOwn(graph, id)) return false;
    const dependencies = graph[id];
    if (new Set(dependencies).size !== dependencies.length) return false;
    visiting.add(id);
    if (!dependencies.every(visit)) return false;
    visiting.delete(id);
    done.add(id);
    return true;
  }
  return Object.keys(graph).every(visit);
}

export const registryGraphValid = validDependencyGraph(
  Object.fromEntries(
    widgetOrder.map((key) => [key, registry[key].dependencies]),
  ),
);
