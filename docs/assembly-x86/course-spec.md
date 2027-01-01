# College x86-64 Assembly - locked course specification

Status: **locked curriculum outline; shell and compatibility refactor landed; Week 1 lesson and lab authored; remaining lesson/lab content not authored yet.**

This specification is the authoritative source for the new LearningZone course **College x86-64 Assembly**. It adapts the CS 101 Assembly Language and Computer Organization outline to the repository's existing GAS Intel syntax, Linux x86-64 lab environment, and System V AMD64 calling convention. Do not replace these choices with NASM or Windows x64 in this course.

## 1. Identity and compatibility

| Field | Value |
| --- | --- |
| LearningZone course name | `College x86-64 Assembly` |
| Proposed catalog position | Index `6`, immediately after the existing college security/RE course and before the `New course` placeholder |
| Progress key | `x86-assembly` |
| Theme | `college` (reuse the existing college theme) |
| Course kind | `college` |
| Source language / syntax | GAS Intel syntax: `.intel_syntax noprefix`, `#` comments, destination-first operands |
| Lab platform | Linux x86-64 with GNU `as`/`gcc`/`ld`/`gdb` and binutils |
| Calling convention | System V AMD64 ABI |
| In-app execution | Existing pure-JS x86-64 simulator model, exposed through the college course player |
| Prerequisites | Computer literacy and basic algebra; prior programming helpful but not required. Binary basics recommended. |

The existing college course is **x86-64 Reverse Engineering & Security**. It keeps:

- catalog key `x86-college`,
- existing unit/lesson/lab IDs and saved progress,
- its specification and immutable baseline package under `docs/college-x86/`.

The new course must use IDs prefixed with `asm-`, a separate progress key `x86-assembly`, and separate data under `src/data/courses/x86-assembly/`. Do not share mutable progress records between the two college courses.

## 2. Course description

Assembly Language and Computer Organization introduces students to x86-64 assembly programming and the organization of a modern processor. Students begin with the fetch-decode-execute cycle, registers, machine code, and data representation, then progress through arithmetic, flags, comparisons, conditional branching, loops, memory, arrays, stacks, procedures, bitwise operations, string processing, and C/operating-system interaction.

The course emphasizes writing, tracing, debugging, and explaining assembly programs. Students use GAS Intel syntax on Linux x86-64 and learn the System V AMD64 calling convention while building small programs, weekly labs, two programming projects, and a capstone.

## 3. Course learning outcomes

By the end of the course, students will be able to:

1. **Explain execution fundamentals:** describe how a CPU fetches, decodes, and executes instructions; distinguish assembly, machine code, assembly, compilation, and linking.
2. **Represent data:** convert between binary, decimal, and hexadecimal; explain signed/unsigned ranges, two's complement, word sizes, and integer storage in memory.
3. **Write data-movement and arithmetic code:** use general-purpose register widths, `mov` forms, addressing operands, integer arithmetic, and flag-producing operations correctly.
4. **Control program flow:** implement comparisons, signed/unsigned conditional branches, loops, nested control flow, and high-level constructs in assembly.
5. **Manage memory and data:** use static storage, addressing modes, pointers, arrays, strings, and stack operations safely.
6. **Build procedures:** write reusable functions with stack frames, local state, arguments, return values, recursion where appropriate, and System V ABI compliance.
7. **Apply bit and string operations:** use masks, logical/arithmetic shifts, rotates, and x86 string instructions with correct direction-flag and bounds behavior.
8. **Integrate with C and Linux tools:** trace C compilation to assembly, assemble/link/debug executables, call library functions and C/assembly functions across the ABI boundary, and distinguish library calls from OS syscalls at an introductory level.
9. **Engineer a complete program:** design, implement, test, and explain a multi-function assembly program that integrates the course's core instruction and control-flow material.

## 4. Locked layout invariants

These are the structural commitments future implementation and verification must preserve:

- **16 weeks total**, organized into **4 units**.
- **14 concept lessons**, one for each teaching week: Weeks 1-7 and 9-15.
- **13 weekly programming labs**, one for each teaching week except Week 12, where Project 2 is the week's programming deliverable.
- **2 programming projects:** Project 1 in Week 8, Project 2 in Week 12.
- **3 written/practical exams:** Exam 1 in Week 4, Midterm in Week 8, Final in Week 16.
- **1 capstone project** in Week 16.
- **Weeks 8 and 16 have no new concept lesson or weekly lab:** they are assessment/project/capstone weeks.
- **Unit boundaries:**
  - Unit 1: Weeks 1-4
  - Unit 2: Weeks 5-8
  - Unit 3: Weeks 9-12
  - Unit 4: Weeks 13-16
