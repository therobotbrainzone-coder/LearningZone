# Learning Zone: lesson reading briefs

This document provides one concise, beginner-friendly reading brief for each of the 50 sections defined in `docs/course-outline.md` (ten sections per course, in exact outline order and with exact section titles).

## Style conventions applied

- **Length:** ~100–150 words per brief (prose and inline example text, excluding headings).
- **Spelling & punctuation:** US English (*center*, *math*, *meter*, *square meters*) and straight apostrophes (`'`) to match `docs/course-outline.md`.
- **Math & units:** Real math symbols (`−`, `×`, `÷`, `²`, `³`, `ⁿ`, `π`, `∫`, `Ω`, `μF`, `μC`, `°`, `≈`), a space before SI and electrical units (`12 V`, `4 cm`, `5 m`, `10 s`), and no space before degrees (`90°`).
- **Code & assembly:** Lowercase 64-bit Intel syntax (`destination, source`) using x86-64 registers (`rax`–`r15`, `rsp`), uppercase hex digits with lowercase `0x` prefix (`0x2A`, `0x0FF8`), and short inline backtick tokens so mobile `<code>` spans stay readable. Stack examples use 8-byte slots.
- **Spoilers:** Every worked example uses different numbers from the corresponding practice task.

---

## Intro to x86-64 assembly

### 1. Registers and mov

A **register** is a tiny, fast storage slot built directly inside the CPU. Instead of fetching every value from main memory, the processor keeps the numbers it is actively working with in registers. x86-64 provides sixteen general-purpose 64-bit registers: `rax`, `rbx`, `rcx`, `rdx`, `rsi`, `rdi`, `rbp`, `rsp`, and `r8` through `r15`. This course's simulator displays all sixteen and keeps each one 64 bits (8 bytes) wide.

A 64-bit pattern can mean an unsigned value from 0 to `0xFFFFFFFFFFFFFFFF` or a signed two's-complement value from `−9223372036854775808` to `9223372036854775807`. Arithmetic wraps modulo 2⁶⁴. The simulator displays general registers as signed 64-bit decimal values, so `0xFFFFFFFFFFFFFFFF` appears as `-1`, while `rsp` is displayed as a 64-bit hexadecimal address. Real x86-64 also has 32-bit and smaller aliases such as `eax`, `ax`, and `al`; this simulator focuses on full 64-bit registers and rejects those shorter names.

The `mov` instruction copies a value into a register. In Intel syntax, the **destination comes first** and the **source comes second**:

```asm
mov rax, 15    ; rax = 15
mov rcx, rax   ; rcx = 15, rax stays 15
mov rdx, 0x2A  ; rdx = 42
```

Think of `mov` as copying a note rather than tearing it out of a book. Reading from `rax` never clears it; `mov` only overwrites the destination register on the left, and it leaves flags unchanged.

### 2. Adding and subtracting

Once values live in registers, `add` and `sub` perform arithmetic directly on them. Each instruction calculates a 64-bit result and stores it back into the **destination register** on the left, leaving the source unchanged:

```asm
mov rax, 20    ; rax = 20
add rax, 6     ; rax = 26
sub rax, 30    ; rax = -4
```

Results wrap modulo 2⁶⁴. Both instructions update four status **flags**: `ZF` (zero flag) is 1 when the result is zero; `SF` (sign flag) mirrors the top bit, so it is 1 for a negative signed result; `CF` (carry flag) records an unsigned carry out of `add` or borrow from `sub`; and `OF` (overflow flag) records signed overflow when the true signed result no longer fits in 64 bits.

For example, loading `0xFFFFFFFFFFFFFFFF` (shown as `-1`) and adding 1 wraps to 0: `CF = 1` because the unsigned sum passed the 64-bit limit, `ZF = 1`, and `OF = 0` because the signed sum `-1 + 1 = 0` is exact. Subtracting 1 from 0 produces `-1`, sets `CF = 1` for the unsigned borrow, sets `SF = 1`, and leaves `OF = 0`. Later lessons use these flags to branch.

### 3. inc, dec and imul

Small adjustments and multiplication appear in almost every program, so x86-64 provides dedicated shorthand instructions. `inc` adds 1 to a 64-bit register, `dec` subtracts 1, and the two-operand `imul destination, source` multiplies the destination by the source and stores the low 64 bits of the signed product in the destination:

```asm
mov rdx, 5     ; rdx = 5
inc rdx        ; rdx = 6
imul rdx, 4    ; rdx = 24
dec rdx        ; rdx = 23
```

Using `inc` and `dec` keeps loop counters concise and readable. Note that `inc` and `dec` update `ZF`, `SF`, and `OF` but leave `CF` unchanged. `imul` sets `CF` and `OF` when the signed 64-bit product does not fit in 64 bits. On real hardware the other flags after `imul` are undefined, so this simulator leaves `ZF` and `SF` unchanged and you should not rely on them after a multiplication.

### 4. Compare, jump and loop

Programs make decisions and repeat work by checking conditions before jumping to a **label**—a named line ending with a colon. The `cmp` instruction compares two 64-bit values by subtracting the second from the first, updating the flags, and **discarding the numeric result** so neither operand changes.

A jump instruction then inspects those flags: `je` (equal), `jne` (not equal), `jg`, `jl`, `jge`, `jle` (signed ordering, covered later), or `jmp` (always jump). Putting `cmp` and a conditional jump together creates a loop:

