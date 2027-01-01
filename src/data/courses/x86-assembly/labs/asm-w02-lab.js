export default {
  "id": "asm-w02-lab",
  "kind": "lab",
  "unit": 1,
  "week": 2,
  "tier": "core",
  "title": "Register Transfer and Width Tracing",
  "timeEstimate": "60-90 min",
  "objectives": [
    "Trace register transfers and mixed-width writes in the simulator and, where available, GDB."
  ],
  "prerequisites": [
    "asm-w02"
  ],
  "softGate": {
    "recommendedLessons": [
      "asm-w02"
    ],
    "warning": "Recommended after asm-w02; the lab remains open now."
  },
  "container": {
    "image": "learningzone/x86-lab:bookworm-20250630",
    "workdir": "/workspace/labs/asm-w02-lab",
    "flags": [
      "-masm=intel",
      "-O0",
      "-g",
      "--64"
    ],
    "tools": [
      "gcc",
      "as",
      "ld",
      "objdump",
      "readelf",
      "gdb"
    ]
  },
  "setup": [],
  "starterFiles": [],
  "steps": [],
  "selfCheck": {
    "command": "./selfcheck.sh",
    "checks": [],
    "expectedOutput": "PASS"
  },
  "deliverables": [],
  "rubric": [],
  "stretch": []
};
