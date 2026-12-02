# AGENTS.md

## Git Rules

Use only my identity for all Git operations.
Never add co-authors, AI attribution, bot attribution, or generated-by messages.

Before any commit or PR:
- Suggest 2-3 commit messages.
- Suggest 2-3 PR titles (if applicable).
- Wait for my selection/approval.

### Commits

- Do not commit without approval.
- First commit: use approved commit message.
- Subsequent changes:
  `git commit --amend --no-edit`
- Do not create extra commits unless explicitly instructed.

### PRs

- Do not create/update a PR without approval.
- Always suggest 2-3 PR titles first.

### Pushes

- Do not push without explicit approval.

## Testing

Before any push, test both renderers:
- Dart: `cd dart && flutter test` (and `dart analyze`).
- Web: `cd web && npm test` (and `npm run typecheck`).
- Fix any failures, including pre-existing ones, before pushing.

## Default Workflow

1. Make changes.
2. Suggest commit message options.
3. Suggest PR title options (if needed).
4. Wait for approval.
5. Commit.
6. Amend future changes with `git commit --amend --no-edit`.
7. Push only when instructed.
