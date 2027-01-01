# College x86-64 assembly — lesson and lab templates

This document defines the authoring schemas the college player and verification scripts consume. Keep IDs stable; never renumber existing content.

## 1. File and module layout (Wave 1+)

```text
src/data/courses/x86-college/
  index.js                 # exports X86_COLLEGE_LESSONS, X86_COLLEGE_UNITS, X86_COLLEGE_LABS, X86_COLLEGE_ASSESSMENTS
  units/unit-01.js         # unit metadata and ordered lesson/lab IDs
  lessons/u1-l1.js         # one concept lesson per file
  labs/u1-lab.js           # one lab definition per file
src/core/college-simulator.js
src/core/college-progress.js
src/ui/college-course.js   # unit-grouped navigation/course shell
src/ui/college-lesson.js   # lesson player, machine view, task bench, solution reveal
src/ui/college-lab.js      # lab checklist/local guidance view
```

The existing intro modules (`src/data/courses/x86.js`, `src/data/courses/x86/**`, `src/core/x86-simulator.js`, `src/ui/lesson-flow.js`) are not edited by college authoring.

## 2. Unit metadata schema

```js
export default {
  id: "u1",
  number: 1,
  title: "The Machine and the Toolchain",
  summary: "How C source becomes an x86-64 executable, and the programmer's model used to reason about it.",
  lessonIds: ["u1-l1", "u1-l2"],
  labIds: ["u1-lab"],
  assessedBy: ["midterm"] // optional: "midterm", "final", "capstone"
};
```

## 3. Concept lesson schema

Use legacy-compatible fields where the shared home/review summaries need them (`id`, `t`, `q`) plus the college fields. Concept lessons are the only entries in `COURSES[5].lessons`; labs and assessments live on separate course fields.

```js
export default {
  id: "u1-l1",
  kind: "lesson",
  unit: 1,
  t: "From C to Executable",          // title used by shared summaries
  title: "From C to Executable",      // explicit title for college UI
  summary: "Trace a C file through preprocess, compile, assemble, link, and load.",
  objectives: [
    "Trace the stages from C source to a running x86-64 process.",
    "Use gcc, as, objdump, readelf, and GDB to inspect each artifact.",
    "Identify ELF sections, symbols, and the entry point of a program."
  ],
  prerequisites: ["intro-equivalent"], // IDs/strings; not hard locks for labs
  reading: [
    {
      id: "pipeline",
      title: "From source to process",
      html: "<p>...</p>" // trusted, repository-authored static HTML only
    }
    // Optional block types: worked-trace, under-the-hood, compiler-corner, pitfalls
  ],
  compilerCorner: {
    title: "Reading GCC's Intel-syntax assembly",
    language: "asm",
    code: ".intel_syntax noprefix\n...",
    notes: "Explain what -masm=intel changes and what it does not."
  },
  pitfalls: [
    { wrong: "Assembler/linker failure means the C was wrong.", right: "Check which tool failed and read that tool's diagnostic." }
  ],
  labIds: ["u1-lab"],
  q: [
    [
      "Which tool turns a .s file into a relocatable .o file?",
      ["The assembler (as)", "The linker (ld)", "The preprocessor (cpp)"],
      0,
      "The assembler translates assembly mnemonics and directives into object code."
    ]
  ],
  quiz: [
    {
      id: "u1-l1-q0",
      prompt: "Which tool turns a .s file into a relocatable .o file?",
      options: ["The assembler (as)", "The linker (ld)", "The preprocessor (cpp)"],
      answer: 0,
      explanation: "The assembler translates assembly mnemonics and directives into object code."
    }
    // 6–10 total; IDs are stable and unique
  ],
  tasks: [
    {
      id: "u1-l1-t1",
      kind: "guided",          // "guided" | "scratch" | "fix"
      bench: "machine",        // optional; defaults to "machine"
      prompt: "Put 0x2A in rax without changing flags.",
      starter: "# write your code\n",
      initial: {
        registers: { rax: 0, rbx: 7 },
        flags: { ZF: 1, SF: 0, CF: 1, OF: 0 },
        memory: []
      },
      allow: ["mov"],          // null/omitted = normal college ISA subset
      require: ["mov"],        // must appear in learner code
      tests: [
        {
          id: "u1-l1-t1-c1",
          name: "loads 42 and preserves flags",
          setup: {},           // optional per-test register/memory/flags/input overrides
          expect: {
            registers: { rax: 42, rbx: 7 },
            flags: { ZF: 1, SF: 0, CF: 1, OF: 0 },
            stackBalanced: true,
            clobbers: [],       // caller/callee-saved violation checks for ABI tasks
            output: null,
            error: null
          }
        }
        // Multiple initial states/edge cases are required: at least 2 tests,
        // including one boundary/sign/zero case where meaningful.
      ],
      solution: "mov rax, 0x2A",
      explanation: "Immediate moves do not modify flags."
    },
    {
      id: "u1-l1-t2",
      kind: "scratch",
      bench: "conceptual",     // deterministic response; no fake machine state/tests
      prompt: "Order the stages that turn hello.c into a running process.",
      response: {
        kind: "ordering",
        items: [
          "Linker combines objects into an executable",
          "Preprocessor expands headers and macros",
          "Loader maps the executable and transfers control",
          "Compiler translates C into assembly",
          "Assembler translates assembly into an object file"
        ],
        answer: [1, 3, 4, 0, 2] // permutation of item indices in correct order
      },
      solution: [
        "Preprocessor expands headers and macros",
        "Compiler translates C into assembly",
        "Assembler translates assembly into an object file",
        "Linker combines objects into an executable",
        "Loader maps the executable and transfers control"
      ],
      explanation: "The driver runs cpp, cc1, as, and collect2/ld; the OS loader maps and starts the executable."
    }
  ],
  goingDeeper: [
    "Intel SDM Vol. 1, Chapter 3 (Basic Execution Environment)",
    "System V Application Binary Interface, AMD64 Architecture Processor Supplement"
  ]
};
```

