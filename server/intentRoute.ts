import express, {
  type ErrorRequestHandler,
  type Request,
  type Response,
} from "express";
import { interpretIntent } from "../src/engine/intent.ts";
import {
  eligibleModelGoals,
  mergeModelIntent,
  readIntentRequest,
  readModelExtraction,
} from "../src/engine/modelIntent.ts";
import { ProviderFailure, type IntentProvider } from "./intentProvider.ts";

export type IntentApiOptions = {
  provider?: IntentProvider;
  timeoutMs?: number;
};
function failure(res: Response, status: number, code: string, error: string) {
  res.status(status).json({ code, error });
}

function allowedOrigin(req: Request) {
  const origin = req.get("origin");
  if (req.get("sec-fetch-site") === "cross-site") return false;
  if (!origin) return true;
  try {
    const url = new URL(origin);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      url.origin === origin &&
      url.host === req.get("host")
    );
  } catch {
    return false;
  }
}

export function intentRouter({
  provider,
  timeoutMs = 3500,
}: IntentApiOptions = {}) {
  const router = express.Router();
  const parse = express.json({ limit: "4kb", inflate: false });
  let windowStart = 0;
  let calls = 0;
  let pending = 0;

  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  router.post(
    "/",
    (req, res, next) => {
      if (!allowedOrigin(req))
        return failure(
          res,
          403,
          "origin",
          "Cross-origin intent requests are unavailable.",
        );
      if (!req.is("application/json"))
        return failure(
          res,
          415,
          "content-type",
          "Send an application/json body.",
        );
      next();
    },
    parse,
    async (req, res) => {
      const input = readIntentRequest(req.body);
      if (!input)
        return failure(
          res,
          400,
          "invalid-request",
          "Enter up to 500 characters and send supported goal categories.",
        );
      const local = interpretIntent(input.text);
      const allowed = (goals: readonly string[]) =>
        goals.every((goal) => input.allowedGoals.some((id) => id === goal));
      if (
        !local.needsClarification &&
        allowed(local.goals.map(({ type }) => type))
      ) {
        res.json({ intent: local });
        return;
      }
      const goals = eligibleModelGoals(input.text, local);
      if (!goals.length || !allowed(goals))
        return failure(
          res,
          422,
          "clarify",
          "This objective needs local clarification.",
        );
      if (!input.optIn)
        return failure(
          res,
          403,
          "opt-in",
          "Allow AI help before sending an objective.",
        );
      if (!provider)
        return failure(
          res,
          503,
          "disabled",
          "Optional AI is disabled or unconfigured.",
        );

      const now = Date.now();
      if (now - windowStart >= 60_000) {
        windowStart = now;
        calls = 0;
      }
      if (calls >= 12 || pending >= 3) {
        res.set(
          "Retry-After",
          String(
            calls >= 12
              ? Math.max(1, Math.ceil((windowStart + 60_000 - now) / 1000))
              : 1,
          ),
        );
        return failure(
          res,
          429,
          "rate-limit",
          "Optional AI is busy. Try again or rephrase for local interpretation.",
        );
      }
      calls += 1;
      pending += 1;
      const abort = new AbortController();
      const deadline = AbortSignal.timeout(timeoutMs);
      const signal = AbortSignal.any([deadline, abort.signal]);
      const close = () => abort.abort();
      res.once("close", close);
      let onAbort: (() => void) | undefined;
      try {
        const stop = new Promise<never>((_resolve, reject) => {
          onAbort = () => reject(new Error("Stopped"));
          signal.addEventListener("abort", onAbort, { once: true });
        });
        const raw = await Promise.race([
          stop,
          provider.extract({ text: input.text, allowedGoals: goals }, signal),
        ]);
        const extraction = readModelExtraction(raw, goals);
        if (!extraction)
          return failure(
            res,
            502,
            "invalid-output",
            "The provider response did not pass validation.",
          );
        if (!extraction.goals.length)
          return failure(
            res,
            422,
            "clarify",
            "The objective still needs clarification.",
          );
        const intent = mergeModelIntent(local, extraction);
        if (!intent)
          return failure(
            res,
            502,
            "invalid-output",
            "The provider response did not pass validation.",
          );
        res.json({ intent });
      } catch (error) {
        if (abort.signal.aborted) return;
        if (deadline.aborted)
          return failure(res, 504, "timeout", "Optional AI timed out.");
        if (error instanceof ProviderFailure && error.kind === "rate-limit")
          return failure(res, 429, "rate-limit", "Optional AI is busy.");
        if (error instanceof ProviderFailure && error.kind === "invalid-output")
          return failure(
            res,
            502,
            "invalid-output",
            "The provider response did not pass validation.",
          );
        failure(res, 502, "provider", "Optional AI could not be reached.");
      } finally {
        pending -= 1;
        res.off("close", close);
        if (onAbort) signal.removeEventListener("abort", onAbort);
      }
    },
  );
  const errors: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error?.status === 413)
      failure(res, 413, "body-limit", "The request body is too large.");
    else if (error?.status === 415)
      failure(res, 415, "content-type", "The request encoding is unsupported.");
    else if (error?.status === 400)
      failure(res, 400, "invalid-json", "Send valid JSON.");
    else failure(res, 500, "internal", "Optional AI is unavailable.");
  };
  router.use(errors);
  return router;
}
