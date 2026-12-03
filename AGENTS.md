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

### D. Add or change a recurrence/task type

This is a specialized change. Before planning or editing:

1. Read `docs/ADDING_RECURRENCE_TYPES.md` completely
2. Read `docs/ARCHITECTURE.md` sections "Domain", "Application", "Presentation", and "Data model and backward compatibility"
3. Inspect `src/domain/recurrence.js`, both existing type modules in `src/domain/task-types/`, `src/application/telegram-handlers.js`, `src/application/task-use-cases.js`, and `src/presentation/telegram-ui.js`
4. Search for all type-specific checks and all consumers of recurrence metadata
5. Distinguish what the registry makes automatic from what still requires explicit application or presentation work
6. Preserve legacy records and unknown recurrence properties

Do not assume that registering a type alone completes its user-facing creation, editing, detail, completion, reset, sorting, or reminder behavior.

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
- Do not expose secrets, alter production resources, or deploy unless explicitly requested
- Verify build/deployment status before making claims about production behavior

## Project context

This repository contains a Telegram bot for recurring tasks and reminders, deployed as a Cloudflare Worker and backed by Cloudflare D1.

## Working rules

- Communicate with the user in Russian by default
- Keep repository documentation, agent instructions, developer-facing explanations, and code comments in English
- Keep user-facing Telegram text in Russian and follow `WRITING_RULES.md`
- Preserve existing behavior and persisted-data compatibility unless the user explicitly requests a change
- Never delete or recreate production D1 resources or records without explicit authorization and a verified recovery plan
- Never expose or commit secrets
- Do not deploy or make externally visible production changes unless explicitly requested
- Report only checks and deployments that were actually performed and observed

## Completion

- Review the final diff and relevant callers/consumers
- Run available syntax/build checks where practical; automated tests are currently not being written or maintained
- Update the relevant documentation and `CHANGELOG.md`
- Report changed files, checks actually performed, and remaining limitations
