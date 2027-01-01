# syntax=docker/dockerfile:1
#
# Pinned lab image for LearningZone College x86-64 assembly.
#
# Build from this directory:
#   docker build --platform linux/amd64 -t learningzone/x86-lab:bookworm-20250630 docs/college-x86/environment
#
# Both the base image digest and the Debian snapshot timestamp are pinned.
# If either changes, bump both together and re-run verify-container.sh.
# Built image manifest digest (BuildKit metadata), config ID/RepoDigests, and all
# installed package versions are recorded by verify-container.sh --build --write-lock
# after the first verified build on a Docker-capable host (see README.md).

FROM debian:bookworm-20250630-slim@sha256:6ac2c08566499cc2415926653cf2ed7c3aedac445675a013cc09469c9e118fdd

ARG DEBIAN_SNAPSHOT=20250630T000000Z
ARG LAB_UID=1000
ARG LAB_GID=1000

LABEL org.opencontainers.image.title="LearningZone College x86-64 assembly lab"
LABEL org.opencontainers.image.description="Pinned Debian bookworm toolchain for the college x86-64 assembly course labs"
LABEL org.opencontainers.image.version="bookworm-20250630"

ENV LANG=C.UTF-8 \
    LC_ALL=C.UTF-8

# Use only the pinned snapshot; snapshot packages are past their Valid-Until date.
RUN set -eu; \
    rm -f /etc/apt/sources.list /etc/apt/sources.list.d/*.list /etc/apt/sources.list.d/*.sources; \
    printf 'deb [check-valid-until=no] http://snapshot.debian.org/archive/debian/%s bookworm main\n' "${DEBIAN_SNAPSHOT}" > /etc/apt/sources.list; \
    printf 'deb [check-valid-until=no] http://snapshot.debian.org/archive/debian-security/%s bookworm-security main\n' "${DEBIAN_SNAPSHOT}" >> /etc/apt/sources.list; \
    printf 'Acquire::Check-Valid-Until "false";\n' > /etc/apt/apt.conf.d/99snapshot; \
    apt-get -o Acquire::Retries=3 update; \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        bash \
        ca-certificates \
        coreutils \
        diffutils \
        file \
        findutils \
        g++ \
        gcc \
        gdb \
        git \
        libc6-dev \
        binutils \
        linux-perf \
        make \
        procps \
        python3 \
        strace \
        util-linux \
        xxd; \
    apt-get clean; \
    rm -rf /var/lib/apt/lists/*

RUN set -eu; \
    groupadd --gid "${LAB_GID}" labuser; \
    useradd --uid "${LAB_UID}" --gid "${LAB_GID}" --create-home --shell /bin/bash labuser; \
    install -d -o "${LAB_UID}" -g "${LAB_GID}" /workspace /home/labuser/.gdb; \
    printf '%s\n' \
        'set debuginfod enabled off' \
        'set pagination off' \
        'set disassembly-flavor intel' \
        > /home/labuser/.gdbinit; \
    chown "${LAB_UID}:${LAB_GID}" /home/labuser/.gdbinit

COPY lab-doctor.sh /usr/local/bin/lab-doctor
RUN chmod 0755 /usr/local/bin/lab-doctor

ENV HOME=/home/labuser
WORKDIR /workspace
USER labuser

CMD ["/bin/bash"]
