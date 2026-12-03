# Phase 04 — Accessibility, feedback, and user-controlled adaptation

Date: 2026-12-03

## Changed files

| Files | Purpose |
| --- | --- |
| `src/store/{personalization,usePersonalization}.ts` | Validated versioned preference storage, migration, pins, scoped explicit feedback, and independent resets |
| `src/engine/{context,compose}.ts` | Eligibility explanations, mandatory constraints, and coverage of the most relevant eligible widget for each goal |
| `src/morph/{history,session,personalization.test}.ts` | Bounded layout undo, current-context revalidation, invalid historical-layout recovery, and regression tests |
| `src/App.tsx`, `src/styles.css`, `src/components/Objective.tsx` | Preference application and OS signal integration, browser persistence wiring, keyboard-focused undo, and responsive visual treatments |
| `src/components/morph/{PersonalizationControls,MorphInspector}.tsx` | Accessibility, pin, rating, reset controls and actual adjustment explanations |
| `harness/screenshots/04-accessibility-feedback/`, `harness/build-log.md`, `harness/context/04-accessibility-feedback.md` | Browser captures, raw audit evidence, and approval gate |

The academic storage schema, package manifests, lockfile, and Express API were reused.

## Implementation decisions

- The personalization record uses `accessmorph.preferences.v2`, separate from the academic workspace. It stores explicit preferences, unique registered pin IDs, and one latest vote per goal category and widget. The decoder accepts known values, can normalize a legacy v1 preference record, and recovers from corrupt JSON with a visible notice. A write failure keeps settings available in the tab.
- Accessibility settings include standard or high contrast, 100/125/150% text and control sizing, motion, single-column focus mode, and comfortable spacing. Automatic contrast can follow the system. Explicit selections override inferred goal preferences. System reduced motion and keyboard eligibility are mandatory. Focus mode reduces the priority limit to three on wide screens and two on compact screens before eligible pins.
- A pin stays in the primary area whenever its component is eligible. Required permissions, compatible course scope, selected assignment, device constraints, and dependencies are checked first. A saved pin is retained when temporarily incompatible, with its exclusion reason shown in settings and the inspector. Focus mode reserves useful coverage outside the priority area when pins fill it.
- Feedback is explicit and applies to the selected eligible component or relevant primary widgets in the whole layout. One latest Helpful or Less helpful vote per goal and widget is stored. An identical vote is a no-op and changing the vote replaces it. The existing ranking engine maps a stored adjustment of ±0.6 to a history factor of 0.8 or 0.2, with 0.5 neutral. At the 10% history weight, that changes a full single-goal score by at most ±3 points out of 100. Mixed goals blend contributions by goal weight. The inspector reports the score actually used by the applied blueprint.
- Undo keeps at most ten prior layouts in session memory, including the default workspace marker. It validates historical placement against current preferences, pins, availability, and dependencies, refreshes volatile action hints, and reconstructs an incompatible layout from its earlier goal where possible. It never restores settings, feedback, assignment data, notes, or quiz answers. Returning to default is itself undoable within the session.

## Verification

| Check | Observed outcome |
| --- | --- |
| `npm run lint` | Final run passed without diagnostics. The first run rejected a nested assignment expression in the vote decoder. |
| `npm test` | 69 passed, zero failed. Six new tests cover migration and malformed input, independent reset, constraints and pinning, bounded contextual feedback, bounded historical recovery, and academic state continuity. All 63 earlier checks passed. |
| `npm run build` | TypeScript and Vite passed. |
| `git diff --check` and `git diff --no-index --check` | Passed for the tracked diff and Phase 04 text files. |
| Browser at 1440×900, 768×1024, 390×844, and 360×800 | Used synthetic coursework against `npm start` on local port 5195. At high contrast and 150% text, client and scroll widths matched at 753, 375, and 345 CSS pixels after the scrollbar at the narrower sizes. The browser log checks returned no warnings or errors. |
| Keyboard and persistence | Verified skip to workspace, Enter goal submission, Space pin toggle, focus retention on morph, undo focus recovery, Escape from review, explicit submission, and reset. Contrast, text size, and motion persisted across reload. In this browser the system reduced-motion requirement remained active even when Standard was selected. |
| Pins and feedback | Notes and Practice quiz stayed primary for Data Structures. A Statistics revision excluded the quiz and explained the course restriction. An initial two-pin focus layout hid the assignment editor behind the deprioritized disclosure. After the fix, the editor and brief were visible in the rerun. Duplicate feedback left one rating, the next exam plan showed +3.0 points for study resources, and clearing ratings restored the neutral 5.0-point history contribution. |
| Domain and layout regression | Restored the exact prior layout and preserved the draft, note, quiz choice, and final submission. Mixed goals still presented the Statistics material and design memo. Clarification preserved the active layout. Resetting settings, pins, and feedback left the final response available after reload. |

## Accessibility audit

Used the npm distribution of axe-core 4.14.1 in a temporary local copy of the production entry page. Ran the default axe rule set on the baseline, open standard settings, open high-contrast settings, high-contrast exam with inspector open, mobile mixed layout with inspector open, and assignment review dialog. The in-dialog audit was invoked with a test-only keyboard shortcut. The temporary audit page was outside the application source and its package was outside the dependency manifests.

All six runs reported zero violations. The only incomplete rule was `color-contrast`, on decorative arrow spans with `aria-hidden="true"`. The arrows inherit the forest color from their links. Token-based relative luminance checks gave the following ratios.

| Pair | Standard | High contrast |
| --- | --- | --- |
| Muted text on canvas | 5.79:1 | 9.70:1 |
| Muted text on forest tint | 5.43:1 | 8.36:1 |
| White text on forest | 7.79:1 | 10.89:1 |
| Forest focus outline on canvas | 7.14:1 | 9.98:1 |

The high-contrast control-border token against white measured 6.47:1. [Raw axe output](../screenshots/04-accessibility-feedback/axe-results.json) lists checks and incomplete selectors. These checks cover the tested states and token pairs. Hands-on screen-reader and OS forced-colors testing remain unrun. The user stopped Computer Use at the start of the native Chrome zoom check, so a separate 200% browser zoom result is unavailable. The 150% app setting and viewport reflow results are recorded separately.

## Browser captures

- [Accessibility settings](../screenshots/04-accessibility-feedback/preferences-panel.jpg)
- [Focus mode](../screenshots/04-accessibility-feedback/focus-mode.jpg)
- [High contrast and 150% text at 360 px](../screenshots/04-accessibility-feedback/high-contrast-mobile.jpg)
- [Pin controls](../screenshots/04-accessibility-feedback/pinning.jpg)
- [Personalized Morph Inspector](../screenshots/04-accessibility-feedback/personalized-inspector.jpg)

## Interview explanation and remaining limits

The ranking engine still calculates the same five factors. Explicit ratings modify only the bounded history input, and an eligibility pass handles pins and accessibility requirements before scores are used. Layout undo keeps a short presentation history, validates it against current requirements and receipts, and leaves every academic record in the domain store. This lets a student restore their workspace without losing work done after the earlier layout was built.

Preferences and ratings are local to the browser origin, and undo is session-only. The feature uses deterministic rules and current explicit ratings. Cross-device sync, full assistive-technology testing, and task benchmarks are outside this phase. Await approval before [Phase 05](../build/05-api-model.md).
