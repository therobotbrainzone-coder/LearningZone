# College x86-64 assembly — assessment blueprint

Status: **Phase 0 specification**. This document freezes the CLO→assessment matrix, grading model, midterm/final blueprints, lab requirements, capstone menu/rubric, and integrity caveats.

## 1. Integrity and use caveat (must be shown in the course)

LearningZone is a static browser app. Anything shipped to the browser—quiz keys, task solutions, hidden checks—is visible to a determined learner. In-app quizzes and checks are **formative self-study mastery aids**, not proctored or cheat-resistant graded assessments.

For formal credit:

- graded lab checks must be executed in the pinned Linux container (or an instructor-controlled runner) by the instructor/grader, not trusted from a learner's pasted browser output;
- capstone work must include a short defense and repository history/artifacts;
- exams should be administered in a proctored or equivalent supervised setting;
- the course UI must display this caveat in the college course introduction and near solution/check controls.

Reference solutions are hidden behind an explicit **Reveal solution** control for self-study convenience only.

## 2. CLO → assessment matrix

| CLO | Formative lessons/practice | Core labs | Advanced labs | Midterm | Final | Capstone |
| --- | --- | --- | --- | --- | --- | --- |
| CLO1 Toolchain/ELF/tools | U1 | Lab 1 | — | ✓ | ✓ | artifact/build scripts |
| CLO2 ISA/flags/bits/control/memory | U2–U5 | Labs 2–5 | — | ✓ | ✓ | implementation |
| CLO3 ABI/stack/recursion/C interop | U6–U7 | Labs 6–7 | — | ✓ | ✓ | option A/C/D/E interfaces |
| CLO4 Linking/startup/syscalls | U8–U9 | Labs 8–9 | — | — | ✓ | option A/B/E artifacts |
| CLO5 Encoding/RE | U10 | Lab 10 | — | — | ✓ | option B |
| CLO6 FP/SIMD/performance | U11–U12 | — | mini-labs + chosen deep-dives | — | ✓ | data-path/performance analysis where relevant |
| CLO7 Security/concurrency | U13–U14 | — | mini-labs + chosen deep-dives | — | ✓ | option C/D |
| CLO8 Independent engineering | capstone milestones | all labs | deep-dive report | — | — | ✓ |

Every CLO has at least one summative assessment; CLO1–CLO3 are also checked before the midterm.

## 3. Formative lesson assessments (all 28 lessons)

Each concept lesson has:

- **6–10 quiz questions** with one unambiguous answer and explanation; stored as `q` and `quiz` (stable IDs).
- **2–4 practice tasks** (`guided`, `scratch`, `fix`) on either the machine or conceptual bench (`lesson-template.md` §3). **Machine tasks** (`bench: "machine"`) have ≥2 tests with distinct initial states, checks on registers, flags, memory, stack balance, and/or ABI clobbers, and a hidden assembly reference solution. **Conceptual tasks** (`bench: "conceptual"`) are deterministic `choice` or `ordering` responses for toolchain/knowledge objectives, with `solution` synchronized to the keyed answer and no fake machine state or tests. Every task has a hidden solution and explanation.
- **Practice/mastery pools:** `MQ[5]` has at least 28 questions mapped through a numeric `TOPIC[5]` array (2-digit lesson indexes allowed; see integration contract); `EXTRA[5]` adds lesson-tagged practice. Mastery "gold" is a self-study completion badge, not a grade.
- **Lab tie-in** referencing the unit lab(s) and a **Going deeper** reference.

Completion of a concept lesson requires all quiz questions correct (with retry) and every task cleared — each machine task passes all of its tests, and each conceptual task's response matches its deterministic answer key. Soft-gated labs do not block concept-lesson completion.

## 4. Lab assessment

### Core full labs 1–10 (required)

Each core lab is graded on a **0–4 scale for every criterion** (levels 0–4 defined in the lab rubric; `lesson-template.md` §4 shows the five-level shape), with these common criteria:

1. **Builds and runs cleanly in the pinned container** with stated flags.
2. **Correctness** against the lab self-check and additional hidden/manual cases.
3. **Low-level understanding** demonstrated in required observation answers (ELF, registers, flags, stack, disassembly, syscall traces).
4. **Reproducibility/cleanup** (commands and expected observations match; no reliance on host-specific paths).

