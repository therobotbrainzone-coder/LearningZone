// Shared ISA metadata, operand parsing, and expression support for the
// college x86-64 teaching simulator. Kept dependency-free and separate from
// the frozen intro simulator.

export const CODE_BASE = 0x401000n;
export const RODATA_BASE = 0x402000n;
export const DATA_BASE = 0x404000n;
export const BSS_BASE = 0x405000n;
export const BSS_LIMIT = 0x505000n;
export const STACK_TOP = 0x00007fffffffe000n;
export const STACK_SIZE = 0x1000n;
export const STACK_LIMIT = STACK_TOP - STACK_SIZE;
export const HEAP_BASE = 0x0000000000600000n;
export const HEAP_LIMIT = HEAP_BASE + 0x100000n;
export const MMAP_BASE = 0x00007f0000000000n;
export const MMAP_LIMIT = MMAP_BASE + 0x10000000n;
export const RED_ZONE = 128n;

export const SECTION_BASE = {
  ".text": CODE_BASE,
  ".rodata": RODATA_BASE,
  ".data": DATA_BASE,
  ".bss": BSS_BASE
};

// Encoding order for r0..r15 in ModR/M and opcode low bits.
export const GPRS = [
  "rax", "rcx", "rdx", "rbx", "rsp", "rbp", "rsi", "rdi",
  "r8", "r9", "r10", "r11", "r12", "r13", "r14", "r15"
];

// Reader-friendly order used in the UI and summaries.
export const GPR_DISPLAY = [
  "rax", "rbx", "rcx", "rdx", "rsi", "rdi", "rbp", "rsp",
  "r8", "r9", "r10", "r11", "r12", "r13", "r14", "r15"
];

const REG_INFO = Object.create(null);
function addReg(name, full, code, size, highByte = false, needsRex = false) {
  REG_INFO[name] = { name, full, code, size, highByte, needsRex };
}
const low32 = ["eax", "ecx", "edx", "ebx", "esp", "ebp", "esi", "edi"];
const low16 = ["ax", "cx", "dx", "bx", "sp", "bp", "si", "di"];
const low8 = ["al", "cl", "dl", "bl"];
const high8 = ["ah", "ch", "dh", "bh"];
GPRS.forEach((name, code) => {
  addReg(name, name, code, 8, false, code >= 8);
  if (code < 8) {
    addReg(low32[code], name, code, 4);
    addReg(low16[code], name, code, 2);
  } else {
    addReg("r" + code + "d", name, code, 4, false, true);
    addReg("r" + code + "w", name, code, 2, false, true);
  }
  if (code < 4) addReg(low8[code], name, code, 1);
  if (code >= 4 && code < 8) addReg(["spl", "bpl", "sil", "dil"][code - 4], name, code, 1, false, true);
  if (code >= 4 && code < 8) addReg(high8[code - 4], name, code, 1, true, false);
  if (code >= 8) addReg("r" + code + "b", name, code, 1, false, true);
});

export function parseRegister(text) {
  if (typeof text !== "string") return null;
  const key = text.trim().toLowerCase();
  if (key === "rip") return { name: "rip", full: "rip", code: null, size: 8, highByte: false, needsRex: false, instructionPointer: true };
  return REG_INFO[key] || null;
}

export function isRegisterName(text) {
  return !!parseRegister(text);
}

export const SIZE_BYTES = { byte: 1, word: 2, dword: 4, qword: 8 };
export const SIZE_NAMES = { 1: "byte", 2: "word", 4: "dword", 8: "qword" };

export class CollegeError extends Error {
  constructor(kind, message, info = {}) {
    super(message);
    this.name = "CollegeError";
    this.kind = kind;
    this.line = info.line ?? null;
    this.column = info.column ?? null;
    this.instruction = info.instruction ?? null;
    this.detail = info.detail ?? null;
    this.diagnostic = {
      kind,
      message,
      line: this.line,
      column: this.column,
      instruction: this.instruction
    };
    if (this.detail) this.diagnostic.detail = this.detail;
  }
}