```asm
mov rax, 0          ; running total
mov rcx, 1          ; counter
sum_loop:
  add rax, rcx
  inc rcx
  cmp rcx, 5
  jl sum_loop        ; repeats for rcx = 1, 2, 3, 4
```

Each pass adds the current counter, moves `rcx` toward 5, and repeats while `rcx` is signed-less than 5. When `rcx` reaches 5, `jl` falls through and `rax` holds 10. Always make sure the loop updates the value its exit test checks.

### 5. The 64-bit stack: push and pop

The **stack** is a last-in, first-out (LIFO) region of memory: the last value placed on top is the first one removed. The `rsp` register (stack pointer) holds the 64-bit address of the current top item.

In 64-bit mode, the normal stack operand is **8 bytes**, not 4. The stack grows **downward toward lower addresses**. `push` subtracts 8 from `rsp` and writes the 64-bit value; `pop` reads 8 bytes at `rsp` into a register and then adds 8 to `rsp`. The simulator starts `rsp` at `0x1000` and reserves 256 bytes below it (32 eight-byte slots):

```asm
mov rax, 11
push rax       ; rsp = 0x0FF8, top holds 11
push 25        ; rsp = 0x0FF0, top holds 25
pop rbx        ; rbx = 25, rsp = 0x0FF8
pop rcx        ; rcx = 11, rsp = 0x1000
```

The simulator displays `rsp` with sixteen hexadecimal digits, so `0x0FF8` is shorthand for `0x0000000000000FF8`. Pushes and pops must stay 8-byte aligned and within the teaching stack; overflowing below the reserved area, popping an empty stack, or leaving the stack unbalanced is an error or a failed task.

### 6. Bitwise logic: and, or and xor

Unlike arithmetic instructions that treat a register as a single number, **bitwise instructions** compare corresponding bit positions across all 64 bits. The three core instructions are `and` (1 only when both bits are 1), `or` (1 when either bit is 1), and `xor` (1 when the two bits differ). Each uses the destination-first form and leaves the source unchanged:

```asm
mov rax, 6     ; binary 0110
mov rbx, 3     ; binary 0011
mov rcx, rax
and rcx, rbx   ; rcx = 2 (0010) — keeps shared 1-bits
```

If you copy `6` and `3` again, `or` gives `7` (`0111`) and `xor` gives `5` (`0101`). Programmers use `and` to clear bits, `or` to set bits, and `xor` to toggle bits—for example `and rax, 0xFF` keeps only the low 8 bits of a 64-bit value. `xor rax, rax` is a common idiom that zeroes a register and sets `ZF`. All three logic instructions set `ZF` and `SF` from the result and clear `CF` and `OF`.

### 7. Reading flags and conditional branches

Conditional jumps do not inspect registers directly; they read the flags left by the most recent flag-setting instruction. That is why `cmp a, b` normally comes right before a conditional jump. `cmp` updates flags as if it computed `a - b` and discards the result, leaving both operands unchanged.

`ZF = 1` means the result was zero and drives `je` (equal) and `jne` (not equal). `SF` is the top result bit, 1 for a negative signed value. `CF = 1` records an unsigned carry or borrow, and `OF = 1` records signed overflow. `add`, `sub`, `cmp`, `inc`, `dec`, `and`, `or`, and `xor` update flags; `mov`, `push`, `pop`, and jumps leave them alone.

To choose between two paths, compare, jump to a label for one case, and use `jmp` to skip the other path:

```asm
cmp rax, rbx
je equal_case
mov rcx, 0
jmp done
equal_case:
mov rcx, 1
done:
```

`signed` ordering jumps such as `jg`, `jl`, `jge`, and `jle` and unsigned jumps such as `ja`, `jb`, `jae`, and `jbe` are introduced in the next lesson. Equality jumps work for both interpretations because equal bit patterns subtract to zero.

### 8. Signed and unsigned comparisons

A 64-bit register holds a bit pattern that can be interpreted as either a signed or an unsigned integer. The jump chosen after `cmp` decides which interpretation applies. Always read `cmp a, b` followed by a jump as "jump if `a` [relation] `b`."

The **signed** ordering jumps use `ZF`, `SF`, and `OF`:

- `jg`: signed greater (`ZF = 0` and `SF = OF`)
- `jge`: signed greater or equal (`SF = OF`)
- `jl`: signed less (`SF ≠ OF`)
- `jle`: signed less or equal (`ZF = 1` or `SF ≠ OF`)

The **unsigned** ordering jumps use `CF` and `ZF`:

- `ja`: unsigned above (`CF = 0` and `ZF = 0`)
- `jae`: unsigned above or equal (`CF = 0`)
- `jb`: unsigned below (`CF = 1`)
- `jbe`: unsigned below or equal (`CF = 1` or `ZF = 1`)

For example, if `rax = -1` and `rbx = 1`, then signed `-1` is less than 1, so `cmp rax, rbx` followed by `jl` jumps. But as an unsigned value `-1` is the all-ones pattern `0xFFFFFFFFFFFFFFFF`, which is above 1, so the same comparison followed by `ja` jumps instead. Use signed jumps for signed quantities and unsigned jumps for non-negative counts, addresses, and masks.

### 9. Designing reliable loops

A reliable loop has a clear structure: **initialize** the accumulator and counter before the label, **test** the stopping condition, run the **body**, and **update** the value the test checks so it moves toward termination. Missing or misplaced parts cause loops that skip the body, run forever, or are off by one.

