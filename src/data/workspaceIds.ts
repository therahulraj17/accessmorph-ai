export const widgetIds = {
  agenda: "agenda",
  deadline: "next-deadline",
  assignments: "assignment-list",
  courses: "course-list",
  resources: "study-resources",
  brief: "assignment-requirements",
  editor: "assignment-editor",
  calendar: "calendar-week",
  notes: "study-notes",
  practice: "practice-quiz",
} as const;

export type WidgetId = (typeof widgetIds)[keyof typeof widgetIds];

export const modules = [
  { id: "overview", title: "Overview" },
  { id: "courses", title: "Courses" },
  { id: "assignments", title: "Assignments" },
  { id: "calendar", title: "Calendar" },
  { id: "notes", title: "Notes" },
  { id: "practice", title: "Practice quiz" },
] as const;

export type ModuleId = (typeof modules)[number]["id"];
