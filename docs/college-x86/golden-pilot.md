# Golden pilot specification — `u1-l1` and `u1-lab`

Status: **Phase 0 acceptance target** (implementation begins in limited Wave 1A authoring/skeleton only after Phase 0 review findings are resolved and the user approves; no app wiring yet; Gate 1 remains blocked until container verification runs).

The golden pilot proves the whole vertical slice—authoring format, simulator/runner, UI shell, safe rendering, progress IDs, container lab check, and independent review—before content scales. It is intentionally one lesson and one lab from Unit 1.

## 1. Golden pilot lesson: `u1-l1` — From C to Executable

Required content per `lesson-template.md`:

- **Objectives:** trace preprocess/compile/assemble/link/load; use `gcc -S/-c`, `as`, `objdump`, `readelf`, GDB; identify ELF sections/symbols/entry point.
- **Reading (8–12 min):** pipeline diagram/text, worked trace from a small C function to `.s` → `.o` → executable; Under the hood callout on ELF/sections/symbols; compiler corner with `gcc -masm=intel -O0 -S`; pitfalls (compiler/assembler/linker diagnostic confusion, object vs executable, symbol visibility).
- **Quiz:** 6–8 questions with explanations, stable IDs `u1-l1-q0...`; `q` and `quiz` synchronized.
- **Tasks:** 2–3 tasks (at least one guided, one fix/scratch), each with a hidden solution reveal and explanation. Use the two benches from `lesson-template.md` §3:
  - **Machine tasks (`bench: "machine"`):** at least one where instruction semantics are simulator-applicable (e.g., Intel vs AT&T operand order or a small register/memory trace), with ≥2 tests, distinct initial states, explicit expected registers/flags/memory/stack/output.
  - **Conceptual tasks (`bench: "conceptual"`):** for toolchain/process/ELF knowledge, use deterministic `choice` (`options`, `answer` index) or `ordering` (`items`, `answer` permutation) responses with `solution` synchronized to the keyed answer. Conceptual tasks must not include `starter`/`initial`/`allow`/`require`/`tests` and must not fake assembly execution.
- **Lab tie-in:** link to `u1-lab`; Going deeper references (Intel SDM Vol. 1 Ch. 3, System V ABI, ELF spec/GAS docs).
- **UI constraints:** dynamic output via `textContent`; solution hidden until reveal; caveat about self-study checks visible client-side.

## 2. Golden pilot lab: `u1-lab` — Toolchain Tour

Must run in the pinned container (`docs/college-x86/environment/Dockerfile`):

- **Starter files:** small C program (e.g., `hello.c`) and minimal GAS Intel assembly file (`minimal.s` with `.intel_syntax noprefix`) plus `selfcheck.sh`/runner.
- **Steps:** compile to Intel assembly; inspect `.s`; assemble with `as --64`; inspect ELF with `readelf -h -S -s`; compile/link mixed or run minimal program; use GDB to break/step/inspect registers; record observations (entry point, symbols, sections).
- **Expected observations:** concrete strings/lines to confirm (`hello.s` has `.intel_syntax noprefix`, `minimal` exits 0, breakpoint stops at `_start`/`main`, etc.).
- **Self-check:** executable command exits 0 and prints `PASS`; validates built artifacts, program output/exit code, and a minimal GDB batch check. No network. Explicit compiler/linker flags in lab definition.
- **Deliverables/rubric:** working files, observation answers, self-check output; rubric covers build, correctness, understanding, reproducibility.
- **Container verification:** record image digest, package versions, `selfcheck.sh` output in the Wave 1A report. If the host lacks Docker/WSL, gate remains blocked until run elsewhere.

## 3. Wave 1A start conditions and Gate 1 pass criteria

### Phase 0 exit → limited Wave 1A authoring (no Docker required)

Wave 1A authoring/skeleton may begin only when both are true:

- [x] Independent Phase 0 review is complete and all review findings are resolved (documented in `README.md`).
- [x] The user/orchestrator has approved Phase 0 exit. **Approved 2026-12-30.**

Permitted on this Windows host without Docker: college simulator Tier 1 core + pure-JS unit tests, `college-progress.js`, college shell/lesson player, golden pilot lesson/lab files, `scripts/verify-college.mjs`, and the minimal catalog/goals/projects/review/theme/reset wiring in `integration-contract.md`. Container-dependent items stay **blocked**, not passed.

### Gate 1 (requires the pinned container on a Docker-capable x86-64 host)

Gate 1 cannot pass, and Wave 1B+ cannot start, until every item passes with actual logs:

- [ ] `node scripts/verify-baseline.mjs` passes (15 checks).
- [ ] `node scripts/verify-college.mjs` passes schema/conceptual-task/machine-task/solution/simulator smoke tests.
- [ ] Golden pilot lesson renders in the college shell with unit-grouped nav, hidden solution reveal, and conceptual tasks checked deterministically.
- [ ] Golden pilot lab self-check passes inside the pinned container (actual execution log captured).
- [ ] Simulator smoke differential test passes against real `as`/`gcc` in the container.
- [ ] No dynamic `innerHTML`; college progress round-trips under `x86-college`; college reset writes only a fresh v1 record; legacy `register-run` untouched.
- [ ] Independent reviewer (different provider from author) returns no unresolved review findings.
