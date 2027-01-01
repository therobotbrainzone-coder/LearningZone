# College x86-64 assembly — Phase 0 package

Status: **Phase 0 specification and baseline complete; GitHub Copilot final re-review returned no technical blocker and all review findings are applied; awaiting user/orchestrator approval of Phase 0 exit; container verification blocked on this host; Wave 1 implementation not started.**

> **Naming note (2026-12-31):** This package now belongs to the existing catalog course **x86-64 Reverse Engineering & Security**. The catalog key `x86-college`, existing IDs, saved progress, and the historical `docs/college-x86/` path (including the immutable baseline snapshot) are retained for compatibility. The separate programming-focused course **College x86-64 Assembly** is specified in [`docs/assembly-x86/`](../assembly-x86/README.md).

This package defines a separate, one-semester, college-level x86-64 systems/security course for LearningZone before any implementation or shared-source change. It preserves the intro course, the `register-run` progress key and legacy schema, the intro simulator, and the user's uncommitted Programs-tab work.

## Course at a glance

- **Identity:** College x86-64 assembly · catalog index `5` · progress key `x86-college` · progress schema `x86-college/v1`.
- **Size:** 14 units, 28 concept lessons (2 per unit), 10 required core labs (Units 1–10), 4 guided mini-labs (Units 11–14), 4 optional deep-dive labs with **choose 2 of 4** required, a midterm after Unit 6, a final, and a bounded capstone.
- **Approach:** hybrid in-app lessons/checks plus real Linux toolchain labs in a pinned x86-64 Docker image. Student syntax is GAS Intel (`.intel_syntax noprefix`, `#` comments). No in-browser AVX execution and no fake FP execution.
- **Pacing:** 16-week, 4-credit target (with a 15-week variant) in `course-spec.md` §7.
- **Labs are parallel and soft-gated:** no lab hard-blocks concept lessons; readiness warnings are non-blocking.

## Package map

| Path | Purpose |
| --- | --- |
| `baseline/README.md` | Immutable Phase 0 baseline snapshot and reconstruction instructions. |
| `baseline/head.txt`, `baseline/git-status.txt`, `baseline/working-tree.patch` | Base commit, exact pre-Phase-0 working-tree state, and binary patch including staged Programs work. |
| `baseline/programs.js` | Preserved copy of untracked `src/data/programs.js`. |
| `baseline/baseline-files.sha256` | SHA-256 manifest for tracked files plus `programs.js` at baseline capture. |
| `course-spec.md` | Identity, CLOs, 14-unit/28-lesson map, lab model, capstone menu, time-budgeted workload and weeks 12–15 pacing, out-of-scope, Phase 0 exit vs Gate 1. |
| `style-guide.md` | GAS Intel syntax, AT&T reading table, canonical commands, formatting/UI safety rules, naming/ID conventions. |
| `lesson-template.md` | Authoring schemas for units, concept lessons (machine + conceptual task benches), labs, 0–4 rubric, field rules, checklist, and module layout. |
| `simulator-spec.md` | Tier 1/Tier 2 scope, bounded ModR/M exceptions and golden instruction corpus, correctness contract, differential-testing requirement, syscall stub contract with read/write short I/O + EINTR/zero-progress fault injection, API shape. |
| `assessment-blueprint.md` | Integrity caveat, CLO→assessment matrix, lab/midterm/final/capstone blueprints and 0–4 rubrics, workload budget, grade weights. |
| `integration-contract.md` | Shared-file ownership, catalog/theme insertion with preserved Programs card themes, `GOALS[5]`/`COURSE_PROJECTS[4]`/`TOPIC[5]` offsets, review-pool helper, college progress schema and college reset path, routing, nav, backward-compatibility invariants, test additions. |
| `agent-playbook.md` | Agent roster/routing, ownership and concurrency rules, review-adjusted wave plan, brief template, review-gate protocol, environment gate. |
| `golden-pilot.md` | Acceptance target for `u1-l1` and `u1-lab`; separate Phase 0 exit (Wave 1A start) and Gate 1 (container) checklists. |
| `environment/README.md` | Pinned lab image details, per-lab flags/fallbacks, sandbox notes, verification record and host blocker. |
| `environment/Dockerfile` | Candidate pinned Debian bookworm x86-64 toolchain image (`learningzone/x86-lab:bookworm-20250630`). |
| `environment/devcontainer.json` | Candidate devcontainer config; unverified until a Docker host runs it. |
| `environment/lab-doctor.sh` | In-container toolchain and smoke verifier (installed as `lab-doctor`). |
| `environment/verify-container.sh` | Host-side build/verify/lock script; exits `2` when Docker is unavailable. |
| `scripts/verify-baseline.mjs` | 15-check baseline regression suite (script lives at repo root, not inside this directory). |