export function asmError(message, ctx = {}) {
  return new CollegeError("assembler-error", message, ctx);
}

// ---------------------------------------------------------------------------
// Condition codes (the ten comparison families taught in Unit 4)
// ---------------------------------------------------------------------------

export const CONDITIONS = {
  e: { name: "e", code: 4 },
  z: { name: "e", code: 4 },
  ne: { name: "ne", code: 5 },
  nz: { name: "ne", code: 5 },
  g: { name: "g", code: 15 },
  nle: { name: "g", code: 15 },
  ge: { name: "ge", code: 13 },
  nl: { name: "ge", code: 13 },
  l: { name: "l", code: 12 },
  nge: { name: "l", code: 12 },
  le: { name: "le", code: 14 },
  ng: { name: "le", code: 14 },
  a: { name: "a", code: 7 },
  nbe: { name: "a", code: 7 },
  ae: { name: "ae", code: 3 },
  nb: { name: "ae", code: 3 },
  nc: { name: "ae", code: 3 },
  b: { name: "b", code: 2 },
  nae: { name: "b", code: 2 },
  c: { name: "b", code: 2 },
  be: { name: "be", code: 6 },
  na: { name: "be", code: 6 }
};

export function conditionHolds(flags, cc) {
  const cf = !!flags.CF, zf = !!flags.ZF, sf = !!flags.SF, of = !!flags.OF;
  switch (cc) {
    case "e": return zf;
    case "ne": return !zf;
    case "b": return cf;
    case "ae": return !cf;
    case "be": return cf || zf;
    case "a": return !cf && !zf;
    case "l": return sf !== of;
    case "ge": return sf === of;
    case "le": return zf || sf !== of;
    case "g": return !zf && sf === of;
    default: throw new CollegeError("runtime-error", "Unsupported condition code: " + cc);
  }
}

// ---------------------------------------------------------------------------
// Expression parser/evaluator
// ---------------------------------------------------------------------------

function tokenizeExpression(text, ctx) {
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9]/.test(ch)) {
      let j = i;
      if (ch === "0" && (text[i + 1] === "x" || text[i + 1] === "X" || text[i + 1] === "b" || text[i + 1] === "B")) {
        j += 2;
        while (j < text.length && /[0-9a-fA-F_]/.test(text[j])) j++;
      } else {
        while (j < text.length && /[0-9_]/.test(text[j])) j++;
      }
      tokens.push({ type: "num", text: text.slice(i, j), pos: i });
      i = j;
      continue;
    }
    if (/[A-Za-z_.$]/.test(ch)) {
      let j = i + 1;
      while (j < text.length && /[A-Za-z0-9_.$]/.test(text[j])) j++;
      tokens.push({ type: "id", text: text.slice(i, j), pos: i });
      i = j;
      continue;
    }
    const two = text.slice(i, i + 2);
    if (["<<", ">>"].includes(two)) { tokens.push({ type: "op", text: two, pos: i }); i += 2; continue; }
    if ("+-*/%&|^~()".includes(ch)) { tokens.push({ type: "op", text: ch, pos: i }); i++; continue; }
    throw asmError("Unexpected character in expression: '" + ch + "'", ctx);
  }
  tokens.push({ type: "eof", text: "", pos: text.length });
  return tokens;
}

function parseNumberToken(text, ctx) {
  const clean = text.replace(/_/g, "");
  try {
    if (/^0[xX][0-9a-fA-F]+$/.test(clean)) return BigInt(clean);
    if (/^0[bB][01]+$/.test(clean)) return BigInt(clean);
    if (/^[0-9]+$/.test(clean)) return BigInt(clean);
  } catch {}
  throw asmError("Invalid numeric literal: " + text, ctx);
}

