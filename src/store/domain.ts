import {
  assignmentIds,
  noteIds,
  questions,
  type AssignmentId,
  type NoteId,
  type QuestionId,
} from "../data/fixtures.ts";

export const storageKey = "accessmorph.workspace.v1";
export const limits = { objective: 500, draft: 8000, note: 4000 } as const;

type AssignmentWork = { draft: string; submittedAt?: string };
export type Workspace = {
  version: 1;
  anchor: string;
  objective: string;
  assignments: Partial<Record<AssignmentId, AssignmentWork>>;
  notes: Partial<Record<NoteId, string>>;
  quiz: { answers: Partial<Record<QuestionId, number>>; checked: boolean };
};

export type WorkspaceAction =
  | { type: "objective.save"; text: string }
  | { type: "assignment.edit"; id: AssignmentId; text: string }
  | {
      type: "assignment.submit";
      id: AssignmentId;
      reviewedDraft: string;
      now: Date;
    }
  | { type: "note.edit"; id: NoteId; text: string }
  | { type: "quiz.answer"; id: QuestionId; answer: number }
  | { type: "quiz.check" }
  | { type: "quiz.reset" };

export function createWorkspace(now: Date): Workspace {
  return {
    version: 1,
    anchor: now.toISOString(),
    objective: "",
    assignments: {},
    notes: {},
    quiz: { answers: {}, checked: false },
  };
}

function validChoice(id: string, answer: unknown) {
  const question = questions.find((item) => item.id === id);
  return (
    !!question &&
    typeof answer === "number" &&
    Number.isInteger(answer) &&
    answer >= 0 &&
    answer < question.choices.length
  );
}

export function updateWorkspace(
  state: Workspace,
  action: WorkspaceAction,
): Workspace {
  switch (action.type) {
    case "objective.save":
      return {
        ...state,
        objective: action.text.trim().slice(0, limits.objective),
      };
    case "assignment.edit": {
      if (
        !assignmentIds.includes(action.id) ||
        state.assignments[action.id]?.submittedAt
      )
        return state;
      return {
        ...state,
        assignments: {
          ...state.assignments,
          [action.id]: { draft: action.text.slice(0, limits.draft) },
        },
      };
    }
    case "assignment.submit": {
      const work = state.assignments[action.id];
      if (
        !assignmentIds.includes(action.id) ||
        !work?.draft.trim() ||
        work.submittedAt ||
        work.draft !== action.reviewedDraft ||
        !Number.isFinite(action.now.getTime())
      )
        return state;
      return {
        ...state,
        assignments: {
          ...state.assignments,
          [action.id]: { ...work, submittedAt: action.now.toISOString() },
        },
      };
    }
    case "note.edit":
      if (!noteIds.includes(action.id)) return state;
      return {
        ...state,
        notes: {
          ...state.notes,
          [action.id]: action.text.slice(0, limits.note),
        },
      };
    case "quiz.answer":
      if (state.quiz.checked || !validChoice(action.id, action.answer))
        return state;
      return {
        ...state,
        quiz: {
          ...state.quiz,
          answers: { ...state.quiz.answers, [action.id]: action.answer },
        },
      };
    case "quiz.check":
      if (
        state.quiz.checked ||
        questions.some(({ id }) => state.quiz.answers[id] === undefined)
      )
        return state;
      return { ...state, quiz: { ...state.quiz, checked: true } };
    case "quiz.reset":
      return { ...state, quiz: { answers: {}, checked: false } };
  }
}

export type WorkspaceStorage = Pick<Storage, "getItem" | "setItem">;
export const storageUnavailable =
  "Browser storage is unavailable. Keep this tab open to retain unsaved changes.";
const storageInvalid =
  "Saved workspace data could not be read. Sample data is shown. Making an edit starts a fresh local save.";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function boundedText(value: unknown, length: number): value is string {
  return typeof value === "string" && value.length <= length;
}

function validDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value;
}

export function decodeWorkspace(raw: string): Workspace {
  const value: unknown = JSON.parse(raw);
  if (
    !record(value) ||
    value.version !== 1 ||
    !validDate(value.anchor) ||
    !boundedText(value.objective, limits.objective) ||
    !record(value.assignments) ||
    !record(value.notes) ||
    !record(value.quiz) ||
    !record(value.quiz.answers) ||
    typeof value.quiz.checked !== "boolean"
  ) {
    throw new Error("Invalid workspace");
  }
  for (const [id, work] of Object.entries(value.assignments)) {
    if (
      !assignmentIds.some((known) => known === id) ||
      !record(work) ||
      !boundedText(work.draft, limits.draft) ||
      (work.submittedAt !== undefined &&
        (!validDate(work.submittedAt) || !work.draft.trim()))
    ) {
      throw new Error("Invalid assignment work");
    }
  }
  for (const [id, text] of Object.entries(value.notes)) {
    if (
      !noteIds.some((known) => known === id) ||
      !boundedText(text, limits.note)
    )
      throw new Error("Invalid note");
  }
  const answers = value.quiz.answers;
  if (
    Object.entries(answers).some(([id, answer]) => !validChoice(id, answer)) ||
    (value.quiz.checked &&
      questions.some(({ id }) => answers[id] === undefined))
  ) {
    throw new Error("Invalid quiz attempt");
  }
  return value as unknown as Workspace;
}

export function loadWorkspace(
  storage: WorkspaceStorage | undefined,
  now: Date,
) {
  const initial = createWorkspace(now);
  let raw: string | null;
  try {
    if (!storage) return { state: initial, warning: storageUnavailable };
    raw = storage.getItem(storageKey);
  } catch {
    return { state: initial, warning: storageUnavailable };
  }
  if (raw === null) return { state: initial, warning: "", raw };
  try {
    return { state: decodeWorkspace(raw), warning: "", raw };
  } catch {
    return { state: initial, warning: storageInvalid, raw };
  }
}

export function saveWorkspace(
  storage: WorkspaceStorage | undefined,
  state: Workspace,
) {
  try {
    if (!storage) return false;
    storage.setItem(storageKey, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