Here is a loop that adds 1 + 2 + 3 + 4 into `rax`. Its accumulator starts at 0, its counter starts at 1, and the comparison sits after the update:

```asm
mov rax, 0          ; accumulator
mov rcx, 1          ; counter
sum_loop:
  add rax, rcx      ; body
  inc rcx           ; update
  cmp rcx, 5        ; test
  jl sum_loop       ; repeat while rcx < 5
```

The loop runs for `rcx = 1, 2, 3, 4`, ending with `rax = 10` and `rcx = 5`. If the counter steps by 2, make sure the exit comparison matches the values the counter actually reaches—for example, adding 2, 4, 6, 8, and 10 leaves the counter at 12, so `cmp rcx, 12` with `jl` stops correctly. Trace the first and last passes by hand and always ensure the tested value changes toward the exit condition; the simulator's 10,000-step cap catches runaway loops but should never be needed by a correct one.

### 10. Saving registers and the x86-64 stack discipline

When a register's value must survive other work, save a copy with `push` and retrieve it later with `pop`. Because the 64-bit stack is LIFO and moves 8 bytes per slot, pops must retrieve saved values in the reverse order from the pushes. A matched push and pop returns `rsp` to its earlier address, keeping the stack **balanced**:

```asm
mov rax, 99
push rax       ; save 99 on the stack (rsp = 0x0FF8)
mov rax, 10    ; reuse rax for temporary work
add rax, 5     ; rax = 15
pop rcx        ; rcx = 99, rsp = 0x1000
```

If you push `rax` and then `rbx`, pop the saved `rbx` value first and the saved `rax` value second. Pushing two registers and popping them into the same registers in reverse order also swaps the two values.

Real x86-64 code follows a **calling convention** so separately compiled functions agree on registers and stack alignment. Under the System V AMD64 convention (Linux, macOS, and others), integer arguments use `rdi`, `rsi`, `rdx`, `rcx`, `r8`, and `r9`, return values use `rax`, and callee-saved registers include `rbx`, `rbp`, and `r12`–`r15`. Under the Microsoft x64 convention (Windows), the first four integer arguments are `rcx`, `rdx`, `r8`, and `r9`, and `rdi` and `rsi` are also callee-saved. Both conventions keep the stack 16-byte aligned at calls. This simulator has no `call` or `ret` and enforces 8-byte stack alignment, so those conventions are background for reading real code while the runnable tasks practise 8-byte pushes, pops, and balanced stack cleanup.

---

## Calculus 1

### 1. Limits

A **limit** describes the value a function approaches as its input `x` gets arbitrarily close to a target number, whether or not the function is defined at that exact spot. You write this as `lim(x→a) f(x)`.

For smooth, continuous functions, you can simply substitute `a` for `x`. When direct substitution produces `0/0`, algebraic simplification often reveals the nearby behavior. Consider `f(x) = (x² − 4)/(x − 2)` as `x` approaches `2`. Plugging in `2` divides by zero, leaving a hole in the graph. Factoring the numerator gives `(x − 2)(x + 2)/(x − 2)`, which equals `x + 2` everywhere except `x = 2`. As `x` nears `2`, `x + 2` nears `4`, so the limit is `4`.

### 2. Derivatives and the power rule

A **derivative**, written `f'(x)`, measures a function's instantaneous rate of change—the slope of its graph at any point `x`. Finding slopes by taking limits every time is slow, so calculus uses shortcut rules.

The **power rule** handles powers of `x`: multiply by the exponent, then subtract 1 from the exponent. In symbols, the derivative of `xⁿ` is `n·xⁿ⁻¹`. Constants never change, so their derivative is `0`, and constant factors stay out front while you differentiate each term separately.

For example, take `f(x) = 4x² + 3x − 7`. Differentiating term by term gives `f'(x) = 4(2x) + 3 − 0 = 8x + 3`. Evaluating at `x = 1` gives `f'(1) = 11`, meaning the graph rises 11 units vertically per unit horizontally at `x = 1`.

### 3. The chain rule

Many functions nest one formula inside another, forming a **composite function** such as `f(g(x))`. The **chain rule** finds the slope by multiplying the rate of change of the outer function by the rate of change of the inner function: `[f(g(x))]' = f'(g(x)) · g'(x)`.

Picture two gears: if the outer gear turns 3 times as fast as the middle, and the middle turns 2 times as fast as the input, the overall rate is `3 × 2 = 6`.

Consider `h(x) = (2x + 1)³`. The outer operation cubes an input, giving `3(inside)²`, and the inner function `2x + 1` has derivative `2`. Multiplying gives `h'(x) = 3(2x + 1)² · 2 = 6(2x + 1)²`. Always leave the inner expression intact during the outer step.

### 4. Integrals

An **integral** reverses differentiation. If a function `F(x)` has derivative `f(x)`, then `F(x)` is an **antiderivative** of `f(x)`. Written with the integral symbol, the power rule for integration is `∫xⁿ dx = xⁿ⁺¹/(n + 1) + C` for any `n ≠ −1`: add 1 to the exponent and divide by the new exponent.

The `+ C` is the **constant of integration**. Because any constant disappears when differentiated, infinitely many curves share the same derivative—`x²`, `x² + 5`, and `x² − 12` all differentiate to `2x`.

