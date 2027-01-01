/**
 * x86-64 calculator goal project definitions and UI controller.
 *
 * This module has no imports from `src/app.js` or shared data files; callers
 * inject DOM helpers, progress persistence, simulator dependencies, and
 * navigation callbacks into `createGoalProjectUI`.
 */

const CALCULATOR_ANSWERS = op => ({rax: [16, 8, 48][op - 1]});

/**
 * Ordered parts for the x86-64 "Build a calculator" goal project.
 * Each part runs after all earlier saved parts (`state.build[0..k-1]`).
 */
export const PARTS = [
  {
    t: "Create the variables",
    need: ["mov"],
    task: "Registers are your calculator’s variables. Put the first number, 12, in `rax` and the second, 4, in `rbx`. Leave `rcx` alone: it will be the operation key.",
    start: "; calculator variables\n",
    want: () => ({rax: 12, rbx: 4})
  },
  {
    t: "Add and subtract",
    need: ["add", "sub"],
    task: "Store `rax + rbx` in `rdx` and `rax - rbx` in `rsi`. Keep `rax` and `rbx` unchanged.",
    start: "; add and subtract\n",
    want: () => ({rax: 12, rbx: 4, rdx: 16, rsi: 8})
  },
  {
    t: "Multiply",
    need: ["imul"],
    task: "Store `rax × rbx` in `rdi`. Keep your earlier values unchanged.",
    start: "; multiply\n",
    want: () => ({rax: 12, rbx: 4, rdx: 16, rsi: 8, rdi: 48})
  },
  {
    t: "Operation keys",
    need: ["cmp", "j"],
    keys: true,
    task: "`rcx` now holds the key pressed: 1 is add, 2 is subtract, 3 is multiply. Use `cmp` and jumps to copy the matching result into `rax`.",
    start: "; choose the answer using rcx\n",
    want: CALCULATOR_ANSWERS
  },
  {
    t: "Memory button",
    need: ["push", "pop", "mov"],
    keys: true,
    task: "`push` the answer to save it, clear the screen with `mov rax, 0`, then `pop` the answer back into `rax`.",
    start: "; memory save and recall\n",
    want: CALCULATOR_ANSWERS
  }
];

const DEFAULT_FLAGS = {ZF: 0, SF: 0, CF: 0, OF: 0};
const DEFAULT_MAX_STEPS = 10000;

/**
 * Create a self-contained controller for the x86 calculator goal project.
 *
 * Expected dependencies:
 * @param {object} deps
 * @param {(id: string) => HTMLElement|null} deps.$ - Element lookup helper by DOM id.
 * @param {(text: string) => string} deps.fmt - Formats inline backtick tokens as HTML.
 * @param {(state?: object) => void} deps.save - Persists the active course progress state.
 * @param {() => {s: object, init?: object, c?: object}} deps.activateProject
 *   Switches the app into the x86 calculator project context (theme, course key,
 *   loaded progress state `s`, optional initial register map `init`, and course
 *   object `c`) and resets any app-level machine reference.
 * @param {object} deps.simulator - x86-64 simulator constants and execution helpers.
 * @param {string[]} deps.simulator.R - Ordered 64-bit register names to display.
 * @param {bigint} deps.simulator.TOP - Initial top-of-stack address.
 * @param {bigint} deps.simulator.LOW - Lowest valid stack address.
 * @param {(value: bigint|number) => string} deps.simulator.hex - Formats stack addresses as 64-bit hex.
 * @param {(src: string, initialRegisters?: object) => object} deps.simulator.createMachine
 *   Assembles source code and returns a fresh machine instance.
 * @param {(machine: object) => void} deps.simulator.tickMachine
 *   Advances the machine by one instruction.
 * @param {(course: object, state: object, neededLesson: number) => void} [deps.lockLesson]
 *   Navigation callback invoked when a project part requires completing an earlier lesson.
 * @param {(text: string, label: string, onConfirm: () => void) => void} [deps.popup]
 *   Dialog callback invoked when a project part requires building an earlier part first.
 * @param {(machine: object|null) => void} [deps.onMachineChange]
 *   Optional observer notified whenever the active machine instance changes.
 * @param {(machine: object|null, msg?: string, cls?: string, init?: object) => void} [deps.showMachine]
 *   Optional custom simulator renderer; defaults to updating `#cpu`, `#stack`,
 *   `#flags`, `#next`, and `#msg`.
 * @param {Array<object>} [deps.parts=PARTS] - Optional override for calculator project parts.
 * @param {number} [deps.maxSteps=10000] - Safety step cap for run and step execution.
 *
 * Returned methods and properties:
 * @returns {{
 *   parts: Array<object>,
 *   getBuiltCount: (state: object) => number,
 *   openPart: (partIndex: number) => void,
 *   renderPartButtons: (container: HTMLElement, course: object, state: object) => void,
 *   checkPart: (partIndex: number, ownCode: string, state: object, init?: object, selectedKey?: number) => {ok: boolean, fail: string, machine: object},
 *   renderMachine: (machine: object|null, msg?: string, cls?: string, init?: object) => void
 * }}
 * - `parts`: The ordered array of calculator project part definitions.
 * - `getBuiltCount(state)`: Counts completed project parts saved in `state.build`.
 * - `openPart(partIndex)`: Renders and wires the full interactive view for part `partIndex`.
 * - `renderPartButtons(container, course, state)`: Appends locked/ready/completed step buttons
 *   for the Goals card, using `lockLesson`, `popup`, and `openPart` for navigation.
 * - `checkPart(partIndex, ownCode, state, init, selectedKey)`: Assembles, runs, and validates
 *   a part's code without mutating UI or saved progress.
 * - `renderMachine(machine, msg, cls, init)`: Renders registers, stack, flags, next instruction,
 *   and status message into the active project view.
 */
