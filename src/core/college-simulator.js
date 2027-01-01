// Deterministic Tier 1 teaching simulator for the college x86-64 course.
// This module is separate from the frozen intro simulator in
// src/core/x86-simulator.js. It executes the bounded GAS Intel subset defined
// in docs/college-x86/simulator-spec.md.

import {
  CODE_BASE, RODATA_BASE, DATA_BASE, BSS_BASE, SECTION_BASE,
  STACK_TOP, STACK_SIZE, STACK_LIMIT, HEAP_BASE, HEAP_LIMIT,
  MMAP_BASE, MMAP_LIMIT, GPRS, CollegeError, asmError, evalExpression,
  parseRegister, conditionHolds, signedValue
} from "./college-isa.js";
import { assembleCollegeSource } from "./college-asm.js";

export {
  CODE_BASE, RODATA_BASE, DATA_BASE, BSS_BASE, STACK_TOP, STACK_LIMIT,
  HEAP_BASE, MMAP_BASE, GPRS
};

const FLAG_NAMES = ["CF", "PF", "AF", "ZF", "SF", "OF"];
const CALLEE_SAVED_CODES = [3, 5, 12, 13, 14, 15]; // rbx, rbp, r12-r15
const PAGE = 0x1000n;
const EINTR = -4n;
const EBADF = -9n;
const ENOENT = -2n;
const ENOMEM = -12n;
const EFAULT = -14n;
const EINVAL = -22n;
const ENOSYS = -38n;

const REG_INDEX = Object.create(null);
GPRS.forEach((name, index) => { REG_INDEX[name] = index; });

function deepClone(value) {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(deepClone);
  if (value instanceof Map) return new Map([...value.entries()].map(([k, v]) => [k, deepClone(v)]));
  const out = {};
  for (const [key, entry] of Object.entries(value)) out[key] = deepClone(entry);
  return out;
}

function toBigInt(value, ctx = {}) {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw asmError("Expected a finite integer value", ctx);
    return BigInt(Math.trunc(value));
  }
  if (typeof value === "boolean") return value ? 1n : 0n;
  if (typeof value === "string") {
    const text = value.trim();
    if (!text) return 0n;
    try {
      if (/^-?0x[0-9a-f]+$/i.test(text)) {
        const neg = text.startsWith("-");
        const body = neg ? text.slice(1) : text;
        const n = BigInt(body);
        return neg ? -n : n;
      }
      if (/^-?0b[01]+$/i.test(text)) {
        const neg = text.startsWith("-");
        const body = neg ? text.slice(1) : text;
        const n = BigInt(body);
        return neg ? -n : n;
      }
      if (/^-?[0-9]+$/.test(text)) return BigInt(text);
    } catch {}
  }
  throw asmError("Expected an integer value, got: " + String(value), ctx);
}

function hex(value, pad = 0) {
  const n = BigInt.asUintN(64, BigInt(value));
  const text = n.toString(16);
  return "0x" + text.padStart(pad, "0");
}

function maskFor(bits) { return (1n << BigInt(bits)) - 1n; }
function signBitFor(bits) { return 1n << BigInt(bits - 1); }
function asUint(value, bits) { return BigInt.asUintN(bits, BigInt(value)); }
function asInt(value, bits) { return BigInt.asIntN(bits, BigInt(value)); }

function parityEven(value) {
  let v = Number(BigInt.asUintN(8, BigInt(value)) & 0xffn);
  let count = 0;
  while (v) { count += v & 1; v >>= 1; }
  return (count & 1) === 0;
}

function defaultFlags() {
  return { CF: false, PF: false, AF: false, ZF: false, SF: false, OF: false };
}

function flagsToRflags(flags) {
  let value = 0x2n;
  if (flags.CF) value |= 0x1n;
  if (flags.PF) value |= 0x4n;
  if (flags.AF) value |= 0x10n;
  if (flags.ZF) value |= 0x40n;
  if (flags.SF) value |= 0x80n;
  if (flags.OF) value |= 0x800n;
  return value;
}

function setSZP(machine, result, bits) {
  const v = asUint(result, bits);
  machine.flags.ZF = v === 0n;
  machine.flags.SF = (v & signBitFor(bits)) !== 0n;
  machine.flags.PF = parityEven(v);
  return v;
}

function setLogicFlags(machine, result, bits) {
  const v = setSZP(machine, result, bits);
  machine.flags.CF = false;
  machine.flags.OF = false;
  machine.flags.AF = false;
  return v;
}

function addFlags(machine, a, b, carryIn, bits) {
  const mask = maskFor(bits);
  const aU = asUint(a, bits);
  const bU = asUint(b, bits);
  const carry = carryIn ? 1n : 0n;
  const sum = aU + bU + carry;
  const result = sum & mask;
  const sign = signBitFor(bits);
  machine.flags.CF = sum > mask;
  machine.flags.OF = (((~(aU ^ bU)) & (aU ^ result)) & sign) !== 0n;
  machine.flags.AF = (((aU ^ bU ^ result) & 0x10n) !== 0n);
  setSZP(machine, result, bits);
  return result;
}

function subFlags(machine, a, b, borrowIn, bits) {
  const mask = maskFor(bits);
  const aU = asUint(a, bits);
  const bU = asUint(b, bits);
  const borrow = borrowIn ? 1n : 0n;
  const diff = aU - bU - borrow;
  const result = diff & mask;
  const sign = signBitFor(bits);
  machine.flags.CF = aU < bU + borrow;
  machine.flags.OF = (((aU ^ bU) & (aU ^ result)) & sign) !== 0n;
  machine.flags.AF = (((aU ^ bU ^ result) & 0x10n) !== 0n);
  setSZP(machine, result, bits);
  return result;
}

function signExtendTo(value, fromBits, toBits) {
  return asUint(asInt(value, fromBits), toBits);
}

// ---------------------------------------------------------------------------
// Register access
// ---------------------------------------------------------------------------

function readReg(machine, reg) {
  if (!reg || reg.code === null || reg.code === undefined) {
    throw new CollegeError("runtime-error", "Invalid register operand");
  }
  const full = machine.r[reg.code];
  if (reg.size === 8) return full;
  if (reg.size === 4) return full & 0xffffffffn;
  if (reg.size === 2) return full & 0xffffn;
  if (reg.size === 1) return reg.highByte ? ((full >> 8n) & 0xffn) : (full & 0xffn);
  throw new CollegeError("runtime-error", "Unsupported register size: " + reg.size);
}

function writeReg(machine, reg, value) {
  if (!reg || reg.code === null || reg.code === undefined) {
    throw new CollegeError("runtime-error", "Invalid register operand");
  }
  const code = reg.code;
  if (reg.size === 8) {
    machine.r[code] = asUint(value, 64);
  } else if (reg.size === 4) {
    // 32-bit destination writes zero-extend to the full 64-bit register.
    machine.r[code] = asUint(value, 32);
  } else if (reg.size === 2) {
    machine.r[code] = (machine.r[code] & ~0xffffn) | asUint(value, 16);
  } else if (reg.size === 1) {
    const shift = reg.highByte ? 8n : 0n;
    machine.r[code] = (machine.r[code] & ~(0xffn << shift)) | (asUint(value, 8) << shift);
  } else {
    throw new CollegeError("runtime-error", "Unsupported register size: " + reg.size);
  }
}

export function readRegister(machine, name) {
  const reg = parseRegister(name);
  if (!reg || reg.instructionPointer) throw new CollegeError("runtime-error", "Unknown register: " + name);
  return readReg(machine, reg);
}

export function writeRegister(machine, name, value) {
  const reg = parseRegister(name);
  if (!reg || reg.instructionPointer) throw new CollegeError("runtime-error", "Unknown register: " + name);
  writeReg(machine, reg, toBigInt(value));
}

// ---------------------------------------------------------------------------
// Memory and region mapping
// ---------------------------------------------------------------------------

function staticRegionsFrom(assembly) {
  const regions = [];
  for (const section of [".text", ".rodata", ".data", ".bss"]) {
    const end = assembly.sectionEnds?.[section];
    if (!end) continue;
    const start = SECTION_BASE[section];
    if (end > start) regions.push({ start, end, kind: section.slice(1), writable: true });
  }
  return regions;
}

