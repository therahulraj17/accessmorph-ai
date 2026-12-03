# Codex entry prompts
## Start (paste into Codex)
Read AGENTS.md, GOALS.md, PLANS.md and harness/README.md. Inspect this repository read-only, including existing files and git status. Then implement only harness/build/00-foundation.md. Follow its acceptance criteria, run verification, record actual outcomes in harness/build-log.md and harness/context/00-foundation.md. Stop and summarize changes, risks and next phase. Do not commit or push.
## Continue
Read AGENTS.md and the last build-log entry. Inspect current git diff. Implement only the next approved phase listed in PLANS.md, following its build file. Verify and update evidence; stop at the gate.
## Review
Read harness/TESTING.md and DESIGN.md. Review current code for correctness, accessibility, data loss, security and generic AI-dashboard styling. Write prioritized findings to harness/code_review/review.md with file/line references. Do not modify app code until approved.
## Fix
Address approved review findings only. Add regression tests, rerun checks and update build-log. Explain each fix in plain language.
