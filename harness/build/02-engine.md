# Phase 02-engine

## Read first
AGENTS.md, GOALS.md, PLANS.md, harness/PRODUCT.md, ARCHITECTURE.md, DESIGN.md, TESTING.md, SECURITY.md and previous phase notes.

## Scope
Implement registry, intent classifier, ranking, constraints and validation as pure modules. Do not integrate LLM yet.

## Acceptance criteria
Different paraphrases generate ranked plans; unknowns preserve state; mixed goals, permissions, dependencies, stable scores tested.

## Verification
Run unit matrix in TESTING.md, include failure cases and complexity explanation.

## Gate
Do not start later phases. Record actual commands/results, changed files, decisions, unresolved risks and a short interview explanation in harness/context/02-engine.md; append harness/build-log.md. Stop for user approval. No commit, push or deployment without permission.