function applyInitialMemory(machine, memorySpec) {
  const symbols = machine.assembly.symbols || {};
  const entries = [];
  const pushEntry = (entry) => { if (entry) entries.push(entry); };
  const parseBytes = (value, ctx) => {
    if (value === null || value === undefined) return [];
    if (typeof value === "string") return [...value].map(ch => ch.charCodeAt(0) & 0xff);
    if (Array.isArray(value) || value instanceof Uint8Array) return [...value].map(byte => Number(byte) & 0xff);
    throw asmError("Unsupported initial memory bytes value", ctx);
  };
  const parseValueEntry = (value, defaultSize = 1) => {
    if (Array.isArray(value) || typeof value === "string") return { bytes: parseBytes(value) };
    if (typeof value === "object" && value !== null) {
      if (value.bytes !== undefined) return { bytes: parseBytes(value.bytes) };
      if (value.data !== undefined) return { bytes: parseBytes(value.data) };
      if (value.value !== undefined) {
        const size = value.size ?? defaultSize;
        const v = asUint(toBigInt(value.value), size * 8);
        const bytes = [];
        let x = v;
        for (let i = 0; i < size; i++) { bytes.push(Number(x & 0xffn)); x >>= 8n; }
        return { bytes };
      }
      return { bytes: [] };
    }
    if (typeof value === "number" || typeof value === "bigint" || typeof value === "boolean") {
      return { bytes: [Number(asUint(toBigInt(value), 8))] };
    }
    return { bytes: [] };
  };
  const resolveAddress = (item, ctx) => {
    const symbolsTable = symbols;
    if (item.address !== undefined && item.address !== null) {
      if (typeof item.address === "string" && Object.prototype.hasOwnProperty.call(symbolsTable, item.address)) {
        return toBigInt(symbolsTable[item.address]) + toBigInt(item.offset ?? 0n);
      }
      return toBigInt(item.address) + toBigInt(item.offset ?? 0n);
    }
    if (item.label !== undefined) {
      if (!Object.prototype.hasOwnProperty.call(symbolsTable, item.label)) {
        throw asmError("Unknown memory label in initial state: " + item.label, ctx);
      }
      return toBigInt(symbolsTable[item.label]) + toBigInt(item.offset ?? 0n);
    }
    throw asmError("Initial memory entry needs an address or label", ctx);
  };

  if (Array.isArray(memorySpec)) {
    for (const item of memorySpec) {
      if (!item || typeof item !== "object") continue;
      const address = resolveAddress(item, {});
      const size = item.size ?? 1;
      let bytes;
      if (item.bytes !== undefined || item.data !== undefined) bytes = parseBytes(item.bytes ?? item.data);
      else if (item.value !== undefined) {
        const v = asUint(toBigInt(item.value), size * 8);
        bytes = [];
        let x = v;
        for (let i = 0; i < size; i++) { bytes.push(Number(x & 0xffn)); x >>= 8n; }
      } else if (item.text !== undefined) bytes = parseBytes(String(item.text));
      else bytes = [];
      pushEntry({ address, bytes });
    }
  } else if (memorySpec instanceof Map) {
    for (const [key, value] of memorySpec.entries()) {
      const parsed = parseValueEntry(value);
      pushEntry({ address: toBigInt(key), bytes: parsed.bytes });
    }
  } else if (memorySpec && typeof memorySpec === "object") {
    for (const [key, value] of Object.entries(memorySpec)) {
      const address = Object.prototype.hasOwnProperty.call(symbols, key)
        ? toBigInt(symbols[key]) : toBigInt(key);
      const parsed = parseValueEntry(value);
      pushEntry({ address, bytes: parsed.bytes });
    }
  }

  for (const entry of entries) {
    if (!entry.bytes.length) continue;
    const start = entry.address;
    const end = start + BigInt(entry.bytes.length);
    // Initial state bytes are always mapped for the test, even if the snippet
    // has no matching static section.
    let covered = false;
    for (const region of [...machine.staticRegions, ...machine.initialRegions]) {
      if (start >= region.start && end <= region.end) { covered = true; break; }
    }
    if (!covered) {
      machine.initialRegions.push({ start, end, kind: "initial", writable: true });
    }
    for (let i = 0; i < entry.bytes.length; i++) {
      machine.mem.set(start + BigInt(i), entry.bytes[i] & 0xff);
    }
  }
}

function regionContains(machine, addr, size) {
  if (size <= 0) return true;
  if (addr < 0n) return false;
  const end = addr + BigInt(size);
  if (end <= addr) return false;
  const inRegion = (r) => addr >= r.start && end <= r.end;
  for (const region of machine.staticRegions) if (inRegion(region)) return true;
  if (inRegion(machine.stackRegion)) return true;
  for (const region of machine.initialRegions) if (inRegion(region)) return true;
  if (machine.brk > HEAP_BASE) {
    const heap = { start: HEAP_BASE, end: machine.brk };
    if (inRegion(heap)) return true;
  }
  for (const mapping of machine.mmapMappings) if (inRegion(mapping)) return true;
  return false;
}

function memoryFault(machine, action, addr, size, detail) {
  const inst = machine.currentInst;
  const error = new CollegeError(
    "memory-fault",
    `${action} at ${hex(addr)} (${size} byte${size === 1 ? "" : "s"}) is outside mapped memory`,
    { line: inst?.line ?? null, column: inst?.column ?? null, instruction: inst?.mnemonic ?? null, detail: detail ?? hex(addr) }
  );
  error.address = addr;
  error.size = size;
  return error;
}

function readMemory(machine, addr, size, inst = machine.currentInst) {
  const start = asUint(addr, 64);
  const count = Number(size);
  if (!regionContains(machine, start, count)) throw memoryFault(machine, "Memory read", start, count);
  let value = 0n;
  for (let i = 0; i < count; i++) {
    const byte = machine.mem.get(start + BigInt(i)) ?? 0;
    value |= BigInt(byte & 0xff) << BigInt(i * 8);
  }
  return value;
}

function writeMemory(machine, addr, size, value, inst = machine.currentInst) {
  const start = asUint(addr, 64);
  const count = Number(size);
  if (!regionContains(machine, start, count)) throw memoryFault(machine, "Memory write", start, count);
  let v = asUint(value, count * 8);
  for (let i = 0; i < count; i++) {
    machine.mem.set(start + BigInt(i), Number(v & 0xffn));
    v >>= 8n;
  }
}

function readBytes(machine, addr, count) {
  const start = asUint(addr, 64);
  if (!regionContains(machine, start, count)) return null;
  const out = [];
  for (let i = 0; i < count; i++) out.push(machine.mem.get(start + BigInt(i)) ?? 0);
  return out;
}

function writeBytesChecked(machine, addr, bytes) {
  const start = asUint(addr, 64);
  if (!regionContains(machine, start, bytes.length)) return false;
  for (let i = 0; i < bytes.length; i++) machine.mem.set(start + BigInt(i), bytes[i] & 0xff);
  return true;
}

function readCString(machine, addr, maxLength = 4096) {
  const start = asUint(addr, 64);
  const bytes = [];
  for (let i = 0; i < maxLength; i++) {
    const at = start + BigInt(i);
    if (!regionContains(machine, at, 1)) return null;
    const byte = machine.mem.get(at) ?? 0;
    if (byte === 0) return bytes;
    bytes.push(byte & 0xff);
  }
  return null;
}

// ---------------------------------------------------------------------------
// Effective addresses and operand access
// ---------------------------------------------------------------------------

function effectiveAddress(machine, inst, op) {
  if (op.ripRelative) {
    const target = op.dispAst
      ? evalExpression(op.dispAst, machine.assembly.symbols || {}, { line: inst.line, column: inst.column, instruction: inst.mnemonic })
      : inst.address + BigInt(inst.size);
    return asUint(target, 64);
  }
  let address = op.disp ?? 0n;
  if (op.base) address += machine.r[op.base.code];
  if (op.index) address += machine.r[op.index.code] * BigInt(op.scale || 1);
  return asUint(address, 64);
}

function readOperand(machine, inst, op, width) {
  if (op.kind === "reg") return readReg(machine, op.reg);
  if (op.kind === "mem") return readMemory(machine, effectiveAddress(machine, inst, op), width, inst);
  if (op.kind === "imm") return asUint(op.value ?? 0n, width * 8);
  throw new CollegeError("runtime-error", "Unsupported operand kind: " + op.kind, { line: inst.line, instruction: inst.mnemonic });
}

function writeOperand(machine, inst, op, width, value) {
  if (op.kind === "reg") { writeReg(machine, op.reg, asUint(value, width * 8)); return; }
  if (op.kind === "mem") {
    writeMemory(machine, effectiveAddress(machine, inst, op), width, value, inst);
    return;
  }
  throw new CollegeError("runtime-error", "Cannot write to immediate operand", { line: inst.line, instruction: inst.mnemonic });
}

