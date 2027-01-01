import asmU1 from "./units/asm-u1.js";
import asmU2 from "./units/asm-u2.js";
import asmU3 from "./units/asm-u3.js";
import asmU4 from "./units/asm-u4.js";
import asmW01 from "./lessons/asm-w01.js";
import asmW02 from "./lessons/asm-w02.js";
import asmW03 from "./lessons/asm-w03.js";
import asmW04 from "./lessons/asm-w04.js";
import asmW05 from "./lessons/asm-w05.js";
import asmW06 from "./lessons/asm-w06.js";
import asmW07 from "./lessons/asm-w07.js";
import asmW09 from "./lessons/asm-w09.js";
import asmW10 from "./lessons/asm-w10.js";
import asmW11 from "./lessons/asm-w11.js";
import asmW12 from "./lessons/asm-w12.js";
import asmW13 from "./lessons/asm-w13.js";
import asmW14 from "./lessons/asm-w14.js";
import asmW15 from "./lessons/asm-w15.js";
import asmW01Lab from "./labs/asm-w01-lab.js";
import asmW02Lab from "./labs/asm-w02-lab.js";
import asmW03Lab from "./labs/asm-w03-lab.js";
import asmW04Lab from "./labs/asm-w04-lab.js";
import asmW05Lab from "./labs/asm-w05-lab.js";
import asmW06Lab from "./labs/asm-w06-lab.js";
import asmW07Lab from "./labs/asm-w07-lab.js";
import asmW09Lab from "./labs/asm-w09-lab.js";
import asmW10Lab from "./labs/asm-w10-lab.js";
import asmW11Lab from "./labs/asm-w11-lab.js";
import asmW13Lab from "./labs/asm-w13-lab.js";
import asmW14Lab from "./labs/asm-w14-lab.js";
import asmW15Lab from "./labs/asm-w15-lab.js";

export const X86_ASSEMBLY_UNITS = [asmU1, asmU2, asmU3, asmU4];
export const X86_ASSEMBLY_LESSONS = [asmW01, asmW02, asmW03, asmW04, asmW05, asmW06, asmW07, asmW09, asmW10, asmW11, asmW12, asmW13, asmW14, asmW15];
export const X86_ASSEMBLY_LABS = [asmW01Lab, asmW02Lab, asmW03Lab, asmW04Lab, asmW05Lab, asmW06Lab, asmW07Lab, asmW09Lab, asmW10Lab, asmW11Lab, asmW13Lab, asmW14Lab, asmW15Lab];
export const X86_ASSEMBLY_ASSESSMENTS = {
  "exam-1": {
    "status": "not-started"
  },
  "midterm": {
    "status": "not-started"
  },
  "project-1": {
    "status": "not-started"
  },
  "project-2": {
    "status": "not-started"
  },
  "final": {
    "status": "not-started"
  },
  "capstone": {
    "option": null,
    "milestones": {},
    "status": "not-started"
  }
};
export const X86_ASSEMBLY_ASSESSMENT_PLAN = {
  "defaultAction": "capstone",
  "milestones": [
    {
      "unitId": "asm-u1",
      "entries": [
        "exam-1"
      ]
    },
    {
      "unitId": "asm-u2",
      "entries": [
        "midterm",
        "project-1"
      ]
    },
    {
      "unitId": "asm-u3",
      "entries": [
        "project-2"
      ]
    },
    {
      "unitId": "asm-u4",
      "entries": [
        "final",
        "capstone"
      ]
    }
  ],
  "entries": {
    "exam-1": {
      "id": "asm-exam-1",
      "title": "Exam 1 (Week 4)",
      "buttonLabel": "Exam 1 readiness",
      "coverage": [
        "Coverage: Weeks 1-4 - fundamentals, registers, data movement, number systems, data representation, arithmetic, and arithmetic flags; written and tracing/practical components."
      ]
    },
    "midterm": {
      "id": "asm-midterm",
      "title": "Midterm (Week 8)",
      "buttonLabel": "Midterm readiness",
      "coverage": [
        "Coverage: Weeks 1-7 - fundamentals, registers, mov, arithmetic, binary/hex, two's complement, flags, cmp/test, conditional jumps, and loops; written, tracing, and programming practical components."
      ]
    },
    "project-1": {
      "id": "asm-project-1",
      "title": "Project 1 (Week 8): Number Guessing Game",
      "buttonLabel": "Project 1 brief",
      "coverage": [
        "Build a Number Guessing Game in assembly using the course-provided starter I/O helper. Focus on comparisons, branches, and loops; the helper is explained in Week 15."
      ]
    },
    "project-2": {
      "id": "asm-project-2",
      "title": "Project 2 (Week 12): Array Statistics Program",
      "buttonLabel": "Project 2 brief",
      "coverage": [
        "Build an assembly array statistics program that accepts an array of integers and implements procedures for sum, average (document rounding/truncation), minimum, and maximum with a test driver/self-check. Multiple procedures and System V-compliant stack frames are required."
      ]
    },
    "final": {
      "id": "asm-final",
      "title": "Final exam (Week 16)",
      "buttonLabel": "Final exam readiness",
      "coverage": [
        "Coverage: comprehensive, with emphasis on memory, arrays, stack, procedures, ABI, bitwise/string operations, and C/assembly integration; written, programming practical, and project presentation components."
      ]
    },
    "capstone": {
      "id": "asm-capstone",
      "title": "Capstone (Week 16)",
      "buttonLabel": "Capstone panel",
      "buttonClass": "main",
      "panelLabel": "Capstone panel",
      "optionsHeading": "Capstone project options (choose one)",
      "options": [
        "Array statistics/report tool",
        "Integer or RPN evaluator",
        "Bit-level data utility",
        "Text analysis tool"
      ],
      "deliverables": "Required deliverables: design, working multi-function assembly implementation, automated tests, and a short presentation/defense. The capstone must incorporate arithmetic, loops, conditional jumps, memory storage, arrays, procedures, stack operations, and bitwise operations; string processing and C interop are strongly recommended."
    }
  }
};
