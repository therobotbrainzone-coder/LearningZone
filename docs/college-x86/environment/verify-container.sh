#!/usr/bin/env bash
# verify-container.sh - host-side verification for the pinned lab image.
#
# Usage:
#   bash docs/college-x86/environment/verify-container.sh
#   bash docs/college-x86/environment/verify-container.sh --build
#   bash docs/college-x86/environment/verify-container.sh --build --write-lock docs/college-x86/environment/environment.lock.txt
#   bash docs/college-x86/environment/verify-container.sh --write-lock docs/college-x86/environment/environment.lock.txt
#
# Exit codes:
#   0 = image present/built, lab-doctor passed, and capture complete
#   1 = build failed, lab-doctor failed, capture incomplete, or lock not writable
#   2 = BLOCKED: Docker CLI/daemon unavailable on this host
set -u

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
IMAGE="${LAB_IMAGE:-learningzone/x86-lab:bookworm-20250630}"
BASE_REF="debian:bookworm-20250630-slim@sha256:6ac2c08566499cc2415926653cf2ed7c3aedac445675a013cc09469c9e118fdd"
SNAPSHOT="20250630T000000Z"
BUILD=0
LOCK_OUT=""
EXTRA_RUN_ARGS=()
REQUIRED_PACKAGES="bash binutils coreutils diffutils file findutils g++ gcc gdb git libc6-dev linux-perf make procps python3 strace util-linux xxd"

usage() {
    cat <<'EOF'
verify-container.sh - build/run the pinned College x86-64 lab image

Options:
  --build             rebuild the image and capture the BuildKit manifest digest
  --write-lock PATH   write the successful verification record to PATH
  -- <args...>        extra arguments passed to `docker run` before the image
  -h, --help          show this help

Environment:
  LAB_IMAGE           override the image tag (default: learningzone/x86-lab:bookworm-20250630)

Lock capture rules:
  - image_manifest_digest is the BuildKit containerimage.digest from --metadata-file
    (not `docker image inspect .Id`). If the image was not built with --build and
    no repo digest is present, --write-lock fails and asks you to rerun with --build.
  - package_versions captures ALL installed packages (dpkg-query filtered to
    "install ok installed"), including every required package.
  - Any incomplete capture or failed lab-doctor run exits 1 and writes no lock.

Exit codes: 0 = pass, 1 = build/doctor/capture/lock failure, 2 = blocked (no Docker).
EOF
}

while [ $# -gt 0 ]; do
    case "$1" in
        --build)
            BUILD=1
            shift
            ;;
        --write-lock)
            if [ $# -lt 2 ] || [ -z "${2:-}" ]; then
                printf '%s\n' "--write-lock requires a PATH argument" >&2
                usage >&2
                exit 1
            fi
            LOCK_OUT="$2"
            shift 2
            ;;
        -h|--help)
            usage
            exit 0
            ;;
        --)
            shift
            EXTRA_RUN_ARGS=("$@")
            break
            ;;
        *)
            printf 'Unknown option: %s\n' "$1" >&2
            usage >&2
            exit 1
            ;;
    esac
done

if ! command -v docker >/dev/null 2>&1; then
    cat >&2 <<'EOF'
BLOCKED: docker CLI not found on this host.
This workstation currently has no Docker and no WSL. Install Docker Desktop with
the WSL2 backend, or run this script on a Linux x86-64 Docker host/CI, then rerun.
EOF
    exit 2
fi

if ! docker info >/dev/null 2>&1; then
    cat >&2 <<'EOF'
BLOCKED: Docker CLI exists but the Docker daemon is not reachable.
Start Docker Desktop / the Docker service, confirm `docker info` succeeds, then rerun.
EOF
    exit 2
fi