- **Lesson order:** number systems and data representation precede signed/unsigned arithmetic and overflow (Week 3 before Week 4).
- **Calling convention:** System V AMD64 is the only required ABI. Windows x64 may appear only as a short optional comparison, never as a lab/platform requirement.

### Stable ID scheme

| Item | ID pattern | Examples |
| --- | --- | --- |
| Unit | `asm-u<N>` | `asm-u1` ... `asm-u4` |
| Concept lesson | `asm-w<WW>` | `asm-w01`, ..., `asm-w07`, `asm-w09`, ..., `asm-w15` |
| Weekly lab | `asm-w<WW>-lab` | `asm-w01-lab`, ..., `asm-w15-lab` (excluding Week 12) |
| Project | `asm-project-<N>` | `asm-project-1`, `asm-project-2` |
| Exam | `asm-exam-1`, `asm-midterm`, `asm-final` | fixed assessment IDs |
| Capstone | `asm-capstone` | fixed capstone ID |

IDs are permanent once content is authored. Never renumber a week or reuse an old ID for different material.

## 5. Unit and week outline

### Unit 1 - Assembly Fundamentals (Weeks 1-4)

#### Week 1 - Introduction to Assembly Language
- **Lesson ID:** `asm-w01`
- **Topics:** what assembly and machine code are; CPU and processor roles; registers preview; high-level vs low-level languages; fetch-decode-execute cycle; assembler, compiler, linker, and loader; x86-64 architecture introduction; GAS and the GCC driver.
- **Instructions/directives:** first `mov` example; `.intel_syntax noprefix`, `.text`, `.globl main`, `#` comments.
- **Objectives:** define assembly language and machine code; explain why assembly exists; describe the basic fetch-decode-execute cycle; trace how a source file becomes a runnable program.
- **Lab:** `asm-w01-lab` - write, assemble, link, run, and trace the first assembly program; observe registers and instruction steps.

#### Week 2 - Registers and Data Movement
- **Lesson ID:** `asm-w02`
- **Topics:** general-purpose registers (`rax`, `rbx`, `rcx`, `rdx`, `rsi`, `rdi`, `rbp`, `rsp`); 8/16/32/64-bit names (`rax`/`eax`/`ax`/`al`); register sizes; `mov` with immediates, registers, and memory; transfer rules; 32-bit write zero-extension and 8/16-bit partial-register behavior; `movzx`, `movsx`, `movsxd` as supporting tools.
- **Instructions/directives:** `mov`, `movzx`, `movsx`, `movsxd`, `lea` preview.
- **Objectives:** identify major registers and their widths; move values between registers; predict register contents after mixed-width writes; explain immediate and register operands.
- **Lab:** `asm-w02-lab` - register transfer and width-tracing exercises in the simulator and, where tools are available, GDB.

#### Week 3 - Number Systems and Data Representation
- **Lesson ID:** `asm-w03`
- **Topics:** binary, decimal, and hexadecimal; conversions between bases; bits, bytes, words, doublewords, and quadwords; unsigned vs signed interpretation; two's complement; signed ranges; integer storage in memory; endianness; overflow/truncation preview.
- **Directives:** `.byte`, `.word`, `.long`, `.quad`, `.data`, `.rodata`.
- **Objectives:** convert between binary, decimal, and hex; represent negative integers in two's complement; determine signed/unsigned ranges; explain how multi-byte values are stored in memory.
- **Lab:** `asm-w03-lab` - data representation and conversion program; inspect bytes/words/quadwords in memory and predict signed/unsigned interpretations.

#### Week 4 - Arithmetic Instructions
- **Lesson ID:** `asm-w04`
- **Topics:** integer addition/subtraction; increment/decrement; negation; signed vs unsigned arithmetic; multiplication and division; overflow and carry; flags affected by arithmetic; `cqo`/`cdq` sign extension before signed division.
- **Instructions:** `add`, `sub`, `inc`, `dec`, `neg`, `mul`, `imul`, `div`, `idiv`, `cqo`, `cdq`.
- **Objectives:** perform integer arithmetic in assembly; distinguish signed and unsigned operations; predict overflow/carry behavior; explain how arithmetic updates flags.
- **Lab:** `asm-w04-lab` - arithmetic calculator using registers with test cases for add/subtract/multiply/divide, signed/unsigned values, and overflow.
- **Exam 1:** `asm-exam-1` - fundamentals, registers, data movement, number systems, data representation, arithmetic, and arithmetic flags; written + tracing/practical component.

