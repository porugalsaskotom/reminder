# Project development standards

This document extends the shared [Development workflow](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/development.md) with repository-specific requirements.

Read the shared workflow first. Detailed domain and implementation guidance remains in [docs/DEVELOPMENT.md](../docs/DEVELOPMENT.md).

## Multi-step audits and investigations

When the user authorizes an audit or investigation as a continuing task, follow the shared [Autonomous work mode](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/autonomous-mode.md). Treat the audit as one continuous process, not as a sequence of separately completed subtasks or separately authorized chat turns.

- Keep working through all remaining in-scope audit areas after each finding or fix
- Use progress updates to say what is being investigated and what has been found or changed; do not announce a "next step" instead of doing it
- Do not stop or end the response merely because one section is complete
- Pause for the user's input only when a concrete decision genuinely requires it; continue independent work around that blocker
- Report overall completion only after the full authorized audit scope is covered, or clearly identify the exact remaining items that cannot proceed and why

## Tests, checks, and deployment

- Inherit the shared default for tests and automated verification; do not add or run them unless the user explicitly asks
- Cloudflare Workers Builds is connected to `porugalsaskotom/reminder`, watches `main`, and has automatic builds enabled. Pushing a commit to GitHub `main` starts the production deployment with `npx wrangler deploy`.
- Push directly to GitHub `main`; no separate push through the Cloudflare dashboard or Dash Quest is needed, and no GitHub Actions workflow is part of this path.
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
