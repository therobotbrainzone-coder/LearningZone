# College x86-64 assembly — agent orchestration playbook

Status: **Phase 0 operating rules**. The main thread is the single orchestrator/integrator. Delegated agents do not spawn further agents.

## 1. Agent roster and routing

Verified working via the homepage signature test (July 2026 round):

| Agent | Provider ID / model used | Preferred role |
| --- | --- | --- |
| OpenCode | `opencode` / current session model | Primary implementation author, simulator/UI engineer, tests |
| Antigravity | `antigravity` / `gemini-helium` (ran as `gemini-helium-high`) | Curriculum/technical reviewer, independent review gates, assessment design |
| Mistral Vibe | `acp-mistral-vibe` | Assessment item author, independent reviewer, content QA |
| Goose | `acp-goose` | Mechanical lint/audit, link/ID/reference consistency checks |
| GitHub Copilot | `githubCopilot` / `auto` | Additional implementation capacity, independent reviewer (Phase 0 reviewer) |
| Kiro | `kiro` / `default` | Additional reviewer/test capacity for bounded tasks |
| Pi | `pi` / `default` (reported `radius/recursive/flint`) | Additional reviewer/test capacity for bounded tasks |

Do not assign work to these unavailable agents: Codex (usage limit), Claude (credit balance), Kimi Code (subscription), Qwen Code (sign-in changing), Cursor/Cline/Gemini CLI/Kimi Legacy (unauthenticated), Muse (skipped), fx (disabled). Kilo Code hung during signature testing; do not route work to it without a fresh capability check.

Rules:

- Prefer OpenCode for authoring, but do not let the same agent family be sole author and sole reviewer of a gate item. Use Antigravity, Mistral Vibe, Goose, GitHub Copilot, Kiro, or Pi for independent review of OpenCode-authored work.
- Keep reviewers **read-only** unless explicitly assigned write ownership for a non-overlapping file set.
- No agent commits, pushes, resets, stashes, or rebases unless the user explicitly asks. Preserve the uncommitted working tree.
- All agents read `docs/college-x86/style-guide.md`, `integration-contract.md`, and the relevant template before authoring.

## 2. Ownership and concurrency

- **Orchestrator only** owns shared files listed in `integration-contract.md` §1. Delegates never edit shared files.
- Delegates receive disjoint file sets. Never run two writers on the same file or directory concurrently.
- New college files are owned by one author at a time; reviewers are read-only.
- Tests/specs authored by the orchestrator or a separate agent from the implementation when gate-critical.
- Scratch files go under a temporary directory that is removed before handback; no scratch files in `src/` or repo root.

## 3. Wave plan (review-adjusted)

Each wave gate requires the prior gate to have passed and the user/orchestrator to record approval. **Exception for the container-blocked pilot:** after **Phase 0 exit** (independent review findings resolved + user approval, no Docker required), limited **Wave 1A authoring/skeleton** may begin while Gate 1 stays open. Gate 1 and all container-dependent checks remain **blocked** until a Docker-capable x86-64 host runs the pinned image; no Wave 1B+ content or scaling may start before Gate 1 passes.

### Phase 0 — specification and baseline (current)

Deliverables:

- Baseline snapshot in `docs/college-x86/baseline/` and passing `scripts/verify-baseline.mjs` (15 checks).
- Specs: `course-spec.md`, `style-guide.md`, `lesson-template.md`, `simulator-spec.md`, `assessment-blueprint.md`, `integration-contract.md`, `agent-playbook.md`, `golden-pilot.md`.
- Lab environment specification in `docs/college-x86/environment/` with pinned Docker/devcontainer files and documented host blocker.
- Independent read-only review of the complete package (GitHub Copilot) and resolution of all review findings before any Wave 1 code.
- **Phase 0 exit (no Docker):** review findings resolved and user approval recorded in `README.md`. Container checks are not part of Phase 0 exit.

No shared source edits and no Wave 1 content in Phase 0.

### Wave 1A — platform skeleton + golden pilot (Gate 1)

**Start condition:** Phase 0 exit (review findings resolved + user approval). Docker is **not** required to begin limited authoring/skeleton work, but Gate 1 cannot pass without it.

Goal: prove the vertical slice before scaling.

- Implement `src/core/college-simulator.js` Tier 1 core needed for Unit 1/2 (on documented path to full Tier 1).
- Implement `src/core/college-progress.js` schema v1, including the college reset path.
- Implement `src/ui/college-course.js` / `college-lesson.js` shell with unit-grouped nav, soft-gated labs, safe `textContent` output, solution reveal, machine + conceptual task benches.
- Implement golden pilot lesson `u1-l1` (and enough metadata/UI for Unit 1.2 if needed) and golden pilot lab `u1-lab` per `golden-pilot.md`.
- Add catalog/goals/projects/review/theme/reset wiring required for the course to load, following `integration-contract.md`.
- Add `scripts/verify-college.mjs` covering schema/conceptual/machine task/solutions/simulator smoke tests + baseline suite.
- **Gate 1 (blocked until container host):** independent review + container execution of Lab 1 + differential smoke against real `as`/`gcc` in pinned container. Until the container runs, Wave 1A can be authored but Gate 1 cannot pass.

