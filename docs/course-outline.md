# Learning Zone: ten-section course outline

This outline keeps every existing lesson in its current position and appends lessons until each course has exactly ten sections. The current `main` branch has 5 x86 lessons, 4 Calculus lessons, 3 electrical engineering lessons, 5 Binary lessons, and 5 Geometry lessons. Therefore, this adds 5, 6, 7, 5, and 5 lessons respectively (28 additions total).

## x86 assembly

1. **Registers and mov** — Explain registers as CPU storage and use `mov` to copy values.
2. **Adding and subtracting** — Change register values with `add` and `sub` and interpret basic flags.
3. **inc, dec and imul** — Increment, decrement, and multiply register values.
4. **Compare, jump and loop** — Compare values, branch on conditions, and repeat a simple loop.
5. **The stack: push and pop** — Use the stack's last-in, first-out behavior and track `esp`.
6. **Bitwise logic: and, or and xor** — Apply bitwise instructions to set, clear, and toggle bits.
7. **Reading the flags** — Relate arithmetic results to ZF, SF, CF, and OF.
8. **Signed comparisons and conditional jumps** — Choose `jg`, `jl`, `jge`, and `jle` for signed comparisons.
9. **Designing reliable loops** — Build loops with clear counters, exit conditions, and accumulated results.
10. **Saving and restoring registers on the stack** — Preserve register values with balanced `push` and `pop` operations.

## Calculus 1

1. **Limits** — Describe a function's value as its input approaches a point.
2. **Derivatives and the power rule** — Differentiate powers and constants using the power rule.
3. **The chain rule** — Differentiate composite functions by combining outer and inner rates of change.
4. **Integrals** — Connect antiderivatives to signed area and include the constant of integration.
5. **The product rule** — Differentiate products of two changing functions.
6. **The quotient rule** — Differentiate one function divided by another.
7. **Exponential and logarithmic derivatives** — Differentiate exponential and natural-log functions and apply the chain rule.
8. **Derivatives of sine and cosine** — Differentiate basic trigonometric functions and simple compositions.
9. **Critical points and optimization** — Use derivatives to locate and classify candidate extrema.
10. **Definite integrals and the Fundamental Theorem** — Evaluate net change and signed area from an antiderivative.

## Intro to electrical engineering

1. **Voltage, current and Ohm's law** — Relate voltage, current, and resistance with `V = I × R`.
2. **Series and parallel** — Combine resistors and identify which quantities are shared.
3. **Electrical power** — Calculate power and connect `P = V × I` to Ohm's law.
4. **Kirchhoff's current law** — Apply charge conservation at a circuit node.
5. **Kirchhoff's voltage law** — Add voltage rises and drops around a closed loop.
6. **Voltage dividers** — Find the output voltage across part of a series resistor chain.
7. **Choosing an LED resistor** — Select a current-limiting resistor from supply and LED values.
8. **Resistor power ratings** — Calculate resistor dissipation and choose a safe rating margin.
9. **Capacitance and stored charge** — Relate a capacitor's charge, voltage, and capacitance.
10. **RC time constants** — Predict the basic charging and discharging pace of a resistor-capacitor circuit.

## Binary basics

1. **Counting in binary** — Read and write positional binary numbers using powers of two.
2. **Bytes and hexadecimal** — Group bits into bytes and convert between binary, decimal, and hexadecimal.
3. **AND, OR, XOR and NOT** — Evaluate the basic bitwise logic operations.
4. **Bit shifts** — Predict how left and right shifts change a bit pattern and its value.
5. **Negative numbers** — Represent small signed values with two's complement.
6. **Adding binary numbers** — Add binary digits and carry between bit positions.
7. **Subtracting binary numbers** — Subtract small binary values and check results with two's complement.
8. **Bit masks** — Use AND, OR, and XOR masks to inspect, set, clear, and toggle selected bits.
9. **Text stored as bytes** — Interpret simple ASCII character codes as byte values.
10. **Signed ranges and overflow** — Determine an n-bit signed range and recognize when a result cannot fit.

## Geometry

1. **Angles** — Classify angles and use straight-line and full-turn angle sums.
2. **Triangles** — Use triangle angle sums and identify common triangle types.
3. **Perimeter and area** — Calculate boundary length and area for rectangles and triangles.
4. **Circles** — Relate radius, diameter, circumference, and area.
5. **The Pythagorean theorem** — Find a missing side of a right triangle from the other two.
6. **Quadrilaterals** — Identify common four-sided shapes and use their angle and side properties.
7. **Scale and similarity** — Use scale factors to compare corresponding lengths and areas.
8. **Transformations and symmetry** — Describe translations, rotations, reflections, and lines of symmetry.
9. **The coordinate plane** — Locate points and calculate horizontal and vertical distances.
10. **Composite shapes and floor plans** — Combine shape areas and dimensions to plan a simple room layout.
