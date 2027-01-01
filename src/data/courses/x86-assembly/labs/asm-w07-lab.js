export default {
  "id": "asm-w07-lab",
  "kind": "lab",
  "unit": 2,
  "week": 7,
  "tier": "core",
  "title": "Loop Programs",
  "timeEstimate": "60-90 min",
  "objectives": [
    "Write a counting loop, a multiplication table, and a summation of a sequence."
  ],
  "prerequisites": [
    "asm-w07"
  ],
  "softGate": {
    "recommendedLessons": [
      "asm-w07"
    ],
    "warning": "Recommended after asm-w07; the lab remains open now."
  },
  "container": {
    "image": "learningzone/x86-lab:bookworm-20250630",
    "workdir": "/workspace/labs/asm-w07-lab",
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