Geometrically, an integral also tracks **signed area** under a curve: area above the x-axis counts as positive, and area below counts as negative. The next lessons apply this link between antiderivatives and area to exact intervals.

### 5. The product rule

When two changing functions are multiplied together, you **cannot** simply multiply their derivatives. Instead, the **product rule** accounts for how both factors grow at the same time: for `h(x) = u(x) · v(x)`, the derivative is `h'(x) = u'(x)·v(x) + u(x)·v'(x)`.

Think of a rectangle whose width `u` and height `v` both expand. Its added area comes from stretching the height along the existing width plus stretching the width along the existing height.

Take `h(x) = x(2x + 3)`. Set `u = x` (so `u' = 1`) and `v = 2x + 3` (so `v' = 2`). Applying the rule gives `h'(x) = 1(2x + 3) + x(2) = 4x + 3`. Expanding first gives `2x² + 3x`, whose derivative confirms `4x + 3`.

### 6. The quotient rule

To differentiate one function divided by another, `h(x) = u(x)/v(x)`, use the **quotient rule**:

```text
h'(x) = (u'(x)·v(x) − u(x)·v'(x)) / [v(x)]²
```

Notice the **minus sign** in the numerator—order matters! A helpful mnemonic is "low d-high minus high d-low, over low squared," where `low` is the denominator `v` and `high` is the numerator `u`.

Consider `h(x) = x/(x + 2)`. Here `u = x` (`u' = 1`) and `v = x + 2` (`v' = 1`). Substituting gives:

```text
h'(x) = [1(x + 2) − x(1)] / (x + 2)² = 2 / (x + 2)²
```

At `x = 0`, the slope is `2/4 = 0.5`. Always double-check that you square the original denominator and subtract in the right direction.

### 7. Exponential and logarithmic derivatives

The natural exponential function `eˣ` is unique in calculus: **it is its own derivative**, so `(eˣ)' = eˣ`. Its height equals its slope everywhere. Its inverse, the natural logarithm `ln(x)` (defined for `x > 0`), has the clean derivative `(ln x)' = 1/x`.

When an inner expression sits inside either function, combine the rule with the **chain rule**:

```text
(e^g(x))'   = e^g(x) · g'(x)
(ln g(x))'  = g'(x) / g(x)
```

For example, take `f(x) = e^(3x)`. The outer derivative keeps `e^(3x)`, and the inner derivative of `3x` is `3`, giving `f'(x) = 3e^(3x)`. Similarly, `ln(5x)` differentiates to `5/(5x) = 1/x`. Remember that `e⁰ = 1`, which makes evaluating these derivatives at zero especially quick.

### 8. Derivatives of sine and cosine

Trigonometric functions model repeating motion like waves, springs, and orbits. In **radians**, the derivatives of sine and cosine follow a clean cycle:

```text
(sin x)' = cos x
(cos x)' = −sin x
```

Watch the minus sign on cosine: as `x` increases past `0`, `cos x` slopes downward from `1`, so its derivative is negative. Always use radians in calculus; degrees introduce an extra scaling factor of `π/180`.

With the chain rule, multiply by the derivative of the angle inside. For `f(x) = cos(2x)`, the outer derivative is `−sin(2x)` and the inner derivative is `2`, so `f'(x) = −2 sin(2x)`. At `x = 0`, `f'(0) = 0`, matching the flat peak of a cosine wave.

### 9. Critical points and optimization

A **critical point** occurs where a function's derivative is zero (`f'(x) = 0`) or undefined. At smooth peaks and valleys—called **local maxima and minima**—the tangent line is completely flat, making critical points the prime candidates for extreme values.

To classify a critical point, check the sign of `f'(x)` on each side. If the slope changes from positive to negative, the point is a **local maximum**; from negative to positive, a **local minimum**.

Consider `h(t) = 6t − t²`. Setting `h'(t) = 6 − 2t = 0` yields `t = 3`. For `t < 3`, `h'(t) > 0` (rising); for `t > 3`, `h'(t) < 0` (falling). So `t = 3` gives the maximum value, `h(3) = 9`. In optimization problems, also check any endpoints of the allowed interval.

### 10. Definite integrals and the Fundamental Theorem

A **definite integral**, written `∫ₐᵇ f(x) dx`, computes the exact **net signed area** under `f(x)` from `x = a` to `x = b`. Instead of adding thousands of thin rectangles, the **Fundamental Theorem of Calculus** connects definite integrals straight to antiderivatives:

```text
∫ₐᵇ f(x) dx = F(b) − F(a)
```

where `F` is any antiderivative of `f`. Notice that `+ C` cancels out when subtracting `F(b) − F(a)`, so you can omit it here.

For example, evaluate `∫₁³ 2x dx`. An antiderivative of `2x` is `F(x) = x²`. Plugging in the upper limit `3` and subtracting the lower limit `1` gives `F(3) − F(1) = 3² − 1² = 9 − 1 = 8`. That represents net change from `1` to `3`.

---

## Intro to electrical engineering

### 1. Voltage, current and Ohm's law

Three core quantities describe every simple electric circuit. **Voltage** (`V`), measured in **volts (V)**, is the electrical push driving charge through a circuit. **Current** (`I`), measured in **amperes or amps (A)**, is the rate of charge flow. **Resistance** (`R`), measured in **ohms (Ω)**, opposes that flow.

**Ohm's law** links all three in one equation:

```text
V = I × R
```

