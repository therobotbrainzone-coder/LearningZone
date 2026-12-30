export default {
  t: "Signed and unsigned comparisons",
  read: `<p>A 64-bit register holds a bit pattern, not an inherent “signed” label. The same pattern <code>0xFFFFFFFFFFFFFFFF</code> can mean the signed integer <code>-1</code> or the unsigned integer <code>18446744073709551615</code>. The instruction that follows <code>cmp</code> chooses which interpretation to use. Signed jumps are used when values represent negative and positive quantities; unsigned jumps are used for addresses, sizes, bit masks, and non-negative counts.</p>
<p>After <code>cmp a, b</code>, read the jump as “jump if <code>a</code> is [relation] <code>b</code>.” The signed ordering jumps use <code>SF</code>, <code>OF</code>, and <code>ZF</code>:</p>
<ul>
<li><code>jg</code>: signed greater than — <code>ZF = 0</code> and <code>SF = OF</code>.</li>
<li><code>jge</code>: signed greater than or equal — <code>SF = OF</code>.</li>
<li><code>jl</code>: signed less than — <code>SF ≠ OF</code>.</li>
<li><code>jle</code>: signed less than or equal — <code>ZF = 1</code> or <code>SF ≠ OF</code>.</li>
</ul>
<p>The unsigned ordering jumps use <code>CF</code> and <code>ZF</code>:</p>
<ul>
<li><code>ja</code>: unsigned above (greater than) — <code>CF = 0</code> and <code>ZF = 0</code>.</li>
<li><code>jae</code>: unsigned above or equal — <code>CF = 0</code>.</li>
<li><code>jb</code>: unsigned below (less than) — <code>CF = 1</code>.</li>
<li><code>jbe</code>: unsigned below or equal — <code>CF = 1</code> or <code>ZF = 1</code>.</li>
</ul>
<p>Why are both sets needed? Suppose <code>rax</code> holds <code>-1</code> and <code>rbx</code> holds <code>1</code>. As signed integers, <code>-1</code> is less than <code>1</code>, so <code>cmp rax, rbx</code> followed by <code>jl</code> jumps and <code>jg</code> does not. As unsigned integers, <code>rax</code> holds the largest 64-bit value, which is above 1, so the same comparison followed by <code>ja</code> jumps and <code>jb</code> does not. Neither interpretation is “wrong”; the programmer chooses the jump that matches the meaning of the data.</p>
<p>Equality jumps <code>je</code> and <code>jne</code> work for both interpretations. When a value can be negative and you want “less than” or “greater than,” reach for <code>jl</code>, <code>jle</code>, <code>jg</code>, or <code>jge</code>. When negative values are impossible and the value is an unsigned count or address, reach for <code>jb</code>, <code>jbe</code>, <code>ja</code>, or <code>jae</code>. Mixing the families is a classic source of subtle bugs.</p>`,
  q: [
    ["After `cmp rax, rbx`, which jump tests whether signed `rax` is less than `rbx`?", ["`jg`", "`jl`", "`je`"], 1, "`jl` branches when the signed first value is less than the second."],
    ["What does `jge` mean?", ["Greater only", "Signed greater than or equal", "Not equal"], 1, "The final `e` includes equality, and `g` is signed greater."],
    ["Which jump tests whether unsigned `rax` is above `rbx`?", ["`ja`", "`jb`", "`jg`"], 0, "`ja` is unsigned above (greater than)."],
    ["Which jump tests whether unsigned `rax` is below or equal to `rbx`?", ["`jbe`", "`jle`", "`jae`"], 0, "`jbe` branches on a borrow or equality."],
    ["`rax` holds `-1` and `rbx` holds `1`. After `cmp rax, rbx`, which signed jump is taken?", ["`jl`", "`jg`", "`jae`"], 0, "Signed -1 is less than 1, so `jl` jumps."],
    ["With the same `rax = -1` and `rbx = 1`, which unsigned jump is taken after `cmp rax, rbx`?", ["`ja`", "`jb`", "`je`"], 0, "As an unsigned value, `rax` is the largest 64-bit value, which is above 1, so `ja` jumps."]
  ],
  task: "`rax` starts at -5 and `rbx` at 3. Put 1 in `rdx` if `rax` is signed-less than `rbx`, otherwise leave 0. Put 2 in `rsi` if `rax` is unsigned-above `rbx`, otherwise leave 0.",
  start: "mov rax, -5\nmov rbx, 3\nmov rdx, 0\nmov rsi, 0\n",
  need: ["cmp", "j"],
  goal: r => r.rdx == 1 && r.rsi == 2
};
