# College x86-64 simulator specification

Status: **Phase 0 contract** for the separate college simulator. The intro simulator `src/core/x86-simulator.js` remains untouched.

## 1. Goals and scope tiers

The college simulator is a deterministic **teaching model of the documented x86-64 userspace integer subset**, not a full CPU emulator. It must be correct enough to run lesson tasks, labs' browser checks, and syscall demonstrations, and it must be differentially anchored to real hardware/toolchain behavior.

### Tier 1 — required for Units 1–10

Full integer, memory, stack, call/return, and syscall core:

- 64-bit general-purpose registers `rax`–`r15`, `rip`, `rflags`.
- Sub-register views for all 16 GPRs: 64/32/16/8-bit names, with correct partial-write semantics.
- Byte-addressable memory with little-endian multi-byte loads/stores, static `.text`/`.rodata`/`.data`/`.bss` regions, stack, and heap/syscall regions.
- Addressing modes: `[base]`, `[base + disp]`, `[base + index*scale + disp]`, `[rip + disp]`, and absolute disp32 via the SIB no-base form where taught; scale 1/2/4/8.
- Core integer instructions:
  - data movement: `mov`, `movabs`/`mov` with 64-bit immediate, `movzx`, `movsx`, `movsxd`, `lea`, `xchg`, `push`, `pop`;
  - arithmetic/flags: `add`, `adc`, `sub`, `sbb`, `inc`, `dec`, `neg`, `cmp`, `test`, `mul`, `imul` (1/2/3-operand forms as scoped), `div`, `idiv`, `cqo`/`cdq`/`cwd`;
  - bit ops: `and`, `or`, `xor`, `not`, `shl`/`sal`, `shr`, `sar`, `rol`, `ror`, `bt`/`bts`/`btr`/`btc` (light), `bsf`/`bsr`, `popcnt`, `bswap` (as scoped by lessons);
  - control flow: the ten comparison-condition jump families and their taught aliases — `je`/`jz`, `jne`/`jnz`, `jg`/`jnle`, `jge`/`jnl`, `jl`/`jnge`, `jle`/`jng`, `ja`/`jnbe`, `jae`/`jnb`/`jnc`, `jb`/`jnae`/`jc`, `jbe`/`jna` — plus `jmp`, `call`, `ret`, labels; `setcc` and `cmovcc` for the same ten condition families. No other `jcc` conditions (for example `jo`/`jno`, `js`/`jns`, `jp`/`jnp`, `jcxz`) are in Tier 1 unless added here and synchronized with `course-spec.md`;
  - system: `syscall` with the Linux x86-64 userspace ABI subset; `nop`, `leave`; `ud2`/`hlt` only as controlled fault examples if needed.
- GAS Intel syntax parsing: `.intel_syntax noprefix`, `#` comments, labels, directives listed below, numeric literals (decimal, `0x` hex, negative, binary if taught), register operands, memory expressions, and immediate operands.
- Deterministic initial state, execution-step cap, structured errors with source line/column, and snapshot/restore for tests.
- ABI observability hooks: track `rsp` alignment, call depth, caller/callee-saved clobbers, and return values so tasks can check ABI compliance.

### Tier 2 — optional scalar SSE2 floating point

Optional, only after Tier 1 is stable and differentially tested:

- `xmm0`–`xmm15` with scalar single/double operations used in 11.1 (`movss`/`movsd`, `addss`/`addsd`, `subss`/`subsd`, `mulss`/`mulsd`, `divss`/`divsd`, conversions, `ucomiss`/`ucomisd`, `xorps`/`xorpd` for zeroing).
- FP ABI argument/return registers and variadic `al` rules; MXCSR rounding/exception flags if implemented.
- If Tier 2 is not implemented in Wave 1, Unit 11.1 must state that FP execution is local-lab-only and must still provide static trace visualizers and code-reading tasks. Do not fake FP execution with host JavaScript numbers for checks.

### Explicitly out of scope

- **No in-browser AVX/AVX2/AVX-512 execution.** Unit 11.2 uses static lane visualizers, code-reading checks, compiler-output analysis, and local container labs.
- No x87 execution (overview only), no segmentation/legacy modes, no kernel/interrupt/exception ring transitions beyond modeled faults.
- No complete OS: syscalls are deterministic stubs with explicit limitations, not Linux behavior claims.
- No in-browser exploitation execution; Unit 13's overflows are local sandboxed labs and static/dataflow reasoning.

