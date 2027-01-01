#!/usr/bin/env bash
# lab-doctor.sh - verify the pinned College x86-64 lab environment.
#
# Runs inside the pinned image (installed as /usr/local/bin/lab-doctor) and can
# also be run on any Linux x86-64 host with the required toolchain. It exits 0
# only when every required tool and smoke check passes. Warnings cover optional
# tools/capabilities that may be restricted inside containers (perf, setarch -R,
# taskset pinning). taskset/setarch are installed from util-linux in the pinned
# image; their runtime capabilities are optional and reported as info/warn.
set -u

PASS=0
FAIL=0
WARN=0

pass() { PASS=$((PASS + 1)); printf 'PASS  %s\n' "$*"; }
fail() { FAIL=$((FAIL + 1)); printf 'FAIL  %s\n' "$*"; }
warn() { WARN=$((WARN + 1)); printf 'WARN  %s\n' "$*"; }
info() { printf 'INFO  %s\n' "$*"; }
have() { command -v "$1" >/dev/null 2>&1; }

WORK="$(mktemp -d 2>/dev/null || mktemp -d -t lab-doctor)"
cleanup() { rm -rf "$WORK"; }
trap cleanup EXIT HUP INT TERM

show_version() {
    local name="$1"
    local out=""
    case "$name" in
        strace) out="$(strace -V 2>&1 | head -n 1 || true)" ;;
        xxd) out="$(xxd -v 2>&1 | head -n 1 || true)" ;;
        *) out="$("$name" --version 2>&1 | head -n 1 || true)" ;;
    esac
    printf '%s' "$out"
}

check_tool() {
    local name="$1"
    local ver=""
    if ! have "$name"; then
        fail "missing required tool: $name"
        return
    fi
    ver="$(show_version "$name")"
    if [ -n "$ver" ]; then
        pass "tool: $name ($ver)"
    else
        pass "tool: $name"
    fi
}

info "host: $(uname -srm 2>/dev/null || printf 'unknown')"
if [ -r /etc/os-release ]; then
    os_name="$(. /etc/os-release 2>/dev/null; printf '%s' "${PRETTY_NAME:-unknown}")"
    info "distro: $os_name"
else
    info "distro: unknown (no /etc/os-release)"
fi
info "user: $(id -un 2>/dev/null || printf 'unknown') (uid=$(id -u 2>/dev/null || printf '?'))"
info "kernel: $(uname -r 2>/dev/null || printf 'unknown')"

if [ "$(uname -s 2>/dev/null)" = "Linux" ] && [ "$(uname -m 2>/dev/null)" = "x86_64" ]; then
    pass "Linux x86_64 host"
else
    fail "Linux x86_64 required; found $(uname -s 2>/dev/null || printf '?') $(uname -m 2>/dev/null || printf '?')"
fi

for tool in bash gcc g++ as ld ar nm objdump readelf objcopy gdb strace make file xxd od diff python3; do
    check_tool "$tool"
done

# Optional runtime helpers from util-linux (pinned in the image); missing tools
# or blocked capabilities do not fail lab-doctor, labs use documented fallbacks.
for tool in taskset setarch; do
    if have "$tool"; then
        pass "optional tool: $tool present"
    else
        warn "optional tool: $tool not installed (pinned image includes util-linux)"
    fi
done

if have perf; then
    pass "tool: perf ($(perf --version 2>&1 | head -n 1 || true))"
else
    warn "perf not installed"
fi

SMOKE="$WORK/smoke"
mkdir -p "$SMOKE"

cat > "$SMOKE/hello.c" <<'C_EOF'
#include <stdio.h>

int main(void) {
    puts("lab-doctor-ok");
    return 0;
}
C_EOF

if (cd "$SMOKE" && gcc -O0 -g -o hello hello.c) >"$WORK/gcc-build.log" 2>&1; then
    (cd "$SMOKE" && ./hello >"$WORK/hello.out" 2>&1)
    st=$?
    out="$(cat "$WORK/hello.out" 2>/dev/null || true)"
    if [ "$st" -eq 0 ] && [ "$out" = "lab-doctor-ok" ]; then
        pass "gcc build + run (glibc startup/linking)"
    else
        fail "hello smoke program produced unexpected result (status=$st, output=$out)"
    fi
else
    fail "gcc build failed: $(tail -n 3 "$WORK/gcc-build.log" 2>/dev/null | tr '\n' ' ')"
fi

if (cd "$SMOKE" && gcc -masm=intel -O0 -S hello.c -o hello.s) >"$WORK/gcc-intel.log" 2>&1 \
    && grep -q '\.intel_syntax noprefix' "$SMOKE/hello.s"; then
    pass "gcc -masm=intel emits .intel_syntax noprefix"
else
    fail "gcc -masm=intel did not emit .intel_syntax noprefix"
fi

