import { useState } from "react";
import type { WidgetId } from "../../data/workspaceIds.ts";
import type { Preferences, GoalType } from "../../engine/intent.ts";
import { registry, widgetOrder } from "../../engine/registry.ts";
import type { Blueprint } from "../../engine/validate.ts";
import {
  feedbackCount,
  type Personalization,
  type PersonalizationAction,
  type Vote,
} from "../../store/personalization.ts";

export function AccessibilitySettings({
  personal,
  effective,
  excluded,
  systemMotion,
  update,
}: {
  personal: Personalization;
  effective: Preferences;
  excluded: ReadonlyMap<WidgetId, string>;
  systemMotion: boolean;
  update: (action: PersonalizationAction) => boolean;
}) {
  const settings = personal.settings;
  return (
    <details className="panel personalization-panel">
      <summary>Accessibility settings</summary>
      <div className="personalization-body">
        <div className="settings-grid">
          <label>
            Contrast
            <select
              value={settings.contrast ?? ""}
              onChange={(event) => {
                const value = event.target.value;
                update({
                  type: "settings",
                  settings: {
                    ...settings,
                    contrast:
                      value === "high" || value === "standard"
                        ? value
                        : undefined,
                  },
                });
              }}
            >
              <option value="">Automatic</option>
              <option value="standard">Standard</option>
              <option value="high">High contrast</option>
            </select>
          </label>
          <label>
            Text and controls
            <select
              value={settings.textScale ?? ""}
              onChange={(event) => {
                const value = Number(event.target.value);
                update({
                  type: "settings",
                  settings: {
                    ...settings,
                    textScale:
                      value === 1 || value === 1.25 || value === 1.5
                        ? value
                        : undefined,
                  },
                });
              }}
            >
              <option value="">Automatic</option>
              <option value="1">Standard</option>
              <option value="1.25">Large (125%)</option>
              <option value="1.5">Extra large (150%)</option>
            </select>
          </label>
          <label>
            Motion
            <select
              value={
                settings.reducedMotion === undefined
                  ? ""
                  : String(settings.reducedMotion)
              }
              onChange={(event) =>
                update({
                  type: "settings",
                  settings: {
                    ...settings,
                    reducedMotion:
                      event.target.value === ""
                        ? undefined
                        : event.target.value === "true",
                  },
                })
              }
            >
              <option value="">Automatic</option>
              <option value="true">Reduce motion</option>
              <option value="false">Standard</option>
            </select>
          </label>
          <label>
            Focus mode
            <select
              value={
                settings.focusMode === undefined
                  ? ""
                  : String(settings.focusMode)
              }
              onChange={(event) =>
                update({
                  type: "settings",
                  settings: {
                    ...settings,
                    focusMode:
                      event.target.value === ""
                        ? undefined
                        : event.target.value === "true",
                  },
                })
              }
            >
              <option value="">Automatic</option>
              <option value="true">On</option>
              <option value="false">Off</option>
            </select>
          </label>
          <label>
            Content spacing
            <select
              value={settings.comfortable ? "comfortable" : "standard"}
              onChange={(event) =>
                update({
                  type: "settings",
                  settings: {
                    ...settings,
                    comfortable: event.target.value === "comfortable",
                  },
                })
              }
            >
              <option value="standard">Standard</option>
              <option value="comfortable">Comfortable</option>
            </select>
          </label>
        </div>
        <p className="meta">
          {effective.contrast === "high"
            ? "High contrast"
            : "Standard contrast"}{" "}
          · {effective.textScale * 100}% text ·{" "}
          {effective.focusMode ? "Focus mode on" : "Focus mode off"} ·{" "}
          {effective.reducedMotion ? "Reduced motion" : "Standard motion"}
        </p>
        {systemMotion && (
          <p className="meta">
            Your system requires reduced motion. That setting takes precedence.
          </p>
        )}
        <button
          className="button"
          type="button"
          onClick={() => update({ type: "reset", target: "settings" })}
        >
          Reset accessibility settings
        </button>
        <details className="pin-settings">
          <summary>Pinned components ({personal.pins.length})</summary>
          <p className="meta">
            Pinned tools stay in the priority area when available for your goal.
          </p>
          <div className="pin-grid">
            {widgetOrder.map((id) => {
              const pinned = personal.pins.includes(id);
              const reason = pinned ? excluded.get(id) : undefined;
              return (
                <div key={id}>
                  <label className="pin-choice">
                    <input
                      type="checkbox"
                      checked={pinned}
                      onChange={(event) =>
                        update({
                          type: "pin",
                          id,
                          pinned: event.target.checked,
                        })
                      }
                    />
                    {registry[id].title}
                  </label>
                  {reason && <p className="meta warning">{reason}</p>}
                </div>
              );
            })}
          </div>
          <button
            className="button"
            type="button"
            disabled={!personal.pins.length}
            onClick={() => update({ type: "reset", target: "pins" })}
          >
            Clear pins
          </button>
        </details>
      </div>
    </details>
  );
}

