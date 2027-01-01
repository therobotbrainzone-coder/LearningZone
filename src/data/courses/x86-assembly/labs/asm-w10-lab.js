export default {
  "id": "asm-w10-lab",
  "kind": "lab",
  "unit": 3,
  "week": 10,
  "tier": "core",
  "title": "Array Processing",
  "timeEstimate": "60-90 min",
  "objectives": [
    "Compute the sum, minimum, maximum, and a transformed copy of an integer array."
  ],
  "prerequisites": [
    "asm-w10"
  ],
  "softGate": {
    "recommendedLessons": [
      "asm-w10"
    ],
    "warning": "Recommended after asm-w10; the lab remains open now."
  },
  "container": {
    "image": "learningzone/x86-lab:bookworm-20250630",
    "workdir": "/workspace/labs/asm-w10-lab",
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
