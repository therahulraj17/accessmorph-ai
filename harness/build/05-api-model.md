# Phase 05-api-model

## Read first
AGENTS.md, GOALS.md, PLANS.md, harness/PRODUCT.md, ARCHITECTURE.md, DESIGN.md, TESTING.md, SECURITY.md and previous phase notes.

## Scope
Implement optional Express classification endpoint with schema, opt-in, timeout and fallback. If time limited, keep rules-only and document.

## Acceptance criteria
No key needed for core app; invalid model output and network failure fall back; no secret client bundle; no arbitrary actions.

## Verification
Test health, malformed input, timeout, no key and model disabled; inspect network and git diff.

## Gate
Do not start later phases. Record actual commands/results, changed files, decisions, unresolved risks and a short interview explanation in harness/context/05-api-model.md; append harness/build-log.md. Stop for user approval. No commit, push or deployment without permission.
