# Phase 02 — Intent and ranking engine

Date: 2026-12-03

## Changed files

| Files | Purpose |
| --- | --- |
| `src/engine/intent.ts` | Bounded English interpretation with weighted goals, entities, temporal constraints, explicit preferences, confidence, and clarification codes |
| `src/engine/{registry,context,rank}.ts` | Metadata for ten existing widgets, eligibility, real deadline proximity, neutral defaults, and explained score contributions |
| `src/engine/{compose,validate}.ts` | Versioned blueprint, hierarchy, dependencies, navigation, suggested interaction steps, focus anchor, validation, and fallback |
| `src/engine/{engine.test,intentCorpus,benchmark}.ts` | Regression and integration tests, labeled examples, and reproducible engine timing |
| `src/data/{fixtures,workspaceIds}.ts`, `src/components/navigation.ts`, `src/components/widgets/{Overview,Assignments,Study}.tsx` | Shared fixture aliases and IDs for registry entries, routes, and rendered widgets |
| `harness/build-log.md`, `harness/context/02-engine.md` | Phase evidence and approval gate |

The package manifest, dependencies, Express API, storage format, and React layout remain as in Phase 01. The baseline goal form still saves text locally. Phase 03 owns calling the engine from that form and applying plans.

## Engine contract and decisions

- `planObjective(text, context, previous?)` returns structured intent, a serializable blueprint, and an apply or preserve decision. It does not dispatch domain actions. Input and its normalized form are each bounded to 500 UTF-16 code units. Serializing a plan includes stable IDs and derived metadata without the original objective text.
- The interpreter recognizes overview, exam prep, assignments, deadlines, planning, courses, notes, and practice. It retains separate goals and their known course, assignment, and time where supported. It recognizes course codes and fixture aliases, today, tonight, tomorrow, this week, next week, weekdays introduced by by/on/before, and ISO calendar dates.
- The confidence indicator is a rule strength. A contextual verb, entity-specific assignment, or recognized temporal context scores 0.90. A short standalone topic scores 0.68, a weaker mention scores 0.50, and preference-only input scores 0.85. Overall confidence is the weakest retained goal. Below 0.55, or on a contradictory, ambiguous, partial, or unsupported request, the result asks for clarification and preserves a validated previous plan when available. These values are heuristics with no statistical calibration.
- Contrast, text size, reduced motion, and focus are explicit requests. Trusted context preferences take precedence. Independent requirements for keyboard compatibility, motion, density, permissions, known selection, viewport, and dependencies determine eligibility before ranking. Demo permissions are local presentation constraints.
- Ranking uses `0.40 × relevance + 0.20 × urgency + 0.20 × preference fit + 0.10 × history + 0.10 × device fit`. Relevance is weighted across goals. Urgency takes the maximum of the goal-weighted request signal and the applicable real fixture deadline signal or trusted override. Submitted work does not add deadline urgency. Missing history, preference, unavailable deadline context, and unknown viewport suitability use 0.5. Missing viewport uses the wide layout limit with a neutral device score. Preferences use combined suitability and are never inferred from disability.
- Feedback inputs are bounded to −1 through +1 and mapped to 0 through 1. No feedback history is synthesized or recorded. Comparison uses 0.025 score bands, preserves prior order within a band when available, and breaks remaining ties by exact score then registry order. Explanations show actual weighted contributions.
- Primary capacity is three on compact and five on wide, or two and three in focus mode. Eligible pins alone may exceed capacity. Composition keeps a representative for each supported mixed goal if one is eligible, adds dependencies, and prioritizes navigation while retaining access to the permitted module directory. The editor depends on the brief. Its suggested steps are display data and stop at draft review. A submitted assignment gets a receipt-reading step.
- Blueprint validation checks known, unique and eligible widgets, context and selected entity compatibility, pins, dependency closure, exact navigation and directory IDs, trusted action hints, and bounded score arithmetic. Cycles and missing registry edges are rejected. Unknown input or an invalid candidate keeps the previous blueprint if it still validates, then falls back to a permitted baseline.

## Generated blueprint examples

