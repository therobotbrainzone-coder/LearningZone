export default {
  t: "Compare, jump and loop",
  read: `<p>Programs make decisions by changing the program counter so the next instruction comes from somewhere else. A <b>label</b> names a place in the program: writing <code>repeat:</code> on its own line marks the next instruction. A jump instruction uses that label as its target. The unconditional <code>jmp label</code> always branches; conditional jumps branch only when the flags match their condition.</p>
<p>The <code>cmp first, second</code> instruction compares two 64-bit values. Internally it subtracts the second operand from the first and updates <code>ZF</code>, <code>SF</code>, <code>CF</code>, and <code>OF</code> exactly like <code>sub</code>, but it discards the numeric result and changes neither operand. The equality jumps <code>je</code> (jump if equal) and <code>jne</code> (jump if not equal) inspect <code>ZF</code>, so they work after <code>cmp</code> for both signed and unsigned values. The signed ordering jumps <code>jg</code>, <code>jge</code>, <code>jl</code>, and <code>jle</code> are covered in lesson 8.</p>
<p>A counting loop has four parts: an initial state, a body that does useful work, an update that moves a value toward the exit condition, and a comparison plus conditional jump that decides whether to repeat. For example, this loop adds 1 + 2 + 3 + 4 into <code>rax</code>:</p>
<pre>mov rax, 0          ; accumulator
mov rcx, 1          ; counter
sum_loop:
add rax, rcx        ; add current term
inc rcx             ; move toward the stop value
cmp rcx, 5          ; compare counter with 5
jl sum_loop         ; repeat while rcx is signed-less than 5</pre>
<p>Trace the last pass carefully. When <code>rcx</code> is 4, the body adds 4, <code>inc rcx</code> makes it 5, and <code>cmp rcx, 5</code> makes the operands equal. <code>jl</code> is false, so execution falls through to the next instruction after the loop and the total is 10. Always check that the counter changes in the direction that eventually makes the conditional jump false; otherwise the loop runs forever or never starts.</p>
<p>Labels can be used before or after the loop, and more than one label can target the same place by placing them on separate lines. The simulator stops a runaway program after 10,000 executed instructions, but a correct loop should terminate in far fewer steps.</p>`,
  q: [
    ["What does `cmp` change?", ["The first register", "Only the flags", "Both registers"], 1, "`cmp` updates flags and leaves both operands intact."],
    ["When does `jne` jump?", ["When `ZF` is 0", "When `ZF` is 1", "Always"], 0, "Not equal means the comparison difference was not zero, so `ZF` is 0."],
    ["Which instruction always jumps to its label?", ["`jmp`", "`je`", "`jne`"], 0, "`jmp` does not check a condition."],
    ["If `cmp rax, rbx` finds equal values, which jump is appropriate?", ["`jne`", "`je`", "`jg`"], 1, "Equal operands set ZF, which `je` checks."],
    ["What should a repeating loop include to finish reliably?", ["A changing value and an exit test", "A second copy of every register", "Only an unconditional jump"], 0, "The tested state must eventually meet the loop’s exit condition."],
    ["In the reading’s loop that adds 1 through 4, what ends up in `rax`?", ["4", "10", "15"], 1, "1 + 2 + 3 + 4 = 10, and the loop exits when `rcx` reaches 5."]
  ],
  task: "Use a loop to add 1 + 2 + ... + 10 into `rax`. Leave the final sum in `rax`.",
  start: "mov rax, 0\nmov rcx, 1\n",
  need: ["cmp", "j"],
  goal: r => r.rax == 55
};
