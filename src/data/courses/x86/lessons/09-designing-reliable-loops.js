export default {
  t: "Designing reliable loops",
  read: `<p>A reliable loop has a clear structure: <b>initialize</b> any accumulator and counter before the label, <b>test</b> the stopping condition, run the <b>body</b> that does the useful work, and <b>update</b> the value that the test checks so it moves toward termination. Skipping any of those pieces leads to a loop that never runs, never stops, or produces an off-by-one result.</p>
<p>Consider a loop that adds 1 + 2 + 3 + 4 into <code>rax</code>. The accumulator starts at 0 before the loop, the counter starts at 1, and the body adds the counter to the accumulator. The update increments the counter, and the comparison checks whether the counter is still signed-less than 5:</p>
<pre>mov rax, 0          ; accumulator
mov rcx, 1          ; counter
sum_loop:
add rax, rcx        ; body
inc rcx             ; update toward the stop value
cmp rcx, 5          ; test
jl sum_loop         ; repeat while rcx &lt; 5</pre>
<p>That loop runs for <code>rcx = 1, 2, 3, 4</code> and leaves <code>rax = 10</code>. Notice where the comparison sits: it is after the update, so the loop is a do-while style if entered unconditionally. If the starting value could already be past the limit, put the comparison before the body so the loop can skip itself, or choose a form that makes the entry condition explicit.</p>
<p>Counters can also count down. A loop that starts <code>rcx</code> at 5 and uses <code>dec rcx</code> can repeat with <code>cmp rcx, 0</code> and <code>jne</code>, or stop while greater than zero with <code>jg</code>. Be careful with signed versus unsigned jumps: use the signed family for small values that may be negative, and the unsigned family for addresses, sizes, or guaranteed non-negative counts. If a loop steps a counter by 2, make sure the exit comparison is compatible with the values it will actually see—for example, a loop that adds 2, 4, 6, 8, and 10 leaves the counter at 12, so comparing against 12 with <code>jl</code> stops at the right moment.</p>
<p>Trace the first and last pass by hand before running a loop. Check that the accumulator is reset before the loop, that the counter is not modified accidentally inside the body, and that the comparison eventually becomes false. The simulator stops programs after 10,000 instructions, which is useful for catching an infinite loop, but a correct small loop should finish in only a handful of iterations. Accumulators also make it easy to compute sums, products by repeated addition, or counts of values that meet a condition.</p>`,
  q: [
    ["Why must a loop change something used by its exit test?", ["So it can eventually stop", "So the CPU stores more registers", "So labels are removed"], 0, "If the tested value never moves toward the exit condition, the loop can run forever."],
    ["In the reading’s loop that adds 1 through 4, what value ends up in `rax`?", ["4", "10", "5"], 1, "1 + 2 + 3 + 4 = 10."],
    ["What is the purpose of a loop counter?", ["Track progress toward the stopping condition", "Rename a register", "Store a label address"], 0, "The counter gives the loop a value to update and test."],
    ["If a loop increments `rcx` and exits when it reaches 4, what should happen after the update reaches 4?", ["The exit test should stop another repetition", "The counter must reset to 0 automatically", "The loop must always continue"], 0, "The comparison should recognize the stopping value and avoid jumping back."],
    ["Which sequence best describes a counting loop?", ["Initialize, work, update, test", "Test, erase, halt, rename", "Push, pop, compare, clear"], 0, "A loop needs a starting state, a body, progress, and a condition for repeating."],
    ["What happens if an accumulator is not cleared before a sum loop?", ["Any old value is included in the total", "The loop cannot use `cmp`", "The stack pointer changes"], 0, "Starting from an old accumulator value adds it to the new result."]
  ],
  task: "Use a loop to add the even numbers 2 + 4 + 6 + 8 + 10 into `rax`. Leave the sum in `rax`.",
  start: "mov rax, 0\nmov rcx, 2\n",
  need: ["add", "cmp", "j"],
  goal: r => r.rax == 30
};
