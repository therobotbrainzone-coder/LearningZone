import { TOP } from "../../../../core/x86-simulator.js";

export default {
  t: "Saving registers and the x86-64 stack discipline",
  read: `<p>When a register holds a value that must survive other work, save a copy with <code>push</code> and retrieve it later with <code>pop</code>. Because the 64-bit stack is last-in, first-out and each slot is 8 bytes, pops must retrieve saved values in the reverse order from the pushes: if a program pushes <code>rax</code> and then <code>rbx</code>, it must pop the saved <code>rbx</code> value first and the saved <code>rax</code> value second. A matched push and pop returns <code>rsp</code> to its earlier address, keeping the stack balanced.</p>
<pre>mov rax, 99
push rax       ; save 99 (rsp moves down by 8)
mov rax, 10    ; reuse rax for temporary work
add rax, 5     ; rax = 15
pop rcx        ; rcx = 99, rsp restored</pre>
<p>Saving a register into a different register on the pop is often useful: the original register can stay free for temporary values while the saved value is restored somewhere else. You can also swap two registers with the stack: <code>push rax</code>, <code>push rbx</code>, <code>pop rax</code>, <code>pop rbx</code> leaves <code>rax</code> with the old <code>rbx</code> and <code>rbx</code> with the old <code>rax</code>.</p>
<p>In real x86-64 programs, stack discipline is part of the <b>calling convention</b>, the agreement that lets separately compiled functions work together. Two major conventions differ in their details. Under the System V AMD64 convention used on Linux, macOS, and many other systems, integer arguments are passed in <code>rdi</code>, <code>rsi</code>, <code>rdx</code>, <code>rcx</code>, <code>r8</code>, and <code>r9</code>, and integer return values come back in <code>rax</code>. Callee-saved registers include <code>rbx</code>, <code>rbp</code>, and <code>r12</code> through <code>r15</code>; a function that uses them must save and restore them before returning. Under the Microsoft x64 convention used on Windows, the first four integer arguments are <code>rcx</code>, <code>rdx</code>, <code>r8</code>, and <code>r9</code>, and <code>rdi</code> and <code>rsi</code> are also callee-saved. Both conventions keep the stack 16-byte aligned at calls, which is why real stack frames often move <code>rsp</code> by an even number of 8-byte slots.</p>
<p>This course simulator has no <code>call</code> or <code>ret</code> instructions, so those calling-convention rules are background for writing and reading real x86-64 code rather than rules the simulator enforces. The simulator does model the core stack practice: 8-byte slots, downward growth, balanced pushes and pops, and <code>rsp</code> starting and ending at the same address when a routine cleans up after itself. Keeping every register save matched by a matching pop is the habit that makes larger routines reliable.</p>`,
  q: [
    ["After `push rax`, then `push rbx`, which value does the first `pop` return?", ["The old `rax`", "The old `rbx`", "Their sum"], 1, "The last value pushed, `rbx`, is on top."],
    ["How should a program finish after one `push`?", ["With a matching `pop`", "With `inc rsp`", "With `jmp`"], 0, "A matching pop restores the stack pointer and retrieves the saved value."],
    ["What happens to `rsp` after a matching push and pop?", ["It returns to its earlier address", "It stays 8 bytes lower", "It points to the saved register name"], 0, "Push subtracts 8 and pop adds 8."],
    ["If you push `rax` and then `rcx`, which value should you pop first?", ["The saved `rax` value", "The saved `rcx` value", "Either one"], 1, "The last pushed value is the first one retrieved."],
    ["Why save a register before reusing it?", ["So its earlier value can be restored later", "So its value becomes a label", "So `cmp` skips the flags"], 0, "The stack can preserve a value while other instructions use that register."],
    ["How many bytes does one `push` or `pop` move on the x86-64 stack?", ["8", "4", "16"], 0, "The default 64-bit stack operand is 8 bytes."]
  ],
  task: "Save the value 42 from `rax` on the stack, change `rax` to 0, then restore the saved value into `rbx`. Finish with the stack balanced.",
  start: "mov rax, 42\n",
  need: ["push", "pop"],
  goal: r => r.rax == 0 && r.rbx == 42 && r.rsp == TOP
};
