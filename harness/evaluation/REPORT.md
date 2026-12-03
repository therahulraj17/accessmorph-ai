# AccessMorph AI verification and evaluation

December 3, 2026 · SpectoV SNH-WD-02 · Synthetic coursework

## Intent holdout

The 60 examples in [holdout.json](holdout.json) were labeled before the engine ran. They are separate from the 40 examples in the existing regression suite. An interpretation counted as correct when the engine applied a validated layout with the expected set of goals and entity IDs. Where specified, the time kind, urgency and explicit preferences also had to match. For requests labeled for clarification, preserving the layout counted as correct. A false positive was an applied layout for a request labeled for clarification.

| Expected category | Examples | Correct interpretations | Correct clarifications | Incorrect supported requests | False-positive adaptations |
| --- | ---: | ---: | ---: | ---: | ---: |
| Exam | 6 | 2 | 0 | 4 | 0 |
| Assignment | 6 | 4 | 0 | 2 | 0 |
| Deadlines | 6 | 1 | 0 | 5 | 0 |
| Planning | 5 | 3 | 0 | 2 | 0 |
| Course | 4 | 3 | 0 | 1 | 0 |
| Notes | 4 | 2 | 0 | 2 | 0 |
| Practice | 4 | 2 | 0 | 2 | 0 |
| Overview or preferences | 5 | 3 | 0 | 2 | 0 |
| Mixed | 6 | 6 | 0 | 0 | 0 |
| Clarification expected | 14 | 0 | 14 | 0 | 0 |
| **Total** | **60** | **26** | **14** | **20** | **0** |

Overall, 40/60 (66.7%) met the labeled outcome. Of 46 actionable requests, 26 (56.5%) were interpreted correctly. The 20 misses included 17 preserved layouts and three applied layouts with incomplete fields. For example, “Which assignment has the closest deadline?” surfaced both assignment and deadline keywords at insufficient confidence. “Can I finish the stats worksheet on Saturday?” omitted the assignment ID. “I want a few graph traversal practice questions” selected practice without identifying Data Structures.

[Raw pre-fix results](intent-results.json) retain every expected and observed outcome. No local rules were tuned on the holdout. The rerun after tightening remote eligibility was a **regression check**. All local counts stayed the same. Eligibility dropped from 13 cases to 12 because the class-cancellation request could no longer reach a provider. Eligibility measures routing, with no inference about whether a model would succeed. The browser exercised four injected mock calls for assist, timeout, invalid output and a delayed response. Live assisted accuracy was unverified.

## Scripted task comparison

Three paired trials per task used the production build in fresh Chrome browser contexts at 1440×900. Both paths started on the same overview, fixture clock and storage snapshot, with an identical seeded draft for the resume task. Browser contexts were isolated from one another. The runner alternated which path went first by trial. All 30 attempts reached their matching completion checks.

| Task and completion check | Manual → adapted clicks | Manual → adapted total actions | Manual → adapted transitions | Action reduction |
| --- | ---: | ---: | ---: | ---: |
| Data Structures midterm · open the graph-search study resource | 2 → 1 | 2 → 3 | 1 → 1 | −50.0% |
| Graph traversal lab · submit fixture response and verify receipt | 3 → 2 | 4 → 5 | 1 → 1 | −25.0% |
| Upcoming deadlines · verify dated lab and memo entries in the current calendar | 1 → 0 | 1 → 2 | 1 → 1 | −100.0% |
| Statistics revision and design memo · open the study sheet and verify memo receipt | 6 → 3 | 7 → 6 | 3 → 1 | **14.3%** |
| Resume unfinished work · verify existing text, append and verify persisted draft | 1 → 0 | 2 → 3 | 1 → 1 | −50.0% |

Total actions are clicks + explicit keyboard commands + text-entry actions. The adapted path counts objective entry as one text action and Enter as one command. The scripted fill focuses its field directly. The runner records the objective character count in each trial, without simulating each keystroke or the time a person would spend composing it. Reading dates and content is represented by checking the displayed data. Transitions count observed hash navigations and the single in-place workspace adaptation. Reductions use `100 × (manual median − adapted median) / manual median`. Negative values indicate additional actions or time.

| Task | Manual median (ms) | Adapted median (ms) | Scripted time reduction |
| --- | ---: | ---: | ---: |
| Data Structures midterm | 333.86 | 438.05 | −31.2% |
| Graph traversal lab | 542.07 | 631.21 | −16.4% |
| Upcoming deadlines | 251.14 | 329.56 | −31.2% |
| Statistics revision and design memo | 830.37 | 750.42 | 9.6% |
| Resume unfinished work | 290.67 | 333.69 | −14.8% |

[Raw browser evidence](browser-results.json) contains each action, transition, completion flag, elapsed time, all latency samples, and browser details. Elapsed task time is runner wall time from its first action to the observed completion condition. It includes browser automation and waiting. These results describe selected paths through a small synthetic fixture. Three pairs per task do not establish human time savings.

## Performance

| Measurement | Warmups | Iterations | Median | P95 |
| --- | ---: | ---: | ---: | ---: |
| Deterministic engine, default | 400 | 4,000 | 0.3328 ms | 0.8773 ms |
| Deterministic engine, personalized | 400 | 4,000 | 0.3618 ms | 0.8315 ms |
| Local objective through React DOM commit | 10 | 60 | 9.50 ms | 11.70 ms |

