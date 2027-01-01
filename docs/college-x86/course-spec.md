# College x86-64 assembly — course specification

Status: **Phase 0 specification — not implemented**. Limited Wave 1A authoring/skeleton may start only after Phase 0 review findings are resolved and the user approves (see §9); Gate 1 and container-dependent work stay blocked until run on a Docker-capable x86-64 host.

## 1. Identity and relationship to the existing course

| Field | Value |
| --- | --- |
| Course name | College x86-64 assembly |
| Catalog index | `5` in `COURSES`, inserted before the `New course` placeholder (which moves to index `6`) |
| Progress key | `x86-college` (never `register-run`) |
| Scope | One-semester, college-level x86-64 systems programming course |
| Delivery | Hybrid: in-app interactive lessons/checks plus local Linux toolchain labs |
| Prerequisites | Intro to x86-64 assembly (or equivalent), basic C/programming, Binary basics. IEEE 754 is refreshed in Unit 11.1 rather than assumed. |

The existing **Intro to x86-64 assembly** course is frozen: its 10 lessons, order, titles, progress key `register-run`, legacy progress shape, and simulator behavior must remain unchanged. Existing Calculus 1, electrical engineering, Binary basics, and Geometry courses and the uncommitted Programs-tab work are likewise preserved.

The college course intentionally does **not** follow the app's 10-lesson-per-course convention. It has 14 units, 28 concept lessons, a parallel lab track, a midterm, a final, and a capstone.

## 2. Course learning outcomes (CLOs)

| CLO | Outcome | Primary evidence |
| --- | --- | --- |
| CLO1 | Explain and use the C → assembly → object → executable toolchain; inspect ELF files, symbols, and running programs with real tools. | Unit 1, Lab 1, midterm, final |
| CLO2 | Write and reason about integer x86-64 instructions, flags, bit operations, control flow, and addressing/memory layouts. | Units 2–5, Labs 2–5, midterm, final |
| CLO3 | Implement ABI-compliant functions and mixed C/assembly programs, including stack frames, alignment, recursion, and aggregates. | Units 6–7, Labs 6–7, midterm, final |
| CLO4 | Explain linking, loading, startup, relocations/PIC, and the Linux syscall ABI; write robust low-level I/O. | Units 8–9, Labs 8–9, final, capstone |
| CLO5 | Decode and encode x86-64 instruction bytes and apply a disciplined reverse-engineering methodology. | Unit 10, Lab 10, capstone option B, final |
| CLO6 | Explain IEEE 754/SSE/AVX concepts, measure performance honestly on real hardware, and optimize data-path/control-flow code. | Units 11–12, mini-labs, optional deep-dives, final |
| CLO7 | Analyze memory-safety/exploitation risks and mitigations, and reason about atomics, ordering, and synchronization. | Units 13–14, mini-labs, optional deep-dives, final |
| CLO8 | Design, implement, test, analyze, and defend a bounded systems capstone. | Capstone proposal, implementation, tests, report, defense |

## 3. Unit, lesson, and lab map

Each unit has exactly **two concept lessons** (`u<N>-l1`, `u<N>-l2`). Units 1–10 each have one **core full lab** (`u<N>-lab`). Units 11–14 each have a **guided mini-lab** plus one optional **deep-dive full lab**; learners complete **two of the four** deep-dive labs for the full-lab requirement.