LOG=""
META_FILE=""
IID_FILE=""
RAW_PKG=""
PKG_FILE=""
PKG_ERR=""
cleanup() {
    for file in "$LOG" "$META_FILE" "$IID_FILE" "$RAW_PKG" "$PKG_FILE" "$PKG_ERR"; do
        [ -n "$file" ] && rm -f "$file"
    done
}
trap cleanup EXIT HUP INT TERM

BUILT=0
MANIFEST_DIGEST=""
if [ "$BUILD" -eq 1 ] || ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
    printf 'Building %s from %s ...\n' "$IMAGE" "$SCRIPT_DIR" >&2
    META_FILE="$(mktemp 2>/dev/null || mktemp -t lz-build-meta)"
    IID_FILE="$(mktemp 2>/dev/null || mktemp -t lz-build-iid)"
    if ! docker build --platform linux/amd64 \
        --iidfile "$IID_FILE" \
        --metadata-file "$META_FILE" \
        -t "$IMAGE" "$SCRIPT_DIR"; then
        printf 'BUILD FAILED: docker build did not complete.\n' >&2
        exit 1
    fi
    BUILT=1
    MANIFEST_DIGEST="$(sed -n 's/.*"containerimage\.digest"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$META_FILE" | head -n 1)"
fi

CONFIG_ID="$(docker image inspect "$IMAGE" --format '{{.Id}}' 2>/dev/null || true)"
REPO_DIGESTS="$(docker image inspect "$IMAGE" --format '{{range .RepoDigests}}{{.}} {{end}}' 2>/dev/null | tr '\r\n' '  ' | sed 's/[[:space:]]*$//')"

# Fallback for pulled images that carry a RepoDigest but were not built locally.
if [ -z "$MANIFEST_DIGEST" ] && [ -n "$REPO_DIGESTS" ]; then
    MANIFEST_DIGEST="$(printf '%s\n' "$REPO_DIGESTS" | tr ' ' '\n' | sed -n 's/.*@\(sha256:[0-9a-f]\{64\}\)$/\1/p' | head -n 1)"
fi

if [ -z "$MANIFEST_DIGEST" ] && { [ "$BUILT" -eq 1 ] || [ -n "$LOCK_OUT" ]; }; then
    printf 'ERROR: BuildKit manifest digest unavailable (containerimage.digest missing from --metadata-file and no RepoDigest present).\n' >&2
    printf '       The environment lock requires the manifest digest; rerun with --build using a Docker/BuildKit that supports --metadata-file.\n' >&2
    exit 1
fi

if [ -z "$CONFIG_ID" ]; then
    printf 'ERROR: could not read image config ID for %s.\n' "$IMAGE" >&2
    exit 1
fi

LOG="$(mktemp 2>/dev/null || mktemp -t lz-lab-verify)"
RAW_PKG="$(mktemp 2>/dev/null || mktemp -t lz-lab-pkgs)"
PKG_FILE="$(mktemp 2>/dev/null || mktemp -t lz-lab-pkgfiltered)"
PKG_ERR="$(mktemp 2>/dev/null || mktemp -t lz-lab-pkgerr)"

RUN_ARGS=(--rm --platform linux/amd64 --network none --cap-drop ALL --security-opt no-new-privileges)
if [ "${#EXTRA_RUN_ARGS[@]}" -gt 0 ]; then
    RUN_ARGS+=("${EXTRA_RUN_ARGS[@]}")
fi

{
    printf '# College x86-64 lab environment lock\n'
    printf '# captured_utc: %s\n' "$(date -u '+%Y-%m-%dT%H:%M:%SZ' 2>/dev/null || printf 'unknown')"
    printf '# host: %s\n' "$(uname -srm 2>/dev/null || printf 'unknown')"
    printf 'image: %s\n' "$IMAGE"
    printf 'image_manifest_digest: %s\n' "${MANIFEST_DIGEST:-unavailable}"
    printf 'image_config_id: %s\n' "$CONFIG_ID"
    printf 'image_repo_digests: %s\n' "${REPO_DIGESTS:-none (local build)}"
    printf 'base_image: %s\n' "$BASE_REF"
    printf 'debian_snapshot: %s\n' "$SNAPSHOT"
    printf 'image_created: %s\n' "$(docker image inspect "$IMAGE" --format '{{.Created}}' 2>/dev/null || printf 'unknown')"
    printf 'docker_client: %s\n' "$(docker --version 2>/dev/null || printf 'unknown')"
    printf 'docker_server: %s\n' "$(docker version --format '{{.Server.Version}}' 2>/dev/null || printf 'unknown')"
    printf '\n[lab-doctor]\n'
} > "$LOG"