## Antigravity review findings incorporated

Antigravity reviewed the initial plan read-only and returned a conditional GO with six gate items and additional integration concerns. All were folded into the specs before this package was handed to the second reviewer:

| Review finding | Resolution in this package |
| --- | --- |
| Jump tables were introduced before addressing modes/`.rodata` | Unit 4.2 covers branch-based dispatch/state machines only; real jump tables move to Unit 5.1 (`course-spec.md` §3, §4.1). |
| Variadic XMM rules appeared too early | Deferred to Unit 11.1; Unit 6.2 covers register/stack/callee-saved/aggregate ABI only with a forward reference (`course-spec.md` §4.2). |
| Virtual address layout had no explicit home | Process address-space map and alignment/layout are explicit in Unit 5.1 (`course-spec.md` §3, §4.3). |
| IEEE 754 assumed as prior knowledge | Made an explicit refresher at the start of Unit 11.1 (`course-spec.md` §4.4). |
| Missing ModR/M exceptions, `r10`, short I/O/EINTR, TSO/false sharing | Added to Units 10.1, 9.1, 9.2, 14.1/14.2 respectively (`course-spec.md` §3). |
| Capstone menu overlapped Lab 9 | Syscall-utility capstone option removed; five bounded options fixed, including mini allocator/bytecode VM (`course-spec.md` §6, `assessment-blueprint.md` §7). |
| Course shape/workload needed bounds | Fixed at 14 units, 28 concept lessons, 10 core labs, 4 mini-labs, 2-of-4 deep dives, midterm/final/capstone (`course-spec.md` §3, §5, §7). |
| Integration offsets and pool fragility | `COURSE_PROJECTS[4]`, numeric `TOPIC[5]`, shared review-pool helper that skips entries without `.q`, stable legacy IDs preserved (`integration-contract.md` §3.2–§3.3). |
| Progress/nav/theme/rendering risks | Stable string-ID progress schema `x86-college/v1`; unit-grouped nav; soft-gated labs; single `course.theme` metadata; `textContent` for dynamic output (`integration-contract.md` §2, §4, §5). |
| Self-study integrity overclaim | Prominent client-side/self-study caveat; solutions behind explicit reveal; formal-credit checks require instructor/container/proctored conditions (`assessment-blueprint.md` §1, `style-guide.md` §4). |
| Vertical-slice risk before scaling | Golden pilot `u1-l1`/`u1-lab` with independent review and executed container checks as Gate 1 (`golden-pilot.md`). |
| Wave 4 too large | Split into Wave 4A (Units 11–12), Wave 4B (Units 13–14), Wave 4C (capstone/final), then Wave 5 integration QA (`agent-playbook.md` §3). |
| Container-dependent gates could be claimed without execution | Every full lab must run in the pinned image; differential harness required; `environment/README.md` records the host blocker and unlock procedure. |

## GitHub Copilot review findings resolved (Phase 0 revision)

GitHub Copilot (Reviewer 2) returned **CONDITIONAL GO** on the initial Phase 0 package. All Blocking, Should-fix, and Nice-to-have findings were incorporated before requesting re-review:

