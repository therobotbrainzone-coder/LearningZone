export default {
  "id": "asm-w05-lab",
  "kind": "lab",
  "unit": 2,
  "week": 5,
  "tier": "core",
  "title": "Number Comparison",
  "timeEstimate": "60-90 min",
  "objectives": [
    "Compare signed and unsigned values and report ordered relationships and flag outcomes."
  ],
  "prerequisites": [
    "asm-w05"
  ],
  "softGate": {
    "recommendedLessons": [
      "asm-w05"
    ],
    "warning": "Recommended after asm-w05; the lab remains open now."
  },
  "container": {
    "image": "learningzone/x86-lab:bookworm-20250630",
    "workdir": "/workspace/labs/asm-w05-lab",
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