### Unit 2 - Control Flow and Logic (Weeks 5-8)

#### Week 5 - Flags and Comparisons
- **Lesson ID:** `asm-w05`
- **Topics:** RFLAGS overview; Zero Flag (ZF), Carry Flag (CF), Sign Flag (SF), Overflow Flag (OF); how `cmp` subtracts operands to set flags; `test` as a non-destructive logical AND; interpreting flag combinations; signed vs unsigned comparisons.
- **Instructions:** `cmp`, `test`.
- **Objectives:** explain the purpose of CPU flags; predict flags after comparisons/tests; determine equality and ordering outcomes for signed and unsigned operands.
- **Lab:** `asm-w05-lab` - number comparison program that reports/encodes ordered relationships and flag outcomes.

#### Week 6 - Conditional Jumps
- **Lesson ID:** `asm-w06`
- **Topics:** unconditional jumps; labels and local flow; conditional jumps; if/else structures; comparison-based branching; signed vs unsigned branch selection; translating high-level logic into assembly.
- **Instructions:** `jmp`, `je`/`jz`, `jne`/`jnz`, `jg`, `jl`, `jge`, `jle`, `ja`, `jb`, plus `jae`/`jbe` as aliases/family completion.
- **Objectives:** control execution with jumps; choose signed vs unsigned condition codes correctly; implement if/else logic; trace branch outcomes.
- **Lab:** `asm-w06-lab` - number comparison and decision-making program using multiple conditional branch paths.

#### Week 7 - Loops
- **Lesson ID:** `asm-w07`
- **Topics:** counter-controlled loops; while, for, and do-while forms; infinite loops and exit conditions; nested loops; loop counters; `rcx` and the `loop` instruction as a limited convenience; constructing loops with `cmp`/`jcc`/`jmp`.
- **Instructions:** `loop`, `jmp`, `cmp`, conditional jumps, counter updates (`inc`/`dec`/`add`/`sub`).
- **Objectives:** create counted and condition-controlled loops; implement nested loops; translate high-level loop structures into assembly; avoid off-by-one and nontermination errors.
- **Lab:** `asm-w07-lab` - three programs: counting loop, multiplication table, and summation of a sequence.

#### Week 8 - Midterm and Project 1
- **Lesson ID:** none (assessment week)
- **Midterm:** `asm-midterm` - written examination, assembly tracing examination, and programming practical covering Weeks 1-7: fundamentals, registers, `mov`, arithmetic, binary/hex, two's complement, flags, `cmp`/`test`, conditional jumps, and loops.
- **Project 1:** `asm-project-1` - Number Guessing Game in assembly. Uses the course-provided starter I/O helper so learners focus on comparisons, branches, and loops; the helper is explained later in Week 15.

### Unit 3 - Memory and Procedures (Weeks 9-12)

#### Week 9 - Memory and Data Storage
- **Lesson ID:** `asm-w09`
- **Topics:** RAM and memory addresses; memory organization; `.data`, `.bss`, `.rodata`, and `.text`; variables and static storage; direct and indirect addressing; pointers and `lea`; memory operands and size specifiers; alignment/endianness review.
- **Instructions/directives:** `mov` memory forms, `lea`, `.byte`, `.word`, `.long`, `.quad`, `.skip`/`.zero`.
- **Objectives:** store/retrieve/modify values in memory; distinguish registers from memory addresses; use `lea` to compute addresses; read/write static data safely.
- **Lab:** `asm-w09-lab` - store, retrieve, and modify values in `.data`/`.bss`, including pointer and `lea` exercises.

#### Week 10 - Arrays and Indexing
- **Lesson ID:** `asm-w10`
- **Topics:** arrays in contiguous memory; base addresses; indexed and scaled addressing (`[base + index*scale + displacement]`); sentinel vs length-based traversal; summing, min/max, and transformation loops; bounds and pointer advancement.
- **Instructions:** `mov`, `lea`, `add`, `sub`, `cmp`, conditional jumps.
- **Objectives:** compute element addresses; traverse arrays with loops; implement sum/min/max/search; explain how element size affects scaling.
- **Lab:** `asm-w10-lab` - array processing program computing sum, minimum, maximum, and a transformed copy.

