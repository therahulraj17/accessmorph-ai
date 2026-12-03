import { useState, type ReactNode } from "react";
import type { Fixture, CourseId } from "../../data/fixtures.ts";
import { widgetIds as id, type WidgetId } from "../../data/workspaceIds.ts";
import type { Blueprint } from "../../engine/validate.ts";
import type { Workspace } from "../../store/domain.ts";
import type { DispatchWorkspace } from "../../store/useWorkspace.ts";
import { AssignmentBrief, AssignmentEditor } from "../widgets/Assignments.tsx";
import {
  Agenda,
  AssignmentWidget,
  CourseWidget,
  NextDeadline,
  StudyResources,
} from "../widgets/Overview.tsx";
import { Calendar, Notes, Practice } from "../widgets/Study.tsx";

export function focusWidget(widgetId: WidgetId) {
  const section = document.getElementById(widgetId);
  const heading = section?.querySelector<HTMLElement>("h2") ?? section;
  if (heading) {
    heading.tabIndex = -1;
    heading.focus();
  }
}

export function AdaptiveWorkspace({
  blueprint,
  courseId,
  fixture,
  state,
  now,
  dispatch,
  storageWarning,
}: {
  blueprint: Blueprint;
  courseId?: CourseId;
  fixture: Fixture;
  state: Workspace;
  now: Date;
  dispatch: DispatchWorkspace;
  storageWarning: boolean;
}) {
  const overviewProps = { fixture, state, now };
  const [showOtherTools, setShowOtherTools] = useState(false);
  const assignment = fixture.assignments.find(
    ({ id }) => id === blueprint.assignmentId,
  );
  // The plan supplies placement. This map supplies the trusted React implementations.
  const widgets: Record<WidgetId, () => ReactNode> = {
    [id.agenda]: () => <Agenda {...overviewProps} />,
    [id.deadline]: () => <NextDeadline {...overviewProps} />,
    [id.assignments]: () => <AssignmentWidget {...overviewProps} />,
    [id.courses]: () => <CourseWidget />,
    [id.resources]: () => <StudyResources courseId={courseId} />,
    [id.brief]: () => assignment && <AssignmentBrief assignment={assignment} />,
    [id.editor]: () =>
      assignment && (
        <AssignmentEditor
          key={assignment.id}
          assignment={assignment}
          state={state}
          now={now}
          dispatch={dispatch}
          storageWarning={storageWarning}
        />
      ),
    [id.calendar]: () => <Calendar {...overviewProps} embedded />,
    [id.notes]: () => <Notes state={state} dispatch={dispatch} />,
    [id.practice]: () => <Practice state={state} dispatch={dispatch} />,
  };

  function render(ids: WidgetId[]) {
    return ids.map((key) => (
      <div className="adaptive-widget" key={key} data-widget-id={key}>
        {widgets[key]()}
      </div>
    ));
  }

  return (
    <div className="workspace-columns adaptive-layout">
      <section
        className="stack adaptive-primary"
        aria-label="Priority workspace"
      >
        {render(blueprint.primaryIds)}
      </section>
      <section
        className="stack adaptive-secondary"
        aria-label="Suggested steps and supporting workspace"
      >
        {blueprint.steps.length > 0 && (
          <details className="panel morph-steps">
            <summary>Suggested steps</summary>
            <ol>
              {blueprint.steps.map((step) => (
                <li key={`${step.componentId}/${step.actionId}`}>
                  <button
                    className="inline-action"
                    type="button"
                    onClick={() => focusWidget(step.componentId)}
                  >
                    {step.label}
                  </button>
                </li>
              ))}
            </ol>
          </details>
        )}
        {render(blueprint.secondaryIds)}
        {blueprint.hiddenIds.length > 0 && (
          <details
            className="panel morph-steps"
            onToggle={(event) => setShowOtherTools(event.currentTarget.open)}
          >
            <summary>Other workspace tools</summary>
            {showOtherTools && (
              <div className="stack other-tools">
                {render(blueprint.hiddenIds)}
              </div>
            )}
          </details>
        )}
      </section>
    </div>
  );
}
