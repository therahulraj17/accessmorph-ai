import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { createFixture } from "../data/fixtures.ts";
import { widgetIds as id } from "../data/workspaceIds.ts";
import { planObjective } from "../engine/compose.ts";
import type { EngineContext } from "../engine/context.ts";
import type { Blueprint } from "../engine/validate.ts";
import {
  createWorkspace,
  updateWorkspace,
  type Workspace,
} from "../store/domain.ts";
import type { DispatchWorkspace } from "../store/useWorkspace.ts";
import {
  priorityTarget,
  refreshBlueprint,
  requestMessage,
  requestMorph,
  sameLayout,
  selectionFor,
  studyCourse,
} from "./session.ts";

const now = new Date(2026, 11, 3, 9);
const fixture = createFixture(now);
const empty = createWorkspace(now);
const wide = { fixture, now, viewport: "wide" } satisfies EngineContext;
const compact = { ...wide, viewport: "compact" } satisfies EngineContext;
const examText = "Prepare for my Data Structures midterm";
const assignmentText = "Complete the graph traversal lab";
const mixedText = "Revise Statistics and complete the design memo";

test("validated application promotes task navigation and retains equivalent layouts", () => {
  const exam = requestMorph(examText, wide);
  assert.equal(exam.decision, "apply");
  assert.equal(exam.blueprint.navigationIds[0], "courses");
  assert.equal(priorityTarget("courses", exam.blueprint), "data-structures");
  assert.equal(exam.blueprint.allModules.length, 6);
  const equivalent = requestMorph(
    "Get ready for the CS 204 final",
    wide,
    exam.blueprint,
  );
  assert.equal(equivalent.decision, "apply");
  assert.equal(sameLayout(exam.blueprint, equivalent.blueprint), true);
  assert.match(requestMessage(equivalent, true), /already fits/);
  const assignment = requestMorph(assignmentText, wide, exam.blueprint);
  assert.equal(assignment.blueprint.navigationIds[0], "assignments");
  assert.equal(
    priorityTarget("assignments", assignment.blueprint),
    "graph-traversal",
  );
  assert.notDeepEqual(
    exam.blueprint.primaryIds,
    assignment.blueprint.primaryIds,
  );
});

test("preserve decisions reject invalid application and leave a safe previous layout", () => {
  const prior = requestMorph(examText, wide);
  const malformed: typeof planObjective = (...args) => {
    const result = planObjective(...args);
    return {
      ...result,
      blueprint: { ...result.blueprint, primaryIds: [id.editor, id.editor] },
    };
  };
  const invalid = requestMorph(
    assignmentText,
    wide,
    prior.blueprint,
    malformed,
  );
  assert.equal(invalid.reason, "invalid-blueprint");
  assert.deepEqual(invalid.blueprint, prior.blueprint);
  assert.match(requestMessage(invalid, false), /did not pass validation/);
  const unknown = requestMorph("Order a pizza", wide, prior.blueprint);
  assert.equal(unknown.reason, "clarification");
  assert.deepEqual(unknown.blueprint, prior.blueprint);
  assert.match(requestMessage(unknown, false), /unchanged/);
});

test("unscoped goals reuse a manually selected assignment without replacing a named assignment", () => {
  const current = { assignmentId: "heuristic-review" } as const;
  const generic = requestMorph("Complete my assignment", wide);
  const context = { ...wide, ...selectionFor(generic.intent, current) };
  assert.equal(
    requestMorph("Complete my assignment", context).blueprint.assignmentId,
    current.assignmentId,
  );
  const named = requestMorph(assignmentText, wide);
  assert.equal(selectionFor(named.intent, current).assignmentId, undefined);
});

test("submission refreshes suggested steps and preserves placement and domain state", () => {
  const assignmentId = "graph-traversal";
  const draft = "Trace the queue from the library.";
  const editing = updateWorkspace(empty, {
    type: "assignment.edit",
    id: assignmentId,
    text: draft,
  });
  const accepted = requestMorph(assignmentText, {
    ...wide,
    workspace: editing,
  });
  const unrelated = requestMorph(
    examText,
    { ...wide, workspace: editing },
    accepted.blueprint,
  );
  assert.equal(unrelated.decision, "apply");
  assert.equal(editing.assignments[assignmentId]?.draft, draft);
  const submitted = updateWorkspace(editing, {
    type: "assignment.submit",
    id: assignmentId,
    reviewedDraft: draft,
    now,
  });
  const refreshed = refreshBlueprint(accepted, {
    ...wide,
    workspace: submitted,
  });
  assert.ok(refreshed);
  assert.ok(sameLayout(accepted.blueprint, refreshed));
  assert.ok(
    refreshed.steps.some(({ actionId }) => actionId === "read-submission"),
  );
  assert.ok(
    refreshed.steps.every(({ actionId }) => actionId !== "review-draft"),
  );
  assert.equal(submitted.assignments[assignmentId]?.draft, draft);
});

test("React renderer mounts registered widgets in blueprint order for exam, assignment and mixed goals", async () => {
  const server = await createServer({
    configFile: false,
    cacheDir: "node_modules/.vite-morph-test",
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, ws: false, watch: null },
  });
  try {
    type Props = {
      blueprint: Blueprint;
      fixture: typeof fixture;
      state: Workspace;
      now: Date;
      courseId?: Blueprint["courseId"];
      dispatch: DispatchWorkspace;
      storageWarning: boolean;
    };
    const { AdaptiveWorkspace } = (await server.ssrLoadModule(
      "/src/components/morph/AdaptiveWorkspace.tsx",
    )) as { AdaptiveWorkspace: ComponentType<Props> };
    const render = (text: string, context: EngineContext, state = empty) => {
      const result = requestMorph(text, { ...context, workspace: state });
      assert.equal(result.decision, "apply");
      const { blueprint } = result;
      const html = renderToStaticMarkup(
        createElement(AdaptiveWorkspace, {
          blueprint,
          fixture,
          state,
          now,
          courseId: studyCourse(result.intent, blueprint.courseId),
          dispatch: () => "saved" as const,
          storageWarning: false,
        }),
      );
      assert.deepEqual(
        [...html.matchAll(/data-widget-id="([^"]+)"/g)].map(
          (match) => match[1],
        ),
        [...blueprint.primaryIds, ...blueprint.secondaryIds],
      );
      for (const key of [...blueprint.primaryIds, ...blueprint.secondaryIds]) {
        assert.match(html, new RegExp(`\\bid="${key}"`));
      }
      return html;
    };
    assert.match(render(examText, wide), /Tracing graph searches/);
    const state = updateWorkspace(empty, {
      type: "assignment.edit",
      id: "graph-traversal",
      text: "Exact persisted draft",
    });
    const assignment = render(assignmentText, wide, state);
    assert.match(assignment, /Exact persisted draft/);
    assert.match(assignment, /Assignment brief/);
    const mixed = render(mixedText, compact);
    assert.match(mixed, /Confidence interval study sheet/);
    assert.match(mixed, /Heuristic review memo/);
  } finally {
    await server.close();
  }
});