| Copilot finding | Resolution |
| --- | --- |
| Lesson schema could not express deterministic toolchain/conceptual tasks | Added `bench: "machine" \| "conceptual"` in `lesson-template.md` §3: machine tasks keep the existing state/tests contract (default); conceptual tasks use deterministic `response` (`choice` with options/answer or `ordering` with items/answer permutation), synchronized `solution`/`explanation`, no fake machine state/tests. Golden pilot and assessment blueprint updated. |
| Wave 1A start conditions conflicted across spec/playbook/README | Explicitly separated **Phase 0 exit** (review resolved + user approval; no Docker) from **Gate 1** (requires container checks). Limited Wave 1A authoring/skeleton may begin after Phase 0 exit; Gate 1, lab acceptance, and differential approval stay blocked until the pinned container runs (`course-spec.md` §9, `agent-playbook.md` §3, `golden-pilot.md` §3, this file). |
| College reset path undefined | Added `resetCollegeProgress()` contract, college-owned reset control + hidden shared `#reset`, `app.js` dispatch by active course kind, and tests proving `register-run` is untouched and no legacy-shaped state is written to `x86-college` (`integration-contract.md` §4–§5, §7–§8). |
| Unit 4.1 “all `jcc`” vs simulator list; missing short writes/write-side EINTR | Narrowed Unit 4.1 and simulator spec to ten comparison-condition jump families + aliases; added short writes and write-side EINTR injection contract (`simulator-spec.md` §1, §5; `course-spec.md` Unit 4.1/9.2). |
| Missing Windows x64 shadow space; vague ModR/M exceptions/golden corpus | Added Windows x64 32-byte shadow/home space to Unit 6.2/midterm; enumerated bounded ModR/M exceptions and exact golden instruction corpus (`simulator-spec.md` §3.1–§3.2; `course-spec.md` Unit 6.2/10.1). |
| Environment lock field/package capture too weak; `taskset`/`setarch` unspecified | `verify-container.sh` now captures BuildKit `containerimage.digest` as `image_manifest_digest` (plus config ID/RepoDigests), requires `--build` when manifest digest unavailable, captures all installed packages via filtered `dpkg-query -W`, verifies required packages, and exits 1 without writing a lock on incomplete capture. `util-linux` pinned in `Dockerfile`; `lab-doctor` reports `taskset`/`setarch` presence and capability as optional info/warn (`environment/README.md`). |
| Baseline suite partial coverage of preservation claims | `scripts/verify-baseline.mjs` expanded to 15 checks: added `x86-simulator.js` baseline hash, `index.html` title/meta/agent signatures, exact `PROGRAMS` equality with baseline snapshot, and fake-DOM Programs tab theme/routing behavior. |
| Rubric 0–3 vs 0–4 mismatch; workload/weeks 12–15 unclear | Lesson template sample rubric fixed to 0–4 levels; added ~96–131 h time budget and weeks 12–15 pacing (2.5–3 h lessons+mini-lab, two chosen deep-dives across two weeks, ~2–3 h/week capstone) in `course-spec.md` §7 and `assessment-blueprint.md` §9. |
| Programs card themes would change to `hub` | Contract now preserves existing per-index themes: `program.theme \|\| ["x86","calc"][programIndex] \|\| "hub"`; baseline suite asserts `x86`/`calc` and routing (`integration-contract.md` §2, §8). |
| `rdtsc` measurement could be unserialized / CPU migration | Added serialized `lfence`/`rdtscp` measurement protocol, optional `taskset -c 0` pinning, repeated-median requirement, migration caveat, and `clock_gettime` fallback (`environment/README.md` §5; `course-spec.md` Unit 12.2). |
| Sample task ID typo in `u1-l1` example | Corrected `u1-l2-t1`/`u1-l2-t1-c1` to `u1-l1-t1`/`u1-l1-t1-c1` in `lesson-template.md` and `integration-contract.md` progress example. |

## GitHub Copilot re-review (second round)

GitHub Copilot re-reviewed the revised package and returned **CONDITIONAL GO for Phase 0 exit**. It confirmed all prior findings were resolved and the baseline/programs snapshots remained intact; **Gate 1 stayed blocked/unverified** because Docker was unavailable. Two Should-fix items remained and are now applied:

| Re-review finding | Resolution |
| --- | --- |
| Golden corpus contains `push 0x7F`, but immediate `push` was absent from the no-ModR/M forms | Added `push imm8` (`6A ib`, sign-extended to 64 bits) and `push imm32` (`68 id`, sign-extended to 64 bits) to the in-scope opcode forms and immediate-sizing rules (`simulator-spec.md` §3.1 items 1 and 7), so the golden corpus instruction is explicitly supported. |
| Fault injection permits zero-byte writes while learner retry contract did not define zero-progress behavior | Defined zero-byte `read` as EOF (stop successfully, no retry), zero-byte `write` as a no-progress failure (write-all stops/reports, no infinite retry), and only `-EINTR` as retryable; added required fault tests covering short read/write, EINTR on both paths, zero-byte read EOF, and zero-byte write no-progress (`simulator-spec.md` §3, §5), synced with `course-spec.md` Unit 9.2 and `assessment-blueprint.md` final section D. |

## GitHub Copilot final re-review (third round)

GitHub Copilot re-reviewed the package after the second-round fixes and returned **CONDITIONAL GO for Phase 0 exit** with **no technical blocker** and **no Nice-to-have findings**. It confirmed both second-round simulator findings were resolved and synchronized across the specs. One Should-fix remained: the Phase 0 checklists named only Blocking/Must-fix findings instead of all review findings, and this README needed to record the final review. Both are now applied:

| Final re-review finding | Resolution |
| --- | --- |
| Phase 0 checklist wording narrower than the requirement to resolve all review findings | Broadened the Phase 0 checklists in `course-spec.md` §9, `golden-pilot.md` §3, and `agent-playbook.md` §3 to require resolution of all review findings; the Gate 1 independent-review item now requires no unresolved review findings. |
| README did not record the final review | Recorded this third-round verdict and resolution here, and updated the Phase 0 exit status; user/orchestrator approval remains a separate unchecked item. |

A follow-up read-only confirmation review returned **CONDITIONAL GO for Phase 0 exit** with **no Blocking and no Nice-to-have findings**. Its one Should-fix was a checklist mismatch: `course-spec.md` §9 and `golden-pilot.md` §3 still left their independent-review items unchecked while this README recorded the review complete. Both review items are now checked; user/orchestrator approval remains unchecked.

