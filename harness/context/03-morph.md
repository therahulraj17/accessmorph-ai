# Phase 03 — Dynamic renderer and navigation

Date: 2026-12-03

## Changed files

| Files | Purpose |
| --- | --- |
| `src/App.tsx`, `src/components/Objective.tsx`, `src/styles.css` | Explicit goal submission, adaptive shell, navigation priorities, live status, focus recovery, responsive layout, default reset, and local browser timing |
| `src/components/morph/{AdaptiveWorkspace,MorphInspector}.tsx` | Typed widget mapping, priority and supporting regions, suggested steps, deprioritized widget disclosure, and inspection of actual engine output |
| `src/components/widgets/{Assignments,Overview,Study}.tsx` | Reused assignment editor and brief, reusable list sections and course resources, and an embedded calendar using the same paging controls |
| `src/morph/{session,morph.test}.ts` | Validated presentation boundary, compatible manual selection, fallback, equivalence check, and plan/application/React rendering tests |
| `src/engine/{intent,compose}.ts` | Recognize scoped revision and the design memo wording. For mixed goals reserve the most relevant available representative, with score breaking equal relevance. |
| `harness/screenshots/03-morph/*.jpg`, `harness/build-log.md`, `harness/context/03-morph.md` | Browser evidence, results, and approval gate |

The single-package setup, dependencies, Express API, and stored domain schema were reused.

## Renderer and state

- Enter or **Arrange workspace** sends one bounded goal to the local rules engine. The presentation boundary validates the result against the current viewport, domain context, and reduced-motion requirement before React receives it. Typing alone leaves the plan unchanged. An invalid or incomplete request keeps the active layout and announces the next useful clarification.
- React maps the blueprint's ordered primary and secondary IDs to the existing widgets and mounts deprioritized widgets on demand. An assignment editor is keyed by its assignment ID and has its required brief in the plan. A scoped study resource uses the actual course material. The engine chooses order and membership. The widget mapping decides which trusted implementation renders each ID.
- Navigation follows `navigationIds` and uses the existing hash routes. Relevant destination links may point directly to the selected course or assignment. **All modules** exposes every available baseline module, and the current destination is marked. **Return to default workspace** clears only presentation state and focuses the goal field. A reload starts in the normal hash route with the saved goal available to reapply.
- **Suggested steps** follows the blueprint's ordered actions. Each button focuses the target widget. Submitting work still requires the native review dialog and explicit confirmation. After a submission the current plan keeps its placement and refreshes available hints to reflect the stored receipt.
- Layout status is announced in a polite live region. Goal submission keeps the input or submit button focused. Ordinary hash navigation focuses the destination heading. When a responsive move unmounts the active control, focus returns to the matching control or a stable widget or page heading. Layout changes are immediate, with no motion.
- Drafts, final responses, notes, and quiz choices remain in the existing store under stable domain IDs. A manually selected entity can supply an unscoped goal. A named entity in a new goal takes precedence over that contextual default.

## Browser scenarios

| Scenario | Observed result |
| --- | --- |
| Exam preparation | Data Structures materials and graph practice both entered the primary region. The Courses priority link targeted Data Structures. Typing alone did not move widgets. A paraphrase retained the same order and kept keyboard focus. |
| Assignment submission | The graph traversal editor and brief both entered the primary region. The Assignments priority link targeted the lab. Near-tie stability kept the assignment list first during the tested exam-to-assignment sequence. Review focused cancellation, Escape dismissed it, and explicit confirmation focused the saved receipt. |
| Mixed objectives | “Revise Statistics and complete the design memo” rendered the Applied Statistics study sheet and the heuristic review memo editor. Both remained available at desktop, tablet, 390 px, and 360 px. |
| State preservation | The exact graph draft returned after switching to exam and back. A changed note and a selected quiz answer were still present. The final response and receipt survived default reset and reload. |
| Clarification and inspection | “Order a pizza” retained the active mixed layout. The inspector was closed by default and showed the fallback reason, validated layout, dependencies, and serialized blueprint when opened. |
| Keyboard, navigation, recovery | Verified Enter and button submission, focus after responsive relocation, a suggested-step jump, all six directory links, browser Back, explicit review, and default reset. A deprioritized tool mounted on disclosure. |
| Responsive checks | Viewport configured to 1440×900, 768×1024, 390×844, and 360×800. At 768, 390, and 360 the client and scroll widths matched at 753, 375, and 345 CSS px respectively after the scrollbar. With the inspector and serialized plan open at 390 px, client and scroll width still matched. The adapted layout had 0 s animation and transition duration. |

