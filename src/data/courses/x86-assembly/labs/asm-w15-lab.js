export default {
  "id": "asm-w15-lab",
  "kind": "lab",
  "unit": 4,
  "week": 15,
  "tier": "core",
  "title": "C and Assembly Interop",
  "timeEstimate": "60-90 min",
  "objectives": [
    "Write an assembly function called from a C test program, link with GCC/GAS, and record ABI/register behavior."
  ],
  "prerequisites": [
    "asm-w15"
  ],
  "softGate": {
    "recommendedLessons": [
      "asm-w15"
    ],
    "warning": "Recommended after asm-w15; the lab remains open now."
  },
  "container": {
    "image": "learningzone/x86-lab:bookworm-20250630",
    "workdir": "/workspace/labs/asm-w15-lab",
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
