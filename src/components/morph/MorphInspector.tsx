import { assignmentSpecs, getCourse } from "../../data/fixtures.ts";
import type { PlanResult } from "../../engine/compose.ts";
import type { ResolvedContext } from "../../engine/context.ts";
import type { InterpretationTiming } from "../../morph/modelClient.ts";
import type { GoalType, TimeConstraint } from "../../engine/intent.ts";
import { weights } from "../../engine/rank.ts";
import { registry } from "../../engine/registry.ts";
import type { Blueprint } from "../../engine/validate.ts";
import {
  feedbackCount,
  type Personalization,
} from "../../store/personalization.ts";

const goals: Record<GoalType, string> = {
  overview: "Overview",
  exam: "Exam preparation",
  assignment: "Assignment work",
  deadlines: "Deadline management",
  planning: "Schedule planning",
  course: "Course navigation",
  notes: "Study notes",
  practice: "Practice assessment",
};

const factorLabels: Record<keyof typeof weights, string> = {
  relevance: "Task relevance",
  urgency: "Urgency",
  preferences: "Preference fit",
  history: "Interaction history",
  device: "Device fit",
};

const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const factors = Object.keys(weights) as (keyof typeof weights)[];
const points = (value: number) => (value * 100).toFixed(1);

function timeLabel(time: TimeConstraint) {
  if (time.kind === "weekday") return weekdays[time.day];
  if (time.kind === "date") return time.date;
  return time.kind.replaceAll("-", " ");
}