export function LayoutFeedback({
  blueprint,
  goals,
  personal,
  update,
}: {
  blueprint?: Blueprint;
  goals: GoalType[];
  personal: Personalization;
  update: (action: PersonalizationAction) => boolean;
}) {
  const [target, setTarget] = useState<WidgetId | "layout">("layout");
  const [message, setMessage] = useState("");
  const ids = (blueprint?.ranking ?? [])
    .map(({ id }) => id)
    .filter((id) => goals.some((goal) => !!registry[id].relevance[goal]));
  const selection =
    target !== "layout" && ids.includes(target) ? target : "layout";
  const targets =
    selection === "layout" ? (blueprint?.primaryIds ?? []) : [selection];
  const applicable = goals.flatMap((goal) =>
    targets
      .filter((id) => !!registry[id].relevance[goal])
      .map((id) => personal.votes[goal]?.[id]),
  );
  const chosen = (vote: Vote) =>
    applicable.length > 0 && applicable.every((value) => value === vote);
  function record(vote: Vote) {
    if (!blueprint || !applicable.length) return;
    const changed = update({
      type: "vote",
      goals,
      ids: targets,
      vote,
      blueprint,
    });
    setMessage(
      changed
        ? "Feedback saved for future layouts."
        : "This feedback is already recorded.",
    );
  }
  const count = feedbackCount(personal.votes);
  return (
    <details className="panel personalization-panel">
      <summary>Layout feedback</summary>
      <div className="personalization-body">
        {blueprint && ids.length > 0 && (
          <>
            <label className="feedback-target">
              Feedback for
              <select
                value={selection}
                onChange={(event) => {
                  const id = ids.find((key) => key === event.target.value);
                  setTarget(id ?? "layout");
                  setMessage("");
                }}
              >
                <option value="layout">Overall layout</option>
                {ids.map((id) => (
                  <option key={id} value={id}>
                    {registry[id].title}
                  </option>
                ))}
              </select>
            </label>
            <div className="personalization-actions">
              <button
                className="button"
                type="button"
                aria-pressed={chosen(1)}
                disabled={!applicable.length}
                onClick={() => record(1)}
              >
                Helpful
              </button>
              <button
                className="button"
                type="button"
                aria-pressed={chosen(-1)}
                disabled={!applicable.length}
                onClick={() => record(-1)}
              >
                Less helpful
              </button>
            </div>
          </>
        )}
        <p className="meta">
          {count} saved {count === 1 ? "rating" : "ratings"} across goal
          categories.
        </p>
        <p className="meta" role="status">
          {message}
        </p>
        <button
          className="button"
          type="button"
          disabled={!count}
          onClick={() => {
            update({ type: "reset", target: "votes" });
            setMessage("Feedback cleared.");
          }}
        >
          Clear feedback
        </button>
      </div>
    </details>
  );
}
