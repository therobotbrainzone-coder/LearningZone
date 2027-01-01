#!/usr/bin/env node
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

import {COURSES} from "../src/data/course-catalog.js";
import {X86_COLLEGE_UNITS, X86_COLLEGE_LESSONS, X86_COLLEGE_LABS} from "../src/data/courses/x86-college/index.js";
import {
  X86_ASSEMBLY_UNITS, X86_ASSEMBLY_LESSONS, X86_ASSEMBLY_LABS, X86_ASSEMBLY_ASSESSMENT_PLAN
} from "../src/data/courses/x86-assembly/index.js";
import {createCollegeCourseUI} from "../src/ui/college-course.js";
import {createCollegeLabUI} from "../src/ui/college-lab.js";
import {createCollegeLessonUI} from "../src/ui/college-lesson.js";
import {
  COLLEGE_PROGRESS_SCHEMA, collegeProgressSchema, collegeHomeViewModel, loadCollegeProgress,
  recordCollegeAnswer, recordCollegeLab, recordCollegeTask, resetCollegeProgress,
  saveCollegeProgress, summarizeCollegeProgress
} from "../src/core/college-progress.js";
import {isCollegeLessonReady, isCollegeLabReady} from "../src/core/college-readiness.js";
import {evaluateLessonTask} from "../src/core/college-tasks.js";
import {createCollegeMachine, run, snapshot} from "../src/core/college-simulator.js";

class Element {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this.hidden = false;
    this.disabled = false;
    this.className = "";
    this.onclick = null;
    this._text = "";
    this._html = "";
  }

  get textContent() {
    const htmlText = this._html.replace(/<[^>]*>/g, " ");
    return [this._text, htmlText, ...this.children.map(child => child.textContent)].join(" ");
  }

  set textContent(value) {
    this._text = String(value);
    this._html = "";
    this.children = [];
  }

  set innerHTML(value) {
    this._html = String(value);
    this._text = "";
    this.children = [];
  }

  append(...nodes) {
    for (const node of nodes) {
      if (node instanceof Element) this.children.push(node);
      else this._text += String(node);
    }
  }

  replaceChildren(...nodes) {
    this.children = [];
    this._text = "";
    this._html = "";
    this.append(...nodes);
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }

  replaceWith(node) {
    this.replacedWith = node;
  }
}

function descendants(node) {
  return [node, ...node.children.flatMap(descendants)];
}

const oldDocument = globalThis.document;
const oldStorage = globalThis.localStorage;
const elements = new Map(["title", "home", "reset", "stats", "nav", "view", "foot"].map(id => [id, new Element("div")]));
const stored = new Map([
  ["register-run", JSON.stringify({done: [true, false], code: ["legacy"], xp: 30})],
  ["x86-college", JSON.stringify({schema: COLLEGE_PROGRESS_SCHEMA, xp: 4})],
  ["x86-assembly", JSON.stringify({schema: collegeProgressSchema("x86-assembly"), xp: 7})]
]);
globalThis.document = {
  createElement: tag => new Element(tag),
  createTextNode: text => {
    const node = new Element("#text");
    node.textContent = String(text);
    return node;
  },
  body: new Element("body")
};
globalThis.localStorage = {
  getItem: key => stored.get(key) ?? null,
  setItem: (key, value) => stored.set(key, value),
  removeItem: key => stored.delete(key)
};

