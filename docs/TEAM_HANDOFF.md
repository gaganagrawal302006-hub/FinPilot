# Alternating Team Handoff

## Branches
- main: stable, reviewed milestones.
- development: one shared active-work branch.

The developers work in strict turns. Only one person edits development at a time. No parallel work on the same branch.

## Turn sequence
1. Current developer confirms they own the turn.
2. Check git status --short --branch.
3. Switch to development and pull with --ff-only when the tree is clean.
4. Read docs/HANDOFF.md and inspect recent commits.
5. Implement only the agreed task.
6. Run relevant tests, typecheck and build.
7. Run git diff --check and inspect the diff.
8. Update docs/HANDOFF.md.
9. Commit and push to development after human review/approval.
10. Send the next developer the commit SHA, summary, tests, decisions and next task.

The next developer must pull the latest development before editing.

## Commands
  git status --short --branch
  git switch development
  git pull --ff-only origin development
  git log --oneline -8
  git diff --check
  git diff

After review:
  git add <reviewed-files>
  git commit -m "feat: describe completed task"
  git push origin development

Stage only reviewed files. Do not blindly stage everything.

## Release to main
When a milestone is stable, open a pull request from development to main, review it and merge it. Continue development on the development branch.

## Stop and report
Stop if the tree has unexpected changes, branch/remote state differs, a migration is destructive, or a new dependency/provider/architecture decision is needed.

Never force-push, reset shared history or overwrite another developer's changes.