## Screenshots

These are actual browser captures of synthetic coursework from the production build. Full-page captures extend below the configured 900 px desktop viewport.

- [Default overview](../screenshots/03-morph/baseline.jpg)
- [Data Structures exam preparation](../screenshots/03-morph/exam-preparation.jpg)
- [Graph traversal lab assignment](../screenshots/03-morph/assignment-submission.jpg)
- [Statistics revision and design memo](../screenshots/03-morph/mixed-objectives.jpg)
- [Mixed workspace at configured 360 px](../screenshots/03-morph/mixed-360.jpg)

## Commands and actual results

| Check | Result |
| --- | --- |
| `npm run lint` | Final pass without diagnostics. Corrected initial CSS descending-specificity warnings. |
| `npm test` | Final 63 passed, zero failed, including all 58 earlier checks and five Phase 03 tests. An initial 61-of-62 run exposed a missing mixed-goal study widget. Fixed secondary coverage and isolated the SSR test from the Vite development dependency cache and scanner. |
| `npm run build` | Final TypeScript and Vite build passed. The first build exposed an overly broad return type in a test stub, which was corrected. |
| `npm run dev -- --force --port 5193 --strictPort` | Initial dev browser showed a blank page while HTTP served the entry modules. After isolated test configuration and a forced dependency re-optimization, the dev baseline and exam morph passed with no browser warnings or errors. |
| `$env:API_PORT='5194'; npm start` | Production-build browser checks and screenshot capture passed. Final browser log checks found no warnings or errors. |
| `git diff --check` and `git diff --no-index --check` | Passed for the tracked diff and untracked Phase 03 text files. All five JPEGs could be read from the workspace. |

## Browser render timing

The production browser records `accessmorph:objective-to-commit` in User Timing. The clock starts in the goal submit handler. The endpoint runs in a layout effect after React commits the adapted DOM and before the browser paints. It includes interpretation, validation, local goal saving, and the React update. It excludes human input time, automation transport, browser paint, and server or network latency. No objective text is attached to the measurement.

At 1440×900, four warmup alternations were excluded. Twenty keyboard submissions alternated the exam and the Statistics/design-memo goals. The timing was read from the latest `data-objective-commit-ms` on `main` after the expected widget became visible. Results were **7.70 ms median**, **9.10 ms nearest-rank p95**, and **4.50–9.50 ms range**. Observations in run order were 8.9, 7.8, 8.1, 9.1, 7.5, 7.1, 7.6, 7.0, 7.6, 6.6, 7.9, 8.4, 7.6, 8.4, 7.8, 7.0, 7.6, 4.5, 9.5, and 8.3 ms. This was one local synthetic run of the application.

## Interview explanation and remaining limits

There is one renderer for every goal. It receives ordered IDs and mounts the same task components with the same workspace store. A change in urgency, viewport, or a second goal can rearrange that list while the editor continues to read the draft by assignment ID. The assignment review and confirmation logic stays inside the same existing widget.

The active layout is session-only. The inspector explains the bounded English interpreter and heuristic scores. User-managed preferences, pinning, historical undo, feedback collection, formal high-contrast and assistive-technology testing, and comparative student task benchmarks remain later-phase work.

Await approval before starting [Phase 04 — Accessibility, feedback, and undo](../build/04-accessibility-feedback.md).
