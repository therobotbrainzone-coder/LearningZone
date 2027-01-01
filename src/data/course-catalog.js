import { X86 } from "./courses/x86.js";
import { CALC } from "./courses/calculus1.js";
import { EE } from "./courses/electrical-engineering.js";
import { BIN } from "./courses/binary.js";
import { GEO } from "./courses/geometry.js";
import { NEW_COURSE } from "./courses/new-course.js";
import { X86_COLLEGE_UNITS, X86_COLLEGE_LESSONS, X86_COLLEGE_LABS, X86_COLLEGE_ASSESSMENTS, X86_COLLEGE_ASSESSMENT_PLAN } from "./courses/x86-college/index.js";
import { X86_ASSEMBLY_UNITS, X86_ASSEMBLY_LESSONS, X86_ASSEMBLY_LABS, X86_ASSEMBLY_ASSESSMENTS, X86_ASSEMBLY_ASSESSMENT_PLAN } from "./courses/x86-assembly/index.js";

export const COURSES=[
{name:"Intro to x86-64 assembly",blurb:"A beginner introduction to 64-bit registers, arithmetic, flags, loops and the stack",key:"register-run",theme:"x86",lessons:X86},
{name:"Calculus 1",blurb:"Limits, derivatives and integrals",key:"register-run-calc",theme:"calc",lessons:CALC},
{name:"Intro to electrical engineering",blurb:"Ohm's law, circuits and power",key:"register-run-ee",theme:"ee",lessons:EE},
{name:"Binary basics",blurb:"Start here before x86: counting, hex and bit logic",key:"learning-zone-bin",theme:"bin",lessons:BIN},
{name:"Geometry",blurb:"Angles, triangles, area, circles and Pythagoras",key:"learning-zone-geo",theme:"geo",lessons:GEO},
{name:"x86-64 Reverse Engineering & Security",blurb:"A one-semester, toolchain-backed study of x86-64 internals, reverse engineering, and low-level security",key:"x86-college",theme:"college",kind:"college",lessons:X86_COLLEGE_LESSONS,units:X86_COLLEGE_UNITS,labs:X86_COLLEGE_LABS,assessments:X86_COLLEGE_ASSESSMENTS,assessmentPlan:X86_COLLEGE_ASSESSMENT_PLAN},
{name:"College x86-64 Assembly",blurb:"A one-semester introduction to x86-64 assembly programming and computer organization in GAS Intel syntax on Linux with the System V AMD64 ABI",key:"x86-assembly",theme:"college",kind:"college",lessons:X86_ASSEMBLY_LESSONS,units:X86_ASSEMBLY_UNITS,labs:X86_ASSEMBLY_LABS,assessments:X86_ASSEMBLY_ASSESSMENTS,assessmentPlan:X86_ASSEMBLY_ASSESSMENT_PLAN},
{name:"New course",blurb:"A new course is in the works.",key:"learning-zone-new-course",theme:"hub",lessons:NEW_COURSE}];
