import type { WidgetId } from "../data/workspaceIds.ts";
import {
  goalTypes,
  type GoalType,
  type Preferences,
} from "../engine/intent.ts";
import { isWidgetId, registry } from "../engine/registry.ts";
import type { Blueprint } from "../engine/validate.ts";
import type { WorkspaceStorage } from "./domain.ts";

export const personalizationKey = "accessmorph.preferences.v2";
export const legacyPreferencesKey = "accessmorph.preferences.v1";
export const feedbackStrength = 0.6;
export type Settings = Partial<Preferences> & { comfortable?: boolean };
export type Vote = -1 | 1;
type Feedback = Partial<Record<GoalType, Partial<Record<WidgetId, Vote>>>>;
export type Personalization = {
  version: 2;
  settings: Settings;
  pins: WidgetId[];
  votes: Feedback;
};
export const freshPersonalization = (): Personalization => ({
  version: 2,
  settings: {},
  pins: [],
  votes: {},
});

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function cleanSettings(value: unknown): Settings {
  if (!record(value)) return {};
  const settings: Settings = {};
  if (value.contrast === "standard" || value.contrast === "high")
    settings.contrast = value.contrast;
  if (
    value.textScale === 1 ||
    value.textScale === 1.25 ||
    value.textScale === 1.5
  )
    settings.textScale = value.textScale;
  if (typeof value.reducedMotion === "boolean")
    settings.reducedMotion = value.reducedMotion;
  if (typeof value.focusMode === "boolean")
    settings.focusMode = value.focusMode;
  if (typeof value.comfortable === "boolean")
    settings.comfortable = value.comfortable;
  return settings;
}

function cleanPins(value: unknown) {
  return Array.isArray(value) ? [...new Set(value.filter(isWidgetId))] : [];
}

function cleanVotes(value: unknown): Feedback {
  const votes: Feedback = {};
  if (!record(value)) return votes;
  for (const goal of goalTypes) {
    const entries = value[goal];
    if (!record(entries)) continue;
    for (const [id, vote] of Object.entries(entries)) {
      if (isWidgetId(id) && (vote === 1 || vote === -1)) {
        const scoped = votes[goal] ?? {};
        scoped[id] = vote;
        votes[goal] = scoped;
      }
    }
  }
  return votes;
}

export function loadPersonalization(storage?: WorkspaceStorage) {
  const fresh = freshPersonalization();
  try {
    if (!storage)
      return {
        state: fresh,
        warning: "Personalization is available for this tab only.",
      };
    const raw = storage.getItem(personalizationKey);
    if (raw !== null) {
      const value: unknown = JSON.parse(raw);
      if (
        !record(value) ||
        value.version !== 2 ||
        !record(value.settings) ||
        !Array.isArray(value.pins) ||
        !record(value.votes)
      )
        throw new Error("Invalid preferences");
      return {
        state: {
          ...fresh,
          settings: cleanSettings(value.settings),
          pins: cleanPins(value.pins),
          votes: cleanVotes(value.votes),
        },
        warning: "",
      };
    }
    const legacy = storage.getItem(legacyPreferencesKey);
    if (legacy === null) return { state: fresh, warning: "" };
    const value: unknown = JSON.parse(legacy);
    if (!record(value) || value.version !== 1)
      throw new Error("Invalid legacy preferences");
    const state = {
      ...fresh,
      settings: cleanSettings(value.preferences),
      pins: cleanPins(value.pinnedIds),
    };
    return {
      state,
      warning: savePersonalization(storage, state)
        ? ""
        : "Migrated settings are available for this tab only.",
    };
  } catch {
    return {
      state: fresh,
      warning:
        "Saved personalization could not be read. Default settings are in use.",
    };
  }
}

export function savePersonalization(
  storage: WorkspaceStorage | undefined,
  state: Personalization,
) {
  try {
    if (!storage) return false;
    storage.setItem(personalizationKey, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export type PersonalizationAction =
  | { type: "settings"; settings: Settings }
  | { type: "pin"; id: WidgetId; pinned: boolean }
  | {
      type: "vote";
      goals: readonly GoalType[];
      ids: readonly WidgetId[];
      vote: Vote;
      blueprint: Blueprint;
    }
  | { type: "reset"; target: "settings" | "pins" | "votes" };

export function updatePersonalization(
  state: Personalization,
  action: PersonalizationAction,
): Personalization {
  switch (action.type) {
    case "settings":
      return { ...state, settings: cleanSettings(action.settings) };
    case "pin": {
      if (
        !isWidgetId(action.id) ||
        state.pins.includes(action.id) === action.pinned
      )
        return state;
      return {
        ...state,
        pins: action.pinned
          ? [...state.pins, action.id]
          : state.pins.filter((id) => id !== action.id),
      };
    }
    case "reset": {
      const fresh = freshPersonalization();
      return { ...state, [action.target]: fresh[action.target] };
    }
    case "vote": {
      if (action.vote !== 1 && action.vote !== -1) return state;
      const eligible = new Set(action.blueprint.ranking.map(({ id }) => id));
      const votes = { ...state.votes };
      let changed = false;
      for (const goal of new Set(
        action.goals.filter((goal) => goalTypes.includes(goal)),
      )) {
        for (const id of new Set(action.ids)) {
          if (
            !isWidgetId(id) ||
            !eligible.has(id) ||
            !registry[id].relevance[goal] ||
            votes[goal]?.[id] === action.vote
          )
            continue;
          votes[goal] = { ...votes[goal], [id]: action.vote };
          changed = true;
        }
      }
      return changed ? { ...state, votes } : state;
    }
  }
}

export function rankingFeedback(votes: Feedback) {
  return Object.fromEntries(
    goalTypes.map((goal) => [
      goal,
      Object.fromEntries(
        Object.entries(votes[goal] ?? {}).map(([id, vote]) => [
          id,
          vote * feedbackStrength,
        ]),
      ),
    ]),
  );
}

export function feedbackCount(votes: Feedback) {
  return Object.values(votes).reduce(
    (total, entries) => total + Object.keys(entries).length,
    0,
  );
}
