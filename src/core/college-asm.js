// GAS Intel-syntax parser and assembler for the college x86-64 teaching
// simulator. Supports the bounded Tier 1 instruction/directive subset and
// emits teaching machine code plus section metadata.

import {
  CODE_BASE, RODATA_BASE, DATA_BASE, BSS_BASE, SECTION_BASE, CollegeError,
  asmError, decodeStringLiteral, evalExpression, fitsSigned, fitsUnsigned,
  parseExpression, parseOperand, splitOperands
} from "./college-isa.js";
import { analyzeInstruction, encodeInstruction, instructionSize } from "./college-encoder.js";

const DATA_WIDTH = { byte: 1, word: 2, long: 4, int: 4, quad: 8 };

function stripCommentAndCheck(source, lineNo) {
  let out = "";
  let quote = null;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      out += ch;
      if (ch === "\\") { out += source[++i] ?? ""; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "\"" || ch === "'") { quote = ch; out += ch; continue; }
    if (ch === "#") break;
    if (ch === ";") {
      throw asmError("`;` is not a comment in GAS Intel syntax. Use `#` for comments; intro-style `;` comments are intro-only.", { line: lineNo, column: i + 1 });
    }
    out += ch;
  }
  if (quote) throw asmError("Unterminated string literal", { line: lineNo, column: 1 });
  return out;
}