## 2. Architectural state and initial conditions

`createCollegeMachine(source, options)` returns a machine with:

- `r`: 16 GPRs as 64-bit unsigned/signed BigInt values internally, exposed as hex/unsigned/signed views on demand.
- `rip`: byte address in code region (use a fixed code base, e.g. `0x401000`, or a documented model address; tasks/tests must use symbolic/relative checks where possible).
- `flags`: `ZF`, `SF`, `CF`, `OF`, plus `PF`, `AF` if modeled; `DF` only if string instructions are introduced (not required in Tier 1).
- `mem`: sparse or paged byte memory; reads/writes outside mapped regions raise structured faults.
- `stack`: mapped region with a documented top address (e.g., `0x00007fffffffe000`) and guard boundary; `rsp` initial alignment documented.
- `machineCode`: assembled bytes for each instruction (needed by Unit 10/encoding tasks; small enough for a teaching subset).
- `syscalls`: deterministic virtual file/descriptor table and stdout/stderr capture.
- `trace`: optional step history for worked traces/tests.

For code snippets without a full ELF, directives create segments: `.text` code, `.rodata`/`.data` initialized bytes, `.bss` zero bytes, `.equ` constants. `.globl`/`.global`, `.type`, `.size`, `.section`, `.align`/`.p2align`, `.byte`, `.word`, `.long`/`.int`, `.quad`, `.ascii`, `.asciz`/`.string`, `.zero`/`.skip`, `.space` support as required by Units 1–10. Unsupported directives must be rejected with a clear diagnostic, not ignored silently.

## 3. Correctness contract (must be tested)

The differential suite must include, at minimum:

1. **Register partial writes:** 32-bit destination writes zero-extend to 64 bits; 8-bit (`al`/`ah` etc.) and 16-bit writes merge into the existing 64-bit value without disturbing other bits; `ah`/`bh`/`ch`/`dh` restrictions with REX are documented and tested where encoded.
2. **Flags:** `mov`/`lea`/`push`/`pop`/jumps do not change flags; `inc`/`dec` preserve `CF`; `and`/`or`/`xor`/`test` clear `CF`/`OF`; `add`/`sub`/`cmp` set `CF`/`OF`/`ZF`/`SF` correctly across 8/16/32/64-bit widths; `neg` borrow semantics; `adc`/`sbb` carry chains; `imul` CF/OF rules and undefined-flag neutrality; `mul` full-width result in `rdx:rax`.
3. **Division:** unsigned `div` and signed `idiv` quotient/remainder signs, `cqo`/`cdq`, division by zero and quotient-overflow `#DE` fault behavior; no silent NaN/host crash.
4. **Shifts/rotates:** count masking (e.g., 64-bit count masked to 6 bits, 32-bit to 5 bits), `sar` sign fill, `shr` zero fill, `rol`/`ror` rotations, shift-by-zero flag rules as specified.
5. **Memory/addressing:** little-endian loads/stores; address-size/operand-size correctness; negative displacements; scale 1/2/4/8; RIP-relative data access; unaligned access allowed (x86) but documented; out-of-bounds/sandbox faults.
6. **Stack/calls:** 8-byte `push`/`pop`; downward growth; `call` pushes return address; `ret` pops; `rsp % 16 == 0` before `call` and `rsp % 16 == 8` at callee entry; red-zone 128 bytes below `rsp`; ABI violation diagnostics for tasks (not necessarily hardware faults); stack overflow/underflow errors.
7. **Syscall stubs:** argument registers `rdi, rsi, rdx, r10, r8, r9`; `rax` syscall number/result; `syscall` clobbers `rcx` and `r11`; `-errno` results; supported stub list matches `simulator-spec` and tests (see §5); deterministic fault tests cover short reads/writes, EINTR on both paths, zero-byte read as EOF, and zero-byte write as a no-progress stop/report rather than infinite retry.
8. **Encodings for Unit 10:** assembler output bytes for the teaching subset must match real `as --64` in the pinned container for the exact golden corpus in §3.2 covering REX, ModR/M, SIB, disp8/disp32, immediates, and the bounded ModR/M exceptions/group opcodes in §3.1.
9. **Error handling:** malformed source, unsupported instruction, invalid operand size, invalid memory address, divide error, stack overflow, and step-cap exceed all throw/return structured diagnostics with line numbers; no partial silent state corruption.

