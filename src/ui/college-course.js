// College course shell: unit-grouped lesson/lab/assessment navigation,
// soft-gated labs, per-course stable-ID progress, and safe DOM/text rendering.

import {
  loadCollegeProgress, resetCollegeProgress, summarizeCollegeProgress
} from "../core/college-progress.js";
import { isCollegeLessonReady, isCollegeLabReady } from "../core/college-readiness.js";
import { createCollegeLessonUI } from "./college-lesson.js";
import { createCollegeLabUI } from "./college-lab.js";

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = String(text);
  if (className) node.className = className;
  return node;
}

function button(text, className, onClick) {
  const b = el("button", text, className);
  b.type = "button";
  b.onclick = onClick;
  return b;
}

export function createCollegeCourseUI({ $, course }) {
  const progressKey = course.key;
  const assessmentPlan = course.assessmentPlan || {};
  const assessmentEntries = assessmentPlan.entries || {};
  let state = loadCollegeProgress(progressKey);
  let resetArmed = false;
  let resetTimer = null;

  function assessmentEntry(kind) {
    return assessmentEntries[kind] || { title: kind };
  }

  function unitMilestones(unit) {
    const milestones = Array.isArray(assessmentPlan.milestones) ? assessmentPlan.milestones : [];
    const match = milestones.find(item => item && item.unitId === unit.id);
    return match && Array.isArray(match.entries) ? match.entries : [];
  }

  function defaultAssessmentKind() {
    return assessmentPlan.defaultAction || "capstone";
  }

  function isLessonComplete(id) {
    const lesson = (course.lessons || []).find(item => item.id === id);
    return isCollegeLessonReady(lesson) && !!(state.lessons[id] && state.lessons[id].completed);
  }

  function nextAction() {
    for (const lesson of course.lessons || []) {
      if (isCollegeLessonReady(lesson) && !isLessonComplete(lesson.id)) {
        return { kind: "lesson", id: lesson.id, label: `${lesson.id}: ${lesson.title}` };
      }
    }
    const coreLabs = (course.labs || []).filter(lab => lab.tier === "core");
    for (const lab of coreLabs) {
      if (isCollegeLabReady(lab) && state.labs[lab.id]?.status !== "complete") {
        const report = state.labs[lab.id]?.status === "self-reported" ? " (self-reported; verification pending)" : "";
        return { kind: "lab", id: lab.id, label: `${lab.id}: ${lab.title}${report}` };
      }
    }
    const hasUnfinishedContent = (course.lessons || []).some(lesson => !isCollegeLessonReady(lesson)) ||
      (course.labs || []).some(lab => lab.tier === "core" && !isCollegeLabReady(lab));
    if (hasUnfinishedContent) {
      return { kind: "upcoming", label: "More course content is being authored" };
    }
    const kind = defaultAssessmentKind();
    const entry = assessmentEntry(kind);
    return {
      kind: "assessment",
      id: kind,
      label: entry.panelLabel || `${entry.title || kind} panel`
    };
  }

  function openLesson(id) {
    const lesson = (course.lessons || []).find(item => item.id === id);
    if (!lesson) return;
    if (!isCollegeLessonReady(lesson)) {
      $("reset").hidden = true;
      $("title").textContent = `${course.name} · ${lesson.title}`;
      $("stats").textContent = "";
      $("nav").textContent = "";
      $("nav").append(button("← Unit overview", "", render));
      const view = $("view");
      view.textContent = "";
      view.append(el("h2", `${lesson.id}: ${lesson.title}`));
      view.append(el("p", "This lesson is a placeholder; its quiz and practice tasks are not authored yet."));
      view.append(button("Return to course overview", "main", render));
      return;
    }
    createCollegeLessonUI({ $, course, lesson, onBack: render, onLab: openLab }).open();
  }

  function openLab(id) {
    const lab = (course.labs || []).find(item => item.id === id);
    if (!lab) return;
    if (!isCollegeLabReady(lab)) {
      $("reset").hidden = true;
      $("title").textContent = `${course.name} · ${lab.title}`;
      $("stats").textContent = "";
      $("nav").textContent = "";
      $("nav").append(button("← Unit overview", "", render));
      const view = $("view");
      view.textContent = "";
      view.append(el("h2", `${lab.id}: ${lab.title}`));
      view.append(el("p", "This lab is a placeholder; its steps and executable self-check are not authored yet."));
      view.append(button("Return to course overview", "main", render));
      return;
    }
    createCollegeLabUI({ $, course, lab, onBack: render }).open();
  }

  function openAssessment(kind) {
    $("reset").hidden = true;
    $("stats").textContent = "";
    $("nav").textContent = "";
    $("nav").append(button("← Unit overview", "", render));
    const view = $("view");
    view.textContent = "";
    const entry = assessmentEntry(kind);
    const title = entry.title || kind;
    $("title").textContent = `${course.name} · ${title}`;
    view.append(el("h2", title));
    view.append(el("p", "Browser checks are formative self-study aids and are not proctored or cheat-resistant. For formal credit, exams and lab checks are supervised and executed in the pinned container."));
    const readiness = courseReadiness();
    view.append(el("p", `Readiness: ${readiness.lessonsDone} of ${readiness.lessonsAuthored} authored concept lessons complete; ${readiness.labsVerified} of ${readiness.labsAuthored} authored labs verified, ${readiness.labsSelfReported} self-reported.`));
    const coverage = Array.isArray(entry.coverage) ? entry.coverage : (entry.coverage ? [entry.coverage] : []);
    for (const line of coverage) view.append(el("p", line));
    for (const line of Array.isArray(entry.details) ? entry.details : []) view.append(el("p", line));
    if (Array.isArray(entry.options) && entry.options.length) {
      view.append(el("h3", entry.optionsHeading || "Bounded capstone options (choose one)"));
      const ul = el("ul");
      for (const option of entry.options) ul.append(el("li", option));
      view.append(ul);
    }
    if (entry.deliverables) view.append(el("p", entry.deliverables));
    view.append(button("Return to course overview", "main", render));
  }

  function courseReadiness() {
    const lessons = (course.lessons || []).filter(isCollegeLessonReady);
    const labs = (course.labs || []).filter(isCollegeLabReady);
    return {
      lessonsAuthored: lessons.length,
      lessonsDone: lessons.filter(lesson => isLessonComplete(lesson.id)).length,
      labsAuthored: labs.length,
      labsVerified: labs.filter(lab => state.labs[lab.id]?.status === "complete").length,
      labsSelfReported: labs.filter(lab => state.labs[lab.id]?.status === "self-reported").length
    };
  }

  function render() {
    state = loadCollegeProgress(progressKey);
    $("reset").hidden = true;
    $("home").hidden = false;
    $("foot").hidden = false;
    $("title").textContent = course.name;
    const summary = summarizeCollegeProgress(state);
    const readiness = courseReadiness();
    $("stats").textContent = "";
    $("stats").append(el("div", `XP: ${summary.xp}  ·  Lessons: ${readiness.lessonsDone}/${readiness.lessonsAuthored} authored  ·  Labs: ${readiness.labsVerified}/${readiness.labsAuthored} verified, ${readiness.labsSelfReported} self-reported`));

    $("nav").textContent = "";
    const lessonMap = new Map((course.lessons || []).map(lesson => [lesson.id, lesson]));
    const labMap = new Map((course.labs || []).map(lab => [lab.id, lab]));
    for (const unit of course.units || []) {
      const group = document.createElement("details");
      group.className = "unit-group";
      group.dataset.unit = unit.id;
      const heading = el("summary", `Unit ${unit.number}: ${unit.title}`);
      group.append(heading);
      const body = el("div", null, "unit-body");
      body.append(el("p", unit.summary || "", "small"));
      for (const lessonId of unit.lessonIds || []) {
        const lesson = lessonMap.get(lessonId);
        const row = el("div", null, "row");
        const ready = isCollegeLessonReady(lesson);
        const lessonButton = button(
          (isLessonComplete(lessonId) ? "✓ " : ready ? "▶ " : "… ") +
            lessonId + (lesson ? ": " + lesson.title : "") + (ready ? "" : " — Content in progress"),
          "step",
          () => openLesson(lessonId)
        );
        row.append(lessonButton);
        body.append(row);
      }
      for (const labId of unit.labIds || []) {
        const lab = labMap.get(labId);
        const row = el("div", null, "row");
        const ready = isCollegeLabReady(lab);
        const status = state.labs[labId]?.status;
        const done = status === "complete" ? "✓ " : status === "self-reported" ? "~ " : "▶ ";
        const labButton = button(
          (ready ? done : "… ") + labId + (lab ? ": " + lab.title : "") +
            (!ready ? " — Content in progress" : status === "self-reported" ? " — Self-reported; verification pending" : ""),
          "step",
          () => openLab(labId)
        );
        row.append(labButton);
        body.append(row);
        if (lab && lab.softGate && lab.softGate.warning) {
          const recommended = lab.softGate.recommendedLessons || [];
          if (recommended.some(id => !isLessonComplete(id))) {
            body.append(el("p", "Soft gate: " + lab.softGate.warning, "small"));
          }
        }
      }
      for (const kind of unitMilestones(unit)) {
        const entry = assessmentEntry(kind);
        body.append(button(
          entry.buttonLabel || `${entry.title || kind} readiness`,
          entry.buttonClass || "",
          () => openAssessment(kind)
        ));
      }
      group.append(body);
      $("nav").append(group);
    }

    const view = $("view");
    view.textContent = "";
    view.append(el("h2", course.name));
    view.append(el("p", `${course.blurb || ""} ${(course.units || []).length} units, ${(course.lessons || []).length} concept lessons, ${(course.labs || []).length} labs, assessments, and a capstone.`));
    const caveat = el("article", null, "card");
    caveat.append(el("h3", "Assessment integrity"));
    caveat.append(el("p", "LearningZone is a static browser app. Quiz keys, task solutions, and checks shipped to the browser are visible to a determined learner. In-app quizzes and checks are formative self-study mastery aids, not proctored or cheat-resistant graded assessments. For formal credit, graded lab self-checks must run in the pinned Linux container under instructor control, exams are supervised, and capstone work includes a short defense."));
    view.append(caveat);

    const action = nextAction();
    const next = el("div", null, "row");
    next.append(el("span", "Next recommended action: " + action.label));
    if (action.kind !== "upcoming") next.append(button("Open " + action.id, "main", () => {
      if (action.kind === "lesson") openLesson(action.id);
      else if (action.kind === "lab") openLab(action.id);
      else openAssessment(action.id);
    }));
    view.append(next);

    const resetControls = el("div", null, "row");
    const resetButton = button("Reset college progress", "", () => {
      if (!resetArmed) {
        resetArmed = true;
        resetButton.textContent = "Tap again to reset college progress";
        resetTimer = setTimeout(() => {
          resetArmed = false;
          resetButton.textContent = "Reset college progress";
        }, 3000);
        return;
      }
      if (resetTimer) clearTimeout(resetTimer);
      resetArmed = false;
      resetButton.textContent = "Reset college progress";
      state = resetCollegeProgress(progressKey);
      render();
    });
    resetControls.append(resetButton);
    view.append(resetControls);
  }

  function reset() {
    state = resetCollegeProgress(progressKey);
    render();
  }

  function setProgress(next) {
    state = next;
  }

  function open(target) {
    if (target === undefined || target === null) { render(); return; }
    if (typeof target === "number") {
      const lesson = (course.lessons || [])[target];
      if (lesson) openLesson(lesson.id);
      else render();
      return;
    }
    if ((course.lessons || []).some(lesson => lesson.id === target)) { openLesson(target); return; }
    if ((course.labs || []).some(lab => lab.id === target)) { openLab(target); return; }
    render();
  }

  return { open, render, reset, setProgress, openLesson, openLab, openAssessment };
}
