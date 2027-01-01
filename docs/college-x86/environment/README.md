# College x86-64 lab environment

Status: **Phase 0 environment specification — authored, not yet built or executed on this workstation.**

The pinned Docker image, devcontainer config, and verification scripts are authored so the lab toolchain is reproducible. This workstation currently has no Docker and no WSL (details in §6), so no container build or lab execution has happened yet. Container-dependent gates remain **blocked** until the image is built and `lab-doctor` passes on a Docker-capable x86-64 host.

## 1. Files

| File | Purpose |
| --- | --- |
| `Dockerfile` | Pinned Debian bookworm x86-64 lab image with the course toolchain, non-root `labuser`, and `/workspace`. |
| `devcontainer.json` | Dev Containers / VS Code definition using `Dockerfile` with workspace mounted at `/workspace`. **Unverified** until a Docker host runs it. |
| `lab-doctor.sh` | In-container (or Linux x86-64 host) verification: required tools, C build/run, GAS Intel assemble/link/run, ELF/objdump inspection, GDB batch smoke, strace smoke, optional taskset/perf/setarch capability report. Installed as `lab-doctor`. |
| `verify-container.sh` | Host-side wrapper: checks Docker, builds the image (`--build` captures the BuildKit manifest digest), runs `lab-doctor` in the sandbox profile, captures all installed package versions, and optionally writes the environment lock. |
| `README.md` | This document: pins, per-lab flags/fallbacks, verification status, and host blocker. |

`environment.lock.txt` does not exist yet; it is written by `verify-container.sh --write-lock` after the first verified build.

## 2. Pinned inputs

| Input | Pin |
| --- | --- |
| Base image | `debian:bookworm-20250630-slim@sha256:6ac2c08566499cc2415926653cf2ed7c3aedac445675a013cc09469c9e118fdd` (multi-arch index digest; amd64 manifest digest `sha256:28c1e76b454bb65a9138a2562708e7fa3a937ae88a36b30fe8a12e3e1d447ce3`) |
| Debian snapshot | `20250630T000000Z` for `bookworm` (`main`) and `debian-security` (`bookworm-security`, `main`) |
| Image tag | `learningzone/x86-lab:bookworm-20250630` (matches the example in `../lesson-template.md`) |
| Lab user | `labuser`, UID/GID `1000` by default (`LAB_UID`/`LAB_GID` build args) |
| Workdir | `/workspace` |

Registry/archive metadata was checked on 2026-12-30: the Docker Hub tag `bookworm-20250630-slim` resolves to the digests above, and both snapshot `Release` endpoints resolve (Debian `12.11` dated 2025-05-17; `bookworm-security` dated 2025-06-29). The image build and `apt-get` retrieval from those snapshots have **not** been run here.

**Locking rule:** the base digest above is recorded, but the **built image manifest digest and exact installed package versions are pending**. After the first successful build, run:

```bash
bash docs/college-x86/environment/verify-container.sh \
  --build \
  --write-lock docs/college-x86/environment/environment.lock.txt
```

The lock records distinct fields so a config ID is never mistaken for a manifest digest:

- `image_manifest_digest` — the built image's **manifest digest**, taken from BuildKit's `--metadata-file` key `containerimage.digest` when `--build` is used (fallback: a `RepoDigest` if the image was pulled with one). If neither is available, `--write-lock` fails and requires `--build`; it is never guessed or replaced by `.Id`.
- `image_config_id` — `docker image inspect .Id` (image config digest).
- `image_repo_digests` — `docker image inspect .RepoDigests` (may be absent for a local-only build).
- `[package_versions]` — **all** installed packages from `dpkg-query -W` filtered to status `install ok installed` (`package=version` lines), plus a required-package presence check. If `dpkg-query` fails, returns empty output, or any required package (`bash`, `binutils`, `coreutils`, `diffutils`, `file`, `findutils`, `g++`, `gcc`, `gdb`, `git`, `libc6-dev`, `linux-perf`, `make`, `procps`, `python3`, `strace`, `util-linux`, `xxd`) is missing, the run exits `1` and the lock is **not written**.

Do not hand-write or guess the built digest or package versions. If the base tag or snapshot must change, update `FROM`, `ARG DEBIAN_SNAPSHOT`, and `BASE_REF`/`SNAPSHOT` in `verify-container.sh` together, then rebuild and re-lock.

## 3. Installed toolchain

Installed from the pinned snapshot with `--no-install-recommends`:

