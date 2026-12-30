export default {
  t: "Bitwise logic: and, or and xor",
  read: `<p>Bitwise instructions work on all 64 bit positions independently. For each matching pair of bits, they apply a logical rule instead of carrying between columns. <code>and destination, source</code> writes 1 only where both input bits are 1, so it can keep selected bits and clear the rest. <code>or destination, source</code> writes 1 where either input bit is 1, so it can set chosen bits. <code>xor destination, source</code> writes 1 only where the two bits differ, so it toggles the positions where the source has a 1.</p>
<p>These instructions use the same destination-first form as arithmetic. For example, <code>and rcx, rbx</code> leaves the result in <code>rcx</code>, while <code>rbx</code> is unchanged. With small values, the upper 56 bits are all zero, so the figures look like ordinary short binary patterns:</p>
<pre>mov rax, 12       ; binary 1100
mov rbx, 10       ; binary 1010
mov rcx, rax
and rcx, rbx      ; rcx = 8   (1000) — keep shared 1-bits
mov rdx, rax
or  rdx, rbx      ; rdx = 14  (1110) — set bits from either side
mov rsi, rax
xor rsi, rbx      ; rsi = 6   (0110) — keep positions that differ</pre>
<p>On full 64-bit values, masks use 64-bit patterns. For example, <code>and rax, 0xFF</code> keeps only the low 8 bits and zeros the other 56 bits, while <code>or rax, 0x100</code> sets bit 8 and leaves every other bit alone.</p>
<p>All three logic instructions set <code>ZF</code> from whether the result is zero and set <code>SF</code> from the result’s top bit. They always clear <code>CF</code> and <code>OF</code> to 0. A classic idiom is <code>xor rax, rax</code>: XORing a register with itself produces all zero bits, so it both clears the register and sets <code>ZF = 1</code> with <code>CF = OF = 0</code>. Mov is not needed for that trick, though <code>mov rax, 0</code> leaves flags unchanged and is easier to read when flags do not matter.</p>
<p>Bitwise instructions are useful for extracting fields, setting flags in a packed value, and toggling individual bits in device control words. Because the simulator works with signed 64-bit values internally, a result whose top bit is 1 displays as a negative number even though the bit pattern is what matters for bitwise work.</p>`,
  q: [
    ["What is `1010 AND 0110`?", ["`0010`", "`1110`", "`1000`"], 0, "Only the second bit position from the right has 1 in both inputs, giving `0010`."],
    ["What does XOR produce when two bits are equal?", ["0", "1"], 0, "XOR is 1 only when the bits differ."],
    ["What is `1100 OR 1010`?", ["`1000`", "`1110`", "`0010`"], 1, "OR is 1 in a position when either input has a 1."],
    ["Which operation can toggle only the positions marked with 1 in a mask?", ["`xor`", "`and`", "`mov`"], 0, "XOR with 1 flips a bit; XOR with 0 leaves it unchanged."],
    ["In `and rcx, rbx`, where is the bitwise result stored?", ["`rcx`", "`rbx`", "The stack"], 0, "The first operand is the destination."],
    ["What does `xor rax, rax` leave in `rax`?", ["0 and sets `ZF`", "1 and clears `ZF`", "The old value of `rax`"], 0, "XORing identical bit patterns produces zero, and the zero result sets ZF."]
  ],
  task: "Put 12 in `rax` and 10 in `rbx`. Store their AND in `rcx`, OR in `rdx`, and XOR in `rsi`.",
  start: "",
  need: ["and", "or", "xor"],
  goal: r => r.rax == 12 && r.rbx == 10 && r.rcx == 8 && r.rdx == 14 && r.rsi == 6
};
