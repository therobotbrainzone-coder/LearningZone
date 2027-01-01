export default {
  "id": "u2-lab",
  "kind": "lab",
  "unit": 2,
  "tier": "core",
  "title": "u2-lab",
  "timeEstimate": "60-90 min",
  "objectives": [
    "Do the lab."
  ],
  "prerequisites": [],
  "softGate": {
    "recommendedLessons": [],
    "warning": "None."
  },
  "container": {
    "image": "learningzone/x86-lab:bookworm-20250630",
    "workdir": "/workspace/labs/u2-lab",
    "flags": [
      "-O0",
      "-g"
    ],
    "tools": []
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
