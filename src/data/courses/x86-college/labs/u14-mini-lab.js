export default {
  "id": "u14-mini-lab",
  "kind": "lab",
  "unit": 14,
  "tier": "mini",
  "title": "u14-mini-lab",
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
    "workdir": "/workspace/labs/u14-mini-lab-lab",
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