function stackPush(machine, value, inst) {
  const newRsp = machine.r[4] - 8n;
  if (newRsp < STACK_LIMIT) {
    throw new CollegeError("stack-overflow", "Stack overflow: push crossed the stack guard", {
      line: inst?.line ?? null, column: inst?.column ?? null, instruction: inst?.mnemonic ?? null
    });
  }
  if (newRsp + 8n > STACK_TOP) {
    throw new CollegeError("stack-overflow", "Stack overflow: rsp is outside the mapped stack", {
      line: inst?.line ?? null, column: inst?.column ?? null, instruction: inst?.mnemonic ?? null
    });
  }
  writeMemory(machine, newRsp, 8, value, inst);
  machine.r[4] = newRsp;
  return newRsp;
}

function stackPop(machine, inst) {
  const rsp = machine.r[4];
  if (rsp < STACK_LIMIT || rsp + 8n > STACK_TOP) {
    throw new CollegeError("stack-underflow", "Stack underflow: pop from an empty or invalid stack", {
      line: inst?.line ?? null, column: inst?.column ?? null, instruction: inst?.mnemonic ?? null
    });
  }
  const value = readMemory(machine, rsp, 8, inst);
  machine.r[4] = rsp + 8n;
  return value;
}

// ---------------------------------------------------------------------------
// Machine setup and reset
// ---------------------------------------------------------------------------

function normalizeFaultQueues(faults) {
  const out = { read: [], write: [] };
  if (!faults || typeof faults !== "object") return out;
  for (const name of ["read", "write"]) {
    const list = faults[name];
    if (!Array.isArray(list)) continue;
    for (const entry of list) {
      if (!entry || typeof entry !== "object") continue;
      if (entry.kind === "eintr") out[name].push({ kind: "eintr" });
      else if (entry.kind === "short") {
        const max = Math.max(0, Math.floor(Number(entry.max ?? 0)));
        out[name].push({ kind: "short", max });
      }
    }
  }
  return out;
}

function makeInitialFaultQueues(faults) {
  const normalized = normalizeFaultQueues(faults);
  return {
    read: normalized.read.map(f => ({ ...f })),
    write: normalized.write.map(f => ({ ...f }))
  };
}

function resetSyscallState(machine) {
  const initial = machine.baseInitial;
  let stdinBytes = [];
  let stdinOffset = 0;
  if (initial && initial.stdin !== undefined && initial.stdin !== null) {
    const stdin = initial.stdin;
    if (typeof stdin === "string") stdinBytes = [...stdin].map(ch => ch.charCodeAt(0) & 0xff);
    else if (Array.isArray(stdin) || stdin instanceof Uint8Array) stdinBytes = [...stdin].map(b => Number(b) & 0xff);
    else if (typeof stdin === "object") {
      const raw = stdin.bytes ?? stdin.data ?? stdin.buffer ?? [];
      if (typeof raw === "string") stdinBytes = [...raw].map(ch => ch.charCodeAt(0) & 0xff);
      else if (Array.isArray(raw) || raw instanceof Uint8Array) stdinBytes = [...raw].map(b => Number(b) & 0xff);
      if (stdin.offset !== undefined) stdinOffset = Number(toBigInt(stdin.offset));
    }
  }
  machine.stdin = { bytes: stdinBytes, offset: stdinOffset };
  machine.stdoutBytes = [];
  machine.stderrBytes = [];
  machine.vfs = new Map();
  machine.nextFd = 3;
  machine.filesCatalog = new Map();
  const files = initial?.files;
  const addCatalog = (path, content) => {
    let bytes;
    if (typeof content === "string") bytes = [...content].map(ch => ch.charCodeAt(0) & 0xff);
    else if (Array.isArray(content) || content instanceof Uint8Array) bytes = [...content].map(b => Number(b) & 0xff);
    else if (content && typeof content === "object") {
      const raw = content.content ?? content.bytes ?? content.data ?? "";
      if (typeof raw === "string") bytes = [...raw].map(ch => ch.charCodeAt(0) & 0xff);
      else bytes = [...raw].map(b => Number(b) & 0xff);
    } else bytes = [];
    machine.filesCatalog.set(String(path), bytes);
  };
  if (files instanceof Map) {
    for (const [path, content] of files.entries()) addCatalog(path, content);
  } else if (files && typeof files === "object") {
    for (const [path, content] of Object.entries(files)) addCatalog(path, content);
  }
  machine.brk = HEAP_BASE;
  machine.mmapMappings = [];
  machine.mmapNext = MMAP_BASE;
  machine.sys = {
    events: [],
    warnings: [],
    noProgress: false,
    lastRead: null,
    lastWrite: null
  };
  machine.faultQueues = makeInitialFaultQueues(machine.baseFaults);
}

function buildAssembly(source) {
  try {
    return assembleCollegeSource(source);
  } catch (error) {
    if (error instanceof CollegeError) throw error;
    throw new CollegeError("assembler-error", String(error?.message || error));
  }
}

function applyInitialRegisters(machine) {
  machine.r = new Array(16).fill(0n);
  machine.r[4] = STACK_TOP; // rsp: 16-byte aligned at process entry
  const registers = machine.baseInitial?.registers;
  if (registers && typeof registers === "object") {
    for (const [name, raw] of Object.entries(registers)) {
      const reg = parseRegister(name);
      if (!reg || reg.instructionPointer) continue;
      writeReg(machine, reg, toBigInt(raw));
    }
  }
  if (machine.baseInitial?.rsp !== undefined) machine.r[4] = asUint(toBigInt(machine.baseInitial.rsp), 64);
}

function applyInitialFlags(machine) {
  machine.flags = defaultFlags();
  const flags = machine.baseInitial?.flags;
  if (flags && typeof flags === "object") {
    for (const name of FLAG_NAMES) {
      const key = Object.prototype.hasOwnProperty.call(flags, name) ? name : name.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(flags, key)) machine.flags[name] = !!flags[key];
    }
  }
}

function applyInitialToggle(machine) {
  // Reserved for future options; intentionally empty for now.
}

function resetRuntimeState(machine) {
  const initial = machine.baseInitial;
  applyInitialRegisters(machine);
  applyInitialFlags(machine);
  machine.initialRsp = machine.r[4];

  let initialRip = machine.assembly.entry;
  if (initial?.rip !== undefined && initial.rip !== null) {
    if (typeof initial.rip === "string" && Object.prototype.hasOwnProperty.call(machine.assembly.symbols, initial.rip)) {
      initialRip = toBigInt(machine.assembly.symbols[initial.rip]);
    } else {
      initialRip = toBigInt(initial.rip);
    }
  } else if (initial?.entry !== undefined && initial.entry !== null) {
    if (typeof initial.entry === "string" && Object.prototype.hasOwnProperty.call(machine.assembly.symbols, initial.entry)) {
      initialRip = toBigInt(machine.assembly.symbols[initial.entry]);
    } else {
      initialRip = toBigInt(initial.entry);
    }
  }
  machine.rip = asUint(initialRip, 64);

  // Static section bytes and segments from the assembler.
  machine.mem = new Map();
  const segmentBytes = new Map();
  for (const segment of machine.assembly.segments || []) {
    const key = segment.section;
    if (!segmentBytes.has(key)) segmentBytes.set(key, new Map());
    const bytes = segmentBytes.get(key);
    for (let i = 0; i < segment.bytes.length; i++) {
      const addr = segment.address + BigInt(i);
      const byte = segment.bytes[i] & 0xff;
      if (byte !== 0) bytes.set(addr, byte);
    }
  }
  for (const bytes of segmentBytes.values()) {
    for (const [addr, byte] of bytes.entries()) machine.mem.set(addr, byte);
  }
  // .bss and other zero-initialized space needs no stored bytes (default 0).

  machine.initialRegions = [];
  applyInitialMemory(machine, initial?.memory);
  applyInitialToggle(machine);

  machine.callStack = [];
  machine.abi = {
    callsCount: 0,
    returnsCount: 0,
    violations: [],
    rspAlignmentViolations: [],
    calleeSavedClobbers: [],
    stackImbalances: []
  };
  machine.steps = 0;
  machine.trace = [];
  machine.halted = null;
  machine.exitCode = null;
  machine.error = null;
  machine.currentInst = null;
  machine.lastLookup = null;
  machine.stopReason = null;
  resetSyscallState(machine);
}

function setSyscallFaults(machine, faults) {
  machine.baseFaults = faults ? deepClone(faults) : {};
  machine.faultQueues = makeInitialFaultQueues(machine.baseFaults);
}

