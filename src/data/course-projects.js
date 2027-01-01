export const CALC_PARTS = [
{t:"Smooth approach",task:"Mission control is tracking your rocket’s height. Use limits to predict where the data is heading.",qs:[
["A test rocket’s height is `h(t) = t² + 3t` metres after `t` seconds. What is `lim h(t)` as `t → 4`?",28,"Substitute `t = 4`: `16 + 12 = 28`."],
["The telemetry formula `(t² − 9)/(t − 3)` is undefined at `t = 3`. What is its limit as `t → 3`?",6,"Simplify to `t + 3`; as `t → 3` it approaches 6."]]},
{t:"Lift-off velocity",task:"The power rule turns a height function into a velocity function.",qs:[
["A rocket’s height is `h(t) = 5t² + 4t`. What is `h'(t)`?",["`10t + 4`","`5t + 4`","`10t`"],0,"Differentiate term by term: `10t + 4`."],
["Using that velocity, what is `h'(3)` in metres per second?",34,"`10 × 3 + 4 = 34`."]]},
{t:"Burning fuel",task:"Fuel mass drops as a composite function of time. Differentiate from the outside in.",qs:[
["The fuel mass is `m(t) = (2t + 1)³`. What is `dm/dt`?",["`6(2t + 1)²`","`3(2t + 1)²`","`6t(2t + 1)²`"],0,"`3(2t + 1)²` times the inside derivative 2 gives `6(2t + 1)²`."],
["What is `dm/dt` at `t = 2`, in kilograms per second?",150,"`6 × (2 × 2 + 1)² = 6 × 25 = 150`."]]},
{t:"Fuel from flow rate",task:"Integration adds up a rate over time to recover a total.",qs:[
["Fuel flows at `r(t) = 6t` litres per second. Which is the antiderivative `∫6t dt`?",["`3t² + C`","`6t² + C`","`3t + C`"],0,"Raise the power and divide by 2: `3t²`, plus the constant `C`."],
["How many litres flow from `t = 0` to `t = 4` seconds?",48,"`3t²` from 0 to 4 gives `3 × 16 = 48` litres."]]},
{t:"Thrust check",task:"Thrust is a product of two changing factors: throttle setting and burn time.",qs:[
["The thrust is `F(t) = t²(t + 5)`. What is `F'(t)`?",["`3t² + 10t`","`2t + 5`","`2t(t + 5)`"],0,"`F' = 2t(t + 5) + t²(1) = 3t² + 10t`."],
["What is `F'(2)` in newtons per second?",32,"`3 × 4 + 10 × 2 = 32`."]]},
{t:"Efficiency ratio",task:"Efficiency compares useful power to total power, so it is a quotient.",qs:[
["Efficiency is `E(t) = 3t/(t + 1)`. What is `E'(t)`?",["`3/(t + 1)²`","`3/(t + 1)`","`(3t)/(t + 1)²`"],0,"Quotient rule: `(3(t + 1) − 3t)/(t + 1)² = 3/(t + 1)²`."],
["What is `E'(2)`, to two decimal places?",0.33,"`3/(2 + 1)² = 3/9 ≈ 0.33`."]]},
{t:"Sensor decay",task:"Radio signals and sensor readings often follow exponential or logarithmic curves.",qs:[
["What is the derivative of `e³ᵗ` with respect to `t`?",["`3e³ᵗ`","`e³ᵗ`","`3t e³ᵗ`"],0,"For `eᵏᵗ` the derivative is `k eᵏᵗ`."],
["A sensor reading is `s(t) = ln(4t)`. What is `s'(2)`?",0.5,"`s'(t) = 1/t`, so `s'(2) = 0.5`."]]},
{t:"Guidance wobble",task:"The rocket’s guidance signal oscillates. Differentiate sine and cosine to track its rate of change.",qs:[
["What is the derivative of `sin(3t)` with respect to `t`?",["`3cos(3t)`","`cos(3t)`","`−3cos(3t)`"],0,"Chain rule: `cos(3t)` times 3."],
["The signal is `s(t) = 2cos(t)`. What is `s'(π/2)`?",-2,"`s'(t) = −2sin(t)`; `sin(π/2) = 1`, so `s'(π/2) = −2`."]]},
{t:"Peak altitude",task:"Find the rocket’s highest point by locating where the derivative is zero.",qs:[
["The height is `h(t) = −t² + 8t + 1` metres. At what time `t` is the derivative zero?",4,"`h'(t) = −2t + 8 = 0` gives `t = 4`."],
["What is the rocket’s maximum height at that time, in metres?",17,"`h(4) = −16 + 32 + 1 = 17` m. The downward parabola makes it a maximum."]]},
{t:"Touchdown total",task:"Use the Fundamental Theorem to total the rocket’s net change from a rate.",qs:[
["The rocket’s vertical speed is `v(t) = 2t + 1` m/s. What is the net change in height from `t = 1` to `t = 4`?",18,"An antiderivative is `t² + t`: `(16 + 4) − (1 + 1) = 18` m."],
["For `v(t) = 6t`, what is the net change from `t = 0` to `t = 3`?",27,"An antiderivative is `3t²`, so `3 × 3² = 27`."]]}];

