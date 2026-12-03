import { useState } from "react";
import type { objectiveSuggestions } from "../engine/objectiveSuggestions.ts";
import { limits } from "../store/domain.ts";

export function Objective({
  saved,
  onSubmit,
  allowAi,
  onAllowAi,
  onEdit,
  suggestions,
}: {
  saved: string;
  onSubmit: (text: string) => boolean;
  allowAi: boolean;
  onAllowAi: (value: boolean) => void;
  onEdit: () => void;
  suggestions: ReturnType<typeof objectiveSuggestions>;
}) {
  const [editing, setEditing] = useState<{ source: string; value: string }>();
  const value = editing?.source === saved ? editing.value : saved;

  return (
    <form
      id="objective"
      className="objective"
      onSubmit={(event) => {
        event.preventDefault();
        if (onSubmit(value)) setEditing(undefined);
      }}
    >
      <label htmlFor="objective-text">What are you working on?</label>
      <div className="objective-input">
        <input
          id="objective-text"
          type="text"
          value={value}
          maxLength={limits.objective}
          aria-describedby="objective-help"
          placeholder="e.g. Prepare for my Data Structures midterm"
          onChange={(event) => {
            onEdit();
            setEditing({ source: saved, value: event.target.value });
          }}
        />
        <button className="button primary" type="submit">
          Arrange workspace
        </button>
      </div>
      <p id="objective-help" className="meta">
        Press Enter to arrange the workspace around your goal.
      </p>
      {suggestions.length > 0 && (
        <ul
          className="plain-list objective-suggestions"
          aria-label="Suggested objectives"
        >
          {suggestions.map(({ id, label, objective }) => (
            <li key={id}>
              <button
                className="objective-suggestion"
                type="button"
                onClick={() => {
                  if (onSubmit(objective)) setEditing(undefined);
                }}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="optional-ai">
        <input
          type="checkbox"
          checked={allowAi}
          aria-describedby="ai-privacy"
          onChange={(event) => onAllowAi(event.target.checked)}
        />{" "}
        Allow optional AI help
      </label>
      <p id="ai-privacy" className="meta">
        Only unclear academic goals may be sent to OpenAI when this is checked
        and the server is configured. Avoid entering private information.
      </p>
    </form>
  );
}
