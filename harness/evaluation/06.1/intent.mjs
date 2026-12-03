import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createFixture } from "../../../src/data/fixtures.ts";
import { planObjective } from "../../../src/engine/compose.ts";
import { eligibleModelGoals } from "../../../src/engine/modelIntent.ts";
import { createWorkspace } from "../../../src/store/domain.ts";

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const read = (path) => readFileSync(new URL(path, import.meta.url));
const interpreterSha256 = hash(read("../../../src/engine/intent.ts"));
const mode = process.argv[2] ?? "fresh";
const formatter = (data) => `${JSON.stringify(data, null, 2)}\n`;

if (mode === "regression") {
  const replay = spawnSync(
    process.execPath,
    [fileURLToPath(new URL("../intent.mjs", import.meta.url))],
    { encoding: "utf8" },
  );
  if (replay.status !== 0)
    throw new Error(replay.stderr || "Regression evaluator failed");
  console.log(
    JSON.stringify(
      {
        evaluation: "Regression replay of the original Phase 06 holdout",
        interpreterSha256,
        ...JSON.parse(replay.stdout),
      },
      null,
      2,
    ),
  );
} else {
  const bytes = read("fresh-corpus.json");
  const corpus = JSON.parse(bytes);
  const now = new Date(2026, 11, 3, 9);
  const context = {
    now,
    fixture: createFixture(now),
    workspace: createWorkspace(now),
    viewport: "wide",
  };
  const rows = corpus.map((expected) => {
    const { intent, decision } = planObjective(expected.text, context);
    const goals = intent.goals.map(({ type, courseId, assignmentId }) =>
      [type, courseId, assignmentId].filter(Boolean).join(":"),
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
    const actual = {
      decision,
      goals,
      times,
      urgency: intent.urgency,
      preferences: intent.preferences,
      clarification: intent.clarification,
      modelEligible: eligibleModelGoals(expected.text, intent),
    };
    return { expected, result, actual };
  });
  const tally = (items) => {
    const counts = {
      total: items.length,
      correctInterpretation: 0,
      correctClarification: 0,
      incorrect: 0,
      falsePositive: 0,
    };
    for (const row of items) counts[row.result] += 1;
    return counts;
  };
  const categories = [...new Set(corpus.map(({ category }) => category))];
  const report = {
    evaluation:
      mode === "first-pass"
        ? "Fresh internal first pass"
        : "Fresh corpus replay",
    liveModelEvaluation: "not run",
    fixtureClock: "2026-12-03 09:00 local",
    corpusSha256: hash(bytes),
    interpreterSha256,
    summary: tally(rows),
    byCategory: Object.fromEntries(
      categories.map((category) => [
        category,
        tally(rows.filter(({ expected }) => expected.category === category)),
      ]),
    ),
    rows,
  };
  if (mode === "first-pass")
    writeFileSync(
      new URL("fresh-first-pass.json", import.meta.url),
      formatter(report),
      { flag: "wx" },
    );
  console.log(formatter(report).trimEnd());
}
