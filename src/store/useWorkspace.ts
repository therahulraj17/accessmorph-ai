import { useEffect, useRef, useState } from "react";
import {
  loadWorkspace,
  saveWorkspace,
  storageKey,
  storageUnavailable,
  updateWorkspace,
  type WorkspaceAction,
} from "./domain.ts";

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function useWorkspace(now: Date) {
  const [storage] = useState(browserStorage);
  const [initial] = useState(() => loadWorkspace(storage, now));
  const current = useRef(initial.state);
  const pending = useRef<{ original: string | null | undefined } | null>(null);
  const [state, setState] = useState(initial.state);
  const [warning, setWarning] = useState(initial.warning);

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (
        pending.current ||
        event.storageArea !== storage ||
        (event.key !== storageKey && event.key !== null)
      )
        return;
      const incoming = loadWorkspace(storage, new Date(current.current.anchor));
      current.current = incoming.state;
      setState(incoming.state);
      setWarning(incoming.warning);
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [storage]);

  function dispatch(
    action: WorkspaceAction,
  ): "saved" | "temporary" | "conflict" {
    const persisted = loadWorkspace(storage, new Date(current.current.anchor));
    const base =
      pending.current || persisted.warning ? current.current : persisted.state;
    const changedElsewhere =
      pending.current &&
      persisted.raw !== undefined &&
      (pending.current.original ?? null) !== persisted.raw;
    const recoveryMessage =
      "Saved data changed in another tab. Copy unsaved text before reloading this tab.";

    if (action.type === "assignment.submit" && changedElsewhere) {
      setWarning(recoveryMessage);
      return "conflict";
    }
    const next = updateWorkspace(base, action);
    if (next === base) {
      current.current = base;
      setState(base);
      return "conflict";
    }
    const saved =
      persisted.raw !== undefined &&
      !changedElsewhere &&
      saveWorkspace(storage, next);
    setWarning(
      changedElsewhere ? recoveryMessage : saved ? "" : storageUnavailable,
    );
    if (!saved && action.type === "assignment.submit") return "temporary";

    pending.current = saved
      ? null
      : (pending.current ?? { original: persisted.raw });
    current.current = next;
    setState(next);
    return saved ? "saved" : "temporary";
  }

  return { state, warning, dispatch };
}

export type DispatchWorkspace = ReturnType<typeof useWorkspace>["dispatch"];
