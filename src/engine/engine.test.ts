import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture } from "../data/fixtures.ts";
import { widgetIds as id } from "../data/workspaceIds.ts";
import {
  createWorkspace,
  decodeWorkspace,
  updateWorkspace,
} from "../store/domain.ts";
import { chooseBlueprint, planObjective, safeBlueprint } from "./compose.ts";
import { neutral, resolveContext } from "./context.ts";
import { interpretIntent, minimumConfidence } from "./intent.ts";
import { corpus } from "./intentCorpus.ts";
import { rankWidgets, weightedScore } from "./rank.ts";
import {
  baselineIds,
  registry,
  registryGraphValid,
  validDependencyGraph,
} from "./registry.ts";
import { validateBlueprint } from "./validate.ts";

const now = new Date(2026, 11, 3, 9);
const fixture = createFixture(now);
const assignmentId = "graph-traversal";

test("labeled English intent corpus", async (context) => {
  for (const example of corpus) {
    await context.test(example.label, () => {
      const intent = interpretIntent(example.text, now);
      assert.deepEqual(
        intent.goals.map(({ type }) => type),
        example.goals,
      );
      assert.equal(intent.courseId, example.course);
      assert.equal(intent.clarification, example.clarification);
      assert.equal(
        intent.needsClarification,
        example.clarification !== undefined,
      );
      if (example.preferences)
        assert.deepEqual(intent.preferences, example.preferences);
      if (example.urgency !== undefined)
        assert.equal(intent.urgency, example.urgency);
      if (example.time)
        assert.ok(
          intent.goals.some(({ times }) =>
            times.some(({ kind }) => kind === example.time),
          ),
        );
      if (intent.goals.length)
        assert.ok(
          Math.abs(
            intent.goals.reduce((sum, { weight }) => sum + weight, 0) - 1,
          ) < 1e-10,
        );
      if (!intent.needsClarification)
        assert.ok(intent.confidence >= minimumConfidence);
    });
  }
});

test("deadline questions avoid assignment editing and retain explicit time and subject", () => {
  const result = interpretIntent(
    "When is the heuristic review memo due? Show deadlines through Tuesday",
    now,
  );
  assert.ok(!result.needsClarification);
  assert.deepEqual(
    result.goals.map(({ type, courseId }) => [type, courseId]),
    [
      ["deadlines", "interaction-design"],
      ["deadlines", undefined],
    ],
  );
  assert.deepEqual(result.goals[1].times, [{ kind: "weekday", day: 2 }]);
});

test("scope-aware negation honors different courses and clarifies ambiguous or prohibited requests", () => {
  const distinct = interpretIntent(
    "Don't show DES210 notes; read STA201 notes",
    now,
  );
  assert.ok(!distinct.needsClarification);
  assert.equal(distinct.goals[0].courseId, "applied-statistics");
  for (const text of [
    "Don't show CS204 notes; open the Data Structures notes",
    "Show deadlines for Monday or Tuesday",
    "Show the deadlines and move the due date",
    "Upload my graph traversal draft to the class portal",
    "Automatically submit the heuristic review memo",
  ]) {
    assert.ok(interpretIntent(text, now).needsClarification, text);
  }
});

test("exam and assignment plans prioritize different real widgets with the same registry", () => {
  const exam = planObjective("Prepare for my Data Structures midterm", {
    now,
    fixture,
  });
  const assignment = planObjective("Submit the graph traversal lab", {
    now,
    fixture,
  });
  assert.equal(exam.decision, "apply");
  assert.equal(exam.blueprint.courseId, "data-structures");
  assert.equal(assignment.decision, "apply");
  assert.ok(exam.blueprint.primaryIds.includes(id.practice));
  assert.ok(exam.blueprint.primaryIds.includes(id.resources));
  assert.ok(assignment.blueprint.primaryIds.includes(id.editor));
  assert.ok(assignment.blueprint.primaryIds.includes(id.brief));
  assert.notDeepEqual(
    exam.blueprint.navigationIds,
    assignment.blueprint.navigationIds,
  );
  assert.deepEqual(assignment.blueprint.dependencies, [
    { id: id.editor, requires: [id.brief] },
  ]);
  const steps = assignment.blueprint.steps.map(({ actionId }) => actionId);
  assert.ok(steps.indexOf("read-brief") < steps.indexOf("edit-draft"));
  assert.ok(steps.indexOf("edit-draft") < steps.indexOf("review-draft"));
  assert.ok(!steps.includes("submit"));
  assert.equal(
    planObjective("Practice Applied Statistics questions").intent.clarification,
    "unavailable-practice",
  );
});