export function createGoalProjectUI({
  $,
  fmt,
  save,
  activateProject,
  simulator,
  lockLesson,
  popup,
  onMachineChange,
  showMachine,
  parts = PARTS,
  maxSteps = DEFAULT_MAX_STEPS
}) {
  const {R, TOP, LOW, hex, createMachine, tickMachine} = simulator;

  function ensureProjectState(state) {
    state.build = state.build || [];
    state.draft = state.draft || [];
    return state;
  }

  function getSavedPrefix(state, partIndex) {
    const saved = (state.build || []).slice(0, partIndex).join("\n");
    const offset = partIndex ? saved.split("\n").length : 0;
    return {saved, offset};
  }

  function formatLocalLine(text, offset) {
    return text.replace(/[Ll]ine (\d+)/, (match, n) => Number(n) > offset ? "line " + (Number(n) - offset) : "saved code line " + n);
  }

  function defaultRegisters(init = {}) {
    const registers = {...Object.fromEntries(R.map(name => [name, 0n])), rsp: TOP};
    for (const [name, value] of Object.entries(init)) registers[name] = BigInt(value);
    return registers;
  }

  function renderMachine(machine, msg = "", cls = "", init = {}) {
    if (showMachine) {
      showMachine(machine, msg, cls, init);
      return;
    }
    const next = machine && machine.prog[machine.pc];
    const r = machine ? machine.r : defaultRegisters(init);
    const hot = machine ? machine.hot.split(" ") : [];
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
    $("flags").textContent = Object.entries(machine ? machine.f : DEFAULT_FLAGS).map(([k, v]) => k + "=" + v).join("   ");
    $("next").textContent = next ? "Next, line " + next.line + ": " + next.s : "";
    $("msg").textContent = msg;
    $("msg").className = cls;
  }

  function makeMachine(src, op, init) {
    const machine = createMachine(src, init);
    machine.r.rcx = BigInt(op);
    return machine;
  }

  function finishRun(machine) {
    while (machine.pc < machine.prog.length) {
      tickMachine(machine);
      if (machine.n > maxSteps) {
        throw Error("Stopped after " + maxSteps.toLocaleString("en-US") + " steps. Your loop may never end.");
      }
    }
    return machine;
  }

  function checkKeyGuard(machine) {
    if (machine.prog.some(x => x.a[0] == "rcx" && x.op != "cmp" && x.op != "push")) {
      throw Error("Don’t change rcx. It holds the operation key.");
    }
  }

  function findMissingOps(part, machine, offset) {
    const mine = machine.prog.filter(x => x.line > offset);
    return part.need.filter(n => !mine.some(x => n == "j" ? x.op[0] == "j" : x.op == n));
  }

  function checkPart(partIndex, ownCode, state, init = {}, selectedKey) {
    const part = parts[partIndex];
    if (selectedKey === undefined) selectedKey = part.keys ? 1 : 0;
    const {saved, offset} = getSavedPrefix(state, partIndex);
    const src = partIndex ? saved + "\n" + ownCode : ownCode;
    const probe = makeMachine(src, selectedKey, init);
    checkKeyGuard(probe);
    const missing = findMissingOps(part, probe, offset);
    let fail = "";
    let failedMachine = null;
    for (const op of part.keys ? [1, 2, 3] : [0]) {
      const m = finishRun(makeMachine(src, op, init));
      const bad = Object.entries(part.want(op)).find(([r, v]) => m.r[r] != v);
      if (bad || m.r.rsp != TOP) {
        failedMachine = m;
        fail = (op ? "With key " + op + ", " : "") + (bad
          ? bad[0] + " should be " + bad[1] + " but is " + m.r[bad[0]] + "."
          : "the stack should be empty at the end.");
        break;
      }
    }
    if (missing.length) {
      fail = "Use " + missing.map(n => n == "j" ? "a jump" : n).join(" and ") + " in this part.";
    }
    if (fail) {
      return {ok: false, fail, machine: failedMachine || probe};
    }
    return {ok: true, fail: "", machine: finishRun(makeMachine(src, selectedKey, init))};
  }

  function getBuiltCount(state) {
    return (state.build || []).filter(Boolean).length;
  }

  function openPart(partIndex) {
    const context = activateProject();
    const state = ensureProjectState(context.s);
    const init = context.init || {};
    const part = parts[partIndex];
    const {saved, offset} = getSavedPrefix(state, partIndex);
    let machine = null;
    const setMachine = next => {
      machine = next;
      if (onMachineChange) onMachineChange(machine);
    };
    const show = (msg = "", cls = "") => renderMachine(machine, msg, cls, init);

    $("title").textContent = "Build a calculator";
    $("stats").textContent = "Part " + (partIndex + 1) + " of " + parts.length + ": " + part.t;
    $("nav").innerHTML = "";
    $("home").hidden = false;
    $("reset").hidden = true;
    $("view").innerHTML =
      `<h2>${part.t}</h2>` +
      `<p>${fmt(part.task)}</p>` +
      `${partIndex ? "<p>Your saved code runs first:</p><pre id='prev'></pre>" : ""}` +
      `<textarea id="code" spellcheck="false" autocapitalize="off" aria-label="Calculator code"></textarea>` +
      `${part.keys ? '<p><label>Key for Step and display: <select id="op"><option value="1">1: add</option><option value="2">2: subtract</option><option value="3">3: multiply</option></select></label></p>' : ""}` +
      `<div class="row"><button class="main" id="run">Run and save</button><button id="one">Step</button><button id="clr">Restart program</button></div>` +
      `<p id="msg" aria-live="polite"></p><p id="next"></p><div class="regs" id="cpu"></div><p id="flags" class="reg"></p><div id="stack"></div>`;

    if (partIndex) $("prev").textContent = saved;
    $("code").value = state.draft[partIndex] ?? state.build[partIndex] ?? part.start;

    const reset = () => {
      setMachine(null);
      show();
    };
    const local = text => formatLocalLine(text, offset);

    $("code").oninput = event => {
      state.draft[partIndex] = event.target.value;
      save(state);
      reset();
    };
    $("clr").onclick = reset;
    if (part.keys) $("op").onchange = reset;

    const go = all => {
      try {
        const own = $("code").value;
        const src = partIndex ? saved + "\n" + own : own;
        const key = part.keys ? +$("op").value : 0;

        if (!all) {
          if (!machine || machine.pc >= machine.prog.length) {
            setMachine(makeMachine(src, key, init));
          }
          checkKeyGuard(machine);
          if (machine.pc < machine.prog.length) tickMachine(machine);
          if (machine.n > maxSteps) {
            throw Error("Stopped after " + maxSteps.toLocaleString("en-US") + " steps.");
          }
          show(machine.pc >= machine.prog.length ? "End of program. Press Run and save to check it." : "");
          $("next").textContent = local($("next").textContent);
          return;
        }

        const result = checkPart(partIndex, own, state, init, key);
        setMachine(result.machine);
        if (!result.ok) {
          show(result.fail, "bad");
          return;
        }

        state.build[partIndex] = own;
        state.draft[partIndex] = own;
        save(state);
        show("Part saved to your calculator.", "good");

        const nextIndex = partIndex + 1;
        if (nextIndex < parts.length && state.done[nextIndex]) {
          const nextButton = document.createElement("button");
          nextButton.textContent = "Next part";
          nextButton.className = "main";
          nextButton.onclick = () => openPart(nextIndex);
          $("msg").append(" ", nextButton);
        } else {
          $("msg").append(
            nextIndex < parts.length
              ? " Finish lesson " + (nextIndex + 1) + " to unlock the next part."
              : " Your calculator is complete!"
          );
        }
      } catch (error) {
        setMachine(null);
        show(local(error.message), "bad");
      }
    };

    $("run").onclick = () => go(true);
    $("one").onclick = () => go(false);
    setMachine(null);
    show();
  }

  function renderPartButtons(container, course, state) {
    parts.forEach((part, k) => {
      const have = (state.build || [])[k];
      const prior = k == 0 || (state.build || [])[k - 1];
      const ready = state.done[k] && prior;
      const button = document.createElement("button");
      button.className = "step" + (!ready && !have ? " locked" : "");
      button.textContent =
        (have ? "✓ " : ready ? "▶ " : "Locked: ") +
        "Part " + (k + 1) + ": " + part.t +
        (ready || have ? "" : !state.done[k] ? " (finish lesson " + (k + 1) + ")" : " (build part " + k + " first)");
      button.onclick = () => {
        if (ready || have) return openPart(k);
        if (!state.done[k]) {
          if (lockLesson) lockLesson(course, state, k + 1);
          return;
        }
        const firstUnbuilt = parts.findIndex((item, i) => !(state.build || [])[i]);
        if (popup) {
          popup(
            "This part is locked because you haven’t built part " + (firstUnbuilt + 1) + " yet. Go to that part now?",
            "Go to part " + (firstUnbuilt + 1),
            () => openPart(firstUnbuilt)
          );
        }
      };
      container.append(button);
    });
  }

  return {
    parts,
    getBuiltCount,
    openPart,
    renderPartButtons,
    checkPart,
    renderMachine
  };
}
