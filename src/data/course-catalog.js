import { X86 } from "./courses/x86.js";
import { CALC } from "./courses/calculus1.js";
import { EE } from "./courses/electrical-engineering.js";
import { BIN } from "./courses/binary.js";
import { GEO } from "./courses/geometry.js";
import { NEW_COURSE } from "./courses/new-course.js";

export const COURSES=[
{name:"x86-64 assembly",blurb:"64-bit registers, arithmetic, flags, loops, the stack and calling conventions",key:"register-run",lessons:X86},
{name:"Calculus 1",blurb:"Limits, derivatives and integrals",key:"register-run-calc",lessons:CALC},
{name:"Intro to electrical engineering",blurb:"Ohm's law, circuits and power",key:"register-run-ee",lessons:EE},
{name:"Binary basics",blurb:"Start here before x86: counting, hex and bit logic",key:"learning-zone-bin",lessons:BIN},
{name:"Geometry",blurb:"Angles, triangles, area, circles and Pythagoras",key:"learning-zone-geo",lessons:GEO},
{name:"New course",blurb:"A new course is in the works.",key:"learning-zone-new-course",lessons:NEW_COURSE}];
