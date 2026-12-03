# AccessMorph AI · presentation source

Use the five numbered sections in order, then the Web Development checklist. Replace the participant placeholders while exporting the deck or PDF. [Official PPT format](https://snh.hiringspectov.com/submission/format/)

## 01 · Basic information

- **Project title** · AccessMorph AI
- **Participant name** · [Participant to complete]
- **Track** · Web Development
- **Project ID** · [Participant to complete from SpectoV]
- **Challenge** · SNH-WD-02 WebMorph

## 02 · Problem and context

Students move between revision, assignment writing and planning. A fixed hierarchy makes them rediscover relevant tools on each switch. The user is a student managing coursework on desktop or mobile, including students who explicitly choose larger controls, higher contrast, reduced motion or focus mode. WebMorph asks for the actual web interface to restructure around the user’s objective. [Official Web Development challenge](https://snh.hiringspectov.com/tracks/web-dev/)

## 03 · Solution overview

```mermaid
flowchart LR
    A[Academic objective] --> B[Local intent rules]
    B --> C[Eligible widget ranking]
    C --> D[Validated blueprint]
    D --> E[Workspace, navigation, and next steps]
    F[(Browser-local coursework and preferences)] <--> E
    F --> C
```

Show the baseline overview, then the same app reorganized for exam prep and a mixed goal. Built a functional React workspace, a typed ranking and validation pipeline, domain-state persistence, an inspector, accessibility controls, feedback, and contextual suggestions.

## 04 · Web Development implementation

- **Frontend** · Vite builds a React and TypeScript app. User objectives and context become typed plans. The same registered components render in new positions with task-specific navigation.
- **Backend and storage** · Express serves the app and API on one origin. `GET /api/health` reports HTTP liveness. Drafts, local receipts, notes and preferences use versioned browser storage.
- **APIs** · `POST /api/intent` is an optional server-side OpenAI Responses adapter for bounded extraction. It has mocked integration evidence. The video uses local rules.
- **Authentication** · Single-user browser-local demo with synthetic data. There are no accounts, server authorization, or cross-device sync. Local assignment confirmation saves a demo receipt.
- **Hosting** · One prepared Render Node service. Public URL [participant to add after verification, if used].

## 05 · Impact and demo

- **Innovation** · Combine registered tools from different parts of the app for one mixed objective, while a draft stays bound to its assignment ID. The inspector exposes each score and validation result.
- **Measured impact** · The mixed Statistics and design memo task went from 7 to 6 actions and from 3 to 1 workspace transitions. Suggestions saved one action over typing in four tasks and matched manual action counts. Their scripted median times were higher than manual navigation.
- **Intent results** · Original independent internal holdout interpreted 26/46 supported cases. Regression replay interpreted 46/46. The fresh internal first pass interpreted 27/35. All three correctly clarified 14/14. These are authored evaluations and scripted browser trials. [Raw evidence](../context/06.1-intent-improvements.md)
- **Demo** · Baseline → exam → mixed study and assignment → draft retention → preferences and feedback → clarification and undo. [Timed sequence](DEMO-SCRIPT.md)
- **Limits and next steps** · Some indirect deadline and mixed entity phrases still miss. Future work could add a broader independent evaluation, assistive-technology testing, and an authenticated storage adapter.

## Web Development checklist

| Topic | Slide evidence |
| --- | --- |
| Frontend and key libraries | React, TypeScript, Vite, stable widget IDs and semantic controls |
| Backend | Node.js and Express serving the build and the two API endpoints |
| Database and persistence | Browser-local versioned `localStorage` for synthetic work and preferences |
| APIs and third parties | Optional OpenAI Responses extraction, mocked in verification |
| Authentication and authorization | Single-user demo with local presentation constraints |
| Hosting | Single Render Node service configuration prepared |
| Architecture | Deterministic ranking and blueprint validation before React rendering |
| Performance | Phase 06 local objective-to-DOM-commit median 9.50 ms and p95 11.70 ms over 60 submissions, including engine work and React commit |

Development used Codex for implementation and verification assistance. See [the project disclosure](../../README.md#third-party-technology-and-ai-disclosure).
