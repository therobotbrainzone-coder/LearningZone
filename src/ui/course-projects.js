/** Interactive quiz pages for the non-x86 course goal projects. */
export function createCourseProjectUI({$, COURSES, GOALS, projects, activateProject, save, fmt}) {
  function makeButton(label, onClick) {
    const button = document.createElement("button");
    button.className = "main";
    button.textContent = label;
    button.onclick = onClick;
    return button;
  }

  function openPart(courseIndex, partIndex) {
    const course = COURSES[courseIndex], goal = GOALS[courseIndex], parts = projects[courseIndex - 1];
    const part = parts && parts[partIndex];
    if (!part) throw new RangeError("Unknown course project part.");
    const state = activateProject(courseIndex);
    state.proj = state.proj || [];
    let questionIndex = 0, finished = false;

    $("title").textContent = goal.name;
    $("home").hidden = false;
    $("home").textContent = "Back to goals";
    $("reset").hidden = true;
    $("nav").innerHTML = "";

    function finishPart() {
      state.proj[partIndex] = true;
      save(state);
      finished = true;
      draw();
    }

    function continueButton(label) {
      const last = questionIndex == part.qs.length - 1;
      const button = makeButton(label || (last ? "Finish part" : "Next question"), () => {
        if (last) finishPart();
        else { questionIndex++; draw(); }
      });
      return button;
    }

    function drawFinished() {
      $("stats").textContent = "Part " + (partIndex + 1) + " of " + parts.length + ": " + part.t;
      $("view").innerHTML = `<h2>Part ${partIndex + 1} complete</h2><p>${part.t} is saved to your project.</p>`;
      const row = document.createElement("div");
      row.className = "row";
      const next = partIndex + 1;
      if (next < parts.length && state.done[next]) {
        row.append(makeButton("Next part", () => openPart(courseIndex, next)));
      } else if (next < parts.length) {
        row.textContent = "Finish lesson " + (next + 1) + " to unlock the next part.";
      } else {
        row.textContent = "Goal complete: " + goal.name + "!";
      }
      $("view").append(row);
    }

    function draw() {
      if (finished) return drawFinished();
      const item = part.qs[questionIndex];
      $("stats").textContent = "Project part " + (partIndex + 1) + " of " + parts.length + ": " + part.t;
      $("view").innerHTML = `<h2>${part.t}</h2><p>${fmt(part.task)}</p><p>Question ${questionIndex + 1} of ${part.qs.length}</p>`;
      const prompt = document.createElement("h3");
      prompt.innerHTML = fmt(item[0]);
      $("view").append(prompt);
      const feedback = document.createElement("p");
      feedback.setAttribute("aria-live", "polite");
      $("view").append(feedback);

      if (Array.isArray(item[1])) {
        const options = document.createElement("div");
        let selected = -1;
        item[1].forEach((label, index) => {
          const option = document.createElement("button");
          option.className = "opt";
          option.innerHTML = fmt(label);
          option.onclick = () => {
            selected = index;
            submit.disabled = false;
            [...options.children].forEach(child => child.classList.toggle("sel", child == option));
          };
          options.append(option);
        });
        const row = document.createElement("div");
        row.className = "row";
        const submit = makeButton("Submit", () => {
          if (selected == item[2]) {
            [...options.children].forEach((child, index) => {
              child.disabled = true;
              child.classList.remove("sel");
              if (index == item[2]) child.classList.add("ok");
            });
            feedback.innerHTML = "Correct. " + fmt(item[3]);
            feedback.className = "good";
            submit.replaceWith(continueButton());
          } else if (selected >= 0) {
            options.children[selected].disabled = true;
            options.children[selected].classList.remove("sel");
            options.children[selected].classList.add("no");
            selected = -1;
            submit.disabled = true;
            feedback.textContent = "Not quite. Choose another answer and submit again.";
            feedback.className = "bad";
          }
        });
        submit.disabled = true;
        row.append(submit);
        $("view").append(options, row);
      } else {
        const row = document.createElement("div");
        row.className = "row";
        const answer = document.createElement("input");
        answer.inputMode = "decimal";
        answer.setAttribute("aria-label", "Your answer");
        answer.placeholder = "Number";
        const submit = makeButton("Submit", () => {
          const value = answer.value.trim();
          if (value && Math.abs(Number(value) - item[1]) < 0.01) {
            answer.disabled = true;
            feedback.innerHTML = "Correct. " + fmt(item[2]);
            feedback.className = "good";
            submit.replaceWith(continueButton());
          } else {
            feedback.textContent = "Not quite. Check your work and try again.";
            feedback.className = "bad";
          }
        });
        answer.onkeydown = event => { if (event.key == "Enter") submit.click(); };
        row.append(answer, submit);
        $("view").append(row);
      }
    }

    draw();
  }

  return {openPart};
}