| Package | Provides | Used by |
| --- | --- | --- |
| `gcc`, `g++`, `libc6-dev`, `binutils` | `gcc`, `g++`, `as`, `ld`, `ar`, `nm`, `objdump`, `readelf`, `objcopy` | All toolchain labs |
| `gdb` | Debugger (Intel disassembly flavor, no debuginfod network, no pagination via `/home/labuser/.gdbinit`) | Labs 1–10, 13, 14 |
| `strace` | Syscall tracer | Lab 9, debugging |
| `make` | Build scripts | Labs, capstone |
| `linux-perf` | `perf` (**capability-dependent**, never required) | Unit 12 optional measurement |
| `util-linux` | `taskset`, `setarch` (**pinned tools, capability-dependent at runtime**) | Unit 12 optional CPU pinning; ASLR/`setarch -R` diagnostic |
| `file` | ELF/binary identification | Lab 1, 8, 10 |
| `xxd`, `od`, `coreutils`, `diffutils` | Byte dumps and self-check utilities | Labs 5, 10, self-checks |
| `python3` | Standard-library-only harness scripting | Optional differential/capstone harnesses |
| `git` | Local repository history for capstone artifacts | Capstone |
| `procps` | `ps` and process inspection | Lab 9/14 |
| `bash`, `findutils`, `ca-certificates` | Shell and build prerequisites | All labs |

No network, package manager access, or host toolchain is needed at lab runtime.

## 4. Build, verify, and run

From the repository root on a Linux x86-64 host (or WSL2/Git Bash with Docker Desktop):

```bash
# Build the pinned image
docker build --platform linux/amd64 \
  -t learningzone/x86-lab:bookworm-20250630 \
  docs/college-x86/environment

# Verify the environment in a restricted sandbox and record the lock
bash docs/college-x86/environment/verify-container.sh \
  --build \
  --write-lock docs/college-x86/environment/environment.lock.txt

# Interactive lab shell
docker run --rm -it --platform linux/amd64 \
  --network none --cap-drop ALL --security-opt no-new-privileges \
  -v "$PWD":/workspace -w /workspace \
  learningzone/x86-lab:bookworm-20250630 bash
```

PowerShell equivalent for the interactive shell:

```powershell
docker run --rm -it --platform linux/amd64 --network none --cap-drop ALL --security-opt no-new-privileges -v "${PWD}:/workspace" -w /workspace learningzone/x86-lab:bookworm-20250630 bash
```

`verify-container.sh` exit codes: `0` = image built/present, `lab-doctor` passed, and package capture complete; `1` = build/doctor failure, incomplete capture, or lock not writable; `2` = **blocked** because Docker is unavailable or its daemon is unreachable. `--write-lock` requires the BuildKit manifest digest; if the image was prebuilt without `--build` and has no RepoDigest, rerun with `--build`. Use `-- --cap-add=SYS_PTRACE` (or another override) only when a documented lab needs it; the default profile is `--network none --cap-drop ALL --security-opt no-new-privileges`.

### Devcontainer

`devcontainer.json` builds the same `Dockerfile`, mounts the repo at `/workspace`, and runs as `labuser`. It is provided at `docs/college-x86/environment/devcontainer.json` rather than a root `.devcontainer/` to avoid adding root-level config during Phase 0; a tool that requires the default path needs a local (uncommitted) copy of this `environment/` directory at `.devcontainer/` until integration decides otherwise. The config drops capabilities and enables `no-new-privileges`, but does not set `--network none` because editor/server bootstrap may need network access; use the `docker run` command above for offline lab and security work. This config has **not** been tested on a Docker host.

### Sandbox notes

- Standard profile: disposable container (`--rm`), `--network none`, `--cap-drop ALL`, `--security-opt no-new-privileges`, non-root `labuser`, only the workspace mounted read-write.
- Lab 13 (security): use a fresh container and mount only a scratch/lab directory, never host credentials, SSH sockets, or the full home directory. No real-world targets or network.
- GDB/strace need `ptrace`; modern Docker default seccomp allows tracing child processes on kernel 4.8+, so `lab-doctor` tests `strace /bin/true` and a GDB batch session. If an older/hardened Docker profile blocks `ptrace`, run that lab with a narrow custom profile (or `--security-opt seccomp=unconfined` in a disposable, network-less container) and record it in the wave report.
- Docker's default seccomp profile blocks `personality`, so GDB may print an ASLR-disabling warning and `setarch -R` may fail. Labs must not depend on fixed stack/ASLR addresses unless they document the disposable container override; prefer ASLR-independent offsets.
- `perf_event_open` is commonly blocked in containers and shared hosts. Treat `perf` as optional; Unit 12 labs must use the documented serialized `rdtsc`/`clock_gettime` fallback when `perf stat` fails. `lab-doctor` reports this as a warning, not a failure.
- `taskset` and `setarch` are pinned via `util-linux`, but their runtime capabilities are optional: containers may restrict CPU affinity (`taskset -c 0` fails) or block `personality` (`setarch -R` fails). `lab-doctor` reports presence as a pass and blocked capabilities as info/warn; labs must not fail solely because either capability is unavailable.