export function createCollegeMachine(source, options = {}) {
  if (typeof source !== "string") throw new CollegeError("assembler-error", "Assembly source must be a string");
  if (options.syntax && options.syntax !== "gas-intel") {
    throw new CollegeError("assembler-error", "Unsupported syntax option: " + options.syntax);
  }
  const assembly = buildAssembly(source);
  const machine = {
    source,
    options,
    assembly,
    code: assembly.machineCode,
    machineCode: assembly.machineCode,
    maxSteps: options.maxSteps ?? 200000,
    maxTrace: options.maxTrace ?? 5000
  };
  machine.instructions = assembly.instructions.filter(inst => inst.section === ".text");
  machine.instByAddress = new Map();
  for (const inst of machine.instructions) machine.instByAddress.set(inst.address, inst);
  machine.codeEnd = machine.instructions.reduce(
    (end, inst) => (inst.address + BigInt(inst.size) > end ? inst.address + BigInt(inst.size) : end),
    CODE_BASE
  );
  machine.staticRegions = staticRegionsFrom(assembly);
  machine.stackRegion = { start: STACK_LIMIT, end: STACK_TOP, kind: "stack", writable: true };
  machine.baseInitial = options.initial ? deepClone(options.initial) : {};
  machine.baseFaults = options.syscallFaults ? deepClone(options.syscallFaults) : {};
  resetRuntimeState(machine);
  machine.setSyscallFaults = (faults) => setSyscallFaults(machine, faults);
  return machine;
}

export function resetMachine(machine) {
  resetRuntimeState(machine);
  return machine;
}

// ---------------------------------------------------------------------------
// Execution core
// ---------------------------------------------------------------------------

function recordAbiViolation(machine, violation) {
  machine.abi.violations.push(violation);
  const list = violation.type;
  if (list === "rsp-alignment") machine.abi.rspAlignmentViolations.push(violation);
  if (list === "stack-imbalance") machine.abi.stackImbalances.push(violation);
}

function markCall(machine, inst, target, returnAddress) {
  const rspBefore = machine.r[4];
  if ((rspBefore & 15n) !== 0n) {
    recordAbiViolation(machine, {
      type: "rsp-alignment",
      message: `rsp was not 16-byte aligned before call at line ${inst.line} (rsp=${hex(rspBefore)})`,
      line: inst.line,
      instruction: inst.mnemonic,
      rsp: hex(rspBefore)
    });
  }
  const saved = {};
  for (const code of CALLEE_SAVED_CODES) saved[code] = machine.r[code];
  stackPush(machine, returnAddress, inst);
  machine.callStack.push({
    target,
    returnAddress,
    callerRsp: rspBefore,
    entryRsp: machine.r[4],
    saved,
    line: inst.line
  });
  machine.abi.callsCount++;
}

function finishReturn(machine, inst, retImmediate) {
  const returnAddress = stackPop(machine, inst);
  if (machine.callStack.length) {
    const frame = machine.callStack.pop();
    for (const code of CALLEE_SAVED_CODES) {
      if (machine.r[code] !== frame.saved[code]) {
        const name = GPRS[code];
        if (!machine.abi.calleeSavedClobbers.includes(name)) machine.abi.calleeSavedClobbers.push(name);
        recordAbiViolation(machine, {
          type: "callee-saved-clobber",
          message: `Callee modified callee-saved register ${name} (expected ${hex(frame.saved[code])}, got ${hex(machine.r[code])})`,
          line: inst.line,
          instruction: inst.mnemonic,
          register: name,
          expected: hex(frame.saved[code]),
          actual: hex(machine.r[code])
        });
      }
    }
    if (!retImmediate && machine.r[4] !== frame.callerRsp) {
      recordAbiViolation(machine, {
        type: "stack-imbalance",
        message: `Stack pointer was ${hex(machine.r[4])} on return; expected ${hex(frame.callerRsp)}`,
        line: inst.line,
        instruction: inst.mnemonic,
        expected: hex(frame.callerRsp),
        actual: hex(machine.r[4])
      });
    }
    machine.abi.returnsCount++;
  }
  const adjust = retImmediate ? asUint(inst.operands[0].value ?? 0n, 16) : 0n;
  if (adjust > 0n) {
    const adjusted = machine.r[4] + adjust;
    if (adjusted > STACK_TOP) {
      throw new CollegeError("stack-underflow", "Stack underflow: ret adjustment moved rsp above the stack top", {
        line: inst.line, column: inst.column, instruction: inst.mnemonic
      });
    }
    machine.r[4] = adjusted;
  }
  return asUint(returnAddress, 64);
}

function computeAlu(machine, mnemonic, a, b, bits) {
  const carryIn = machine.flags.CF;
  switch (mnemonic) {
    case "add": return addFlags(machine, a, b, false, bits);
    case "adc": return addFlags(machine, a, b, carryIn, bits);
    case "sub": return subFlags(machine, a, b, false, bits);
    case "sbb": return subFlags(machine, a, b, carryIn, bits);
    case "cmp": subFlags(machine, a, b, false, bits); return null;
    case "and": return setLogicFlags(machine, asUint(a, bits) & asUint(b, bits), bits);
    case "or": return setLogicFlags(machine, asUint(a, bits) | asUint(b, bits), bits);
    case "xor": return setLogicFlags(machine, asUint(a, bits) ^ asUint(b, bits), bits);
    default: throw new CollegeError("runtime-error", "Unsupported ALU operation: " + mnemonic);
  }
}

function writeProductHighLow(machine, width, low, high) {
  if (width === 8) {
    machine.r[0] = asUint(low, 64);
    machine.r[2] = asUint(high, 64);
  } else if (width === 4) {
    writeReg(machine, parseRegister("eax"), asUint(low, 32));
    writeReg(machine, parseRegister("edx"), asUint(high, 32));
  } else if (width === 2) {
    writeReg(machine, parseRegister("ax"), asUint(low, 16));
    writeReg(machine, parseRegister("dx"), asUint(high, 16));
  } else {
    // AX = AH:AL; write AL first then AH so both merge into RAX.
    writeReg(machine, parseRegister("al"), asUint(low, 8));
    writeReg(machine, parseRegister("ah"), asUint(high, 8));
  }
}

function executeMul(machine, operand, width) {
  const bits = width * 8;
  const a = readReg(machine, { code: 0, size: width, highByte: false });
  const product = a * asUint(operand, bits);
  const low = product & maskFor(bits);
  const high = product >> BigInt(bits);
  writeProductHighLow(machine, width, low, high);
  machine.flags.CF = high !== 0n;
  machine.flags.OF = high !== 0n;
}

function executeImulOne(machine, operand, width) {
  const bits = width * 8;
  const a = asInt(readReg(machine, { code: 0, size: width, highByte: false }), bits);
  const b = asInt(operand, bits);
  const product = a * b;
  const low = asUint(product, bits);
  const high = product >> BigInt(bits);
  writeProductHighLow(machine, width, low, high);
  const overflow = !fitsSignedWidth(product, bits);
  machine.flags.CF = overflow;
  machine.flags.OF = overflow;
}

function fitsSignedWidth(value, bits) {
  return value >= -(1n << BigInt(bits - 1)) && value < (1n << BigInt(bits - 1));
}

function executeImulResult(machine, dst, multiplicand, multiplier, width) {
  const bits = width * 8;
  const a = asInt(multiplicand, bits);
  const b = asInt(multiplier, bits);
  const product = a * b;
  const low = asUint(product, bits);
  writeOperand(machine, machine.currentInst, dst, width, low);
  const overflow = !fitsSignedWidth(product, bits);
  machine.flags.CF = overflow;
  machine.flags.OF = overflow;
}

function executeDiv(machine, operand, width, signed) {
  const bits = width * 8;
  let divisor = asUint(operand, bits);
  if (signed) divisor = asInt(divisor, bits);
  if (divisor === 0n) {
    const inst = machine.currentInst;
    throw new CollegeError("divide-error", "Division by zero (#DE)", {
      line: inst?.line ?? null, column: inst?.column ?? null, instruction: inst?.mnemonic ?? null
    });
  }
  let high, low;
  if (width === 8) { high = machine.r[2]; low = machine.r[0]; }
  else if (width === 4) { high = machine.r[2] & 0xffffffffn; low = machine.r[0] & 0xffffffffn; }
  else if (width === 2) { high = machine.r[2] & 0xffffn; low = machine.r[0] & 0xffffn; }
  else { high = (machine.r[0] >> 8n) & 0xffn; low = machine.r[0] & 0xffn; }
  const combined = (high << BigInt(bits)) | low;
  let dividend = combined;
  if (signed) dividend = asInt(combined, bits * 2);
  let quotient, remainder;
  if (signed) {
    const d = divisor;
    quotient = dividend / d;
    remainder = dividend % d;
    if (!fitsSignedWidth(quotient, bits)) {
      const inst = machine.currentInst;
      throw new CollegeError("divide-error", "Signed division overflow (#DE): quotient does not fit in the destination", {
        line: inst?.line ?? null, column: inst?.column ?? null, instruction: inst?.mnemonic ?? null
      });
    }
  } else {
    quotient = dividend / divisor;
    remainder = dividend % divisor;
    if (quotient > maskFor(bits)) {
      const inst = machine.currentInst;
      throw new CollegeError("divide-error", "Unsigned division overflow (#DE): quotient does not fit in the destination", {
        line: inst?.line ?? null, column: inst?.column ?? null, instruction: inst?.mnemonic ?? null
      });
    }
  }
  writeProductHighLow(machine, width, quotient, remainder);
}

