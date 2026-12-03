import { dateAt, type Fixture } from "../data/fixtures.ts";
import type { Workspace } from "../store/domain.ts";

type Suggestion = {
  id: "exam" | "assignment" | "deadlines";
  label: string;
  objective: string;
};

export function objectiveSuggestions(
  fixture: Fixture,
  assignments: Workspace["assignments"],
  now: Date,
): Suggestion[] {
  const exam = fixture.events
    .filter((event) => event.kind === "Exam" && event.date >= now)
    .sort((left, right) => left.date.getTime() - right.date.getTime())[0];
  const open = fixture.assignments
    .filter(({ id }) => !assignments[id]?.submittedAt)
    .sort((left, right) => left.dueAt.getTime() - right.dueAt.getTime());
  const draft = open.find(({ id }) => !!assignments[id]?.draft.trim());
  const upcoming = open.find(({ dueAt }) => dueAt >= now);
  const assignment = draft ?? upcoming;
  const suggestions: Suggestion[] = [];

  if (exam) {
    suggestions.push({
      id: "exam",
      label: `Prepare for ${exam.title}`,
      objective: `Prepare for the ${exam.title}`,
    });
  }
  if (assignment) {
    suggestions.push({
      id: "assignment",
      label: draft
        ? `Resume ${assignment.title}`
        : `Complete ${assignment.title}`,
      objective: draft
        ? `Continue my draft for the ${assignment.title}`
        : `Complete the ${assignment.title}`,
    });
  }
  if (upcoming) {
    const nextWeek = dateAt(now, 7 - ((now.getDay() + 6) % 7));
    suggestions.push({
      id: "deadlines",
      label: "Review upcoming deadlines",
      objective:
        upcoming.dueAt < nextWeek
          ? "Show my calendar and deadlines this week"
          : "Show my calendar and upcoming deadlines",
    });
  }
  return suggestions;
}