## 5. Per-lab flags, tools, and fallbacks

Exact commands/flags must still be copied into each lab definition (`container.flags`) and self-check. This table is the environment contract for planning and review.

| Lab / unit | Required tools | Canonical flags / commands | Environment notes and fallbacks |
| --- | --- | --- | --- |
| Lab 1 Toolchain Tour (golden pilot) | `gcc`, `as`, `ld`, `objdump`, `readelf`, `gdb`, `file` | `gcc -masm=intel -O0 -g -S hello.c -o hello.s`; `gcc -O0 -g hello.c -o hello`; `as --64 minimal.s -o minimal.o`; `ld minimal.o -o minimal` (or `gcc -no-pie` when linking with libc); `readelf -h -S -s`; `objdump -d -M intel`; `gdb -q ./hello` | No special runtime permissions; GDB ASLR warning may appear and is expected under default seccomp. |
| Lab 2 Arithmetic and Flags | `gcc`, `as`, `gdb`, `objdump` | `gcc -O0 -g -masm=intel`; `as --64`; `objdump -d -M intel` | No special permissions or flags beyond `-O0 -g`. |
| Lab 3 Bits and Branchless Kernels | `gcc`, `as`, `objdump`, `gdb` | `gcc -O0 -g`, compare with `-O2`; `gcc -mpopcnt` only if detected | Detect `popcnt` in `/proc/cpuinfo`; if absent, use baseline shift/mask fallback and disassemble-only for `popcnt`/`bsf`/`bsr`. |
| Lab 4 Control-Flow Forensics | `gcc`, `objdump`, `gdb`, `readelf` | `gcc -O0 -g -masm=intel -fno-omit-frame-pointer`; compare `-O0`/`-O2` | Branch/state-machine lowering only; real jump tables are introduced in Unit 5.1. |
| Lab 5 Memory Explorer | `gcc`, `readelf`, `objdump`, `gdb`, `xxd` | `gcc -O0 -g -no-pie` (only where the lab demonstrates absolute addresses); otherwise PIE default | Do not assert fixed stack/heap addresses. GDB ASLR warning / `setarch -R` denial is expected; use relative offsets and `info proc mappings`, or a documented disposable `seccomp=unconfined` run. |
| Lab 6 ABI Compliance | `gcc`, `as`, `gdb`, `objdump` | Mixed build: `gcc -O0 -g -fno-omit-frame-pointer app.c helper.s -o app`; `as --64`; `objdump -d -M intel` | No special permissions; check `rsp % 16` and callee-saved registers in GDB/tests. |
| Lab 7 Mixed-Language Library | `gcc`, `as`, `ar`, `nm`, `readelf` | `gcc -O0 -g -c`; `as --64`; `ar rcs lib...a ...`; `gcc` link; optional `gcc -shared -fPIC` | PIE defaults; no special permissions. |
| Lab 8 Linker Lab | `gcc`, `ld`, `as`, `readelf`, `objdump`, `nm`, `objcopy`, `file` | PIE default; `-fPIC`, `-no-pie`, `-Wl,-rpath,'$ORIGIN'`, `LD_LIBRARY_PATH`, `LD_DEBUG=bindings` | Local files/symlinks in `/workspace` only; no network or package installs. |
| Lab 9 Syscall Utility | `gcc`, `as`, `strace`, `gdb` | `gcc -O0 -g`; `strace -f -o trace.log ./prog`; `strace -e trace=%file,%desc` | Strace needs `ptrace` for child processes (allowed on modern Docker default seccomp). If blocked, use documented `--cap-add=SYS_PTRACE`/custom profile in a disposable container. |
| Lab 10 Decode and Recover | `gcc`, `as`, `objdump`, `readelf`, `xxd`, `gdb`, `objcopy` | `gcc -O0 -g`; `objdump -d -M intel`; `objcopy -O binary -j .text`; `readelf -x .text` | No special permissions; Python standard library may be used for decode harnesses. |
| Mini-labs 11–14 | Per-unit subset: `gcc`, `as`, `objdump`, `gdb`, `strace`, `perf` (optional) | See unit labs; scalar SSE2 is baseline x86-64, AVX/AVX2 never required at runtime | Guided 15–30 minute tasks; no extra capabilities; static in-browser visualizers where execution is out of scope. |
| Deep-dive 11 (SIMD) | `gcc`, `as`, `objdump`, `readelf` | `gcc -O2 -mavx2 -S` for compile/disassembly; execute AVX2 only if `/proc/cpuinfo` reports `avx2` | If the host CPU lacks AVX2, keep to compile/disassembly/static lane analysis or use SSE2; no in-browser AVX execution. |
| Deep-dive 12 (Performance) | `gcc`, `as`, `objdump`, `perf` (optional), `taskset`/`setarch` (optional capabilities, from pinned `util-linux`) | `perf stat -e cycles,instructions` when permitted; fallback: serialized `lfence; rdtsc` (or `rdtscp` + `lfence`) around the measured region, `taskset -c 0` when cpuset allows, median of repeated trials; otherwise `clock_gettime(CLOCK_MONOTONIC_RAW)` median; `setarch -R` only for ASLR-sensitive demos if permitted | `perf` and `taskset` pinning are expected to be blocked in the default container. Record which fallback and whether pinning succeeded. Never fail a lab solely because `perf`, `taskset`, or `setarch -R` is unavailable. |
| Deep-dive 13 (Security/mitigations) | `gcc`, `as`, `objdump`, `readelf`, `gdb` | Bounded lab only: `gcc -fno-stack-protector -fcf-protection=none -no-pie -z execstack` where the step explains each flag; then rebuild with mitigations | Fresh `--network none --cap-drop ALL --security-opt no-new-privileges` container; mount only lab scratch files; ASLR-agnostic offsets unless a documented disposable override is used; include ethics statement and no real targets. |
| Deep-dive 14 (Concurrency) | `gcc`, `as`, `objdump`, `gdb` | `gcc -O2 -pthread -std=c11`; stress harness with bounded iterations | Do not require ThreadSanitizer (may fail under container ASLR restrictions); plain pthread/C11 atomics stress tests are sufficient. |
| Capstone | All of the above; `git` for artifacts | Option-specific: `-pthread`, `-shared -fPIC`, `make`, Python standard library for option B harnesses | Option C follows the Lab 13 sandbox rules; no network; every option has a container-runnable test script. |

