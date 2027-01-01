# AI Agent Task Rules

Read root AGENTS.md and docs/TEAM_HANDOFF.md before coding.

Before implementation:
- Confirm whose turn it is.
- Inspect git status, branch, recent commits and handoff note.
- Pull latest development only when the tree is clean.
- Inspect existing code and dependencies.
- Ask before destructive database changes, new paid providers or architecture changes.

During implementation:
- Work only on the assigned task.
- Preserve existing behavior.
- Keep changes small and testable.
- Do not duplicate shared types.
- Do not represent mock data as live records.
- Do not seed synthetic finance records into user accounts. Use empty states and require users to enter or import their own records.

After implementation:
- Run tests, typecheck and production build where available.
- Inspect diff and check for secrets.
- Update docs/HANDOFF.md with changed files, tests, issues and next task.
- Do not push, merge or deploy without explicit human approval.