export const EE_PARTS = [
{t:"First measurement",task:"You are designing an LED indicator for a 9 V battery. Start by checking how voltage, current and resistance relate.",qs:[
["A 9 V supply is connected across a `450 Ω` resistor. What current flows, in amps?",0.02,"`I = V / R = 9 / 450 = 0.02` A."],
["Which formula is Ohm’s law?",["`V = I × R`","`V = I / R`","`I = V × R`"],0,"Voltage equals current times resistance."]]},
{t:"Resistor networks",task:"Before choosing the LED resistor, practise combining resistors.",qs:[
["A `220 Ω` resistor and a `330 Ω` resistor are in series. What is the total resistance in ohms?",550,"Series resistances add: `220 + 330 = 550 Ω`."],
["The same `220 Ω` and `330 Ω` resistors are placed in parallel. What is the total resistance, in ohms, to the nearest whole ohm?",132,"`220 × 330 / (220 + 330) = 132 Ω`."]]},
{t:"Heat check",task:"Resistors turn electrical energy into heat, so power matters in the LED circuit.",qs:[
["A resistor has 7 V across it and carries 0.02 A. How many watts does it dissipate?",0.14,"`P = V × I = 7 × 0.02 = 0.14` W."],
["Which formula gives power from voltage and resistance?",["`P = V² / R`","`P = V / R`","`P = V × R`"],0,"`P = VI` and `I = V/R` together give `P = V²/R`."]]},
{t:"Current at a node",task:"At every junction in a circuit, the current entering must equal the current leaving.",qs:[
["30 mA enters a node. Two outgoing branches carry 12 mA and 8 mA. How many milliamps leave through the third branch?",10,"`30 − 12 − 8 = 10` mA."],
["Kirchhoff’s current law is based on which conservation principle?",["Conservation of charge","Conservation of energy","Conservation of mass"],0,"Charge does not pile up at a node: what enters must leave."]]},
{t:"Voltage around the loop",task:"In the LED loop, the battery’s voltage is shared between the LED and its resistor.",qs:[
["A 9 V battery drives an LED that drops 2 V in series with a resistor. How many volts are across the resistor?",7,"`9 − 2 = 7` V."],
["Around any closed loop, what is the sum of all voltage rises and drops?",["0 V","9 V","It depends on the current"],0,"Kirchhoff’s voltage law: rises and drops cancel around a closed loop."]]},
{t:"A sensor tap",task:"A voltage divider lets you tap a smaller voltage from the battery for a sensor input.",qs:[
["A divider has `6 kΩ` from 9 V to the output and `3 kΩ` from the output to ground. What is the output voltage in volts?",3,"`9 × 3 / (6 + 3) = 3` V."],
["If the top resistor increases, what happens to the output voltage?",["It falls","It rises","It stays the same"],0,"A larger top resistance drops more voltage, leaving less for the output."]]},
{t:"Sizing the resistor",task:"Now size the current-limiting resistor for the 9 V battery, a 2 V LED drop and a target current of 20 mA (0.02 A).",qs:[
["What resistance is needed, in ohms?",350,"`R = (9 − 2) / 0.02 = 350 Ω`."],
["Only standard values such as `330 Ω` and `390 Ω` are sold. Which should you choose to keep the current at or below 20 mA?",["`390 Ω`","`330 Ω`","Either one is safe"],0,"`390 Ω` raises the resistance so current stays below 20 mA; `330 Ω` would allow more."]]},
{t:"Checking the rating",task:"A resistor must be rated for more power than it actually dissipates.",qs:[
["The `350 Ω` resistor carries 0.02 A. How many watts does it dissipate?",0.14,"`P = I²R = 0.02² × 350 = 0.14` W."],
["Which standard power rating leaves a safe margin above 0.14 W?",["0.25 W","0.125 W","0.1 W"],0,"0.25 W is about 1.8 times the dissipation; the others are below it."]]},
{t:"Adding a capacitor",task:"Add a 100 µF capacitor across the supply to steady the LED’s voltage.",qs:[
["A `100 µF` capacitor is charged to 9 V. What charge does it store, in microcoulombs (µC)?",900,"`Q = CV = 100 µF × 9 V = 900 µC`."],
["If the voltage doubles while capacitance stays the same, what happens to the stored charge?",["It doubles","It halves","It stays the same"],0,"`Q = CV`, so charge is proportional to voltage."]]},
{t:"Switch-off fade",task:"The capacitor discharges through a 10 kΩ resistor. Find how fast the voltage fades.",qs:[
["A `10 kΩ` resistor and a `100 µF` capacitor form an RC circuit. What is the time constant in seconds?",1,"`τ = RC = 10 000 Ω × 0.0001 F = 1` s."],
["After one time constant, about what percentage of the initial voltage remains on a discharging capacitor?",["About 37%","About 63%","About 50%"],0,"Each time constant discharges the capacitor to about 36.8% of its starting voltage."]]}];

