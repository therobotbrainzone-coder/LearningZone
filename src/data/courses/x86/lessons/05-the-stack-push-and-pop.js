import { TOP } from "../../../../core/x86-simulator.js";

export default {
  t: "The 64-bit stack: push and pop",
  read: `<p>The <b>stack</b> is a last-in, first-out (LIFO) area of memory: the most recently pushed value is the first one popped. It is used to save registers, preserve return addresses during calls, and keep temporary values safe. <code>rsp</code> is the 64-bit stack pointer and holds the address of the current top of the stack.</p>
<p>In 64-bit mode, the normal operand size for <code>push</code> and <code>pop</code> is <b>64 bits, or 8 bytes</b>. <code>push source</code> subtracts 8 from <code>rsp</code> and writes the source value into the new 8-byte slot. <code>pop destination</code> reads the 8-byte value at <code>rsp</code> into a register and then adds 8 back to <code>rsp</code>. The stack therefore grows downward toward lower addresses. This is different from 32-bit x86, where the default stack slot is 4 bytes and the stack pointer is <code>esp</code>.</p>
<p>The simulator starts <code>rsp</code> at <code>0x0000000000001000</code> and reserves 256 bytes below it, from <code>0x0000000000000F00</code> through <code>0x0000000000000FFF</code>. That is 32 eight-byte slots. Pushes and pops must stay 8-byte aligned and inside this teaching stack; overflowing below the low address raises an error. Real x86-64 stacks are much larger and have more operating-system bookkeeping, but the downward 8-byte slot behavior is the same idea.</p>
<pre>mov rax, 11
push rax        ; rsp = 0x0FF8, top slot holds 11
push 25         ; rsp = 0x0FF0, top slot holds 25
pop rbx         ; rbx = 25, rsp = 0x0FF8
pop rcx         ; rcx = 11, rsp = 0x1000</pre>
<p>Matching pushes and pops keeps the stack balanced: every push should have a corresponding pop in reverse order, returning <code>rsp</code> to its starting address. Popping an empty stack is an error. If you push <code>rax</code> and then <code>rbx</code>, the first pop receives the saved <code>rbx</code> value, not the saved <code>rax</code> value. The shorthand <code>0x0FF8</code> above is the low part of the 16-digit address the simulator displays.</p>
<p>The stack only holds whole 64-bit values here, and the simulator does not provide general memory operands or <code>call</code>/<code>ret</code>. Even so, <code>push</code> and <code>pop</code> are enough to save and restore registers and to reverse or exchange values in a runnable program.</p>`,
  q: [
    ["After `push 1` then `push 2`, what does `pop rax` put in `rax`?", ["1", "2", "3"], 1, "Last in, first out: 2 is on top."],
    ["What does `push` do to `rsp`?", ["Adds 8", "Subtracts 8", "Nothing"], 1, "The 64-bit stack grows downward by one 8-byte slot."],
    ["After one `push` and one matching `pop`, how has `rsp` changed overall?", ["It is back where it started", "It is 8 lower", "It is 16 higher"], 0, "The push subtracts 8 and the pop adds 8."],
    ["After pushing `rax` and then `rbx`, which register’s saved value is popped first?", ["`rax`", "`rbx`", "Neither value"], 1, "The most recently pushed value is on top."],
    ["What does `pop rcx` do with the stack’s top value?", ["Copies it to `rcx` and advances `rsp` by 8", "Copies it to `rsp` and subtracts 8", "Adds it to `rcx`"], 0, "A pop retrieves the value and moves `rsp` upward by one 64-bit slot."],
    ["`rsp` starts at `0x1000`. After `push rax` it is?", ["`0x0FF8`", "`0x1008`", "`0x0FFC`"], 0, "Push subtracts 8 bytes in 64-bit mode."]
  ],
  task: "`rax`, `rbx` and `rcx` start as 1, 2 and 3. Reverse them so `rax` is 3, `rbx` is 2 and `rcx` is 1, leaving `rsp` balanced. Only `push` and `pop` are allowed.",
  start: "; rax = 1, rbx = 2, rcx = 3 already\n",
  init: {rax: 1, rbx: 2, rcx: 3},
  only: ["push", "pop"],
  need: ["push", "pop"],
  goal: r => r.rax == 3 && r.rbx == 2 && r.rcx == 1 && r.rsp == TOP
};