#### Week 11 - The Stack
- **Lesson ID:** `asm-w11`
- **Topics:** what the stack is; `rsp` and stack memory; stack growth direction; `push`/`pop`; return addresses; stack-based temporary storage; LIFO discipline; stack alignment preview; balanced stack operations.
- **Instructions:** `push`, `pop`, `mov`, `sub`/`add rsp` for reservation preview.
- **Objectives:** explain stack organization; push/pop values correctly; track `rsp`; use the stack for temporary data; explain why stack imbalance breaks `ret`.
- **Lab:** `asm-w11-lab` - stack-based calculator using push/pop for operands and intermediate values.

#### Week 12 - Procedures and Functions; Project 2
- **Lesson ID:** `asm-w12`
- **Topics:** procedures/functions; `call` and `ret`; arguments and return values; local variables and stack frames; prologue/epilogue; caller-saved vs callee-saved registers; 16-byte stack alignment before `call`; red zone; System V AMD64 ABI.
- **System V register roles:** integer/pointer arguments `rdi`, `rsi`, `rdx`, `rcx`, `r8`, `r9`; return `rax` (and `rdx` for 128-bit results); callee-saved `rbx`, `rbp`, `r12`-`r15`; caller-saved `rax`, `rcx`, `rdx`, `rsi`, `rdi`, `r8`-`r11`; no Windows x64 32-byte shadow space.
- **Instructions:** `call`, `ret`, `push`, `pop`, `mov`, `lea`, stack-frame adjustment.
- **Objectives:** write reusable procedures; pass arguments and return values; build/destroy stack frames correctly; follow System V ABI rules; explain ABI violations.
- **Project 2:** `asm-project-2` - Assembly-Based Array Statistics Program. Accept an array of integers, implement procedures for sum, average (document rounding/truncation), minimum, and maximum, and provide a test driver/self-check. Must use multiple procedures and System V-compliant stack frames.

### Unit 4 - Advanced Assembly and Systems Programming (Weeks 13-16)

#### Week 13 - Bitwise Operations
- **Lesson ID:** `asm-w13`
- **Topics:** bits and masks; setting, clearing, toggling, and testing bits; logical shifts (`shl`/`shr`), arithmetic shift (`sar`), rotates (`rol`/`ror`); bitwise flags; power-of-two operations; safe shift counts.
- **Instructions:** `and`, `or`, `xor`, `not`, `shl`, `shr`, `sar`, `rol`, `ror`, `test`.
- **Objectives:** manipulate individual bits with masks; choose logical vs arithmetic shifts; use shifts/rotates for packing/extraction; predict flag and value results.
- **Lab:** `asm-w13-lab` - bit manipulation utility implementing set/clear/toggle/test/rotate operations and a small bitfield packer.

#### Week 14 - Strings and Data Processing
- **Lesson ID:** `asm-w14`
- **Topics:** ASCII and character encoding; null-terminated string storage; traversal, length, comparison, copying, and basic text processing; direction flag control with `cld`; `rep` prefixes; safe bounds/null termination; caller-saved `rsi`/`rdi` in System V.
- **Instructions/directives:** `movsb`, `stosb`, `lodsb`, `scasb`, `cld`, `std` (caution), `rep`, `repe`/`repne`, plus ordinary loop-based string code; `.asciz`/`.ascii`.
- **Objectives:** explain character storage and null termination; traverse and compare strings; use string instructions with correct setup; preserve required registers and bounds.
- **Lab:** `asm-w14-lab` - string analysis program computing length, searching/counting a character, and copying/reversing or converting a string.

#### Week 15 - Assembly, C, and the Operating System
- **Lesson ID:** `asm-w15`
- **Topics:** how C becomes assembly (`gcc -masm=intel -O0 -S`); how assembly becomes machine code/object files and links into an executable; debugging with GDB; calling C/library functions from assembly; calling assembly functions from C; System V contract at call boundaries; library calls vs Linux syscalls (light `syscall` ABI overview); executable formats and OS interaction at an introductory level.
- **Instructions/directives:** `.globl`, `.extern`, `call`, `ret`, `lea rax, [rip + symbol]`, `syscall` overview only; canonical GCC/GAS/ld/GDB commands from `docs/college-x86/style-guide.md`.
- **Objectives:** explain the C-to-assembly-to-executable pipeline; debug an assembly program; call an external function with correct stack/register setup; write an assembly function callable from C; distinguish a library call from a syscall.
- **Lab:** `asm-w15-lab` - write an assembly function called from a C test program; compile/link with GCC/GAS; debug a bug with GDB or simulator trace; record observed ABI/register behavior.