**Gate 1 remains blocked/unverified:** no Docker/container execution is claimed or recorded.

## Phase 0 exit and gate status

### Phase 0 exit (required before limited Wave 1A authoring; no Docker required)

- [x] Baseline snapshot in `baseline/` and `scripts/verify-baseline.mjs` exist; all 15 checks pass.
- [x] Course spec, style guide, lesson template, simulator spec, assessment blueprint, integration contract, agent playbook, golden pilot target, and environment specification are written.
- [x] Environment package files authored (`Dockerfile`, `devcontainer.json`, `lab-doctor.sh`, `verify-container.sh`, `README.md`); no shared app source edited.
- [x] Independent read-only review findings are all resolved. **GitHub Copilot final re-review: CONDITIONAL GO for Phase 0 exit, no technical blocker; final Should-fix wording/README items applied.**
- [x] User/orchestrator approval of Phase 0 exit recorded. **Approved 2026-12-30 ("Alright then, proceed") — limited Wave 1A authoring/skeleton authorized; Gate 1 container checks remain blocked.**

### Gate 1 (blocked on a Docker-capable x86-64 host)

- [ ] Pinned container image is built and verified on a Docker-capable host; `environment.lock.txt` records BuildKit `image_manifest_digest`, `image_config_id`/RepoDigests, and all installed package versions. **Blocked on this workstation:** Windows, Node `v26.15.1`, no Docker CLI/daemon, WSL not installed.
- [ ] Golden pilot lesson `u1-l1` and lab `u1-lab` implemented in Wave 1A and pass independent review. **Wave 1 has not started.**
- [ ] Golden pilot lab self-check passes inside the pinned container (actual log captured). **Blocked.**
- [ ] Simulator differential harness demonstrated against real `as`/`gcc` in the pinned container. **Blocked.**

## Verification commands and current results

From the repository root:

```powershell
node scripts/verify-baseline.mjs
```

Current result: **PASS — all 15 baseline checks passed** (JS module syntax; intro 10 lessons/order/quizzes/tasks; intro reference solutions; simulator rejection cases; quiz-restart flow; calculator 5 parts/keyed defaults; catalog indices 0–4; goals alignment; Programs data references; review-bank alignment; baseline course-project offsets; `x86-simulator.js` baseline hash; `index.html` title/meta/agent signatures; exact `PROGRAMS` equality with baseline snapshot; Programs tab card themes and course routing).

Environment files checked without Docker:

- `bash -n docs/college-x86/environment/lab-doctor.sh` → OK (Git Bash).
- `bash -n docs/college-x86/environment/verify-container.sh` → OK (Git Bash).
- `devcontainer.json` parsed as valid JSON with Node → OK.
- Base image digest and snapshot `Release` endpoints verified via public registry/archive metadata on 2026-12-30.

Not yet verifiable here: `docker build`, `apt-get` snapshot resolution, `verify-container.sh` execution, `lab-doctor` in-container PASS, devcontainer attach, Lab 1 self-check, and differential harness.

## Boundaries preserved in Phase 0

- No edits to shared app source (`src/**`, `index.html`, `styles.css`) or to the intro course, simulator, catalog/goals/projects/review banks, or Programs data.
- `src/app.js` and `src/ui/course-home.js` staged work, `src/data/programs.js`, and all other pre-existing working-tree changes remain as captured in `baseline/`.
- The only repo-root script added is `scripts/verify-baseline.mjs`; all other new files are under `docs/college-x86/`.

## Next steps (in order)

1. Obtain user/orchestrator approval of Phase 0 exit (independent review is complete and all review findings are resolved); record the approval here.
2. After Phase 0 exit approval, start **limited Wave 1A authoring/skeleton** (college simulator Tier 1 core + pure-JS tests, `college-progress` incl. reset path, college shell/lesson player with machine + conceptual benches, golden pilot `u1-l1`/`u1-lab`, `scripts/verify-college.mjs`, catalog/goals/projects/review/theme/reset wiring per `integration-contract.md`). Container-dependent checks stay **blocked**, not passed.
3. In parallel or as soon as available, provision Docker Desktop with WSL2 (or a Linux x86-64 Docker host/CI runner), run `environment/verify-container.sh --build --write-lock docs/college-x86/environment/environment.lock.txt`, require `LAB-DOCTOR: PASS` + `capture: complete`, run the golden-pilot Lab 1 self-check and simulator differential smoke inside the pinned image, and record actual logs.
4. Gate 1 can pass only when container verification, Lab 1 self-check, differential smoke, independent review, and user approval are all recorded. Do not begin Wave 1B/Units 2+ until Gate 1 passes.
