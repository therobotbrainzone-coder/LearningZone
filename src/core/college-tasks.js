// Machine and conceptual task evaluation for the college course.
// All execution goes through src/core/college-simulator.js; no legacy simulator state.

import { createCollegeMachine, run, snapshot, readMachineMemory, toHex } from "./college-simulator.js";

const MAX_TASK_STEPS = 50000;

export function wrapCollegeSnippet(source) {
  const text = String(source || "");
  const hasIntel = /^\s*\.intel_syntax\s+noprefix/mi.test(text);
  const hasSection = /^\s*\.(text|data|rodata|bss|section)\b/mi.test(text);
  let out = "";
  if (!hasIntel) out += ".intel_syntax noprefix\n";
  if (!hasSection) out += ".text\n";
  return out + text;
}

function deepClone(value) {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(deepClone);
  const out = {};
  for (const [key, entry] of Object.entries(value)) out[key] = deepClone(entry);
  return out;
}

function mergeInitial(base, setup, symbols) {
  const merged = deepClone(base || {});
  if (!setup) return merged;
  merged.registers = { ...(merged.registers || {}), ...(setup.registers || {}) };
  merged.flags = { ...(merged.flags || {}), ...(setup.flags || {}) };
  merged.memory = [...(merged.memory || []), ...(setup.memory || [])];
  if (setup.stdin !== undefined) merged.stdin = deepClone(setup.stdin);
  if (setup.files !== undefined) merged.files = deepClone(setup.files);
  if (setup.rip !== undefined) merged.rip = setup.rip;
  if (setup.entry !== undefined) merged.entry = setup.entry;
  if (setup.brk !== undefined) merged.brk = setup.brk;
  return merged;
}

function resolveAddress(entry, symbols) {
  if (entry.address !== undefined && entry.address !== null) {
    if (typeof entry.address === "string" && Object.prototype.hasOwnProperty.call(symbols, entry.address)) {
      return BigInt(symbols[entry.address]) + BigInt(entry.offset ?? 0n);
    }
    return BigInt(entry.address) + BigInt(entry.offset ?? 0n);
  }
  if (entry.label !== undefined) {
    if (!Object.prototype.hasOwnProperty.call(symbols, entry.label)) {
      throw new Error("Unknown expected memory label: " + entry.label);
    }
    return BigInt(symbols[entry.label]) + BigInt(entry.offset ?? 0n);
  }
  throw new Error("Expected memory entry needs address or label");
}

function expectedBytes(entry) {
  if (entry.bytes !== undefined) return [...entry.bytes].map(byte => Number(byte) & 0xff);
  if (entry.text !== undefined) return [...String(entry.text)].map(ch => ch.charCodeAt(0) & 0xff);
  if (entry.value !== undefined) {
    const size = entry.size ?? 1;
    let value = BigInt.asUintN(size * 8, BigInt(entry.value));
    const bytes = [];
    for (let i = 0; i < size; i++) { bytes.push(Number(value & 0xffn)); value >>= 8n; }
    return bytes;
  }
  return [];
}

function checkMemory(machine, expectedMemory) {
  if (!expectedMemory || (Array.isArray(expectedMemory) && expectedMemory.length === 0)) return null;
  const symbols = machine.assembly.symbols || {};
  if (Array.isArray(expectedMemory)) {
    for (const entry of expectedMemory) {
      if (!entry || typeof entry !== "object") continue;
      const bytes = expectedBytes(entry);
      const address = resolveAddress(entry, symbols);
      let actual;
      try { actual = readMachineMemory(machine, address, bytes.length); }
      catch (error) { return `memory read at ${toHex(address)} failed: ${error.message}`; }
      for (let i = 0; i < bytes.length; i++) {
        if (actual[i] !== bytes[i]) {
          return `memory at ${toHex(address + BigInt(i))}: expected 0x${bytes[i].toString(16).padStart(2, "0")}, got 0x${actual[i].toString(16).padStart(2, "0")}`;
        }
      }
    }
    return null;
  }
  if (typeof expectedMemory === "object") {
    for (const [key, raw] of Object.entries(expectedMemory)) {
      const address = Object.prototype.hasOwnProperty.call(symbols, key) ? BigInt(symbols[key]) : BigInt(key);
      const bytes = expectedBytes({ value: raw });
      let actual;
      try { actual = readMachineMemory(machine, address, bytes.length); }
      catch (error) { return `memory read at ${toHex(address)} failed: ${error.message}`; }
      for (let i = 0; i < bytes.length; i++) {
        if (actual[i] !== bytes[i]) return `memory at ${toHex(address + BigInt(i))}: expected ${bytes[i]}, got ${actual[i]}`;
      }
    }
  }
  return null;
}

