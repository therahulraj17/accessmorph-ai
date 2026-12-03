import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture } from "../data/fixtures.ts";
import { widgetIds as id, type WidgetId } from "../data/workspaceIds.ts";
import { resolveContext, type EngineContext } from "../engine/context.ts";
import { validateBlueprint } from "../engine/validate.ts";
import { createWorkspace, updateWorkspace } from "../store/domain.ts";
import {
  freshPersonalization,
  legacyPreferencesKey,
  loadPersonalization,
  personalizationKey,
  rankingFeedback,
  savePersonalization,
  updatePersonalization,
} from "../store/personalization.ts";
import {
  layoutHistoryLimit,
  rememberLayout,
  restoreLayout,
  type LayoutEntry,
  type LayoutHistory,
} from "./history.ts";
import { requestMorph } from "./session.ts";

const now = new Date(2026, 11, 3, 9);
const context = {
  now,
  fixture: createFixture(now),
  viewport: "compact",
} satisfies EngineContext;
const exam = "Prepare for the Data Structures midterm";
const assignment = "Complete the graph traversal lab";
function memory() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, raw: string) => {
      values.set(key, raw);
    },
  };
}

test("personalization persists, migrates a legacy record, and filters malformed fields", () => {
  const storage = memory();
  storage.setItem(
    legacyPreferencesKey,
    JSON.stringify({
      version: 1,
      preferences: { contrast: "high", textScale: 1.5, reducedMotion: true },
      pinnedIds: [id.notes, id.notes, "unknown"],
    }),
  );
  const migrated = loadPersonalization(storage);
  assert.equal(migrated.warning, "");
  assert.deepEqual(migrated.state, {
    version: 2,
    settings: { contrast: "high", textScale: 1.5, reducedMotion: true },
    pins: [id.notes],
    votes: {},
  });
  assert.ok(storage.getItem(personalizationKey));
  const changed = updatePersonalization(migrated.state, {
    type: "settings",
    settings: { focusMode: true, comfortable: true },
  });
  assert.equal(savePersonalization(storage, changed), true);
  assert.deepEqual(loadPersonalization(storage).state, changed);
  storage.setItem(
    personalizationKey,
    JSON.stringify({
      version: 2,
      settings: { textScale: 80, reducedMotion: "yes" },
      pins: ["__proto__"],
      votes: { exam: { [id.notes]: 100, [id.agenda]: -1 } },
    }),
  );
  assert.deepEqual(loadPersonalization(storage).state, {
    ...freshPersonalization(),
    votes: { exam: { [id.agenda]: -1 } },
  });
  storage.setItem(personalizationKey, "{");
  assert.match(loadPersonalization(storage).warning, /could not be read/);
  assert.equal(storage.getItem(personalizationKey), "{");
});

test("settings and pins reset independently, and invalid pin IDs are ignored", () => {
  const start = freshPersonalization();
  const settings = updatePersonalization(start, {
    type: "settings",
    settings: { textScale: 1.25 },
  });
  const pinned = updatePersonalization(settings, {
    type: "pin",
    id: id.notes,
    pinned: true,
  });
  assert.equal(
    updatePersonalization(pinned, {
      type: "pin",
      id: "bad" as WidgetId,
      pinned: true,
    }),
    pinned,
  );
  assert.deepEqual(
    updatePersonalization(pinned, { type: "reset", target: "settings" }).pins,
    [id.notes],
  );
  assert.deepEqual(
    updatePersonalization(pinned, { type: "reset", target: "pins" }).settings,
    settings.settings,
  );
});

