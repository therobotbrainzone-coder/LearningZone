/**
 * Builds the reading, quiz, and lesson-practice flow.
 *
 * Expected dependencies:
 * - `$` looks up an element by id; `fmt` formats inline code tokens.
 * - `getState()` returns `{ lessons, lessonIndex, step, questionIndex, machine, progress }`.
 * - `setState(patch)` applies any of those state fields.
 * - `updateHeader()` refreshes the app's lesson progress and section navigation.
 * - `recordAnswer(id, correct)` records a quiz answer; `saveProgress()` persists progress.
 * - `createMachine(source, initialRegisters)` and `tickMachine(machine)` come from the simulator.
 * - `showMachine(message, className)` renders the CPU state and optional feedback.
 * - `onLessonComplete()` awards progress and displays completion feedback.
 *
 * Returns `open(index)`, `render()`, `finishAssembly()`, and `executeAssembly(runAll)`.
 * The caller owns app state, progress storage, course navigation, and completion effects.
 */
export function createLessonFlow({
  $,
  fmt,
  getState,
  setState,
  updateHeader,
  recordAnswer,
  saveProgress,
  createMachine,
  tickMachine,
  showMachine,
  onLessonComplete
}) {
  function open(index) {
    setState({lessonIndex: index, step: 0, questionIndex: 0, machine: null});
    updateHeader();
    render();
  }

  function render() {
    const {lessons, lessonIndex, step, questionIndex, progress} = getState();
    const lesson = lessons[lessonIndex], view = $("view");
    if (step === 0) {
      view.innerHTML = `<h2>${lesson.t}</h2>${lesson.read}<button class="main" id="go">Start quiz</button>`;
      $("go").onclick = () => {
        setState({step: 1, questionIndex: questionIndex >= lesson.q.length ? 0 : questionIndex});
        render();
      };
    } else if (step === 1) {
      const [question, options, answer, explanation] = lesson.q[questionIndex];
      view.innerHTML = `<p>Question ${questionIndex + 1} of ${lesson.q.length}</p><h2>${fmt(question)}</h2><div id="opts"></div><p id="fb" aria-live="polite"></p><div class="row"><button class="main" id="sub" disabled>Submit</button><button id="back">Reread lesson</button></div>`;
      let picked = null;
      $("back").onclick = () => { setState({step: 0}); render(); };
      options.forEach((option, index) => {
        const button = document.createElement("button");
        button.className = "opt";
        button.innerHTML = fmt(option);
        button.setAttribute("aria-pressed", false);
        button.onclick = () => {
          picked = index;
          $("sub").disabled = false;
          $("fb").textContent = "";
          [...$("opts").children].forEach(item => {
            item.classList.remove("sel", "no");
            item.setAttribute("aria-pressed", item === button);
          });
          button.classList.add("sel");
        };
        $("opts").append(button);
      });
      $("sub").onclick = () => {
        const button = $("opts").children[picked];
        button.classList.remove("sel");
        recordAnswer("l" + lessonIndex + "-" + questionIndex, picked === answer);
        if (picked !== answer) {
          button.classList.add("no");
          $("sub").disabled = true;
          $("fb").textContent = "Not quite. Choose another answer and submit again.";
          $("fb").className = "bad";
          return;
        }
        button.classList.add("ok");
        [...$("opts").children].forEach(item => { item.disabled = true; });
        $("fb").innerHTML = "Correct. " + fmt(explanation);
        $("fb").className = "good";
        const next = document.createElement("button");
        next.className = "main";
        next.textContent = "Continue";
        next.onclick = () => {
          const nextQuestion = questionIndex + 1;
          setState(nextQuestion === lesson.q.length ? {questionIndex: nextQuestion, step: 2} : {questionIndex: nextQuestion});
          render();
        };
        $("sub").replaceWith(next);
      };
    } else if (lesson.ans !== undefined) {
      view.innerHTML = `<h2>Your turn</h2><p>${fmt(lesson.task)}</p><div class="row"><input id="num" inputmode="decimal" aria-label="Your answer" placeholder="Number"><button class="main" id="check">Submit</button><button id="back">Reread lesson</button></div><p id="msg" aria-live="polite"></p>`;
      $("back").onclick = () => { setState({step: 0}); render(); };
      $("check").onclick = () => {
        const value = $("num").value.trim();
        if (value && Math.abs(Number(value) - lesson.ans) < 0.01) return onLessonComplete();
        $("msg").textContent = "Not quite. Check your work and try again.";
        $("msg").className = "bad";
      };
      $("num").onkeydown = event => { if (event.key === "Enter") $("check").click(); };
    } else {
      view.innerHTML = `<h2>Your turn</h2><p>${fmt(lesson.task)}</p><textarea id="code" spellcheck="false" autocapitalize="off" aria-label="Assembly code"></textarea><div class="row"><button class="main" id="run">Run</button><button id="one">Step</button><button id="clr">Restart program</button><button id="back">Reread lesson</button></div><p id="msg" aria-live="polite"></p><p id="next"></p><div class="regs" id="cpu"></div><p id="flags" class="reg"></p><div id="stack"></div>`;
      $("code").value = progress.code[lessonIndex] ?? lesson.start;
      $("code").oninput = event => {
        const current = getState();
        current.progress.code[lessonIndex] = event.target.value;
        saveProgress();
        setState({machine: null});
        showMachine();
      };
      $("run").onclick = () => executeAssembly(true);
      $("one").onclick = () => executeAssembly(false);
      $("clr").onclick = () => { setState({machine: null}); showMachine(); };
      $("back").onclick = () => { setState({step: 0}); render(); };
      showMachine();
    }
  }

  function finishAssembly() {
    const {lessons, lessonIndex, machine} = getState();
    const lesson = lessons[lessonIndex], operations = machine.prog.map(instruction => instruction.op);
    const missing = lesson.need.filter(name => !operations.some(op => name === "j" ? op[0] === "j" : op === name));
    if (missing.length) return showMachine("Finished, but use " + missing.map(name => name === "j" ? "a jump" : name).join(" and ") + " for this task.", "bad");
    if (!lesson.goal(machine.r)) return showMachine("Finished, but the registers don’t match the task yet. Check the values and try again.", "bad");
    showMachine();
    onLessonComplete();
  }

  function executeAssembly(runAll) {
    const {lessons, lessonIndex} = getState(), lesson = lessons[lessonIndex], source = $("code").value;
    try {
      let machine = getState().machine;
      if (runAll || !machine || machine.src !== source || machine.pc >= machine.prog.length) {
        machine = createMachine(source, lesson.init);
        setState({machine});
      }
      const disallowed = lesson.only && machine.prog.find(instruction => !lesson.only.includes(instruction.op));
      if (disallowed) {
        setState({machine: null});
        return showMachine("Line " + disallowed.line + ": this task allows only " + lesson.only.join(" and ") + ".", "bad");
      }
      if (!machine.prog.length) return showMachine("Write at least one instruction first.", "bad");
      do {
        if (machine.pc < machine.prog.length) tickMachine(machine);
        if (machine.n > 10000) throw Error("Stopped after 10,000 steps. Your loop may never end.");
      } while (runAll && machine.pc < machine.prog.length);
      setState({machine});
      machine.pc >= machine.prog.length ? finishAssembly() : showMachine();
    } catch (error) {
      setState({machine: null});
      showMachine(error.message, "bad");
    }
  }

  return {open, render, finishAssembly, executeAssembly};
}