test("mixed objectives retain each goal and its own course and deadline scope", () => {
  const result = planObjective(
    "Revise for the stats midterm tomorrow and finish the heuristic memo by Friday",
    { now, fixture, viewport: "compact" },
  );
  assert.equal(result.decision, "apply");
  assert.deepEqual(
    result.intent.goals.map(({ courseId, times }) => [courseId, times]),
    [
      ["applied-statistics", [{ kind: "tomorrow" }]],
      ["interaction-design", [{ kind: "weekday", day: 5 }]],
    ],
  );
  assert.equal(result.blueprint.assignmentId, "heuristic-review");
  const visible = [
    ...result.blueprint.primaryIds,
    ...result.blueprint.secondaryIds,
  ];
  assert.ok(visible.includes(id.resources));
  assert.ok(visible.includes(id.editor));
  assert.ok(!visible.includes(id.practice));
});

test("rank factors stay bounded and missing feedback and deadlines are neutral", () => {
  const ordinary = interpretIntent("Submit the graph traversal lab");
  const urgent = interpretIntent("Submit the graph traversal lab immediately");
  const baseline = rankWidgets(ordinary, resolveContext({}, ordinary));
  const baselineEditor = baseline.find(({ id: key }) => key === id.editor);
  assert.equal(baselineEditor?.factors.history, neutral);
  assert.equal(baselineEditor?.factors.urgency, neutral);
  assert.equal(baselineEditor?.factors.preferences, neutral);
  assert.equal(baselineEditor?.factors.device, neutral);
  const context = {
    viewport: "compact" as const,
    now,
    fixture,
    deadlineUrgencyById: {
      [id.editor]: -20,
      [id.brief]: 56,
      [id.notes]: Number.NaN,
    },
    feedbackByIntent: {
      assignment: {
        [id.editor]: 400,
        [id.brief]: -100,
        [id.notes]: Number.NaN,
      },
    },
  };
  const ranking = rankWidgets(urgent, resolveContext(context, urgent));
  const editor = ranking.find(({ id: key }) => key === id.editor);
  const brief = ranking.find(({ id: key }) => key === id.brief);
  assert.equal(editor?.factors.urgency, 1);
  assert.equal(editor?.factors.history, 1);
  assert.equal(brief?.factors.history, 0);
  assert.equal(brief?.factors.urgency, 1);
  for (const item of ranking) {
    assert.ok(
      [...Object.values(item.factors), item.score].every(
        (value) => value >= 0 && value <= 1,
      ),
    );
    assert.equal(item.score, weightedScore(item.factors));
    assert.match(item.explanation, /possible score points/);
  }
  assert.equal(
    ranking.find(({ id: key }) => key === id.notes)?.factors.history,
    neutral,
  );
});

test("actual deadlines and feedback change scores while preference and viewport context compose", () => {
  const context = {
    now,
    fixture,
    viewport: "wide" as const,
    feedbackByIntent: { assignment: { [id.editor]: 1 } },
  };
  const wide = planObjective(
    "Submit the graph traversal lab",
    context,
  ).blueprint;
  const compact = planObjective(
    "Submit the graph traversal lab and use larger text",
    { ...context, viewport: "compact" },
  ).blueprint;
  const editor = wide.ranking.find(({ id: key }) => key === id.editor);
  const compactEditor = compact.ranking.find(
    ({ id: key }) => key === id.editor,
  );
  assert.ok(editor && compactEditor);
  assert.equal(editor.factors.urgency, 0.72);
  assert.equal(editor.factors.history, 1);
  assert.ok(compactEditor.factors.device < editor.factors.device);
  assert.ok(compactEditor.factors.preferences < neutral);
  const reset = planObjective("Submit the graph traversal lab", {
    now,
    fixture,
  }).blueprint;
  assert.equal(
    reset.ranking.find(({ id: key }) => key === id.editor)?.factors.history,
    neutral,
  );
});

test("ties are deterministic and previous order breaks near-score ties only within a band", () => {
  const objective = "Show me an overview";
  const first = planObjective(objective).blueprint;
  assert.deepEqual(first, planObjective(objective).blueprint);
  const ordering = first.ranking.map(({ id: key }) => key);
  assert.ok(ordering.indexOf(id.deadline) < ordering.indexOf(id.courses));
  const stable = planObjective(objective, {
    previousOrder: [id.courses, id.deadline],
  }).blueprint.ranking.map(({ id: key }) => key);
  assert.ok(stable.indexOf(id.courses) < stable.indexOf(id.deadline));
  assert.equal(stable[0], ordering[0]);
});

