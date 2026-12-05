# Project workflow

## Communication

- Communicate with the user in Russian by default
- Be direct, practical, and concise; explain important trade-offs in accessible language
- Preserve decisions already made and avoid reopening settled questions without a concrete reason
- Distinguish confirmed facts from assumptions
- Ask only when essential information is missing or a decision materially affects the result
- Obtain confirmation before destructive, costly, or externally visible actions unless already explicitly authorized

## Development workflow

1. Inspect the relevant code, `README.md`, `AGENTS.md`, and applicable documentation before editing
2. Identify affected behavior, data structures, and integration boundaries
3. Choose the smallest change that fully addresses the task
4. Preserve existing behavior and compatibility unless a change is intentional
5. Reuse established project patterns; avoid unnecessary abstractions and dependencies
6. Keep domain logic independent from Telegram, D1, and other external services
7. Keep presentation responsible for UI and input/output, not domain rules
8. Keep application workflows in use cases and handlers, not in the Worker entry point
9. Update documentation when setup, structure, configuration, behavior, or workflow changes
10. Inspect the final diff and run relevant checks where practical

## Architecture and data safety

- Give modules clear responsibilities and explicit contracts
- Keep external services and side effects at clear boundaries; inject dependencies where this improves isolation and testing
- Keep the periodic calculation engine independent from the four fixed category presets
- Document any new recurrence unit or category preset and its creation flow
- Inspect all relevant readers and writers before changing persisted data
- Keep production task records in the canonical periodic format. Retired task formats are not supported by runtime code; any legacy backup conversion must be a separate, deliberate operation.
- Do not change the `state_json` format without an explicit data-conversion and recovery plan
- Never delete or recreate the D1 database, `bot_state` table, or `id = 1` record without explicit authorization and a verified recovery plan
- Never commit secrets or credentials

## Verification and delivery

- Identify regression scenarios affected by each change
- Automated tests are not currently being written or maintained
- Check boundary dates, invalid input, and legacy data through focused review and safe runtime checks where relevant
- Run available syntax checks and builds; state clearly what was not checked
- Check Cloudflare build status and deployed Worker version before any production verification
- Do not deploy, publish, or push changes unless requested or explicitly established for the task
- At completion, summarize changed files, checks performed, and remaining limitations

## Project-specific references

- [Architecture](docs/ARCHITECTURE.md)
- [Development guide](docs/DEVELOPMENT.md)
