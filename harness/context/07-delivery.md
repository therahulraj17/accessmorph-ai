# Phase 07 — Delivery readiness

December 3, 2026

## Changed files

| Files | Change |
| --- | --- |
| `server/config.ts`, `server/index.ts`, `server/config.test.ts`, `package.json`, `.env.example` | Hosted starts honor platform `PORT` and bind to `0.0.0.0`. Development stays on loopback and uses `API_PORT`. Added a binding regression. |
| `render.yaml` | Optional single Node service, free plan, no auto-deploy, explicit pinned runtime and HTTP health. |
| `README.md` | Project overview, real screenshots, architecture diagram, local and production setup, verification, evidence and disclosures. |
| `harness/delivery/DEPLOYMENT.md`, `PRESENTATION.md`, `DEMO-SCRIPT.md`, `INTERVIEW-PREP.md`, `SUBMISSION-CHECKLIST.md`, `RELEASE-NOTES.md` | Operator and participant handoff. |
| `harness/build-log.md`, `harness/context/07-delivery.md` | Verification, limits, and handoff record. |

The phase addressed deployment configuration and release material. Existing UI and academic behavior stayed feature-frozen. The package lockfile, intent evaluator, recorded screenshots and earlier raw benchmarks were preserved.

## Verification

| Check | Observed result |
| --- | --- |
| Clean dependency install and build | In an isolated copy of the current release sources without existing dependencies, Node 24.23.0 with `NODE_ENV=production` ran `npm ci --include=dev` and `npm run build`. Installed 145 packages. npm reported zero vulnerabilities. TypeScript and Vite passed. |
| `npm run lint`, `npm test`, `npm run build` | Passed in the workspace. All 85 tests passed, including the new binding regression. The same 85 passed on Node 24.23.0 in the clean copy. |
| Hosted and development listeners | Actual `npm start` reported `0.0.0.0:5257` using `PORT=5257` ahead of `API_PORT=5258`. Actual `npm run dev:api` stayed on `127.0.0.1:5258` with the same environment. Both returned `200 { "status": "ok" }` with `Cache-Control: no-store`. |
| Vite development proxy | Vite listened on `127.0.0.1:5259`. Its root returned 200, and `/api/health` forwarded to the loopback Express API and returned `200 { "status": "ok" }`. |
| Production assets and API | HTML, hashed JS, hashed CSS and the SVG favicon returned 200 with expected asset media types. Private/configuration paths and an unknown API route returned 404. The disabled adapter returned 503 for an eligible opt-in request. A cross-origin browser-style request returned 403 and an unsupported operation returned 422. |
| Production Chrome | Chrome 158.0.8127.37 checked direct HTTP at 1440×900 and HTTPS at 360×800 through a temporary local TLS proxy. The desktop assignment hash route loaded and refreshed. The HTTPS origin was a secure context, fit 360 CSS pixels, and retained the synthetic draft after reload, morph and navigation. A contradictory goal preserved widget order, and disabled AI produced the expected feedback. No unexpected browser console, page or network errors. |
| TLS and deployment limits | Node’s test request verified the temporary local TLS certificate and received HTTP 200. Isolated Chrome accepted only the temporary test certificate’s public-key pin. System certificate trust was untouched. No Render-hosted URL, public TLS chain, cold-start latency or live provider call was exercised. |
| Git and documentation | `git diff --check` and explicit checks of new delivery text passed. Link targets and recorded evidence were checked. `.env`, `.env.local`, `.env.production`, `node_modules/`, `dist/` and coverage are ignored. `.env.example` is trackable. The source-tree pattern scan found no credential-shaped matches, and the built frontend had no provider setting names or upstream URL. |

## Evidence and official requirements

The original holdout, original-corpus regression replay and fresh internal first pass report 26/46, 46/46 and 27/35 correct supported requests respectively, with 14/14 expected clarifications each. Phase 06.1 completed 42 scripted browser trials. The same raw evidence records the mixed path at 7 → 6 actions and 3 → 1 transitions, and suggestions tying manual counts with higher scripted median time. The 85 regression tests at release are separate from the 84 historically reported in Phase 06.1. [Phase 06.1 record](06.1-intent-improvements.md)

SpectoV's public portal and rules list December 6, 2026. The checked public pages gave no exact closing time. The form requires participant and project details, a Google Drive presentation or PDF link, source link, and a video at most five minutes long. The presentation source follows the official five-part structure plus the Web Development checklist. [Submission portal](https://snh.hiringspectov.com/submission/) · [PPT format](https://snh.hiringspectov.com/submission/format/) · [Official rules](https://snh.hiringspectov.com/rules/)

## Git and manual handoff

Git currently tracks the original README. The candidate app and handoff files are present in the working tree. Review and stage source, assets, lockfile, configuration, project guidance, evaluation evidence and handoff documents. Leave local secrets, installed dependencies, generated build output, coverage, and transient smoke-test files out. After review:

```sh
git add -- README.md .env.example .gitignore AGENTS.md GOALS.md PLANS.md PROMPTS.md biome.json harness index.html package.json package-lock.json public render.yaml server src tsconfig.json vite.config.ts
git diff --cached --check
git diff --cached --stat
git commit -m "Prepare AccessMorph AI hackathon release"
```

The participant still needs to fill in their own project details, export and share the deck, record the demo, publish reviewer-accessible source, and submit the approved links. If using a public live demo, create and verify the Render service manually. [Participant checklist](../delivery/SUBMISSION-CHECKLIST.md)

Interview summary · One process serves the static build and API on the platform port. Coursework stays in browser storage, so deployment needs no database. The deterministic engine composes registered components independently of student state, and the optional provider is an extraction adapter. These boundaries keep the public demo rules-only and make its measured behavior reproducible.

Phase 07 stops at review. No Git commit, push, resource creation, deployment or submission was performed.