export function parseExpression(text, ctx = {}) {
  const tokens = tokenizeExpression(String(text), ctx);
  let at = 0;
  const peek = () => tokens[at];
  const take = () => tokens[at++];
  function primary() {
    const tok = take();
    if (tok.type === "num") return { kind: "num", value: parseNumberToken(tok.text, ctx) };
    if (tok.type === "id") return { kind: "sym", name: tok.text };
    if (tok.type === "op" && tok.text === "(") {
      const expr = parseOr();
      const close = take();
      if (close.type !== "op" || close.text !== ")") throw asmError("Missing ')' in expression", ctx);
      return expr;
    }
    if (tok.type === "op" && (tok.text === "+" || tok.text === "-" || tok.text === "~")) {
      return { kind: "un", op: tok.text, arg: primary() };
    }
    throw asmError("Expected expression near '" + tok.text + "'", ctx);
  }
  const binary = (sub, ops) => () => {
    let left = sub();
    while (peek().type === "op" && ops.includes(peek().text)) {
      const op = take().text;
      const right = sub();
      left = { kind: "bin", op, left, right };
    }
    return left;
  };
  const parseMul = binary(primary, ["*", "/", "%"]);
  const parseAdd = binary(parseMul, ["+", "-"]);
  const parseShift = binary(parseAdd, ["<<", ">>"]);
  const parseAnd = binary(parseShift, ["&"]);
  const parseXor = binary(parseAnd, ["^"]);
  const parseOr = binary(parseXor, ["|"]);
  const ast = parseOr();
  if (peek().type !== "eof") throw asmError("Unexpected token in expression: '" + peek().text + "'", ctx);
  return ast;
}

export function evalExpression(ast, symbols, ctx = {}) {
  if (!ast) throw asmError("Missing expression", ctx);
  if (ast.kind === "num") return ast.value;
  if (ast.kind === "sym") {
    if (Object.prototype.hasOwnProperty.call(symbols, ast.name)) return BigInt(symbols[ast.name]);
    throw asmError("Unknown symbol or label: " + ast.name, ctx);
  }
  if (ast.kind === "un") {
    const a = evalExpression(ast.arg, symbols, ctx);
    if (ast.op === "+") return a;
    if (ast.op === "-") return -a;
    return ~a;
  }
  if (ast.kind === "bin") {
    const a = evalExpression(ast.left, symbols, ctx);
    const b = evalExpression(ast.right, symbols, ctx);
    switch (ast.op) {
      case "+": return a + b;
      case "-": return a - b;
      case "*": return a * b;
      case "/":
        if (b === 0n) throw asmError("Division by zero in expression", ctx);
        return a / b;
      case "%":
        if (b === 0n) throw asmError("Division by zero in expression", ctx);
        return a % b;
      case "<<": return a << b;
      case ">>": return a >> b;
      case "&": return a & b;
      case "|": return a | b;
      case "^": return a ^ b;
      default: throw asmError("Unsupported operator in expression: " + ast.op, ctx);
    }
  }
  throw asmError("Invalid expression", ctx);
}

// ---------------------------------------------------------------------------
// Operand parsing
// ---------------------------------------------------------------------------

function splitAddressTerms(inner, ctx) {
  const terms = [];
  let sign = 1n;
  let start = 0;
  let depth = 0;
  const push = (end, nextSign) => {
    const text = inner.slice(start, end).trim();
    if (!text) throw asmError("Empty term in memory operand", ctx);
    terms.push({ sign, text });
    sign = nextSign;
    start = end + 1;
  };
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    if (depth < 0) throw asmError("Unbalanced ')' in memory operand", ctx);
    if (depth === 0 && (ch === "+" || ch === "-") && i > 0) {
      const prev = inner.slice(0, i).trimEnd().slice(-1);
      if (prev && !"+-*/%&|^~(".includes(prev)) {
        push(i, ch === "+" ? 1n : -1n);
      }
    }
  }
  if (depth !== 0) throw asmError("Unbalanced '(' in memory operand", ctx);
  const last = inner.slice(start).trim();
  if (!last) throw asmError("Memory operand cannot end with +/-", ctx);
  terms.push({ sign, text: last });
  return terms;
}

