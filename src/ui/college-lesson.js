// College concept-lesson player. Dynamic learner/simulator output is rendered
// exclusively with textContent/DOM nodes.

import {
  loadCollegeProgress, saveCollegeProgress, recordCollegeAnswer,
  recordCollegeTask, recordCollegeDraft, completeCollegeLesson
} from "../core/college-progress.js";
import { evaluateLessonTask } from "../core/college-tasks.js";
import { isCollegeLessonReady } from "../core/college-readiness.js";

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

function isLessonComplete(state, lesson) {
  if (!isCollegeLessonReady(lesson)) {
    return { quizOk: false, tasksOk: false, complete: false };
  }
  const record = state.lessons[lesson.id] || { quiz: {}, tasks: {} };
  const quizOk = (lesson.quiz || []).every(q => record.quiz && record.quiz[q.id] && record.quiz[q.id].correct);
  const tasksOk = (lesson.tasks || []).every(t => record.tasks && record.tasks[t.id] && record.tasks[t.id].passed);
  return { quizOk, tasksOk, complete: quizOk && tasksOk };
}

export function createCollegeLessonUI({ $, course, lesson, onBack, onLab }) {
  const progressKey = course.key;
  let state = loadCollegeProgress(progressKey);

  function renderQuiz(view) {
    const section = el("section");
    section.append(el("h2", "Quiz"));
    section.append(el("p", "Answer every question correctly to complete this lesson. Explanations appear after each attempt."));
    for (const question of lesson.quiz || []) {
      const card = el("div", null, "card");
      card.append(el("h3", question.prompt));
      const feedback = el("p", "", "feedback");
      feedback.setAttribute("aria-live", "polite");
      const saved = state.lessons[lesson.id]?.quiz?.[question.id];
      if (saved && saved.correct) feedback.textContent = "Correct.";
      const options = el("div", null, "row");
      question.options.forEach((optionText, index) => {
        const b = button(optionText, "opt", () => {
          const correct = index === question.answer;
          state = recordCollegeAnswer(state, lesson.id, question.id, correct);
          saveCollegeProgress(state, progressKey);
          feedback.textContent = correct
            ? "Correct. " + question.explanation
            : "Not quite. " + question.explanation;
          feedback.className = correct ? "good" : "bad";
          [...options.children].forEach((child, k) => {
            child.disabled = true;
            if (k === question.answer) child.classList.add("ok");
            else if (k === index) child.classList.add("no");
          });
        });
        if (saved && saved.correct) b.disabled = true;
        options.append(b);
      });
      card.append(options, feedback);
      section.append(card);
    }
    view.append(section);
  }

  function renderMachineTask(task) {
    const card = el("div", null, "card");
    card.append(el("h3", `${task.id} · ${task.kind} (machine)`), el("p", task.prompt));
    card.append(el("p", "Browser checks are formative self-study aids, not proctored or cheat-resistant grading."));
    const saved = state.lessons[lesson.id]?.tasks?.[task.id];
    if (saved && saved.passed) card.append(el("span", "Passed", "status active"));
    const textarea = document.createElement("textarea");
    textarea.className = "code-input";
    textarea.setAttribute("aria-label", "Assembly code for " + task.id);
    textarea.rows = 8;
    textarea.value = (saved && typeof state.lessons[lesson.id]?.code?.[task.id] === "string")
      ? state.lessons[lesson.id].code[task.id]
      : (task.starter || "");
    const feedback = el("div", null, "feedback");
    feedback.setAttribute("aria-live", "polite");
    const check = button("Check task", "main", () => {
      state = recordCollegeDraft(state, lesson.id, task.id, textarea.value);
      const result = evaluateLessonTask(task, textarea.value);
      state = recordCollegeTask(state, lesson.id, task.id, result.passed);
      saveCollegeProgress(state, progressKey);
      feedback.textContent = "";
      feedback.append(el("p", result.passed ? "All checks passed." : "Some checks failed.", result.passed ? "good" : "bad"));
      for (const item of result.results || []) {
        const line = el("div", null, item.passed ? "good" : "bad");
        line.textContent = `${item.name}: ${item.passed ? "PASS" : "FAIL"}` + (item.detail ? ` — ${item.detail}` : "");
        feedback.append(line);
      }
      const progress = state.lessons[lesson.id]?.tasks?.[task.id];
      if (progress) card.querySelector(".task-status")?.remove();
      card.insertBefore(el("span", result.passed ? "Passed" : "Not yet passed", "status active task-status"), textarea);
    });
    const reveal = button("Reveal solution", "", () => {
      const pre = el("pre", task.solution, "solution");
      pre.setAttribute("aria-label", "Reference solution for " + task.id);
      const note = el("p", "Self-study only: reference solutions are visible client-side.", "small");
      if (!reveal.dataset.shown) {
        reveal.dataset.shown = "1";
        reveal.textContent = "Hide solution";
        feedback.append(pre, note);
      } else {
        delete reveal.dataset.shown;
        reveal.textContent = "Reveal solution";
        pre.remove();
        note.remove();
      }
    });
    const controls = el("div", null, "row");
    controls.append(check, reveal);
    card.append(textarea, controls, feedback, el("p", task.explanation, "small"));
    return card;
  }

  function renderConceptualTask(task) {
    const card = el("div", null, "card");
    card.append(el("h3", `${task.id} · ${task.kind} (conceptual)`), el("p", task.prompt));
    const spec = task.response;
    const feedback = el("div", null, "feedback");
    feedback.setAttribute("aria-live", "polite");
    let getValue;

    if (spec.kind === "choice") {
      const options = el("div", null, "row");
      let selected = -1;
      spec.options.forEach((text, index) => {
        const b = button(text, "opt", () => {
          selected = index;
          [...options.children].forEach((child, k) => child.classList.toggle("sel", k === index));
        });
        options.append(b);
      });
      getValue = () => selected;
      card.append(options);
    } else {
      let order = spec.items.map((_, i) => i);
      const list = el("div", null, "order-list");
      const redraw = () => {
        list.textContent = "";
        order.forEach((itemIndex, position) => {
          const row = el("div", null, "row");
          row.append(el("span", `${position + 1}. ${spec.items[itemIndex]}`));
          row.append(button("Up", "", () => {
            if (position > 0) { [order[position - 1], order[position]] = [order[position], order[position - 1]]; redraw(); }
          }));
          row.append(button("Down", "", () => {
            if (position < order.length - 1) { [order[position + 1], order[position]] = [order[position], order[position + 1]]; redraw(); }
          }));
          list.append(row);
        });
      };
      redraw();
      getValue = () => [...order];
      card.append(list);
    }

    const check = button("Check answer", "main", () => {
      const result = evaluateLessonTask(task, getValue());
      state = recordCollegeTask(state, lesson.id, task.id, result.passed);
      saveCollegeProgress(state, progressKey);
      feedback.textContent = "";
      feedback.append(el("p", result.passed ? "Correct." : (result.detail || "Not quite."), result.passed ? "good" : "bad"));
    });
    const reveal = button("Reveal solution", "", () => {
      const text = Array.isArray(task.solution) ? task.solution.join(" -> ") : String(task.solution);
      const pre = el("pre", text, "solution");
      if (!reveal.dataset.shown) {
        reveal.dataset.shown = "1";
        reveal.textContent = "Hide solution";
        feedback.append(pre);
      } else {
        delete reveal.dataset.shown;
        reveal.textContent = "Reveal solution";
        pre.remove();
      }
    });
    const controls = el("div", null, "row");
    controls.append(check, reveal);
    card.append(controls, feedback, el("p", task.explanation, "small"));
    return card;
  }

  function open() {
    state = loadCollegeProgress(progressKey);
    $("reset").hidden = true;
    $("title").textContent = `${course.name} · ${lesson.title}`;
    $("stats").textContent = "";
    $("nav").textContent = "";
    const view = $("view");
    view.textContent = "";

    $("nav").append(button("← Unit overview", "", () => onBack()));
    if (!isCollegeLessonReady(lesson)) {
      view.append(el("h2", `${lesson.id}: ${lesson.title}`));
      view.append(el("p", "This lesson is a placeholder; its quiz and practice tasks are not authored yet."));
      view.append(button("Return to course overview", "main", () => onBack()));
      return;
    }
    view.append(el("h2", `${lesson.id}: ${lesson.title}`));
    view.append(el("p", lesson.summary));
    const objectives = el("ul");
    for (const objective of lesson.objectives || []) objectives.append(el("li", objective));
    view.append(el("h3", "Objectives"), objectives);

    for (const block of lesson.reading || []) {
      const blockEl = el("article", null, "card");
      blockEl.append(el("h3", block.title));
      const body = document.createElement("div");
      // Trusted repository-authored static lesson markup only.
      body.innerHTML = block.html || "";
      blockEl.append(body);
      view.append(blockEl);
    }
    if (lesson.compilerCorner) {
      const corner = el("article", null, "card");
      corner.append(el("h3", lesson.compilerCorner.title));
      corner.append(el("pre", lesson.compilerCorner.code));
      const notes = document.createElement("p");
      notes.innerHTML = lesson.compilerCorner.notes || "";
      corner.append(notes);
      view.append(corner);
    }
    if ((lesson.pitfalls || []).length) {
      const pitfalls = el("article", null, "card");
      pitfalls.append(el("h3", "Common pitfalls"));
      for (const p of lesson.pitfalls) {
        const row = el("p");
        row.append(el("strong", "Wrong: "), document.createTextNode(p.wrong + " "), el("strong", "Right: "), document.createTextNode(p.right));
        pitfalls.append(row);
      }
      view.append(pitfalls);
    }

    renderQuiz(view);

    view.append(el("h2", "Practice tasks"));
    view.append(el("p", "Reference solutions are hidden behind Reveal solution. Browser checks are formative self-study aids, not proctored grading."));
    for (const task of lesson.tasks || []) {
      view.append(task.bench === "conceptual" ? renderConceptualTask(task) : renderMachineTask(task));
    }

    if ((lesson.labIds || []).length && onLab) {
      const tie = el("div", null, "row");
      tie.append(el("span", "Lab tie-in: "));
      for (const labId of lesson.labIds) tie.append(button(labId, "main", () => onLab(labId)));
      view.append(tie);
    }
    if ((lesson.goingDeeper || []).length) {
      const deeper = el("ul");
      for (const item of lesson.goingDeeper) deeper.append(el("li", item));
      view.append(el("h3", "Going deeper"), deeper);
    }

    const status = isLessonComplete(state, lesson);
    state = completeCollegeLesson(state, lesson.id, status.quizOk, status.tasksOk);
    saveCollegeProgress(state, progressKey);
  }

  return { open };
}
