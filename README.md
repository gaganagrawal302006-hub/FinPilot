# FinPilot

**Understand your money. Plan it better. Save smarter.**

FinPilot is an AI-powered personal finance decision-support application for understanding everyday spending, tracking recurring commitments, reconciling bills against payment evidence, and preparing practical monthly plans.

## Product focus

The signature workflow is **Expected → Billed → Paid → Reconciled → Action**.

FinPilot connects financial records that users normally inspect separately and explains meaningful differences with evidence. It is designed for everyday budgeting and financial awareness, not investment advice.

## Current status

This repository is being initialized. The first implementation milestone is repository and application scaffolding, followed by the reviewed database schema and shared frontend/backend contracts.

See:
- [Product blueprint](docs/PRODUCT_BLUEPRINT.md)
- [Build plan](docs/BUILD_PLAN.md)
- [Team handoff workflow](docs/TEAM_HANDOFF.md)
- [AI agent rules](docs/AI_AGENT_RULES.md)
- [Supabase setup](supabase/README.md)

## Planned stack

- React + TypeScript + Vite
- Tailwind CSS and accessible UI primitives
- Motion for React for purposeful transitions
- Supabase Auth, PostgreSQL, private Storage and Edge Functions
- Zod for validation
- PDF.js and PapaParse for document ingestion
- Gemini through a server-side adapter, with a non-AI fallback
- Vercel for frontend hosting

The final dependency versions and package manager will be selected during the bootstrap milestone and recorded in the lockfile.

## Development workflow

This team works **sequentially, not concurrently**. Only one developer edits the shared `development` branch at a time. The other developer reviews the pushed changes, makes agreed corrections, pushes them, and hands the turn back.

- `main`: stable, reviewed milestones.
- `development`: shared active integration branch, with one active writer at a time.

Read [TEAM_HANDOFF.md](docs/TEAM_HANDOFF.md) before making changes.

## Local setup

Package manager: **npm** (used as the single package manager with `package-lock.json`; Bun was not available in the bootstrap environment).

```bash
npm install
npm run dev
```

Verification scripts:

```bash
npm run typecheck
npm run lint
npm run build
```

Never commit real environment files, API keys, bank data, personal statements, or service-role credentials. Use synthetic financial records for development and demos.