try {
  const course = COURSES[5];
  assert.equal(course.kind, "college");
  assert.equal(course.theme, "college");
  assert.equal(course.key, "x86-college");
  assert.equal(X86_COLLEGE_UNITS.length, 14);
  assert.equal(X86_COLLEGE_LESSONS.length, 28);
  assert.equal(X86_COLLEGE_LABS.length, 18);
  const unitIds = new Set();
  for (const unit of X86_COLLEGE_UNITS) {
    assert.equal(unitIds.has(unit.id), false, `duplicate unit id ${unit.id}`);
    unitIds.add(unit.id);
    assert.equal(unit.lessonIds.length, 2, `${unit.id} must own 2 lessons`);
    for (const labId of unit.labIds) assert.ok(X86_COLLEGE_LABS.some(l => l.id === labId), `${labId} missing`);
  }

  const ui = createCollegeCourseUI({
    $: id => elements.get(id),
    course
  });

  // Overview: unit-grouped navigation and no undefined.
  ui.open();
  assert.equal(elements.get("nav").children.length, 14, "college navigation is grouped into 14 units");
  assert.doesNotMatch(elements.get("title").textContent, /\bundefined\b/);
  assert.doesNotMatch(elements.get("view").textContent, /\bundefined\b(?! symbols)/); // allow legitimate "undefined symbols" lesson content
  assert.equal(elements.get("reset").hidden, true, "shared legacy reset stays hidden");
  assert.equal(elements.get("home").hidden, false, "home navigation remains available");
  assert.match(elements.get("stats").textContent, /Lessons: 0\/1 authored/);
  assert.match(elements.get("stats").textContent, /Labs: 0\/1 verified/);
  ui.openAssessment("midterm");
  assert.match(elements.get("view").textContent, /0 of 1 authored concept lessons complete/);
  assert.match(elements.get("view").textContent, /0 of 1 authored labs verified/);
  ui.open();
  const firstUnitBody = elements.get("nav").children[0].children[1];
  const firstUnitRows = firstUnitBody.children.filter(child => child.className === "row");
  assert.equal(firstUnitRows[1].children[0].disabled, false, "placeholder lesson remains reachable");
  assert.equal(firstUnitRows[2].children[0].disabled, false, "soft-gated lab remains reachable");
  assert.equal(isCollegeLessonReady(X86_COLLEGE_LESSONS.find(l => l.id === "u1-l1")), true);
  assert.equal(isCollegeLabReady(X86_COLLEGE_LABS.find(l => l.id === "u1-lab")), true);

  // First lesson renders without undefined and uses its own route.
  ui.open(0);
  assert.match(elements.get("view").textContent, /u1-l1/);
  assert.match(elements.get("view").textContent, /From C to Executable/);
  assert.doesNotMatch(elements.get("title").textContent, /\bundefined\b/);
  assert.doesNotMatch(elements.get("view").textContent, /\bundefined\b(?! symbols)/);
  assert.match(elements.get("view").textContent, /Quiz/);

  // Skeleton lessons/labs remain reachable as planned content but cannot be
  // mistaken for authored or complete content.
  ui.open(1);
  assert.match(elements.get("view").textContent, /placeholder/);
  assert.doesNotMatch(elements.get("view").textContent, /Quiz/);
  const afterPlaceholderOpen = JSON.parse(stored.get("x86-college"));
  assert.equal(afterPlaceholderOpen.lessons["u1-l2"]?.completed, undefined);
  const u1l2 = X86_COLLEGE_LESSONS.find(l => l.id === "u1-l2");
  createCollegeLessonUI({
    $: id => elements.get(id),
    course,
    lesson: u1l2,
    onBack: () => {},
    onLab: () => {}
  }).open();
  assert.match(elements.get("view").textContent, /placeholder/);
  assert.equal(JSON.parse(stored.get("x86-college")).lessons["u1-l2"], undefined);
  ui.open("u1-lab");
  assert.match(elements.get("view").textContent, /Toolchain Tour/);
  assert.match(elements.get("view").textContent, /Self-check/);
  assert.equal(JSON.parse(stored.get("x86-college")).labs["u1-lab"], undefined);
  const selfReportButton = descendants(elements.get("view")).find(node =>
    node.tagName === "BUTTON" && node.textContent.startsWith("I ran the container self-check")
  );
  assert.ok(selfReportButton, "Lab 1 offers a clearly labeled self-report control");
  selfReportButton.onclick();
  const storedLabReport = JSON.parse(stored.get("x86-college")).labs["u1-lab"];
  assert.equal(storedLabReport.status, "self-reported");
  assert.equal(storedLabReport.checks, undefined);
  assert.match(elements.get("view").textContent, /not verified in this browser/);

  // Self-reporting cannot create a synthetic successful check or verified status.
  const labReport = recordCollegeLab(loadCollegeProgress(), "u1-lab", true);
  assert.equal(labReport.labs["u1-lab"].status, "self-reported");
  assert.equal(labReport.labs["u1-lab"].checks, undefined);
  assert.equal(labReport.xp, 4, "self-reporting does not award lab verification XP");
  assert.equal(summarizeCollegeProgress(labReport).labsDone, 0);
  assert.equal(summarizeCollegeProgress(labReport).labsSelfReported, 1);
  const oldSelfReport = {
    schema: COLLEGE_PROGRESS_SCHEMA,
    labs: {
      "old-missing": {status: "complete"},
      "old-empty": {status: "complete", checks: {}},
      "old-false": {status: "complete", checks: {lab: false}},
      "old-partial": {status: "complete", checks: {c1: true, c2: false}},
      "u1-lab": {status: "complete", checks: {lab: true}},
      "verified": {status: "complete", checks: {c1: true, c2: true}},
      "stale-failed": {status: "failed", checks: {c1: true}},
      "stale-report": {status: "self-reported", checks: {c1: true}}
    }
  };
  assert.equal(summarizeCollegeProgress(oldSelfReport).labsDone, 1);
  assert.equal(summarizeCollegeProgress(oldSelfReport).labsSelfReported, 6);
  saveCollegeProgress(oldSelfReport);
  const normalizedReports = loadCollegeProgress();
  assert.equal(normalizedReports.labs["stale-failed"].checks, undefined);
  assert.equal(normalizedReports.labs["stale-report"].checks, undefined);
  const failedAfterPass = recordCollegeLab({
    schema: COLLEGE_PROGRESS_SCHEMA,
    labs: {lab: {status: "complete", checks: {c1: true, c2: true}}}
  }, "lab", false, {c1: true, c2: false});
  assert.equal(failedAfterPass.labs.lab.status, "failed");
  assert.equal(failedAfterPass.labs.lab.checks, undefined);

  ui.open("u2-lab");
  assert.match(elements.get("view").textContent, /self-check are not authored yet/);
  assert.equal(JSON.parse(stored.get("x86-college")).labs["u2-lab"], undefined);
  const u2lab = X86_COLLEGE_LABS.find(l => l.id === "u2-lab");
  createCollegeLabUI({$: id => elements.get(id), course, lab: u2lab, onBack: () => {}}).open();
  assert.match(elements.get("view").textContent, /This lab is a placeholder/);
  assert.doesNotMatch(elements.get("view").textContent, /Self-check/);
  assert.equal(JSON.parse(stored.get("x86-college")).labs["u2-lab"], undefined);

  // Golden task solution passes its own checks.
  const u1l1 = X86_COLLEGE_LESSONS.find(l => l.id === "u1-l1");
  for (const task of u1l1.tasks) {
    const result = evaluateLessonTask(task, task.solution);
    assert.equal(result.passed, true, `${task.id} solution should pass`);
  }

  // Pure-JS simulator smoke: 32-bit writes zero-extend and MOV preserves flags.
  const smokeMachine = createCollegeMachine(
    ".intel_syntax noprefix\n.text\nmov rax, 0xFFFFFFFF00000000\nmov eax, 42\n",
    {initial: {flags: {ZF: true, CF: true}}}
  );
  const smokeRun = run(smokeMachine);
  const smokeState = snapshot(smokeMachine);
  assert.equal(smokeRun.stopped, "end");
  assert.equal(smokeRun.error, null);
  assert.equal(BigInt(smokeState.registers.rax), 42n);
  assert.equal(smokeState.flags.ZF, true);
  assert.equal(smokeState.flags.CF, true);

  // App routing contract: every college course gets its own controller keyed
  // by course key; no singleton college lookup or shared reset path.
  const app = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
  const start = app.slice(app.indexOf("function start(course"), app.indexOf("const goalProject"));
  const collegeRoute = start.indexOf('if (course.kind === "college")');
  assert.ok(collegeRoute >= 0, "start routes college courses separately");
  assert.ok(collegeRoute < start.indexOf("open(Math.min"), "college branch precedes legacy lesson flow");
  assert.match(start, /collegeUIFor\(course\)\.open\(lessonIndex\)/);
  assert.match(app, /const collegeControllers = new Map\(\)/);
  assert.match(app, /collegeControllers\.set\(course\.key/);
  assert.match(app, /collegeUIFor\(activeCourse\)\.reset\(\)/);
  assert.match(app, /loadCourse:\s*course\s*=>\s*course\.kind === "college"/);
  assert.match(app, /collegeHomeViewModel\(course, loadCollegeProgress\(course\.key\)\)/);
  assert.doesNotMatch(app, /COURSES\.find\(\s*course\s*=>\s*course\.kind === "college"\s*\)/, "no singleton college lookup");
  assert.match(app, /activeCourse\s*&&\s*activeCourse\.kind\s*===\s*"college"/);

  // Reset isolation.
  const legacyBefore = stored.get("register-run");
  const asmBeforeCollegeReset = stored.get("x86-assembly");
  ui.reset();
  assert.equal(stored.get("register-run"), legacyBefore, "college reset preserves legacy progress");
  assert.equal(stored.get("x86-assembly"), asmBeforeCollegeReset, "security reset preserves assembly progress");
  const resetRecord = JSON.parse(stored.get("x86-college"));
  assert.equal(resetRecord.schema, COLLEGE_PROGRESS_SCHEMA);
  assert.equal(Object.hasOwn(resetRecord, "done"), false, "college reset never writes legacy progress shape");
  assert.deepEqual(resetRecord.lessons, {});

  // New College x86-64 Assembly course: catalog shape, locked layout, IDs, and
  // unit placement of lessons/labs/assessments.
  const asmCourse = COURSES[6];
  assert.ok(asmCourse, "assembly course at catalog index 6");
  assert.equal(asmCourse.name, "College x86-64 Assembly");
  assert.equal(asmCourse.key, "x86-assembly");
  assert.equal(asmCourse.theme, "college");
  assert.equal(asmCourse.kind, "college");
  assert.equal(COURSES[7].name, "New course", "New course placeholder follows the two college courses");
  assert.equal(X86_ASSEMBLY_UNITS.length, 4);
  assert.equal(X86_ASSEMBLY_LESSONS.length, 14);
  assert.equal(X86_ASSEMBLY_LABS.length, 13);
  const expectedAsmLessons = [
    "asm-w01", "asm-w02", "asm-w03", "asm-w04", "asm-w05", "asm-w06", "asm-w07",
    "asm-w09", "asm-w10", "asm-w11", "asm-w12", "asm-w13", "asm-w14", "asm-w15"
  ];
  const expectedAsmLabs = [
    "asm-w01-lab", "asm-w02-lab", "asm-w03-lab", "asm-w04-lab", "asm-w05-lab",
    "asm-w06-lab", "asm-w07-lab", "asm-w09-lab", "asm-w10-lab", "asm-w11-lab",
    "asm-w13-lab", "asm-w14-lab", "asm-w15-lab"
  ];
  assert.deepEqual(X86_ASSEMBLY_UNITS.map(unit => unit.id), ["asm-u1", "asm-u2", "asm-u3", "asm-u4"]);
  assert.deepEqual(X86_ASSEMBLY_LESSONS.map(lesson => lesson.id), expectedAsmLessons);
  assert.deepEqual(X86_ASSEMBLY_LESSONS.map(lesson => lesson.week), [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15]);
  assert.deepEqual(X86_ASSEMBLY_LABS.map(lab => lab.id), expectedAsmLabs);
  assert.deepEqual(X86_ASSEMBLY_LABS.map(lab => lab.week), [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 13, 14, 15]);
  assert.equal(X86_ASSEMBLY_LESSONS.some(lesson => lesson.week === 8 || lesson.week === 16), false, "Weeks 8 and 16 have no new concept lesson");
  assert.equal(X86_ASSEMBLY_LABS.some(lab => [8, 12, 16].includes(lab.week)), false, "no weekly lab in Weeks 8, 12, or 16");
  for (const unit of X86_ASSEMBLY_UNITS) {
    for (const lessonId of unit.lessonIds) {
      assert.ok(X86_ASSEMBLY_LESSONS.some(lesson => lesson.id === lessonId), `${lessonId} missing`);
    }
    for (const labId of unit.labIds) {
      assert.ok(X86_ASSEMBLY_LABS.some(lab => lab.id === labId), `${labId} missing`);
    }
  }
  assert.deepEqual(X86_ASSEMBLY_UNITS[0].lessonIds, ["asm-w01", "asm-w02", "asm-w03", "asm-w04"]);
  assert.deepEqual(X86_ASSEMBLY_UNITS[0].labIds, ["asm-w01-lab", "asm-w02-lab", "asm-w03-lab", "asm-w04-lab"]);
  assert.deepEqual(X86_ASSEMBLY_UNITS[1].lessonIds, ["asm-w05", "asm-w06", "asm-w07"]);
  assert.deepEqual(X86_ASSEMBLY_UNITS[1].labIds, ["asm-w05-lab", "asm-w06-lab", "asm-w07-lab"]);
  assert.deepEqual(X86_ASSEMBLY_UNITS[2].lessonIds, ["asm-w09", "asm-w10", "asm-w11", "asm-w12"]);
  assert.deepEqual(X86_ASSEMBLY_UNITS[2].labIds, ["asm-w09-lab", "asm-w10-lab", "asm-w11-lab"]);
  assert.deepEqual(X86_ASSEMBLY_UNITS[3].lessonIds, ["asm-w13", "asm-w14", "asm-w15"]);
  assert.deepEqual(X86_ASSEMBLY_UNITS[3].labIds, ["asm-w13-lab", "asm-w14-lab", "asm-w15-lab"]);
  assert.equal(isCollegeLessonReady(X86_ASSEMBLY_LESSONS.find(lesson => lesson.id === "asm-w01")), true, "Week 1 lesson is authored and ready");
  assert.equal(X86_ASSEMBLY_LESSONS.filter(lesson => lesson.id !== "asm-w01").every(lesson => isCollegeLessonReady(lesson) === false), true, "remaining lessons start as placeholders");
  const asmW01 = X86_ASSEMBLY_LESSONS.find(lesson => lesson.id === "asm-w01");
  assert.equal(asmW01.quiz.length, 8, "Week 1 lesson has 8 quiz questions");
  assert.equal(asmW01.q.length, asmW01.quiz.length, "Week 1 q tuples align with quiz");
  for (let i = 0; i < asmW01.quiz.length; i++) {
    const entry = asmW01.quiz[i];
    assert.equal(entry.id, `asm-w01-q${i}`);
    assert.ok(Number.isInteger(entry.answer) && entry.answer >= 0 && entry.answer < entry.options.length, `${entry.id} answer index is valid`);
    assert.deepEqual(asmW01.q[i], [entry.prompt, entry.options, entry.answer, entry.explanation], `asm-w01 q and quiz stay in sync at ${i}`);
  }
  assert.equal(asmW01.tasks.length, 3, "Week 1 lesson has three practice tasks");
  for (const task of asmW01.tasks) {
    const result = evaluateLessonTask(task, task.solution);
    assert.equal(result.passed, true, `${task.id} solution should pass`);
  }
  assert.equal(isCollegeLabReady(X86_ASSEMBLY_LABS.find(lab => lab.id === "asm-w01-lab")), true, "Week 1 lab is authored and ready");
  assert.equal(X86_ASSEMBLY_LABS.filter(lab => lab.id !== "asm-w01-lab").every(lab => isCollegeLabReady(lab) === false), true, "remaining labs start as placeholders");
  assert.equal(X86_ASSEMBLY_ASSESSMENT_PLAN.defaultAction, "capstone");
  assert.deepEqual(
    Object.fromEntries(Object.entries(X86_ASSEMBLY_ASSESSMENT_PLAN.entries).map(([kind, entry]) => [kind, entry.id])),
    {
      "exam-1": "asm-exam-1",
      "midterm": "asm-midterm",
      "project-1": "asm-project-1",
      "project-2": "asm-project-2",
      "final": "asm-final",
      "capstone": "asm-capstone"
    },
    "assessment entries preserve the locked stable IDs"
  );

  // Assembly course UI: 4 unit groups, assessment placement, placeholders, and
  // no writes into the security course's progress record.
  const asmUI = createCollegeCourseUI({ $: id => elements.get(id), course: asmCourse });
  const collegeBeforeAsm = stored.get("x86-college");
  asmUI.open();
  assert.equal(elements.get("nav").children.length, 4, "assembly navigation is grouped into 4 units");
  assert.doesNotMatch(elements.get("title").textContent, /\bundefined\b/);
  assert.doesNotMatch(elements.get("view").textContent, /\bundefined\b/);
  assert.match(elements.get("stats").textContent, /Lessons: 0\/1 authored/);
  assert.match(elements.get("stats").textContent, /Labs: 0\/1 verified/);
  const unitButtons = index => descendants(elements.get("nav").children[index])
    .filter(node => node.tagName === "BUTTON")
    .map(node => node.textContent.trim());
  assert.ok(unitButtons(0).includes("Exam 1 readiness"), "Unit 1 exposes Exam 1");
  assert.ok(unitButtons(1).includes("Midterm readiness"), "Unit 2 exposes Midterm");
  assert.ok(unitButtons(1).includes("Project 1 brief"), "Unit 2 exposes Project 1");
  assert.ok(unitButtons(2).includes("Project 2 brief"), "Unit 3 exposes Project 2");
  assert.ok(unitButtons(3).includes("Final exam readiness"), "Unit 4 exposes Final exam");
  assert.ok(unitButtons(3).includes("Capstone panel"), "Unit 4 exposes Capstone");
  for (const kind of ["exam-1", "midterm", "project-1", "project-2", "final", "capstone"]) {
    asmUI.openAssessment(kind);
    assert.doesNotMatch(elements.get("title").textContent, /\bundefined\b/, `${kind} title`);
    assert.doesNotMatch(elements.get("view").textContent, /\bundefined\b/, `${kind} panel`);
  }
  asmUI.openAssessment("exam-1");
  assert.match(elements.get("view").textContent, /Weeks 1-4/);
  asmUI.openAssessment("midterm");
  assert.match(elements.get("view").textContent, /Weeks 1-7/);
  asmUI.openAssessment("project-1");
  assert.match(elements.get("view").textContent, /Number Guessing Game/);
  asmUI.openAssessment("project-2");
  assert.match(elements.get("view").textContent, /Array Statistics Program/);
  asmUI.openAssessment("capstone");
  assert.match(elements.get("view").textContent, /Array statistics\/report tool/);
  asmUI.open(0);
  assert.match(elements.get("view").textContent, /asm-w01/);
  assert.match(elements.get("view").textContent, /Introduction to Assembly Language/);
  assert.match(elements.get("view").textContent, /Quiz/);
  assert.match(elements.get("view").textContent, /Practice tasks/);
  assert.match(elements.get("view").textContent, /Lab tie-in/);
  assert.match(elements.get("view").textContent, /asm-w01-lab/);
  assert.doesNotMatch(elements.get("view").textContent, /\bundefined\b/);
  assert.doesNotMatch(elements.get("view").textContent, /placeholder/);
  let asmStored = JSON.parse(stored.get("x86-assembly"));
  assert.equal(asmStored.lessons?.["asm-w01"]?.completed, false, "authored lesson records progress on open");
  assert.equal(stored.get("x86-college"), collegeBeforeAsm, "assembly UI never writes security progress");
  asmUI.open("asm-w02");
  assert.match(elements.get("view").textContent, /placeholder/);
  asmStored = JSON.parse(stored.get("x86-assembly"));
  assert.equal(asmStored.lessons?.["asm-w02"], undefined, "placeholder lesson records no progress");
  asmUI.open("asm-w01-lab");
  assert.match(elements.get("view").textContent, /First Assembly Program/);
  assert.match(elements.get("view").textContent, /Pinned container/);
  assert.match(elements.get("view").textContent, /Self-check/);
  assert.match(elements.get("view").textContent, /hello\.s/);
  assert.doesNotMatch(elements.get("view").textContent, /\bundefined\b/);
  assert.doesNotMatch(elements.get("view").textContent, /placeholder/);
  asmStored = JSON.parse(stored.get("x86-assembly"));
  assert.equal(asmStored.labs?.["asm-w01-lab"], undefined, "opening the lab records no progress before self-report");
  assert.equal(stored.get("x86-college"), collegeBeforeAsm, "assembly lab view never writes security progress");

  // Per-course progress isolation and schema/helper behavior.
  const asmLoaded = loadCollegeProgress("x86-assembly");
  assert.equal(asmLoaded.schema, "x86-assembly/v1");
  assert.equal(asmLoaded.xp, 7);
  const answered = recordCollegeAnswer(asmLoaded, "asm-w01-q0", true);
  assert.equal(answered.schema, "x86-assembly/v1");
  assert.equal(answered.lessons["asm-w01"].quiz["asm-w01-q0"].correct, true);
  const tasked = recordCollegeTask(answered, "asm-w01-t1", true);
  assert.equal(tasked.lessons["asm-w01"].tasks["asm-w01-t1"].passed, true);
  saveCollegeProgress(tasked, "x86-assembly");
  const asmAfterSave = JSON.parse(stored.get("x86-assembly"));
  assert.equal(asmAfterSave.schema, "x86-assembly/v1");
  assert.equal(JSON.parse(stored.get("x86-college")).schema, COLLEGE_PROGRESS_SCHEMA, "assembly save leaves security schema intact");
  const asmHome = collegeHomeViewModel(asmCourse, { ...asmAfterSave, lessons: { ...asmAfterSave.lessons, "asm-w01": { completed: true } } });
  assert.equal(asmHome.done.length, 14);
  assert.equal(asmHome.done[0], true);
  assert.equal(asmHome.done[1], false);
  assert.equal(asmHome.xp, 9);
  assert.equal(stored.get("x86-assembly").includes('"done"'), false, "assembly record never uses legacy done shape");
  const collegeBeforeAsmReset = stored.get("x86-college");
  const legacyBeforeAsmReset = stored.get("register-run");
  asmUI.reset();
  assert.equal(stored.get("x86-college"), collegeBeforeAsmReset, "assembly reset preserves security progress");
  assert.equal(stored.get("register-run"), legacyBeforeAsmReset, "assembly reset preserves legacy intro progress");
  const asmResetRecord = JSON.parse(stored.get("x86-assembly"));
  assert.equal(asmResetRecord.schema, "x86-assembly/v1");
  assert.equal(Object.hasOwn(asmResetRecord, "done"), false);
  assert.deepEqual(asmResetRecord.lessons, {});
  assert.equal(loadCollegeProgress().xp, 0, "default loader still addresses legacy x86-college key");

  console.log("PASS college route: overview and first lesson render without undefined");
  console.log("PASS college route: unit-grouped navigation and isolated reset");
  console.log("PASS college data: 14 units / 28 lessons / 18 labs and golden task solutions pass");
  console.log("PASS assembly course: 4 units / 14 lessons / 13 labs, locked IDs, milestones, Week 1 content, and progress isolation");
  console.log("PASS simulator smoke: 32-bit writes zero-extend and MOV preserves flags");
  console.log("BLOCKED container: Lab 1 self-check and simulator differential smoke require pinned Linux container on Docker-capable x86-64 host/CI");
} finally {
  if (oldDocument === undefined) delete globalThis.document;
  else globalThis.document = oldDocument;
  if (oldStorage === undefined) delete globalThis.localStorage;
  else globalThis.localStorage = oldStorage;
}
