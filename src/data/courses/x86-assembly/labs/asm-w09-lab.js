export default {
  "id": "asm-w09-lab",
  "kind": "lab",
  "unit": 3,
  "week": 9,
  "tier": "core",
  "title": "Static Data and Addressing",
  "timeEstimate": "60-90 min",
  "objectives": [
    "Store, retrieve, and modify values in .data and .bss using pointers and lea."
  ],
  "prerequisites": [
    "asm-w09"
  ],
  "softGate": {
    "recommendedLessons": [
      "asm-w09"
    ],
    "warning": "Recommended after asm-w09; the lab remains open now."
  },
  "container": {
    "image": "learningzone/x86-lab:bookworm-20250630",
    "workdir": "/workspace/labs/asm-w09-lab",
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