function executeShift(machine, inst, width, ext, rawCount) {
  const bits = width * 8;
  const countMask = bits === 64 ? 63n : 31n;
  const count = asUint(rawCount, 64) & countMask;
  if (count === 0n) return;
  const inst0 = inst;
  let value = readOperand(machine, inst, inst.operands[0], width);
  if (ext === 4 || ext === 5 || ext === 7) {
    const signBit = signBitFor(bits);
    const mask = maskFor(bits);
    let result = asUint(value, bits);
    let carry = false;
    const originalMsb = (result & signBit) !== 0n;
    for (let i = 0n; i < count; i++) {
      if (ext === 4) { // shl / sal
        carry = (result & signBit) !== 0n;
        result = (result << 1n) & mask;
      } else if (ext === 5) { // shr
        carry = (result & 1n) !== 0n;
        result >>= 1n;
      } else { // sar
        carry = (result & 1n) !== 0n;
        result = (result >> 1n) | (result & signBit);
      }
    }
    if (count === 1n) {
      if (ext === 4) machine.flags.OF = ((result & signBit) !== 0n) !== carry;
      else if (ext === 5) machine.flags.OF = originalMsb;
      else machine.flags.OF = false;
    }
    machine.flags.CF = carry;
    setSZP(machine, result, bits);
    writeOperand(machine, inst, inst.operands[0], width, result);
  } else if (ext === 0 || ext === 1) {
    const widthBig = BigInt(bits);
    const mod = count % widthBig;
    const mask = maskFor(bits);
    const original = asUint(value, bits);
    let result;
    let carry;
    if (ext === 0) { // rol
      if (mod === 0n) result = original;
      else result = ((original << mod) | (original >> (widthBig - mod))) & mask;
      carry = (result & 1n) !== 0n;
    } else { // ror
      if (mod === 0n) result = original;
      else result = ((original >> mod) | (original << (widthBig - mod))) & mask;
      carry = (result & signBitFor(bits)) !== 0n;
    }
    machine.flags.CF = carry;
    if (count === 1n) {
      if (ext === 0) {
        machine.flags.OF = ((result & signBitFor(bits)) !== 0n) !== carry;
      } else {
        const second = (result & (signBitFor(bits) >> 1n)) !== 0n;
        machine.flags.OF = ((result & signBitFor(bits)) !== 0n) !== second;
      }
    }
    writeOperand(machine, inst, inst.operands[0], width, result);
  }
}

function executeBitTest(machine, inst, width, ext, indexValue) {
  const bits = width * 8;
  const dst = inst.operands[0];
  const index = asUint(indexValue, 64);
  if (dst.kind === "mem") {
    const shiftBits = BigInt(bits === 64 ? 6 : bits === 32 ? 5 : bits === 16 ? 4 : 3);
    const chunkOffset = (index >> shiftBits) * BigInt(width);
    const bitInChunk = index & maskFor(bits === 64 ? 6 : bits === 32 ? 5 : 4);
    const addr = asUint(effectiveAddress(machine, inst, dst) + chunkOffset, 64);
    const value = readMemory(machine, addr, width, inst);
    machine.flags.CF = ((value >> bitInChunk) & 1n) !== 0n;
    if (ext !== 4) {
      let updated = value;
      if (ext === 5) updated |= (1n << bitInChunk);
      else if (ext === 6) updated &= ~(1n << bitInChunk);
      else if (ext === 7) updated ^= (1n << bitInChunk);
      writeMemory(machine, addr, width, updated, inst);
    }
    return;
  }
  const bitIndex = index & maskFor(bits === 64 ? 6 : bits === 32 ? 5 : bits === 16 ? 4 : 3);
  let value = readOperand(machine, inst, dst, width);
  machine.flags.CF = ((value >> bitIndex) & 1n) !== 0n;
  if (ext !== 4) {
    if (ext === 5) value |= (1n << bitIndex);
    else if (ext === 6) value &= ~(1n << bitIndex);
    else if (ext === 7) value ^= (1n << bitIndex);
    writeOperand(machine, inst, dst, width, value);
  }
}

