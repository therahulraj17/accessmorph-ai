import type { CourseId } from "../data/fixtures.ts";
import type {
  GoalType,
  Intent,
  Preferences,
  TimeConstraint,
} from "./intent.ts";

type Example = {
  label: string;
  text: string;
  goals: readonly GoalType[];
  course?: CourseId;
  preferences?: Partial<Preferences>;
  clarification?: Intent["clarification"];
  urgency?: number;
  time?: TimeConstraint["kind"];
};

export const corpus = [
  {
    label: "exam request",
    text: "Help me prepare for my Data Structures midterm tomorrow",
    goals: ["exam"],
    course: "data-structures",
    time: "tomorrow",
    urgency: 0.65,
  },
  {
    label: "exam revision alias",
    text: "Get ready for the CS 204 final",
    goals: ["exam"],
    course: "data-structures",
  },
  {
    label: "exam subject shortcut",
    text: "Revise for my stats exam tonight",
    goals: ["exam"],
    course: "applied-statistics",
    time: "tonight",
    urgency: 0.8,
  },
  {
    label: "test prep",
    text: "Study for the DSA test",
    goals: ["exam"],
    course: "data-structures",
  },
  {
    label: "urgent assignment",
    text: "Submit the graph traversal lab ASAP",
    goals: ["assignment"],
    course: "data-structures",
    urgency: 1,
  },
  {
    label: "assignment idiom",
    text: "I need to hand in my homework",
    goals: ["assignment"],
  },
  {
    label: "assignment title alias",
    text: "Finish the heuristic memo",
    goals: ["assignment"],
    course: "interaction-design",
  },
  {
    label: "ordinary assignment",
    text: "Complete the sampling worksheet",
    goals: ["assignment"],
    course: "applied-statistics",
    urgency: 0,
  },
  {
    label: "due dates",
    text: "What is due this week?",
    goals: ["deadlines"],
    time: "this-week",
  },
  {
    label: "overdue work",
    text: "Show my overdue work",
    goals: ["deadlines"],
    urgency: 1,
  },
  { label: "week planning", text: "Organize my week", goals: ["planning"] },
  {
    label: "timetable",
    text: "Open the timetable for next week",
    goals: ["planning"],
    time: "next-week",
  },
  {
    label: "weekday",
    text: "Show deadlines by Friday",
    goals: ["deadlines"],
    time: "weekday",
  },
  {
    label: "ISO date",
    text: "Review deadlines on 2026-12-07",
    goals: ["deadlines"],
    time: "date",
  },
  {
    label: "course alias",
    text: "Open DES 210",
    goals: ["course"],
    course: "interaction-design",
  },
  {
    label: "course shorthand",
    text: "Go to the Statistics course",
    goals: ["course"],
    course: "applied-statistics",
  },
  {
    label: "note capture",
    text: "Jot down my notes from class",
    goals: ["notes"],
  },
  {
    label: "note review",
    text: "Read my notes for Data Structures",
    goals: ["notes"],
    course: "data-structures",
  },
  {
    label: "practice prompt",
    text: "Quiz me on DSA",
    goals: ["practice"],
    course: "data-structures",
  },
  {
    label: "practice self assessment",
    text: "I want to test myself with practice questions",
    goals: ["practice"],
  },
  {
    label: "overview",
    text: "Show me an overview of my week",
    goals: ["overview"],
  },
  {
    label: "compound planning and editing",
    text: "Plan my week and finish the graph lab",
    goals: ["planning", "assignment"],
    course: "data-structures",
  },
  {
    label: "two scoped courses and times",
    text: "Revise for the stats midterm tomorrow and finish the heuristic memo by Friday",
    goals: ["exam", "assignment"],
    urgency: 0.65,
  },
  {
    label: "exam and practice",
    text: "Prepare for the Data Structures exam then take a practice quiz",
    goals: ["exam", "practice"],
    course: "data-structures",
  },
  {
    label: "explicit preferences",
    text: "Show my calendar with less motion and extra-large text and higher contrast",
    goals: ["planning"],
    preferences: { reducedMotion: true, textScale: 1.5, contrast: "high" },
  },
  {
    label: "focus-only",
    text: "Focus mode",
    goals: ["overview"],
    preferences: { focusMode: true },
  },
  {
    label: "negated task",
    text: "Don't open the quiz, show the calendar",
    goals: ["planning"],
  },
  {
    label: "negated animation request",
    text: "Do not reduce motion",
    goals: ["overview"],
    preferences: { reducedMotion: false },
  },
  {
    label: "conflicting text size",
    text: "Use larger text and standard text",
    goals: ["overview"],
    clarification: "contradictory",
  },
  {
    label: "conflicting action",
    text: "Do not open my notes and show my notes",
    goals: ["notes"],
    clarification: "contradictory",
  },
  {
    label: "ambiguous choice",
    text: "Open Statistics or Interaction Design",
    goals: ["course"],
    clarification: "ambiguous-target",
  },
  {
    label: "ambiguous time",
    text: "Show deadlines today or tomorrow",
    goals: ["deadlines"],
    clarification: "ambiguous-time",
  },
  {
    label: "impossible date",
    text: "Show deadlines on 2026-02-30",
    goals: ["deadlines"],
    clarification: "ambiguous-time",
  },
  {
    label: "weak keyword only",
    text: "Maybe this exam thing",
    goals: ["exam"],
    clarification: "low-confidence",
  },
  {
    label: "supported plus unsupported",
    text: "Show my calendar and order a pizza",
    goals: ["planning"],
    clarification: "partial",
  },
  {
    label: "quiz for a course without a quiz",
    text: "Practice Applied Statistics questions",
    goals: ["practice"],
    course: "applied-statistics",
    clarification: "unavailable-practice",
  },
  {
    label: "unsupported note creation",
    text: "Create a new note",
    goals: [],
    clarification: "unsupported",
  },
  {
    label: "unsupported",
    text: "Order a pizza",
    goals: [],
    clarification: "unsupported",
  },
  { label: "empty", text: "  ", goals: [], clarification: "empty" },
  {
    label: "over input cap",
    text: "a".repeat(501),
    goals: [],
    clarification: "too-long",
  },
] satisfies readonly Example[] as readonly Example[];
