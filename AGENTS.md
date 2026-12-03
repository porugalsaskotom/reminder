# AI agent instructions

## Instruction hierarchy

- Follow this file and the local `PROJECT_WORKFLOW.md` and `WRITING_RULES.md`
- Apply the shared baseline from [Project Standards](https://github.com/porugalsaskotom/project-standards) where relevant
- Project-specific constraints in this repository add detail to the shared standards; do not silently override them
- Read the relevant source files and documentation before making changes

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
