# Project development standards

This document extends the shared [Development workflow](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/development.md) with repository-specific requirements.

Read the shared workflow first. Detailed domain and implementation guidance remains in [docs/DEVELOPMENT.md](../docs/DEVELOPMENT.md).

## Tests, checks, and deployment

- Inherit the shared default for tests and automated verification; do not add or run them unless the user explicitly asks
- Production deployment is automatic: commits to the production branch `main` are expected to trigger the Cloudflare Git integration and update the Worker
- Do not run a manual `wrangler deploy` or otherwise initiate a separate deployment as part of ordinary development
- Do not routinely tell the user that deployment was not run, is needed, or is pending; report deployment only when asked or when a concrete failure/blocker is observed
- Do not claim a deployment succeeded unless its success was explicitly checked and observed

## Production data and infrastructure

- Never delete or recreate the D1 database, the `bot_state` table, or the record with `id = 1`
- Before an explicitly requested state-normalization or data-format change, prepare a backup and recovery plan for the existing `state_json`
- Do not change the `state_json` format without an explicit conversion and recovery plan
- Do not rename the `BOT_TOKEN`, `CHAT_ID`, `WEBHOOK_SECRET`, or `DB` bindings
- Do not change the `*/15 * * * *` Cron schedule or webhook URL without a concrete need and explicit authorization
- Never commit tokens, secrets, or credentials
- Preserve production task records in the canonical periodic format; retired formats are intentionally unsupported
