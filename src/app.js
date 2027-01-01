import { COURSES } from "./data/course-catalog.js";
import { GOALS } from "./data/goals.js";
import { COURSE_PROJECTS } from "./data/course-projects.js";
import { PROGRAMS } from "./data/programs.js";
import { X86 } from "./data/courses/x86.js";
import { MQ, TOPIC, EXTRA } from "./data/review-questions.js";
import { loadProgress, saveProgress } from "./core/progress.js";
import { R, TOP, LOW, hex, createMachine, tickMachine } from "./core/x86-simulator.js";
import { createReviewUI } from "./ui/review.js";
import { createLessonFlow } from "./ui/lesson-flow.js";
import { createCourseHomeUI } from "./ui/course-home.js";
import { createCourseProjectUI } from "./ui/course-projects.js";
import { createGoalProjectUI, PARTS } from "./ui/goal-project.js";
import { createCollegeCourseUI } from "./ui/college-course.js";
import { loadCollegeProgress, collegeHomeViewModel } from "./core/college-progress.js";

const $ = id => document.getElementById(id);
const fmt = text => text.replace(/`([^`]+)`/g, "<code>$1</code>");
let S, L, KEY, cur = 0, step = 0, qi = 0, M = null, activeCourse = null;
const load = loadProgress;
const save = () => saveProgress(KEY, S);

function theme(i) {
  const course = COURSES[i];
  document.body.dataset.c = (course && course.theme) || "hub";
}

function popup(text, label, go) {
  const d = document.createElement("dialog");
  d.innerHTML = `<p>${text}</p><div class="row"><button class="main">${label}</button><button>Cancel</button></div>`;
  const [yes, no] = d.querySelectorAll("button");
  yes.onclick = () => { d.close(); go(); };
  no.onclick = () => d.close();
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
}

function lockLesson(course, state, needed) {
  const first = course.lessons.findIndex((lesson, index) => !state.done[index]) + 1;
  popup(
    "This part is locked because you haven’t completed lesson " + needed + ". " +
      (first < needed ? "Lesson " + first + " comes first. Go to lesson " + first + " now?" : "Go to this lesson now?"),
    "Go to lesson " + first,
    () => { start(course); open(first - 1); }
  );
}

function record(id, ok) {
  S.miss = S.miss || {};
  S.seen = S.seen || [0, 0];
  S.seen[1]++;
  if (ok) S.seen[0]++;
  const weight = ok ? (S.miss[id] || 0) - 1 : Math.min((S.miss[id] || 0) + 2, 6);
  if (weight > 0) S.miss[id] = weight;
  else delete S.miss[id];
  save();
}

const review = createReviewUI({
  $, COURSES, MQ, TOPIC, EXTRA, fmt, save, record, lockLesson,
  activateCourse: (index) => {
    const course = COURSES[index];
    theme(index);
    L = course.lessons;
    KEY = course.key;
    S = load(KEY);
    M = null;
    return {c: course, s: S};
  }
});

function start(course, lessonIndex) {
  activeCourse = course;
  theme(COURSES.indexOf(course));
  $("title").textContent = course.name;
  $("home").hidden = false;
  if (course.kind === "college") {
    $("reset").hidden = true;
    collegeUIFor(course).open(lessonIndex);
    return;
  }
  L = course.lessons;
  KEY = course.key;
  S = load(KEY);
  $("reset").hidden = false;
  open(Math.min(S.done.filter(Boolean).length, L.length - 1));
}

const goalProject = createGoalProjectUI({
  $, fmt, save, simulator: {R, TOP, LOW, hex, createMachine, tickMachine},
  activateProject: () => {
    theme(0);
    L = X86;
    KEY = COURSES[0].key;
    S = load(KEY);
    M = null;
    return {s: S, init: {}};
  },
  lockLesson,
  popup,
  onMachineChange: machine => { M = machine; }
});

const courseProjects = createCourseProjectUI({
  $, COURSES, GOALS, projects: COURSE_PROJECTS, fmt, save,
  activateProject: courseIndex => {
    const course = COURSES[courseIndex];
    theme(courseIndex);
    L = course.lessons;
    KEY = course.key;
    S = load(KEY);
    M = null;
    return S;
  }
});
function home() {
  activeCourse = null;
  homeUI.home();
}

const collegeControllers = new Map();
function collegeUIFor(course) {
  if (!collegeControllers.has(course.key)) {
    collegeControllers.set(course.key, createCollegeCourseUI({
      $, course,
      onHome: () => home()
    }));
  }
  return collegeControllers.get(course.key);
}

const homeUI = createCourseHomeUI({
  $, COURSES, PROGRAMS, GOALS, goalParts: PARTS, goalProjects: COURSE_PROJECTS, MQ, TOPIC, EXTRA, load,
  loadCourse: course => course.kind === "college"
    ? collegeHomeViewModel(course, loadCollegeProgress(course.key))
    : load(course.key),
  startCourse: (index, lessonIndex) => {
    const course = COURSES[index];
    start(course, lessonIndex);
    if (lessonIndex !== undefined && course.kind !== "college") open(lessonIndex);
  },
  openGoalProject: (courseIndex, partIndex) => {
    if (COURSES[courseIndex] && COURSES[courseIndex].kind === "college") {
      activeCourse = COURSES[courseIndex];
      theme(courseIndex);
      const kind = activeCourse.assessmentPlan?.defaultAction || "capstone";
      collegeUIFor(activeCourse).openAssessment(kind);
    } else if (courseIndex == 0) goalProject.openPart(partIndex);
    else courseProjects.openPart(courseIndex, partIndex);
  },
  openPractice: index => COURSES[index] && COURSES[index].kind === "college" ? start(COURSES[index]) : review.practice(index),
  openMastery: index => COURSES[index] && COURSES[index].kind === "college" ? start(COURSES[index]) : review.mastery(index),
  lockLesson,
  popup
});

function regs() {
  const registers = {...Object.fromEntries(R.map(name => [name, 0n])), rsp: TOP};
  for (const [name, value] of Object.entries(L[cur].init || {})) registers[name] = BigInt(value);
  return registers;
}

function show(msg = "", cls = "") {
  const machine = M, next = machine && machine.prog[machine.pc];
  const r = machine ? machine.r : regs(), hot = machine ? machine.hot.split(" ") : [];
  $("cpu").innerHTML = R.map(name =>
    `<div class="reg ${hot.includes(name) ? "hot" : ""}"><span>${name}</span><b>${name == "rsp" ? hex(r[name]) : r[name]}</b></div>`
  ).join("");
  let rows = "";
  if (r.rsp >= LOW && r.rsp < TOP && r.rsp % 8n === 0n) {
    for (let at = r.rsp; at < TOP; at += 8n) {
      rows += `<div class="reg"><span>${hex(at)}${at == r.rsp ? " ← rsp" : ""}</span><b>${machine ? (machine.mem[at] ?? 0n) : 0}</b></div>`;
    }
  }
  $("stack").innerHTML = "Stack (top first)" + (rows || `<div class="reg">empty</div>`);
  $("flags").textContent = Object.entries(machine ? machine.f : {ZF: 0, SF: 0, CF: 0, OF: 0})
    .map(([name, value]) => name + "=" + value).join("   ");
  $("next").textContent = next ? "Next, line " + next.line + ": " + next.s : "";
  $("msg").textContent = msg;
  $("msg").className = cls;
}

function head() {
  const done = S.done.filter(Boolean).length;
  $("stats").innerHTML = `${done} of ${L.length} lessons done, ${S.xp} XP<div class="bar"><i style="width:${done / L.length * 100}%"></i></div>`;
  $("nav").innerHTML = "";
  L.forEach((lesson, index) => {
    const button = document.createElement("button");
    button.textContent = (index + 1) + (S.done[index] ? " ✓" : "");
    button.title = lesson.t;
    button.disabled = index > 0 && !S.done[index - 1];
    button.setAttribute("aria-current", index == cur);
    button.onclick = () => open(index);
    $("nav").append(button);
  });
}

function complete() {
  if (!S.done[cur]) {
    S.done[cur] = true;
    S.xp += 30;
    save();
    head();
  }
  $("msg").className = "good";
  $("msg").textContent = cur < L.length - 1 ? "Correct! Lesson complete." : "Correct! You finished the course.";
  if (cur < L.length - 1) {
    const button = document.createElement("button");
    button.textContent = "Next lesson";
    button.className = "main";
    button.onclick = () => open(cur + 1);
    $("msg").append(" ", button);
  }
}

const lessonFlow = createLessonFlow({
  $, fmt,
  getState: () => ({lessons: L, lessonIndex: cur, step, questionIndex: qi, machine: M, progress: S}),
  setState: patch => {
    if ("lessonIndex" in patch) cur = patch.lessonIndex;
    if ("step" in patch) step = patch.step;
    if ("questionIndex" in patch) qi = patch.questionIndex;
    if ("machine" in patch) M = patch.machine;
  },
  updateHeader: head,
  recordAnswer: record,
  saveProgress: save,
  createMachine,
  tickMachine,
  showMachine: show,
  onLessonComplete: complete
});

function open(index) {
  lessonFlow.open(index);
}

let armed = false;
$("reset").onclick = event => {
  if (activeCourse && activeCourse.kind === "college") {
    event.target.textContent = "Reset progress";
    collegeUIFor(activeCourse).reset();
    return;
  }
  if (!armed) {
    armed = true;
    event.target.textContent = "Tap again to erase progress";
    setTimeout(() => { armed = false; event.target.textContent = "Reset progress"; }, 3000);
    return;
  }
  armed = false;
  event.target.textContent = "Reset progress";
  S = {done: [], code: [], xp: 0};
  save();
  open(0);
};
$("home").onclick = home;
home();
