export default {
  t: "Reading flags and conditional branches",
  read: `<p>Conditional jumps do not look at registers directly. They read the four status flags—<code>ZF</code>, <code>SF</code>, <code>CF</code>, and <code>OF</code>—that were left by the most recent flag-setting instruction. That is why <code>cmp</code> normally comes right before a conditional jump: <code>cmp a, b</code> computes <code>a - b</code> only to set flags, and then the jump decides what to do based on those flags.</p>
<p>Here is what each flag means after a 64-bit operation:</p>
<ul>
<li><b>ZF = 1</b> when the result was zero. It drives <code>je</code> (jump if equal) and <code>jne</code> (jump if not equal).</li>
<li><b>SF</b> is the top bit of the result: 1 for a negative signed result, 0 for non-negative.</li>
<li><b>CF = 1</b> when an unsigned addition carried out of bit 63 or an unsigned subtraction needed to borrow. It supports unsigned comparisons such as <code>ja</code>, <code>jae</code>, <code>jb</code>, and <code>jbe</code>.</li>
<li><b>OF = 1</b> when a signed result overflowed 64 bits. Signed ordering jumps combine <code>SF</code>, <code>OF</code>, and sometimes <code>ZF</code>.</li>
</ul>
<p>Arithmetic and logic instructions are the flag setters: <code>add</code>, <code>sub</code>, <code>cmp</code>, <code>inc</code>, <code>dec</code>, <code>and</code>, <code>or</code>, and <code>xor</code> update flags in the ways described in the earlier lessons. By contrast, <code>mov</code>, <code>push</code>, <code>pop</code>, and all jump instructions leave flags unchanged. A common bug is to put a <code>mov</code> between <code>cmp</code> and its jump and assume the comparison is still fresh; that is fine because <code>mov</code> preserves flags, but an <code>add</code> or <code>inc</code> there would overwrite them.</p>
<p>To test an equality, compare and branch in both directions, or branch over one path. This example sets <code>rcx</code> to 1 when <code>rax</code> equals <code>rbx</code> and 0 otherwise:</p>
<pre>cmp rax, rbx
je equal_case
mov rcx, 0
jmp done
equal_case:
mov rcx, 1
done:</pre>
<p>Equality jumps work the same for signed and unsigned values because equal bit patterns always subtract to zero. Ordering tells a different story when negative or high-bit values are involved. Lesson 8 introduces the signed and unsigned ordering jumps and shows how to pick the right one. For now, remember that <code>jmp</code> is unconditional, <code>je</code> branches when <code>ZF = 1</code>, and <code>jne</code> branches when <code>ZF = 0</code>.</p>`,
  q: [
    ["Which flag is set when an arithmetic result is zero?", ["ZF", "SF", "OF"], 0, "ZF is the zero flag."],
    ["Which flag reports an unsigned carry or borrow?", ["CF", "OF", "SF"], 0, "CF is the carry flag used by unsigned comparisons."],
    ["Which flag mirrors the sign bit of a result?", ["SF", "CF", "ZF"], 0, "SF is 1 when the result’s top bit is 1."],
    ["Which flag reports signed overflow?", ["OF", "CF", "ZF"], 0, "OF is the signed overflow flag."],
    ["After equal values are compared, which jump is taken?", ["`je`", "`jne`", "Neither can jump"], 0, "Equal values set ZF, so `je` takes the branch."],
    ["Which instruction leaves the flags unchanged?", ["`mov`", "`cmp`", "`add`"], 0, "`mov` copies data without touching the status flags."]
  ],
  task: "Compare `rax` and `rbx`. Put 1 in `rcx` if they are equal and 0 if they differ.",
  start: "mov rax, 7\nmov rbx, 7\n",
  need: ["cmp", "j"],
  goal: r => r.rcx == 1
};