docker run "${RUN_ARGS[@]}" "$IMAGE" lab-doctor >>"$LOG" 2>&1
DOCTOR_STATUS=$?

# Capture every installed package version, filtered to installed packages.
docker run --rm --platform linux/amd64 --network none --cap-drop ALL "$IMAGE" \
    dpkg-query -W -f='${Status}\t${Package}=${Version}\n' >"$RAW_PKG" 2>"$PKG_ERR"
PKG_STATUS=$?

CAPTURE_OK=1
MISSING_PKGS=""
if [ "$PKG_STATUS" -ne 0 ] || [ ! -s "$RAW_PKG" ]; then
    CAPTURE_OK=0
    MISSING_PKGS="(dpkg-query failed or returned no packages)"
else
    awk -F'\t' '$1 == "install ok installed" { print $2 }' "$RAW_PKG" >"$PKG_FILE"
    if [ ! -s "$PKG_FILE" ]; then
        CAPTURE_OK=0
        MISSING_PKGS="(no installed packages parsed)"
    fi
fi

if [ "$CAPTURE_OK" -eq 1 ]; then
    MISSING_PKGS="$(awk -F= -v req="$REQUIRED_PACKAGES" '
        BEGIN { n = split(req, parts, " "); for (i = 1; i <= n; i++) want[parts[i]] = 1 }
        { have[$1] = 1 }
        END { for (p in want) if (!(p in have)) print p }
    ' "$PKG_FILE" | sort | tr '\n' ' ' | sed 's/[[:space:]]*$//')"
    if [ -n "$MISSING_PKGS" ]; then
        CAPTURE_OK=0
    fi
fi

{
    printf '\n[package_versions]\n'
    if [ "$CAPTURE_OK" -eq 1 ]; then
        cat "$PKG_FILE"
    else
        printf 'CAPTURE FAILED: dpkg-query status=%s; issue: %s\n' "$PKG_STATUS" "${MISSING_PKGS:-unknown}"
        if [ -s "$PKG_ERR" ]; then
            printf 'dpkg-query stderr: %s\n' "$(tr '\n' ' ' < "$PKG_ERR")"
        fi
    fi
    printf '\n[result]\n'
    if [ "$DOCTOR_STATUS" -eq 0 ]; then
        printf 'lab-doctor: PASS\n'
    else
        printf 'lab-doctor: FAIL (exit %s)\n' "$DOCTOR_STATUS"
    fi
    if [ "$CAPTURE_OK" -eq 1 ]; then
        printf 'capture: complete\n'
    else
        printf 'capture: INCOMPLETE\n'
    fi
} >> "$LOG"

cat "$LOG"

if [ "$DOCTOR_STATUS" -ne 0 ]; then
    printf '\nContainer verification FAILED; lock not written.\n' >&2
    exit 1
fi

if [ "$CAPTURE_OK" -ne 1 ]; then
    printf '\nEnvironment capture INCOMPLETE (see [package_versions]); lock not written.\n' >&2
    exit 1
fi

if [ -n "$LOCK_OUT" ]; then
    if cp "$LOG" "$LOCK_OUT"; then
        printf '\nWrote environment lock to %s\n' "$LOCK_OUT"
    else
        printf '\nCould not write environment lock to %s\n' "$LOCK_OUT" >&2
        exit 1
    fi
fi

exit 0
