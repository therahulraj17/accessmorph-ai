# AccessMorph AI · hackathon release candidate

## Included

- Rules-first academic workspace with live rearrangement, prioritized navigation, and mixed objectives.
- Fixture-backed suggestions for revision, deadline review and unfinished work.
- Browser-local drafts, notes, practice quiz state, and explicit assignment confirmation.
- User-controlled contrast, text and control sizing, motion, focus mode, pinning and feedback.
- Morph Inspector with real score contributions, validation and provenance. Layout undo leaves coursework edits intact.
- Same-origin Express service with Render configuration, health endpoint, and an optional server-side OpenAI intent adapter. The release demo runs rules-only.

## Evidence

The original internal holdout interpreted 26 of 46 supported requests. Its regression replay interpreted 46 of 46. The fresh internal first pass interpreted 27 of 35. Each correctly clarified all 14 expected clarification cases in its dataset. Phase 06.1 ran 42 scripted browser trials. The mixed task removed one action and two transitions. Suggestions removed one action versus typing for four tasks and tied manual counts, with higher scripted median times. [Measured evidence](../context/06.1-intent-improvements.md)

Phase 07 passed 85 automated tests, including a new hosted/development binding test, and built from a clean dependency installation. A local HTTPS browser smoke checked assignment persistence. [Release verification](../context/07-delivery.md)

## Known limits

The sample courses are synthetic and belong to one browser profile and origin. There are no accounts, cross-device synchronization, or real LMS submissions. Some natural-language requests need clarification or resolve incorrectly. The optional provider has mock coverage. Live OpenAI behavior, native screen-reader use and actual Render-host performance remain unverified. Automated accessibility results describe the tested states.

## Release handoff

[Deployment guide](DEPLOYMENT.md) · [Presentation source](PRESENTATION.md) · [Timed demonstration](DEMO-SCRIPT.md) · [Interview prep](INTERVIEW-PREP.md) · [Submission checklist](SUBMISSION-CHECKLIST.md) · [Final verification](../context/07-delivery.md)