| Unit | Concept lessons | Lab / assessment |
| --- | --- | --- |
| 1. The Machine and the Toolchain | **1.1 From C to Executable** — compiler/assembler/linker/loader pipeline, ELF sections, symbols, `gcc -S/-c`, `as`, `ld`, `objdump`, `readelf`, GDB basics. **1.2 Programmer's Model and Syntax** — GPRs, sub-registers, RIP, RFLAGS, memory, zero/sign extension, Intel vs AT&T syntax. | **Lab 1 (core): Toolchain Tour**; **Golden pilot** |
| 2. Data Movement and Integer Arithmetic | **2.1 Operands and Data Movement** — operand sizes, `mov`/`movabs`, `movzx`/`movsx`/`movsxd`, `lea`, `xchg`, immediate sign-extension, 32-bit write zero-extension vs 8/16-bit partial-register merge. **2.2 Integer Arithmetic and Flags** — `add`/`adc`/`sub`/`sbb`/`inc`/`dec`/`neg`/`cmp`, CF/OF/ZF/SF (light AF/PF), carry chains, `mul`/`imul`/`div`/`idiv`/`cqo`/`cdq`, pitfalls. | **Lab 2 (core): Arithmetic and Flags** |
| 3. Bit-Level Programming | **3.1 Logic, Shifts, and Bit Operations** — `and`/`or`/`xor`/`not`/`test`, `shl`/`shr`/`sar`, `rol`/`ror`, masks, shift-count masking, light `bt*`, `bsf`/`bsr`, `popcnt`/`bswap`. **3.2 Branchless Code and Strength Reduction** — `setcc`/`cmovcc`, compiler idioms, multiply/divide by constants. | **Lab 3 (core): Bits and Branchless Kernels** |
| 4. Control Flow | **4.1 Branches and Loops** — `cmp`/`test`, the ten comparison-condition jump families (`je`/`jne`, `jg`/`jge`/`jl`/`jle`, `ja`/`jae`/`jb`/`jbe`) plus taught aliases (`jz`/`jnz`, `jc`/`jnc`, etc.), if/while/for lowering, signed vs unsigned. **4.2 Branch-Based Switches and State Machines** — dispatch chains/state machines; real jump tables are introduced in 5.1 after addressing modes and `.rodata`. | **Lab 4 (core): Control-Flow Forensics** |
| 5. Memory | **5.1 Virtual Address Space and Addressing Modes** — address-space map (stack, heap, `.text`/`.rodata`/`.data`/`.bss`), alignment, endianness, `[base + index*scale + disp]`, RIP-relative, static sections, jump tables via `.rodata`. **5.2 Arrays, Pointers, Structs, and Strings** — arrays, pointers, struct layout/padding, unions, strings. | **Lab 5 (core): Memory Explorer** |
| 6. Functions, Stack Frames, and Calling Conventions | **6.1 Calls, Stack Frames, and Alignment** — `call`/`ret`, prologue/epilogue, red zone, `rsp % 16 == 0` before `call` and `% 16 == 8` at callee entry, frame inspection. **6.2 System V and Windows x64 ABIs** — register arguments, caller/callee-saved registers, aggregates, stack arguments, Windows x64 32-byte shadow/home space below the return address, ABI comparison; variadic XMM details deferred to 11.1. | **Lab 6 (core): ABI Compliance**; **Midterm after Unit 6** |
| 7. Recursion and C Interoperability | **7.1 Recursion, Tail Calls, and Stack Overflow** — recursion frames, tail-call shapes, stack overflow, backtraces. **7.2 Mixed C/Assembly Builds** — symbols, `extern`/`.globl`, boundary contracts, build workflows. | **Lab 7 (core): Mixed-Language Library** |
| 8. Linking, Loading, and Program Startup | **8.1 Object Files, Symbols, Relocations, and PIC/PIE** — relocations, static/dynamic linking, PIC/PIE, PLT/GOT. **8.2 Program Startup and the Runtime** — `_start`, `argc`/`argv`/`envp`/`auxv`, libc initialization. | **Lab 8 (core): Linker Lab** |
| 9. The Linux Syscall Interface | **9.1 Syscall ABI** — `syscall`, register arguments including `r10` for arg4, `rcx`/`r11` clobbers, `-errno`, libc wrappers. **9.2 Files, Memory, and Robust I/O** — file descriptors, files, `mmap`/`brk`, environment, short reads/writes, zero-byte read as EOF, zero-byte write no-progress stop/report, and `EINTR` retry on both `read` and `write`. | **Lab 9 (core): Syscall Utility** |
| 10. Machine Code and Reverse Engineering | **10.1 Instruction Encoding** — encoding order, prefixes, REX, opcodes, ModR/M, SIB, displacement, immediate, and the bounded ModR/M exceptions/group opcodes enumerated in `simulator-spec.md` §3. **10.2 Disassembly and Reverse Engineering** — disassembly/triage methodology, GDB/objdump/readelf, recovery workflow. | **Lab 10 (core): Decode and Recover** |
| 11. Floating Point and SIMD | **11.1 IEEE 754 and Scalar SSE2** — IEEE 754 refresher, scalar SSE2/XMM, conversions/comparisons, FP ABI, MXCSR, variadic XMM rules (`al`). **11.2 Packed SIMD Concepts and Vectorization** — SSE/AVX concepts, lane thinking, shuffles/masks, VEX, `vzeroupper`, compiler vectorization. No in-browser AVX execution. | **Mini-lab 11**; **Deep-dive Lab 11 (optional choice)** |
| 12. Performance and Microarchitecture | **12.1 Pipeline and Microarchitecture** — pipeline, out-of-order execution, data dependencies, execution ports, branch prediction, caches. **12.2 Measurement and Optimization** — serialized `rdtsc`/`rdtscp` with CPU-pinning and migration caveats, `perf` with documented fallback, dependency chains, unrolling, layout, reading compiler output. | **Mini-lab 12**; **Deep-dive Lab 12 (optional choice)** |
| 13. Security and Low-Level Exploitation | **13.1 Stack Overflows and Control-Flow Hijacking** — buffer overflows, off-by-one, return-address overwrite, exceptions/signals, ethics and sandbox rules. **13.2 Mitigations and Defenses** — NX/DEP, canaries, ASLR/PIE, CFI/CET, ROP/JOP concepts, secure assembly practices. | **Mini-lab 13**; **Deep-dive Lab 13 (optional choice)** |
| 14. Concurrency and Atomics | **14.1 Memory Model and Ordering** — shared memory, data races, cache coherence, x86-TSO, StoreLoad, fences, false sharing, TLS introduction. **14.2 Atomic Instructions and Synchronization** — `lock`, `xchg`, `cmpxchg`, `xadd`, spinlocks, lock-free patterns, `pause`, ABA, `futex`. | **Mini-lab 14**; **Deep-dive Lab 14 (optional choice)** |