Labs must provide an executable `selfcheck.sh`/runner that exits nonzero on failure. The lab is not "done" until its checks have been executed inside the pinned environment and the learner submits the expected artifacts/output.

### Guided mini-labs 11–14 (required, short)

- 15–30 minute guided walkthrough in the browser plus local commands.
- Completion = answering embedded checks and running the provided local command in the pinned container (or documenting why a tool fallback was used).

### Deep-dive full labs 11–14 (choose 2 of 4)

- Each learner completes **two** deep-dive labs out of Units 11–14; each chosen lab is full-credit equivalent.
- Each has one bounded main deliverable, automated checks, a short analysis section (measurements/behavior), and a rubric matching the core labs.
- Learners may attempt more than two; grading records the best two unless local policy says otherwise.

## 5. Midterm blueprint (after Unit 6, Week 7)

**Format:** 90 minutes, closed-book reference sheet allowed (instruction/ABI summary); mix of code reading, short answer, and practical assembly tasks. In the self-study app, timed conditions are advisory; for credit, proctor.

| Section | Weight | Coverage | Sample evidence |
| --- | --- | --- | --- |
| A. Toolchain & syntax | 10% | Unit 1 | identify pipeline artifacts/ELF sections; translate Intel↔AT&T; GDB step/breakpoint |
| B. Data movement & integer arithmetic | 20% | Unit 2 | predict registers/flags after mixed-width ops, `lea`, `adc`, `imul`/`div` edge cases |
| C. Bits & branchless | 15% | Unit 3 | masks/shifts/rotates, `setcc`/`cmovcc`, strength reduction |
| D. Control flow | 10% | Unit 4 | lower C if/loop, read branch chains; no jump-table prerequisite |
| E. Memory | 20% | Unit 5 | addressing modes, struct padding, `.rodata`/`.data`/`.bss`, jump tables, endianness |
| F. Functions/ABI | 25% | Unit 6 | stack frame trace, 16-byte alignment, System V vs Windows x64 arguments/callee-saved, Windows x64 32-byte shadow/home space, ABI fixes |

No XMM/variadic XMM rules on the midterm (deferred to Unit 11.1); no Unit 7+ content required.

## 6. Final blueprint (end of Unit 14 / Week 16)

**Format:** 2 hours + practical component; cumulative with emphasis on Units 7–14. For credit, proctored.

| Section | Weight | Coverage |
| --- | --- | --- |
| A. Cumulative core | 15% | Units 1–6 integrated trace/code-reading |
| B. Recursion & C interop | 12% | Unit 7 stack frames, tail calls, mixed C/asm symbol boundaries |
| C. Linking/startup | 13% | Unit 8 relocations, PIC/PIE, PLT/GOT, `_start`, `argc/argv/envp/auxv` |
| D. Syscalls | 12% | Unit 9 `r10` arg4, `rcx`/`r11` clobbers, `-errno`, short reads/writes, zero-byte read EOF and zero-byte write no-progress stop/report, EINTR retry on both `read` and `write`, fd/mmap |
| E. Machine code & RE | 13% | Unit 10 encoding/ModR/M/SIB/REX/displacement, bounded ModR/M exceptions and golden corpus (`simulator-spec.md` §3.1–§3.2), analysis methodology |
| F. FP/SIMD | 10% | Unit 11 IEEE 754 quirks, scalar SSE2 semantics, ABI/variadic `al`, AVX concepts/lane reading |
| G. Performance | 10% | Unit 12 dependencies/ports/caches, measurement validity, optimization trade-offs |
| H. Security & concurrency | 15% | Unit 13 overflow/mitigations/ROP concepts; Unit 14 TSO/fences/false sharing/atomics/ABA/futex |

Practical component (included in section weights): decode/encode short instruction sequences, read disassembly and identify bugs, predict concurrent/atomic outcomes under x86-TSO, and write a small ABI/syscall-correct routine.

## 7. Capstone blueprint

### Menu (choose one)