The following are excerpts from `node src/engine/benchmark.ts` with the fixture clock fixed to 3 December 2026 at 09:00 local time. The first two use wide context. The mixed example uses compact context.

| Objective | Primary IDs in order | Secondary IDs in order | Navigation priorities |
| --- | --- | --- | --- |
| Prepare for my Data Structures midterm | `study-resources`, `calendar-week`, `practice-quiz`, `study-notes`, `course-list` | `agenda` | Courses, Calendar, Practice quiz, Notes, Overview |
| Submit the graph traversal lab | `assignment-editor`, `assignment-list`, `assignment-requirements`, `next-deadline`, `agenda` | `course-list` | Assignments, Overview, Courses |
| Revise for the stats midterm tomorrow and finish the heuristic memo by Friday | `agenda`, `course-list`, `calendar-week` | `assignment-list`, `assignment-requirements`, `assignment-editor`, `study-resources` | Overview, Courses, Calendar, Assignments |

The exam blueprint targets `data-structures`. The assignment blueprint targets `graph-traversal`. Its editor scored 0.794 from relevance 1, urgency 0.72, preference fit 0.5, history 0.5, and device fit 1. The editor depends on `assignment-requirements`, and the ordered hints include `read-brief`, `edit-draft`, and `review-draft`. The mixed intent records Applied Statistics and Interaction Design as separate goals of weight 0.5 each. It selects the heuristic review memo and retains study resources in the same blueprint.

## Verification

| Command or check | Result |
| --- | --- |
| `npm run lint` | Final pass without diagnostics. Initial run flagged template-literal style suggestions. |
| `npm test` | Final 58 passed, zero failed. All 40 labeled intent cases and all eight prior API and workspace tests passed. The initial 54-of-56 run exposed missed mixed-goal coverage and unavailable quiz handling, both corrected. |
| `npm run build` | Final TypeScript and Vite build passed. An initial type check found that viewport was inferred too broadly, which was corrected. |
| `npm run dev -- --port 5192 --strictPort` | Browser regression passed at 1440×900 and 390×844. Verified the shared widget IDs on the overview, assignment detail, calendar, notes, and quiz. Keyboard goal saving kept the overview order. A synthetic draft survived manual navigation and reload. At 390 px, the document width and scroll width both measured 375 px after the scrollbar. The browser log check found no warnings or errors. |
| `node src/engine/benchmark.ts` | Windows, Node.js 25.8.2. Ran 10 untimed passes through 40 examples, then timed 100 passes using `performance.now()` around each full intent-to-validated-plan call. Across 4,000 calls, median was 0.1715 ms and p95 was 0.4225 ms. |
| `git diff --check` and `git diff --no-index --check` | Passed for the tracked diff and untracked Phase 02 files. |

The corpus is a hand-labeled regression set covering the implemented vocabulary and failure cases. It is not an independent accuracy evaluation. Timing comes from one local Node.js run with synthetic input. It excludes rendering, storage, network, and student task time.

## Complexity and interview explanation

For `n` widgets, `g` goals, `e` dependency edges, and `f` fixture records, context and ranking cost `O(n × g + n log n + e + f)`. The dependency graph check is `O(n + e)`. Mixed coverage scans ranked widgets once per goal. Composing or validating the selected actions also sorts `a` available steps, giving blueprint validation `O(n + e + f + a log a)` after context resolution.

The same registry is used for every objective. Each component contributes its own independent metadata and is scored against the actual mix of goals. Changing the deadline, viewport, feedback, or accessibility context can move it within the same task, and concurrent goals can select pieces across modules. The output is a constrained blueprint. Student records stay in the existing store outside that blueprint.

## Remaining limits and gate

Interpretation is supported for documented English patterns and fixture aliases. Complex negation, arbitrary subject names, recurring schedules, and free-text date parsing remain outside the supported rules. The fixture has one practice quiz, for Data Structures, and existing notes can be edited. Live rendering and navigation changes, accessibility controls, user feedback collection, model integration, and task-time benchmarking belong to later phases.

Await approval before starting [Phase 03 — Dynamic renderer and navigation](../build/03-morph.md).