function executeInstruction(machine, inst) {
  const desc = inst.desc;
  const mn = desc.mnemonic;
  const form = desc.form;
  const ops = inst.operands;
  const next = asUint(inst.address + BigInt(inst.size), 64);

  // Prefix condition mnemonics: jcc / setcc / cmovcc.
  if (desc.op === "jcc") {
    return conditionHolds(machine.flags, desc.cc) ? asUint(ops[0].value, 64) : next;
  }
  if (desc.op === "setcc") {
    writeOperand(machine, inst, ops[0], 1, conditionHolds(machine.flags, desc.cc) ? 1n : 0n);
    return next;
  }
  if (desc.op === "cmovcc") {
    if (conditionHolds(machine.flags, desc.cc)) {
      const value = readOperand(machine, inst, ops[1], desc.width);
      writeOperand(machine, inst, ops[0], desc.width, value);
    }
    return next;
  }

  if (mn === "mov" || mn === "movabs") {
    const width = desc.width;
    if (form === "mov_r_imm64" || form === "mov_r_imm") {
      writeOperand(machine, inst, ops[0], width, ops[1].value);
    } else if (form === "mem_imm") {
      if (ops[0].kind === "reg") {
        const value = desc.width === 8 ? asUint(ops[1].value, 64) : asUint(ops[1].value, width * 8);
        writeOperand(machine, inst, ops[0], width, value);
      } else {
        writeOperand(machine, inst, ops[0], width, ops[1].value);
      }
    } else {
      const value = readOperand(machine, inst, ops[1], width);
      writeOperand(machine, inst, ops[0], width, value);
    }
    return next;
  }
  if (mn === "movzx" || mn === "movsx") {
    const raw = readOperand(machine, inst, ops[1], desc.srcWidth);
    const value = mn === "movzx"
      ? asUint(raw, desc.srcWidth * 8)
      : signExtendTo(raw, desc.srcWidth * 8, desc.width * 8);
    writeOperand(machine, inst, ops[0], desc.width, value);
    return next;
  }
  if (mn === "movsxd") {
    const raw = readOperand(machine, inst, ops[1], 4);
    writeOperand(machine, inst, ops[0], desc.width, signExtendTo(raw, 32, desc.width * 8));
    return next;
  }
  if (mn === "lea") {
    const address = effectiveAddress(machine, inst, ops[1]);
    writeOperand(machine, inst, ops[0], desc.width, address);
    return next;
  }
  if (mn === "xchg") {
    const a = readOperand(machine, inst, ops[0], desc.width);
    const b = readOperand(machine, inst, ops[1], desc.width);
    writeOperand(machine, inst, ops[0], desc.width, b);
    writeOperand(machine, inst, ops[1], desc.width, a);
    return next;
  }
  if (mn === "push") {
    let value;
    if (form === "push_reg") value = readOperand(machine, inst, ops[0], 8);
    else if (form === "push_mem") value = readOperand(machine, inst, ops[0], 8);
    else value = asUint(ops[0].value, 64);
    stackPush(machine, value, inst);
    return next;
  }
  if (mn === "pop") {
    const value = stackPop(machine, inst);
    writeOperand(machine, inst, ops[0], 8, value);
    return next;
  }
  if (["add", "adc", "sub", "sbb", "and", "or", "xor", "cmp"].includes(mn)) {
    const width = desc.width;
    const dst = ops[0];
    const src = ops[1];
    const a = readOperand(machine, inst, dst, width);
    const b = src.kind === "imm" ? asUint(src.value, width * 8) : readOperand(machine, inst, src, width);
    const result = computeAlu(machine, mn, a, b, width * 8);
    if (mn !== "cmp") writeOperand(machine, inst, dst, width, result);
    return next;
  }
  if (mn === "test") {
    const width = desc.width;
    const a = readOperand(machine, inst, ops[0], width);
    const b = ops[1].kind === "imm" ? asUint(ops[1].value, width * 8) : readOperand(machine, inst, ops[1], width);
    setLogicFlags(machine, asUint(a, width * 8) & asUint(b, width * 8), width * 8);
    return next;
  }
  if (mn === "inc" || mn === "dec") {
    const width = desc.width;
    const dst = ops[0];
    const old = readOperand(machine, inst, dst, width);
    const bits = width * 8;
    const oldCF = machine.flags.CF;
    const result = mn === "inc" ? addFlags(machine, old, 1n, false, bits) : subFlags(machine, old, 1n, false, bits);
    machine.flags.CF = oldCF;
    writeOperand(machine, inst, dst, width, result);
    return next;
  }
  if (form === "imul2") {
    const left = readOperand(machine, inst, ops[0], desc.width);
    const right = readOperand(machine, inst, ops[1], desc.width);
    executeImulResult(machine, ops[0], left, right, desc.width);
    return next;
  }
  if (form === "imul3") {
    const source = readOperand(machine, inst, ops[1], desc.width);
    executeImulResult(machine, ops[0], source, ops[2].value, desc.width);
    return next;
  }
  if (form === "f6f7") {
    const width = desc.width;
    const operand = readOperand(machine, inst, ops[0], width);
    const ext = desc.ext;
    if (ext === 2) { // not
      writeOperand(machine, inst, ops[0], width, ~operand & maskFor(width * 8));
    } else if (ext === 3) { // neg
      const oldCF = false;
      const result = subFlags(machine, 0n, operand, false, width * 8);
      machine.flags.CF = operand !== 0n;
      writeOperand(machine, inst, ops[0], width, result);
    } else if (ext === 4) { // mul
      executeMul(machine, operand, width);
    } else if (ext === 5) { // imul one-operand
      executeImulOne(machine, operand, width);
    } else if (ext === 6) {
      executeDiv(machine, operand, width, false);
    } else if (ext === 7) {
      executeDiv(machine, operand, width, true);
    } else {
      throw new CollegeError("runtime-error", "Unsupported F6/F7 extension: " + ext);
    }
    return next;
  }
  if (mn === "cqo" || mn === "cdq" || mn === "cwd") {
    if (mn === "cqo") {
      const negative = (machine.r[0] & signBitFor(64)) !== 0n;
      machine.r[2] = negative ? maskFor(64) : 0n;
    } else if (mn === "cdq") {
      const negative = (machine.r[0] & 0x80000000n) !== 0n;
      writeReg(machine, parseRegister("edx"), negative ? 0xffffffffn : 0n);
    } else {
      const negative = (machine.r[0] & 0x8000n) !== 0n;
      writeReg(machine, parseRegister("dx"), negative ? 0xffffn : 0n);
    }
    return next;
  }
  if (desc.op === "shift") {
    let rawCount;
    if (form === "shift_one") rawCount = 1n;
    else if (form === "shift_cl") rawCount = machine.r[1] & 0xffn;
    else rawCount = ops[1].value;
    executeShift(machine, inst, desc.width, desc.ext, rawCount);
    return next;
  }
  if (form === "bt_reg" || form === "bt_imm") {
    const extMap = { bt: 4, bts: 5, btr: 6, btc: 7 };
    const ext = extMap[mn] ?? desc.ext;
    const indexValue = form === "bt_imm" ? ops[1].value : readReg(machine, ops[1].reg);
    executeBitTest(machine, inst, desc.width, ext, indexValue);
    return next;
  }
  if (form === "bsx") {
    const source = readOperand(machine, inst, ops[1], desc.width);
    const bits = desc.width * 8;
    if (source === 0n) {
      machine.flags.ZF = true;
    } else {
      machine.flags.ZF = false;
      let index = 0n;
      if (mn === "bsf") {
        while (((source >> index) & 1n) === 0n) index++;
      } else {
        index = BigInt(bits - 1);
        while (((source >> index) & 1n) === 0n) index--;
      }
      writeOperand(machine, inst, ops[0], desc.width, index);
    }
    return next;
  }
  if (mn === "popcnt") {
    const source = readOperand(machine, inst, ops[1], desc.width);
    let v = asUint(source, desc.width * 8);
    let count = 0n;
    while (v) { count += v & 1n; v >>= 1n; }
    writeOperand(machine, inst, ops[0], desc.width, count);
    machine.flags.ZF = count === 0n;
    machine.flags.CF = false;
    machine.flags.OF = false;
    machine.flags.SF = false;
    machine.flags.AF = false;
    machine.flags.PF = false;
    return next;
  }
  if (mn === "bswap") {
    const raw = readOperand(machine, inst, ops[0], desc.width);
    const bytes = desc.width;
    let swapped = 0n;
    for (let i = 0; i < bytes; i++) {
      swapped |= ((raw >> BigInt(i * 8)) & 0xffn) << BigInt((bytes - 1 - i) * 8);
    }
    writeOperand(machine, inst, ops[0], desc.width, swapped);
    return next;
  }
  if (mn === "jmp") {
    if (form === "jmp_rel") return asUint(ops[0].value, 64);
    return asUint(readOperand(machine, inst, ops[0], 8), 64);
  }
  if (mn === "call") {
    const target = form === "call_rel"
      ? asUint(ops[0].value, 64)
      : asUint(readOperand(machine, inst, ops[0], 8), 64);
    markCall(machine, inst, target, next);
    return target;
  }
  if (mn === "ret") {
    return finishReturn(machine, inst, form === "ret_imm");
  }
  if (mn === "nop") return next;
  if (mn === "leave") {
    machine.r[4] = machine.r[5];
    const value = stackPop(machine, inst);
    machine.r[5] = value;
    return next;
  }
  if (mn === "syscall") {
    handleSyscall(machine, inst, next);
    return next;
  }
  if (mn === "ud2") {
    throw new CollegeError("invalid-opcode", "ud2 raised an invalid opcode fault (#UD)", {
      line: inst.line, column: inst.column, instruction: mn
    });
  }
  if (mn === "hlt") {
    throw new CollegeError("privileged-instruction", "hlt is a privileged instruction and faults in user mode (#GP)", {
      line: inst.line, column: inst.column, instruction: mn
    });
  }
  throw new CollegeError("runtime-error", "Unsupported runtime instruction: " + mn, {
    line: inst.line, column: inst.column, instruction: mn
  });
}

// ---------------------------------------------------------------------------
// Syscall stubs (deterministic Linux x86-64 subset)
// ---------------------------------------------------------------------------

function bytesToText(bytes) {
  if (!bytes || !bytes.length) return "";
  try {
    if (typeof TextDecoder !== "undefined") return new TextDecoder("utf-8", { fatal: false }).decode(Uint8Array.from(bytes));
  } catch {}
  let out = "";
  for (const b of bytes) out += String.fromCharCode(b & 0xff);
  return out;
}

function consumeFault(machine, name) {
  const queue = machine.faultQueues?.[name];
  if (!queue || !queue.length) return null;
  return queue.shift();
}

function syscallEvent(machine, name, result, detail = {}) {
  const entry = { syscall: name, result: String(result), ...detail };
  machine.sys.events.push(entry);
  if (machine.sys.events.length > 200) machine.sys.events.shift();
}

function handleRead(machine, fd, buffer, count, inst) {
  const fault = consumeFault(machine, "read");
  if (fault?.kind === "eintr") {
    syscallEvent(machine, "read", EINTR, { fd: String(fd), count: String(count), fault: "eintr" });
    return EINTR;
  }
  let limit = count;
  let shortEntry = false;
  if (fault?.kind === "short") {
    shortEntry = true;
    const max = BigInt(fault.max);
    if (max < limit) limit = max;
    if (limit <= 0n) {
      syscallEvent(machine, "read", 0n, { fd: String(fd), count: String(count), fault: "short", transferred: "0" });
      return 0n;
    }
  }
  let fdKind = null;
  let available;
  if (fd === 0n) {
    fdKind = "stdin";
    available = BigInt(machine.stdin.bytes.length - machine.stdin.offset);
  } else {
    const entry = machine.vfs.get(Number(fd));
    if (!entry) {
      syscallEvent(machine, "read", EBADF, { fd: String(fd), count: String(count) });
      return EBADF;
    }
    fdKind = "file";
    available = BigInt(entry.bytes.length - entry.offset);
  }
  if (available < 0n) available = 0n;
  const transferred = (limit < available ? limit : available);
  if (transferred <= 0n) {
    machine.sys.lastRead = { fd: String(fd), requested: String(count), transferred: "0", eof: true };
    syscallEvent(machine, "read", 0n, { fd: String(fd), count: String(count), transferred: "0", fault: shortEntry ? "short" : undefined });
    return 0n;
  }
  const n = Number(transferred);
  const startAddr = asUint(buffer, 64);
  if (!regionContains(machine, startAddr, n)) {
    syscallEvent(machine, "read", EFAULT, { fd: String(fd), count: String(count), buffer: hex(startAddr) });
    return EFAULT;
  }
  if (fdKind === "stdin") {
    for (let i = 0; i < n; i++) machine.mem.set(startAddr + BigInt(i), machine.stdin.bytes[machine.stdin.offset + i] & 0xff);
    machine.stdin.offset += n;
  } else {
    const entry = machine.vfs.get(Number(fd));
    for (let i = 0; i < n; i++) machine.mem.set(startAddr + BigInt(i), entry.bytes[entry.offset + i] & 0xff);
    entry.offset += n;
  }
  machine.sys.lastRead = { fd: String(fd), requested: String(count), transferred: String(transferred), eof: false };
  syscallEvent(machine, "read", transferred, { fd: String(fd), count: String(count), transferred: String(transferred), fault: shortEntry ? "short" : undefined });
  return transferred;
}

