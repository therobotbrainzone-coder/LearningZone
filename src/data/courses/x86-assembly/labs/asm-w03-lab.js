export default {
  "id": "asm-w03-lab",
  "kind": "lab",
  "unit": 1,
  "week": 3,
  "tier": "core",
  "title": "Data Representation and Conversion",
  "timeEstimate": "60-90 min",
  "objectives": [
    "Inspect bytes, words, and quadwords in memory and predict signed and unsigned interpretations."
  ],
  "prerequisites": [
    "asm-w03"
  ],
  "softGate": {
    "recommendedLessons": [
      "asm-w03"
    ],
    "warning": "Recommended after asm-w03; the lab remains open now."
  },
  "container": {
    "image": "learningzone/x86-lab:bookworm-20250630",
    "workdir": "/workspace/labs/asm-w03-lab",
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