Undefined flags must not be invented as deterministic values in learner-facing docs; simulator tests may assert only documented defined flags.

### 3.1 Bounded ModR/M and encoding exceptions (Unit 10)

The college assembler/decoder and Lab 10 support the following documented exceptions; anything outside this list and the Tier 1 instruction list is out of scope and must raise a structured "unsupported encoding" diagnostic rather than being guessed.

1. **Opcode forms without ModR/M:** `mov r64, imm64` (`REX.W + B8+rd io`), `mov r32, imm32` (`B8+rd id`), `push r64`/`pop r64` (`50+rd`/`58+rd`), `push imm8` (`6A ib`, sign-extended to 64 bits in 64-bit mode), `push imm32` (`68 id`, sign-extended to 64 bits in 64-bit mode), and `xchg rax, r64` / `xchg r64, rax` (`90+rd`, with `REX.B + 90` for `r8`; plain `90` is `nop`).
2. **ModR/M `reg` field is an opcode extension (group opcodes):**
   - `80`/`81`/`83` (ALU `r/m`, imm8 / imm32 / sign-extended imm8): `/0 add`, `/1 or`, `/2 adc`, `/3 sbb`, `/4 and`, `/5 sub`, `/6 xor`, `/7 cmp`.
   - `C0`/`C1` (`r/m, imm8`), `D0`/`D1` (`r/m, 1`), `D2`/`D3` (`r/m, cl`): `/0 rol`, `/1 ror`, `/2 rcl` (unsupported diagnostic), `/3 rcr` (unsupported diagnostic), `/4 shl`/`sal`, `/5 shr`, `/6 sal`/`shl` (alias), `/7 sar`.
   - `F6`/`F7`: `/0 test r/m, imm`, `/2 not`, `/3 neg`, `/4 mul`, `/5 imul`, `/6 div`, `/7 idiv`; `/1` is undefined and must be rejected.
   - `FE`/`FF`: `/0 inc`, `/1 dec`; `FF` additionally `/2 call r/m64`, `/4 jmp r/m64`, `/6 push r/m64`. Other extensions are out of scope.
3. **`reg` field is a destination/selector (not an opcode extension):** `mov` `88`/`89`/`8A`/`8B` (direction bit chooses `r/m, r` vs `r, r/m`), `movzx` (`0F B6`/`0F B7`) and `movsx` (`0F BE`/`0F BF`) with 8/16-bit sources, `movsxd` (`63 /r`, r32 source only), `lea` (`8D /r`: `reg` = destination, `r/m` must be memory), `imul` `0F AF /r`, `69 /r id`, `6B /r ib` (`reg` = destination), `test` `84`/`85`, `xchg` `86`/`87`, `cmovcc` `0F 4x /r`, `setcc` `0F 9x /0` (`mod=11` only), `bsf`/`bsr` (`0F BC`/`0F BD`).
4. **SIB corner cases:** `rsp`/`r12` as base requires a SIB byte; `mod=00, r/m=101` is RIP-relative, not `[rbp]`/`[r13]` (those require `mod=01`/`10` with disp8/disp32); SIB index field `100` (`rsp`/`r12`) means "no index" (so `rsp` cannot be an index register); SIB `base=101` with `mod=00` means no base + disp32; `REX.X`/`REX.B` extend index/base registers; scales are 1/2/4/8.
5. **RIP-relative and absolute forms:** RIP-relative uses `mod=00, r/m=101` with disp32; the only absolute addressing form in scope is the SIB no-base form (`mod=00, r/m=100, SIB base=101, index=100, disp32`). No 16-bit addressing, no address-size override (`67`), and no segment overrides.
6. **REX rules:** REX must be the last prefix before the opcode and has `W`/`R`/`X`/`B` bits; REX combined with high-byte registers `ah`/`ch`/`dh`/`bh` is an encoding conflict and must be rejected in learner code (tests cover the diagnostic); default operand size in 64-bit mode is 32-bit unless `REX.W` is set; 32-bit destination writes zero-extend to 64 bits.
7. **Immediate sizing:** `83 /n ib` sign-extends imm8 to the operand size; `81 /n id` uses imm32; `C7 /0 id` sign-extends imm32 to 64-bit with `REX.W`; `B8+rd io` with `REX.W` takes imm64; `69 /r id` takes imm32; `6B /r ib` sign-extends imm8; `push imm8` (`6A ib`) and `push imm32` (`68 id`) sign-extend to 64 bits in 64-bit mode (the assembler may choose `6A` when the value fits signed imm8); jumps/calls use rel8 or rel32 as selected by assembler distance.
8. **Out of scope (structured diagnostic):** VEX/EVEX, x87/MMX, segment overrides, address-size override, far calls/jumps, string instructions (`movs`/`stos`/`cmps`/`scas`), `loop`/`loope`/`loopne`, and any instruction not listed in §1.

