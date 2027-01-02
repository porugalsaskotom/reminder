# Project architecture standards

This document extends the shared [Architecture and data design standard](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/architecture.md) with constraints specific to reminder.

Read the shared standard first. The detailed project architecture is documented in [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md), and the recurrence contract in [docs/RECURRENCE_MODEL.md](../docs/RECURRENCE_MODEL.md).

## Project-specific constraints

- Keep the periodic calendar engine independent from Telegram, D1, and presentation code
- Use one periodic calculation engine and the four fixed category presets; do not introduce separate daily/monthly/yearly strategies or a dynamic strategy registry
- Keep non-periodic task types separate from periodic recurrence: one-off tasks use `start_date` and nullable `completed_at`; manual tasks use `next_due_at`, `last_completed_at`, and nullable `completed_at`. Neither belongs in the periodic engine.
- Keep Telegram interaction flows in the application layer, task and calendar rules in the domain layer, UI rendering in presentation, and external API/storage access in infrastructure
- Preserve the canonical persisted task model; do not add runtime compatibility paths for retired recurrence formats
- Treat D1 state shape and production records as critical compatibility boundaries; follow the data-safety requirements in the local development standard
