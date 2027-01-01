#!/usr/bin/env node
// Phase 0 baseline regression checks for LearningZone.
// No dependencies: run with `node scripts/verify-baseline.mjs`.
//
// This script protects the existing app while the college x86-64 course is
// integrated. It checks 15 baseline invariants:
//   - syntax of every JavaScript module in the repository;
//   - the 10 intro x86-64 lesson definitions and reference solutions;
//   - the quiz-restart flow in lesson-flow.js;
//   - all five calculator goal-project parts, including keyed defaults;
//   - course catalog, goals, Programs tab data, review banks, and projects;
//   - x86-simulator.js hash against the baseline manifest;
//   - index.html intro title/meta and agent signatures;
//   - Programs data exactly matching the baseline snapshot;
//   - Programs tab card themes and course routing in course-home.js.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

import { COURSES } from "../src/data/course-catalog.js";
import { GOALS } from "../src/data/goals.js";
import { PROGRAMS } from "../src/data/programs.js";
import { COURSE_PROJECTS } from "../src/data/course-projects.js";
import { MQ, TOPIC, EXTRA } from "../src/data/review-questions.js";
import { X86 } from "../src/data/courses/x86.js";
import { R, TOP, LOW, hex, createMachine, tickMachine } from "../src/core/x86-simulator.js";
import { createLessonFlow } from "../src/ui/lesson-flow.js";
import { createGoalProjectUI } from "../src/ui/goal-project.js";
import { createCourseHomeUI } from "../src/ui/course-home.js";
import { PROGRAMS as BASELINE_PROGRAMS } from "../docs/college-x86/baseline/programs.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE_DIR = path.join(ROOT, "docs/college-x86/baseline");
const EXPECTED_SIMULATOR_SHA256 = "742ad70f22dd74e44189b7b6a580f8ec2cc0f31d9d74a89ea666ca597819e139";
const EXPECTED_INDEX_TITLE = "Learning Zone: intro to x86-64, calculus and circuits";
const EXPECTED_INDEX_META = "Learning Zone: Short courses in binary basics, introductory x86-64 assembly, Calculus 1 and introductory electrical engineering, in the style of Duolingo or Coddy. Each lesson has a reading, a multiple choice quiz and a practice task, including a simulated 64-bit CPU with registers, flags and an 8-byte-slot stack for assembly. Each course has its own theme (x86-64 is black and green), with progress and XP.";
const EXPECTED_AGENT_SIGNATURES = [
  ["opencode", "OpenCode"],
  ["antigravity", "Antigravity"],
  ["acp-mistral-vibe", "Mistral Vibe"],
  ["acp-goose", "Goose"],
  ["githubCopilot", "GitHub Copilot"],
  ["kiro", "Kiro"],
  ["pi", "Pi"]
];
const failures = [];
let passed = 0;

function check(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS  ${name}`);
  } catch (error) {
    failures.push({ name, message: error && error.stack || String(error) });
    console.log(`FAIL  ${name}: ${error && error.message || error}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function equal(actual, expected, message) {
  if (actual !== expected) throw new Error(`${message}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

function deepEqual(actual, expected, message) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${message}: expected ${b}, got ${a}`);
}

// ---------------------------------------------------------------------------
// 1. Syntax checks
// ---------------------------------------------------------------------------

function listJsFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listJsFiles(full, out);
    else if (/\.(?:m?js)$/.test(entry.name)) out.push(full);
  }
  return out;
}

check("syntax: all JavaScript modules parse", () => {
  const files = listJsFiles(ROOT).sort();
  assert(files.length >= 60, `expected at least 60 JS modules, found ${files.length}`);
  for (const file of files) {
    const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    if (result.status !== 0) {
      throw new Error(`${path.relative(ROOT, file)} failed syntax check:\n${result.stderr || result.stdout}`);
    }
  }
});

// ---------------------------------------------------------------------------
// 2. Intro x86-64 course and lesson solutions
// ---------------------------------------------------------------------------