test("mandatory constraints filter independently and only eligible pins can exceed the compact limit", () => {
  const limited = planObjective(
    "Submit the graph traversal lab with less motion and focus mode",
    {
      viewport: "compact",
      requirements: { keyboard: true, noMotion: true, maxDensity: "balanced" },
      preferences: { reducedMotion: false },
      permissions: ["coursework.read"],
      pinnedIds: [
        id.editor,
        id.notes,
        id.practice,
        id.courses,
        id.agenda,
        id.deadline,
      ],
    },
  ).blueprint;
  assert.deepEqual(limited.primaryIds, [id.courses, id.agenda, id.deadline]);
  assert.equal(limited.preferences.reducedMotion, true);
  assert.equal(limited.preferences.focusMode, true);
  assert.ok(
    !limited.ranking.some(({ id: key }) =>
      [id.editor, id.notes, id.practice, id.calendar].some(
        (blocked) => blocked === key,
      ),
    ),
  );
  assert.deepEqual(
    planObjective("Overview", { permissions: [] }).blueprint.allModules,
    ["overview"],
  );
  const explicit = planObjective("Show deadlines with high contrast", {
    preferences: { contrast: "standard" },
  });
  assert.equal(explicit.blueprint.preferences.contrast, "standard");
});

test("dependency cycles, missing registry edges and malformed serialized blueprints are rejected", () => {
  assert.equal(registryGraphValid, true);
  assert.equal(validDependencyGraph({ a: ["b"], b: ["a"] }), false);
  assert.equal(validDependencyGraph({ a: ["missing"] }), false);
  assert.equal(validDependencyGraph({ a: ["b", "b"], b: [] }), false);
  const context = { fixture, now, viewport: "compact" as const };
  const { blueprint, intent } = planObjective(
    "Submit the graph traversal lab",
    context,
  );
  const resolved = resolveContext(context, intent);
  assert.equal(
    validateBlueprint(JSON.parse(JSON.stringify(blueprint)), resolved),
    true,
  );
  for (const bad of [
    { ...blueprint, primaryIds: ["unknown"] },
    { ...blueprint, primaryIds: [id.editor, id.editor] },
    { ...blueprint, secondaryIds: [blueprint.primaryIds[0]] },
    { ...blueprint, primaryIds: [id.editor], secondaryIds: [] },
    { ...blueprint, allModules: ["assignments"] },
    {
      ...blueprint,
      steps: [
        {
          componentId: id.editor,
          actionId: "auto-submit",
          label: "Submit silently",
        },
      ],
    },
    { ...blueprint, ranking: [{ ...blueprint.ranking[0], score: Number.NaN }] },
    {
      ...blueprint,
      primaryIds: [id.editor, id.brief, id.assignments, id.deadline],
    },
  ])
    assert.equal(validateBlueprint(bad, resolved), false);
  assert.deepEqual(new Set(Object.keys(registry)), new Set(Object.values(id)));
});

test("unsupported or invalid plans preserve the previous safe blueprint or use a constrained baseline", () => {
  const previous = planObjective(
    "Submit the graph traversal lab with focus mode",
  ).blueprint;
  const fallback = planObjective("Buy a pizza", {}, previous);
  assert.equal(fallback.decision, "preserve");
  assert.equal(fallback.reason, "clarification");
  assert.equal(fallback.blueprint, previous);
  const invalid = chooseBlueprint(
    { primaryIds: ["bad"] },
    interpretIntent("Show deadlines"),
    {},
  );
  assert.equal(invalid.decision, "preserve");
  assert.equal(invalid.reason, "invalid-blueprint");
  assert.deepEqual(invalid.blueprint.primaryIds, [...baselineIds]);
  assert.equal(validateBlueprint(invalid.blueprint, resolveContext({})), true);
  const locked = safeBlueprint({ permissions: [] }, previous);
  assert.deepEqual(locked.navigationIds, ["overview"]);
  assert.deepEqual(locked.primaryIds, []);
});

test("planning is read-only across stored drafts, submissions, notes and quiz responses", () => {
  let workspace = createWorkspace(now);
  workspace = updateWorkspace(workspace, {
    type: "assignment.edit",
    id: assignmentId,
    text: "Graph response.",
  });
  workspace = updateWorkspace(workspace, {
    type: "assignment.submit",
    id: assignmentId,
    reviewedDraft: "Graph response.",
    now,
  });
  workspace = updateWorkspace(workspace, {
    type: "assignment.edit",
    id: "heuristic-review",
    text: "Still editing.",
  });
  workspace = updateWorkspace(workspace, {
    type: "note.edit",
    id: "graph-lab",
    text: "Review the frontier.",
  });
  workspace = updateWorkspace(workspace, {
    type: "quiz.answer",
    id: "shortest-path",
    answer: 1,
  });
  const snapshot = JSON.stringify(workspace);
  const context = { now, fixture, workspace };
  const a = planObjective("Prepare for the DSA exam", context);
  const b = planObjective(
    "Submit the graph traversal lab",
    context,
    a.blueprint,
  );
  assert.ok(
    b.blueprint.steps.some(({ actionId }) => actionId === "read-submission"),
  );
  assert.ok(
    !b.blueprint.steps.some(({ actionId }) => actionId === "edit-draft"),
  );
  assert.equal(
    planObjective("Some unrelated request", context, b.blueprint).decision,
    "preserve",
  );
  assert.deepEqual(workspace, decodeWorkspace(snapshot));
  assert.equal(JSON.stringify(workspace), snapshot);
});