### Field rules

- `id`: `u<N>-l<M>`; `kind: "lesson"`; `unit` integer 1–14; one of `t`/`title` must match (keep both for compatibility).
- `objectives`: 2–4 measurable outcomes using action verbs.
- `reading`: ordered sections; 8–12 minutes total. Include a worked trace with before/after state. Use only trusted HTML or structured block content; runtime fields are rendered safely.
- `compilerCorner`: required for lessons where GCC output adds value (1.1, 2.x, 3.2, 4.1, 5.x, 6.x, 7.x, 11.2, 12.2); may be `null` otherwise.
- `q` and `quiz`: must stay in sync. `q` keeps legacy tuple shape for shared practice pooling; `quiz` carries stable IDs and structured fields. Verify script checks they describe the same questions/answers. 6–10 quiz entries each, unique IDs, `answerIndex`/`answer` valid.
- `tasks`: 2–4 per lesson; include at least one guided/scratch task and, where meaningful, a fix-the-bug task. Every task has an `id` (`u<N>-l<M>-t<K>`), `kind` (`guided`/`scratch`/`fix`), `prompt`, `bench`, `solution`, and `explanation`; solutions are hidden behind the reveal UI. Two benches are supported:
  - **Machine tasks** (`bench: "machine"`, the default when `bench` is omitted): `starter`, `initial`, `allow`, `require`, `tests`, and `solution` use the assembly/state shapes above. Each task has at least two tests with distinct initial states, explicit expected registers/flags/memory/stack/clobbers/output, and test IDs `u<N>-l<M>-t<K>-c<J>`. `solution` is learner assembly.
  - **Conceptual tasks** (`bench: "conceptual"`): deterministic answer checks for toolchain/process/ABI knowledge that would otherwise be faked as machine execution. Required fields are `id`, `kind`, `bench: "conceptual"`, `prompt`, `response`, `solution`, and `explanation`. `response.kind` is either:
    - `"choice"`: `{ kind: "choice", options: [string, ...], answer: <0-based index> }` with at least 3 options; `solution` must equal `response.options[response.answer]`.
    - `"ordering"`: `{ kind: "ordering", items: [string, ...], answer: [index, ...] }` where `answer` is a permutation of `0..items.length-1` giving the correct order; `solution` must equal `response.answer.map(i => response.items[i])`.
    Conceptual tasks must **not** include `starter`, `initial`, `allow`, `require`, or `tests`, and they create no machine state. `verify-college.mjs` validates the response shape, that `solution` matches the keyed answer, and that conceptual tasks contain no machine fields.
- `prerequisites`: informative/soft-gating metadata; never silently hide a lab. Hard sequential locking applies only to concept lessons unless a unit spec says otherwise.
- `labIds`: tie the lesson to its core lab or mini-lab.
- `goingDeeper`: 1–3 concrete official references/challenges.

## 4. Lab schema