const INTRO_TITLES = [
  "Registers and mov",
  "Adding and subtracting",
  "inc, dec and imul",
  "Compare, jump and loop",
  "The 64-bit stack: push and pop",
  "Bitwise logic: and, or and xor",
  "Reading flags and conditional branches",
  "Signed and unsigned comparisons",
  "Designing reliable loops",
  "Saving registers and the x86-64 stack discipline"
];

// Solutions use the same learner-facing syntax as the intro course. Each one
// is written independently of the lesson's stored `start` code so it exercises
// assembly from the task statement.
const INTRO_SOLUTIONS = [
  "mov rax, 42\nmov rbx, rax\nmov rcx, 7",
  "mov rax, 100\nmov rbx, 58\nsub rax, rbx",
  "mov rax, 7\nimul rax, 6\ninc rax",
  "mov rax, 0\nmov rcx, 1\nloop_start:\nadd rax, rcx\ninc rcx\ncmp rcx, 11\njl loop_start",
  "push rax\npush rbx\npush rcx\npop rax\npop rbx\npop rcx",
  "mov rax, 12\nmov rbx, 10\nmov rcx, rax\nand rcx, rbx\nmov rdx, rax\nor rdx, rbx\nmov rsi, rax\nxor rsi, rbx",
  "mov rax, 7\nmov rbx, 7\ncmp rax, rbx\njne done\nmov rcx, 1\ndone:",
  "mov rax, -5\nmov rbx, 3\nmov rdx, 0\nmov rsi, 0\ncmp rax, rbx\njge not_less\nmov rdx, 1\nnot_less:\ncmp rax, rbx\njbe not_above\nmov rsi, 2\nnot_above:",
  "mov rax, 0\nmov rcx, 2\nloop_start:\nadd rax, rcx\nadd rcx, 2\ncmp rcx, 12\njl loop_start",
  "mov rax, 42\npush rax\nmov rax, 0\npop rbx"
];

function runIntroSolution(lesson, source) {
  const machine = createMachine(source, lesson.init || {});
  const operations = machine.prog.map(instruction => instruction.op);
  if (lesson.only) {
    const disallowed = machine.prog.find(instruction => !lesson.only.includes(instruction.op));
    assert(!disallowed, `disallowed instruction ${disallowed && disallowed.op} on line ${disallowed && disallowed.line}`);
  }
  const missing = lesson.need.filter(name => !operations.some(op => name === "j" ? op[0] === "j" : op === name));
  assert(missing.length === 0, `missing required instruction(s): ${missing.join(", ")}`);
  while (machine.pc < machine.prog.length) {
    tickMachine(machine);
    if (machine.n > 10000) throw new Error("exceeded 10,000 step cap");
  }
  if (!lesson.goal(machine.r)) {
    const registers = Object.fromEntries(Object.entries(machine.r).map(([name, value]) => [name, String(value)]));
    throw new Error(`goal failed; registers = ${JSON.stringify(registers)}; flags = ${JSON.stringify(machine.f)}`);
  }
  return machine;
}

check("intro x86: 10 lessons with expected order, quizzes, and tasks", () => {
  equal(X86.length, 10, "intro lesson count");
  X86.forEach((lesson, index) => {
    assert(lesson && typeof lesson === "object", `lesson ${index + 1} is missing`);
    equal(lesson.t, INTRO_TITLES[index], `lesson ${index + 1} title`);
    assert(typeof lesson.read === "string" && lesson.read.length > 100, `lesson ${index + 1} reading is missing`);
    assert(typeof lesson.task === "string" && lesson.task.length > 10, `lesson ${index + 1} task is missing`);
    assert(typeof lesson.goal === "function", `lesson ${index + 1} goal is missing`);
    assert(Array.isArray(lesson.need) && lesson.need.length > 0, `lesson ${index + 1} need list is missing`);
    assert(Array.isArray(lesson.q) && lesson.q.length >= 4, `lesson ${index + 1} quiz is too short`);
    lesson.q.forEach((question, qIndex) => {
      assert(Array.isArray(question) && question.length === 4, `lesson ${index + 1} question ${qIndex + 1} shape`);
      const [prompt, options, answer, explanation] = question;
      assert(typeof prompt === "string" && prompt.length > 0, `lesson ${index + 1} question ${qIndex + 1} prompt`);
      assert(Array.isArray(options) && options.length >= 2, `lesson ${index + 1} question ${qIndex + 1} options`);
      assert(Number.isInteger(answer) && answer >= 0 && answer < options.length, `lesson ${index + 1} question ${qIndex + 1} answer index`);
      assert(typeof explanation === "string" && explanation.length > 0, `lesson ${index + 1} question ${qIndex + 1} explanation`);
    });
  });
});