#### Week 16 - Final Examination and Capstone
- **Lesson ID:** none (assessment/capstone week)
- **Final exam:** `asm-final` - comprehensive written examination plus assembly programming practical and final project presentation. Coverage: all course objectives, with emphasis on memory, arrays, stack, procedures, ABI, bitwise/string operations, and C/assembly integration.
- **Capstone:** `asm-capstone` - a multi-function assembly program incorporating arithmetic, loops, conditional jumps, memory storage, arrays, procedures, stack operations, and bitwise operations; string processing and C interop strongly recommended. Examples: array statistics/report tool, integer/RPN evaluator, bit-level data utility, or text analysis tool. Requires design, working implementation, tests, and short presentation/defense.

## 6. Platform, syntax, and ABI contract

### GAS Intel syntax

Student code uses GAS Intel syntax and `#` comments:

```asm
.intel_syntax noprefix
.text
.globl main
main:
    mov eax, 42      # first simple value
    ret
```

Rules:

- Destination first, source second (`mov rax, rbx`).
- No `%` register prefixes or `$` immediate prefixes in student-written Intel-syntax code.
- Use `QWORD PTR`/`DWORD PTR`/`WORD PTR`/`BYTE PTR` when memory operand size is ambiguous.
- Use RIP-relative static addressing unless a lesson explicitly teaches another form: `lea rdi, [rip + message]`.
- Comments use `#`; `;` is not a comment in GAS student code.
- Directives are GAS directives: `.text`, `.data`, `.rodata`, `.bss`, `.globl`, `.byte`, `.word`, `.long`, `.quad`, `.ascii`, `.asciz`.
- Do not teach NASM-specific `section .text`, `global`, `db/dw/dd/dq`, or NASM macro syntax as student syntax. NASM may be mentioned only as an alternative assembler in a side note if needed.

Canonical toolchain commands:

```sh
gcc -masm=intel -O0 -S file.c -o file.s    # compiler output in Intel syntax
as --64 file.s -o file.o                   # assemble GAS Intel source
gcc -no-pie file.o -o file                 # link standalone assembly object
gcc file.c file.o -o program               # mixed C/assembly link
gdb -q ./program                           # debugger
objdump -d -M intel program                # inspect generated instructions for debugging
```

### System V AMD64 ABI summary

- First six integer/pointer arguments: `rdi`, `rsi`, `rdx`, `rcx`, `r8`, `r9`.
- Additional arguments: pushed on the stack right-to-left.
- Integer/pointer return value: `rax` (128-bit return uses `rdx:rax`).
- Caller-saved: `rax`, `rcx`, `rdx`, `rsi`, `rdi`, `r8`, `r9`, `r10`, `r11`, plus XMM registers when introduced by optional material.
- Callee-saved: `rbx`, `rbp`, `r12`, `r13`, `r14`, `r15`, `rsp`.
- Stack pointer must be 16-byte aligned before `call`; at callee entry `rsp % 16 == 8` because `call` pushed the return address.
- Leaf functions may use the 128-byte red zone below `rsp`.
- No Windows x64 shadow/home space is required.
- Optional reading comparison: Windows x64 uses `rcx`, `rdx`, `r8`, `r9`, `rax`, and 32-byte caller shadow space; this is not assessed as a required lab or implementation target.

## 7. Assessment and grading

### Grade weights

| Component | Weight | Notes |
| --- | ---: | --- |
| Weekly programming labs | 30% | 13 labs; lab completion includes working code, observations, and check results. |
| Programming projects | 25% | Project 1 (7.5%), Project 2 (7.5%), Capstone (10%). |
| Exams | 25% | Exam 1 (5%), Midterm (10%), Final (10%). |
| Homework assignments | 10% | Short tracing/translation/problem sets. |
| Weekly quizzes | 10% | Low-stakes concept checks. |
| **Total** | **100%** | |

### Assessment cadence

- **Weekly:** lab deliverable, homework set, quiz, and review/feedback.
- **Week 4:** Exam 1 (written + tracing/practical) and arithmetic lab.
- **Week 8:** Midterm (written + tracing + programming practical) and Project 1.
- **Week 12:** Procedures lesson and Project 2 deliverable.
- **Week 16:** Final exam (comprehensive written + programming practical + presentation) and capstone.

### In-app lesson requirements