### 3.2 Golden instruction corpus (encoding differential)

The encoding differential harness assembles the exact source below with `as --64` (GAS Intel) in the pinned container and requires the college assembler's emitted bytes to match `objdump`/`as` bytes byte-for-byte. Expected bytes are derived from the real `as`/`objdump` output at run time (or checked into fixtures only after a container run); they must not be hand-written in lessons or tests. Labels named `short_*` are placed within short-branch range; `near_target` is placed after a `.space 200` so `jne near_target` and `jmp near_target` force rel32 forms. The corpus is assembled only (not executed); state/flag execution is covered separately in §4.

```asm
.intel_syntax noprefix
.text
# data movement / register forms
mov eax, 1
mov rax, 1
mov rax, 0x1122334455667788
mov r8, 0x1122334455667788
mov r8b, 0xFF
mov ah, 1
mov rax, rbx
mov r8, r15
mov r15, r8
mov [rdi], rax
mov rax, [rdi]
mov qword ptr [rbp - 8], rax
mov dword ptr [rdi], 0x12345678
mov byte ptr [r12 + 8], 0x7F
mov rax, [r13]
mov rax, [r12]
mov rax, [rsp]
mov rax, [rbp]
mov rax, [rdi + rsi*4 + 0x10]
mov rax, [rip + data_label]
movzx eax, bl
movzx eax, byte ptr [rdi + 4]
movsx rax, word ptr [rsi]
movsxd rax, dword ptr [rdi]
lea rax, [rdi + rsi*8 - 16]
# arithmetic/flags
add eax, ebx
add rax, 1
add rax, 0x12345678
add qword ptr [rdi], 1
adc rax, rbx
sub rax, rbx
sbb eax, 0
inc rax
dec dword ptr [rdi]
neg rax
cmp rax, rbx
test eax, eax
mul rcx
imul rax, rbx
imul rax, rbx, 10
imul rax, rbx, 0x1234
div rcx
idiv rcx
cqo
cdq
# bit ops
and rax, rbx
or eax, 1
xor rax, rax
not rax
shl rax, 1
shr rax, cl
sar eax, 3
rol rax, 1
ror rbx, cl
bt rax, rcx
bsf rax, rbx
bsr eax, ebx
bswap rax
# control flow / setcc / cmovcc
sete al
setg al
cmove eax, ebx
cmovl rax, rbx
jmp short_label
je short_label
jne short_label
jg short_label
jge short_label
jl short_label
jle short_label
ja short_label
jae short_label
jb short_label
jbe short_label
jz short_label
jnz short_label
jc short_label
jnc short_label
call call_target
jne near_target
jmp near_target
short_label:
    ret
call_target:
    leave
    nop
    push rax
    push r8
    push 0x7F
    pop rax
    pop r8
    push qword ptr [rdi]
    xchg rax, rbx
    xchg qword ptr [rdi], rax
    syscall
    .space 200
near_target:
    ret
data_label:
    .quad 0x1122334455667788
```

## 4. Differential testing and anchoring

Self-consistency is insufficient. The simulator author, lesson solutions, and expected tests must not be the only oracle.

- Maintain `scripts/verify-college.mjs` (zero-dependency Node) for schema/solution/task checks and browser-core unit tests.
- Maintain a differential harness runnable inside the pinned container (`docs/college-x86/environment/Dockerfile`) that compiles/assembles the same test programs with real `as --64`/`gcc` and executes them on Linux x86-64, capturing register/memory/flags outcomes via assembly/C harnesses or GDB/trace snapshots, then compares to simulator outputs.
- Every simulator semantics change must update/run the differential suite; expected values must cite Intel SDM behavior where hardware-level edge behavior matters.
- Record the toolchain image digest, `as`/`gcc` versions, and diff results in the Wave review report. If the differential harness has not run in the pinned container, the simulator is not approved for the units that depend on the changed instructions.