function handleWrite(machine, fd, buffer, count, inst) {
  const fault = consumeFault(machine, "write");
  if (fault?.kind === "eintr") {
    syscallEvent(machine, "write", EINTR, { fd: String(fd), count: String(count), fault: "eintr" });
    return EINTR;
  }
  let limit = count;
  let shortEntry = false;
  if (fault?.kind === "short") {
    shortEntry = true;
    const max = BigInt(fault.max);
    if (max < limit) limit = max;
  }
  if (count === 0n) {
    syscallEvent(machine, "write", 0n, { fd: String(fd), count: "0" });
    return 0n;
  }
  let target = null;
  if (fd === 1n || fd === 2n) target = fd === 1n ? "stdout" : "stderr";
  else {
    const entry = machine.vfs.get(Number(fd));
    if (!entry) {
      syscallEvent(machine, "write", EBADF, { fd: String(fd), count: String(count) });
      return EBADF;
    }
    target = "file";
  }
  const transferred = limit < count ? limit : count;
  if (transferred <= 0n) {
    // A positive write request that transfers zero bytes is no-progress, not
    // EINTR. Callers must stop and report it instead of retrying forever.
    machine.sys.noProgress = true;
    machine.sys.lastWrite = { fd: String(fd), requested: String(count), transferred: "0", noProgress: true };
    machine.sys.events.push({ syscall: "write", result: "0", fd: String(fd), count: String(count), transferred: "0", noProgress: true, fault: shortEntry ? "short" : undefined });
    return 0n;
  }
  const n = Number(transferred);
  const startAddr = asUint(buffer, 64);
  if (!regionContains(machine, startAddr, n)) {
    syscallEvent(machine, "write", EFAULT, { fd: String(fd), count: String(count), buffer: hex(startAddr) });
    return EFAULT;
  }
  const bytes = [];
  for (let i = 0; i < n; i++) bytes.push(machine.mem.get(startAddr + BigInt(i)) ?? 0);
  if (target === "stdout") machine.stdoutBytes.push(...bytes);
  else if (target === "stderr") machine.stderrBytes.push(...bytes);
  else {
    const entry = machine.vfs.get(Number(fd));
    const needed = entry.offset + n;
    if (entry.bytes.length < needed) {
      while (entry.bytes.length < needed) entry.bytes.push(0);
    }
    for (let i = 0; i < n; i++) entry.bytes[entry.offset + i] = bytes[i];
    entry.offset += n;
  }
  machine.sys.lastWrite = { fd: String(fd), requested: String(count), transferred: String(transferred), noProgress: false };
  syscallEvent(machine, "write", transferred, { fd: String(fd), count: String(count), transferred: String(transferred), fault: shortEntry ? "short" : undefined });
  return transferred;
}

function handleOpenat(machine, dirfd, pathPtr) {
  const rawPath = readCString(machine, pathPtr);
  if (rawPath === null) {
    syscallEvent(machine, "openat", EFAULT, { pathPtr: hex(pathPtr) });
    return EFAULT;
  }
  const path = bytesToText(rawPath);
  const content = machine.filesCatalog.get(path);
  if (!content) {
    syscallEvent(machine, "openat", ENOENT, { path });
    return ENOENT;
  }
  const fd = machine.nextFd++;
  machine.vfs.set(fd, { path, bytes: [...content], offset: 0 });
  syscallEvent(machine, "openat", BigInt(fd), { path });
  return BigInt(fd);
}

function handleClose(machine, fdBig) {
  const fd = Number(fdBig);
  if (fd >= 3) {
    if (!machine.vfs.has(fd)) {
      syscallEvent(machine, "close", EBADF, { fd: String(fdBig) });
      return EBADF;
    }
    machine.vfs.delete(fd);
    syscallEvent(machine, "close", 0n, { fd: String(fdBig) });
    return 0n;
  }
  if (fd === 0 || fd === 1 || fd === 2) {
    syscallEvent(machine, "close", 0n, { fd: String(fdBig) });
    return 0n;
  }
  syscallEvent(machine, "close", EBADF, { fd: String(fdBig) });
  return EBADF;
}

function handleLseek(machine, fdBig, rawOffset, whenceBig) {
  const fd = Number(fdBig);
  const entry = machine.vfs.get(fd);
  if (!entry) {
    syscallEvent(machine, "lseek", EINVAL, { fd: String(fdBig) });
    return EINVAL;
  }
  const offset = asInt(rawOffset, 64);
  const whence = Number(asUint(whenceBig, 64));
  let base;
  if (whence === 0) base = 0n;
  else if (whence === 1) base = BigInt(entry.offset);
  else if (whence === 2) base = BigInt(entry.bytes.length);
  else {
    syscallEvent(machine, "lseek", EINVAL, { fd: String(fdBig) });
    return EINVAL;
  }
  const nextOffset = base + offset;
  if (nextOffset < 0n || nextOffset > BigInt(Number.MAX_SAFE_INTEGER)) {
    syscallEvent(machine, "lseek", EINVAL, { fd: String(fdBig) });
    return EINVAL;
  }
  entry.offset = Number(nextOffset);
  syscallEvent(machine, "lseek", nextOffset, { fd: String(fdBig) });
  return nextOffset;
}

function handleBrk(machine, newBreak) {
  if (newBreak !== 0n && newBreak >= HEAP_BASE && newBreak <= HEAP_LIMIT) {
    if (newBreak < machine.brk) {
      for (const addr of [...machine.mem.keys()]) {
        if (addr >= newBreak) machine.mem.delete(addr);
      }
    }
    machine.brk = newBreak;
  }
  syscallEvent(machine, "brk", machine.brk);
  return machine.brk;
}

function handleMmap(machine, lengthBig) {
  if (lengthBig <= 0n) {
    syscallEvent(machine, "mmap", ENOMEM);
    return ENOMEM;
  }
  const aligned = ((lengthBig + PAGE - 1n) / PAGE) * PAGE;
  if (aligned > MMAP_LIMIT - MMAP_BASE) {
    syscallEvent(machine, "mmap", ENOMEM);
    return ENOMEM;
  }
  const start = machine.mmapNext;
  const end = start + aligned;
  if (end > MMAP_LIMIT) {
    syscallEvent(machine, "mmap", ENOMEM);
    return ENOMEM;
  }
  machine.mmapMappings.push({ start, end });
  machine.mmapNext = end;
  syscallEvent(machine, "mmap", start, { length: String(aligned) });
  return start;
}

function handleMunmap(machine, addrBig, lengthBig) {
  const addr = asUint(addrBig, 64);
  if (lengthBig <= 0n) {
    syscallEvent(machine, "munmap", EINVAL);
    return EINVAL;
  }
  const aligned = ((lengthBig + PAGE - 1n) / PAGE) * PAGE;
  const end = addr + aligned;
  const index = machine.mmapMappings.findIndex(m => addr >= m.start && end <= m.end);
  if (index < 0) {
    syscallEvent(machine, "munmap", EINVAL, { address: hex(addr) });
    return EINVAL;
  }
  const mapping = machine.mmapMappings[index];
  if (mapping.start === addr && mapping.end === end) {
    machine.mmapMappings.splice(index, 1);
  } else if (mapping.start === addr) {
    mapping.start = end;
  } else if (mapping.end === end) {
    mapping.end = addr;
  } else {
    machine.mmapMappings.splice(index, 1,
      { start: mapping.start, end: addr },
      { start: end, end: mapping.end });
  }
  for (const key of [...machine.mem.keys()]) {
    if (key >= addr && key < end) machine.mem.delete(key);
  }
  syscallEvent(machine, "munmap", 0n, { address: hex(addr), length: String(aligned) });
  return 0n;
}