Each of the 14 concept lessons must include:

- measurable objectives and prerequisites;
- layered reading with at least one worked trace (registers, flags, memory, and/or stack before/after);
- an "Under the hood" explanation tying behavior to x86-64 semantics or the System V ABI;
- a compiler-corner or tool output example where relevant;
- common pitfalls;
- 6-10 quiz questions with explanations;
- 2-4 practice tasks with hidden solutions and distinct test states; machine tasks use the simulator, and conceptual tasks use deterministic choice/ordering keys;
- lab tie-in and Going deeper references.

### Integrity caveat

LearningZone is a static browser app. In-app quizzes, checks, hidden solutions, and tasks are visible to a determined learner and are formative self-study aids, not proctored or cheat-resistant graded assessments. For formal credit, graded labs must be verified with the Linux toolchain under instructor control, exams must be supervised, and the capstone must include a short defense and reproducible artifacts.

## 8. LearningZone implementation contract (future work)

When this spec is implemented:

- **Course data path:** `src/data/courses/x86-assembly/` with `index.js`, `units/`, `lessons/`, and `labs/` following existing college module shapes.
- **Catalog entry:** add at the agreed index after the security course; move the `New course` placeholder after it.
- **Course fields:** `name`, `blurb`, `key: "x86-assembly"`, `theme: "college"`, `kind: "college"`, 14 lessons, 4 units, 13 labs, and course-specific assessment/project metadata.
- **Progress:** parameterize `src/core/college-progress.js` by course key while preserving `x86-college` as the legacy security-course key and its existing saved data. Resetting one college course must never change the other course's record or legacy intro progress.
- **Routing/UI:** route each `kind: "college"` course to its own UI/progress controller; do not use a singleton lookup such as `COURSES.find(course => course.kind === "college")`. Course headings, milestones, assessment labels, and capstone options must come from course metadata rather than hardcoded security-course strings.
- **Home/course cards:** college progress summaries must read the college progress record, not only the legacy `done[]` array.
- **Goals/projects/review banks:** add matching `GOALS`, `COURSE_PROJECTS`, `MQ`, `TOPIC`, and `EXTRA` entries for the new catalog index. Do not alter the frozen baseline `PROGRAMS` data; if a learning path is added later, update the baseline test and snapshot intentionally.
- **Simulator policy:** keep `src/core/x86-simulator.js` and the intro course hash-compatible and untouched. New college tasks use the college simulator/task layer with GAS Intel syntax. Any needed instruction support (for example string instructions) is added only to the new college layer without changing legacy intro behavior.
- **Verification:** `scripts/verify-baseline.mjs` must stay green; add or extend verification for the new course covering layout invariants, IDs, readiness, progress/reset isolation, lesson tasks/solutions, and simulator semantics. Update general college tests so they do not assume only one `kind: "college"` course.
- **Lab/container gate:** browser-side tasks must work without a native toolchain. Real GAS/GCC/C-interop labs require Linux x86-64 with the pinned toolchain; record actual execution logs before marking them verified. On a host without Docker/WSL/GCC, mark those checks blocked, not passed.

## 9. Scope boundaries and non-goals

In scope:

- x86-64 integer assembly programming in GAS Intel syntax;
- memory/arrays/strings, stack/procedures/System V ABI, recursion as needed for procedures;
- bitwise operations and string instructions;
- introductory C interop, linking, debugging, and Linux library/syscall context;
- practical labs, two projects, exams, and a multi-function capstone.

Out of scope for this course (belongs to the separate security/RE course or optional enrichment):

- exploitation, shellcode, ROP, mitigations, or offensive techniques;
- deep reverse engineering or instruction-encoding/decoding coverage;
- ELF relocation/PLT/GOT internals and program-startup deep dives;
- robust syscall/fd/`mmap` programming as a core track;
- concurrency, atomics, and memory-ordering models;
- floating-point/SIMD and microarchitectural performance tuning;
- heap allocator design or dynamic-memory management as a required topic.

## 10. Change control

Any future change to week order, unit boundaries, lesson/lab/project/exam IDs, ABI, syntax, platform, or assessment placement must:

1. update this `course-spec.md` and `README.md` first;
2. update the corresponding verification expectations in the same change;
3. rerun `node scripts/verify-baseline.mjs` and the college verification script;
4. avoid renumbering or removing stable IDs that may already appear in learner progress.

If a proposed change conflicts with this locked layout, stop and resolve the spec before editing course content.
