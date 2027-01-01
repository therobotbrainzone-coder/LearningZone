# Phase 0 baseline snapshot

Captured before any college-course specification or shared app change.

- `head.txt` — base commit the working tree was built on.
- `git-status.txt` — exact tracked/untracked state at capture time.
- `working-tree.patch` — `git diff HEAD --binary` for all tracked modifications, including staged work in `src/app.js` and `src/ui/course-home.js`.
- `programs.js` — copy of the untracked `src/data/programs.js` so the Programs tab work is not lost if the working tree is ever reconstructed.
- `baseline-files.sha256` — SHA-256 hash of every tracked file in the base snapshot plus `src/data/programs.js`.

## Reconstructing from the baseline

Do not run destructive Git commands on the live working tree. If a reconstruction is ever needed, use a clean worktree or copy of the repository at `head.txt`, apply `working-tree.patch`, and copy `programs.js` into `src/data/programs.js`.

## Regression check

Run from the repository root:

```powershell
node scripts/verify-baseline.mjs
```

The suite checks syntax of all repository JavaScript modules, the 10 intro x86-64 lesson definitions and reference task solutions, simulator rejection cases, the quiz-restart lesson flow, all five calculator goal-project parts (including the keyed default), course catalog ordering, goals alignment, Programs data integrity, review-bank alignment, and baseline course-project offsets.

The snapshot files are immutable; do not edit them during course implementation.