function handleSyscall(machine, inst, nextRip) {
  // Linux x86-64 syscall clobbers rcx (return RIP) and r11 (rflags).
  machine.r[1] = nextRip;
  machine.r[11] = flagsToRflags(machine.flags);
  const number = asUint(machine.r[0], 64);
  const arg = (code) => asUint(machine.r[code], 64);
  let result = 0n;
  if (number === 0n) {
    result = handleRead(machine, arg(7), arg(6), arg(2), inst);
  } else if (number === 1n) {
    result = handleWrite(machine, arg(7), arg(6), arg(2), inst);
  } else if (number === 257n) {
    result = handleOpenat(machine, arg(7), arg(6));
  } else if (number === 3n) {
    result = handleClose(machine, arg(7));
  } else if (number === 8n) {
    result = handleLseek(machine, arg(7), arg(6), arg(2));
  } else if (number === 12n) {
    result = handleBrk(machine, arg(7));
  } else if (number === 9n) {
    result = handleMmap(machine, arg(6));
  } else if (number === 11n) {
    result = handleMunmap(machine, arg(7), arg(6));
  } else if (number === 60n) {
    machine.halted = "exit";
    machine.exitCode = Number(arg(7) & 0xffn);
    machine.stopReason = "exit";
    syscallEvent(machine, "exit", BigInt(machine.exitCode));
    machine.r[0] = 0n;
    return;
  } else {
    result = ENOSYS;
    const warning = {
      type: "unsupported-syscall",
      number: String(number),
      message: `Unsupported syscall ${number} returned -ENOSYS`
    };
    machine.sys.warnings.push(warning);
    syscallEvent(machine, "unsupported", -38n, { number: String(number) });
  }
  machine.r[0] = asUint(result, 64);
}

// ---------------------------------------------------------------------------
// Public stepping/running/snapshot API
// ---------------------------------------------------------------------------

export function step(machine) {
  if (machine.halted) {
    return { done: true, executed: false, halted: machine.halted, error: machine.error || null };
  }
  const address = asUint(machine.rip, 64);
  const inst = machine.instByAddress.get(address);
  if (!inst) {
    if (address === machine.codeEnd) {
      machine.halted = "end";
      machine.stopReason = "end-of-code";
      return { done: true, executed: false, halted: "end" };
    }
    const error = new CollegeError("memory-fault", `No instruction at address ${hex(address)} (instruction fetch fault)`, {
      detail: hex(address)
    });
    error.address = address;
    machine.error = error;
    machine.halted = "error";
    return { done: true, executed: false, halted: "error", error };
  }
  machine.steps++;
  machine.currentInst = inst;
  const beforeRegisters = machine.r.slice();
  const beforeFlags = { ...machine.flags };
  const beforeRip = machine.rip;
  let nextRip;
  let failed = null;
  try {
    nextRip = executeInstruction(machine, inst);
    if (!machine.halted) machine.rip = asUint(nextRip, 64);
    else machine.rip = asUint(nextRip, 64);
  } catch (error) {
    failed = error instanceof CollegeError
      ? error
      : new CollegeError("runtime-error", String(error?.message || error), {
          line: inst.line, column: inst.column, instruction: inst.mnemonic
        });
    if (failed.line === null || failed.line === undefined) failed.line = inst.line;
    machine.error = failed;
    machine.halted = "error";
  }
  const changedRegisters = [];
  for (let i = 0; i < 16; i++) {
    if (machine.r[i] !== beforeRegisters[i]) changedRegisters.push(GPRS[i]);
  }
  const changedFlags = FLAG_NAMES.filter(name => machine.flags[name] !== beforeFlags[name]);
  const entry = {
    step: machine.steps,
    line: inst.line,
    column: inst.column,
    address: hex(inst.address),
    mnemonic: inst.mnemonic,
    text: inst.source,
    ripBefore: hex(beforeRip),
    ripAfter: hex(machine.rip),
    changedRegisters,
    changedFlags,
    error: failed ? failed.kind : null
  };
  machine.trace.push(entry);
  if (machine.trace.length > machine.maxTrace) machine.trace.shift();
  if (failed) return { done: true, executed: true, halted: "error", error: failed, entry };
  if (machine.halted) return { done: true, executed: true, halted: machine.halted, entry, error: null };
  return { done: false, executed: true, entry };
}

export function run(machine, { maxSteps } = {}) {
  const limit = maxSteps ?? machine.maxSteps ?? 200000;
  const startSteps = machine.steps;
  if (machine.halted) {
    return { stopped: machine.halted, steps: 0, error: machine.error || null };
  }
  while (!machine.halted) {
    if (machine.steps - startSteps >= limit) {
      const error = new CollegeError("step-limit", `Execution exceeded the step limit (${limit} steps)`, {
        line: machine.currentInst?.line ?? null,
        column: machine.currentInst?.column ?? null,
        instruction: machine.currentInst?.mnemonic ?? null
      });
      machine.error = error;
      machine.halted = "step-limit";
      machine.stopReason = "step-limit";
      return { stopped: "step-limit", steps: machine.steps - startSteps, error: { kind: "step-limit", message: error.message, line: error.line, column: error.column, instruction: error.instruction } };
    }
    const result = step(machine);
    if (result.done) break;
  }
  const steps = machine.steps - startSteps;
  const error = machine.error;
  return {
    stopped: machine.halted,
    steps,
    error: error ? (error.diagnostic || { kind: error.kind, message: error.message }) : null
  };
}

function memorySnapshot(machine) {
  const entries = [];
  const keys = [...machine.mem.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  let current = null;
  for (const key of keys) {
    const byte = machine.mem.get(key) & 0xff;
    if (current && key === current.next) {
      current.bytes.push(byte);
      current.next += 1n;
    } else {
      current = { start: key, next: key + 1n, bytes: [byte] };
      entries.push(current);
    }
  }
  return entries.map(entry => ({ address: hex(entry.start), bytes: entry.bytes }));
}

export function snapshot(machine) {
  const registers = {};
  for (let i = 0; i < 16; i++) registers[GPRS[i]] = hex(machine.r[i]);
  const flags = {};
  for (const name of FLAG_NAMES) flags[name] = !!machine.flags[name];
  const error = machine.error
    ? (machine.error.diagnostic || { kind: machine.error.kind, message: machine.error.message })
    : null;
  return {
    registers,
    rip: hex(machine.rip),
    rsp: hex(machine.r[4]),
    flags,
    memory: memorySnapshot(machine),
    halted: machine.halted,
    exitCode: machine.exitCode,
    steps: machine.steps,
    error,
    abi: {
      callDepth: machine.callStack.length,
      calls: machine.abi.callsCount,
      returns: machine.abi.returnsCount,
      stackBalanced: machine.r[4] === machine.initialRsp,
      rspAlignmentViolations: machine.abi.rspAlignmentViolations.map(v => ({ ...v })),
      calleeSavedClobbers: [...machine.abi.calleeSavedClobbers],
      stackImbalances: machine.abi.stackImbalances.map(v => ({ ...v })),
      violations: machine.abi.violations.map(v => ({ ...v })),
      ok: machine.abi.violations.length === 0
    },
    syscalls: {
      stdout: bytesToText(machine.stdoutBytes),
      stderr: bytesToText(machine.stderrBytes),
      exitCode: machine.exitCode,
      events: machine.sys.events.map(e => ({ ...e })),
      warnings: machine.sys.warnings.map(w => ({ ...w })),
      noProgress: machine.sys.noProgress,
      lastRead: machine.sys.lastRead ? { ...machine.sys.lastRead } : null,
      lastWrite: machine.sys.lastWrite ? { ...machine.sys.lastWrite } : null,
      openFiles: [...machine.vfs.entries()].map(([fd, entry]) => ({
        fd, path: entry.path, offset: entry.offset, size: entry.bytes.length
      })),
      stdinOffset: machine.stdin.offset
    },
    brk: hex(machine.brk),
    trace: machine.trace.slice(-200).map(entry => ({ ...entry }))
  };
}

export function getStdout(machine) { return bytesToText(machine.stdoutBytes); }
export function getStderr(machine) { return bytesToText(machine.stderrBytes); }
export function getTrace(machine) { return machine.trace.slice(); }
export function getMachineFlags(machine) {
  const flags = {};
  for (const name of FLAG_NAMES) flags[name] = !!machine.flags[name];
  return flags;
}
export function readMachineMemory(machine, address, size) {
  const addr = toBigInt(address);
  const bytes = readBytes(machine, addr, Number(size));
  if (bytes === null) throw memoryFault(machine, "Memory read", addr, Number(size));
  return bytes;
}
export function toHex(value, pad = 0) { return hex(value, pad); }
export function toSigned(value, bits = 64) { return signedValue(toBigInt(value), bits); }
export function formatBytes(bytes) {
  return [...bytes].map(b => (b & 0xff).toString(16).padStart(2, "0")).join(" ");
}
export function stateOf(machine) { return snapshot(machine); }
