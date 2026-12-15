# Project development standards

This document extends the shared [Development workflow](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/development.md) with repository-specific requirements.

Read the shared workflow first. Detailed domain and implementation guidance remains in [docs/DEVELOPMENT.md](../docs/DEVELOPMENT.md).

## Git workflow

- Work directly on `main` for ordinary changes
- Do not create feature branches or pull requests
- Review the complete proposed diff against the current `main` before writing changes
- Commit focused, reviewed changes directly to `main`
- Never force-push or rewrite published history

## Tests, checks, and deployment

- Follow the shared default: do not write or run tests or automated checks unless the user explicitly asks
- Do not run builds, linters, syntax checks, CI, or other verification unless explicitly requested
- Never deploy, publish, or change production resources unless explicitly requested
- Do not claim checks or deployment succeeded unless they were explicitly requested, performed, and observed

## Production data and infrastructure

- Never delete or recreate the D1 database, the `bot_state` table, or the record with `id = 1`
- Before an explicitly requested state-normalization or data-format change, prepare a backup and recovery plan for the existing `state_json`
- Do not change the `state_json` format without an explicit conversion and recovery plan
- Do not rename the `BOT_TOKEN`, `CHAT_ID`, `WEBHOOK_SECRET`, or `DB` bindings
- Do not change the `*/15 * * * *` Cron schedule or webhook URL without a concrete need and explicit authorization
- Never commit tokens, secrets, or credentials
- Preserve production task records in the canonical periodic format; retired formats are intentionally unsupported
