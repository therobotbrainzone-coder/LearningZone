export default {
  id: "u1-l1",
  kind: "lesson",
  unit: 1,
  t: "From C to Executable",
  title: "From C to Executable",
  summary: "Trace a C file through preprocessing, compilation, assembly, linking, and loading, and learn to inspect each artifact.",
  objectives: [
    "Trace the stages from C source to a running x86-64 process.",
    "Use gcc -masm=intel -O0 -S, as --64, objdump, readelf, and GDB to inspect each artifact.",
    "Identify ELF sections, symbols, and the entry point of a program."
  ],
  prerequisites: ["intro-equivalent"],
  reading: [
    {
      id: "pipeline",
      title: "From source to process",
      type: "worked-trace",
      html: "<p>A C file becomes a running program through <strong>preprocess → compile → assemble → link → load</strong>. The preprocessor expands headers and macros; the compiler emits architecture-specific assembly; the assembler turns that assembly into a relocatable object file (<code>.o</code>); the linker resolves symbols and combines objects into an executable; the OS loader maps the executable and transfers control to its entry point.</p><p>Worked trace for <code>add.c</code> containing <code>int add(int a, int b) { return a + b; }</code>:</p><table><thead><tr><th>Stage</th><th>Command</th><th>Artifact / state</th></tr></thead><tbody><tr><td>Preprocess</td><td><code>gcc -E add.c -o add.i</code></td><td>Expanded C source, no macros left</td></tr><tr><td>Compile</td><td><code>gcc -masm=intel -O0 -S add.c -o add.s</code></td><td>Intel-syntax assembly; <code>add</code> symbol visible</td></tr><tr><td>Assemble</td><td><code>as --64 add.s -o add.o</code></td><td>Relocatable ELF object; <code>eax = edi + esi</code> encoded as bytes</td></tr><tr><td>Link</td><td><code>gcc -O0 -g add.o main.o -o addprog</code></td><td>Executable ELF with resolved entry point</td></tr><tr><td>Load</td><td><code>./addprog</code></td><td>Loader maps segments; CPU starts at <code>_start</code></td></tr></tbody></table><p>At the assembly step, the source fragment <code>lea eax, [rdi + rsi]</code> computes the sum of the two 32-bit arguments without changing flags. After assembly, that line is machine bytes in the <code>.text</code> section; after linking, the symbol <code>add</code> has a concrete virtual address.</p>"
    },
    {
      id: "under-the-hood",
      title: "Under the hood: ELF sections and symbols",
      type: "under-the-hood",
      html: "<p>An ELF file contains headers, section headers, and a symbol table. <code>readelf -h</code> reports the ELF class (64-bit), machine (x86-64), and entry point. <code>readelf -S</code> lists sections such as <code>.text</code> (instructions), <code>.rodata</code> (read-only constants), <code>.data</code> (initialized writable data), <code>.bss</code> (zero-initialized data), and <code>.symtab</code> (symbols). An object file can contain undefined symbols such as <code>puts</code>; the linker resolves them or reports an error. A <code>.o</code> file is not an executable: it has no final entry point and cannot be run directly.</p>"
    }
  ],
  compilerCorner: {
    title: "Reading GCC's Intel-syntax assembly",
    language: "asm",
    code: ".intel_syntax noprefix\n\t.text\n\t.globl\tadd\n\t.type\tadd, @function\nadd:\n\tlea\teax, [rdi+rsi]\n\tret\n",
    notes: "<code>-masm=intel</code> changes compiler output to Intel syntax (destination first, no <code>%</code> or <code>$</code> prefixes). It does not change the object code or the ABI: arguments still arrive in <code>rdi</code> and <code>rsi</code>, and the integer return value goes in <code>rax</code>."
  },
  pitfalls: [
    { wrong: "A compiler error means the assembly is wrong.", right: "Check which tool emitted the diagnostic: compiler, assembler, or linker each reports a different stage." },
    { wrong: "A .o file can be run if it has machine code.", right: "An object file is relocatable and has unresolved addresses; it must be linked into an executable first." },
    { wrong: "Symbol visibility does not matter between object files.", right: "Symbols must be global (.globl) to be visible across translation units; local labels are file-private." }
  ],
  labIds: ["u1-lab"],
  q: [
    ["Which tool turns a .s file into a relocatable .o file?", ["The assembler (as)", "The linker (ld)", "The preprocessor (cpp)"], 0, "The assembler translates assembly mnemonics and directives into object code."],
    ["Which command produces Intel-syntax assembly from C source?", ["gcc -masm=intel -O0 -S", "as --64", "ld -r"], 0, "gcc -S stops after compilation; -masm=intel requests Intel-syntax output."],
    ["Which ELF section normally holds executable instructions?", [".text", ".bss", ".data"], 0, "Instructions are placed in .text. .data holds initialized writable data and .bss holds zero-initialized data."],
    ["What does readelf -h report?", ["ELF headers including class, machine, and entry point", "Only the symbol table", "Only section contents"], 0, "readelf -h displays the ELF header, including architecture and entry point."],
    ["What must happen before an object file can be executed?", ["Linking", "Preprocessing again", "Disassembling"], 0, "The linker resolves symbols and produces an executable with a defined entry point."],
    ["In GAS Intel syntax, which operand is the destination?", ["The first operand", "The second operand", "There is no order"], 0, "Intel syntax puts the destination first: mov rax, rbx copies rbx into rax."],
    ["Which GDB command sets a breakpoint at the start of main?", ["break main", "assemble main", "readelf main"], 0, "break main stops execution when main is reached."]
  ],
  quiz: [
    { id: "u1-l1-q0", prompt: "Which tool turns a .s file into a relocatable .o file?", options: ["The assembler (as)", "The linker (ld)", "The preprocessor (cpp)"], answer: 0, explanation: "The assembler translates assembly mnemonics and directives into object code." },
    { id: "u1-l1-q1", prompt: "Which command produces Intel-syntax assembly from C source?", options: ["gcc -masm=intel -O0 -S", "as --64", "ld -r"], answer: 0, explanation: "gcc -S stops after compilation; -masm=intel requests Intel-syntax output." },
    { id: "u1-l1-q2", prompt: "Which ELF section normally holds executable instructions?", options: [".text", ".bss", ".data"], answer: 0, explanation: "Instructions are placed in .text. .data holds initialized writable data and .bss holds zero-initialized data." },
    { id: "u1-l1-q3", prompt: "What does readelf -h report?", options: ["ELF headers including class, machine, and entry point", "Only the symbol table", "Only section contents"], answer: 0, explanation: "readelf -h displays the ELF header, including architecture and entry point." },
    { id: "u1-l1-q4", prompt: "What must happen before an object file can be executed?", options: ["Linking", "Preprocessing again", "Disassembling"], answer: 0, explanation: "The linker resolves symbols and produces an executable with a defined entry point." },
    { id: "u1-l1-q5", prompt: "In GAS Intel syntax, which operand is the destination?", options: ["The first operand", "The second operand", "There is no order"], answer: 0, explanation: "Intel syntax puts the destination first: mov rax, rbx copies rbx into rax." },
    { id: "u1-l1-q6", prompt: "Which GDB command sets a breakpoint at the start of main?", options: ["break main", "assemble main", "readelf main"], answer: 0, explanation: "break main stops execution when main is reached." }
  ],
  tasks: [
    {
      id: "u1-l1-t1",
      kind: "guided",
      bench: "machine",
      prompt: "Put 0x2A in rax without changing any flags. Use a single immediate move.",
      starter: "# write your code here\n",
      initial: { registers: { rax: 0, rbx: 7 }, flags: { ZF: true, SF: false, CF: true, OF: false }, memory: [] },
      allow: ["mov"],
      require: ["mov"],
      tests: [
        {
          id: "u1-l1-t1-c1",
          name: "loads 42 and preserves flags",
          setup: {},
          expect: { registers: { rax: 42, rbx: 7 }, flags: { ZF: true, SF: false, CF: true, OF: false }, stackBalanced: true, clobbers: [], output: null, error: null }
        },
        {
          id: "u1-l1-t1-c2",
          name: "boundary: different initial flags and rbx",
          setup: { registers: { rax: 9, rbx: 0 }, flags: { ZF: false, SF: true, CF: false, OF: true } },
          expect: { registers: { rax: 42, rbx: 0 }, flags: { ZF: false, SF: true, CF: false, OF: true }, stackBalanced: true, clobbers: [], output: null, error: null }
        }
      ],
      solution: "mov rax, 0x2A",
      explanation: "An immediate mov writes the destination register and does not alter RFLAGS."
    },
    {
      id: "u1-l1-t2",
      kind: "scratch",
      bench: "conceptual",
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
        answer: [1, 3, 4, 0, 2]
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
    "System V Application Binary Interface, AMD64 Architecture Processor Supplement",
    "GNU Assembler manual: Intel syntax and ELF sections"
  ]
};