cat > "$SMOKE/minimal.s" <<'ASM_EOF'
.intel_syntax noprefix
.text
.globl _start
_start:
    mov eax, 60      # SYS_exit
    xor edi, edi     # status 0
    syscall
ASM_EOF

if (cd "$SMOKE" && as --64 minimal.s -o minimal.o && ld minimal.o -o minimal) >"$WORK/as-ld.log" 2>&1; then
    (cd "$SMOKE" && ./minimal >/dev/null 2>&1)
    st=$?
    if [ "$st" -eq 0 ]; then
        pass "GAS Intel assemble/link/run (as --64, ld, syscall exit)"
    else
        fail "minimal Intel program exited with status $st (expected 0)"
    fi
else
    fail "GAS Intel assemble/link failed: $(tail -n 3 "$WORK/as-ld.log" 2>/dev/null | tr '\n' ' ')"
fi

if [ -f "$SMOKE/minimal" ]; then
    readelf -h "$SMOKE/minimal" >"$WORK/readelf.txt" 2>&1
    readelf_st=$?
    objdump -d -M intel "$SMOKE/minimal" >"$WORK/objdump.txt" 2>&1
    objdump_st=$?
    if [ "$readelf_st" -eq 0 ] && [ "$objdump_st" -eq 0 ] \
        && grep -q 'ELF64' "$WORK/readelf.txt" \
        && grep -q 'mov' "$WORK/objdump.txt"; then
        pass "readelf/objdump ELF64 inspection (Intel disassembly)"
    else
        fail "readelf/objdump ELF64 inspection failed"
    fi

    if file "$SMOKE/minimal" 2>/dev/null | grep -q 'ELF 64-bit'; then
        pass "file recognizes ELF 64-bit binary"
    else
        fail "file did not recognize minimal as an ELF 64-bit binary"
    fi
fi

if [ "$(printf 'A' | xxd -p 2>/dev/null || true)" = "41" ]; then
    pass "xxd byte dump"
else
    fail "xxd byte dump failed (expected 41 for 'A')"
fi

if [ "$(python3 -c 'print(1+1)' 2>/dev/null || true)" = "2" ]; then
    pass "python3 harness runtime"
else
    fail "python3 smoke check failed"
fi

if have gdb && [ -f "$SMOKE/hello" ]; then
    gdb -q -batch \
        -ex 'break main' \
        -ex 'run' \
        -ex 'stepi' \
        -ex 'info registers rip' \
        "$SMOKE/hello" >"$WORK/gdb.log" 2>&1
    st=$?
    if [ "$st" -eq 0 ] && grep -q 'rip' "$WORK/gdb.log"; then
        pass "gdb batch break/step/register inspect"
        if grep -q 'Error disabling address space randomization' "$WORK/gdb.log"; then
            info "gdb cannot disable ASLR here (expected under Docker's default seccomp); use address-independent checks"
        fi
    else
        fail "gdb batch test failed (status=$st): $(tail -n 3 "$WORK/gdb.log" 2>/dev/null | tr '\n' ' ')"
    fi
fi

if have strace; then
    strace -f -o "$WORK/strace.log" /bin/true >/dev/null 2>"$WORK/strace.err"
    st=$?
    if [ "$st" -eq 0 ] && [ -s "$WORK/strace.log" ]; then
        pass "strace child tracing"
    else
        fail "strace failed (status=$st): $(tail -n 2 "$WORK/strace.err" 2>/dev/null | tr '\n' ' '); see README ptrace note"
    fi
fi

if have perf; then
    if perf stat -e task-clock /bin/true >/dev/null 2>"$WORK/perf.err"; then
        info "perf stat: permitted in this container"
    else
        warn "perf stat: not permitted (perf_event_open restricted); Unit 12 must use the serialized rdtsc/clock_gettime fallback"
    fi
fi

if have taskset; then
    if taskset -c 0 /bin/true >/dev/null 2>&1; then
        info "taskset -c 0: permitted (single-CPU pinning available for measurement labs)"
    else
        warn "taskset -c 0: not permitted (cpuset restriction); measurement labs must record the CPU-migration caveat and use repeated serialized medians"
    fi
else
    warn "taskset not available; measurement labs must record the CPU-migration caveat and use repeated serialized medians"
fi

if have setarch; then
    if setarch "$(uname -m)" -R /bin/true >/dev/null 2>&1; then
        info "setarch -R: permitted (ASLR can be disabled for deterministic labs)"
    else
        warn "setarch -R: not permitted (personality blocked by container seccomp); labs must use ASLR-independent offsets or a documented override"
    fi
else
    warn "setarch not available (optional); labs must use ASLR-independent offsets or a documented override"
fi

printf '\nSummary: %d passed, %d failed, %d warnings\n' "$PASS" "$FAIL" "$WARN"
if [ "$FAIL" -eq 0 ]; then
    printf 'LAB-DOCTOR: PASS\n'
    exit 0
fi
printf 'LAB-DOCTOR: FAIL\n'
exit 1
