export default {
  "id": "asm-w06-lab",
  "kind": "lab",
  "unit": 2,
  "week": 6,
  "tier": "core",
  "title": "Decision-Making Program",
  "timeEstimate": "60-90 min",
  "objectives": [
    "Implement a decision-making program with multiple conditional branch paths."
  ],
  "prerequisites": [
    "asm-w06"
  ],
  "softGate": {
    "recommendedLessons": [
      "asm-w06"
    ],
    "warning": "Recommended after asm-w06; the lab remains open now."
  },
  "container": {
    "image": "learningzone/x86-lab:bookworm-20250630",
    "workdir": "/workspace/labs/asm-w06-lab",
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