test("pins stay primary when eligible and explain applicable constraints", () => {
  const trusted = {
    ...context,
    preferences: {
      reducedMotion: false as const,
      contrast: "high" as const,
      textScale: 1.5 as const,
      focusMode: true,
    },
    requirements: { keyboard: true, noMotion: true },
    pinnedIds: [id.notes, id.practice, id.editor],
  };
  const result = requestMorph("Revise Statistics", trusted);
  const resolved = resolveContext(trusted, result.intent);
  assert.equal(validateBlueprint(result.blueprint, resolved), true);
  assert.equal(resolved.primaryLimit, 2);
  assert.equal(result.blueprint.preferences.reducedMotion, true);
  assert.ok(result.blueprint.primaryIds.includes(id.notes));
  assert.match(
    resolved.excluded.get(id.practice) ?? "",
    /only available for Data Structures/,
  );
  assert.match(resolved.excluded.get(id.editor) ?? "", /Choose an assignment/);
  const denied = resolveContext(
    { ...trusted, permissions: [], pinnedIds: [id.notes] },
    result.intent,
  );
  assert.match(denied.excluded.get(id.notes) ?? "", /access/);
  const assigned = requestMorph(assignment, trusted);
  const shown = [
    ...assigned.blueprint.primaryIds,
    ...assigned.blueprint.secondaryIds,
  ];
  assert.ok(shown.includes(id.editor) && shown.includes(id.brief));
});

test("feedback is bounded, context-specific and idempotent, with neutral reset", () => {
  const untrained = requestMorph(exam, context);
  const positive = {
    type: "vote",
    goals: ["exam"],
    ids: [id.notes, id.notes],
    vote: 1,
    blueprint: untrained.blueprint,
  } as const;
  const trained = updatePersonalization(freshPersonalization(), positive);
  assert.equal(updatePersonalization(trained, positive), trained);
  const plan = (text: string, personal: typeof trained) =>
    requestMorph(text, {
      ...context,
      feedbackByIntent: rankingFeedback(personal.votes),
    });
  const score = (result: typeof untrained) =>
    result.blueprint.ranking.find((widget) => widget.id === id.notes)?.factors
      .history;
  const next = plan(exam, trained);
  assert.equal(score(next), 0.8);
  assert.deepEqual(next, plan(exam, trained));
  assert.equal(score(plan(assignment, trained)), 0.5);
  const negative = updatePersonalization(trained, { ...positive, vote: -1 });
  assert.equal(score(plan(exam, negative)), 0.2);
  assert.equal(
    score(
      plan(
        exam,
        updatePersonalization(trained, { type: "reset", target: "votes" }),
      ),
    ),
    0.5,
  );
});

test("layout history is bounded and rebuilds invalid or incompatible snapshots", () => {
  const entry: LayoutEntry = {
    text: exam,
    selection: {},
    result: requestMorph(exam, context),
  };
  let history: LayoutHistory = [null];
  for (let i = 0; i < 20; i++) history = rememberLayout(history, entry);
  assert.equal(history.length, layoutHistoryLimit);
  const malformed = {
    ...entry,
    result: {
      ...entry.result,
      blueprint: {
        ...entry.result.blueprint,
        primaryIds: ["invalid" as WidgetId],
      },
    },
  };
  const restored = restoreLayout([null, malformed], {
    ...context,
    pinnedIds: [id.notes],
  });
  assert.equal(restored.recovered, true);
  assert.ok(restored.entry?.result.blueprint.primaryIds.includes(id.notes));
  assert.equal(restored.remaining.length, 1);
  assert.equal(restoreLayout(restored.remaining, context).entry, null);
});

test("restoration keeps the latest assignment, receipt, note and quiz state", () => {
  const entry: LayoutEntry = {
    text: assignment,
    selection: {},
    result: requestMorph(assignment, context),
  };
  let state = createWorkspace(now);
  state = updateWorkspace(state, {
    type: "assignment.edit",
    id: "graph-traversal",
    text: "Submitted text",
  });
  state = updateWorkspace(state, {
    type: "assignment.submit",
    id: "graph-traversal",
    reviewedDraft: "Submitted text",
    now,
  });
  state = updateWorkspace(state, {
    type: "assignment.edit",
    id: "heuristic-review",
    text: "Current draft",
  });
  state = updateWorkspace(state, {
    type: "note.edit",
    id: "graph-lab",
    text: "Updated note",
  });
  state = updateWorkspace(state, {
    type: "quiz.answer",
    id: "shortest-path",
    answer: 1,
  });
  const snapshot = structuredClone(state);
  const restored = restoreLayout([entry], { ...context, workspace: state });
  assert.deepEqual(
    restored.entry?.result.blueprint.primaryIds,
    entry.result.blueprint.primaryIds,
  );
  assert.ok(
    restored.entry?.result.blueprint.steps.some(
      (step) => step.actionId === "read-submission",
    ),
  );
  assert.deepEqual(state, snapshot);
});
