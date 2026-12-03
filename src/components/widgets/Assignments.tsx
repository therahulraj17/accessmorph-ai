import { widgetIds } from "../../data/workspaceIds.ts";
import { useRef, useState } from "react";
import { getCourse } from "../../data/fixtures.ts";
import type { Assignment } from "../../data/fixtures.ts";
import { limits } from "../../store/domain.ts";
import type { Workspace } from "../../store/domain.ts";
import type { DispatchWorkspace } from "../../store/useWorkspace.ts";
import { moduleHref } from "../navigation.ts";
import { assignmentStatus, formatDay, formatTime } from "./common.tsx";

export function AssignmentList({
  assignments,
  state,
  now,
}: {
  assignments: readonly Assignment[];
  state: Workspace;
  now: Date;
}) {
  return (
    <ul className="plain-list item-list assignment-rows">
      {assignments.map((assignment) => {
        const status = assignmentStatus(assignment, state, now);
        return (
          <li key={assignment.id}>
            <div>
              <a
                className="item-link"
                href={moduleHref("assignments", assignment.id)}
              >
                {assignment.title}
              </a>
              <p className="meta">
                {getCourse(assignment.courseId).code} · Due{" "}
                <time dateTime={assignment.dueAt.toISOString()}>
                  {formatDay(assignment.dueAt)}
                </time>
              </p>
            </div>
            <span className={`status ${status.tone}`}>{status.label}</span>
          </li>
        );
      })}
    </ul>
  );
}

type EditorProps = {
  assignment: Assignment;
  state: Workspace;
  now: Date;
  dispatch: DispatchWorkspace;
  storageWarning: boolean;
};

export function AssignmentEditor({
  assignment,
  state,
  now,
  dispatch,
  storageWarning,
}: EditorProps) {
  const work = state.assignments[assignment.id];
  const draft = work?.draft ?? "";
  const status = assignmentStatus(assignment, state, now);
  const dialog = useRef<HTMLDialogElement>(null);
  const receipt = useRef<HTMLHeadingElement>(null);
  const focusReceipt = useRef(false);
  const [reviewedDraft, setReviewedDraft] = useState("");
  const [reviewError, setReviewError] = useState("");

  function openReview() {
    setReviewError("");
    setReviewedDraft(draft);
    dialog.current?.showModal();
  }

  function confirm() {
    const result = dispatch({
      type: "assignment.submit",
      id: assignment.id,
      reviewedDraft,
      now: new Date(),
    });
    if (result === "saved") {
      focusReceipt.current = true;
      dialog.current?.close();
      return;
    }
    setReviewError(
      result === "temporary"
        ? "The submission could not be saved. Your draft is still available in this tab."
        : "This draft changed before confirmation. Close the review and check the latest version.",
    );
  }

  function closeReview() {
    if (focusReceipt.current) {
      receipt.current?.focus();
      focusReceipt.current = false;
    }
  }

  return (
    <section
      id={widgetIds.editor}
      className="panel"
      aria-labelledby="editor-title"
    >
      <div className="section-heading">
        <h2
          id="editor-title"
          ref={receipt}
          tabIndex={work?.submittedAt ? -1 : undefined}
        >
          {work?.submittedAt ? "Submission received" : "Assignment draft"}
        </h2>
        <span className={`status ${status.tone}`}>{status.label}</span>
      </div>
      <div className="panel-body">
        <p className="meta">{assignment.title}</p>
        {work?.submittedAt ? (
          <>
            <p role="status">
              Submitted on{" "}
              <time dateTime={work.submittedAt}>
                {formatDay(new Date(work.submittedAt))} at{" "}
                {formatTime(new Date(work.submittedAt))}
              </time>
              . A copy is saved in this browser.
            </p>
            <p className="draft-preview">{draft}</p>
          </>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              openReview();
            }}
          >
            <label htmlFor="draft-text">Your response</label>
            <textarea
              id="draft-text"
              rows={10}
              required
              maxLength={limits.draft}
              value={draft}
              aria-describedby="draft-help"
              onChange={(event) =>
                dispatch({
                  type: "assignment.edit",
                  id: assignment.id,
                  text: event.target.value,
                })
              }
            />
            <div className="editor-footer">
              <p id="draft-help" className="meta">
                {storageWarning
                  ? "Draft kept in this tab."
                  : "Changes are saved in this browser."}
              </p>
              <button
                className="button primary"
                type="submit"
                disabled={!draft.trim()}
              >
                Review draft
              </button>
            </div>
          </form>
        )}
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="review-title"
        aria-describedby="review-description"
        onClose={closeReview}
      >
        <h2 id="review-title">Review your submission</h2>
        <p id="review-description">
          Confirm to save your final response for {assignment.title} in this
          demo workspace.
        </p>
        <div className="draft-preview">{reviewedDraft}</div>
        {reviewError && (
          <p className="danger" role="alert">
            {reviewError}
          </p>
        )}
        <div className="dialog-actions">
          <button
            className="button"
            type="button"
            onClick={() => dialog.current?.close()}
          >
            Back to draft
          </button>
          <button className="button primary" type="button" onClick={confirm}>
            Confirm submission
          </button>
        </div>
      </dialog>
    </section>
  );
}

export function AssignmentBrief({ assignment }: { assignment: Assignment }) {
  return (
    <section
      id={widgetIds.brief}
      className="panel content-start"
      aria-labelledby="requirements-title"
    >
      <div className="section-heading">
        <h2 id="requirements-title">Assignment brief</h2>
      </div>
      <div className="panel-body">
        <p className="meta">
          {getCourse(assignment.courseId).code} ·{" "}
          {getCourse(assignment.courseId).title}
        </p>
        <p>
          <strong>Due</strong>{" "}
          <time dateTime={assignment.dueAt.toISOString()}>
            {formatDay(assignment.dueAt)} at {formatTime(assignment.dueAt)}
          </time>
        </p>
        <p>{assignment.description}</p>
        <h3>Requirements</h3>
        <ul className="requirements">
          {assignment.requirements.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function AssignmentDetail(props: EditorProps) {
  return (
    <div className="workspace-columns assignment-layout">
      <AssignmentEditor {...props} />
      <AssignmentBrief assignment={props.assignment} />
    </div>
  );
}
