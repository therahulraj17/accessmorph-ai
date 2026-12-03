import { readFileSync } from "node:fs";
import { createFixture } from "../../src/data/fixtures.ts";
import { planObjective } from "../../src/engine/compose.ts";
import { eligibleModelGoals } from "../../src/engine/modelIntent.ts";
import { createWorkspace } from "../../src/store/domain.ts";

const corpus = JSON.parse(
  readFileSync(new URL("holdout.json", import.meta.url)),
);
const now = new Date(2026, 11, 3, 9);
const context = {
  now,
  fixture: createFixture(now),
  workspace: createWorkspace(now),
  viewport: "wide",
};
const rows = corpus.map((expected) => {
  const { intent, decision } = planObjective(expected.text, context);
  const goals = intent.goals.map((goal) =>
    [goal.type, goal.courseId, goal.assignmentId].filter(Boolean).join(":"),
  );
  const times = intent.goals.flatMap((goal) =>
    goal.times.map(({ kind }) => kind),
  );
  const applied = decision === "apply";
  let result = "incorrect";
  if (expected.clarify)
    result = applied ? "falsePositive" : "correctClarification";
  else if (
    applied &&
    [...expected.goals].sort().join("|") === [...goals].sort().join("|") &&
    (!expected.time || times.includes(expected.time)) &&
    (expected.urgency === undefined || intent.urgency === expected.urgency) &&
    Object.entries(expected.preferences ?? {}).every(
      ([key, value]) => intent.preferences[key] === value,
    )
  )
    result = "correctInterpretation";
  return {
    expected,
    result,
    actual: {
      decision,
      goals,
      times,
      urgency: intent.urgency,
      preferences: intent.preferences,
      clarification: intent.clarification,
      modelEligible: eligibleModelGoals(expected.text, intent),
    },
  };
});
function tally(items) {
  const counts = {
    total: items.length,
    correctInterpretation: 0,
    correctClarification: 0,
    incorrect: 0,
    falsePositive: 0,
  };
  for (const row of items) counts[row.result] += 1;
  return counts;
}
const categories = [...new Set(corpus.map(({ category }) => category))];
console.log(
  JSON.stringify(
    {
      engine: "local deterministic",
      liveModelEvaluation: "not run",
      fixtureClock: "2026-12-03 09:00 local",
      summary: tally(rows),
      eligibleForModel: rows
        .filter(({ actual }) => actual.modelEligible.length)
        .map(({ expected }) => expected.id),
      byCategory: Object.fromEntries(
        categories.map((category) => [
          category,
          tally(rows.filter(({ expected }) => expected.category === category)),
        ]),
      ),
      rows,
    },
    null,
    2,
  ),
);
