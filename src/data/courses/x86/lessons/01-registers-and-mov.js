export default {
  t: "Registers and mov",
  read: `<p><b>Registers</b> are small, fast storage locations built directly into the CPU. When a program adds two numbers or holds a loop counter, it normally keeps those values in registers instead of going back to main memory. x86-64 provides sixteen general-purpose 64-bit registers: <code>rax</code>, <code>rbx</code>, <code>rcx</code>, <code>rdx</code>, <code>rsi</code>, <code>rdi</code>, <code>rbp</code>, <code>rsp</code>, and <code>r8</code> through <code>r15</code>. This simulator displays all sixteen.</p>
<p>Each register is <b>64 bits</b> wide, which is 8 bytes or sixteen hexadecimal digits. A 64-bit pattern can represent an unsigned value from 0 to <code>0xFFFFFFFFFFFFFFFF</code>, or a signed two’s-complement value from <code>−9223372036854775808</code> to <code>9223372036854775807</code>. Arithmetic that goes past either end wraps around modulo 2<sup>64</sup>. The simulator stores register values as signed 64-bit integers when it displays them, so the bit pattern <code>0xFFFFFFFFFFFFFFFF</code> appears as <code>-1</code>; <code>rsp</code> is shown as a 64-bit hexadecimal address because it is a pointer.</p>
<p>Different registers have conventional jobs in real x86-64 code. <code>rax</code> is often an accumulator and the return-value register. <code>rsp</code> is the stack pointer, and <code>rbp</code> is often used as a frame pointer. <code>rsi</code> and <code>rdi</code> often hold source and destination indexes or function arguments, while <code>rcx</code> is a common counter and <code>rdx</code> holds extra arithmetic data. These are conventions rather than restrictions: almost any general-purpose instruction can use any of these registers.</p>
<p>Real x86-64 also has smaller aliases for the same registers, such as <code>eax</code> for the low 32 bits of <code>rax</code>, or <code>al</code> for its low 8 bits. This course simulator focuses on full 64-bit values and does not implement sub-register aliases, so it rejects names such as <code>eax</code>. It also does not implement general memory operands or <code>call</code>/<code>ret</code>; the stack instructions in lesson 5 are the memory operations it supports.</p>
<p>The <code>mov destination, source</code> instruction copies a value into a register in Intel syntax. The <b>destination comes first</b> and the <b>source comes second</b>. The source can be an immediate number or another register. For example, <code>mov rax, 15</code> puts 15 in <code>rax</code>, and then <code>mov rcx, rax</code> copies that 15 into <code>rcx</code> while leaving <code>rax</code> unchanged. You can write decimal numbers or hexadecimal numbers with a <code>0x</code> prefix, such as <code>mov rdx, 0x2A</code>. A semicolon starts a comment.</p>
<pre>mov rax, 15    ; rax = 15
mov rcx, rax   ; rcx = 15, and rax stays 15
mov rdx, 0x2A  ; rdx = 42</pre>
<p>Think of <code>mov</code> as copying a note rather than moving the paper: reading a register does not clear it. <code>mov</code> overwrites only its destination, and it does <b>not</b> change the CPU flags. The flag lessons later will show which instructions do update them.</p>`,
  q: [
    ["How many bits wide is the <code>rax</code> register?", ["64", "32", "16"], 0, "x86-64 general-purpose registers are 64 bits wide."],
    ["After `mov rcx, 9` then `mov rdx, rcx`, what is in `rcx`?", ["9", "0", "Nothing, it moved to `rdx`"], 0, "`mov` copies, so the source keeps its value."],
    ["Which instruction puts 3 into `rbx`?", ["`mov 3, rbx`", "`mov rbx, 3`", "`rbx mov 3`"], 1, "The destination comes first."],
    ["Which register receives the value in `mov rdx, rcx`?", ["`rdx`", "`rcx`", "Both registers"], 0, "The first operand is the destination."],
    ["If `rax` contains 12, what does `mov rbx, rax` do?", ["Copies 12 into `rbx` and keeps 12 in `rax`", "Moves 12 and clears `rax`", "Adds the registers"], 0, "`mov` copies rather than removing the source value."],
    ["Which register is the 64-bit stack pointer?", ["`rsp`", "`rsi`", "`rax`"], 0, "`rsp` tracks the top of the stack."]
  ],
  task: "Put 42 in `rax`, copy it into `rbx`, and then put 7 in `rcx` without changing `rax` or `rbx`.",
  start: "; write your x86-64 code below\n",
  need: ["mov"],
  goal: r => r.rax == 42 && r.rbx == 42 && r.rcx == 7
};
