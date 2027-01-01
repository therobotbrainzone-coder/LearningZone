export default {
  "id": "asm-w01",
  "kind": "lesson",
  "unit": 1,
  "week": 1,
  "t": "Introduction to Assembly Language",
  "title": "Introduction to Assembly Language",
  "summary": "Meet the CPU's machine-code world: what assembly is, how the fetch-decode-execute cycle works, and how a .s file becomes a running Linux x86-64 program.",
  "objectives": [
    "Define assembly language and machine code and explain how an assembler connects them.",
    "Describe the fetch-decode-execute cycle and track simple register changes through a worked trace.",
    "Trace how a .s file becomes a running Linux x86-64 process using as, ld, and the OS loader.",
    "Read and write minimal GAS Intel-syntax code using .intel_syntax noprefix, # comments, and destination-first operands."
  ],
  "prerequisites": [],
  "reading": [
    {
      "id": "what-is-assembly",
      "title": "What assembly language is",
      "html": "<p>Every program that runs on a modern CPU eventually becomes <strong>machine code</strong>: a sequence of bytes that the processor decodes and executes. Machine code is precise, compact, and hard for people to read. <strong>Assembly language</strong> is the readable text form of those instructions. Each line names an operation and its operands, such as <code>mov rax, 42</code>.</p><p>An <strong>assembler</strong> translates assembly text into machine code. The translation is close to one-to-one: one assembly instruction normally becomes one machine instruction, although directives, labels, and comments are conveniences for the assembler and do not become CPU instructions. One mnemonic can also have several machine-code encodings depending on its operands, so the assembler chooses the exact bytes for you.</p><p>Why learn assembly at all? It lets you see exactly what a compiler, a library, or an operating system does with the CPU: which registers hold which values, why a branch was taken, or what a few lines of C became after compilation. It is also the language of debugging at the lowest level and of understanding how software meets hardware.</p>"
    },
    {
      "id": "fetch-decode-execute",
      "title": "The CPU loop: fetch, decode, execute",
      "type": "worked-trace",
      "html": "<p>The CPU repeats one basic loop for as long as a program runs:</p><ol><li><strong>Fetch</strong> the instruction at the address held in the instruction pointer, <code>rip</code>.</li><li><strong>Decode</strong> the instruction bytes to find out which operation to perform and which registers or memory it uses.</li><li><strong>Execute</strong> the operation. The arithmetic logic unit (ALU) handles arithmetic and logic; the result goes to a register or memory, and <code>rip</code> moves on to the next instruction.</li></ol><p>Registers are small, very fast storage locations built into the CPU. x86-64 has sixteen general-purpose registers, each 64 bits wide. For now you only need to recognize a few names: <code>rax</code> (often used for results), <code>rdi</code>, <code>rsi</code>, and <code>rdx</code> (often used for arguments), and <code>rip</code> (the instruction pointer). Week 2 covers the full register set and the smaller names such as <code>eax</code>.</p><p>Some instructions also update <strong>flags</strong>, individual status bits inside the CPU such as zero or carry. The <code>mov</code> instruction below only copies a value; it does not change flags.</p><p><strong>Worked trace.</strong> Suppose the program is these two instructions and the CPU starts with <code>rax = 0</code> and <code>rdi = 0</code>:</p><pre><code>mov rax, 42\nmov rdi, 7</code></pre><table><thead><tr><th>Step</th><th>Instruction fetched</th><th>Action</th><th>Result</th></tr></thead><tbody><tr><td>1</td><td><code>mov rax, 42</code></td><td>Copy the immediate value 42 into <code>rax</code></td><td><code>rax = 42</code>, <code>rdi = 0</code>; <code>rip</code> points at the next instruction</td></tr><tr><td>2</td><td><code>mov rdi, 7</code></td><td>Copy 7 into <code>rdi</code></td><td><code>rax = 42</code>, <code>rdi = 7</code>; <code>rip</code> moves on</td></tr></tbody></table><p>That is the whole rhythm: fetch one instruction, work out what it means, do it, then fetch the next. Later lessons add arithmetic, comparisons, branches, and calls, but every one of them rides on this same loop.</p>"
    },
    {
      "id": "source-to-running-program",
      "title": "From text file to running program",
      "type": "worked-trace",
      "html": "<p>A pure assembly program on Linux goes through a short toolchain. The Week 1 lab uses these exact steps:</p><table><thead><tr><th>Step</th><th>Command</th><th>What it produces</th></tr></thead><tbody><tr><td>Write source</td><td><code>hello.s</code></td><td>Readable GAS Intel-syntax assembly text</td></tr><tr><td>Assemble</td><td><code>as --64 hello.s -o hello.o</code></td><td>A relocatable ELF object file containing machine code and symbol information</td></tr><tr><td>Link</td><td><code>ld -o hello hello.o</code></td><td>An ELF executable with resolved addresses and an entry point</td></tr><tr><td>Run</td><td><code>./hello</code></td><td>The OS loader maps the executable into memory and jumps to the entry point, <code>_start</code>; the CPU begins fetching instructions</td></tr></tbody></table><p>Each tool has its own job and its own error messages. The <strong>assembler</strong> (<code>as</code>) complains about bad syntax, unknown instructions, or malformed operands. The <strong>linker</strong> (<code>ld</code>) complains about missing or duplicate symbols (names that must be connected). Keeping those stages separate makes a failure easier to locate: a typo in an instruction is an assembler error, while a misspelled label that nothing defines is a linker error.</p><p>Where does a compiler fit? A compiler such as GCC translates a higher-level language like C into assembly. For the C file <code>return42.c</code>, <code>gcc -masm=intel -O0 -S return42.c</code> stops after that translation and leaves you a <code>.s</code> file. The <code>gcc</code> driver can then run the assembler and linker for you. In this course you write the <code>.s</code> yourself, and in the first lab you call <code>as</code> and <code>ld</code> directly so you can see each artifact separately.</p>"
    },
    {
      "id": "first-gas-intel",
      "title": "Reading your first GAS Intel lines",
      "html": "<p>Here is a complete, tiny GAS Intel-syntax function:</p><pre><code>.intel_syntax noprefix\n.text\n.globl main\nmain:\n    mov eax, 42     # put 42 into the 32-bit register eax\n    ret             # return to the code that called main</code></pre><p>Read it line by line:</p><ul><li><code>.intel_syntax noprefix</code> tells GNU <code>as</code> to use Intel syntax and to write register names without a <code>%</code> prefix. Without this directive GAS defaults to AT&amp;T syntax, where the same idea looks like <code>movl $42, %eax</code>.</li><li>Lines beginning with a dot are <strong>assembler directives</strong>. They are instructions to the assembler, not CPU instructions: <code>.text</code> says to put the following code in the executable code section, and <code>.globl main</code> makes the label <code>main</code> visible to the linker and other files.</li><li>A <strong>label</strong> is a name for a location in the program. <code>main:</code> marks where this function starts. Labels end with a colon.</li><li><code>mov eax, 42</code> is an instruction. In Intel syntax the <strong>destination comes first</strong>, then the source: copy the value 42 into <code>eax</code>. An immediate is a constant written directly in the instruction, like <code>42</code>.</li><li>A <code>#</code> begins a comment that runs to the end of the line. Comments are for people; the assembler ignores them. Use <code>#</code>, not <code>;</code>, in GAS Intel source.</li><li><code>ret</code> returns control to the code that called this function.</li></ul><p>Why does this example say <code>main</code> and <code>ret</code>, while the lab program says <code>_start</code> and ends with <code>syscall</code>? A program linked with the C runtime (for example with <code>gcc</code>) starts at the runtime's <code>_start</code>, which eventually calls <code>main</code>; when <code>main</code> returns, the runtime exits the process. A program linked directly with <code>ld</code> has no C runtime, so the linker is told that <code>_start</code> is the entry point and the program must ask the operating system to exit itself. Both are just labels; the name <code>_start</code> has special meaning to the linker and loader.</p><p>Notice that the example uses <code>eax</code> while the earlier trace used <code>rax</code>. They are different-width views of the same register. That detail matters, and Week 2 is devoted to it; for this week, simply read <code>mov destination, source</code> and follow which register each line writes.</p>"
    },
    {
      "id": "read-hello-s",
      "title": "A guided read of the Week 1 lab's hello.s",
      "type": "worked-trace",
      "html": "<p>Here is the complete program from the Week 1 lab, <code>asm-w01-lab</code>:</p><pre><code>.intel_syntax noprefix\n\n.section .data\nmsg:  .ascii \"Hello, World!\\n\"\nlen = . - msg\n\n.section .text\n.globl _start\n_start:\n    # write(1, msg, len)\n    mov rax, 1\n    mov rdi, 1\n    lea rsi, [rip + msg]\n    mov rdx, len\n    syscall\n\n    # exit(0)\n    mov rax, 60\n    xor rdi, rdi\n    syscall\n\n.section .note.GNU-stack,\"\",@progbits</code></pre><p>At this point you are not expected to master every instruction. Read it as a map of what to notice in the lab:</p><ul><li><strong>Directives:</strong> <code>.intel_syntax noprefix</code> selects syntax; <code>.section .data</code> switches to initialized data; <code>.section .text</code> switches to code; <code>.section .note.GNU-stack,\"\",@progbits</code> is a marker that tells the linker the stack does not need to be executable. Toolchains expect it, and the lab includes it so the build is clean.</li><li><strong>Data:</strong> <code>msg:</code> labels the bytes produced by <code>.ascii</code>. The value <code>len = . - msg</code> is a constant: the current location (the dot) minus the start of <code>msg</code>, which equals the 14 bytes of <code>Hello, World!</code> plus the newline.</li><li><strong>Entry point:</strong> <code>.globl _start</code> exports the label <code>_start</code>. The linker records it as the executable's entry point, so that is where the loader jumps.</li><li><strong>First system call (write):</strong> the <code>mov</code> and <code>lea</code> lines load arguments, then <code>syscall</code> asks the Linux kernel for a service. Register <code>rax</code> chooses the service (1 = write), <code>rdi</code> is the file descriptor (1 = standard output), <code>rsi</code> is the address of the bytes, and <code>rdx</code> is how many bytes to write. <code>lea rsi, [rip + msg]</code> computes that address; treat <code>lea</code> as \"load the address\" for now.</li><li><strong>Second system call (exit):</strong> <code>mov rax, 60</code> selects exit, <code>xor rdi, rdi</code> sets the exit status to 0 (a register XORed with itself becomes zero), and <code>syscall</code> ends the process.</li></ul><p><strong>Worked trace of the first two instructions.</strong> In the lab you will stop at <code>_start</code> in GDB and step one instruction at a time. Starting from whatever values the registers happen to hold, watch only these two lines:</p><table><thead><tr><th>Instruction</th><th>rax before</th><th>rax after</th><th>rdi before</th><th>rdi after</th><th>Why it matters</th></tr></thead><tbody><tr><td><code>mov rax, 1</code></td><td>some old value</td><td>1</td><td>some old value</td><td>unchanged</td><td><code>rax</code> selects system call 1: write</td></tr><tr><td><code>mov rdi, 1</code></td><td>1</td><td>1</td><td>some old value</td><td>1</td><td><code>rdi</code> selects standard output</td></tr></tbody></table><p>You do not need to memorize the numbers 1 and 60 or the argument registers yet. Week 15 returns to system calls; for now, notice how each <code>mov</code> updates exactly one register, the lines run in order, and labels and comments help you keep track of where you are.</p>"
    }
  ],
  "compilerCorner": {
    "title": "What the C compiler produces for the same idea",
    "language": "asm",
    "code": "# gcc -masm=intel -O0 -S return42.c -o return42.s\n.intel_syntax noprefix\n.text\n.globl main\n.type main, @function\nmain:\n    push rbp\n    mov rbp, rsp\n    mov eax, 42\n    pop rbp\n    ret\n",
    "notes": "<p>This is representative GCC output for <code>int main(void) { return 42; }</code> on x86-64 Linux. <code>-S</code> stops after compilation and leaves assembly text; <code>-masm=intel</code> asks for Intel syntax; <code>-O0</code> turns off optimization so the mapping between C and assembly stays easy to follow. The <code>push</code>, <code>mov rbp</code>, and <code>pop</code> lines are the compiler's function bookkeeping (stack frames, Week 12). The actual work is <code>mov eax, 42</code>, which places the return value in the register the caller reads.</p>"
  },
  "pitfalls": [
    {
      "wrong": "Assembly language and machine code are the same thing.",
      "right": "Assembly is readable text; the assembler translates it into machine-code bytes that the CPU executes."
    },
    {
      "wrong": "mov rax, rbx copies rax into rbx.",
      "right": "Intel syntax puts the destination first, so mov rax, rbx overwrites rax with a copy of rbx."
    },
    {
      "wrong": "%rax and $42 work in GAS Intel code.",
      "right": "With .intel_syntax noprefix, write rax and 42; % and $ belong to AT&T syntax."
    },
    {
      "wrong": "The assembler runs the program.",
      "right": "as only produces an object file. ld links it into an executable, and the OS loader starts it."
    },
    {
      "wrong": "main is where every Linux program starts.",
      "right": "_start is the loader's entry point in a directly linked program; main is called later by the C runtime or by your own code."
    }
  ],
  "labIds": ["asm-w01-lab"],
  "q": [
    ["What does an assembler such as GNU as do?", ["Runs the program on the CPU", "Translates assembly source into machine code in an object file", "Expands C headers and macros", "Combines several object files into an executable"], 1, "The assembler turns mnemonics and operands into machine code and writes a relocatable object file (.o). Running is the CPU's job; ld combines object files."],
    ["In GAS Intel syntax, what does mov rax, 42 do?", ["Copies the value in rax into the constant 42", "Adds 42 to rax", "Compares rax with 42", "Copies 42 into rax"], 3, "Intel syntax is destination first: mov destination, source. mov rax, 42 copies 42 into rax and does not change flags."],
    ["Which directive makes GNU as use Intel syntax without % register prefixes?", [".att_syntax prefix", ".intel_syntax noprefix", ".intel_syntax prefix", ".syntax intel"], 1, ".intel_syntax noprefix selects Intel syntax with bare register names; the default is AT&T syntax, which uses % prefixes."],
    ["Which character starts a comment in GAS Intel-syntax source?", ["#", ";", "//", "--"], 0, "# starts a comment that runs to the end of the line. GAS Intel does not treat ; as a comment."],
    ["In the fetch-decode-execute cycle, what happens during the decode step?", ["The CPU works out which operation and operands the fetched bytes describe", "The CPU writes the result to a file", "The linker resolves symbol addresses", "The OS loader maps the executable into memory"], 0, "Fetch reads the instruction at rip; decode interprets the bytes; execute performs the operation and advances rip."],
    ["What is the linker's job in the Week 1 lab?", ["It turns hello.s into hello.o", "It prints the program's output", "It combines hello.o and symbols into the executable hello", "It loads the executable into memory at run time"], 2, "ld combines object files, resolves symbol addresses, and records the entry point. The assembler makes the object file; the OS loader runs the executable."],
    ["In the Week 1 lab executable hello, which label is the entry point the loader jumps to?", ["main", "_start", "msg", "len"], 1, "The lab links directly with ld and exports _start. main is the function a C runtime normally calls; msg and len are data."],
    ["In a C build, which stage produces the assembly (.s) file?", ["The assembler (as)", "The linker (ld)", "The loader", "The compiler (for example gcc -S)"], 3, "The compiler translates C into assembly; the assembler turns that assembly into an object file; the linker builds the executable; the loader starts it."]
  ],
  "quiz": [
    {
      "id": "asm-w01-q0",
      "prompt": "What does an assembler such as GNU as do?",
      "options": ["Runs the program on the CPU", "Translates assembly source into machine code in an object file", "Expands C headers and macros", "Combines several object files into an executable"],
      "answer": 1,
      "explanation": "The assembler turns mnemonics and operands into machine code and writes a relocatable object file (.o). Running is the CPU's job; ld combines object files."
    },
    {
      "id": "asm-w01-q1",
      "prompt": "In GAS Intel syntax, what does mov rax, 42 do?",
      "options": ["Copies the value in rax into the constant 42", "Adds 42 to rax", "Compares rax with 42", "Copies 42 into rax"],
      "answer": 3,
      "explanation": "Intel syntax is destination first: mov destination, source. mov rax, 42 copies 42 into rax and does not change flags."
    },
    {
      "id": "asm-w01-q2",
      "prompt": "Which directive makes GNU as use Intel syntax without % register prefixes?",
      "options": [".att_syntax prefix", ".intel_syntax noprefix", ".intel_syntax prefix", ".syntax intel"],
      "answer": 1,
      "explanation": ".intel_syntax noprefix selects Intel syntax with bare register names; the default is AT&T syntax, which uses % prefixes."
    },
    {
      "id": "asm-w01-q3",
      "prompt": "Which character starts a comment in GAS Intel-syntax source?",
      "options": ["#", ";", "//", "--"],
      "answer": 0,
      "explanation": "# starts a comment that runs to the end of the line. GAS Intel does not treat ; as a comment."
    },
    {
      "id": "asm-w01-q4",
      "prompt": "In the fetch-decode-execute cycle, what happens during the decode step?",
      "options": ["The CPU works out which operation and operands the fetched bytes describe", "The CPU writes the result to a file", "The linker resolves symbol addresses", "The OS loader maps the executable into memory"],
      "answer": 0,
      "explanation": "Fetch reads the instruction at rip; decode interprets the bytes; execute performs the operation and advances rip."
    },
    {
      "id": "asm-w01-q5",
      "prompt": "What is the linker's job in the Week 1 lab?",
      "options": ["It turns hello.s into hello.o", "It prints the program's output", "It combines hello.o and symbols into the executable hello", "It loads the executable into memory at run time"],
      "answer": 2,
      "explanation": "ld combines object files, resolves symbol addresses, and records the entry point. The assembler makes the object file; the OS loader runs the executable."
    },
    {
      "id": "asm-w01-q6",
      "prompt": "In the Week 1 lab executable hello, which label is the entry point the loader jumps to?",
      "options": ["main", "_start", "msg", "len"],
      "answer": 1,
      "explanation": "The lab links directly with ld and exports _start. main is the function a C runtime normally calls; msg and len are data."
    },
    {
      "id": "asm-w01-q7",
      "prompt": "In a C build, which stage produces the assembly (.s) file?",
      "options": ["The assembler (as)", "The linker (ld)", "The loader", "The compiler (for example gcc -S)"],
      "answer": 3,
      "explanation": "The compiler translates C into assembly; the assembler turns that assembly into an object file; the linker builds the executable; the loader starts it."
    }
  ],
  "tasks": [
    {
      "id": "asm-w01-t1",
      "kind": "guided",
      "bench": "machine",
      "prompt": "Write one instruction that puts 42 into rax without changing any flags or other registers. Use the mov instruction.",
      "starter": "# Put 42 into rax with mov\n",
      "initial": {
        "registers": { "rax": 0, "rbx": 7 },
        "flags": { "ZF": true, "SF": false, "CF": true, "OF": false },
        "memory": []
      },
      "allow": ["mov"],
      "require": ["mov"],
      "tests": [
        {
          "id": "asm-w01-t1-c1",
          "name": "loads 42 into rax and preserves rbx and flags",
          "setup": {},
          "expect": {
            "registers": { "rax": 42, "rbx": 7 },
            "flags": { "ZF": true, "SF": false, "CF": true, "OF": false },
            "stackBalanced": true,
            "clobbers": [],
            "output": null,
            "error": null
          }
        },
        {
          "id": "asm-w01-t1-c2",
          "name": "works from a different starting state",
          "setup": {
            "registers": { "rax": 9, "rbx": 255, "rcx": 3 },
            "flags": { "ZF": false, "SF": true, "CF": false, "OF": true }
          },
          "expect": {
            "registers": { "rax": 42, "rbx": 255, "rcx": 3 },
            "flags": { "ZF": false, "SF": true, "CF": false, "OF": true },
            "stackBalanced": true,
            "clobbers": [],
            "output": null,
            "error": null
          }
        }
      ],
      "solution": "mov rax, 42",
      "explanation": "Intel syntax writes the destination first. An immediate mov overwrites rax with 42 and leaves RFLAGS unchanged."
    },
    {
      "id": "asm-w01-t2",
      "kind": "fix",
      "bench": "machine",
      "prompt": "This program is supposed to put 42 into rax, but the operands are backwards and the assembler rejects it. Fix the mov instruction so it assembles and stores 42 in rax.",
      "starter": "# The operands are backwards: fix the mov instruction.\nmov 42, rax\n",
      "initial": {
        "registers": { "rax": 0, "rbx": 5 },
        "flags": { "ZF": false, "SF": false, "CF": false, "OF": false },
        "memory": []
      },
      "allow": ["mov"],
      "require": ["mov"],
      "tests": [
        {
          "id": "asm-w01-t2-c1",
          "name": "assembles and stores 42 in rax",
          "setup": {},
          "expect": {
            "registers": { "rax": 42, "rbx": 5 },
            "flags": { "ZF": false, "SF": false, "CF": false, "OF": false },
            "stackBalanced": true,
            "clobbers": [],
            "output": null,
            "error": null
          }
        },
        {
          "id": "asm-w01-t2-c2",
          "name": "preserves other registers and flags from a different start",
          "setup": {
            "registers": { "rax": 7, "rbx": 99, "rdx": 12 },
            "flags": { "ZF": true, "SF": true, "CF": true, "OF": false }
          },
          "expect": {
            "registers": { "rax": 42, "rbx": 99, "rdx": 12 },
            "flags": { "ZF": true, "SF": true, "CF": true, "OF": false },
            "stackBalanced": true,
            "clobbers": [],
            "output": null,
            "error": null
          }
        }
      ],
      "solution": "mov rax, 42",
      "explanation": "Intel syntax is destination first: the register being written comes before the value being copied. Writing mov 42, rax tries to use an immediate as a destination, which the assembler rejects."
    },
    {
      "id": "asm-w01-t3",
      "kind": "scratch",
      "bench": "conceptual",
      "prompt": "Order the steps that turn the Week 1 lab's hello.s into a running program.",
      "response": {
        "kind": "ordering",
        "items": [
          "The CPU fetches and executes instructions starting at _start",
          "GNU as assembles hello.s into the object file hello.o",
          "The OS loader maps hello into memory and jumps to _start",
          "You write hello.s with .intel_syntax noprefix, labels, and instructions",
          "The linker ld combines hello.o into the executable hello"
        ],
        "answer": [3, 1, 4, 2, 0]
      },
      "solution": [
        "You write hello.s with .intel_syntax noprefix, labels, and instructions",
        "GNU as assembles hello.s into the object file hello.o",
        "The linker ld combines hello.o into the executable hello",
        "The OS loader maps hello into memory and jumps to _start",
        "The CPU fetches and executes instructions starting at _start"
      ],
      "explanation": "Assembly text is written first, then assembled into an object file, linked into an executable, loaded into memory, and finally executed by the CPU."
    }
  ],
  "goingDeeper": [
    "Intel 64 and IA-32 Architectures Software Developer's Manual, Volume 1, Chapter 3 (Basic Execution Environment)",
    "GNU Assembler (GNU Binutils) manual, Intel Syntax section",
    "Computer Systems: A Programmer's Perspective (Bryant and O'Hallaron), Chapter 1 overview of compilation and hardware organization"
  ]
};