export const BIN_PARTS = [
{t:"First intercepted byte",task:"A secret message has arrived as bytes. Start by reading the first byte as a decimal number.",qs:[
["The first byte is `01001000`. What is it in decimal?",72,"`64 + 8 = 72`."],
["How much is the leftmost bit of an 8-bit byte worth?",["128","64","256"],0,"In an 8-bit byte the place values run from 128 down to 1."]]},
{t:"Reading hex",task:"The next byte arrived in hexadecimal. Convert it to find the next letter’s code.",qs:[
["Convert `0x45` to decimal.",69,"`4 × 16 + 5 = 69`."],
["Which hexadecimal value equals decimal 76?",["`0x4C`","`0xC4`","`0x76`"],0,"76 = 4×16 + 12, and 12 is C, so `0x4C`."]]},
{t:"Unmasking bits",task:"Some bytes are scrambled with bitwise logic. Evaluate the gates to see what comes through.",qs:[
["What is `0110 XOR 0011`?",["`0101`","`0111`","`0011`"],0,"XOR gives 1 where the bits differ: `0101`."],
["What is `NOT 1010` in 4 bits?",["`0101`","`1010`","`1111`"],0,"NOT flips every bit."]]},
{t:"Shifting the pattern",task:"A shift moves bits into new positions. Predict the result before you decode.",qs:[
["What is `00010010 << 1` in decimal?",36,"A left shift doubles the value: `18 × 2 = 36`."],
["What is `10100 >> 2` in decimal?",5,"Each right shift halves: `20 → 10 → 5`."]]},
{t:"Signed temperature",task:"One byte came from a temperature sensor using two’s complement.",qs:[
["As an 8-bit signed number, what is `11111011` in decimal?",-5,"Flip the bits and add 1: `00000101` is 5, so the value is `−5`."],
["Which 8-bit pattern represents −3 in two’s complement?",["`11111101`","`10000011`","`11111100`"],0,"3 is `00000011`; flip to `11111100`, add 1, and get `11111101`."]]},
{t:"Adding binary",task:"Add the incoming binary values, carrying when a column reaches two.",qs:[
["What is `0101 + 0011`?",["`1000`","`0111`","`1001`"],0,"`5 + 3 = 8`, which is `1000` in binary."],
["What is `0110 + 0111` in decimal?",13,"`0110` is 6 and `0111` is 7, so the sum is 13."]]},
{t:"Subtracting binary",task:"Subtract binary values and check your answer with two’s complement.",qs:[
["What is `1000 − 0011`?",["`0101`","`1101`","`1011`"],0,"`8 − 3 = 5`, which is `0101`."],
["What is `0111 − 0010` in decimal?",5,"`7 − 2 = 5`."]]},
{t:"Masking the payload",task:"Use masks to inspect, set, clear, or flip chosen bits of the message bytes.",qs:[
["What is `10101100 AND 00001111`?",["`00001100`","`10100000`","`10101111`"],0,"AND keeps only bits where both are 1; this mask keeps the low four bits."],
["What is `10101010 XOR 11110000`?",["`01011010`","`10101010`","`00000000`"],0,"XOR with 1s toggles the top four bits, giving `01011010`."]]},
{t:"Bytes into letters",task:"Time to read the message. ASCII maps each character to a byte value.",qs:[
["Which word do the bytes `01001000 01000101 01001100 01001100 01001111` spell?",["HELLO","HELP","HALLO"],0,"72, 69, 76, 76, 79 are H, E, L, L, O in ASCII."],
["Which byte is the ASCII code for `A` (65)?",["`01000001`","`01000101`","`10000001`"],0,"`65 = 64 + 1`, so `01000001`."]]},
{t:"Checking the limits",task:"Before you trust the decoded message, check whether signed values fit in their byte.",qs:[
["What is the range of an 8-bit signed (two’s complement) integer?",["−128 to 127","−127 to 128","0 to 255"],0,"One sign bit leaves 7 value bits: −128 through 127."],
["What is the smallest number of bits `n` needed to store every signed value from −50 to 50?",7,"`n` bits hold −2ⁿ⁻¹ to 2ⁿ⁻¹−1. Seven bits give −64 to 63; six bits only reach −32 to 31."]]}];

