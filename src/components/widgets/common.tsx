import type { ReactNode } from "react";
import { dateAt } from "../../data/fixtures.ts";
import type { Assignment, Fixture } from "../../data/fixtures.ts";
import type { Workspace } from "../../store/domain.ts";
import { moduleHref } from "../navigation.ts";

const dayFormat = new Intl.DateTimeFormat("en", {
  weekday: "short",
  month: "short",
  day: "numeric",
});
const timeFormat = new Intl.DateTimeFormat("en", {
  hour: "numeric",
  minute: "2-digit",
});

export function formatDay(date: Date) {
  return dayFormat.format(date);
}

export function formatTime(date: Date) {
  return timeFormat.format(date);
}

export function dayName(date: Date, now: Date) {
  const day = dateAt(date, 0).getTime();
  if (day === dateAt(now, 0).getTime()) return "Today";
  if (day === dateAt(now, 1).getTime()) return "Tomorrow";
  return formatDay(date);
}

export function assignmentStatus(
  assignment: Assignment,
  state: Workspace,
  now: Date,
) {
  const work = state.assignments[assignment.id];
  if (work?.submittedAt) return { label: "Submitted", tone: "positive" };
  if (assignment.dueAt < now) return { label: "Overdue", tone: "danger" };
  if (work?.draft.trim()) return { label: "Draft", tone: "warning" };
  return { label: "To do", tone: "muted" };
}

export type AgendaEntry = {
  id: string;
  title: string;
  detail: string;
  kind: string;
  date: Date;
  href: string;
};

export function timeline(fixture: Fixture, state: Workspace): AgendaEntry[] {
  return [
    ...fixture.events.map(({ id, title, place, date, courseId, kind }) => ({
      id,
      title,
      detail: place,
      date,
      href: moduleHref("courses", courseId),
      kind,
    })),
    ...fixture.assignments.map(({ id, title, dueAt }) => ({
      id,
      title,
      date: dueAt,
      detail: state.assignments[id]?.submittedAt
        ? "Submitted"
        : "Assignment deadline",
      kind: "Deadline",
      href: moduleHref("assignments", id),
    })),
  ].sort((left, right) => left.date.getTime() - right.date.getTime());
}

export function TimelineRows({ entries }: { entries: AgendaEntry[] }) {
  return (
    <ul className="plain-list timeline-rows">
      {entries.map((entry) => (
        <li key={entry.id}>
          <time dateTime={entry.date.toISOString()}>
            {formatTime(entry.date)}
          </time>
          <div>
            <a className="item-link" href={entry.href}>
              {entry.title}
            </a>
            <p className="meta">{entry.detail}</p>
          </div>
          <span className="meta entry-kind">{entry.kind}</span>
        </li>
      ))}
    </ul>
  );
}

export function TextLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a className="text-link" href={href}>
      {children}
      <span aria-hidden="true"> →</span>
    </a>
  );
}
