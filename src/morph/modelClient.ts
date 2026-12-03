import {
  interpretIntent,
  type GoalType,
  type Intent,
} from "../engine/intent.ts";
import {
  exactObject,
  mergeModelIntent,
  readModelExtraction,
} from "../engine/modelIntent.ts";

export type InterpretationTiming = {
  localMs: number;
  remoteMs?: number;
  outcome?: string;
  commitMs?: number;
};

export function latestInterpretation() {
  let current: AbortController | undefined;
  return {
    cancel() {
      if (!current) return false;
      const previous = current;
      current = undefined;
      previous.abort();
      return true;
    },
    start() {
      current?.abort();
      const controller = new AbortController();
      current = controller;
      return {
        signal: controller.signal,
        finish() {
          if (current !== controller) return false;
          current = undefined;
          return true;
        },
      };
    },
  };
}

const messages: Record<string, string> = {
  disabled: "Optional AI is unavailable on this server.",
  timeout: "Optional AI timed out.",
  "rate-limit": "Optional AI is busy.",
  "invalid-output": "The AI interpretation did not pass validation.",
  clarify: "Optional AI could not clarify this goal.",
  provider: "The AI provider could not be reached.",
};

function decodeResponse(
  body: unknown,
  text: string,
  local: Intent,
  allowed: readonly GoalType[],
) {
  if (
    !exactObject(body, ["intent"]) ||
    !body.intent ||
    typeof body.intent !== "object" ||
    !("goals" in body.intent) ||
    !Array.isArray(body.intent.goals) ||
    body.intent.goals.length > allowed.length
  )
    return undefined;
  const extraction = readModelExtraction(
    {
      goals: body.intent.goals.map((goal) => ({
        type: goal?.type,
        courseId: goal?.courseId ?? null,
        assignmentId: goal?.assignmentId ?? null,
      })),
    },
    allowed,
  );
  if (!extraction) return undefined;
  // The server builds its envelope without the browser's demo clock. Verify the
  // complete envelope, then rebuild the intent using the browser's own timing.
  const expected = mergeModelIntent(interpretIntent(text.trim()), extraction);
  if (!expected || JSON.stringify(expected) !== JSON.stringify(body.intent))
    return undefined;
  return mergeModelIntent(local, extraction);
}

export async function fetchModelIntent(
  text: string,
  local: Intent,
  allowedGoals: GoalType[],
  signal: AbortSignal,
  send: typeof fetch = fetch,
): Promise<{ intent: Intent } | { message: string }> {
  const timeout = AbortSignal.timeout(5000);
  try {
    const res = await send("/api/intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text.trim(), allowedGoals, optIn: true }),
      signal: AbortSignal.any([signal, timeout]),
    });
    if (res.headers.get("content-type")?.split(";")[0] !== "application/json")
      return { message: "The intent API is unavailable." };
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return {
        message: res.ok
          ? messages["invalid-output"]
          : "The intent API is unavailable.",
      };
    }
    if (!res.ok) {
      const code =
        exactObject(body, ["code", "error"]) && typeof body.code === "string"
          ? body.code
          : "";
      return {
        message: Object.hasOwn(messages, code)
          ? messages[code]
          : "The intent API is unavailable.",
      };
    }
    const intent = decodeResponse(body, text, local, allowedGoals);
    return intent ? { intent } : { message: messages["invalid-output"] };
  } catch {
    return {
      message: timeout.aborted
        ? messages.timeout
        : "The intent API is unavailable.",
    };
  }
}