function parseDirective(directive, rest, sectionRef, lineNo, column) {
  const ctx = { line: lineNo, column, instruction: directive };
  const d = directive.toLowerCase();
  if (d === ".intel_syntax") {
    const arg = rest.trim().toLowerCase();
    if (arg && arg !== "noprefix" && arg !== "prefix") {
      throw asmError("Unsupported .intel_syntax argument: " + rest.trim(), ctx);
    }
    if (arg === "prefix") throw asmError("College code must use `.intel_syntax noprefix`", ctx);
    return { item: null, section: sectionRef.current };
  }
  if (d === ".att_syntax") throw asmError("AT&T syntax is not accepted in the college assembler; use `.intel_syntax noprefix`", ctx);
  if (d === ".text" || d === ".data" || d === ".rodata" || d === ".bss") {
    sectionRef.current = d;
    return { item: null, section: d };
  }
  if (d === ".section" || d === ".pushsection") {
    const first = splitOperands(rest, ctx)[0] || "";
    const name = first.replace(/^["']|["']$/g, "").trim();
    if (name.startsWith(".text")) sectionRef.current = ".text";
    else if (name.startsWith(".rodata")) sectionRef.current = ".rodata";
    else if (name.startsWith(".data")) sectionRef.current = ".data";
    else if (name.startsWith(".bss")) sectionRef.current = ".bss";
    else if (name.startsWith(".note.GNU-stack")) { /* accepted toolchain metadata */ }
    else throw asmError("Unsupported section: " + name, ctx);
    return { item: null, section: sectionRef.current };
  }
  if (d === ".popsection") return { item: null, section: sectionRef.current };
  if ([".globl", ".global", ".type", ".size", ".extern", ".ident"].includes(d)) {
    return { item: null, section: sectionRef.current };
  }
  if (d === ".equ" || d === ".set" || d === ".def") {
    let body = rest.trim();
    let name, exprText;
    const eq = body.indexOf("=");
    const comma = body.indexOf(",");
    if (eq >= 0 && (comma < 0 || eq < comma)) {
      name = body.slice(0, eq).trim();
      exprText = body.slice(eq + 1).trim();
    } else {
      const parts = splitOperands(body, ctx);
      if (parts.length !== 2) throw asmError("Expected `.equ name, expression`", ctx);
      name = parts[0];
      exprText = parts[1];
    }
    if (!/^[A-Za-z_.$][A-Za-z0-9_.$]*$/.test(name)) throw asmError("Invalid symbol name in .equ: " + name, ctx);
    const ast = parseExpression(exprText, ctx);
    return { item: { kind: "equ", name, ast, section: sectionRef.current, line: lineNo, column }, section: sectionRef.current };
  }
  if (d === ".align" || d === ".balign" || d === ".p2align") {
    const parts = splitOperands(rest, ctx);
    if (!parts.length) throw asmError("Directive requires an alignment", ctx);
    const value = evaluateConst(parts[0], ctx);
    let align;
    if (d === ".p2align") {
      if (value < 0n || value > 16n) throw asmError(".p2align exponent out of range", ctx);
      align = 1n << value;
    } else {
      if (value <= 0n) throw asmError("Alignment must be positive", ctx);
      align = value;
    }
    if ((align & (align - 1n)) !== 0n) throw asmError("Alignment must be a power of two", ctx);
    return { item: { kind: "align", align, section: sectionRef.current, line: lineNo, column }, section: sectionRef.current };
  }
  if ([".byte", ".word", ".long", ".int", ".quad"].includes(d)) {
    const parts = splitOperands(rest, ctx);
    if (!parts.length) throw asmError("Data directive needs at least one value", ctx);
    const values = parts.map(text => parseExpression(text, ctx));
    const width = DATA_WIDTH[d.slice(1)];
    return { item: { kind: "data", directive: d, width, values, count: values.length, section: sectionRef.current, line: lineNo, column }, section: sectionRef.current };
  }
  if ([".ascii", ".asciz", ".string"].includes(d)) {
    const parts = splitOperands(rest, ctx);
    if (!parts.length) throw asmError("String directive needs at least one string", ctx);
    const bytes = [];
    for (const part of parts) {
      bytes.push(...decodeStringLiteral(part, ctx));
      if (d !== ".ascii") bytes.push(0);
    }
    return { item: { kind: "data", directive: d, bytes, count: bytes.length, section: sectionRef.current, line: lineNo, column }, section: sectionRef.current };
  }
  if (d === ".zero" || d === ".skip" || d === ".space") {
    const parts = splitOperands(rest, ctx);
    if (!parts.length || parts.length > 2) throw asmError("Space directive expects count and optional fill byte", ctx);
    const countAst = parseExpression(parts[0], ctx);
    const fillAst = parts[1] ? parseExpression(parts[1], ctx) : null;
    return { item: { kind: "data", directive: d, zeroCount: countAst, fillAst, section: sectionRef.current, line: lineNo, column }, section: sectionRef.current };
  }
  throw asmError("Unsupported directive: " + directive, ctx);
}

function evaluateConst(text, ctx) {
  return evalExpression(parseExpression(text, ctx), {}, ctx);
}

function parseSource(source) {
  if (typeof source !== "string") throw new CollegeError("assembler-error", "Source must be a string");
  const items = [];
  const sectionRef = { current: ".text" };
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  for (let index = 0; index < lines.length; index++) {
    const lineNo = index + 1;
    const original = lines[index];
    const withoutComment = stripCommentAndCheck(original, lineNo);
    let remainder = withoutComment;
    const leading = remainder.length - remainder.trimStart().length;
    const baseColumn = leading + 1;
    remainder = remainder.trim();
    if (!remainder) continue;
    const labelPattern = /^([A-Za-z_.$][A-Za-z0-9_.$]*)\s*:/;
    let labelMatch;
    while ((labelMatch = remainder.match(labelPattern))) {
      const name = labelMatch[1];
      items.push({ kind: "label", name, section: sectionRef.current, line: lineNo, column: baseColumn + labelMatch.index });
      remainder = remainder.slice(labelMatch[0].length).trimStart();
    }
    if (!remainder) continue;
    if (remainder.startsWith(".")) {
      const match = remainder.match(/^(\.[A-Za-z_][A-Za-z0-9_.]*)(?:\s+(.*))?$/);
      if (!match) throw asmError("Malformed directive", { line: lineNo, column: baseColumn, instruction: remainder.split(/\s+/)[0] });
      const directive = match[1];
      const rest = match[2] || "";
      const parsed = parseDirective(directive, rest, sectionRef, lineNo, baseColumn);
      if (parsed.item) items.push(parsed.item);
      continue;
    }
    const match = remainder.match(/^([A-Za-z][A-Za-z0-9]*)(?:\s+(.*))?$/);
    if (!match) throw asmError("Malformed instruction or directive: " + remainder, { line: lineNo, column: baseColumn });
    const mnemonic = match[1].toLowerCase();
    const operandText = (match[2] || "").trim();
    const operandParts = operandText ? splitOperands(operandText, { line: lineNo, column: baseColumn, instruction: mnemonic }) : [];
    const operands = operandParts.map((part, opIndex) => parseOperand(part, { line: lineNo, column: baseColumn, instruction: mnemonic }));
    items.push({
      kind: "instr", mnemonic, operands, section: sectionRef.current,
      line: lineNo, column: baseColumn, source: remainder,
      address: null, size: null, desc: null, short: false
    });
  }
  return items;
}

function resolveConstants(items) {
  const constants = {};
  const equItems = items.filter(item => item.kind === "equ");
  let remaining = [...equItems];
  for (let pass = 0; pass < equItems.length + 2 && remaining.length; pass++) {
    const still = [];
    let progress = false;
    for (const item of remaining) {
      try {
        constants[item.name] = evalExpression(item.ast, constants, { line: item.line, column: item.column });
        progress = true;
      } catch {
        still.push(item);
      }
    }
    remaining = still;
    if (!progress) break;
  }
  if (remaining.length) {
    const bad = remaining[0];
    throw asmError("Cannot resolve .equ expression for " + bad.name, { line: bad.line, column: bad.column });
  }
  // Duplicate definitions are ambiguous.
  const seen = new Set();
  for (const item of equItems) {
    if (seen.has(item.name)) throw asmError("Duplicate .equ symbol: " + item.name, { line: item.line, column: item.column });
    seen.add(item.name);
  }
  return constants;
}

function prepareDataSizes(items, constants) {
  for (const item of items) {
    if (item.kind !== "data") continue;
    const ctx = { line: item.line, column: item.column };
    if (item.values) {
      item.size = item.width * item.values.length;
    } else if (item.bytes) {
      item.size = item.bytes.length;
    } else if (item.zeroCount) {
      const count = evalExpression(item.zeroCount, constants, ctx);
      if (count < 0n || count > 0x200000n) throw asmError("Space size out of range: " + count, ctx);
      item.spaceCount = Number(count);
      item.size = item.spaceCount;
      if (item.fillAst) {
        try { evalExpression(item.fillAst, constants, ctx); } catch (error) {
          if (error instanceof CollegeError) throw error;
          throw error;
        }
      }
    }
  }
}

function layoutItems(items, constants) {
  const offsets = { ".text": 0n, ".rodata": 0n, ".data": 0n, ".bss": 0n };
  const labels = {};
  const labelItems = {};
  for (const item of items) {
    if (item.kind === "equ") continue;
    const section = item.section || ".text";
    if (!Object.prototype.hasOwnProperty.call(offsets, section)) throw asmError("Unknown section: " + section, { line: item.line, column: item.column });
    const base = SECTION_BASE[section];
    if (item.kind === "label") {
      if (Object.prototype.hasOwnProperty.call(labels, item.name)) throw asmError("Duplicate label: " + item.name, { line: item.line, column: item.column });
      if (Object.prototype.hasOwnProperty.call(constants, item.name)) throw asmError("Label conflicts with .equ symbol: " + item.name, { line: item.line, column: item.column });
      item.address = base + offsets[section];
      labels[item.name] = item.address;
      labelItems[item.name] = item;
      continue;
    }
    item.address = base + offsets[section];
    if (item.kind === "align") {
      const align = item.align;
      const pad = Number((align - (offsets[section] % align)) % align);
      item.size = pad;
      offsets[section] += BigInt(pad);
    } else if (item.kind === "instr") {
      offsets[section] += BigInt(item.size);
    } else if (item.kind === "data") {
      if (!item.size && item.size !== 0) throw asmError("Internal: data item size missing", { line: item.line, column: item.column });
      offsets[section] += BigInt(item.size);
    }
    if (offsets[section] > 0x100000n && section !== ".bss") throw asmError("Section " + section + " is too large for the teaching memory map", { line: item.line, column: item.column });
    if (section === ".bss" && base + offsets[section] > BSS_BASE + (BSS_BASE === 0x405000n ? 0x100000n : 0x100000n)) {
      throw asmError(".bss exceeds its mapped teaching region", { line: item.line, column: item.column });
    }
  }
  return labels;
}

function encodeDataItem(item, symbols) {
  const ctx = { line: item.line, column: item.column };
  if (item.values) {
    const bytes = [];
    for (const ast of item.values) {
      const value = evalExpression(ast, symbols, ctx);
      const bits = item.width * 8;
      if (!fitsSigned(value, bits) && !fitsUnsigned(value, bits)) {
        throw asmError("Value " + value + " does not fit in " + bits + " bits", ctx);
      }
      let v = BigInt.asUintN(bits, value);
      for (let i = 0; i < item.width; i++) { bytes.push(Number(v & 0xffn)); v >>= 8n; }
    }
    return bytes;
  }
  if (item.bytes) return [...item.bytes];
  const fill = item.fillAst ? Number(BigInt.asUintN(8, evalExpression(item.fillAst, symbols, ctx))) : 0;
  return Array(item.spaceCount).fill(fill);
}

export function assembleCollegeSource(source) {
  const parsedItems = parseSource(source);
  const constants = resolveConstants(parsedItems);
  prepareDataSizes(parsedItems, constants);

  // Analyze and validate every instruction before layout.
  const instructions = parsedItems.filter(item => item.kind === "instr");
  for (const inst of instructions) {
    analyzeInstruction(inst, constants);
    inst.size = instructionSize(inst, constants);
  }

  // Branch relaxation: start with long conditional jumps and calls; shrink
  // jumps/jcc to rel8 when the final displacement fits.
  for (const inst of instructions) {
    if (inst.desc.form === "jcc" || inst.desc.form === "jmp_rel") inst.short = false;
  }
  let labels = {};
  let symbols = {};
  for (let pass = 0; pass < 25; pass++) {
    labels = layoutItems(parsedItems, constants);
    symbols = { ...constants, ...labels };
    let changed = false;
    for (const inst of instructions) {
      if (inst.desc.form !== "jcc" && inst.desc.form !== "jmp_rel") continue;
      const target = evalExpression(inst.operands[0].ast, symbols, { line: inst.line, column: inst.column });
      const disp = target - (inst.address + 2n);
      const shouldShort = fitsSigned(disp, 8);
      if (shouldShort !== !!inst.short) { inst.short = shouldShort; changed = true; }
    }
    if (changed) {
      for (const inst of instructions) inst.size = instructionSize(inst, constants);
    }
    if (!changed) break;
  }
  for (const inst of instructions) inst.size = instructionSize(inst, constants);
  labels = layoutItems(parsedItems, constants);
  symbols = { ...constants, ...labels };

  // Final instruction bytes.
  const machineCode = [];
  const textBytes = [];
  let maxText = CODE_BASE;
  for (const inst of instructions) {
    inst.bytes = encodeInstruction(inst, symbols, constants);
    if (inst.bytes.length !== inst.size) {
      throw asmError(`Internal encoding size mismatch for ${inst.mnemonic}: expected ${inst.size}, got ${inst.bytes.length}`, { line: inst.line, column: inst.column });
    }
    if (inst.section === ".text") {
      const offset = Number(inst.address - CODE_BASE);
      machineCode.push({
        address: inst.address, size: inst.size, bytes: [...inst.bytes],
        line: inst.line, column: inst.column, mnemonic: inst.mnemonic, op: inst.mnemonic,
        operands: inst.operands.map(op => ({ kind: op.kind, size: op.size ?? null })),
        text: inst.source
      });
      for (let i = 0; i < inst.bytes.length; i++) textBytes[offset + i] = inst.bytes[i];
      if (inst.address + BigInt(inst.size) > maxText) maxText = inst.address + BigInt(inst.size);
    }
  }
  for (let i = 0; i < textBytes.length; i++) if (textBytes[i] === undefined) textBytes[i] = 0;

  // Final data/alignment bytes and segments.
  const segments = [];
  if (textBytes.length) segments.push({ section: ".text", address: CODE_BASE, bytes: [...textBytes] });
  for (const item of parsedItems) {
    if (item.kind === "label" || item.kind === "equ" || item.kind === "instr") continue;
    let bytes;
    if (item.kind === "data") bytes = encodeDataItem(item, symbols);
    else if (item.kind === "align") bytes = Array(item.size).fill(item.section === ".text" ? 0x90 : 0);
    else continue;
    if (bytes.length !== item.size) {
      throw asmError("Internal data size mismatch", { line: item.line, column: item.column });
    }
    if (bytes.length && item.kind === "data") {
      segments.push({ section: item.section, address: item.address, bytes: [...bytes], bss: item.directive === ".zero" || item.directive === ".skip" || item.directive === ".space" ? false : undefined });
    }
  }

  const sectionEnds = {};
  for (const item of parsedItems) {
    if (item.kind === "equ" || item.kind === "label" || item.address === null || item.address === undefined) continue;
    const end = item.address + BigInt(item.size || 0);
    const section = item.section || ".text";
    if (!sectionEnds[section] || end > sectionEnds[section]) sectionEnds[section] = end;
  }

  return {
    source,
    instructions: instructions.map(inst => ({
      ...inst,
      operands: inst.operands.map(op => {
        if (op.kind === "imm") {
          return { ...op, value: evalExpression(op.ast, symbols, { line: inst.line, column: inst.column }) };
        }
        if (op.kind === "mem") {
          const baseObj = { ...op };
          delete baseObj._layout;
          if (!op.ripRelative && op.dispAst) {
            baseObj.disp = evalExpression(op.dispAst, symbols, { line: inst.line, column: inst.column });
          }
          baseObj.dispBytes = op._layout?.dispBytes ?? 0;
          return baseObj;
        }
        return op;
      })
    })),
    labels,
    constants,
    symbols,
    machineCode,
    codeBytes: textBytes,
    segments,
    sectionEnds,
    entry: CODE_BASE
  };
}