function parseAddressTerm(text, scale, sign, ctx) {
  // Register term forms: reg, reg*scale, scale*reg (parentheses allowed around one term).
  let clean = text.trim();
  while (clean.startsWith("(") && clean.endsWith(")")) {
    let depth = 0, wraps = true;
    for (let i = 0; i < clean.length; i++) {
      if (clean[i] === "(") depth++;
      else if (clean[i] === ")") depth--;
      if (depth === 0 && i < clean.length - 1) { wraps = false; break; }
    }
    if (!wraps) break;
    clean = clean.slice(1, -1).trim();
  }
  let regText = null;
  let termScale = scale;
  let m = clean.match(/^([A-Za-z][A-Za-z0-9]*)\s*(?:\*\s*(\d+))?$/);
  if (m && parseRegister(m[1])) {
    regText = m[1];
    if (m[2] !== undefined) termScale = Number(m[2]);
  } else if ((m = clean.match(/^(\d+)\s*\*\s*([A-Za-z][A-Za-z0-9]*)$/)) && parseRegister(m[2])) {
    regText = m[2];
    termScale = Number(m[1]);
  }
  if (!regText) {
    return { kind: "disp", ast: parseExpression(clean, ctx), sign };
  }
  const reg = parseRegister(regText);
  if (reg.instructionPointer) {
    if (termScale !== 1) throw asmError("RIP cannot be scaled in an address", ctx);
    if (sign !== 1n) throw asmError("RIP cannot have a negative coefficient in an address", ctx);
    return { kind: "reg", reg, scale: 1, sign };
  }
  if (sign !== 1n) throw asmError("Registers cannot be subtracted in an address: " + regText, ctx);
  if (reg.size !== 8) throw asmError("Address registers must be 64-bit in this simulator: " + regText, ctx);
  if (![1, 2, 4, 8].includes(termScale)) throw asmError("Address scale must be 1, 2, 4, or 8", ctx);
  return { kind: "reg", reg, scale: termScale, sign };
}

export function parseOperand(text, ctx = {}) {
  let raw = String(text).trim();
  if (!raw) throw asmError("Empty operand", ctx);
  if (raw.startsWith("%")) throw asmError("AT&T register prefix '%' is not supported here; use GAS Intel syntax (.intel_syntax noprefix)", ctx);
  if (raw.startsWith("$")) throw asmError("AT&T immediate prefix '$' is not supported here; use GAS Intel syntax (.intel_syntax noprefix)", ctx);
  let explicitSize = null;
  const sizeMatch = raw.match(/^(byte|word|dword|qword)\s+ptr\s+(.+)$/i);
  if (sizeMatch) {
    explicitSize = SIZE_BYTES[sizeMatch[1].toLowerCase()];
    raw = sizeMatch[2].trim();
  }
  const directReg = parseRegister(raw);
  if (directReg) {
    if (explicitSize !== null && !directReg.instructionPointer) {
      // Let the instruction validator catch mismatches; keeping explicit size is useful for diagnostics.
      return { kind: "reg", reg: directReg, explicitSize };
    }
    return { kind: "reg", reg: directReg, explicitSize };
  }
  if (raw.startsWith("[")) {
    if (!raw.endsWith("]")) throw asmError("Memory operand is missing closing ']'", ctx);
    const inner = raw.slice(1, -1).trim();
    if (!inner) throw asmError("Empty memory operand", ctx);
    const terms = splitAddressTerms(inner, ctx);
    let base = null, index = null, scale = 1, rip = false;
    const dispParts = [];
    for (const term of terms) {
      const parsed = parseAddressTerm(term.text, 1, term.sign, ctx);
      if (parsed.kind === "disp") {
        dispParts.push(parsed);
      } else if (parsed.reg.instructionPointer) {
        if (rip) throw asmError("Only one RIP term is allowed in an address", ctx);
        rip = true;
        base = parsed.reg;
      } else if (!base && parsed.scale === 1) {
        base = parsed.reg;
      } else if (!index) {
        if (parsed.reg.code === 4) throw asmError("rsp cannot be used as an index register", ctx);
        index = parsed.reg;
        scale = parsed.scale;
      } else if (!base && parsed.scale === 1) {
        base = parsed.reg;
      } else {
        throw asmError("Too many registers in one memory operand", ctx);
      }
    }
    if (rip && (index || (base && base.code !== null))) {
      throw asmError("RIP-relative addressing cannot combine with base or index registers", ctx);
    }
    let dispAst = null;
    for (const part of dispParts) {
      const term = part.sign === 1n ? part.ast : { kind: "un", op: "-", arg: part.ast };
      dispAst = dispAst ? { kind: "bin", op: "+", left: dispAst, right: term } : term;
    }
    if (!base && !index && !dispAst) throw asmError("Memory operand has no address", ctx);
    return {
      kind: "mem",
      size: explicitSize,
      base: base && base.code !== null ? base : null,
      index,
      scale: index ? scale : 1,
      ripRelative: rip,
      dispAst,
      raw: inner
    };
  }
  if (explicitSize !== null) throw asmError("Size prefix requires a memory operand", ctx);
  return { kind: "imm", ast: parseExpression(raw, ctx), text: raw };
}

