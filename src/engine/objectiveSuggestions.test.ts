import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture } from "../data/fixtures.ts";
import { createWorkspace, updateWorkspace } from "../store/domain.ts";
import { planObjective } from "./compose.ts";
import { objectiveSuggestions } from "./objectiveSuggestions.ts";

const now = new Date(2026, 11, 3, 9);

test("fixture suggestions use the local planning pipeline and do not mutate coursework", () => {
  const fixture = createFixture(now);
  const workspace = createWorkspace(now);
  const before = structuredClone(workspace);
  const suggestions = objectiveSuggestions(fixture, workspace.assignments, now);
  assert.deepEqual(
    suggestions.map(({ id }) => id),
    ["exam", "assignment", "deadlines"],
  );
  for (const { objective } of suggestions) {
    const plan = planObjective(objective, { now, fixture, workspace });
    assert.equal(plan.decision, "apply", objective);
    assert.equal(plan.intent.source, "rules");
  }
  assert.deepEqual(workspace, before);
});

test("suggestions prefer unfinished drafts and replace completed or expired work", () => {
  const fixture = createFixture(now);
  const workspace = updateWorkspace(createWorkspace(now), {
    type: "assignment.edit",
    id: "heuristic-review",
    text: "My draft",
  });
  const draft = objectiveSuggestions(fixture, workspace.assignments, now).find(
    ({ id }) => id === "assignment",
  );
  assert.match(draft?.label ?? "", /^Resume Heuristic review memo$/);
  const submitted = updateWorkspace(workspace, {
    type: "assignment.submit",
    id: "heuristic-review",
    reviewedDraft: "My draft",
    now,
  });
  const next = objectiveSuggestions(fixture, submitted.assignments, now);
  assert.equal(
    next.find(({ id }) => id === "assignment")?.label,
    "Complete Graph traversal lab",
  );
  const later = new Date(2026, 11, 10, 9);
  const statsExam = objectiveSuggestions(fixture, {}, later);
  assert.deepEqual(
    statsExam.map(({ id }) => id),
    ["exam"],
  );
  assert.equal(
    planObjective(statsExam[0].objective, { fixture, now: later }).intent
      .goals[0].type,
    "exam",
  );
});
