# College x86-64 assembly — style guide

This style guide applies to all college-course lessons, labs, starter files, solutions, explanations, and UI strings. The intro course is not retroactively rewritten to these rules.

## 1. Student-writing assembly dialect: GAS Intel

Students write GNU Assembler (GAS) using Intel syntax:

```asm
.intel_syntax noprefix
.text
.globl add_two
add_two:
    lea rax, [rdi + rsi]   # return first + second
    ret
```

Rules:

- Put `.intel_syntax noprefix` at the top of standalone `.s`/`.S` student files. Do not use the `%` AT&T register prefix or `$` immediate prefix in student code.
- **Destination first, source second:** `mov rax, rbx`, `add rdi, 8`.
- Use **`#` for comments** in college code. `;` is a statement separator in GAS and is **not** a comment; college mode rejects `;` comments with a migration hint. The intro simulator's legacy `;` comments stay intro-only.
- Use lowercase mnemonics, register names, and directives. Use uppercase hex digits with a lowercase `0x` prefix: `0x2A`, `0xFFFFFFFFFFFFFFFF`.
- Use explicit operand sizes where ambiguity is possible: `mov qword ptr [rbp - 8], rax`; `mov dword ptr [rdi], 0`.
- Use RIP-relative form for static data unless a lab explicitly teaches absolute relocation: `lea rdi, [rip + message]`.
- Keep one instruction or directive per line; labels are lowercase with underscores and get their own line.
- Do not include a solution in lesson reading or starter files. Solutions live in a separate solution field and render only behind an explicit reveal control.

### Reading AT&T (compiler/disassembler output)

Students must be able to read AT&T output from tools that default to it. Teach this translation table in Unit 1.2 and use it when explaining tool output:

| AT&T (read-only) | GAS Intel (student writes) |
| --- | --- |
| `%rax` | `rax` |
| `$8` | `8` |
| `movq %rsi, %rdi` | `mov rdi, rsi` |
| `addq $1, %rax` | `add rax, 1` |
| `leaq 8(%rdi,%rsi,4), %rax` | `lea rax, [rdi + rsi*4 + 8]` |

Canonical commands used throughout the course:

```sh
gcc -masm=intel -O0 -S file.c -o file.s    # Intel-syntax compiler output
as --64 file.s -o file.o                   # assemble student GAS Intel file
gcc -no-pie file.o -o file                  # explicit non-PIE link when lab uses absolute addresses
gcc file.c file.o -o program                # mixed C/assembly link
objdump -d -M intel program                 # Intel-syntax disassembly
readelf -h -S -s -r program                 # ELF headers/sections/symbols/relocations
gdb -q ./program                            # debugger
```

Every lab must state its exact compiler/linker flags. Use PIE defaults unless the lesson is specifically about non-PIE/absolute addressing. Use `-fno-stack-protector`, `-z execstack`, `-no-pie`, or `-fcf-protection=none` **only** in the bounded security labs where the lesson explicitly explains the flag's effect.

## 2. Formatting conventions

- **Prose:** US English, sentence-case headings, short paragraphs, active voice. Define a term on first use and include a concrete worked example.
- **Code spans:** wrap instructions, registers, flags, directives, filenames, and shell commands in backticks. Use fenced `asm`, `c`, `sh`, or `text` blocks for multi-line content.
- **Numbers and bits:** group long hex displays as `0x0000000000401000`; show flags as `ZF=1 SF=0 CF=0 OF=0`; show 8/16/32/64-bit widths explicitly. Use `−` only for mathematical prose, not inside code.
- **Addresses:** 64-bit addresses are 16 hex digits in register/memory displays; short illustrative offsets such as `[rbp - 8]` are fine in prose.
- **Diagrams:** provide alt text or a text-equivalent table. Do not use color alone to encode lanes, bits, or success/failure.
- **Tables:** keep columns narrow enough for mobile; label units in headers.

## 3. UI and markup rules

- Render **all dynamic simulator output, register/memory values, disassembly bytes, error text, syscall output, lab output, and learner-provided text with `textContent`** (or DOM nodes created with `textContent`). Never assign those values to `innerHTML`.
- `innerHTML` is allowed only for trusted, repository-authored static lesson markup/templates. If templates interpolate authored data, escape it or build nodes explicitly.
- `fmt()` may format authored inline code in static question/explanation text; it must not be used on unescaped learner input or simulator diagnostics.
- Every interactive control has an accessible name and visible focus. Feedback uses `aria-live="polite"`.
- Progress and completion must use stable string IDs (e.g., `u1-l1`, `u1-lab`) and the dedicated `x86-college` progress schema, never array positions.

## 4. Lesson authoring style

- Target **reading time 8–12 minutes** per concept lesson, plus quiz and tasks. Each lesson includes:
  1. measurable objectives and prerequisites;
  2. a short motivation/mental model;
  3. layered reading with at least one worked trace (register + flags + memory state before/after);
  4. **Under the hood** callout tying behavior to the Intel SDM / ABI / hardware;
  5. **Compiler corner** showing real GCC Intel-syntax output where relevant;
  6. common pitfalls with wrong-vs-right explanation;
  7. 6–10 quiz questions with explanations;
  8. 2–4 practice tasks (guided, scratch, fix-the-bug) with multiple initial states and checks on registers, flags, memory, stack, or clobbers;
  9. lab tie-in and optional deeper-reading references.
- Worked examples and practice tasks must use **different numbers** so examples do not spoil answers.
- Use concrete, consistent example addresses and values within a lesson. Do not teach undefined flags as defined values.
- For x86 behavior, cite the Intel SDM volume/chapter or System V AMD64 ABI section in the **Going deeper** list. Never invent instruction semantics; if a behavior is implementation-defined or undefined, say so.
- Keep reference-solution code in its dedicated field. The UI hides it behind a **Reveal solution** control with a short self-study note.

## 5. Quiz style

- Four-part tuple compatible with the legacy practice renderer where used: `[prompt, options, answerIndex, explanation]`.
- Exactly one unambiguously correct answer; distractors mirror common misconceptions.
- Use 3–4 options (never fewer than 3 for college mastery banks).
- Explanations say why the right answer is right and, where useful, why the tempting distractor is wrong.

## 6. Lab and shell style

- Use POSIX shell snippets for Linux labs; label assumptions (`bash`, x86-64 Linux, working directory).
- Provide copyable commands and state expected output observations, not just "run it".
- Every full lab includes a self-check script that exits nonzero on failure and can run in the pinned container.
- Do not assume `perf`, `taskset` pinning, or unrestricted ASLR are available: document fallbacks (serialized `rdtsc` with repeated medians and CPU-migration caveat, `clock_gettime(CLOCK_MONOTONIC_RAW)`, `setarch -R` if permitted, deterministic harness) and the exact behavior expected in the container.
- Security content is sandboxed and defensive/educational. Never target real systems, credentials, or networks.

## 7. Naming and file conventions

- Stable IDs: units `u<N>`, lessons `u<N>-l<M>`, labs `u<N>-lab`, mini-labs `u<N>-mini-lab`, questions `u<N>-l<M>-q<K>`, tasks `u<N>-l<M>-t<K>`, mastery questions `u<N>-mq<K>`.
- Source paths (Wave 1+): `src/data/courses/x86-college/units/unit-01.js`, `.../lessons/u1-l1.js`, `.../labs/u1-lab.js`, with an `index.js` registry.
- Use UTF-8 files; avoid smart quotes in code blocks. Keep authored content ASCII where possible so Windows/PowerShell and Linux containers render identically.