The lab self-check contract is unchanged from `../lesson-template.md`: every full lab (core and deep-dive) has an executable self-check that exits nonzero on failure and prints `PASS` in the pinned image.

### Measurement serialization and CPU migration (Deep-dive 12)

Comparing single raw `rdtsc` samples is invalid: `rdtsc` is not ordered with surrounding instructions and the vCPU can migrate between two readings. The required measurement protocol is:

1. **Serialize the window:** use `mfence; lfence; rdtsc` (or `lfence; rdtsc`) before the region and `rdtscp; lfence` (or `rdtscp; mfence`) after it, saving `rdx:rax` before and `rax` after. Explain why `lfence`/`rdtscp` order the timestamp against the measured instructions.
2. **Prefer a single CPU:** run with `taskset -c 0 ./bench` when `taskset -c 0 /bin/true` succeeds (`lab-doctor` reports this). If affinity is blocked by cpuset restrictions, record that pinning was unavailable.
3. **Average out migration and noise:** run multiple timed repetitions (e.g., 30–100) and report the **median** (and min/max or interquartile range) rather than one sample; keep the measured region long enough (many iterations) that timer overhead is small. If timings jump between distinct plateaus, state that CPU migration/TSC-rate change may have occurred and report the caveat.
4. **Fallback:** `clock_gettime(CLOCK_MONOTONIC_RAW)` with the same repeated-median protocol when `rdtsc`/TSC behavior is unsuitable; `perf stat` only when `lab-doctor` reports it permitted.

Learner reports must state which method and pinning result were used; the lab checker accepts either `perf`, serialized `rdtsc`, or `clock_gettime` with documented medians.

## 6. Verification record and current host blocker

Checked on this workstation on 2026-12-30:

- OS: Windows; Node `v26.15.1`; `docker` command is not recognized; `wsl --status` reports WSL is not installed.
- Therefore the image has **not** been built, `lab-doctor` has **not** been executed, and no lab or differential test has run in the pinned container.
- What is checked: Dockerfile/script/JSON syntax, base image tag + digest resolution via Docker Hub metadata, snapshot `Release` endpoints via HTTP, and Debian bookworm package-page presence for the installed package names. Actual `apt-get` resolution from the snapshot remains unverified until the build runs.

Required fallback before any container-dependent gate can pass:

1. Install Docker Desktop with the WSL2 backend (or use a Linux x86-64 Docker host/CI runner).
2. Run `verify-container.sh --build --write-lock docs/college-x86/environment/environment.lock.txt`; require `LAB-DOCTOR: PASS` and `capture: complete`, save the lock, and attach the output to the Wave 1A report.
3. Run the golden-pilot Lab 1 self-check and the simulator differential smoke test inside that image; record image manifest digest/config ID, tool versions, and exact commands.
4. Update `../golden-pilot.md`, `../course-spec.md` gate checkboxes, and `../agent-playbook.md` status only with actual command output.

Until step 2 succeeds, container-dependent work is **blocked, not passed**. The `lab-doctor` warnings for `perf`, `taskset` pinning, and `setarch -R` are expected in default Docker sandboxes and are handled by the fallbacks above; they do not turn a blocked image build into a pass.