## 5. Syscall stub contract (browser)

Deterministic Linux-like subset for teaching and tests:

| Syscall | Number | Behavior |
| --- | --- | --- |
| `read` | 0 | Read from stdin buffer or virtual fd into memory; supports short reads and injected `EINTR` on the read path. |
| `write` | 1 | Write bytes from memory to captured stdout/stderr (fd 1/2) or virtual fd; supports short writes and injected `EINTR` on the write path. |
| `openat` | 257 | Open a virtual file from a test-provided map; returns fd or `-ENOENT`. |
| `close` | 3 | Close virtual fd or return `-EBADF`. |
| `lseek` | 8 | Reposition virtual fd; returns new offset or `-EINVAL`. |
| `brk` | 12 | Grow/shrink deterministic heap region; returns current break on failure. |
| `mmap` | 9 | Map anonymous region in deterministic mmap area (simplified flags); returns address or `-ENOMEM`. |
| `munmap` | 11 | Unmap region or return `-EINVAL`. |
| `exit` | 60 | Halt machine with exit code in `rdi`. |

Rules: syscall args use `rdi, rsi, rdx, r10, r8, r9`; result in `rax`; `rcx` and `r11` are clobbered by `syscall`; errors return `-errno`; unsupported syscalls return `-ENOSYS` and emit a clear diagnostic.

**Deterministic fault injection (read and write):** tests supply `options.syscallFaults` (or `machine.setSyscallFaults(...)`) mapping `"read"` and/or `"write"` to an ordered queue of entries `{ kind: "short", max: N }` or `{ kind: "eintr" }`. Each `read`/`write` call consumes the next queued entry for that syscall:

- `eintr` returns `-EINTR` (`-4`) and performs **no** input/output side effect;
- `short` transfers at most `N` bytes and at most the requested count, returning the transferred count (`0 <= ret <= min(N, count)`); a `short` with `max: 0` returns 0 bytes and transfers nothing;
- an empty queue means normal behavior.

**Zero-progress and retry semantics:** a `read` returning 0 bytes (including `short` with `max: 0` or exhausted input) means **EOF**; a read loop must stop and treat bytes read so far as complete, never retry on 0. A `write` with a positive requested count that returns 0 bytes (including `short` with `max: 0`) means **no progress**, not `EINTR`; a write-all helper must stop and report a no-progress failure (the task's chosen nonzero status/diagnostic) rather than retrying indefinitely. Only `rax == -EINTR` (`-4`) is retried, and only if no bytes were transferred by that interrupted call.

**Required fault tests:** deterministic tests in `scripts/verify-college.mjs` and the Lab 9 self-check must cover short read, short write with nonzero `N`, EINTR on both `read` and `write` (verifying no side effects), zero-byte read stopping at EOF, and zero-byte write stopping/reporting no progress without an infinite retry loop (the step cap is not a substitute). Both `read` and `write` must exercise short returns and EINTR. Learner solutions and Lab 9 tasks loop only on positive partial counts and retry only when `rax == -EINTR`.

## 6. API shape (Wave 1 target)

```js
export function createCollegeMachine(source, options = {}) // -> machine
export function step(machine)                              // execute one instruction
export function run(machine, { maxSteps = 200000 } = {})   // -> { stopped, steps, error? }
export function snapshot(machine)                          // serializable state for tests/UI
export function resetMachine(machine)                      // restore initial state
```

`options` may provide `initial: { registers, flags, memory, stdin, files }`, `syscallFaults: { read?: Fault[], write?: Fault[] }` (see §5), `syntax: "gas-intel"` (default), and `maxSteps`. The public machine state must be serializable (BigInt converted deliberately) for test harnesses and UI rendering.

## 7. Error and accessibility requirements

- Diagnostics include `{ kind, message, line, column, instruction }`; UI renders `message` and source via `textContent`.
- Execution errors must not throw raw JS TypeError/RangeError to the UI; the runner catches and displays a concise learner-facing message plus optional detail.
- The simulator must not evaluate learner source with `eval`/`Function`; implement explicit decode/execute.

## 8. Verification expectations for browser gaps

Because the workstation currently lacks Docker and WSL (see `environment/README.md`), Tier 1 simulator work can begin in Wave 1 only for pure JS unit tests and lesson tasks, but **no simulator/unit gate may close without the pinned container differential run**. Document any unverified edge cases explicitly in the Wave report.
