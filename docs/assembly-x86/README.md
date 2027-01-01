# College x86-64 Assembly - course package

Status: **locked curriculum outline; shell and compatibility refactor landed; Week 1 lesson and lab authored; remaining lesson/lab content not authored yet.**

This package defines the new LearningZone course **College x86-64 Assembly** (catalog key `x86-assembly`). Its curriculum is based on the CS 101 Assembly Language and Computer Organization outline reviewed by the user, adapted to LearningZone's existing GAS Intel syntax and Linux System V AMD64 simulator/toolchain setup.

The existing college-level course is now **x86-64 Reverse Engineering & Security**. Its catalog key remains `x86-college`, its saved progress and IDs remain intact, and its historical implementation specification stays under `docs/college-x86/`. The directory name is retained because the immutable baseline snapshot in `docs/college-x86/baseline/` is referenced by the baseline verification script.

## Files

| Path | Purpose |
| --- | --- |
| `README.md` | Package status, relationship to the security/RE course, and change-control rules. |
| `course-spec.md` | Locked 16-week outline, stable IDs, GAS/Linux/System V adaptations, assessment mapping, scope boundaries, and implementation invariants. |

## Source-of-truth rules

- `course-spec.md` is the single source of truth for the new course's week order, lesson IDs, lab IDs, project/exam placement, and instruction scope.
- Do not silently replace the agreed GAS Intel / Linux System V setup with NASM, Windows x64, or a second simulator dialect.
- Do not renumber weeks, move assessments between weeks, or drop a weekly lab/project without updating this package and its verification expectations.
- The legacy intro course (`src/data/courses/x86.js`, `src/core/x86-simulator.js`, `src/ui/lesson-flow.js`) remains frozen.
- The existing security/RE course keeps its key `x86-college`, unit/lesson/lab IDs, and saved progress. The new course uses separate IDs prefixed with `asm-` and a separate progress key.
- The new course shell, catalog entry, progress-key isolation, and placeholder lesson/lab modules now exist; authored content must still follow this spec and keep `scripts/verify-baseline.mjs` and `scripts/verify-college.mjs` green.

## Immediate status

- Outline: **locked** in `course-spec.md`.
- New course shell: **in place** at `src/data/courses/x86-assembly/` (4 unit shells, 14 lesson modules with Week 1 authored, 13 lab modules with Week 1 authored, assessment plan with stable IDs) and routed through per-course college controllers.
- New course authored content: **Week 1 lesson** (`asm-w01`) is authored with reading, quiz, and three simulated practice tasks; **Week 1 lab** (`asm-w01-lab`) is authored and ready for container verification. The other 13 lessons and 12 labs remain intentionally not ready.
- Security/RE course: existing content, IDs, and saved progress are preserved; display naming is aligned with the new split.
- Environment note: browser-side simulator tasks can run without a native toolchain. Real executable/C-interop labs require Linux x86-64 with GAS/GCC/binutils/GDB; Docker, WSL, NASM, and GCC are currently unavailable on this host, so those checks remain blocked rather than claimed.
