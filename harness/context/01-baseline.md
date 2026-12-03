# Phase 01 baseline workspace

Date: 2026-12-03

## Starting point and changed files

Phase 00 was approved. The existing single-package React, Vite, TypeScript, and Express foundation was retained. The existing Express health route, Vite configuration, and dependency lockfile were reused.

| Files | Purpose |
| --- | --- |
| `src/App.tsx`, `src/styles.css` | Responsive shell, content-first layout, route focus, keyboard skip control, and design tokens |
| `src/components/navigation.ts`, `src/components/Objective.tsx` | Stable hash routes and a labeled, keyboard-operable local goal form |
| `src/components/widgets/{Overview,Assignments,Study,common}.tsx` | Agenda, deadline, courses, calendar, notes, quiz, and assignment editing and review |
| `src/data/fixtures.ts` | Three courses, two exams, three assignments including one initially overdue, four notes, calendar events, and three practice questions |
| `src/store/{domain,useWorkspace,domain.test}.ts`, `package.json` | Typed state transitions, validated browser persistence, regression tests, and Node test discovery |
| `harness/build-log.md`, `harness/context/01-baseline.md` | Phase evidence and approval record |

## Architectural decisions

- Hash routes support manual navigation, browser Back and Forward, and reloadable course and assignment details under the existing static Express server. Route changes move keyboard focus to the new page heading.
- Fixture records have stable IDs. Dates are constructed with local calendar arithmetic from an injected clock. The first local save records the workspace anchor so subsequent reloads retain the same dates.
- Domain actions and validation live in a browser-independent TypeScript module. A hook handles the versioned localStorage snapshot and storage events. The snapshot keeps assignment drafts and submission receipts, notes, quiz answers, and the saved goal. Routes, calendar paging, review dialogs, and layout stay in presentation state.
- Confirming a submission writes the exact text reviewed and the submission timestamp. The transition rejects a blank or changed draft and leaves an existing receipt immutable. The UI reports success only after persistence succeeds. Storage failure leaves the draft available in the tab and surfaces a warning.
- Named typed widgets have stable section identifiers such as `agenda`, `next-deadline`, `assignment-editor`, and `practice-quiz`. A later registry can map those IDs to trusted components and compose a different order. Drafts and quiz answers remain keyed by domain IDs, so moving or remounting widgets does not erase work. Phase 01 uses a static overview composition.
- The objective form saves or clears plain text locally. Its submit handler provides the integration point for Phase 02. No text is sent to a classifier, model, or server.

## Verification

| Check | Observed result |
| --- | --- |
| `npm run lint` | Initial run flagged the skip-control element and descending CSS specificity. The markup and selectors were corrected. Final run passed without diagnostics. |
| `npm test` | Eight passed, zero failed. Coverage includes relative fixtures, draft/goal/note rehydration, immutable and idempotent submissions, blank and stale review rejection, corruption recovery, storage failure, bounded inputs, quiz persistence and reset, and Express health. |
| `npm run build` | TypeScript checking and the Vite production bundle passed. |
| `npm run dev -- --port 5191 --strictPort` | Vite served the application on loopback outside the sandbox, which avoided the Phase 00 localhost isolation. |
| Browser screenshots and sizing | Inspected overview screenshots at configured sizes 1440×900, 768×1024, and 390×844, plus the 1440×900 desktop assignment editor and 390×844 review dialog. Overview, Courses, Assignments, Calendar, Notes, Practice quiz, and assignment detail had no horizontal overflow at a configured 360-pixel width. |
| Browser assignment smoke | Saved a goal with Enter. A synthetic draft survived navigation and reload. Escape closed review without submission. Confirmation persisted the exact response and receipt through reload. A second tab changed a draft during review, and the stale confirmation was rejected. The refreshed review succeeded and focused the receipt heading. |
| Browser navigation and study smoke | Opened a course resource, paged the calendar and returned to the current week, edited a note and reloaded, and scored and reset a practice attempt. Checked the skip control on a non-overview route. An initial exact note selector did not match because the disclosure title and course code ran together. The label was corrected. The final browser console check returned no errors or warnings. |
| Palette contrast | Calculated 5.79:1 for muted text on canvas, 5.43:1 for muted text on forest tint, 7.79:1 for white on forest, 5.83:1 for warning on white, and 6.89:1 for danger on white. |
| `git diff --check` and `git diff --no-index --check` | Passed for the tracked diff and untracked Phase 01 files. |

## Local reproduction

Run `npm ci` if dependencies are not present, then `npm run dev -- --port 5191 --strictPort`. Open `http://127.0.0.1:5191/` in a fresh browser profile and use DevTools device emulation to check 1440×900, 768×1024, 390×844, and 360 pixels wide. From Overview, open the next assignment, enter a synthetic draft, visit Notes, return to the assignment, and reload. Choose **Review draft**, press Escape, reopen review, confirm, and reload again. The first reload should preserve the editable draft and the last should show the read-only submitted response.

## Interview explanation

I keep student work outside the widgets. The editor reads and writes by assignment ID, and the quiz does the same by question ID. A future ranking pass can reorder the agenda, deadline, or editor without owning the text in them. The confirmation checks the reviewed snapshot against the current draft, and the UI only shows a receipt after the write succeeds.

## Remaining limits and gate

Workspace data is tied to one browser origin. Local storage has no backup or cross-device sync, and overlapping writes from different tabs are not an atomic transaction. The tested two-tab stale-review check covers sequential edits during an open review. Full screen-reader, axe, high-contrast, and adaptation testing remain in later phases. Await approval before starting [Phase 02 — Intent and ranking engine](../build/02-engine.md).