function compareExpected(snapshotState, machine, expect) {
  if (!expect) return null;
  if (expect.error === undefined || expect.error === null) {
    if (snapshotState.error) return `unexpected ${snapshotState.error.kind}: ${snapshotState.error.message}`;
  } else if (typeof expect.error === "string") {
    const err = snapshotState.error;
    if (!err || (err.kind !== expect.error && !String(err.message || "").includes(expect.error))) {
      return `expected error '${expect.error}', got ${err ? err.kind + ': ' + err.message : 'none'}`;
    }
  } else if (typeof expect.error === "object") {
    const err = snapshotState.error;
    if (!err || (expect.error.kind && err.kind !== expect.error.kind)) {
      return `expected error kind '${expect.error.kind}', got ${err ? err.kind : 'none'}`;
    }
  }
  if (expect.registers) {
    for (const [name, raw] of Object.entries(expect.registers)) {
      const value = BigInt.asUintN(64, BigInt(raw));
      const actual = BigInt(snapshotState.registers[name] || "0x0");
      if (actual !== value) {
        return `${name}: expected ${toHex(value)}, got ${toHex(actual)}`;
      }
    }
  }
  if (expect.flags) {
    for (const [name, raw] of Object.entries(expect.flags)) {
      const wanted = !!raw;
      if (!!snapshotState.flags[name] !== wanted) {
        return `${name}: expected ${wanted ? 1 : 0}, got ${snapshotState.flags[name] ? 1 : 0}`;
      }
    }
  }
  if (expect.stackBalanced === true) {
    if (!snapshotState.abi.stackBalanced || snapshotState.abi.callDepth !== 0) {
      return `stack not balanced (rsp=${snapshotState.rsp}, depth=${snapshotState.abi.callDepth})`;
    }
  }
  if (expect.clobbers) {
    const expected = [...expect.clobbers].sort();
    const actual = [...snapshotState.abi.calleeSavedClobbers].sort();
    if (expected.join(",") !== actual.join(",")) {
      return `callee-saved clobbers: expected [${expected.join(", ")}], got [${actual.join(", ")}]`;
    }
  }
  if (expect.output !== undefined && expect.output !== null) {
    if (typeof expect.output === "string") {
      if (snapshotState.syscalls.stdout !== expect.output) {
        return `stdout: expected ${JSON.stringify(expect.output)}, got ${JSON.stringify(snapshotState.syscalls.stdout)}`;
      }
    } else if (typeof expect.output === "object") {
      if (expect.output.stdout !== undefined && snapshotState.syscalls.stdout !== expect.output.stdout) {
        return `stdout: expected ${JSON.stringify(expect.output.stdout)}, got ${JSON.stringify(snapshotState.syscalls.stdout)}`;
      }
      if (expect.output.stderr !== undefined && snapshotState.syscalls.stderr !== expect.output.stderr) {
        return `stderr: expected ${JSON.stringify(expect.output.stderr)}, got ${JSON.stringify(snapshotState.syscalls.stderr)}`;
      }
    }
  }
  const memoryProblem = checkMemory(machine, expect.memory);
  if (memoryProblem) return memoryProblem;
  return null;
}

