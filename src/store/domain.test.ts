import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture, dateAt, questions } from "../data/fixtures.ts";
import {
  createWorkspace,
  limits,
  loadWorkspace,
  saveWorkspace,
  storageKey,
  storageUnavailable,
  updateWorkspace,
  type WorkspaceStorage,
} from "./domain.ts";

const sampleStart = new Date(2026, 11, 3, 9);
const id = "graph-traversal";

function memoryStorage(): WorkspaceStorage {
  const records = new Map<string, string>();
  return {
    getItem: (key) => records.get(key) ?? null,
    setItem: (key, value) => {
      records.set(key, value);
    },
  };
}

test("sample deadlines and exams follow the injected calendar clock", () => {
  const fixture = createFixture(sampleStart);
  assert.equal(
    fixture.assignments[0].dueAt.getTime(),
    dateAt(sampleStart, 1, 23, 59).getTime(),
  );
  assert.equal(
    fixture.assignments.filter(({ dueAt }) => dueAt < sampleStart).length,
    1,
  );
  assert.equal(
    fixture.events.filter(
      ({ kind, date }) => kind === "Exam" && date > sampleStart,
    ).length,
    2,
  );
});

test("drafts, objective, and notes rehydrate with the original demo clock", () => {
  const storage = memoryStorage();
  const initial = loadWorkspace(storage, sampleStart).state;
  const draft = "BFS visits the library first.\nDFS uses a stack.";
  let state = updateWorkspace(initial, {
    type: "assignment.edit",
    id,
    text: draft,
  });
  state = updateWorkspace(state, {
    type: "objective.save",
    text: "  Finish the graph lab  ",
  });
  state = updateWorkspace(state, {
    type: "note.edit",
    id: "graph-lab",
    text: "Trace from the library.",
  });
  assert.equal(initial.assignments[id], undefined);
  assert.equal(saveWorkspace(storage, state), true);
  const reopened = loadWorkspace(storage, dateAt(sampleStart, 1));
  assert.equal(reopened.warning, "");
  assert.equal(reopened.state.anchor, sampleStart.toISOString());
  assert.equal(reopened.state.assignments[id]?.draft, draft);
  assert.equal(reopened.state.objective, "Finish the graph lab");
  assert.equal(reopened.state.notes["graph-lab"], "Trace from the library.");
});

test("one confirmed submission rehydrates as immutable and repeated submissions have no effect", () => {
  const storage = memoryStorage();
  const draft = "Trace both searches from the library.";
  const edited = updateWorkspace(createWorkspace(sampleStart), {
    type: "assignment.edit",
    id,
    text: draft,
  });
  const submission = {
    type: "assignment.submit",
    id,
    reviewedDraft: draft,
    now: sampleStart,
  } as const;
  assert.equal(edited.assignments[id]?.submittedAt, undefined);
  assert.equal(
    saveWorkspace(storage, updateWorkspace(edited, submission)),
    true,
  );
  const reopened = loadWorkspace(storage, dateAt(sampleStart, 1)).state;
  assert.deepEqual(reopened.assignments[id], {
    draft,
    submittedAt: sampleStart.toISOString(),
  });
  assert.equal(
    updateWorkspace(reopened, { ...submission, now: dateAt(sampleStart, 1) }),
    reopened,
  );
  assert.equal(
    updateWorkspace(reopened, {
      type: "assignment.edit",
      id,
      text: "Changed.",
    }),
    reopened,
  );
});

test("submission rejects whitespace and a draft changed since review", () => {
  const initial = createWorkspace(sampleStart);
  const blank = updateWorkspace(initial, {
    type: "assignment.edit",
    id,
    text: " \n  ",
  });
  assert.equal(
    updateWorkspace(blank, {
      type: "assignment.submit",
      id,
      reviewedDraft: " \n  ",
      now: sampleStart,
    }),
    blank,
  );
  const revised = updateWorkspace(blank, {
    type: "assignment.edit",
    id,
    text: "Revision two.",
  });
  assert.equal(
    updateWorkspace(revised, {
      type: "assignment.submit",
      id,
      reviewedDraft: "Revision one.",
      now: sampleStart,
    }),
    revised,
  );
});

test("invalid snapshots recover without rewriting storage", () => {
  const storage = memoryStorage();
  for (const bad of [
    "{",
    JSON.stringify({ ...createWorkspace(sampleStart), version: 99 }),
    JSON.stringify({
      ...createWorkspace(sampleStart),
      assignments: {
        [id]: { draft: " ", submittedAt: sampleStart.toISOString() },
      },
    }),
  ]) {
    storage.setItem(storageKey, bad);
    const loaded = loadWorkspace(storage, sampleStart);
    assert.deepEqual(loaded.state, createWorkspace(sampleStart));
    assert.match(loaded.warning, /could not be read/);
    assert.equal(storage.getItem(storageKey), bad);
  }
});

test("unavailable storage is reported and user input is bounded", () => {
  const storage = {
    getItem: () => {
      throw new Error("Access denied");
    },
    setItem: () => {
      throw new Error("Quota exceeded");
    },
  };
  const { state, warning } = loadWorkspace(storage, sampleStart);
  assert.equal(warning, storageUnavailable);
  const updated = updateWorkspace(state, {
    type: "assignment.edit",
    id,
    text: "x".repeat(limits.draft + 1),
  });
  assert.equal(updated.assignments[id]?.draft.length, limits.draft);
  assert.equal(saveWorkspace(storage, updated), false);
});

test("quiz requires all answers, persists a checked attempt, and resets", () => {
  const storage = memoryStorage();
  let state = createWorkspace(sampleStart);
  assert.equal(updateWorkspace(state, { type: "quiz.check" }), state);
  assert.equal(
    updateWorkspace(state, {
      type: "quiz.answer",
      id: questions[0].id,
      answer: 9,
    }),
    state,
  );
  for (const question of questions) {
    state = updateWorkspace(state, {
      type: "quiz.answer",
      id: question.id,
      answer: question.correct,
    });
  }
  state = updateWorkspace(state, { type: "quiz.check" });
  assert.equal(state.quiz.checked, true);
  assert.equal(
    updateWorkspace(state, {
      type: "quiz.answer",
      id: questions[0].id,
      answer: 0,
    }),
    state,
  );
  assert.equal(saveWorkspace(storage, state), true);
  const reopened = loadWorkspace(storage, sampleStart).state;
  assert.deepEqual(reopened.quiz, state.quiz);
  assert.deepEqual(updateWorkspace(reopened, { type: "quiz.reset" }).quiz, {
    answers: {},
    checked: false,
  });
});
