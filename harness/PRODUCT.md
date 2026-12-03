# Product specification
Persona: a student managing courses, deadlines and assignments. Synthetic fixture: three courses, two upcoming exams, three assignments (one overdue), four notes, calendar events and practice questions. Dates relative to a controllable demo clock; avoid stale hardcoded dates.
## Baseline
Sidebar Overview, Courses, Assignments, Calendar, Notes; central agenda and next deadline, course list, assignment list; search/intent input. Real navigation and edit controls.
## Scenarios
| Intent | Prioritized components | Navigation sequence |
|---|---|---|
| Prepare for exam | exam countdown, study resources, revision checklist, practice quiz | Choose course → revise → practice |
| Submit assignment | deadline, requirements, draft editor, submission | Select assignment → edit → review → confirm |
| Plan week | calendar, deadline list, task planner | Review → schedule → save |
| Overview | agenda, courses, assignments, notes | Free navigation |
Components are reused across intents; rank based on goal and context, not hardcoded page templates. Mixed goals retain relevant secondary components and require clarification when ambiguous. Unknown goals leave layout unchanged. Explicit user selection overrides inferred intent.
## UX contracts
Display why layout changed with actual score factors; show what was hidden and provide access to all modules. Undo restores layout only, not domain edits. A pinned component remains visible unless inaccessible or unauthorized. Feedback accept/reject updates per-intent preference within bounded weights; reset available. Keep unsaved draft, quiz answers, selected course and scroll/focus anchor when meaningful. Never auto-submit or delete.
