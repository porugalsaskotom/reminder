# AI agent instructions

This file is the entry point for AI-assisted work in this repository.

## Shared standards

Apply the relevant shared standards from [Project Standards](https://github.com/porugalsaskotom/project-standards):

- [Communication workflow](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/communication.md)
- [Development workflow](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/development.md)
- [Autonomous work mode](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/autonomous-mode.md), when the user authorizes a multi-step task or audit
- [Architecture and data design](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/architecture.md)
- [Telegram bot development](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/telegram-bots.md)
- [Telegram bot deployment on Cloudflare Workers](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/telegram-bot-cloudflare.md)
- [Telegram bot logging and diagnosis](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/telegram-bot-logging.md) - mandatory default for persistent Cloudflare logs and agent-led troubleshooting
- [Telegram bot interface and inline-button style](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/telegram-bot-interface.md) - mandatory for every Telegram button, inline keyboard, navigation control, or interaction-label change
- [Interface copy workflow](https://github.com/porugalsaskotom/project-standards/blob/main/writing-rules/workflow/interface-copy.md)
- [Typography](https://github.com/porugalsaskotom/project-standards/blob/main/writing-rules/principles/typography.md)
- [Contextual minimalism](https://github.com/porugalsaskotom/project-standards/blob/main/writing-rules/principles/interface-minimalism.md)

Shared standards are the baseline. Read the relevant shared document and any applicable local counterpart before making decisions it governs. If no local counterpart exists, inherit and follow the shared document directly; absence of a local file does not mean the topic is unregulated. This repository has no project-specific autonomous-work exceptions, so use the shared autonomous work mode as written. Current user instructions take precedence for the current task; project-specific exceptions must be documented and authorized.

## Local standards and project references

- [Local architecture standards](project-workflow/architecture.md) extend the shared architecture standard
- [Local development standards](project-workflow/development.md) extend the shared development workflow and define this repository's exceptions
- [Architecture reference](docs/ARCHITECTURE.md) describes the actual system structure
- [Development reference](docs/DEVELOPMENT.md) contains implementation-specific contracts and interaction rules
- [Interface conventions](docs/INTERFACE_CONVENTIONS.md) defines project-specific labels and navigation symbols
- [Recurrence model](docs/RECURRENCE_MODEL.md) defines the canonical task data and calendar behavior

## First steps

1. Read the relevant shared standards and local counterparts for the task
2. Inspect the relevant project documentation and current source code
3. Trace the affected flow and its callers/consumers before editing
4. Make the smallest coherent change and preserve existing behavior unless a change is intended

## Task-specific guidance

### Explain or investigate

- Read the relevant documentation and trace only the code needed to answer
- Do not make changes unless requested

### Fix a bug or change behavior

- Read the relevant architecture and development standards
- Trace the affected flow end to end, including callers and consumers
- Review regression risks and the complete diff before committing

### Change recurrence behavior

- Read [Adding recurrence types](docs/ADDING_RECURRENCE_TYPES.md) and [Recurrence model](docs/RECURRENCE_MODEL.md)
- Inspect the recurrence engine, category definitions, application handlers, use cases, and presentation consumers
- Keep calendar arithmetic in the domain engine and user-flow logic in the application layer

### Change persisted data or infrastructure

- Read the local architecture and development standards and the production-data requirements
- Inspect every reader and writer of affected fields
- Do not alter production D1 resources or records without explicit authorization and a recovery plan

### Change Telegram UI or interaction flows

- Read the shared [Telegram bot interface and inline-button style](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/telegram-bot-interface.md), the shared interface-copy workflow, and [project interface conventions](docs/INTERFACE_CONVENTIONS.md). Do this for every button or Telegram UI change, even if the user does not explicitly mention standards.
- Inspect the presentation module and relevant application handlers
- Preserve callback contracts and established navigation behavior unless the requested change requires otherwise

## Project context

This repository contains a Telegram bot for recurring and one-off tasks, deployed as a Cloudflare Worker and backed by Cloudflare D1. The Worker entry point is `src/worker.js`.

## Deployment behavior

- Cloudflare Workers Builds is connected to `porugalsaskotom/reminder` and watches `main` with automatic builds enabled. A push to GitHub `main` starts the production deployment (`npx wrangler deploy`).
- Push commits directly to GitHub `main`; there is no separate push through the Cloudflare dashboard or Dash Quest, and no GitHub Actions workflow is part of this path.
- Do not run a manual deployment or ask the user to deploy or wait for a manually initiated deployment during normal work.
- Do not routinely mention deployment status, that no deployment command was run, or that deployment is pending. The user understands that committed changes will appear in the running bot after the automatic deployment completes.
- Mention deployment only when the user asks, when there is concrete evidence of a deployment failure or a blocker, or when a deployment-related decision/action is genuinely required.
- This is a reminder-specific operational convention, not a shared default for other repositories.