export function splitOperands(text, ctx = {}) {
  const result = [];
  let start = 0, depth = 0, quote = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === "\\") i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === "\"") { quote = ch; continue; }
    if (ch === "[" || ch === "(") depth++;
    else if (ch === "]" || ch === ")") depth--;
    else if (ch === "," && depth === 0) {
      result.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  if (depth !== 0) throw asmError("Unbalanced brackets in operand list", ctx);
  const tail = text.slice(start).trim();
  if (tail || result.length) result.push(tail);
  if (result.some(part => !part)) throw asmError("Empty operand in operand list", ctx);
  return result;
}

export function decodeStringLiteral(raw, ctx = {}) {
  const text = raw.trim();
  const quote = text[0];
  if ((quote !== "\"" && quote !== "'") || text[text.length - 1] !== quote) {
    throw asmError("Expected a quoted string literal", ctx);
  }
  const out = [];
  for (let i = 1; i < text.length - 1; i++) {
    let ch = text[i];
    if (ch !== "\\") { out.push(ch.charCodeAt(0) & 0xff); continue; }
    i++;
    if (i >= text.length - 1) throw asmError("Unterminated escape in string literal", ctx);
    const esc = text[i];
    const simple = { n: 10, r: 13, t: 9, b: 8, f: 12, v: 11, a: 7, "\\": 92, "\"": 34, "'": 39, "0": 0 };
    if (Object.prototype.hasOwnProperty.call(simple, esc)) { out.push(simple[esc]); continue; }
    if (esc === "x") {
      let hex = "";
      while (i + 1 < text.length - 1 && /[0-9a-fA-F]/.test(text[i + 1]) && hex.length < 2) hex += text[++i];
      if (!hex) throw asmError("Invalid \\x escape in string literal", ctx);
      out.push(parseInt(hex, 16));
      continue;
    }
    if (/[0-7]/.test(esc)) {
      let oct = esc;
      while (i + 1 < text.length - 1 && /[0-7]/.test(text[i + 1]) && oct.length < 3) oct += text[++i];
      out.push(parseInt(oct, 8) & 0xff);
      continue;
    }
    throw asmError("Unsupported string escape: \\" + esc, ctx);
  }
  return out;
}

export function normalizeInt(value, bits) {
  return BigInt.asUintN(bits, BigInt(value));
}

export function signedValue(value, bits) {
  return BigInt.asIntN(bits, BigInt(value));
}

export function fitsSigned(value, bits) {
  const v = BigInt(value);
  const min = -(1n << BigInt(bits - 1));
  const max = (1n << BigInt(bits - 1)) - 1n;
  return v >= min && v <= max;
}

export function fitsUnsigned(value, bits) {
  const v = BigInt(value);
  return v >= 0n && v < (1n << BigInt(bits));
}
