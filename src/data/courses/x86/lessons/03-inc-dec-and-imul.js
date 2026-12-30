export default {
  t: "inc, dec and imul",
  read: `<p>Counters and running values change by one so often that x86-64 has dedicated one-operand instructions for it. <code>inc register</code> adds 1 to the register, and <code>dec register</code> subtracts 1. For instance, starting with 4 in <code>rcx</code>, <code>inc rcx</code> makes 5, and <code>dec rcx</code> puts it back to 4. These instructions work on a full 64-bit register and wrap around at the ends of the 64-bit range just like <code>add</code> and <code>sub</code>.</p>
<p><code>inc</code> and <code>dec</code> update <code>ZF</code>, <code>SF</code>, and <code>OF</code>, but they deliberately leave <code>CF</code> unchanged. That detail matters when a program tests a carry from an earlier addition: an intervening counter update does not erase <code>CF</code>. If you need <code>CF</code> to reflect adding or subtracting 1, use <code>add register, 1</code> or <code>sub register, 1</code> instead.</p>
<p>The two-operand form of <code>imul destination, source</code> multiplies two signed 64-bit values and stores the low 64 bits of the product in the destination. The source can be another register or an immediate number. For example, starting with 4 in <code>rcx</code>, <code>inc rcx</code> makes 5, and <code>imul rcx, 3</code> makes 15. The original source register is unchanged.</p>
<pre>mov rdx, 5     ; rdx = 5
inc rdx        ; rdx = 6
imul rdx, 4    ; rdx = 24
dec rdx        ; rdx = 23</pre>
<p><code>imul</code> sets <code>CF</code> and <code>OF</code> to 1 when the full signed product does not fit in 64 bits, meaning the stored low 64 bits are not the exact product. Most simple programs use small enough values that both flags stay 0. On real x86-64 hardware, the other flags after two-operand <code>imul</code> are undefined; this simulator leaves <code>ZF</code> and <code>SF</code> unchanged rather than inventing a value, so do not rely on them after a multiplication.</p>
<p>Together, <code>inc</code>, <code>dec</code>, and <code>imul</code> cover common loop updates and scaling operations: count up, count down, or multiply a value by a constant factor. In the next lesson you will combine counter updates with comparisons and jumps to repeat work.</p>`,
  q: [
    ["You run `mov rax, 6` then `imul rax, rax`. What is in `rax`?", ["12", "36", "6"], 1, "6 times 6 is 36."],
    ["Which instruction lowers `rdx` by one?", ["`dec rdx`", "`inc rdx`", "`sub 1, rdx`"], 0, "`dec` subtracts 1 from its register."],
    ["What does `inc rcx` do?", ["Adds 1 to `rcx`", "Multiplies `rcx` by 1", "Clears `rcx`"], 0, "`inc` increases its register by one."],
    ["If `rbx` is 3, what is `imul rbx, 4`?", ["7", "12", "1"], 1, "The two-operand form multiplies the destination by the source."],
    ["After `mov rsi, 9` then `dec rsi`, what is in `rsi`?", ["8", "9", "10"], 0, "`dec` subtracts one from the register."],
    ["Which flag does `inc` leave unchanged?", ["CF", "ZF", "SF"], 0, "`inc` and `dec` update ZF, SF, and OF but leave CF alone."]
  ],
  task: "Compute 7 × 6, then add one with `inc`. Leave the answer in `rax`.",
  start: "mov rax, 7\n",
  need: ["imul", "inc"],
  goal: r => r.rax == 43
};
