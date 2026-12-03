import { createFixture } from "../data/fixtures.ts";
import { createWorkspace } from "../store/domain.ts";
import { planObjective } from "./compose.ts";
import type { EngineContext } from "./context.ts";
import { corpus } from "./intentCorpus.ts";

const now = new Date(2026, 11, 3, 9);
const personalized = process.argv.includes("--personalized");
const context: EngineContext = {
  now,
  fixture: createFixture(now),
  workspace: createWorkspace(now),
  ...(personalized
    ? {
        viewport: "wide",
        preferences: { contrast: "high", textScale: 1.25, focusMode: true },
        requirements: { keyboard: true, noMotion: true },
        pinnedIds: ["study-resources", "assignment-editor"],
        feedbackByIntent: { exam: { "study-resources": 0.6 } },
      }
    : {}),
};
const warmupCycles = 10;
const measuredCycles = 100;

for (let cycle = 0; cycle < warmupCycles; cycle += 1) {
  for (const { text } of corpus) planObjective(text, context);
}
const samples: number[] = [];
for (let cycle = 0; cycle < measuredCycles; cycle += 1) {
  for (const { text } of corpus) {
    const start = performance.now();
    planObjective(text, context);
    samples.push(performance.now() - start);
  }
}
samples.sort((a, b) => a - b);
const percentile = (fraction: number) =>
  Number(samples[Math.ceil(samples.length * fraction) - 1].toFixed(4));
console.log(
  JSON.stringify({
    node: process.version,
    platform: process.platform,
    profile: personalized ? "personalized" : "default",
    warmup: warmupCycles * corpus.length,
    samples: samples.length,
    medianMs: percentile(0.5),
    p95Ms: percentile(0.95),
    ...(process.argv.includes("--samples")
      ? { sortedSamplesMs: samples.map((sample) => Number(sample.toFixed(4))) }
      : {}),
  }),
);

for (const objective of [
  "Prepare for my Data Structures midterm",
  "Submit the graph traversal lab",
  "Revise for the stats midterm tomorrow and finish the heuristic memo by Friday",
]) {
  const { decision, intent, blueprint } = planObjective(objective, {
    ...context,
    viewport: objective.includes("Friday") ? "compact" : "wide",
  });
  console.log(
    JSON.stringify({
      objective,
      decision,
      goals: intent.goals,
      assignmentId: blueprint.assignmentId,
      primaryIds: blueprint.primaryIds,
      secondaryIds: blueprint.secondaryIds,
      navigationIds: blueprint.navigationIds,
      dependencies: blueprint.dependencies,
      steps: blueprint.steps.map(({ actionId }) => actionId),
      top: blueprint.ranking[0],
    }),
  );
}