export const GEO_PARTS = [
{t:"Room corners",task:"You are laying out a room on paper. Start by checking the angles where the walls meet.",qs:[
["A straight wall line is split by a corner into a `110°` angle and a second angle. What is the second angle in degrees?",70,"Angles on a straight line add to 180°: `180 − 110 = 70`."],
["An angle of `135°` is best described as what kind of angle?",["Obtuse","Acute","Right"],0,"It is between 90° and 180°."]]},
{t:"Triangular gable",task:"The plan has a triangular gable above one wall. Use triangle rules to check its shape.",qs:[
["A right triangle has one angle of `90°` and another of `35°`. What is the third angle in degrees?",55,"`180 − 90 − 35 = 55`."],
["An equilateral triangle has three equal angles. What is each angle?",["`60°`","`90°`","`45°`"],0,"`180° ÷ 3 = 60°`."]]},
{t:"Floor area",task:"Measure the rectangular room and the triangular porch to estimate flooring.",qs:[
["A rectangular room is 5 m long and 4 m wide. What is its area in square metres?",20,"`5 × 4 = 20` m²."],
["What is the perimeter of that 5 m by 4 m room, in metres?",18,"`2 × (5 + 4) = 18` m."],
["A triangular porch has base 4 m and height 3 m. What is its area in square metres?",6,"`base × height ÷ 2 = 4 × 3 ÷ 2 = 6` m²."]]},
{t:"Round window",task:"A circular window will sit in one wall. Use π = 3.14 to size it.",qs:[
["A circular window has radius 2 m. What is its diameter in metres?",4,"`2 × radius = 4` m."],
["Using π = 3.14, what is the window’s area in square metres?",12.56,"`πr² = 3.14 × 2² = 12.56` m²."]]},
{t:"Checking square corners",task:"Make sure the walls meet at right angles by checking the floor diagonal.",qs:[
["A rectangular room is 6 m by 8 m. What is its diagonal in metres?",10,"`√(6² + 8²) = √100 = 10` m."],
["A right triangle has legs 9 m and 12 m. What is its hypotenuse in metres?",15,"`√(9² + 12²) = √225 = 15` m."]]},
{t:"Four-sided shapes",task:"Some parts of the plan use quadrilaterals. Use their angle properties to fill in missing measurements.",qs:[
["A parallelogram has one angle of `65°`. What is the adjacent angle in degrees?",115,"Adjacent angles in a parallelogram are supplementary: `180 − 65 = 115`."],
["Which quadrilateral has four right angles and equal opposite sides?",["Rectangle","Trapezoid","Rhombus"],0,"A rectangle has four right angles; a rhombus need not."]]},
{t:"Scaling the drawing",task:"Your sketch is too small, so redraw the plan at a larger scale.",qs:[
["A plan uses the scale 1 cm = 2 m. A 3 cm wall on the plan represents how many metres?",6,"`3 × 2 = 6` m."],
["If every length in a plan is tripled, the area of each room is multiplied by what factor?",9,"Area scales with the square of the length factor: `3² = 9`."]]},
{t:"Moving and flipping",task:"Try sliding, turning, and flipping rooms in the layout to see which arrangements fit.",qs:[
["Sliding a shape without turning or flipping it is called what?",["Translation","Rotation","Reflection"],0,"A translation moves every point the same distance in the same direction."],
["How many lines of symmetry does a square have?",4,"Horizontal, vertical, and both diagonals make 4 lines."]]},
{t:"Plotting on a grid",task:"Put the plan on a coordinate grid and measure distances between corners.",qs:[
["Corner A is at `(1, 2)` and corner B is at `(1, 7)`. If each grid unit is 1 m, how far apart are they in metres?",5,"They share an x-coordinate: `7 − 2 = 5` m."],
["Corner C is at `(4, 3)` and corner D is at `(9, 3)`. What is the horizontal distance between them, in metres?",5,"They share a y-coordinate: `9 − 4 = 5` m."]]},
{t:"Final floor plan",task:"Combine the pieces to finish the layout and check the total floor area.",qs:[
["A 10 m by 8 m rectangular floor has a 3 m by 4 m rectangular alcove added beside it. What is the total area in square metres?",92,"`10 × 8 = 80` and `3 × 4 = 12`; the total is `92` m²."],
["An L-shaped room is a 6 m by 4 m rectangle with a 2 m by 2 m square removed from one corner. What is its area in square metres?",20,"`24 − 4 = 20` m²."]]}];

const COLLEGE_PARTS = [{t:"Capstone proposal",task:"Choose one bounded capstone option and outline its proposal, interface, implementation, tests, analysis, and defense.",qs:[]}];

const ASSEMBLY_PARTS = [
  {t:"Number Guessing Game",task:"Week 8 Project 1: build a Number Guessing Game in GAS Intel assembly on Linux using comparisons, branches, loops, and the provided I/O helper.",qs:[]},
  {t:"Array Statistics Program",task:"Week 12 Project 2: implement System V-compliant procedures for array sum, average, minimum, and maximum with a test driver.",qs:[]},
  {t:"Capstone",task:"Week 16 Capstone: design, implement, test, and present a multi-function assembly program combining arithmetic, loops, memory, arrays, procedures, stack, and bitwise operations.",qs:[]}
];

export const COURSE_PROJECTS = [CALC_PARTS, EE_PARTS, BIN_PARTS, GEO_PARTS, COLLEGE_PARTS, ASSEMBLY_PARTS];