## 4. Sequencing decisions (review fixes incorporated)

1. **Jump tables come after addressing modes and `.rodata`.** Unit 4.2 teaches branch-based dispatch/state machines only; Unit 5.1 introduces real jump tables.
2. **Variadic XMM rules move to Unit 11.1.** Unit 6.2 teaches System V vs Windows x64 register/stack/callee-saved rules, aggregates, stack arguments, and Windows x64's required 32-byte shadow/home space, with a forward reference to 11.1 for XMM variadic rules.
3. **Virtual memory layout has an explicit home.** Unit 5.1 includes the process address-space map used later by linking, syscalls, and exploitation.
4. **IEEE 754 is a refresher, not an assumed prerequisite.** Unit 11.1 starts with representation, rounding, special values, and comparisons before SSE2.
5. **Student-writing syntax is GAS Intel syntax** (`.intel_syntax noprefix`, `#` comments) with `gcc -masm=intel` and `objdump -M intel`. AT&T is taught only for reading compiler/disassembler output. See `style-guide.md`.
6. **System V AMD64 is the primary ABI** (Linux labs), with Windows x64 comparison in 6.2.
7. **Debugging is a thread, not a single aside:** GDB/readelf/objdump begin in Unit 1.1 and recur in Labs 5–10.
8. **Review scope trims:** AF/PF and x87 are light/overview only; `bt*` coverage is light; no extra core labs are added.

## 5. Lab model

- **Core full labs 1–10:** required, one per unit 1–10; real Linux toolchain (`gcc`, `as`, `ld`, `gdb`, `objdump`, `readelf`, `strace`, `perf` where available). Each lab has starter files, commands, expected observations, executable self-check, deliverables, and rubric.
- **Guided mini-labs 11–14:** short, in-app/local guided walkthroughs that keep advanced units concrete without requiring four extra full labs.
- **Optional deep-dive full labs 11–14:** choose **two of four**; each is bounded (one primary deliverable plus analysis) and can be completed in the pinned lab environment.
- **Labs are a parallel, soft-gated track.** A lab may display prerequisite warnings, but it never hard-blocks progress through concept lessons. Concept lessons are grouped by unit in navigation. Midterm/final/capstone show readiness checklists rather than trapping self-study learners.
- **Every full lab must be executed in the pinned environment** before its unit passes review. Authored-but-unexecuted labs are not accepted as complete.

## 6. Capstone menu (revised)

The syscall utility option was removed because it duplicates Lab 9. Learners choose one bounded option:

1. **Mixed C/assembly library** — e.g., integer/string/math routines callable from C, with ABI tests and an optional SIMD target.
2. **Bounded mini x86-64 disassembler/analyzer** — decode a defined subset of instruction encodings and report fields; bounds are fixed in the capstone brief.
3. **Sandboxed security/mitigation report** — reproduce bounded stack-overflow/return-address behavior in the provided container, then implement/measure mitigations; no real-world targets.
4. **Bounded concurrent data structure** — e.g., lock-free stack/queue or spinlock-protected ring buffer, stress-tested with pthreads/C11 atomics and an ordering analysis.
5. **Mini memory allocator or bytecode VM/evaluator** — explicit free-list/coalescing or a bounded bytecode interpreter in assembly/C with tests and performance notes.

All options require: proposal, interface/design, implementation, automated tests, analysis/write-up, and short defense. Exact deliverables and rubric are in `assessment-blueprint.md`.

## 7. Workload and semester pacing

Target: **16-week, 4-credit college semester**, budgeted at **~96–131 hours total** (roughly 6–8 hours/week; adjust locally if offered as a lighter elective).

### Time budget

| Component | Count | Estimated time |
| --- | --- | --- |
| Concept lessons (reading, quiz, 2–4 tasks) | 28 | 30–38 h (~65–80 min each) |
| Core full labs 1–10 | 10 | 24–32 h (~2.5–3.25 h each) |
| Guided mini-labs 11–14 | 4 | 1–2 h total (15–30 min each) |
| Chosen deep-dive labs (2 of 4) | 2 | 6–10 h total (~3–5 h each) |
| Midterm + review | 1 | 5–7 h |
| Final exam + revision | 1 | 10–14 h |
| Capstone (proposal, implementation, tests, write-up, defense) | 1 | 20–28 h |
| **Total** | | **~96–131 h** |

