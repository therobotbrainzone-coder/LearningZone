export default {
  t: "Adding and subtracting",
  read: `<p>The <code>add destination, source</code> instruction adds the source value to the destination register and stores the result in the destination. The <code>sub destination, source</code> instruction subtracts the source from the destination and likewise stores the result in the destination. The source is not changed. For example, if <code>rax</code> holds 10, then <code>add rax, 5</code> leaves 15 in <code>rax</code>, and <code>sub rax, 3</code> would leave 12.</p>
<p>Both instructions operate on all 64 bits. The result is kept modulo 2<sup>64</sup>, so a value that goes past the signed or unsigned limit wraps around to the other end. That behavior is deliberate in two’s-complement hardware. For example, <code>mov rax, 0xFFFFFFFFFFFFFFFF</code> loads the all-ones pattern, which displays as <code>-1</code>. Adding 1 gives 0, because <code>-1 + 1 = 0</code>. In unsigned arithmetic, though, the starting pattern was the largest unsigned 64-bit value, so adding 1 really produced a carry out of the top bit.</p>
<p>To describe both interpretations, x86-64 records result information in four status flags:</p>
<ul>
<li><b>ZF</b> (zero flag) is 1 when the 64-bit result is exactly zero.</li>
<li><b>SF</b> (sign flag) copies the top bit of the result, so it is 1 when the result is negative as a signed 64-bit integer.</li>
<li><b>CF</b> (carry flag) records unsigned overflow or borrow. For <code>add</code>, it is 1 when the unsigned sum needs a 65th bit. For <code>sub</code>, it is 1 when the unsigned destination is smaller than the unsigned source, so the subtraction borrows.</li>
<li><b>OF</b> (overflow flag) records signed overflow. It is 1 when the true signed result cannot fit in 64 bits, such as adding two large positive numbers and getting a negative bit pattern.</li>
</ul>
<pre>mov rax, 0xFFFFFFFFFFFFFFFF  ; all ones, displayed as -1
add rax, 1                   ; rax = 0, CF = 1, ZF = 1
sub rax, 1                   ; rax = -1, CF = 1, SF = 1, OF = 0</pre>
<p>In the last line, <code>sub rax, 1</code> starts from 0. Unsigned 0 is smaller than 1, so a borrow occurs and <code>CF = 1</code>. The signed result is <code>-1</code>, which does fit, so <code>OF = 0</code>. The result is not zero, so <code>ZF = 0</code>, and its sign bit is 1, so <code>SF = 1</code>.</p>
<p>These flags let a later conditional jump make decisions. Remember that <code>mov</code> does not change flags, while <code>add</code> and <code>sub</code> update <code>ZF</code>, <code>SF</code>, <code>CF</code>, and <code>OF</code>. Always check which instruction most recently changed a flag before branching on it.</p>`,
  q: [
    ["You run `mov rax, 8` then `sub rax, 3`. What is in `rax`?", ["3", "11", "5"], 2, "8 minus 3 is 5, stored in `rax`."],
    ["Which flag is set when an operation’s result is zero?", ["ZF", "SF", "CF"], 0, "ZF is the zero flag."],
    ["After `mov rbx, 4` then `add rbx, 6`, what is in `rbx`?", ["2", "10", "24"], 1, "`add` stores the sum in its destination."],
    ["In `sub rax, rbx`, which value is subtracted from which?", ["`rax` is subtracted from `rbx`", "`rbx` is subtracted from `rax`", "The two values are multiplied"], 1, "The first operand is the destination: the computation is `rax - rbx`."],
    ["Which flag reports signed overflow?", ["OF", "ZF", "SF"], 0, "OF is the overflow flag for signed arithmetic."],
    ["After `mov rax, 0xFFFFFFFFFFFFFFFF` then `add rax, 1`, what is in `rax` and what is `CF`?", ["`0`, and `CF = 1`", "`0`, and `CF = 0`", "`2`, and `CF = 1`"], 0, "All-ones plus one wraps to 0 and carries out of the 64-bit unsigned range."]
  ],
  task: "Start with 100 in `rax`, put 58 in `rbx`, and subtract `rbx` from `rax`.",
  start: "mov rax, 100\n",
  need: ["sub"],
  goal: r => r.rax == 42 && r.rbx == 58
};
