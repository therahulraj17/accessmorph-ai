import { widgetIds } from "../../data/workspaceIds.ts";
import { courses, dateAt, getCourse, notes } from "../../data/fixtures.ts";
import type { Fixture } from "../../data/fixtures.ts";
import type { Workspace } from "../../store/domain.ts";
import { moduleHref } from "../navigation.ts";
import { AssignmentList } from "./Assignments.tsx";
import {
  dayName,
  formatDay,
  formatTime,
  TextLink,
  timeline,
  TimelineRows,
} from "./common.tsx";

export function CourseList() {
  return (
    <ul className="plain-list item-list">
      {courses.map((course) => (
        <li key={course.id} className="course-row">
          <span className="course-code">{course.code}</span>
          <div>
            <a className="item-link" href={moduleHref("courses", course.id)}>
              {course.title}
            </a>
            <p className="meta">{course.instructor}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

type OverviewProps = { fixture: Fixture; state: Workspace; now: Date };

export function Agenda({ fixture, state, now }: OverviewProps) {
  const upcoming = timeline(fixture, state)
    .filter(
      (item) =>
        item.date >= dateAt(now, 0) &&
        !fixture.assignments.some(
          ({ id }) => id === item.id && state.assignments[id]?.submittedAt,
        ),
    )
    .slice(0, 5);
  const days = [
    ...new Set(upcoming.map(({ date }) => dateAt(date, 0).getTime())),
  ];
  return (
    <section
      id={widgetIds.agenda}
      className="panel"
      aria-labelledby="agenda-title"
    >
      <div className="section-heading">
        <h2 id="agenda-title">Agenda</h2>
        <TextLink href={moduleHref("calendar")}>Calendar</TextLink>
      </div>
      {days.length === 0 && (
        <p className="empty">There are no upcoming events on your calendar.</p>
      )}
      {days.map((day) => (
        <div className="agenda-day" key={day}>
          <h3>{dayName(new Date(day), now)}</h3>
          <TimelineRows
            entries={upcoming.filter(
              ({ date }) => dateAt(date, 0).getTime() === day,
            )}
          />
        </div>
      ))}
    </section>
  );
}

export function NextDeadline({ fixture, state, now }: OverviewProps) {
  const next = fixture.assignments
    .filter(
      ({ id, dueAt }) => dueAt >= now && !state.assignments[id]?.submittedAt,
    )
    .sort((left, right) => left.dueAt.getTime() - right.dueAt.getTime())[0];
  return (
    <section
      id={widgetIds.deadline}
      className="panel deadline-panel"
      aria-labelledby="next-deadline-title"
    >
      <h2 id="next-deadline-title">Next deadline</h2>
      {next ? (
        <>
          <p className="meta">
            {getCourse(next.courseId).code} · {getCourse(next.courseId).title}
          </p>
          <h3>{next.title}</h3>
          <p>
            <time dateTime={next.dueAt.toISOString()}>
              {dayName(next.dueAt, now)} at {formatTime(next.dueAt)}
            </time>
          </p>
          <TextLink href={moduleHref("assignments", next.id)}>
            {state.assignments[next.id]?.draft.trim()
              ? "Continue draft"
              : "Open assignment"}
          </TextLink>
        </>
      ) : (
        <p className="empty">No upcoming assignment deadlines.</p>
      )}
    </section>
  );
}

export function StudyResources({
  courseId,
}: {
  courseId?: Parameters<typeof getCourse>[0];
} = {}) {
  return (
    <section
      id={widgetIds.resources}
      className="panel"
      aria-labelledby="study-resources-title"
    >
      <div className="section-heading">
        <h2 id="study-resources-title">Study resources</h2>
      </div>
      {courseId ? (
        <CourseResources courseId={courseId} />
      ) : (
        <ul className="plain-list item-list">
          <li>
            <a className="item-link" href={moduleHref("practice")}>
              Graph traversal practice
            </a>
            <p className="meta">CS 204 · 3 questions</p>
          </li>
          <li>
            <a className="item-link" href={moduleHref("notes")}>
              Course notes
            </a>
            <p className="meta">
              {notes.length} notes across {courses.length} courses
            </p>
          </li>
        </ul>
      )}
    </section>
  );
}

export function Overview({ fixture, state, now }: OverviewProps) {
  return (
    <div className="workspace-columns">
      <div className="stack">
        <Agenda fixture={fixture} state={state} now={now} />
        <AssignmentWidget fixture={fixture} state={state} now={now} />
      </div>
      <div className="stack">
        <NextDeadline fixture={fixture} state={state} now={now} />
        <CourseWidget />
        <StudyResources />
      </div>
    </div>
  );
}

export function Courses({
  fixture,
  state,
  now,
  courseId,
}: {
  fixture: Fixture;
  state: Workspace;
  now: Date;
  courseId?: Parameters<typeof getCourse>[0];
}) {
  if (!courseId) {
    return (
      <section className="panel reading-width" aria-label="Enrolled courses">
        <CourseList />
      </section>
    );
  }
  const events = fixture.events.filter((event) => event.courseId === courseId);
  return (
    <div className="workspace-columns">
      <div className="stack">
        <section className="panel" aria-labelledby="course-resources-title">
          <div className="section-heading">
            <h2 id="course-resources-title">Study resources</h2>
          </div>
          <CourseResources courseId={courseId} />
        </section>
        <section className="panel" aria-labelledby="course-assignments-title">
          <div className="section-heading">
            <h2 id="course-assignments-title">Course assignments</h2>
          </div>
          <AssignmentList
            assignments={fixture.assignments.filter(
              (item) => item.courseId === courseId,
            )}
            state={state}
            now={now}
          />
        </section>
      </div>
      <section
        className="panel content-start"
        aria-labelledby="course-events-title"
      >
        <div className="section-heading">
          <h2 id="course-events-title">Course calendar</h2>
        </div>
        <ul className="plain-list item-list">
          {events.map((event) => (
            <li key={event.id}>
              <strong>{event.title}</strong>
              <p className="meta">
                <time dateTime={event.date.toISOString()}>
                  {formatDay(event.date)} at {formatTime(event.date)}
                </time>{" "}
                · {event.place}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function AssignmentWidget({ fixture, state, now }: OverviewProps) {
  return (
    <section
      id={widgetIds.assignments}
      className="panel"
      aria-labelledby="assignment-list-title"
    >
      <div className="section-heading">
        <h2 id="assignment-list-title">Assignments</h2>
        <TextLink href={moduleHref("assignments")}>All assignments</TextLink>
      </div>
      <AssignmentList
        assignments={fixture.assignments}
        state={state}
        now={now}
      />
    </section>
  );
}

export function CourseWidget() {
  return (
    <section
      id={widgetIds.courses}
      className="panel"
      aria-labelledby="course-list-title"
    >
      <div className="section-heading">
        <h2 id="course-list-title">Courses</h2>
      </div>
      <CourseList />
    </section>
  );
}

function CourseResources({
  courseId,
}: {
  courseId: Parameters<typeof getCourse>[0];
}) {
  const course = getCourse(courseId);
  return (
    <div className="panel-body">
      <p className="meta">
        {course.code} · {course.instructor}
      </p>
      {course.resources.map((resource) => (
        <details key={resource.title}>
          <summary>{resource.title}</summary>
          <p>{resource.text}</p>
        </details>
      ))}
      {courseId === "data-structures" && (
        <TextLink href={moduleHref("practice")}>
          Open graph traversal practice
        </TextLink>
      )}
    </div>
  );
}
