export default {
  "id": "asm-w04-lab",
  "kind": "lab",
  "unit": 1,
  "week": 4,
  "tier": "core",
  "title": "Arithmetic Calculator",
  "timeEstimate": "60-90 min",
  "objectives": [
    "Implement an arithmetic calculator covering signed and unsigned operations, division, and overflow."
  ],
  "prerequisites": [
    "asm-w04"
  ],
  "softGate": {
    "recommendedLessons": [
      "asm-w04"
    ],
    "warning": "Recommended after asm-w04; the lab remains open now."
  },
  "container": {
    "image": "learningzone/x86-lab:bookworm-20250630",
    "workdir": "/workspace/labs/asm-w04-lab",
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
