# Phase 06 — Verification and benchmarking

Date · December 3, 2026

## Findings and changes

| Change | Finding and disposition |
| --- | --- |
| `src/engine/modelIntent.ts`, `server/intent.test.ts` | A low-confidence request to cancel a class could reach optional AI even though the local layout stayed unchanged. The remote eligibility check now blocks recognized cancellation and enrollment verbs. The new regression verifies local clarification and zero provider calls for weak administrative requests with consent. |
| `src/styles.css` | Axe flagged the primary action for manual contrast review in emulated forced colors. The primary button now explicitly takes the system button foreground, background and border, including when hovered. |
| `index.html`, `public/favicon.svg` | Initial production Chrome reported a missing resource. Adding the first-party tab icon removed the unrelated 404. The initial Biome check required an SVG title, which was added. |
| `src/engine/benchmark.ts` | Added optional raw timing and personalized-profile arguments to the existing benchmark. |
| `harness/evaluation/` | Added the separately labeled holdout, local evaluator, isolated browser runner, report, and machine-readable evidence. QA libraries install under ignored `node_modules` and do not change the package manifest or lockfile. |
| `harness/screenshots/06-verification/`, `harness/build-log.md`, `harness/context/06-verification.md` | Final real-browser captures, results, known limits and phase approval record. |

The review followed objectives from form and route state through rule classification, optional API validation, rank and layout validation, rendering, and shared workspace state. Domain edits remain keyed by stable fixture IDs and independent of layout history. Unit tests cover corrupt state, invalid component IDs, eligibility and recovery of malformed history. The browser exercised rapid replacement of a pending remote objective, repeated local morphs, settings and feedback resets, an incompatible pin, and reload during unfinished work. Review and confirmation remain required to make an assignment submission.

## Verification and retries

- `npm run lint`, `npm test` and `npm run build` passed. All 80 tests passed, including the 79 prior tests and the administrative-request regression.
- `git diff --check` and explicit checks of new Phase 06 text files passed. The explicit check initially flagged CRLF line endings written by PowerShell in the generated holdout and engine evidence. Normalizing those files left their data unchanged. `.env`, `.env.local` and `.env.production` are ignored. The production bundle contained none of the provider configuration names or the provider endpoint URL.
- `npm audit --json` initially failed to resolve the npm registry in the sandbox. The approved network retry on December 3 completed with zero advisories at all severities. Dependencies and the lockfile were unchanged.
- The initial browser runner used two wrong locators and a seeded clock during Navigation Timing. Corrected the selectors and used native browser timing for measurements. A separate audit run exposed the contrast locator treating a wrapping label differently from a computed accessible name. The corrected browser run used the combobox’s accessible name.
- The first in-app visual review timed out opening the loopback page. The retry loaded the production workspace. The desktop overview and exam, tablet assignment, and narrow preferences and focus layout were visually inspected. The in-app console check returned no warnings or errors.
- The reproducible Chromium run recorded only deliberate mock-provider failures on the network, including HTTP 504 on timeout, HTTP 502 on invalid output and cancellation of a pending request. See the report and raw evidence for the final accessibility results, viewports, timings and exact screenshot paths. [Evaluation report](../evaluation/REPORT.md)

## Security and deployment limits

The intent API validates MIME type, JSON shape, size and categories, and repeats browser routing checks. The provider adapter bounds latency and response size, uses server-only credentials, and returns sanitized errors. The mocked outbound payload excludes workspace state. Only the entered objective and allowlisted synthetic academic metadata are sent after consent for an eligible request. Free text is transmitted without redaction. Strict extraction permits academic IDs and categories only. The existing app code computes ranking and rendering. The provider cannot invoke assignment operations.

The Express process binds to loopback and uses `API_PORT`. Phase 07 should choose a host or same-origin HTTPS reverse proxy compatible with that binding, verify production browser and health endpoints on the actual host, and confirm the current official submission requirements. Keep the demo rules-only unless a live provider smoke and public rate-limit and cost controls have been verified. The current provider quota is shared by a single process. Browser storage is origin-local, and multi-tab storage writes are not transactional.

Screen-reader audio, an OS-native forced-colors theme, live OpenAI accuracy, and human task timings remain unverified. The browser tests cover synthetic records and produce evidence for the stated configurations.

## Interview summary

The mixed task is where composition paid off. It showed the study resource and the relevant assignment editor together, removing two navigation transitions and one measured action. On simple tasks the existing links were more efficient once objective entry was counted. Explain both readings alongside the strict holdout results and the safe clarification path.

Phase 06 stops here. [Phase 07 delivery](../build/07-delivery.md) requires approval.