check("intro x86: all 10 reference task solutions pass", () => {
  equal(INTRO_SOLUTIONS.length, X86.length, "solution count");
  X86.forEach((lesson, index) => {
    try {
      runIntroSolution(lesson, INTRO_SOLUTIONS[index]);
    } catch (error) {
      throw new Error(`lesson ${index + 1} (${lesson.t}): ${error.message}`);
    }
  });
});

check("intro x86: simulator rejects partial registers, bad jumps, and unbalanced stack pops", () => {
  let error = null;
  try { createMachine("mov eax, 1"); } catch (caught) { error = caught; }
  assert(error && /partial register/.test(error.message), "partial register should be rejected");
  error = null;
  try { createMachine("jmp missing_label"); } catch (caught) { error = caught; }
  assert(error && /existing label/.test(error.message), "unknown jump label should be rejected");
  error = null;
  try { createMachine("pop rax"); tickMachine(createMachine("pop rax")); } catch (caught) { error = caught; }
  assert(error && /stack is empty/.test(error.message), "popping the empty stack should fail");
});

// Minimal fake DOM used only for the lesson-flow restart regression.
class FakeClassList {
  constructor() { this.values = new Set(); }
  add(...names) { names.forEach(name => this.values.add(name)); }
  remove(...names) { names.forEach(name => this.values.delete(name)); }
  toggle(name, force) {
    if (force === undefined) force = !this.values.has(name);
    if (force) this.values.add(name); else this.values.delete(name);
    return force;
  }
  contains(name) { return this.values.has(name); }
}

class FakeElement {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.doc = doc;
    this.children = [];
    this.attributes = {};
    this.classList = new FakeClassList();
    this.className = "";
    this.textContent = "";
    this.disabled = false;
    this.value = "";
    this.onclick = null;
    this.onkeydown = null;
    this.oninput = null;
    this.onchange = null;
    this.dataset = {};
    this.hidden = false;
    this._ownedIds = [];
    this._dataT = [];
    this._innerHTML = "";
    this._tail = null;
    this.replacedBy = null;
  }
  set innerHTML(html) {
    for (const id of this._ownedIds) if (this.doc.byId.get(id) === this.doc.owner.get(id)) this.doc.byId.delete(id);
    for (const id of this._ownedIds) this.doc.owner.delete(id);
    this._ownedIds = [];
    this.children = [];
    this._innerHTML = String(html);
    const pattern = /\bid=["']([^"']+)["']/g;
    let match;
    while ((match = pattern.exec(this._innerHTML))) {
      const id = match[1];
      const child = new FakeElement("div", this.doc);
      this.doc.byId.set(id, child);
      this.doc.owner.set(id, this);
      this._ownedIds.push(id);
    }
    this._dataT = [];
    const buttonPattern = /<button\b[^>]*\bdata-t=["']([^"']+)["'][^>]*>/g;
    let buttonMatch;
    while ((buttonMatch = buttonPattern.exec(this._innerHTML))) {
      const button = new FakeElement("button", this.doc);
      button.dataset.t = buttonMatch[1];
      this._dataT.push(button);
    }
    this._tail = new FakeElement("div", this.doc);
  }
  get innerHTML() { return this._innerHTML; }
  get lastChild() { return this.children[this.children.length - 1] || this._tail || null; }
  querySelectorAll(selector) {
    if (selector === "[data-t]") return this._dataT || [];
    return [];
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return Object.hasOwn(this.attributes, name) ? this.attributes[name] : null; }
  append(...nodes) {
    for (const node of nodes) {
      if (node instanceof FakeElement) this.children.push(node);
      else this.textContent += String(node);
    }
  }
  replaceWith(node) {
    this.replacedBy = node;
    if (node instanceof FakeElement) node.parent = this.parent;
  }
}