export function MorphInspector({
  result,
  blueprint,
  message,
  personal,
  resolved,
  timing,
}: {
  result: PlanResult;
  blueprint?: Blueprint;
  message: string;
  personal: Personalization;
  resolved: ResolvedContext;
  timing?: InterpretationTiming;
}) {
  const intent = result.intent;
  const current = blueprint ?? result.blueprint;
  const primary = new Set(current.primaryIds);
  const secondary = new Set(current.secondaryIds);
  const selectedPreferences = Object.entries(intent.preferences)
    .map(([key, value]) => `${key} ${value}`)
    .join(", ");
  return (
    <details className="panel morph-inspector">
      <summary>Morph Inspector</summary>
      <div className="inspector-body">
        <h2>Last objective</h2>
        <p>{message}</p>
        <p className="meta">
          Local rule confidence {intent.confidence.toFixed(2)} / 1 · Urgency{" "}
          {intent.urgency.toFixed(2)} / 1
        </p>
        <p className="meta">
          Interpretation ·{" "}
          {intent.source === "model"
            ? "AI-assisted, schema validated"
            : "Local rules"}
        </p>
        {timing && (
          <dl className="rank-factors">
            <div>
              <dt>Local engine</dt>
              <dd>{timing.localMs.toFixed(2)} ms</dd>
            </div>
            {timing.remoteMs !== undefined && (
              <div>
                <dt>Intent API round trip</dt>
                <dd>{timing.remoteMs.toFixed(2)} ms</dd>
              </div>
            )}
            {timing.commitMs !== undefined && (
              <div>
                <dt>Objective to DOM commit</dt>
                <dd>{timing.commitMs.toFixed(2)} ms</dd>
              </div>
            )}
            {timing.outcome && (
              <div>
                <dt>Optional AI</dt>
                <dd>{timing.outcome}</dd>
              </div>
            )}
          </dl>
        )}
        {intent.goals.length > 0 && (
          <ul>
            {intent.goals.map((goal) => {
              const assignment = assignmentSpecs.find(
                ({ id }) => id === goal.assignmentId,
              );
              const course = goal.courseId && getCourse(goal.courseId).title;
              const items = [
                course,
                assignment?.title,
                ...goal.times.map(timeLabel),
              ].filter(Boolean);
              return (
                <li key={`${goal.type}/${goal.courseId}/${goal.assignmentId}`}>
                  <strong>{goals[goal.type]}</strong>{" "}
                  <span className="meta">
                    · {points(goal.weight)}% of goal weight
                  </span>
                  {items.length > 0 && (
                    <p className="meta">{items.join(" · ")}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {selectedPreferences && (
          <p className="meta">
            Inferred from this objective · {selectedPreferences}
          </p>
        )}
        <h2>Personalization and constraints</h2>
        <p>
          Explicit settings take precedence over goal wording. Keyboard access
          is required
          {resolved.requirements?.noMotion
            ? " and the system requires reduced motion"
            : ""}
          .
        </p>
        <p className="meta">
          Effective contrast {resolved.preferences.contrast} · Text{" "}
          {resolved.preferences.textScale * 100}% · Focus{" "}
          {resolved.preferences.focusMode ? "on" : "off"} · Motion{" "}
          {resolved.preferences.reducedMotion ? "reduced" : "standard"} ·
          Priority limit {resolved.primaryLimit} before eligible pins
        </p>
        <p className="meta">
          Explicit selections ·{" "}
          {Object.entries(personal.settings)
            .map(([key, value]) => `${key} ${value}`)
            .join(", ") || "Automatic defaults"}
        </p>
        <p className="meta">
          Saved explicit ratings · {feedbackCount(personal.votes)}. History
          scores below reflect the applied plan. New ratings affect subsequent
          plans.
        </p>
        {personal.pins.length > 0 && (
          <ul>
            {personal.pins.map((id) => (
              <li key={id}>
                <strong>{registry[id].title}</strong> ·{" "}
                {resolved.excluded.get(id) ??
                  (primary.has(id)
                    ? "Retained in the priority area because you pinned it."
                    : "Available for the next plan.")}
              </li>
            ))}
          </ul>
        )}
        <h2>Blueprint validation</h2>
        <p>
          {result.decision === "apply" && blueprint
            ? "Current layout passed validation."
            : blueprint
              ? "Previous validated layout retained."
              : "Default workspace retained."}
        </p>
        {result.decision === "preserve" && (
          <p className="meta">
            Reason ·{" "}
            {result.intent.clarification?.replaceAll("-", " ") ??
              "invalid blueprint"}
          </p>
        )}
        {current.dependencies.length > 0 && (
          <ul>
            {current.dependencies.map(({ id, requires }) => (
              <li key={id}>
                {registry[id].title} requires{" "}
                {requires.map((key) => registry[key].title).join(", ")}.
              </li>
            ))}
          </ul>
        )}
        <h2>{blueprint ? "Component ranking" : "Safe blueprint ranking"}</h2>
        <ol className="plain-list inspector-rank">
          {current.ranking.map(
            ({ id, score, factors: values, explanation }) => (
              <li key={id}>
                <div className="rank-title">
                  <h3>{registry[id].title}</h3>
                  <span>{points(score)} / 100</span>
                </div>
                <p className="meta">
                  <code>{id}</code> ·{" "}
                  {primary.has(id)
                    ? "Primary"
                    : secondary.has(id)
                      ? "Supporting"
                      : "Deprioritized"}
                </p>
                {personal.pins.includes(id) && primary.has(id) && (
                  <p className="meta">Pinned in the priority area.</p>
                )}
                {values.history !== 0.5 && (
                  <p className="meta">
                    {values.history > 0.5 ? "Positive" : "Negative"} explicit
                    feedback changed this score by{" "}
                    {((values.history - 0.5) * weights.history * 100).toFixed(
                      1,
                    )}{" "}
                    points from neutral.
                  </p>
                )}
                <p className="meta">{explanation}</p>
                <dl className="rank-factors">
                  {factors.map((key) => (
                    <div key={key}>
                      <dt>{factorLabels[key]}</dt>
                      <dd>{points(values[key] * weights[key])} pts</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ),
          )}
        </ol>
        <details>
          <summary>Serialized blueprint</summary>
          <pre className="blueprint-json">
            {JSON.stringify(current, null, 2)}
          </pre>
        </details>
      </div>
    </details>
  );
}