Rearranging gives `I = V / R` and `R = V / I`. Holding voltage fixed, doubling the resistance cuts the current in half.

For example, suppose a `100 Ω` resistor connects across a `12 V` battery. The current flowing through it is `I = 12 V / 100 Ω = 0.12 A` (or `120 mA`, since `1 A = 1,000 mA`). Converting milliamps to amps before multiplying keeps units consistent.

### 2. Series and parallel

Resistors connect in two fundamental patterns. In **series**, components sit end-to-end along a single path, so the **same current** flows through each one and their resistances add directly: `R_total = R1 + R2`.

In **parallel**, components share both endpoints across separate branches, so they share the **same voltage**. Adding a parallel branch creates another path for charge, making total resistance **smaller** than the smallest individual resistor. For two parallel resistors:

```text
R_total = (R1 × R2) / (R1 + R2)
```

For example, two `10 Ω` resistors in parallel give `(10 × 10) / (10 + 10) = 5 Ω`. If you then wire a `2 Ω` resistor in series with that pair, the combined resistance becomes `5 Ω + 2 Ω = 7 Ω`.

### 3. Electrical power

**Power** (`P`), measured in **watts (W)**, is the rate at which a circuit uses or delivers energy as heat, light, or motion. Multiply voltage across a component by the current through it:

```text
P = V × I
```

Combining this with Ohm's law (`V = I × R`) gives two handy shortcuts when you only know two quantities: `P = I² × R` and `P = V² / R`.

For example, a `5 V` microcontroller module drawing `0.4 A` consumes `P = 5 V × 0.4 A = 2 W`. Notice how strongly voltage and current matter in resistors: doubling either the voltage across or the current through a fixed resistor **quadruples** the power it turns into heat, because both appear squared.

### 4. Kirchhoff's current law

A **node** is a junction where two or more circuit branches meet. Electric charge cannot pile up or vanish at a wire junction, which gives **Kirchhoff's current law (KCL)**: the total current entering any node must equal the total current leaving it.

Think of water flowing through a pipe tee—every liter flowing in per second must exit through the outgoing pipes.

Suppose three branches meet at a node. One branch delivers `5 A` into the node, and a second branch carries `2 A` out. Because total current in equals total current out, the third branch must carry `5 A − 2 A = 3 A` **out** of the node. Labeling each arrow clearly as incoming or outgoing prevents sign mistakes when analyzing multi-branch circuits.

### 5. Kirchhoff's voltage law

Walk all the way around any **closed loop** in a circuit and return to your starting point—your net change in electrical potential must be zero. This conservation rule is **Kirchhoff's voltage law (KVL)**: the sum of voltage **rises** (from sources like batteries) equals the sum of voltage **drops** (across components like resistors and LEDs).

Think of hiking a loop trail: every meter you climb up must be matched by meters walked back down to finish at the trailhead.

For example, suppose a `9 V` battery powers three resistors in series. If the first drops `4 V` and the second drops `3 V`, the remaining resistor must drop `9 V − 4 V − 3 V = 2 V`. KVL ensures you account for every volt from supply to ground.

### 6. Voltage dividers

A **voltage divider** uses two resistors in series to tap off a smaller fraction of an input voltage. Because the same current flows through both resistors, the input voltage splits proportionally to their resistances. Measured across the bottom resistor (`R2`, connected to ground), the output voltage is:

```text
V_out = V_in × R2 / (R1 + R2)
```

For example, connect a `10 V` supply across a `4 kΩ` top resistor (`R1`) and a `1 kΩ` bottom resistor (`R2`). Total resistance is `5 kΩ`, so the bottom resistor gets `1/5` of the supply: `V_out = 10 V × 1 / 5 = 2 V`, while the top resistor drops the other `8 V`. Voltage dividers work best for low-current reference signals rather than powering heavy loads.

### 7. Choosing an LED resistor

An LED needs a **series resistor** to limit its current; connected straight to a battery, it draws far too much current and burns out. To size the resistor, find how much voltage the resistor must absorb by subtracting the LED's **forward voltage** (`V_LED`) from the supply voltage (`V_supply`), then apply Ohm's law:

```text
R = (V_supply − V_LED) / I_LED
```

Remember to convert target current from milliamps to amps (`1 mA = 0.001 A`).

For example, powering a red LED (`V_LED = 2 V`) at `15 mA` (`0.015 A`) from a `5 V` supply requires the resistor to drop `5 V − 2 V = 3 V`. Dividing gives `R = 3 V / 0.015 A = 200 Ω`. If the exact value is unavailable, pick the next **higher** standard resistor to keep the LED safely below its max current.

### 8. Resistor power ratings

Every resistor turns electrical energy into heat, and its **power rating** (commonly `0.25 W`, `0.5 W`, or `1 W`) tells you the maximum heat it can safely shed without overheating or failing. Calculate the actual dissipation using `P = V × I`, `P = I² × R`, or `P = V² / R`, then choose a resistor rated **higher** than that value—engineers commonly use at least a `2×` safety margin so parts stay cool.

For example, a `250 Ω` resistor with `5 V` across it dissipates `P = 5² / 250 = 25 / 250 = 0.1 W`. A standard quarter-watt (`0.25 W`) resistor comfortably clears the `2×` margin (`0.2 W`), whereas an eighth-watt (`0.125 W`) part would run too close to its limit.

### 9. Capacitance and stored charge

