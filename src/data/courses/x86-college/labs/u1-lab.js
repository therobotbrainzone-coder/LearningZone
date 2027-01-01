export default {
  id: "u1-lab",
  kind: "lab",
  unit: 1,
  tier: "core",
  title: "Toolchain Tour",
  timeEstimate: "60-90 min",
  objectives: [
    "Compile C to Intel-syntax assembly and assemble a minimal GAS Intel program.",
    "Inspect ELF headers, sections, and symbols with readelf and objdump.",
    "Set a breakpoint and inspect registers in GDB."
  ],
  prerequisites: ["u1-l1", "u1-l2"],
  softGate: {
    recommendedLessons: ["u1-l1", "u1-l2"],
    warning: "You can open this lab now, but the tour is easier after lessons 1.1 and 1.2."
  },
  container: {
    image: "learningzone/x86-lab:bookworm-20250630",
    workdir: "/workspace/labs/u1-lab",
    flags: ["-masm=intel", "-O0", "-g", "--64"],
    tools: ["gcc", "as", "ld", "objdump", "readelf", "gdb", "file"]
  },
  setup: ["mkdir -p /workspace/labs/u1-lab && cd /workspace/labs/u1-lab"],
  starterFiles: [
    {
      path: "hello.c",
      content: "#include <stdio.h>\n\nint main(void) {\n    puts(\"hello from lab 1\");\n    return 0;\n}\n"
    },
    {
      path: "minimal.s",
      content: ".intel_syntax noprefix\n.text\n.globl _start\n_start:\n    mov rax, 60\n    xor rdi, rdi\n    syscall\n.section .note.GNU-stack,\"\",@progbits\n"
    },
    {
      path: "selfcheck.sh",
      content: "#!/usr/bin/env bash\nset -euo pipefail\n\ngcc -masm=intel -O0 -g -S hello.c -o hello.s\ngrep -qF '.intel_syntax noprefix' hello.s\n\ngcc -O0 -g hello.c -o hello\ntest \"$(./hello)\" = 'hello from lab 1'\n\nas --64 minimal.s -o minimal.o\nld minimal.o -o minimal\nset +e\n./minimal\nstatus=$?\nset -e\ntest \"$status\" -eq 0\n\nreadelf -h minimal | grep -q 'Entry point address'\nreadelf -S minimal | grep -q '\\.text'\nobjdump -d -M intel minimal | grep -qi 'syscall'\n\ngdb -q -batch -ex 'break _start' -ex 'run' -ex 'info registers rax' ./minimal | grep -q '_start'\n\necho 'PASS: Toolchain Tour self-check'\n"
    }
  ],
  steps: [
    {
      id: "u1-lab-s1",
      title: "Inspect the compiler output",
      instructions: "Compile hello.c with -masm=intel -O0 -S and confirm the Intel-syntax directive and main symbol.",
      commands: ["gcc -masm=intel -O0 -g -S hello.c -o hello.s", "grep -n 'intel_syntax\\|main' hello.s"],
      expectedObservations: ["hello.s begins with .intel_syntax noprefix", "hello.s defines the main symbol and calls puts"],
      deliverable: "Note the destination-first operand order in one mov instruction from hello.s."
    },
    {
      id: "u1-lab-s2",
      title: "Assemble and link a minimal program",
      instructions: "Assemble minimal.s with as --64, link with ld, run it, and record the exit status.",
      commands: ["as --64 minimal.s -o minimal.o", "ld minimal.o -o minimal", "./minimal; echo $?", "file minimal"],
      expectedObservations: ["minimal is a 64-bit ELF executable", "minimal exits with status 0"],
      deliverable: "Record the exit status and the three syscalls-related lines in minimal.s."
    },
    {
      id: "u1-lab-s3",
      title: "Inspect ELF headers, sections, and disassembly",
      instructions: "Use readelf and objdump to record the entry point, section names, and the _start disassembly.",
      commands: ["readelf -h minimal", "readelf -S -s minimal", "objdump -d -M intel minimal"],
      expectedObservations: ["readelf -h reports an entry point address", ".text appears in the section table", "objdump shows mov rax, 0x3c and syscall in _start"],
      deliverable: "Write down the entry point address shown by readelf -h and the .text section size."
    },
    {
      id: "u1-lab-s4",
      title: "Step through with GDB",
      instructions: "Break at _start, run, and inspect rax before and after stepping the first two instructions.",
      commands: ["gdb -q ./minimal", "(gdb) break _start", "(gdb) run", "(gdb) info registers rax", "(gdb) stepi", "(gdb) stepi"],
      expectedObservations: ["GDB stops at _start", "rax holds 0x3c before the syscall"],
      deliverable: "Record the rax value observed at the _start breakpoint."
    },
    {
      id: "u1-lab-s5",
      title: "Run the self-check",
      instructions: "Run the provided self-check script from the lab directory.",
      commands: ["chmod +x selfcheck.sh", "./selfcheck.sh"],
      expectedObservations: ["selfcheck.sh exits 0 and prints PASS: Toolchain Tour self-check"],
      deliverable: "Paste the exact self-check output."
    }
  ],
  selfCheck: {
    command: "./selfcheck.sh",
    checks: [
      { id: "u1-lab-c1", description: "hello.c compiles to Intel-syntax assembly and prints the expected line", weight: 1 },
      { id: "u1-lab-c2", description: "minimal.s assembles, links, and exits with status 0", weight: 1 },
      { id: "u1-lab-c3", description: "readelf and objdump confirm ELF sections, symbols, and _start instructions", weight: 1 },
      { id: "u1-lab-c4", description: "GDB batch check stops at _start and inspects rax", weight: 1 }
    ],
    expectedOutput: "PASS: Toolchain Tour self-check"
  },
  deliverables: [
    "hello.c, hello.s, minimal.s, minimal.o, and minimal in /workspace/labs/u1-lab",
    "Answers to the observation questions",
    "Self-check output (exit code 0, PASS line)"
  ],
  rubric: [
    {
      criterion: "Builds and runs in pinned container",
      weight: 25,
      levels: {
        0: "does not build or run",
        1: "builds/runs only with substantial help",
        2: "builds and runs with minor help or missing flags",
        3: "builds and runs cleanly with the stated flags",
        4: "builds cleanly, reproducibly, and explains the flags and steps"
      }
    },
    {
      criterion: "Correctness of artifacts and self-check",
      weight: 25,
      levels: {
        0: "self-check fails or output is missing",
        1: "self-check passes partially with wrong output or exit status",
        2: "self-check passes but observations are incomplete",
        3: "self-check passes with all required artifacts",
        4: "self-check passes and artifacts are verified independently"
      }
    },
    {
      criterion: "Low-level understanding",
      weight: 25,
      levels: {
        0: "no observation answers",
        1: "answers are mostly incorrect",
        2: "some correct answers on ELF, symbols, or registers",
        3: "all observation answers are correct",
        4: "answers explain section roles, entry point, and syscall behavior accurately"
      }
    },
    {
      criterion: "Reproducibility and cleanup",
      weight: 25,
      levels: {
        0: "commands are not reproducible",
        1: "reproducible only with host-specific paths",
        2: "mostly reproducible with minor path assumptions",
        3: "commands and expected outputs match cleanly in the container",
        4: "clean workspace, exact flags documented, no host-specific assumptions"
      }
    }
  ],
  stretch: ["Inspect hello.o with readelf -r to locate relocations before linking.", "Compare objdump -d -M att and -M intel for _start."],
  ethics: null
};
