# AccessMorph AI · technical interview preparation

## Code map

| Module | Responsibility |
| --- | --- |
| [Objective form](../../src/components/Objective.tsx), [suggestions](../../src/engine/objectiveSuggestions.ts) | Typed input, explicit AI consent, actions built from future exams, deadlines and open assignments |
| [Intent](../../src/engine/intent.ts), [model schema](../../src/engine/modelIntent.ts) | Bounded normalization, rule evidence, aliases, ambiguity and negation, and the model entity allowlist |
| [Context](../../src/engine/context.ts), [rank](../../src/engine/rank.ts), [registry](../../src/engine/registry.ts) | Effective user preferences, eligibility, urgency, bounded score factors, component metadata |
| [Compose](../../src/engine/compose.ts), [validate](../../src/engine/validate.ts) | Ordered primary and supporting IDs, navigation, dependency closure, and blueprint validation and fallback |
| [App](../../src/App.tsx), [renderer](../../src/components/morph/AdaptiveWorkspace.tsx), [history](../../src/morph/history.ts) | React workspace, adaptive navigation, keyboard focus, and a bounded layout history |
| [Domain store](../../src/store/domain.ts), [personalization](../../src/store/personalization.ts) | Work and settings in separate versioned browser records |
| [Server](../../server/app.ts), [intent route](../../server/intentRoute.ts), [provider](../../server/intentProvider.ts) | Same-origin static and API hosting, validation, quota, timeout, and the optional extraction adapter |
| [Browser model client](../../src/morph/modelClient.ts) | Bounded request, response validation, latest-request identity and cancellation |

## Walkthrough

1. The local interpreter normalizes a bounded string, separates clauses, and collects goal, entity, time and preference evidence. A closed academic vocabulary tolerates small spelling mistakes. Conflicting, unsupported and unclear requests preserve the current valid layout. The weakest goal’s evidence contributes to the 0.55 rule-confidence decision. This score is heuristic.
2. The engine combines known academic scope and available widgets with effective preferences, pins, viewport and feedback. Relevance is a weighted sum over goals. Urgency considers fixture deadlines and the request. The formula weights relevance 40%, urgency 20%, preferences 20%, feedback 10%, and device fit 10%. With a fixed goal vocabulary, the ranking sort is `O(n log n)` for `n` eligible components. The scorer groups near ties into bands and can retain previous relative order within a band.
3. Registry dependency checks reject invalid references and cycles. The composer builds a bounded plan while reserving coverage for mixed goals and honoring eligible pins. The validator checks placement, uniqueness, dependency coverage, scores, navigation and allowed actions. React resolves registered IDs to known components. Dynamic plan data does not contain JSX, executable code or permissions.
4. Drafts and receipts are keyed by assignment ID in `accessmorph.workspace.v1`. Settings, pins and ratings live under `accessmorph.preferences.v2`. Decoders validate stored shapes and recover from bad records. Undo keeps at most ten presentation snapshots and validates a restored layout against current context. Confirming a submission checks that the reviewed text still matches and reports success only after persistence.
5. Feedback stores one latest explicit vote per context and widget. Repeating the same rating is idempotent. An individual full-weight goal can move a component by ±3 points from a neutral score. Mixed goals blend their history factors. A later plan can change scores even when visible order stays stable.
6. Real headings, disclosure controls, keyboard focus and status announcements support navigation. Explicit settings override suggestions inferred from objectives. System reduced motion stays mandatory. The composer enforces eligibility before scores are sorted. Browser verification covered reflow, keyboard, 200% zoom and emulated forced colors. Actual screen-reader audio remains unverified.
7. `POST /api/intent` checks JSON shape, source origin for browser requests, the 4 KiB body limit, 500-character objective cap, local eligibility and user consent. The optional module accepts strict structured extraction and keeps the key server-side. It uses sanitized errors, a 3.5-second server timeout, and process-local request limits. The browser also checks the response and discards late results after a newer objective, cancellation, navigation or a relevant configuration change.

## Likely questions

| Question | Grounded answer |
| --- | --- |
| How is this different from responsive design? | Compare exam and assignment plans at the same viewport. The workspace changes widget selection, order, destination priority and suggested sequence. Responsive behavior controls capacity and arrangement within those decisions. |
| Why keep the model out of ranking? | Rules make eligibility, ranking, validation, and task actions inspectable and testable. The model only provides bounded entity hints for weak local matches. This keeps the core available without credentials. |
| What if two objectives are submitted quickly? | Abort the old request and require identity match before using any result. Failure or cancellation keeps the current layout. The API also aborts on disconnect and enforces its own timeout. |
| How do you prevent a goal from submitting work? | A plan can focus the editor or suggest review. The editor’s explicit confirmation and checked snapshot own the submission transition. |
| What does the measured task improvement show? | For the mixed synthetic task the chosen path went from 7 to 6 actions and from 3 to 1 transitions. Typing cost is counted. Suggestions tied manual actions on four other tasks and had higher scripted median durations. The benchmark did not recruit participants. |
| Which cases still fail? | Indirect deadline questions and some mixed objectives with generic entity references missed in the fresh first pass. The original corpus replay helped verify tuning. [Evaluation evidence](../context/06.1-intent-improvements.md) |
| What changes in a production multi-user version? | Introduce server-enforced authentication and authorization, tenant-aware persistence and conflict control, policy-driven quotas, and operational monitoring. Keep the registry and contracts. Reevaluate disclosures and accessibility with real users. |

## Independently verify the AI-assisted work

Codex helped implement and test the React workspace and domain storage, intent/ranking and rendering, optional provider integration, accessibility and benchmark scripts, plus release documentation. Treat the code and recorded evidence as review material. Start with `intent.ts` and use the labeled tests to trace one successful and one ambiguous objective. Follow one widget from `registry.ts` to composition, validation and React. In a clean profile, edit a draft, rearrange twice, undo and reload. Run the provider tests to inspect consent, the payload allowlist and stale-response handling. Rerun the documented evaluations and explain the manual, typed, and suggestion paths from their raw interaction logs. [Phase 06.1 reproducibility](../context/06.1-intent-improvements.md#reproduce)
