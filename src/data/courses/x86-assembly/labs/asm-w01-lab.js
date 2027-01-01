export default {
  id: "asm-w01-lab",
  kind: "lab",
  unit: 1,
  week: 1,
  tier: "core",
  title: "First Assembly Program",
  timeEstimate: "60-90 min",
  objectives: [
    "Write a minimal x86-64 program in GAS Intel syntax using .intel_syntax noprefix and # comments.",
    "Assemble with as --64, link with ld, and run the program in the pinned Linux container.",
    "Trace the program in GDB and explain the roles of _start, mov, lea, and syscall at an introductory level."
  ],
  prerequisites: ["asm-w01"],
  softGate: {
    recommendedLessons: ["asm-w01"],
    warning: "The first lab is easiest after Week 1 lesson asm-w01; the lab remains open now."
  },
  container: {
    image: "learningzone/x86-lab:bookworm-20250630",
    workdir: "/workspace/labs/asm-w01-lab",
    flags: ["-masm=intel", "-O0", "-g", "--64"],
    tools: ["gcc", "as", "ld", "objdump", "readelf", "gdb", "file"]
  },
  setup: [
    "mkdir -p /workspace/labs/asm-w01-lab && cd /workspace/labs/asm-w01-lab",
    "chmod +x selfcheck.sh"
  ],
  starterFiles: [
    {
      path: "hello.s",
      content: ".intel_syntax noprefix\n\n.section .data\nmsg:  .ascii \"Hello, World!\\n\"\nlen = . - msg\n\n.section .text\n.globl _start\n_start:\n    # write(1, msg, len)\n    mov rax, 1\n    mov rdi, 1\n    lea rsi, [rip + msg]\n    mov rdx, len\n    syscall\n\n    # exit(0)\n    mov rax, 60\n    xor rdi, rdi\n    syscall\n\n.section .note.GNU-stack,\"\",@progbits\n"
    },
    {
      path: "selfcheck.sh",
      content: "#!/usr/bin/env bash\nset -euo pipefail\n\ngrep -qF '.intel_syntax noprefix' hello.s\ngrep -qF '# write(1, msg, len)' hello.s\nif grep -Eq '%[a-z][a-z0-9]*' hello.s; then\n  echo 'FAIL: student code must not use AT&T % register prefixes'\n  exit 1\nfi\n\nas --64 hello.s -o hello.o\nld -o hello hello.o\n\ntest -x ./hello\noutput=\"$(./hello)\"\ntest \"$output\" = 'Hello, World!'\nobjdump -d -M intel hello | grep -q 'syscall'\n\nfile hello | grep -q 'ELF 64-bit'\nreadelf -h hello | grep -q 'Entry point address'\n\necho 'PASS: First Assembly Program'\n"
    }
  ],
  steps: [
    {
      id: "asm-w01-lab-s1",
      title: "Inspect the starter source",
      instructions: "Read hello.s and identify the GAS directives, the .data message, the _start label, and the two Linux syscalls. Notice that student code uses destination-first Intel operands and # comments.",
      commands: ["cd /workspace/labs/asm-w01-lab", "cat hello.s"],
      expectedObservations: [
        "The file starts with .intel_syntax noprefix.",
        "msg lives in .data and is referenced with lea rsi, [rip + msg].",
        "Two syscall instructions request write (rax = 1) and exit (rax = 60)."
      ],
      deliverable: "In one sentence, state what the first syscall writes and where rax, rdi, rsi, and rdx point."
    },
    {
      id: "asm-w01-lab-s2",
      title: "Assemble to an object file",
      instructions: "Assemble hello.s with GNU as using the 64-bit target flag. Confirm that hello.o is created and that the assembler exits without errors.",
      commands: ["as --64 hello.s -o hello.o", "file hello.o"],
      expectedObservations: [
        "as exits silently with status 0.",
        "file reports an ELF 64-bit relocatable object file."
      ],
      deliverable: "Record the exact command and the file description for hello.o."
    },
    {
      id: "asm-w01-lab-s3",
      title: "Link the executable",
      instructions: "Link hello.o with ld to produce the ELF64 executable hello. Inspect its entry point with readelf.",
      commands: ["ld -o hello hello.o", "file hello", "readelf -h hello | grep 'Entry point address'"],
      expectedObservations: [
        "ld exits with status 0 and creates ./hello.",
        "file reports an ELF 64-bit LSB executable.",
        "readelf -h prints an Entry point address for _start."
      ],
      deliverable: "Record the entry point address and the exact ld command."
    },
    {
      id: "asm-w01-lab-s4",
      title: "Run the program",
      instructions: "Run the linked program and verify its output. Then check the exit status with echo $?.",
      commands: ["./hello", "echo $?"],
      expectedObservations: [
        "The program prints Hello, World! followed by a newline.",
        "The exit status is 0."
      ],
      deliverable: "Paste the printed output and exit status."
    },
    {
      id: "asm-w01-lab-s5",
      title: "Trace in GDB",
      instructions: "Break at _start and inspect the registers before and after the first two instructions. Use stepi to advance one instruction at a time.",
      commands: ["gdb -q ./hello", "(gdb) break _start", "(gdb) run", "(gdb) info registers rax rdi rsi rdx", "(gdb) stepi", "(gdb) stepi", "(gdb) info registers rax rdi"],
      expectedObservations: [
        "GDB stops at _start before the first mov executes.",
        "After stepping two instructions, rax holds 1 and rdi holds 1 for the write syscall."
      ],
      deliverable: "Record the register values at the _start breakpoint and after the first two stepi commands."
    },
    {
      id: "asm-w01-lab-s6",
      title: "Run the self-check",
      instructions: "Run the provided self-check script inside the pinned container. If Docker/WSL and the GNU toolchain are unavailable on the host, record the check as BLOCKED and do not claim it passed.",
      commands: ["./selfcheck.sh"],
      expectedObservations: [
        "selfcheck.sh exits with status 0 and prints PASS: First Assembly Program."
      ],
      deliverable: "Paste the exact self-check output, or record BLOCKED with the missing host tool."
    }
  ],
  selfCheck: {
    command: "./selfcheck.sh",
    checks: [
      { id: "asm-w01-lab-c1", description: "hello.s uses .intel_syntax noprefix and avoids AT&T % register prefixes", weight: 1 },
      { id: "asm-w01-lab-c2", description: "hello.s assembles cleanly with as --64 into hello.o", weight: 1 },
      { id: "asm-w01-lab-c3", description: "hello links with ld and prints Hello, World! with exit status 0", weight: 1 },
      { id: "asm-w01-lab-c4", description: "objdump/readelf confirm ELF64 metadata and syscall instructions", weight: 1 }
    ],
    expectedOutput: "PASS: First Assembly Program"
  },
  deliverables: [
    "hello.s, hello.o, and hello in /workspace/labs/asm-w01-lab",
    "Brief explanation of rax, rdi, rsi, and rdx for the write syscall",
    "GDB observations for _start and after the first two instructions",
    "Self-check output (or an explicit BLOCKED status if the pinned container/toolchain is unavailable on the host)"
  ],
  rubric: [
    {
      criterion: "GAS Intel syntax and source correctness",
      weight: 25,
      levels: {
        0: "source missing or not valid GAS Intel syntax",
        1: "source assembles only after major corrections",
        2: "source assembles with minor syntax or comment issues",
        3: "source uses correct directives, labels, and destination-first operands",
        4: "source is clean, well-commented, and explains the chosen directives and operands"
      }
    },
    {
      criterion: "Assemble, link, and run",
      weight: 25,
      levels: {
        0: "does not assemble or link",
        1: "assembles/link fails or program does not run",
        2: "runs but with wrong output, exit status, or missing artifact",
        3: "assembles, links, runs, and prints the expected output",
        4: "reproduces the build from scratch and explains each toolchain step"
      }
    },
    {
      criterion: "Low-level understanding and GDB trace",
      weight: 25,
      levels: {
        0: "no trace or explanation provided",
        1: "trace missing or register roles mostly incorrect",
        2: "trace has some correct values but incomplete explanation",
        3: "GDB observations and syscall register roles are correct",
        4: "explains how syscall arguments map to registers and predicts each step accurately"
      }
    },
    {
      criterion: "Self-check and reproducibility",
      weight: 25,
      levels: {
        0: "self-check missing or claimed without evidence",
        1: "self-check fails or output is not reproducible",
        2: "self-check summary incomplete or host assumptions leak in",
        3: "self-check passes in the pinned container with recorded output",
        4: "self-check passes with clean artifacts and a clear note of any host-blocked checks"
      }
    }
  ],
  stretch: "Modify the program to print your name instead of Hello, World!, then use GDB to set a breakpoint at _start and inspect the message bytes in memory with x/14cb &msg."
};
