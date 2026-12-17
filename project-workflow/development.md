# Project development standards

This document extends the shared [Development workflow](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/development.md) with repository-specific requirements.

Read the shared workflow first. Detailed domain and implementation guidance remains in [docs/DEVELOPMENT.md](../docs/DEVELOPMENT.md).

## Multi-step audits and investigations

When the user authorizes an audit or investigation as a continuing task, follow the shared [Autonomous work mode](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/autonomous-mode.md). Treat the audit as one scope, not as a series of separately authorized chat turns.

- Keep working through the remaining in-scope audit areas after each finding or fix
- Do not stop after reporting one completed section if the next section is already within the authorized audit
- Never replace the next investigation with a promise or suggestion to do it later
- Report completion only after the audit scope is covered or the remaining items are explicitly blocked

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