1. **Mixed C/assembly library** — at least 3 non-trivial functions callable from C with ABI tests; optional SIMD target.
2. **Bounded mini x86-64 disassembler/analyzer** — decode defined instruction subset; print operands/bytes; fixed scope defined in brief.
3. **Sandboxed security/mitigation report** — reproduce bounded overflow/control-flow behavior in provided container; implement/measure at least two mitigations; no real targets.
4. **Bounded concurrent data structure** — e.g., lock-free stack/queue or spinlock ring buffer; pthread stress tests, C11 atomics comparison, ordering analysis.
5. **Mini memory allocator or bytecode VM/evaluator** — choose one bounded project (free-list allocator with coalescing, or small stack/register bytecode evaluator in assembly/C) with tests and performance notes.

### Required deliverables

- **Proposal** (week 8–9): option, scope bounds, interfaces, risks, test plan.
- **Implementation** in repository/workspace with reproducible build (Makefile/script, pinned container).
- **Automated tests** covering normal, boundary, and error cases; self-check exit code 0 in container.
- **Analysis/write-up** (1,200–1,800 words or equivalent): design decisions, low-level ABI/ISA choices, measurements/observations, limitations, safety/ethics where relevant.
- **Defense** (8–10 minutes + Q&A): demonstrate build/tests, explain one low-level bug/fix, answer scope/security/performance questions.

### Capstone rubric (100 points)

| Criterion | Points |
| --- | --- |
| Correctness against stated requirements and tests | 30 |
| Test quality, edge cases, reproducibility in pinned container | 20 |
| Low-level depth (ISA/ABI/syscall/concurrency/encoding as applicable) | 20 |
| Analysis and measurement quality; honest limitations | 15 |
| Documentation, build scripts, clean artifacts | 10 |
| Defense and ownership of work | 5 |

No option can earn full credit with unverified container execution or without an automated test suite. The old syscall-utility capstone option is intentionally not offered (duplicates Lab 9).

## 8. Suggested course grade weights

| Component | Weight |
| --- | --- |
| Formative lessons + practice/mastery checks | 10% |
| Core labs 1–10 | 20% |
| Guided mini-labs + two chosen deep-dive labs | 15% |
| Midterm | 15% |
| Final | 20% |
| Capstone (includes defense) | 20% |
| **Total** | **100%** |

For informal self-study, learners may ignore weights and use the checklists as mastery gates. For formal credit, apply the integrity caveat in §1 and enforce container/proctored checks.

## 9. Workload and pacing budget

The 16-week, 4-credit course is budgeted at **~96–131 hours total** (~6–8 h/week); full weekly pacing is in `course-spec.md` §7.

| Component | Estimated time |
| --- | --- |
| 28 concept lessons (~65–80 min each) | 30–38 h |
| Core labs 1–10 (~2.5–3.25 h each) | 24–32 h |
| Mini-labs 11–14 (15–30 min each) | 1–2 h |
| Two chosen deep-dive labs (~3–5 h each) | 6–10 h |
| Midterm + review | 5–7 h |
| Final exam + revision | 10–14 h |
| Capstone (proposal, implementation, tests, write-up, defense) | 20–28 h |

Weeks 12–15 each budget ~2.5–3 h for two lessons plus a mini-lab; learners schedule the two chosen deep-dives across two of those weeks (not all four) and add ~2–3 h/week of capstone work alongside them.

## 10. Quality review checklist

- [ ] Every quiz has one correct answer; every answer key matches the explanation; `q`/`quiz` synchronized.
- [ ] Every machine task solution passes all its tests; at least one deliberately broken solution fails and is used for fix tasks; conceptual tasks have valid `choice`/`ordering` responses with synchronized `solution` and no machine fields or fake tests.
- [ ] Required/allowed instruction checks do not reject valid lower-cost solutions unless the lesson explicitly restricts instructions.
- [ ] Assessment items map to the unit's objectives and CLO table; no midterm item depends on Unit 7+ or XMM variadic rules.
- [ ] Lab rubrics use the 0–4 scale per criterion, self-checks cover each stated objective, and commands run in the pinned container.
- [ ] Workload stays within the ~96–131 h budget and the 28-lesson / 10-core-lab / 2-of-4-deep-dive / capstone structure.