Seven fresh production browser loads had a median load event of 251.70 ms and a median first workspace heading mount of 302.10 ms. Production JavaScript measured 301,740 bytes (94,374 gzip). CSS measured 13,536 bytes (3,402 gzip). First-run navigation and resource timing reported 317,171 transferred bytes on loopback.

The default engine run measured higher than the Phase 02 record (0.1715 ms median and 0.4225 ms p95), and the DOM result measured higher than the Phase 03 record (7.70 ms and 9.10 ms). Across the two current engine profiles, both p95 values remained below 1 ms. These runs did not isolate any one feature as the cause of the historical differences. [Raw engine samples](engine-results.jsonl)

The engine timing covers interpretation, ranking, composition and validation using the 40-example regression dataset. The personalized profile enables high contrast, 125% text, reduced motion, focus mode, two pins and one feedback weight. DOM commit timing starts at the local submit handler and ends in the React layout effect after the updated DOM is committed. It excludes typing, paint and provider latency. Cold loads use a fresh browser context per sample and loopback Express. Figures are machine-specific, with nearest-rank percentiles.

## Accessibility and production browser findings

- Production Chrome covered 1440×900, 768×1024, 390×844 and 360×800. At each recorded viewport, document width matched client width. Chrome’s own browser zoom was tested in isolated profiles at 100% and 200%. The same window yielded 1418×802 and 709×401 CSS pixels respectively, with device pixel ratio 1 and 2. Overview, assignment, and confirmation fit the tested widths, and Escape dismissed the review.
- Keyboard checks covered the visible skip link, movement to the workspace and objective, Enter to arrange, focus retention during a morph, Escape restoring review-button focus, and keyboard confirmation. Labels and live-status DOM were inspected. System reduced motion took precedence over the app’s Standard setting. High contrast, 150% text and controls, focus mode, pin compatibility and reset were exercised together at 360 pixels.
- Axe found zero violations in seven states: overview, exam with inspector, assignment confirmation, mixed layout, open preferences, high contrast with enlarged text and focus, and emulated forced colors. After the system-color fix, the forced-colors primary button measured 21:1. The remaining incomplete checks concern decorative arrows hidden from assistive technology. They inherit the links’ foreground. An actual screen reader and OS-native forced-colors palette were unverified. The browser’s forced-colors emulation and accessibility tree are separate checks.
- Visual review followed the existing forest-green and warm-neutral layout. The desktop sidebar and agenda maintain distinct proportions. The tablet layout keeps the assignment editor in the main column, and mobile uses a single column with wrapping actions. The preferences, inspector, feedback explanation and confirmation use existing disclosure and form patterns.

### Screenshots

1. [Default workspace, 1440 px](../screenshots/06-verification/01-default-1440.png)
2. [Exam preparation, 1440 px](../screenshots/06-verification/02-exam-1440.png)
3. [Assignment editor, 768 px](../screenshots/06-verification/03-assignment-768.png)
4. [Mixed objectives, 390 px](../screenshots/06-verification/04-mixed-390.png)
5. [Accessibility preferences, 390 px](../screenshots/06-verification/05-preferences-390.png)
6. [High contrast and focus, 360 px](../screenshots/06-verification/06-contrast-focus-360.png)
7. [Morph Inspector, 1440 px](../screenshots/06-verification/07-inspector-1440.png)
8. [Feedback-influenced ranking, 1440 px](../screenshots/06-verification/08-feedback-1440.png)
9. [Assignment confirmation, 768 px](../screenshots/06-verification/09-confirmation-768.png)
10. [Chrome 200% zoom and confirmation](../screenshots/06-verification/10-chrome-zoom-200.png)
11. [Chromium forced-colors emulation, 360 px](../screenshots/06-verification/11-forced-colors-360.png)

## Reproduce

The recorded environment used Windows 10.0.26300, Intel Core i7-13620H, Node 25.8.2, npm 11.11.1, Chrome 158.0.8127.37, Playwright Core 1.65.2 and axe-core 4.14.1. From the repository root:

```powershell
npm ci
npm run lint
npm test
npm run build
npm audit --json
git diff --check
node harness/evaluation/intent.mjs > holdout-rerun.json
node src/engine/benchmark.ts --samples
node src/engine/benchmark.ts --personalized --samples
npm install --prefix node_modules/.phase06 --no-audit --no-fund playwright-core@1.65.2 axe-core@4.14.1
node harness/evaluation/browser.mjs
```

The browser runner defaults to the Windows Chrome installation under Program Files. Set `$env:QA_CHROME` to a different Chrome binary if needed. It starts an isolated loopback instance of the production Express app, uses the bundle from the build step, injects an in-memory mock for the assisted cases, and overwrites the browser JSON and screenshot directory contents. The test tools install under ignored `node_modules`. Capture reruns separately when comparing before and after.

## Evidence for the demonstration

- A single mixed objective reduced the measured path from seven to six actions and from three workspace transitions to one. Manual navigation took fewer actions for the four simpler tasks.
- The independent local rules holdout correctly interpreted 26 of 46 supported requests and preserved the layout for all 14 requests labeled for clarification. The demo can show the clarification path for an unfamiliar phrase.
- Showcase an assignment edit across a layout change, then a keyboard confirmation. The production check verified that the draft survived morph, undo and reload, and that the receipt appeared after explicit confirmation.