### Weekly plan

| Week | Focus | Budget notes |
| --- | --- | --- |
| 1 | Unit 1 + Lab 1 (golden pilot already accepted) | ~6–8 h |
| 2 | Unit 2 + Lab 2 | ~6–8 h |
| 3 | Unit 3 + Lab 3 | ~6–8 h |
| 4 | Unit 4 + Lab 4 | ~6–8 h |
| 5 | Unit 5 + Lab 5 | ~6–8 h |
| 6 | Unit 6 + Lab 6 | ~6–8 h |
| 7 | Review + **Midterm (after Unit 6)** | ~5–7 h midterm/review |
| 8 | Unit 7 + Lab 7; capstone option proposal | ~6–8 h incl. proposal start |
| 9 | Unit 8 + Lab 8 | ~6–8 h; refine capstone proposal |
| 10 | Unit 9 + Lab 9 | ~6–8 h |
| 11 | Unit 10 + Lab 10 | ~6–8 h |
| 12 | Unit 11 + mini-lab 11; optionally deep-dive 11 | ~2.5–3 h lessons + mini-lab; chosen deep-dive (~3–5 h) if scheduled this week; ~2–3 h capstone |
| 13 | Unit 12 + mini-lab 12; optionally deep-dive 12 | ~2.5–3 h lessons + mini-lab; chosen deep-dive (~3–5 h) if scheduled this week; ~2–3 h capstone |
| 14 | Unit 13 + mini-lab 13; optionally deep-dive 13 | ~2.5–3 h lessons + mini-lab; chosen deep-dive (~3–5 h) if scheduled this week; ~2–3 h capstone |
| 15 | Unit 14 + mini-lab 14; optionally deep-dive 14; finish capstone | ~2.5–3 h lessons + mini-lab; chosen deep-dive (~3–5 h) if scheduled this week; ~2–3 h capstone |
| 16 | Final exam + capstone defense/submission | final ~10–14 h incl. revision; defense included in capstone |

**Weeks 12–15 pacing:** each week budgets **~2.5–3 h** for that unit's two concept lessons plus its 15–30 minute mini-lab. Learners schedule their **two chosen deep-dive labs** (one in each of two of weeks 12–15; each ~3–5 h) and carry **~2–3 h/week of capstone work** across weeks 12–15 (proposal/design happens in weeks 8–11). The "optional deep-dive" entries are choices, not four required labs in four consecutive weeks. The 15-week variant compresses capstone work into weeks 11–15 and uses the final-exam week only for final/defense; it should not add more core labs. Learners typically complete 10 core labs plus 2 chosen deep-dive labs (12 full labs total) and 4 short mini-labs.

## 8. Out of scope / non-goals

- Not a replacement for the intro course and not a 10-lesson course.
- No in-browser AVX/AVX2 execution. SIMD labs run locally; the browser provides static lane visualizers and code-reading checks.
- Not a general-purpose emulator of the entire x86-64 ISA, OS kernel, or all peripherals.
- Not a proctored or cheat-resistant assessment system. In-app answers/checks live client-side; see the assessment caveat.
- No Windows toolchain lab requirement; Windows x64 ABI is taught by comparison and code reading.

## 9. Phase 0 exit vs Gate 1

### Phase 0 exit — required before limited Wave 1A authoring/skeleton (no Docker required)

- [x] Baseline snapshot and `scripts/verify-baseline.mjs` exist and pass (15 checks).
- [x] Course spec, style guide, lesson template, simulator spec, assessment blueprint, integration contract, agent playbook, and environment spec are written.
- [x] Independent review of this Phase 0 package is complete and all review findings are resolved.
- [x] User/orchestrator approval of Phase 0 exit is recorded. **Approved 2026-12-30; limited Wave 1A authorized.**

### Gate 1 — required before Wave 1B or any container-dependent claim (blocked on this host)

- [ ] Pinned container image is built and verified on a Docker-capable x86-64 host; `environment.lock.txt` records the BuildKit manifest digest and all installed package versions (blocked on this workstation: Docker and WSL are absent).
- [ ] Golden pilot lesson `u1-l1` and golden pilot lab `u1-lab` are implemented in Wave 1A and pass independent review.
- [ ] Golden pilot lab self-check passes inside the pinned container (actual log captured).
- [ ] Simulator differential test harness is demonstrated against real `as`/`gcc` output in the pinned container.

Phase 0 exit allows limited Wave 1A authoring/skeleton work on this host; it does **not** mark any container-dependent check as passed. Gate 1, lab acceptance, and simulator differential approval remain blocked until the container runs successfully.
