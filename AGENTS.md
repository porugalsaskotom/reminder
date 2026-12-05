# AI agent instructions

This file is the entry point for AI-assisted work in this repository. Start here, classify the user's request, and follow the corresponding reading path before acting.

## Instruction hierarchy

- Follow this file and the local `PROJECT_WORKFLOW.md` and `WRITING_RULES.md`
- Apply the shared baseline from [Project Standards](https://github.com/porugalsaskotom/project-standards) where relevant
- Project-specific constraints add detail to shared standards; do not silently override them
- When instructions or documentation conflict, identify the conflict and resolve it before making a consequential change

## First steps for every request

1. Read `PROJECT_WORKFLOW.md` and `WRITING_RULES.md`
2. Read the relevant sections of `README.md` and `docs/ARCHITECTURE.md`
3. Read the applicable parts of `docs/DEVELOPMENT.md`
4. Inspect the current source code before explaining implementation details or proposing edits
5. Use the task-specific paths below; do not read every source file indiscriminately for a simple question

## Choose the reading path by request type

### A. Explain or answer a question about the project

Examples: "How do reminders work?", "Where is the interval stored?", "What happens when I complete a task?"

- Read the relevant README/architecture/development section
- Trace only the code needed to answer accurately
- Typical entry points: `src/worker.js`, then the relevant application, domain, presentation, or infrastructure module
- Do not make changes unless requested

### B. Fix a bug or change existing behavior

- Read the relevant architecture section and the corresponding development rules
- Trace the complete affected flow: entry point -> application -> domain/use case -> presentation or infrastructure, as applicable
- Inspect callers and consumers, not only the file where the symptom appears
- Identify existing behavior and regression risks before editing
- Make the smallest coherent change and review the final diff

### C. Add a general feature

- Read `docs/ARCHITECTURE.md` and the relevant sections of `docs/DEVELOPMENT.md`
- Identify the owning layer and its boundaries
- Inspect comparable existing features and every integration point they use
- Check whether the feature affects persisted state, Telegram callbacks/messages, scheduled processing, or existing user flows
- Plan the affected files before editing; preserve existing behavior and legacy data unless a change is explicitly intended

### D. Add or change a recurrence unit or task category

The runtime has one periodic calculation engine and four fixed category presets. Before changing recurrence behavior:

1. Read `docs/ADDING_RECURRENCE_TYPES.md` and `docs/RECURRENCE_MODEL.md`
2. Inspect `src/domain/recurrence-engine.js`, `src/domain/recurrence.js`, `src/application/telegram-handlers.js`, `src/application/task-use-cases.js`, and `src/presentation/telegram-ui.js`
3. Trace every consumer of recurrence units, category metadata, and task state
4. Keep calendar arithmetic in the engine and user-flow logic in the application layer
5. Update the recurrence specification and regression checklist

Do not reintroduce separate daily/monthly/yearly calculation strategies or a dynamic strategy registry.

### E. Change persisted data, D1, or state shape

- Read the data-model and production-infrastructure sections of `docs/ARCHITECTURE.md`
- Read the critical constraints in `docs/DEVELOPMENT.md`
- Inspect every reader and writer of the affected fields, plus the current compatibility logic
- Prepare a backward-compatibility and migration/rollback plan before changing the stored format
- Never delete, recreate, or reset production D1 resources or records without explicit authorization and a verified recovery plan

### F. Change Telegram UI or interaction flows

- Read the interface rules in `docs/DEVELOPMENT.md`
- Inspect `src/presentation/telegram-ui.js` and the relevant paths in `src/application/telegram-handlers.js`
- Trace callback data and message/input flow end to end
- Preserve existing callback contracts and message behavior unless the UI change explicitly requires otherwise
- Keep user-facing Telegram text in Russian and follow `WRITING_RULES.md`

### G. Change deployment, Cloudflare, or external integrations

- Read the production-infrastructure section of `docs/ARCHITECTURE.md` and deployment/verification rules in `docs/DEVELOPMENT.md`
- Inspect `wrangler.toml`, `src/worker.js`, and the relevant integration module
- Do not expose secrets or alter production resources without explicit authorization
- Verify build/deployment status before making claims about production behavior

## Project context

This repository contains a Telegram bot for recurring tasks and reminders, deployed as a Cloudflare Worker and backed by Cloudflare D1.

## Working rules

- Communicate with the user in Russian by default
- Keep repository documentation, agent instructions, developer-facing explanations, and code comments in English
- Keep user-facing Telegram text in Russian and follow `WRITING_RULES.md`
- Preserve existing behavior and the canonical periodic task data. Retired recurrence formats and runtime migration paths are intentionally unsupported.
- Never delete or recreate production D1 resources or records without explicit authorization and a verified recovery plan
- Never expose or commit secrets
- Work directly on `main` for ordinary changes: do not create feature branches or pull requests
- Review the complete proposed diff against the current `main` before writing changes to GitHub; fix unintended changes before committing
- Commit reviewed changes directly to `main` with a clear, focused message; never force-push or rewrite history
- Run available checks and verify the Cloudflare build and deployed Worker after each commit
- Report only checks and deployments that were actually performed and observed

## Completion

- Review the final diff and relevant callers/consumers
- Run available syntax/build checks where practical; automated tests are currently not being written or maintained
- Update the relevant documentation and `CHANGELOG.md`
- Report changed files, commit, checks actually performed, deployment status, and remaining limitations
