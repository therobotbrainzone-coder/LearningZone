export default {
  "id": "asm-w11-lab",
  "kind": "lab",
  "unit": 3,
  "week": 11,
  "tier": "core",
  "title": "Stack-Based Calculator",
  "timeEstimate": "60-90 min",
  "objectives": [
    "Build a stack-based calculator using push and pop for operands and intermediate values."
  ],
  "prerequisites": [
    "asm-w11"
  ],
  "softGate": {
    "recommendedLessons": [
      "asm-w11"
    ],
    "warning": "Recommended after asm-w11; the lab remains open now."
  },
  "container": {
    "image": "learningzone/x86-lab:bookworm-20250630",
    "workdir": "/workspace/labs/asm-w11-lab",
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