### Wave 1B — Units 1–2 complete

- Finish U1–U2 lessons/labs (4 lessons, Labs 1–2) and Unit 2 simulator coverage/tests.
- **Gate:** independent review of U1–U2, verification scripts, container lab checks, simulator differential tests for exposed instructions.

### Wave 2 — Units 3–6 + midterm

- 8 lessons (U3–U6), Labs 3–6, midterm bank/blueprint implementation.
- **Gate:** independent review, simulator differential suite for new ISA/flags/memory/call/ABI behavior, container lab checks, midterm answer-key validation.

### Wave 3 — Units 7–10

- 8 lessons (U7–U10), Labs 7–10, linking/syscall/encoding/RE content and tests.
- **Gate:** independent review, container lab checks (including syscall trace + linker + decode labs), simulator differential checks for memory/addressing/syscalls/encoding.

### Wave 4A — Units 11–12

- 4 lessons, mini-labs 11–12, deep-dive labs 11–12, static SIMD visualizers, local measurement labs with `perf` fallback.
- **Gate:** independent review, container checks, no fake in-browser AVX/FP execution.

### Wave 4B — Units 13–14

- 4 lessons, mini-labs 13–14, deep-dive labs 13–14, sandboxed security lab and concurrency lab.
- **Gate:** independent review, container checks, ethics/sandbox text verified, no unsafe host assumptions.

### Wave 4C — Capstone + final

- Capstone menu/briefs/milestones, final blueprint/bank, `COURSE_PROJECTS[4]` content and capstone panel, end-to-end QA.
- **Gate:** independent review of capstone/final alignment with CLO matrix; full `verify-baseline`, `verify-college`, container lab suite, browser smoke test.

### Wave 5 — Full integration QA

- End-to-end browser walkthrough (all courses, Programs, goals, practice/mastery, college nav, progress reload, reset behavior, mobile layout), full verification scripts, docs sync, user approval.
- No new feature scope in Wave 5; fix-only.

## 4. Standard task brief template

Every delegation must include:

1. **Role and mode:** author vs read-only reviewer; no subagents; no commits/pushes; shared files forbidden unless explicitly owned.
2. **Context files to read first:** baseline snapshot note, `style-guide.md`, `integration-contract.md`, relevant template/spec.
3. **Exact scope:** unit/lesson/lab IDs, files allowed to create/edit, files that are read-only.
4. **Definition of done:** schema fields, tests that must pass, container command to run, expected output, docs/report required.
5. **Constraints:** GAS Intel syntax, `#` comments, soft-gated labs, `textContent` output, stable IDs, pinned container flags, no scope creep.
6. **Report format:** files changed, commands run + results, open issues/risks, unresolved blockers, next recommended step.
7. **Stop conditions:** ask/stop if shared file edit is needed, if container unavailable, or if a spec conflict is found.

## 5. Review gate protocol

For each gate:

1. Author finishes, runs `node scripts/verify-baseline.mjs` and `node scripts/verify-college.mjs`, reports exact commands/results.
2. Orchestrator or delegate produces a read-only review brief with file paths + diffs/summary; reviewer must not edit files.
3. Reviewer checks: spec accuracy/completeness, CLO/assessment alignment, schema/contract compliance, code correctness (especially simulator edge cases), lab reproducibility in pinned container, accessibility/safety, scope/workload, and tests.
4. Reviewer returns findings grouped: **Blocking / Must-fix**, **Should-fix**, **Nice-to-have**, **Verdict**.
5. Orchestrator triages/fixes or delegates fixes with disjoint ownership; re-review with the same or a new independent reviewer until blockers resolved.
6. Record gate result in the wave report/commit-request notes (no commit/push unless user asks).

Reviewers must not rubber-stamp: explicitly check simulator semantics against Intel SDM expectations, check that solutions do not merely match self-authored tests, and verify lab commands in the container.

## 6. Verification and environment gate

- Every wave runs `node scripts/verify-baseline.mjs` (must remain green) and `node scripts/verify-college.mjs`.
- **Current host blocker:** Node `v26.15.1` is present; Docker is not installed; WSL is not installed. Pinned container files are authored but unverified on this machine.
- Required fallback before lab/differential gates can pass: install Docker Desktop with WSL2 backend (or use a Linux x86-64 Docker host/CI) and run `bash docs/college-x86/environment/verify-container.sh --build --write-lock docs/college-x86/environment/environment.lock.txt`; the lock records the BuildKit manifest digest, image config ID/RepoDigests, and full installed package versions. Until then, mark container-dependent checks as **blocked**, not passed.
- Do not claim labs are executed, or simulator differential checks are complete, without actual command output from the pinned container.

## 7. Reporting and handback

Each agent handback should be concise and include:

```text
Files changed: ...
Commands run:
- node scripts/verify-baseline.mjs -> PASS (15 checks)
- node scripts/verify-college.mjs -> PASS/FAIL ...
Blockers: ...
Open questions/risks: ...
Recommended next step: ...
```

The orchestrator relays substantive reviewer feedback to the user and keeps the user informed before crossing a gate into the next wave.
