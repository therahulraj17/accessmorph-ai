import { widgetIds } from "../../data/workspaceIds.ts";
import { useRef, useState } from "react";
import { dateAt, getCourse, notes, questions } from "../../data/fixtures.ts";
import type { Fixture } from "../../data/fixtures.ts";
import { limits } from "../../store/domain.ts";
import type { Workspace } from "../../store/domain.ts";
import type { DispatchWorkspace } from "../../store/useWorkspace.ts";
import { dayName, formatDay, timeline, TimelineRows } from "./common.tsx";

export function Calendar({
  fixture,
  state,
  now,
  embedded = false,
}: {
  fixture: Fixture;
  state: Workspace;
  now: Date;
  embedded?: boolean;
}) {
  const [week, setWeek] = useState(0);
  const weekHeading = useRef<HTMLHeadingElement>(null);
  const monday = dateAt(now, 7 * week - ((now.getDay() + 6) % 7));
  const sunday = dateAt(monday, 6);
  const entries = timeline(fixture, state);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = dateAt(monday, index);
    return {
      date,
      entries: entries.filter(
        (entry) => entry.date >= date && entry.date < dateAt(date, 1),
      ),
    };
  }).filter((day) => !embedded || day.entries.length);

  return (
    <section
      id={widgetIds.calendar}
      aria-labelledby="week-title"
      className="panel reading-width"
    >
      <div className="section-heading calendar-heading">
        <h2 id="week-title" ref={weekHeading} tabIndex={-1} aria-live="polite">
          {formatDay(monday)} – {formatDay(sunday)}
        </h2>
        <div className="calendar-controls">
          <button
            className="button"
            type="button"
            onClick={() => setWeek(week - 1)}
          >
            Previous week
          </button>
          {week !== 0 && (
            <button
              className="button"
              type="button"
              onClick={() => {
                setWeek(0);
                weekHeading.current?.focus();
              }}
            >
              This week
            </button>
          )}
          <button
            className="button"
            type="button"
            onClick={() => setWeek(week + 1)}
          >
            Next week
          </button>
        </div>
      </div>
      {days.length === 0 && (
        <p className="empty">No scheduled items this week.</p>
      )}
      {days.map(({ date, entries: dayEntries }) => {
        return (
          <div className="agenda-day" key={date.toISOString()}>
            <h3>{dayName(date, now)}</h3>
            {dayEntries.length ? (
              <TimelineRows entries={dayEntries} />
            ) : (
              <p className="empty">No scheduled items.</p>
            )}
          </div>
        );
      })}
    </section>
  );
}

export function Notes({
  state,
  dispatch,
}: {
  state: Workspace;
  dispatch: DispatchWorkspace;
}) {
  return (
    <section
      id={widgetIds.notes}
      className="panel reading-width"
      aria-label="Study notes"
    >
      {notes.map((note) => (
        <details className="note" key={note.id}>
          <summary>
            {note.title}{" "}
            <span className="meta">{getCourse(note.courseId).code}</span>
          </summary>
          <div className="note-editor">
            <label htmlFor={`note-${note.id}`}>Edit {note.title}</label>
            <textarea
              id={`note-${note.id}`}
              rows={4}
              maxLength={limits.note}
              value={state.notes[note.id] ?? note.body}
              onChange={(event) =>
                dispatch({
                  type: "note.edit",
                  id: note.id,
                  text: event.target.value,
                })
              }
            />
          </div>
        </details>
      ))}
    </section>
  );
}

export function Practice({
  state,
  dispatch,
}: {
  state: Workspace;
  dispatch: DispatchWorkspace;
}) {
  const { answers, checked } = state.quiz;
  const correct = questions.filter(
    (question) => answers[question.id] === question.correct,
  ).length;
  const title = useRef<HTMLHeadingElement>(null);
  const score = useRef<HTMLParagraphElement>(null);
  return (
    <section
      id={widgetIds.practice}
      className="panel reading-width"
      aria-labelledby="quiz-title"
    >
      <div className="section-heading">
        <h2 id="quiz-title" ref={title} tabIndex={-1}>
          Graph traversal
        </h2>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (dispatch({ type: "quiz.check" }) !== "conflict")
            score.current?.focus();
        }}
      >
        {questions.map((question, index) => (
          <div className="question" key={question.id}>
            <fieldset disabled={checked}>
              <legend>
                {index + 1}. {question.prompt}
              </legend>
              {question.choices.map((choice, answer) => (
                <label className="choice" key={choice}>
                  <input
                    type="radio"
                    name={question.id}
                    checked={answers[question.id] === answer}
                    required
                    onChange={() =>
                      dispatch({ type: "quiz.answer", id: question.id, answer })
                    }
                  />
                  {choice}
                </label>
              ))}
            </fieldset>
            {checked && (
              <p
                className={
                  answers[question.id] === question.correct
                    ? "positive"
                    : "warning"
                }
              >
                <strong>
                  {answers[question.id] === question.correct
                    ? "Correct."
                    : `Answer: ${question.choices[question.correct]}.`}
                </strong>{" "}
                {question.explanation}
              </p>
            )}
          </div>
        ))}
        <div className="quiz-footer">
          <p className="quiz-score" role="status" ref={score} tabIndex={-1}>
            {checked ? `${correct} of ${questions.length} correct` : ""}
          </p>
          {checked ? (
            <button
              className="button"
              type="button"
              onClick={() => {
                dispatch({ type: "quiz.reset" });
                title.current?.focus();
              }}
            >
              Start new attempt
            </button>
          ) : (
            <button className="button primary" type="submit">
              Check answers
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