export function evaluateMachineTask(task, code, options = {}) {
  const results = [];
  let assembly;
  let machine;
  const source = wrapCollegeSnippet(code);
  try {
    machine = createCollegeMachine(source, { initial: mergeInitial(task.initial, {}, {}) });
    assembly = machine.assembly;
  } catch (error) {
    return {
      passed: false,
      results: (task.tests || []).map(test => ({
        id: test.id, name: test.name, passed: false,
        detail: `assembler: ${error.message}${error.line ? ` (line ${error.line})` : ""}`
      })),
      diagnostics: [error.diagnostic || { kind: "assembler-error", message: error.message }]
    };
  }
  const mnemonics = assembly.instructions.map(inst => inst.mnemonic);
  const allow = task.allow === null ? null : (Array.isArray(task.allow) ? task.allow : null);
  const require = Array.isArray(task.require) ? task.require : [];
  const missing = require.filter(m => !mnemonics.includes(m));
  const disallowed = allow ? mnemonics.filter(m => !allow.includes(m)) : [];

  for (const test of task.tests || []) {
    const problems = [];
    if (missing.length) problems.push(`required instruction(s) missing: ${missing.join(", ")}`);
    if (disallowed.length) problems.push(`disallowed instruction(s): ${[...new Set(disallowed)].join(", ")}`);
    if (!problems.length) {
      try {
        const initial = mergeInitial(task.initial, test.setup, assembly.symbols || {});
        const runMachine = createCollegeMachine(source, { initial });
        const outcome = run(runMachine, { maxSteps: options.maxSteps ?? MAX_TASK_STEPS });
        const state = snapshot(runMachine);
        const problem = compareExpected(state, runMachine, test.expect || {});
        if (problem) problems.push(problem);
      } catch (error) {
        problems.push(`runtime: ${error.message}`);
      }
    }
    results.push({ id: test.id, name: test.name, passed: problems.length === 0, detail: problems.join("; ") || null });
  }
  return { passed: results.length > 0 && results.every(r => r.passed), results };
}

export function checkConceptualTask(task, response) {
  if (!task || !task.response) return { passed: false, detail: "Missing conceptual response definition" };
  const spec = task.response;
  if (spec.kind === "choice") {
    let chosen = typeof response === "string" ? spec.options.indexOf(response) : Number(response);
    if (typeof response === "object" && response !== null && !Array.isArray(response)) {
      chosen = response.choice !== undefined ? Number(response.choice) : (response.answer !== undefined ? Number(response.answer) : -1);
    }
    const passed = Number.isInteger(chosen) && chosen >= 0 && chosen < spec.options.length && chosen === Number(spec.answer);
    return { passed, detail: passed ? null : `Expected option ${Number(spec.answer) + 1}: ${spec.options[spec.answer]}` };
  }
  if (spec.kind === "ordering") {
    let answer = null;
    if (Array.isArray(response)) {
      if (response.length && typeof response[0] === "string") {
        answer = response.map(item => spec.items.indexOf(item));
      } else {
        answer = response.map(Number);
      }
    } else if (response && Array.isArray(response.order)) {
      answer = response.order.map(Number);
    }
    const expected = spec.answer.map(Number);
    const passed = !!answer && answer.length === expected.length && answer.every((value, index) => value === expected[index]);
    return { passed, detail: passed ? null : `Correct order: ${expected.map(i => spec.items[i]).join(" -> ")}` };
  }
  return { passed: false, detail: "Unsupported conceptual response kind: " + spec.kind };
}

export function evaluateLessonTask(task, input, options = {}) {
  if (!task) return { passed: false, detail: "Missing task" };
  if (task.bench === "conceptual") return checkConceptualTask(task, input);
  const code = typeof input === "string" ? input : (input && input.code !== undefined ? input.code : task.solution || "");
  return evaluateMachineTask(task, code, options);
}
