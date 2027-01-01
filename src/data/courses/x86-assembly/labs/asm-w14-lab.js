export default {
  "id": "asm-w14-lab",
  "kind": "lab",
  "unit": 4,
  "week": 14,
  "tier": "core",
  "title": "String Analysis",
  "timeEstimate": "60-90 min",
  "objectives": [
    "Compute string length, search or count a character, and copy or reverse a string."
  ],
  "prerequisites": [
    "asm-w14"
  ],
  "softGate": {
    "recommendedLessons": [
      "asm-w14"
    ],
    "warning": "Recommended after asm-w14; the lab remains open now."
  },
  "container": {
    "image": "learningzone/x86-lab:bookworm-20250630",
    "workdir": "/workspace/labs/asm-w14-lab",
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
