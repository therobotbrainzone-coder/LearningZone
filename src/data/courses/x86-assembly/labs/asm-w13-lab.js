export default {
  "id": "asm-w13-lab",
  "kind": "lab",
  "unit": 4,
  "week": 13,
  "tier": "core",
  "title": "Bit Manipulation Utility",
  "timeEstimate": "60-90 min",
  "objectives": [
    "Implement set, clear, toggle, test, and rotate operations plus a small bitfield packer."
  ],
  "prerequisites": [
    "asm-w13"
  ],
  "softGate": {
    "recommendedLessons": [
      "asm-w13"
    ],
    "warning": "Recommended after asm-w13; the lab remains open now."
  },
  "container": {
    "image": "learningzone/x86-lab:bookworm-20250630",
    "workdir": "/workspace/labs/asm-w13-lab",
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
