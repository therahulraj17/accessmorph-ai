import { useEffect, useRef, useState } from "react";
import type { WorkspaceStorage } from "./domain.ts";
import {
  loadPersonalization,
  personalizationKey,
  savePersonalization,
  updatePersonalization,
  type PersonalizationAction,
} from "./personalization.ts";

function browserStorage(): WorkspaceStorage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function usePersonalization() {
  const [storage] = useState(browserStorage);
  const [snapshot, setSnapshot] = useState(() => loadPersonalization(storage));
  const current = useRef(snapshot);
  const pending = useRef(false);
  useEffect(() => {
    function receive(event: StorageEvent) {
      if (
        pending.current ||
        event.storageArea !== storage ||
        (event.key !== personalizationKey && event.key !== null)
      )
        return;
      current.current = loadPersonalization(storage);
      setSnapshot(current.current);
    }
    window.addEventListener("storage", receive);
    return () => window.removeEventListener("storage", receive);
  }, [storage]);
  function update(action: PersonalizationAction) {
    const base = pending.current
      ? current.current
      : loadPersonalization(storage);
    const next = updatePersonalization(base.state, action);
    if (next === base.state) return false;
    pending.current = !savePersonalization(storage, next);
    current.current = {
      state: next,
      warning: pending.current
        ? "Personalization changes are available for this tab only."
        : "",
    };
    setSnapshot(current.current);
    return true;
  }
  return { ...snapshot, update };
}