A **capacitor** stores electrical energy in an electric field between two conductive plates separated by an insulator. **Capacitance** (`C`), measured in **farads (F)**—usually microfarads (`μF`, millionths of a farad)—measures how much charge a capacitor stores per volt across its plates:

```text
Q = C × V
```

Here `Q` is stored charge in **coulombs (C)**, or **microcoulombs (μC)** when `C` is in `μF` and `V` is in volts.

For example, a `100 μF` capacitor charged to `10 V` holds `Q = 100 μF × 10 V = 1,000 μC` of charge. Unlike a resistor that burns energy as heat, a capacitor stores energy temporarily and can release it quickly—making it ideal for smoothing voltage dips and building timing circuits.

### 10. RC time constants

When a capacitor charges or discharges through a resistor, its voltage follows a smooth curve instead of jumping instantly. The **RC time constant**, written `τ` (Greek letter tau), sets the pace of that curve:

```text
τ = R × C
```

With `R` in ohms and `C` in farads, `τ` is in **seconds (s)**. Watch the prefixes: `kΩ` (`10³ Ω`) multiplied by `mF` (`10⁻³ F`) cancels cleanly, while `kΩ` times `μF` (`10⁻⁶ F`) gives milliseconds (`10⁻³ s`).

For example, a `10 kΩ` (`10,000 Ω`) resistor and a `22 μF` (`0.000022 F`) capacitor yield `τ = 10,000 × 0.000022 = 0.22 s`. After `1τ`, a charging capacitor reaches about 63% of its final voltage; after `5τ`, it is over 99% charged.

---

## Binary basics

### 1. Counting in binary

Everyday decimal uses ten digits (`0`–`9`), where each place is worth ten times the one to its right. **Binary** uses only two digits—`0` and `1`—because electronic circuits distinguish two voltage levels cleanly. Each binary place is worth **double** the place to its right: `..., 16, 8, 4, 2, 1`.

To convert binary to decimal, add the place values that hold a `1`:

```text
1010 = 8 + 0 + 2 + 0 = 10
```

Counting up works just like decimal, except you carry as soon as you pass `1`: `0, 1, 10, 11, 100, 101`. Notice that a `0` in the rightmost (`1`s) place always marks an even number, while a `1` marks an odd number.

### 2. Bytes and hexadecimal

One binary digit is a **bit**, and eight bits grouped together make a **byte**. An unsigned byte represents values from `0` (`00000000`) to `255` (`11111111`)—256 distinct patterns in total.

Long strings of ones and zeros are hard for humans to scan, so programmers use **hexadecimal** (base 16). Hex uses `0`–`9` for zero through nine, then `A`–`F` for 10 through 15. One hex digit equals **exactly four bits**, so any byte fits neatly into two hex digits. The prefix `0x` marks a hex literal:

```text
0x3C = 3 × 16 + 12 = 60
```

In binary, `3` is `0011` and `C` (`12`) is `1100`, so `0x3C` immediately reads as `00111100`.

### 3. AND, OR, XOR and NOT

Bitwise logic operators work on individual bit columns independently, ignoring carries:

- **AND:** `1` only if both bits are `1`.
- **OR:** `1` if at least one bit is `1`.
- **XOR** (exclusive OR): `1` if the two bits are **different**.
- **NOT:** flips every bit (`0` becomes `1`, `1` becomes `0`).

For example, compare `1010` and `0110` column by column:

```text
1010 AND 0110 = 0010   (only column 2 has two 1s)
1010 OR  0110 = 1110   (only column 1 has two 0s)
1010 XOR 0110 = 1100   (columns 8 and 4 differ)
```

Notice that `NOT 1010` (in 4 bits) is `0101`. These exact operations power bit testing, masking, and x86's `and`, `or`, and `xor` instructions.

### 4. Bit shifts

A **bit shift** slides every bit in a pattern left or right, filling newly opened positions with `0`s and dropping any bits that fall off the edge.

A **left shift** (`<<`) moves bits toward higher place values, multiplying an unsigned value by `2` for each position shifted (as long as no `1` bits overflow off the left). A **right shift** (`>>`) slides bits toward lower place values, dividing by `2` each time and discarding any remainder.

For example, take `0011` (`3` in decimal):

```text
0011 << 2 = 1100   (3 × 4 = 12)
1100 >> 1 = 0110   (12 ÷ 2 = 6)
```

Shifts let computers multiply and divide by powers of two effortlessly, and help pack or unpack data fields inside bytes.

### 5. Negative numbers

Hardware has no minus sign—only `0` and `1`—so computers represent signed integers with **two's complement**. The leftmost bit acts as the **sign bit**: `0` for zero or positive numbers, and `1` for negative numbers.

To negate any value in two's complement, follow two steps: **flip every bit, then add 1**. For example, find `−3` in 8 bits starting from `3` (`00000011`):

```text
Start (+3):    00000011
Flip bits:     11111100
Add 1:         11111101   (-3 in 8-bit two's complement)
```

Two's complement gives zero a single unique encoding (`00000000`) and allows standard binary addition hardware to handle both positive and negative values using the exact same circuitry.

### 6. Adding binary numbers

Adding binary numbers follows the exact same column-by-column method as decimal, except you **carry at 2 instead of 10**. There are only four bit-addition facts to remember:

```text
0 + 0 = 0
0 + 1 = 1
1 + 1 = 10   (write 0, carry 1)
1 + 1 + 1 = 11   (write 1, carry 1)
```