function createFakeDocument() {
  const doc = { byId: new Map(), owner: new Map() };
  doc.createElement = tag => new FakeElement(tag, doc);
  return doc;
}

check("intro lesson-flow: rereading after a completed quiz restarts at question 1", () => {
  const previousDocument = globalThis.document;
  const doc = createFakeDocument();
  globalThis.document = { createElement: tag => doc.createElement(tag) };
  try {
    const view = new FakeElement("section", doc);
    doc.byId.set("view", view);
    doc.owner.set("view", view);
    const $ = id => doc.byId.get(id) || null;
    const state = {
      lessons: X86,
      lessonIndex: 1,
      step: 0,
      questionIndex: 0,
      machine: null,
      progress: { done: [], code: [], xp: 0 }
    };
    const setState = patch => Object.assign(state, patch);
    let completed = 0;
    const flow = createLessonFlow({
      $,
      fmt: text => text,
      getState: () => state,
      setState,
      updateHeader() {},
      recordAnswer() {},
      saveProgress() {},
      createMachine,
      tickMachine,
      showMachine() {},
      onLessonComplete() { completed++; }
    });

    flow.open(1);
    assert($("go"), "reading view should include Start quiz");
    $("go").onclick();
    equal(state.step, 1, "step after Start quiz");
    equal(state.questionIndex, 0, "question index at quiz start");

    const lesson = X86[1];
    for (let q = 0; q < lesson.q.length; q++) {
      const opts = $("opts");
      const sub = $("sub");
      assert(opts && sub, `quiz question ${q + 1} controls are missing`);
      const answer = lesson.q[q][2];
      opts.children[answer].onclick();
      sub.onclick();
      const next = $("sub").replacedBy || sub.replacedBy;
      assert(next && typeof next.onclick === "function", `Continue button missing after question ${q + 1}`);
      next.onclick();
    }
    equal(state.step, 2, "step after finishing quiz");
    equal(state.questionIndex, lesson.q.length, "question index after finishing quiz");
    assert($("back"), "task view should include Reread lesson");
    $("back").onclick();
    equal(state.step, 0, "step after Reread lesson");
    $("go").onclick();
    equal(state.step, 1, "step after restarting quiz");
    equal(state.questionIndex, 0, "question index after restarting quiz");
    assert(view.innerHTML.includes("Question 1 of " + lesson.q.length), "first question should render after restart");
    equal(completed, 0, "completion callback should not fire during navigation smoke test");
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});

// ---------------------------------------------------------------------------
// 3. Calculator goal project
// ---------------------------------------------------------------------------

check("calculator goal project: all 5 parts pass with reference solutions and keyed defaults", () => {
  const state = { done: [], code: [], xp: 0, build: [], draft: [] };
  const checker = createGoalProjectUI({
    $: () => null,
    fmt: text => text,
    save() {},
    activateProject: () => ({ s: state }),
    simulator: { R, TOP, LOW, hex, createMachine, tickMachine }
  });
  const solutions = [
    "mov rax, 12\nmov rbx, 4",
    "mov rdx, rax\nadd rdx, rbx\nmov rsi, rax\nsub rsi, rbx",
    "mov rdi, rax\nimul rdi, rbx",
    "cmp rcx, 1\njne check_sub\nmov rax, rdx\njmp done\ncheck_sub:\ncmp rcx, 2\njne check_mul\nmov rax, rsi\njmp done\ncheck_mul:\nmov rax, rdi\ndone:",
    "push rax\nmov rax, 0\npop rax"
  ];
  equal(checker.parts.length, 5, "calculator part count");
  solutions.forEach((solution, index) => {
    const part = checker.parts[index];
    assert(part && Array.isArray(part.need) && typeof part.want === "function", `calculator part ${index + 1} shape`);
    if (part.keys) {
      for (const key of [1, 2, 3]) {
        const result = checker.checkPart(index, solution, state, {}, key);
        assert(result.ok, `calculator part ${index + 1} key ${key}: ${result.fail}`);
      }
      // Regression for the keyed-default fix: omitting selectedKey must test key 1.
      const defaultResult = checker.checkPart(index, solution, state);
      assert(defaultResult.ok, `calculator part ${index + 1} default key: ${defaultResult.fail}`);
    } else {
      const result = checker.checkPart(index, solution, state);
      assert(result.ok, `calculator part ${index + 1}: ${result.fail}`);
    }
    state.build[index] = solution;
  });
  equal(checker.getBuiltCount(state), 5, "built calculator part count");
});

// ---------------------------------------------------------------------------
// 4. Catalog, goals, Programs tab, review banks, and course projects
// ---------------------------------------------------------------------------

const BASELINE_COURSES = [
  { name: "Intro to x86-64 assembly", key: "register-run", lessons: 10 },
  { name: "Calculus 1", key: "register-run-calc", lessons: 10 },
  { name: "Intro to electrical engineering", key: "register-run-ee", lessons: 10 },
  { name: "Binary basics", key: "learning-zone-bin", lessons: 10 },
  { name: "Geometry", key: "learning-zone-geo", lessons: 10 }
];

check("catalog: baseline courses keep indices 0-4, names, keys, and lesson counts", () => {
  assert(Array.isArray(COURSES) && COURSES.length >= 6, "course catalog is missing courses");
  BASELINE_COURSES.forEach((expected, index) => {
    const course = COURSES[index];
    assert(course, `course index ${index} is missing`);
    equal(course.name, expected.name, `course ${index} name`);
    equal(course.key, expected.key, `course ${index} key`);
    equal(course.lessons.length, expected.lessons, `course ${index} lesson count`);
  });
  const names = COURSES.map(course => course.name);
  const keys = COURSES.map(course => course.key);
  equal(new Set(names).size, names.length, "course names must be unique");
  equal(new Set(keys).size, keys.length, "course keys must be unique");
  assert(COURSES.findIndex(course => course.name === "New course") >= 5, "New course placeholder should stay after the baseline courses");
});

check("goals: aligned with every course that has lessons and preserve the 10 intro skills", () => {
  assert(Array.isArray(GOALS), "GOALS is missing");
  equal(GOALS[0].name, "Build a calculator", "intro goal name");
  equal(GOALS[0].skills.length, 10, "intro goal skill count");
  X86.forEach((lesson, index) => {
    assert(typeof GOALS[0].skills[index] === "string" && GOALS[0].skills[index].length > 0, `intro goal skill ${index + 1}`);
  });
  COURSES.forEach((course, index) => {
    if (!course.lessons.length) return;
    assert(GOALS[index] && typeof GOALS[index].name === "string" && GOALS[index].name.length > 0, `goal ${index} is missing for ${course.name}`);
    assert(typeof GOALS[index].about === "string" && GOALS[index].about.length > 0, `goal ${index} about is missing`);
    equal(GOALS[index].skills.length, course.lessons.length, `goal ${index} skill count`);
    GOALS[index].skills.forEach((skill, skillIndex) => {
      assert(typeof skill === "string" && skill.length > 0, `goal ${index} skill ${skillIndex + 1}`);
    });
  });
  BASELINE_COURSES.forEach((expected, index) => {
    assert(GOALS[index], `baseline goal ${index} is missing`);
    equal(GOALS[index].skills.length, expected.lessons, `baseline goal ${index} skill count`);
  });
});

check("programs: Programs tab data references only existing courses", () => {
  assert(Array.isArray(PROGRAMS) && PROGRAMS.length > 0, "PROGRAMS data is missing");
  const courseNames = new Set(COURSES.map(course => course.name));
  const programNames = PROGRAMS.map(program => program.name);
  equal(new Set(programNames).size, programNames.length, "program names must be unique");
  PROGRAMS.forEach(program => {
    assert(typeof program.name === "string" && program.name.length > 0, "program name");
    assert(typeof program.blurb === "string" && program.blurb.length > 0, `program ${program.name} blurb`);
    assert(Array.isArray(program.courses) && program.courses.length > 0, `program ${program.name} courses`);
    equal(new Set(program.courses).size, program.courses.length, `program ${program.name} duplicate courses`);
    program.courses.forEach(name => assert(courseNames.has(name), `program ${program.name} references unknown course ${name}`));
  });
  const lowLevel = PROGRAMS.find(program => program.name === "Low-level computing");
  const math = PROGRAMS.find(program => program.name === "Mathematics expert");
  assert(lowLevel, "Low-level computing program is missing");
  assert(lowLevel.courses.includes("Intro to x86-64 assembly"), "Low-level computing should include Intro to x86-64 assembly");
  assert(lowLevel.courses.includes("Binary basics"), "Low-level computing should include Binary basics");
  assert(math, "Mathematics expert program is missing");
  assert(math.courses.includes("Geometry") && math.courses.includes("Calculus 1"), "Mathematics expert should include Geometry and Calculus 1");
});

check("review banks: MQ/TOPIC/EXTRA align with every course that has lessons", () => {
  assert(Array.isArray(MQ) && Array.isArray(TOPIC) && Array.isArray(EXTRA), "review banks are missing");
  COURSES.forEach((course, index) => {
    if (!course.lessons.length) return;
    assert(index < MQ.length && Array.isArray(MQ[index]), `MQ bank missing for course ${index} (${course.name})`);
    assert(index < TOPIC.length, `TOPIC mapping missing for course ${index} (${course.name})`);
    assert(index < EXTRA.length && Array.isArray(EXTRA[index]), `EXTRA bank missing for course ${index} (${course.name})`);
    equal(TOPIC[index].length, MQ[index].length, `TOPIC length for course ${index}`);
    MQ[index].forEach((question, qIndex) => {
      const parts = String(question).split("|");
      assert(parts.length === 4, `MQ[${index}][${qIndex}] should have prompt + 3 options`);
      assert(parts.every(part => part.length > 0), `MQ[${index}][${qIndex}] empty field`);
      const topic = typeof TOPIC[index] === "string" ? Number(TOPIC[index][qIndex]) : Number(TOPIC[index][qIndex]);
      assert(Number.isInteger(topic) && topic >= 0 && topic < course.lessons.length, `MQ[${index}][${qIndex}] topic ${topic} out of range`);
    });
    EXTRA[index].forEach((question, qIndex) => {
      const parts = String(question).split("|");
      assert(parts.length === 5, `EXTRA[${index}][${qIndex}] should have lesson + prompt + 3 options`);
      const lesson = Number(parts[0]);
      assert(Number.isInteger(lesson) && lesson >= 0 && lesson < course.lessons.length, `EXTRA[${index}][${qIndex}] lesson ${lesson} out of range`);
    });
  });
});

check("course projects: baseline courses 1-4 align at COURSE_PROJECTS[0-3]", () => {
  assert(Array.isArray(COURSE_PROJECTS), "COURSE_PROJECTS is missing");
  assert(COURSE_PROJECTS.length >= 4, "baseline course projects are missing");
  for (let index = 1; index <= 4; index++) {
    const parts = COURSE_PROJECTS[index - 1];
    assert(Array.isArray(parts) && parts.length === 10, `COURSE_PROJECTS[${index - 1}] should contain 10 parts for ${COURSES[index].name}`);
    parts.forEach((part, partIndex) => {
      assert(typeof part.t === "string" && part.t.length > 0, `project ${index} part ${partIndex + 1} title`);
      assert(typeof part.task === "string" && part.task.length > 0, `project ${index} part ${partIndex + 1} task`);
      assert(Array.isArray(part.qs) && part.qs.length >= 2, `project ${index} part ${partIndex + 1} questions`);
      part.qs.forEach((question, qIndex) => {
        assert(Array.isArray(question) && (question.length === 3 || question.length === 4), `project ${index} part ${partIndex + 1} question ${qIndex + 1} shape`);
        const [prompt, answer, explanation] = question;
        assert(typeof prompt === "string" && prompt.length > 0, `project ${index} part ${partIndex + 1} question ${qIndex + 1} prompt`);
        if (Array.isArray(answer)) {
          assert(question.length === 4, `choice question should include an answer index`);
          const optionIndex = question[2];
          assert(answer.length >= 2 && Number.isInteger(optionIndex) && optionIndex >= 0 && optionIndex < answer.length, `project ${index} part ${partIndex + 1} question ${qIndex + 1} option answer`);
          assert(typeof question[3] === "string" && question[3].length > 0, `project ${index} part ${partIndex + 1} question ${qIndex + 1} choice explanation`);
        } else {
          assert(typeof answer === "number" && Number.isFinite(answer), `project ${index} part ${partIndex + 1} question ${qIndex + 1} numeric answer`);
          assert(typeof explanation === "string" && explanation.length > 0, `project ${index} part ${partIndex + 1} question ${qIndex + 1} explanation`);
        }
      });
    });
  }
});

// ---------------------------------------------------------------------------
// 5. Baseline file invariants and Programs tab UI behavior
// ---------------------------------------------------------------------------

function collectButtons(node) {
  const buttons = [];
  const walk = element => {
    if (!element || !Array.isArray(element.children)) return;
    if (element.tagName === "BUTTON" && typeof element.onclick === "function") buttons.push(element);
    for (const child of element.children) walk(child);
  };
  walk(node);
  return buttons;
}

check("simulator: x86-simulator.js matches baseline hash", () => {
  const file = path.join(ROOT, "src/core/x86-simulator.js");
  const hash = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  equal(hash, EXPECTED_SIMULATOR_SHA256, "x86-simulator.js SHA-256");
  const manifest = fs.readFileSync(path.join(BASELINE_DIR, "baseline-files.sha256"), "utf8");
  const entry = manifest.split(/\r?\n/).map(line => line.trim().split(/\s+/)).find(parts => parts[1] === "src/core/x86-simulator.js");
  assert(entry, "baseline manifest is missing src/core/x86-simulator.js");
  equal(entry[0], EXPECTED_SIMULATOR_SHA256, "baseline manifest simulator hash");
});

check("index.html: intro title/meta and agent signatures remain intact", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const titleMatch = html.match(/<title>([^<]*)<\/title>/);
  assert(titleMatch, "index.html is missing <title>");
  equal(titleMatch[1], EXPECTED_INDEX_TITLE, "index.html title");
  const metaMatch = html.match(/<meta\s+name=["']claude:search["']\s+content=["']([^"']*)["']\s*>/);
  assert(metaMatch, "index.html is missing the claude:search meta tag");
  equal(metaMatch[1], EXPECTED_INDEX_META, "claude:search meta content");
  const footerMatch = html.match(/<footer\s+id=["']agent-signatures["'][\s\S]*?<\/footer>/);
  assert(footerMatch, "index.html is missing the agent-signatures footer");
  const signatures = [...footerMatch[0].matchAll(/<li\s+data-agent=["']([^"']+)["']\s*>([^<]+)<\/li>/g)].map(machine => [machine[1], machine[2]]);
  deepEqual(signatures, EXPECTED_AGENT_SIGNATURES, "agent signatures");
});

check("programs: data exactly matches baseline snapshot", () => {
  assert(isDeepStrictEqual(PROGRAMS, BASELINE_PROGRAMS), "PROGRAMS differs from docs/college-x86/baseline/programs.js; preserve user-authored Programs data");
});

check("programs tab: baseline card themes and course routing are preserved", () => {
  const previousDocument = globalThis.document;
  const doc = createFakeDocument();
  const body = { dataset: {} };
  globalThis.document = { createElement: tag => doc.createElement(tag), body };
  try {
    for (const id of ["title", "nav", "home", "reset", "stats", "view"]) {
      const element = new FakeElement("div", doc);
      doc.byId.set(id, element);
      doc.owner.set(id, element);
    }
    const $ = id => doc.byId.get(id) || null;
    const calls = { start: [], project: [], practice: [], mastery: [] };
    const ui = createCourseHomeUI({
      $,
      COURSES,
      PROGRAMS,
      GOALS,
      goalParts: [],
      goalProjects: COURSE_PROJECTS,
      MQ,
      TOPIC,
      EXTRA,
      load: () => ({ done: [], code: [], xp: 0, build: [], proj: [] }),
      startCourse: (index, lesson) => calls.start.push([index, lesson]),
      openGoalProject: (courseIndex, partIndex) => calls.project.push([courseIndex, partIndex]),
      openPractice: index => calls.practice.push(index),
      openMastery: index => calls.mastery.push(index),
      lockLesson: () => {},
      popup: () => {}
    });

    ui.setTab("courses");
    equal(body.dataset.c, "hub", "home body theme");
    const courseCards = $("list").children;
    const expectedCourseThemes = ["x86", "calc", "ee", "bin", "geo"];
    expectedCourseThemes.forEach((theme, index) => {
      assert(courseCards[index], `course card ${index} is missing`);
      equal(courseCards[index].dataset.c, theme, `course card ${index} theme`);
      assert(courseCards[index].innerHTML.includes(COURSES[index].name), `course card ${index} should render ${COURSES[index].name}`);
    });
    const courseButtons = collectButtons(courseCards[0]);
    assert(courseButtons.length > 0, "first course card should have a Start/Continue button");
    courseButtons[0].onclick();
    equal(calls.start.length, 1, "course card button should route once");
    equal(calls.start[0][0], 0, "course card button should route to course 0");
    assert(calls.start[0][1] === undefined, "course card button should not pin a lesson");

    calls.start.length = 0;
    ui.setTab("programs");
    const programCards = $("list").children;
    equal(programCards.length, PROGRAMS.length, "Programs tab card count");
    const expectedProgramThemes = ["x86", "calc"];
    PROGRAMS.forEach((program, programIndex) => {
      const card = programCards[programIndex];
      assert(card, `program card ${programIndex} is missing`);
      equal(card.dataset.c, expectedProgramThemes[programIndex], `program card ${programIndex} theme`);
      assert(card.innerHTML.includes(program.name), `program card ${programIndex} should render its name`);
      assert(card.innerHTML.includes(program.blurb), `program card ${programIndex} should render its blurb`);
      const buttons = collectButtons(card);
      equal(buttons.length, program.courses.length, `program card ${programIndex} course buttons`);
      program.courses.forEach((courseName, courseIndex) => {
        assert(buttons[courseIndex].textContent.includes(courseName), `program card ${programIndex} button ${courseIndex} should name ${courseName}`);
        const before = calls.start.length;
        buttons[courseIndex].onclick();
        equal(calls.start.length, before + 1, `program card ${programIndex} button ${courseIndex} should route once`);
        equal(calls.start[calls.start.length - 1][0], COURSES.findIndex(course => course.name === courseName), `program card ${programIndex} button ${courseIndex} should route to ${courseName}`);
      });
    });
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

if (failures.length) {
  console.error(`\n${failures.length} baseline check(s) failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`\nAll ${passed} baseline checks passed.`);