```js
export default {
  id: "u1-lab",
  kind: "lab",
  unit: 1,
  tier: "core",                 // "core" (1–10) | "mini" (11–14) | "deep-dive" (11–14 optional)
  title: "Toolchain Tour",
  timeEstimate: "60–90 min",
  objectives: [
    "Compile, assemble, link, and run a minimal x86-64 program.",
    "Inspect ELF sections and symbols with readelf/objdump.",
    "Set a breakpoint and inspect registers in GDB."
  ],
  prerequisites: ["u1-l1", "u1-l2"],
  softGate: {
    recommendedLessons: ["u1-l1", "u1-l2"],
    warning: "You can open this lab now, but the tour is easier after lesson 1.2."
  },
  container: {
    image: "learningzone/x86-lab:bookworm-20250630", // see environment/Dockerfile
    workdir: "/workspace/labs/u1-lab",
    flags: ["-O0", "-g"],                            // exact compiler/linker flags used by the lab
    tools: ["gcc", "as", "ld", "objdump", "readelf", "gdb"]
  },
  setup: ["cp -r starter/* ."], // commands; starter files listed below
  starterFiles: [
    { path: "hello.c", content: "..." },
    { path: "minimal.s", content: "..." }
  ],
  steps: [
    {
      id: "u1-lab-s1",
      title: "Inspect the compiler output",
      instructions: "Run ... and record ...",
      commands: ["gcc -masm=intel -O0 -S hello.c -o hello.s"],
      expectedObservations: ["hello.s begins with .intel_syntax noprefix", "..."],
      deliverable: "Short note answering ..."
    }
  ],
  selfCheck: {
    command: "./selfcheck.sh",
    checks: [
      { id: "u1-lab-c1", description: "hello runs and prints the expected line", weight: 1 },
      { id: "u1-lab-c2", description: "minimal.s assembles and exits with status 0", weight: 1 }
    ],
    expectedOutput: "PASS ..."
  },
  deliverables: [
    "Working starter/files in /workspace/labs/u1-lab",
    "Answers to observation questions",
    "Self-check output (exit code 0)"
  ],
  rubric: [
    {
      criterion: "Builds/runs in pinned container",
      weight: 25,
      levels: {
        0: "does not build or run",
        1: "builds/runs only with substantial help",
        2: "builds and runs with minor help or missing flags",
        3: "builds and runs cleanly with the stated flags",
        4: "builds cleanly, reproducibly, and explains the flags and steps"
      }
    }
  ],
  stretch: ["..."],
  ethics: null // required text for Unit 13 security lab
};
```

### Lab requirements

- Every full lab (core and deep-dive) must include executable self-check coverage with at least one check per stated objective.
- Lab rubrics use the **0–4 scale for every criterion** (matching `assessment-blueprint.md` §4); the sample above shows all five levels.
- All commands must be tested in the pinned container; record the container image manifest digest/ID and exact installed package versions at verification time.
- `perf`-dependent steps must specify a fallback metric and expected observation (e.g., serialized `rdtsc` median cycles with CPU-migration caveat, or `clock_gettime(CLOCK_MONOTONIC_RAW)`) when `perf` is unavailable.
- Security lab (13) must include bounded sandbox rules, an ethics statement, and no real-world targets.
- Deep-dive labs 11–14 are bounded: one main deliverable plus short analysis; whole-class requirement is choose 2 of 4.
- Mini-labs 11–14 are guided, 15–30 minute walkthroughs and do not require a full report.

## 5. Golden pilot requirement

Before Wave 1 scales beyond Unit 2, the first lesson and lab must be completed as the golden pilot:

- Lesson **`u1-l1` — From C to Executable** (with Unit 1.2 `u1-l2` content available if platform testing needs the task bench).
- Lab **`u1-lab` — Toolchain Tour**.

The pilot must be authored, validated against `scripts/verify-college.mjs`, executed in the pinned container, rendered in the new college player, and reviewed by an independent agent before other units are mass-produced. A detailed pilot checklist is in `golden-pilot.md`.

## 6. Authoring checklist

- [ ] Stable IDs match filenames and unit metadata.
- [ ] Reading includes a worked trace and an Under the hood reference.
- [ ] Quiz count 6–10; one unambiguous answer; explanations present; `q`/`quiz` in sync.
- [ ] 2–4 tasks per lesson. Machine tasks have ≥2 tests each, multiple initial states, and goal checks beyond just one register where relevant. Conceptual tasks use a deterministic `choice`/`ordering` response with synchronized `solution` and contain no machine fields or fake tests. All solutions hidden behind reveal.
- [ ] Code uses GAS Intel syntax, `#` comments, and matches `style-guide.md`.
- [ ] No spoilers in lesson reading or starter code.
- [ ] Lab self-check runs in the pinned container and exits 0.
- [ ] Security/ethics note present where relevant.
- [ ] `node scripts/verify-college.mjs` and `node scripts/verify-baseline.mjs` pass.