Work from right to left, carrying into the next column whenever a sum reaches `2` or `3`. Here is `0101 + 0011` (`5 + 3`):

```text
carry:  1110
        0101   (5)
      + 0011   (3)
      ------
        1000   (8)
```

If a carry pops out past the leftmost bit of a fixed width, unsigned arithmetic keeps that extra bit as a carry-out (`CF = 1` in x86).

### 7. Subtracting binary numbers

You can subtract binary numbers directly by borrowing `2` from the next column left whenever you need `0 − 1`, or you can use a cleaner trick built on two's complement: **add the negative of the second number** (`A − B = A + (−B)`).

Both methods give the same answer, and the two's-complement method double-checks borrows reliably. For example, compute `1010 − 0011` (`10 − 3`) in 5 bits:

```text
00011 (+3) → flip 11100 → add 1 = 11101 (−3)
  01010  (10)
+ 11101  (−3)
-------
1 00111  (drop extra carry bit → 00111 = 7)
```

In fixed-width two's complement, ignoring the carry-out beyond the top bit leaves the exact difference `00111` (`7`). Check with decimal: `10 − 3 = 7`.

### 8. Bit masks

A **bit mask** is a binary pattern paired with a bitwise operator to read or change only selected bits while leaving every other bit untouched. Each operator serves a clear masking job:

- **AND** with `1` keeps a bit; with `0` **clears** (zeros) it.
- **OR** with `1` **sets** a bit to `1`; with `0` keeps it.
- **XOR** with `1` **toggles** (flips) a bit; with `0` keeps it.

For example, suppose a control byte is `10101100` and you want to clear its top four bits while preserving the lower four. Apply `AND` with mask `00001111`:

```text
  10101100   (data)
& 00001111   (mask: clear upper 4, keep lower 4)
----------
  00001100
```

Masks let firmware inspect single sensor flags or toggle hardware pins without disturbing neighboring settings.

### 9. Text stored as bytes

Inside memory, letters, digits, and punctuation are stored as numbers. **ASCII** (American Standard Code for Information Interchange) assigns each basic English character a 7-bit code stored inside an 8-bit byte (with the top bit set to `0`).

Notice how orderly the table is: uppercase `'A'` is `65` (`01000001`), `'C'` is `67`, and each step forward in the alphabet adds 1. Lowercase letters sit exactly 32 higher—`'a'` is `97` (`01100001`)—which means only a single bit (`32`) separates uppercase from lowercase. Digits `'0'`–`'9'` occupy `48`–`57`, and space is `32`.

For example, `'A'` (`65`) in binary is `01000001`, because `64 + 1 = 65`. Always include the leading `0` when writing a full 8-bit ASCII byte.

### 10. Signed ranges and overflow

A fixed number of bits can only encode finitely many values. In an `n`-bit **signed two's-complement** integer, one bit encodes the sign, leaving `2ⁿ⁻¹` negative values and `2ⁿ⁻¹` non-negative values (zero plus positives):

```text
minimum = −2ⁿ⁻¹     maximum = 2ⁿ⁻¹ − 1
```

Notice the slight asymmetry: there is always one more negative value than positive value because `0` occupies a non-negative pattern.

For example, a **4-bit** signed integer holds `−2³ = −8` (`1000`) through `2³ − 1 = 7` (`0111`). If you add `5 + 4` in 4 bits (`0101 + 0100 = 1001`), the true answer `9` does not fit! The bit pattern `1001` flips sign and reads as `−7`. That wraparound across the boundary is **signed overflow** (`OF = 1`).

---

## Geometry

### 1. Angles

An **angle** measures the amount of turn between two rays sharing a vertex, usually measured in **degrees** (`°`). One full rotation is `360°`. Three benchmark names help classify angles quickly:

- **Right angle:** exactly `90°` (a square corner).
- **Acute angle:** less than `90°`.
- **Obtuse angle:** between `90°` and `180°`.

Two angle sums come up constantly. Angles meeting along a **straight line** add to `180°` (called *supplementary*), and angles meeting around a single point form a **full turn** of `360°`.

For example, if two angles form a straight line and one measures `130°`, the other is `180° − 130° = 50°`. If three angles surround a point and two are `110°` and `140°`, the third is `360° − 250° = 110°`.

### 2. Triangles

A **triangle** is a closed three-sided polygon, and its three interior angles **always add to `180°`** regardless of the triangle's size or shape. Knowing any two angles therefore determines the third immediately.

Triangles are also named by their equal sides:

- **Equilateral:** three equal sides (and three equal `60°` angles).
- **Isosceles:** at least two equal sides (and two equal angles opposite them).
- **Scalene:** all three sides have different lengths.

For example, suppose a triangle has angles `40°` and `85°`. Their sum is `125°`, leaving `180° − 125° = 55°` for the third angle. Because all three angles differ (`40°`, `55°`, `85°`), it is scalene and acute—no angle reaches `90°`.

### 3. Perimeter and area

Two measurements describe the size of a flat shape. **Perimeter** is the total distance around the outside boundary, measured in linear units (like `cm` or `m`). **Area** is the space enclosed inside the shape, measured in square units (like `cm²` or `m²`).

For a rectangle, add all four sides for perimeter and multiply adjacent sides for area. For a triangle, multiply base by perpendicular height, then divide by 2—because a triangle is half of a matching rectangle:

```text
rectangle area = width × height
triangle area  = (base × height) ÷ 2
```

For example, a `6 cm` by `4 cm` rectangle has perimeter `6 + 4 + 6 + 4 = 20 cm` and area `6 × 4 = 24 cm²`. A triangle with base `8 cm` and height `5 cm` has area `(8 × 5) ÷ 2 = 20 cm²`.

### 4. Circles

Every point on a **circle** lies the same distance from its center. That distance is the **radius** (`r`), while the **diameter** (`d`) stretches all the way across through the center (`d = 2r`).

Circles connect straight lengths to curves through **pi** (`π ≈ 3.14`), the constant ratio of any circle's boundary to its width:

```text
circumference = π × diameter = 2πr
area          = π × radius²
```

Note whether a question asks for an **exact answer** (written with `π`) or a **decimal estimate** using `π = 3.14`. For example, a circle with radius `7 cm` has diameter `14 cm`, circumference `14π cm` (`≈ 43.96 cm`), and area `π × 7² = 49π cm²` (`≈ 153.86 cm²`).

### 5. The Pythagorean theorem

In any **right triangle** (one with a `90°` angle), the longest side sits directly opposite the right angle and is called the **hypotenuse** (`c`). The two shorter sides meeting at the right angle are the legs (`a` and `b`).

The **Pythagorean theorem** relates all three side lengths:

```text
a² + b² = c²
```

Square both legs, add them, and take the square root to find the hypotenuse. For example, consider a right triangle with legs `5 cm` and `12 cm`:

```text
5² + 12² = 25 + 144 = 169
c = √169 = 13 cm
```

Remember this theorem applies **only** to right triangles. To find a missing leg instead of the hypotenuse, rearrange first: `a² = c² − b²`.

### 6. Quadrilaterals

A **quadrilateral** is any closed four-sided shape. Drawing a single diagonal splits it into two triangles, so its four interior angles **always add to `360°`** (`2 × 180°`).

Special quadrilaterals gain extra symmetry:

- **Parallelogram:** opposite sides are parallel and equal in length.
- **Rectangle:** a parallelogram with four `90°` angles.
- **Rhombus:** a parallelogram with four equal sides.
- **Square:** both a rectangle and a rhombus (four equal sides and four `90°` angles).
- **Trapezoid:** at least one pair of parallel sides.

For example, if three angles of a quadrilateral measure `70°`, `110°`, and `85°`, their sum is `265°`. The fourth angle must be `360° − 265° = 95°`. Checking the sum catches sketch errors fast.

### 7. Scale and similarity

Two shapes are **similar** when they have the exact same shape—matching angles—but potentially different sizes, like a room and its scale blueprint. The constant multiplier connecting matching lengths is the **scale factor** (`k`):

```text
new length = original length × k
new area   = original area × k²
```

Notice the difference: doubling every side length doubles the perimeter, but it **quadruples** the area (`2² = 4`).

For example, suppose a small triangle has a `3 cm` side corresponding to a `9 cm` side on a larger similar triangle. The scale factor is `k = 9 ÷ 3 = 3`. Another small side of `2 cm` therefore corresponds to `2 × 3 = 6 cm` on the large triangle, and the large triangle's area is `9×` greater.

### 8. Transformations and symmetry

A rigid **transformation** moves a shape without stretching or warping it, keeping side lengths and angles intact:

- **Translation:** slides every point by the same shift left/right and up/down.
- **Rotation:** turns the shape around a fixed center point by a given angle.
- **Reflection:** flips the shape across a mirror line, reversing its orientation.

A shape has **line symmetry** if a mirror line divides it into two halves that fold cleanly onto each other. On the coordinate plane, reflecting a point `(x, y)` across the **x-axis** flips the sign of `y` to `(x, −y)`, while reflecting across the **y-axis** flips the sign of `x` to `(−x, y)`. For example, reflecting `(2, 5)` across the x-axis lands at `(2, −5)`.

### 9. The coordinate plane

The **coordinate plane** locates points using two perpendicular number lines meeting at the origin `(0, 0)`: the horizontal **x-axis** and vertical **y-axis**. Every point is written as an **ordered pair** `(x, y)`—read horizontal position first, vertical position second.

When two points share the same `y`-coordinate, they lie on a horizontal line, and the distance between them is simply the difference between their `x`-values: `|x₂ − x₁|`. Similarly, points sharing the same `x`-coordinate have vertical distance `|y₂ − y₁|`.

For example, points `(3, 2)` and `(3, 9)` share `x = 3`. Their vertical distance is `|9 − 2| = 7` units. Using absolute value ensures distance is always zero or positive.

### 10. Composite shapes and floor plans

Real rooms and designs are rarely a single neat rectangle—they are **composite shapes** built by joining simpler pieces (like rectangles and triangles) or cutting openings out of larger shapes.

To find total area, **decompose** the plan into non-overlapping simple shapes, compute each area separately, and add them (or subtract any cutout area). Keep every dimension in the **same unit** first.

For example, suppose an L-shaped studio consists of a `6 m` by `5 m` main room plus a `2 m` by `3 m` entryway. Splitting at the seam gives:

```text
main room: 6 × 5 = 30 m²
entryway:  2 × 3 =  6 m²
total:    30 + 6 = 36 m²
```

Labeling missing edge lengths carefully before multiplying prevents double-counting overlapping corners in a floor plan.
