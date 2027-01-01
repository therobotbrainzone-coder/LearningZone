// College lab guidance view. Browser progress records self-reports only; it
// cannot verify execution in the pinned container.

import { loadCollegeProgress, saveCollegeProgress, recordCollegeLab } from "../core/college-progress.js";
import { isCollegeLabReady } from "../core/college-readiness.js";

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

export function createCollegeLabUI({ $, course, lab, onBack }) {
  const progressKey = course.key;
  let state = loadCollegeProgress(progressKey);

  function open() {
    state = loadCollegeProgress(progressKey);
    $("reset").hidden = true;
    $("title").textContent = `${course.name} · ${lab.title}`;
    $("stats").textContent = "";
    $("nav").textContent = "";
    const view = $("view");
    view.textContent = "";
    $("nav").append(button("← Unit overview", "", () => onBack()));

    view.append(el("h2", `${lab.id}: ${lab.title}`));
    if (!isCollegeLabReady(lab)) {
      view.append(el("p", "This lab is a placeholder; its steps and executable self-check are not authored yet."));
      view.append(button("Return to course overview", "main", () => onBack()));
      return;
    }
    view.append(el("p", `Tier: ${lab.tier} · Time estimate: ${lab.timeEstimate || "varies"}`));
    if (lab.softGate && lab.softGate.warning) {
      view.append(el("p", "Soft gate: " + lab.softGate.warning, "status active"));
    }
    const objectives = el("ul");
    for (const objective of lab.objectives || []) objectives.append(el("li", objective));
    view.append(el("h3", "Objectives"), objectives);

    if (lab.container) {
      const env = el("article", null, "card");
      env.append(el("h3", "Pinned container"));
      env.append(el("pre", [
        "image: " + (lab.container.image || ""),
        "workdir: " + (lab.container.workdir || ""),
        "flags: " + (lab.container.flags || []).join(" "),
        "tools: " + (lab.container.tools || []).join(", ")
      ].join("\n")));
      env.append(el("p", "Container-dependent checks are not verified in the browser. Run the self-check inside the pinned Linux image on a Docker-capable x86-64 host."));
      view.append(env);
    }

    if ((lab.setup || []).length) {
      const pre = el("pre", lab.setup.join("\n"));
      view.append(el("h3", "Setup"), pre);
    }
    if ((lab.starterFiles || []).length) {
      view.append(el("h3", "Starter files"));
      for (const file of lab.starterFiles) {
        const card = el("article", null, "card");
        card.append(el("h4", file.path));
        card.append(el("pre", file.content || ""));
        view.append(card);
      }
    }
    if ((lab.steps || []).length) {
      view.append(el("h3", "Steps"));
      for (const step of lab.steps) {
        const card = el("article", null, "card");
        card.append(el("h4", `${step.id}: ${step.title}`));
        card.append(el("p", step.instructions || ""));
        if ((step.commands || []).length) card.append(el("pre", step.commands.join("\n")));
        if ((step.expectedObservations || []).length) {
          const ul = el("ul");
          for (const item of step.expectedObservations) ul.append(el("li", item));
          card.append(el("strong", "Expected observations"), ul);
        }
        if (step.deliverable) card.append(el("p", "Deliverable: " + step.deliverable, "small"));
        view.append(card);
      }
    }

    if (lab.selfCheck) {
      const card = el("article", null, "card");
      card.append(el("h3", "Self-check"));
      card.append(el("pre", lab.selfCheck.command || "./selfcheck.sh"));
      if (lab.selfCheck.expectedOutput) card.append(el("p", "Expected output: " + lab.selfCheck.expectedOutput));
      for (const check of lab.selfCheck.checks || []) card.append(el("p", `${check.id}: ${check.description} (weight ${check.weight})`));
      card.append(el("p", "This browser cannot verify container execution. The control below stores only your self-report; formal credit requires an instructor/grader to run the self-check in the pinned container."));
      view.append(card);
    }

    if ((lab.deliverables || []).length) {
      const ul = el("ul");
      for (const item of lab.deliverables) ul.append(el("li", item));
      view.append(el("h3", "Deliverables"), ul);
    }
    if ((lab.rubric || []).length) {
      view.append(el("h3", "Rubric (0-4 per criterion)"));
      for (const criterion of lab.rubric) {
        const card = el("article", null, "card");
        card.append(el("h4", `${criterion.criterion} (${criterion.weight}%)`));
        for (const level of [0, 1, 2, 3, 4]) {
          if (criterion.levels && criterion.levels[level] !== undefined) {
            card.append(el("p", `${level}: ${criterion.levels[level]}`));
          }
        }
        view.append(card);
      }
    }
    if (lab.ethics) {
      const ethics = el("article", null, "card");
      ethics.append(el("h3", "Ethics and sandbox rules"));
      ethics.append(el("p", lab.ethics));
      view.append(ethics);
    }

    const status = state.labs[lab.id]?.status;
    const controls = el("div", null, "row");
    const report = el("span", "", "status lab-status");
    const submit = button("I ran the container self-check (self-report)", "main", () => {
      state = recordCollegeLab(state, lab.id, true);
      saveCollegeProgress(state, progressKey);
      report.textContent = "Self-reported; not verified in this browser";
      report.className = "status active lab-status";
      submit.disabled = true;
      submit.textContent = "Self-report recorded; verification pending";
    });
    if (status === "complete") {
      report.textContent = "Verification result recorded";
      report.className = "status gold lab-status";
      submit.disabled = true;
      submit.textContent = "Self-check verification recorded";
    } else if (status === "self-reported") {
      report.textContent = "Self-reported; not verified in this browser";
      report.className = "status active lab-status";
      submit.disabled = true;
      submit.textContent = "Self-report recorded; verification pending";
    } else if (status === "failed") {
      report.textContent = "Self-check did not pass";
      report.className = "status bad lab-status";
    }
    controls.append(report, submit);
    view.append(controls);
  }

  return { open };
}
