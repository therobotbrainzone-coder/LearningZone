// Instruction analysis, encoding, and size calculation for the college
// x86-64 teaching assembler. Follows the bounded ModR/M and REX rules in
// docs/college-x86/simulator-spec.md.

import {
  CONDITIONS, SIZE_NAMES, asmError, evalExpression, fitsSigned, fitsUnsigned,
  parseRegister
} from "./college-isa.js";

const ALU = { add: 0, or: 1, adc: 2, sbb: 3, and: 4, sub: 5, xor: 6, cmp: 7 };
const ALU_ACC_OPCODES = { add: [0x04, 0x05], or: [0x0c, 0x0d], adc: [0x14, 0x15], sbb: [0x1c, 0x1d], and: [0x24, 0x25], sub: [0x2c, 0x2d], xor: [0x34, 0x35], cmp: [0x3c, 0x3d] };
const SHIFT_EXT = { rol: 0, ror: 1, shl: 4, sal: 4, shr: 5, sar: 7 };
const F6_EXT = { test: 0, not: 2, neg: 3, mul: 4, imul: 5, div: 6, idiv: 7 };
const BT_OPS = { bt: [0xa3, 4], bts: [0xab, 5], btr: [0xb3, 6], btc: [0xbb, 7] };
const ZERO_OPS = new Set(["cqo", "cdq", "cwd", "syscall", "nop", "leave", "ud2", "hlt"]);

const MNEMONIC_ALIASES = { movabs: "movabs", sal: "shl" };
const CONDITION_MNEMONICS = {};

for (const [alias, info] of Object.entries(CONDITIONS)) {
  CONDITION_MNEMONICS["j" + alias] = { group: "jcc", cc: info.name, code: info.code };
  CONDITION_MNEMONICS["set" + alias] = { group: "setcc", cc: info.name, code: info.code };
  CONDITION_MNEMONICS["cmov" + alias] = { group: "cmovcc", cc: info.name, code: info.code };
}

for (const [name, info] of Object.entries(CONDITION_MNEMONICS)) {
  CONDITION_MNEMONICS[name] = info;
}

export function canonicalMnemonic(mnemonic) {
  const m = mnemonic.toLowerCase();
  if (CONDITION_MNEMONICS[m]) return m;
  if (MNEMONIC_ALIASES[m]) return MNEMONIC_ALIASES[m];
  return m;
}

function ctxFor(inst) {
  return { line: inst.line, column: inst.column, instruction: inst.mnemonic };
}

function requireOperandCount(inst, count) {
  if (inst.operands.length !== count) {
    throw asmError(`${inst.mnemonic} expects ${count} operand${count === 1 ? "" : "s"}, got ${inst.operands.length}`, ctxFor(inst));
  }
}

function tryEval(ast, constants) {
  if (!ast) return null;
  try {
    return evalExpression(ast, constants || {}, {});
  } catch {
    return null;
  }
}

function astHasSymbol(ast) {
  if (!ast) return false;
  if (ast.kind === "sym") return true;
  if (ast.kind === "un") return astHasSymbol(ast.arg);
  if (ast.kind === "bin") return astHasSymbol(ast.left) || astHasSymbol(ast.right);
  return false;
}

function assertValueFits(value, bytes, inst, signedOnly = false) {
  const bits = bytes * 8;
  if (signedOnly) {
    if (!fitsSigned(value, bits)) throw asmError(`Immediate ${value} does not fit in signed ${bits} bits for ${inst.mnemonic}`, ctxFor(inst));
    return;
  }
  if (bits === 8) {
    if (!fitsSigned(value, 8) && !fitsUnsigned(value, 8)) throw asmError(`Immediate ${value} does not fit in 8 bits`, ctxFor(inst));
  } else if (bits === 16) {
    if (!fitsSigned(value, 16) && !fitsUnsigned(value, 16)) throw asmError(`Immediate ${value} does not fit in 16 bits`, ctxFor(inst));
  } else if (bits === 32) {
    if (!fitsSigned(value, 32) && !fitsUnsigned(value, 32)) throw asmError(`Immediate ${value} does not fit in 32 bits`, ctxFor(inst));
  }
}

function operandSize(op) {
  return op.kind === "reg" ? op.reg.size : op.kind === "mem" ? op.size : null;
}

function needWidth(op, inst) {
  if (op.kind === "reg") return op.reg.size;
  if (op.kind === "mem") {
    if (!op.size) throw asmError("Operand size is ambiguous; add byte/word/dword/qword ptr", ctxFor(inst));
    return op.size;
  }
  throw asmError("Immediate operand cannot supply the operand size", ctxFor(inst));
}

function checkSameWidth(a, b, inst, options = {}) {
  const sa = operandSize(a), sb = operandSize(b);
  if (sa === null || sb === null) return;
  if (sa !== sb) throw asmError(`Operand size mismatch: ${SIZE_NAMES[sa]} vs ${SIZE_NAMES[sb]}`, ctxFor(inst));
  if (a.kind === "reg" && b.kind === "mem" && b.size && a.reg.size !== b.size) {
    throw asmError("Memory pointer size does not match register size", ctxFor(inst));
  }
  if (b.kind === "reg" && a.kind === "mem" && a.size && b.reg.size !== a.size) {
    throw asmError("Memory pointer size does not match register size", ctxFor(inst));
  }
}

function ensureNotBothMemory(a, b, inst) {
  if (a.kind === "mem" && b.kind === "mem") throw asmError("Memory-to-memory operands are not supported", ctxFor(inst));
}

function ensureRegNotRip(op, inst) {
  if (op.kind === "reg" && op.reg.instructionPointer) throw asmError("RIP cannot be used as an operand here", ctxFor(inst));
}

function memoryLayout(op, constants) {
  if (op.kind !== "mem") return { dispBytes: 0, needsSib: false, absolute: false };
  const baseCode = op.base ? op.base.code : null;
  const indexCode = op.index ? op.index.code : null;
  if (op.ripRelative) return { dispBytes: 4, needsSib: false, absolute: false };
  if (baseCode === null && indexCode === null) return { dispBytes: 4, needsSib: true, absolute: true };
  if (baseCode === null && indexCode !== null) return { dispBytes: 4, needsSib: true, absolute: false, noBaseIndex: true };
  const needsSib = indexCode !== null || (baseCode !== null && (baseCode & 7) === 4);
  let dispBytes = 0;
  if (op.dispAst) {
    const value = tryEval(op.dispAst, constants);
    if (value === null || astHasSymbol(op.dispAst)) {
      dispBytes = 4;
    } else {
      dispBytes = fitsSigned(value, 8) ? 1 : 4;
    }
  } else if (baseCode !== null && (baseCode & 7) === 5) {
    dispBytes = 1;
  }
  return { dispBytes, needsSib, absolute: false };
}

function copyMemoryLayouts(inst, constants) {
  for (const op of inst.operands) {
    if (op.kind === "mem") op._layout = memoryLayout(op, constants);
    else if (op.kind === "reg" && op.reg.instructionPointer) throw asmError("RIP can only be used inside a memory operand", ctxFor(inst));
  }
}

function rmSize(op) {
  if (op.kind === "reg") return 1;
  if (op.kind === "mem") {
    const layout = op._layout || { dispBytes: 4, needsSib: true };
    return 1 + (layout.needsSib ? 1 : 0) + layout.dispBytes;
  }
  throw asmError("Internal: r/m operand expected", {});
}

function analyzeInstruction(inst, constants = {}) {
  const mnemonic = inst.mnemonic;
  const ops = inst.operands;
  copyMemoryLayouts(inst, constants);
  const ctx = ctxFor(inst);
  const desc = {
    mnemonic,
    form: null,
    op: null,
    width: null,
    srcWidth: null,
    prefix66: false,
    prefixF3: false,
    rexW: false,
    immSize: 0,
    immSigned: false,
    cc: null,
    ccCode: null,
    ext: null,
    opcodes: [],
    short: false
  };

  const cond = CONDITION_MNEMONICS[mnemonic];
  if (cond) {
    desc.op = cond.group;
    desc.cc = cond.cc;
    desc.ccCode = cond.code;
    if (cond.group === "jcc") {
      requireOperandCount(inst, 1);
      if (ops[0].kind !== "imm") throw asmError(`${mnemonic} requires a label or address`, ctx);
      desc.form = "jcc";
      desc.opcodes = [0x0f, 0x80 + cond.code];
      desc.immSize = 4;
      inst.desc = desc;
      inst.short = false;
      return desc;
    }
    if (cond.group === "setcc") {
      requireOperandCount(inst, 1);
      if (ops[0].kind !== "reg") throw asmError("setcc supports register destinations only in this bounded subset", ctx);
      ensureRegNotRip(ops[0], inst);
      if (ops[0].reg.size !== 1) throw asmError("setcc destination must be an 8-bit register", ctx);
      desc.width = 1;
      desc.form = "setcc";
      desc.opcodes = [0x0f, 0x90 + cond.code];
      desc.ext = 0;
      inst.desc = desc;
      return desc;
    }
    requireOperandCount(inst, 2);
    if (ops[0].kind !== "reg") throw asmError("cmovcc destination must be a register", ctx);
    ensureRegNotRip(ops[0], inst);
    if (![2, 4, 8].includes(ops[0].reg.size)) throw asmError("cmovcc supports 16/32/64-bit registers", ctx);
    if (ops[1].kind === "imm") throw asmError("cmovcc source must be a register or memory", ctx);
    ensureRegNotRip(ops[1], inst);
    desc.width = ops[0].reg.size;
    checkSameWidth(ops[0], ops[1], inst);
    desc.form = "cmovcc";
    desc.opcodes = [0x0f, 0x40 + cond.code];
    desc.prefix66 = desc.width === 2;
    desc.rexW = desc.width === 8;
    inst.desc = desc;
    return desc;
  }

  if (["mov", "movabs"].includes(mnemonic)) {
    requireOperandCount(inst, 2);
    const [dst, src] = ops;
    if (dst.kind === "imm") throw asmError("Destination cannot be an immediate", ctx);
    ensureRegNotRip(dst, inst);
    if (src.kind === "reg") ensureRegNotRip(src, inst);
    ensureNotBothMemory(dst, src);
    if (mnemonic === "movabs" && !(dst.kind === "reg" && dst.reg.size === 8 && src.kind === "imm")) {
      throw asmError("movabs requires a 64-bit register and an immediate", ctx);
    }
    if (dst.kind === "reg" && src.kind === "reg") {
      desc.width = dst.reg.size; checkSameWidth(dst, src, inst);
      desc.form = "rm_reg"; desc.opcodes = [desc.width === 1 ? 0x88 : 0x89];
      desc.width === 2 && (desc.prefix66 = true); desc.width === 8 && (desc.rexW = true);
    } else if (dst.kind === "reg" && src.kind === "mem") {
      desc.width = dst.reg.size;
      if (src.size && src.size !== desc.width) throw asmError("Memory pointer size does not match destination register", ctx);
      desc.form = "reg_rm"; desc.opcodes = [desc.width === 1 ? 0x8a : 0x8b];
      desc.width === 2 && (desc.prefix66 = true); desc.width === 8 && (desc.rexW = true);
    } else if (dst.kind === "mem" && src.kind === "reg") {
      desc.width = needWidth(dst, inst); checkSameWidth(dst, src, inst);
      desc.form = "rm_reg"; desc.opcodes = [desc.width === 1 ? 0x88 : 0x89];
      desc.width === 2 && (desc.prefix66 = true); desc.width === 8 && (desc.rexW = true);
    } else if (dst.kind === "mem" && src.kind === "imm") {
      desc.width = needWidth(dst, inst);
      desc.form = "mem_imm"; desc.opcodes = [desc.width === 1 ? 0xc6 : 0xc7]; desc.ext = 0;
      desc.immSize = desc.width === 1 ? 1 : desc.width === 2 ? 2 : 4;
      desc.width === 2 && (desc.prefix66 = true); desc.width === 8 && (desc.rexW = true);
      const value = tryEval(src.ast, constants);
      if (value !== null) assertValueFits(value, desc.immSize, inst, desc.width === 8);
    } else if (dst.kind === "reg" && src.kind === "imm") {
      desc.width = dst.reg.size;
      const value = tryEval(src.ast, constants);
      const symbolic = astHasSymbol(src.ast) || value === null;
      if (desc.width === 8) {
        desc.rexW = true;
        if (mnemonic === "movabs" || symbolic || !fitsSigned(value, 32)) {
          desc.form = "mov_r_imm64"; desc.immSize = 8;
        } else {
          desc.form = "mem_imm"; desc.ext = 0; desc.opcodes = [0xc7]; desc.immSize = 4; desc.immSigned = true;
        }
      } else if (desc.width === 4) {
        desc.form = "mov_r_imm"; desc.opcodes = [0xb8]; desc.immSize = 4;
        if (value !== null) assertValueFits(value, 4, inst);
      } else if (desc.width === 2) {
        desc.form = "mov_r_imm"; desc.opcodes = [0xb8]; desc.immSize = 2; desc.prefix66 = true;
        if (value !== null) assertValueFits(value, 2, inst);
      } else {
        desc.form = "mov_r_imm"; desc.opcodes = [0xb0]; desc.immSize = 1;
        if (value !== null) assertValueFits(value, 1, inst);
      }
    } else {
      throw asmError("Invalid mov operands", ctx);
    }
    inst.desc = desc;
    return desc;
  }

  if (mnemonic === "movzx" || mnemonic === "movsx") {
    requireOperandCount(inst, 2);
    const [dst, src] = ops;
    if (dst.kind !== "reg") throw asmError(`${mnemonic} destination must be a register`, ctx);
    if (src.kind === "imm" || src.kind === "reg" && src.reg.instructionPointer) throw asmError(`${mnemonic} source must be a register or memory`, ctx);
    ensureRegNotRip(dst, inst);
    const srcWidth = src.kind === "reg" ? src.reg.size : src.size;
    if (!srcWidth) throw asmError("Source size is ambiguous; use byte ptr or word ptr", ctx);
    if (![1, 2].includes(srcWidth)) throw asmError("movzx/movsx source must be 8 or 16 bits", ctx);
    const dstWidth = dst.reg.size;
    if (![2, 4, 8].includes(dstWidth) || dstWidth <= srcWidth) throw asmError("movzx/movsx destination must be wider than the source", ctx);
    desc.srcWidth = srcWidth; desc.width = dstWidth;
    desc.form = "movx"; desc.opcodes = [0x0f, mnemonic === "movzx" ? (srcWidth === 1 ? 0xb6 : 0xb7) : (srcWidth === 1 ? 0xbe : 0xbf)];
    desc.prefix66 = dstWidth === 2; desc.rexW = dstWidth === 8;
    inst.desc = desc;
    return desc;
  }

  if (mnemonic === "movsxd") {
    requireOperandCount(inst, 2);
    const [dst, src] = ops;
    if (dst.kind !== "reg" || ![4, 8].includes(dst.reg.size)) throw asmError("movsxd destination must be a 32 or 64-bit register", ctx);
    ensureRegNotRip(dst, inst);
    const srcWidth = src.kind === "reg" ? src.reg.size : src.kind === "mem" ? src.size : null;
    if (srcWidth !== 4) throw asmError("movsxd source must be 32-bit (use dword ptr for memory)", ctx);
    desc.width = dst.reg.size; desc.form = "movsxd"; desc.opcodes = [0x63]; desc.rexW = desc.width === 8;
    inst.desc = desc;
    return desc;
  }

  if (mnemonic === "lea") {
    requireOperandCount(inst, 2);
    const [dst, src] = ops;
    if (dst.kind !== "reg" || ![2, 4, 8].includes(dst.reg.size)) throw asmError("lea destination must be a 16/32/64-bit register", ctx);
    if (src.kind !== "mem") throw asmError("lea source must be a memory address", ctx);
    ensureRegNotRip(dst, inst);
    desc.width = dst.reg.size; desc.form = "lea"; desc.opcodes = [0x8d]; desc.prefix66 = desc.width === 2; desc.rexW = desc.width === 8;
    inst.desc = desc;
    return desc;
  }

  if (mnemonic === "xchg") {
    requireOperandCount(inst, 2);
    const [a, b] = ops;
    if (a.kind === "imm" || b.kind === "imm") throw asmError("xchg does not accept immediate operands", ctx);
    ensureNotBothMemory(a, b, inst);
    ensureRegNotRip(a, inst); ensureRegNotRip(b, inst);
    desc.width = a.kind === "reg" ? a.reg.size : needWidth(a, inst);
    checkSameWidth(a, b, inst);
    desc.prefix66 = desc.width === 2; desc.rexW = desc.width === 8;
    if (a.kind === "reg" && b.kind === "reg" && (a.reg.code === 0 || b.reg.code === 0)) {
      desc.form = "xchg_acc";
      desc.accOther = a.reg.code === 0 ? b : a;
      desc.opcodes = [0x90];
    } else if (a.kind === "reg" && b.kind === "mem") {
      // The memory operand must be encoded in the r/m field.
      desc.form = "reg_rm"; desc.opcodes = [desc.width === 1 ? 0x86 : 0x87];
    } else {
      desc.form = "rm_reg"; desc.opcodes = [desc.width === 1 ? 0x86 : 0x87];
    }
    inst.desc = desc;
    return desc;
  }

  if (mnemonic === "push" || mnemonic === "pop") {
    requireOperandCount(inst, 1);
    const operand = ops[0];
    if (operand.kind === "reg") {
      ensureRegNotRip(operand, inst);
      if (operand.reg.size !== 8) throw asmError(`${mnemonic} register operand must be 64-bit`, ctx);
      desc.width = 8; desc.form = mnemonic === "push" ? "push_reg" : "pop_reg"; desc.opcodes = [mnemonic === "push" ? 0x50 : 0x58];
    } else if (operand.kind === "mem") {
      if (operand.size !== 8) throw asmError(`${mnemonic} memory operand must be qword ptr`, ctx);
      desc.width = 8; desc.form = mnemonic === "push" ? "push_mem" : "pop_mem";
      desc.opcodes = [mnemonic === "push" ? 0xff : 0x8f]; desc.ext = mnemonic === "push" ? 6 : 0;
    } else {
      if (mnemonic === "pop") throw asmError("pop does not accept an immediate", ctx);
      desc.width = 8; desc.form = "push_imm";
      const value = tryEval(operand.ast, constants);
      desc.immSize = value !== null && fitsSigned(value, 8) ? 1 : 4;
      desc.shortImm = desc.immSize === 1;
      desc.opcodes = [desc.shortImm ? 0x6a : 0x68];
      if (value !== null) {
        if (desc.shortImm) { /* fits already */ }
        else if (!fitsSigned(value, 32)) throw asmError("push immediate does not fit in signed 32 bits", ctx);
      }
    }
    inst.desc = desc;
    return desc;
  }

  if (Object.prototype.hasOwnProperty.call(ALU, mnemonic)) {
    requireOperandCount(inst, 2);
    const [dst, src] = ops;
    if (dst.kind === "imm") throw asmError("Destination cannot be an immediate", ctx);
    ensureRegNotRip(dst, inst); src.kind === "reg" && ensureRegNotRip(src, inst);
    ensureNotBothMemory(dst, src, inst);
    desc.op = "alu"; desc.ext = ALU[mnemonic];
    if (src.kind === "imm") {
      desc.width = needWidth(dst, inst);
      desc.prefix66 = desc.width === 2; desc.rexW = desc.width === 8;
      const value = tryEval(src.ast, constants);
      const shortImm = desc.width >= 2 && value !== null && fitsSigned(value, 8);
      const isAcc = dst.kind === "reg" && dst.reg.code === 0 && !shortImm;
      if (shortImm) {
        desc.form = "alu_imm8"; desc.opcodes = [0x83]; desc.immSize = 1; desc.immSigned = true;
      } else if (isAcc) {
        desc.form = "alu_acc"; desc.opcodes = [ALU_ACC_OPCODES[mnemonic][desc.width === 1 ? 0 : 1]];
        desc.immSize = desc.width === 1 ? 1 : desc.width === 2 ? 2 : 4;
      } else {
        desc.form = "alu_imm"; desc.opcodes = [desc.width === 1 ? 0x80 : 0x81]; desc.ext = ALU[mnemonic];
        desc.immSize = desc.width === 1 ? 1 : desc.width === 2 ? 2 : 4;
      }
      if (value !== null) assertValueFits(value, desc.immSize, inst, desc.width === 8 && desc.immSize === 4);
    } else {
      desc.width = needWidth(dst, inst);
      checkSameWidth(dst, src, inst);
      desc.prefix66 = desc.width === 2; desc.rexW = desc.width === 8;
      if (dst.kind === "reg" && src.kind === "mem") {
        desc.form = "reg_rm"; desc.opcodes = [ALU[mnemonic] * 8 + (desc.width === 1 ? 2 : 3)];
      } else {
        // r/m destination, register source (also canonical for reg,reg)
        desc.form = "rm_reg"; desc.opcodes = [ALU[mnemonic] * 8 + (desc.width === 1 ? 0 : 1)];
      }
    }
    inst.desc = desc;
    return desc;
  }

  if (mnemonic === "test") {
    requireOperandCount(inst, 2);
    const [dst, src] = ops;
    if (dst.kind === "imm") throw asmError("test destination cannot be an immediate", ctx);
    ensureRegNotRip(dst, inst); src.kind === "reg" && ensureRegNotRip(src, inst);
    ensureNotBothMemory(dst, src, inst);
    if (src.kind === "imm") {
      desc.width = needWidth(dst, inst);
      desc.prefix66 = desc.width === 2; desc.rexW = desc.width === 8;
      const value = tryEval(src.ast, constants);
      const isAcc = dst.kind === "reg" && dst.reg.code === 0;
      if (isAcc && desc.width === 1) {
        desc.form = "test_acc"; desc.opcodes = [0xa8]; desc.immSize = 1;
      } else if (isAcc) {
        desc.form = "test_acc"; desc.opcodes = [0xa9]; desc.immSize = desc.width === 2 ? 2 : 4;
      } else {
        desc.form = "test_imm"; desc.opcodes = [desc.width === 1 ? 0xf6 : 0xf7]; desc.ext = 0;
        desc.immSize = desc.width === 1 ? 1 : desc.width === 2 ? 2 : 4;
      }
      if (value !== null) assertValueFits(value, desc.immSize, inst, desc.width === 8 && desc.immSize === 4);
    } else {
      desc.width = needWidth(dst, inst);
      checkSameWidth(dst, src, inst);
      desc.prefix66 = desc.width === 2; desc.rexW = desc.width === 8;
      // test is symmetric; put a memory operand in the r/m field.
      desc.form = dst.kind === "reg" && src.kind === "mem" ? "test_reg_rm" : "test_rm_reg";
      desc.opcodes = [desc.width === 1 ? 0x84 : 0x85];
    }
    inst.desc = desc;
    return desc;
  }

  if (mnemonic === "imul" && ops.length >= 2) {
    if (ops.length === 2) {
      const [dst, src] = ops;
      if (dst.kind !== "reg" || ![2, 4, 8].includes(dst.reg.size)) throw asmError("Two-operand imul destination must be a 16/32/64-bit register", ctx);
      if (src.kind === "imm") throw asmError("Two-operand imul source must be register or memory", ctx);
      ensureRegNotRip(dst, inst); ensureRegNotRip(src, inst);
      desc.width = dst.reg.size; checkSameWidth(dst, src, inst);
      desc.form = "imul2"; desc.opcodes = [0x0f, 0xaf]; desc.prefix66 = desc.width === 2; desc.rexW = desc.width === 8;
      inst.desc = desc;
      return desc;
    }
    if (ops.length === 3) {
      const [dst, src, imm] = ops;
      if (dst.kind !== "reg" || ![2, 4, 8].includes(dst.reg.size)) throw asmError("Three-operand imul destination must be a 16/32/64-bit register", ctx);
      if (src.kind === "imm" || imm.kind !== "imm") throw asmError("Three-operand imul expects reg, r/m, imm", ctx);
      ensureRegNotRip(dst, inst); ensureRegNotRip(src, inst);
      desc.width = dst.reg.size;
      if (src.kind === "reg" && src.reg.size !== desc.width) throw asmError("Operand size mismatch in imul", ctx);
      if (src.kind === "mem" && src.size && src.size !== desc.width) throw asmError("Memory pointer size does not match imul destination", ctx);
      if (src.kind === "mem" && !src.size) throw asmError("Memory source for imul needs a size pointer", ctx);
      const value = tryEval(imm.ast, constants);
      const shortImm = value !== null && fitsSigned(value, 8);
      desc.form = "imul3"; desc.opcodes = [shortImm ? 0x6b : 0x69];
      desc.immSize = shortImm ? 1 : desc.width === 2 ? 2 : 4;
      desc.prefix66 = desc.width === 2; desc.rexW = desc.width === 8;
      if (value !== null) assertValueFits(value, desc.immSize, inst, desc.width === 8 && desc.immSize === 4);
      inst.desc = desc;
      return desc;
    }
    throw asmError("imul expects 1, 2, or 3 operands", ctx);
  }

  if (["inc", "dec", "neg", "not", "mul", "imul", "div", "idiv"].includes(mnemonic)) {
    requireOperandCount(inst, 1);
    const operand = ops[0];
    if (operand.kind === "imm") throw asmError(`${mnemonic} does not accept an immediate operand`, ctx);
    ensureRegNotRip(operand, inst);
    desc.width = needWidth(operand, inst);
    desc.prefix66 = desc.width === 2; desc.rexW = desc.width === 8;
    if (mnemonic === "inc" || mnemonic === "dec") {
      desc.form = "incdec"; desc.opcodes = [desc.width === 1 ? 0xfe : 0xff]; desc.ext = mnemonic === "inc" ? 0 : 1;
    } else {
      desc.form = "f6f7"; desc.opcodes = [desc.width === 1 ? 0xf6 : 0xf7]; desc.ext = F6_EXT[mnemonic];
    }
    inst.desc = desc;
    return desc;
  }

  if (["cqo", "cdq", "cwd"].includes(mnemonic)) {
    requireOperandCount(inst, 0);
    desc.op = mnemonic; desc.form = "zero";
    desc.opcodes = mnemonic === "cqo" ? [0x99] : mnemonic === "cdq" ? [0x99] : [0x99];
    desc.rexW = mnemonic === "cqo"; desc.prefix66 = mnemonic === "cwd";
    inst.desc = desc;
    return desc;
  }

  if (Object.prototype.hasOwnProperty.call(SHIFT_EXT, mnemonic)) {
    if (ops.length < 1 || ops.length > 2) throw asmError(`${mnemonic} expects 1 or 2 operands`, ctx);
    const dst = ops[0];
    if (dst.kind === "imm") throw asmError("Shift destination cannot be immediate", ctx);
    ensureRegNotRip(dst, inst);
    desc.width = needWidth(dst, inst);
    desc.op = "shift"; desc.ext = SHIFT_EXT[mnemonic];
    desc.prefix66 = desc.width === 2; desc.rexW = desc.width === 8;
    const count = ops.length === 1 ? { kind: "imm", ast: { kind: "num", value: 1n }, text: "1" } : ops[1];
    if (count.kind === "reg") {
      ensureRegNotRip(count, inst);
      if (!(count.reg.size === 1 && count.reg.code === 1 && count.reg.full === "rcx")) throw asmError("Register shift count must be cl", ctx);
      desc.form = "shift_cl"; desc.opcodes = [desc.width === 1 ? 0xd2 : 0xd3];
    } else if (count.kind === "imm") {
      const value = tryEval(count.ast, constants);
      if (value !== null && value === 1n) {
        desc.form = "shift_one"; desc.opcodes = [desc.width === 1 ? 0xd0 : 0xd1];
      } else {
        desc.form = "shift_imm"; desc.opcodes = [desc.width === 1 ? 0xc0 : 0xc1]; desc.immSize = 1;
        if (value !== null) assertValueFits(value, 1, inst);
      }
    } else {
      throw asmError("Invalid shift count", ctx);
    }
    inst.desc = desc;
    return desc;
  }

  if (Object.prototype.hasOwnProperty.call(BT_OPS, mnemonic)) {
    requireOperandCount(inst, 2);
    const [dst, src] = ops;
    if (dst.kind === "imm" || src.kind === "mem") throw asmError("Invalid operands for bit test", ctx);
    ensureRegNotRip(dst, inst); src.kind === "reg" && ensureRegNotRip(src, inst);
    desc.width = needWidth(dst, inst);
    desc.prefix66 = desc.width === 2; desc.rexW = desc.width === 8;
    if (src.kind === "imm") {
      desc.form = "bt_imm"; desc.opcodes = [0x0f, 0xba]; desc.ext = BT_OPS[mnemonic][1]; desc.immSize = 1;
      const value = tryEval(src.ast, constants);
      if (value !== null) assertValueFits(value, 1, inst);
    } else if (src.kind === "reg") {
      if (src.reg.size !== desc.width) throw asmError("Bit index register size must match destination", ctx);
      desc.form = "bt_reg"; desc.opcodes = [0x0f, BT_OPS[mnemonic][0]];
    } else {
      throw asmError("Invalid bit test operands", ctx);
    }
    inst.desc = desc;
    return desc;
  }

  if (mnemonic === "bsf" || mnemonic === "bsr") {
    requireOperandCount(inst, 2);
    const [dst, src] = ops;
    if (dst.kind !== "reg" || ![2, 4, 8].includes(dst.reg.size)) throw asmError(`${mnemonic} destination must be a 16/32/64-bit register`, ctx);
    if (src.kind === "imm") throw asmError(`${mnemonic} source must be register or memory`, ctx);
    ensureRegNotRip(dst, inst); ensureRegNotRip(src, inst);
    desc.width = dst.reg.size; checkSameWidth(dst, src, inst);
    desc.form = "bsx"; desc.opcodes = [0x0f, mnemonic === "bsf" ? 0xbc : 0xbd];
    desc.prefix66 = desc.width === 2; desc.rexW = desc.width === 8;
    inst.desc = desc;
    return desc;
  }

  if (mnemonic === "popcnt") {
    requireOperandCount(inst, 2);
    const [dst, src] = ops;
    if (dst.kind !== "reg" || ![2, 4, 8].includes(dst.reg.size)) throw asmError("popcnt destination must be a 16/32/64-bit register", ctx);
    if (src.kind === "imm") throw asmError("popcnt source must be register or memory", ctx);
    ensureRegNotRip(dst, inst); ensureRegNotRip(src, inst);
    desc.width = dst.reg.size; checkSameWidth(dst, src, inst);
    desc.form = "popcnt"; desc.opcodes = [0x0f, 0xb8]; desc.prefixF3 = true;
    desc.prefix66 = desc.width === 2; desc.rexW = desc.width === 8;
    inst.desc = desc;
    return desc;
  }

  if (mnemonic === "bswap") {
    requireOperandCount(inst, 1);
    const reg = ops[0];
    if (reg.kind !== "reg" || ![4, 8].includes(reg.reg.size)) throw asmError("bswap requires a 32 or 64-bit register", ctx);
    ensureRegNotRip(reg, inst);
    desc.width = reg.reg.size; desc.form = "bswap"; desc.opcodes = [0x0f, 0xc8 + (reg.reg.code & 7)];
    desc.rexW = desc.width === 8;
    inst.desc = desc;
    return desc;
  }

  if (mnemonic === "jmp" || mnemonic === "call") {
    requireOperandCount(inst, 1);
    const target = ops[0];
    if (target.kind === "imm") {
      desc.width = 8; desc.form = mnemonic === "jmp" ? "jmp_rel" : "call_rel";
      desc.opcodes = mnemonic === "jmp" ? [0xe9] : [0xe8];
      desc.immSize = mnemonic === "jmp" ? 4 : 4;
      desc.short = false;
      inst.short = false;
    } else {
      if (target.kind === "mem" && target.size !== 8 && target.size !== null) throw asmError(`${mnemonic} indirect memory operand must be qword ptr`, ctx);
      if (target.kind === "reg" && target.reg.size !== 8) throw asmError(`${mnemonic} indirect register must be 64-bit`, ctx);
      ensureRegNotRip(target, inst);
      desc.width = 8; desc.form = mnemonic === "jmp" ? "jmp_rm" : "call_rm";
      desc.opcodes = [0xff]; desc.ext = mnemonic === "jmp" ? 4 : 2;
    }
    inst.desc = desc;
    return desc;
  }

  if (mnemonic === "ret") {
    if (ops.length > 1) throw asmError("ret accepts zero or one immediate", ctx);
    desc.form = "ret"; desc.opcodes = [0xc3];
    if (ops.length === 1) {
      if (ops[0].kind !== "imm") throw asmError("ret operand must be an immediate", ctx);
      desc.form = "ret_imm"; desc.opcodes = [0xc2]; desc.immSize = 2;
      const value = tryEval(ops[0].ast, constants);
      if (value !== null && (!fitsSigned(value, 16) && !fitsUnsigned(value, 16))) throw asmError("ret immediate must fit in 16 bits", ctx);
    }
    inst.desc = desc;
    return desc;
  }

  if (ZERO_OPS.has(mnemonic)) {
    requireOperandCount(inst, 0);
    desc.form = "zero"; desc.op = mnemonic;
    desc.opcodes = {
      cqo: [0x99], cdq: [0x99], cwd: [0x99],
      syscall: [0x0f, 0x05], nop: [0x90], leave: [0xc9], ud2: [0x0f, 0x0b], hlt: [0xf4]
    }[mnemonic];
    inst.desc = desc;
    return desc;
  }

  throw asmError("Unsupported instruction: " + mnemonic, ctx);
}

function encodeLE(value, bytes) {
  let v = BigInt.asUintN(bytes * 8, BigInt(value));
  const out = [];
  for (let i = 0; i < bytes; i++) {
    out.push(Number(v & 0xffn));
    v >>= 8n;
  }
  return out;
}

function immValue(inst, ast, symbols, sizing) {
  if (sizing) return 0n;
  return evalExpression(ast, symbols, ctxFor(inst));
}

function disallowHighByteWithRex(inst, highByteUsed, rex) {
  if (highByteUsed && rex !== 0) {
    throw asmError("High-byte register ah/bh/ch/dh cannot be combined with a REX prefix (r8-r15 or spl/bpl/sil/dil address/register)", ctxFor(inst));
  }
}

function encodeRM(rmOp, regField, desc, inst, symbols, sizing) {
  const info = { bytes: [], rexR: false, rexX: false, rexB: false, forceRex: false, highByteUsed: false };
  let regCodeLow;
  if (regField && regField.isExt) {
    regCodeLow = regField.code & 7;
  } else {
    const reg = regField.reg;
    regCodeLow = reg.code & 7;
    if (reg.code >= 8) info.rexR = true;
    if (reg.highByte) info.highByteUsed = true;
    if (reg.needsRex && reg.code < 8) info.forceRex = true;
  }
  if (rmOp.kind === "reg") {
    const reg = rmOp.reg;
    if (reg.code >= 8) info.rexB = true;
    if (reg.highByte) info.highByteUsed = true;
    if (reg.needsRex && reg.code < 8) info.forceRex = true;
    info.bytes.push(0xc0 | (regCodeLow << 3) | (reg.code & 7));
    return info;
  }
  if (rmOp.kind !== "mem") throw asmError("Internal: expected register or memory r/m operand", ctxFor(inst));
  const layout = rmOp._layout || memoryLayout(rmOp, {});
  if (rmOp.ripRelative) {
    info.bytes.push((regCodeLow << 3) | 5);
    let disp = 0n;
    if (!sizing) {
      const target = rmOp.dispAst ? evalExpression(rmOp.dispAst, symbols, ctxFor(inst)) : 0n;
      disp = target - (inst.address + BigInt(inst.size));
    }
    info.bytes.push(...encodeLE(disp, 4));
    return info;
  }
  if (!rmOp.base && !rmOp.index) {
    // Absolute disp32 through SIB: mod=00, rm=100, scale=0, index=100 (none), base=101.
    info.bytes.push((regCodeLow << 3) | 4, 0x25);
    let disp = 0n;
    if (!sizing && rmOp.dispAst) disp = evalExpression(rmOp.dispAst, symbols, ctxFor(inst));
    info.bytes.push(...encodeLE(disp, 4));
    return info;
  }
  if (!rmOp.base && rmOp.index) {
    // No base, index-only: SIB base=101, mod=00, disp32.
    if (rmOp.index.code >= 8) info.rexX = true;
    const scaleBits = { 1: 0, 2: 1, 4: 2, 8: 3 }[rmOp.scale || 1];
    const sib = (scaleBits << 6) | ((rmOp.index.code & 7) << 3) | 5;
    info.bytes.push((regCodeLow << 3) | 4, sib);
    let disp = 0n;
    if (!sizing && rmOp.dispAst) disp = evalExpression(rmOp.dispAst, symbols, ctxFor(inst));
    info.bytes.push(...encodeLE(disp, 4));
    return info;
  }
  const base = rmOp.base;
  if (base.code >= 8) info.rexB = true;
  if (rmOp.index && rmOp.index.code >= 8) info.rexX = true;
  const dispLen = layout.dispBytes;
  const mod = dispLen === 0 ? 0 : dispLen === 1 ? 1 : 2;
  const rm = layout.needsSib ? 4 : (base.code & 7);
  info.bytes.push((mod << 6) | (regCodeLow << 3) | rm);
  if (layout.needsSib) {
    const scaleBits = { 1: 0, 2: 1, 4: 2, 8: 3 }[rmOp.scale || 1];
    const indexField = rmOp.index ? (rmOp.index.code & 7) : 4;
    info.bytes.push((scaleBits << 6) | (indexField << 3) | (base.code & 7));
  }
  if (dispLen > 0) {
    let disp = 0n;
    if (!sizing && rmOp.dispAst) disp = evalExpression(rmOp.dispAst, symbols, ctxFor(inst));
    info.bytes.push(...encodeLE(disp, dispLen));
  }
  return info;
}

function extraRegEncoding(inst, reg, codeLowOverride) {
  // For opcode+rd forms.
  const info = { rexR: false, rexX: false, rexB: false, forceRex: false, highByteUsed: false, low3: 0 };
  if (reg.code >= 8) info.rexB = true;
  if (reg.highByte) info.highByteUsed = true;
  if (reg.needsRex && reg.code < 8) info.forceRex = true;
  info.low3 = codeLowOverride !== undefined ? codeLowOverride : (reg.code & 7);
  return info;
}

function combineRex(...infos) {
  const rex = { rexR: false, rexX: false, rexB: false, forceRex: false, highByteUsed: false };
  for (const info of infos) {
    if (!info) continue;
    rex.rexR ||= !!info.rexR;
    rex.rexX ||= !!info.rexX;
    rex.rexB ||= !!info.rexB;
    rex.forceRex ||= !!info.forceRex;
    rex.highByteUsed ||= !!info.highByteUsed;
  }
  return rex;
}

function finishInstruction(inst, desc, opcodes, rexInfo, bodyBytes) {
  const legacy = [];
  if (desc.prefixF3) legacy.push(0xf3);
  if (desc.prefix66) legacy.push(0x66);
  let rex = 0;
  if (desc.rexW) rex |= 0x48;
  if (rexInfo.rexR) rex |= 0x44;
  if (rexInfo.rexX) rex |= 0x42;
  if (rexInfo.rexB) rex |= 0x41;
  if (rexInfo.forceRex) rex |= 0x40;
  disallowHighByteWithRex(inst, rexInfo.highByteUsed, rex);
  return [...legacy, ...(rex ? [rex] : []), ...opcodes, ...bodyBytes];
}

function encodeDescriptor(inst, desc, symbols, sizing = false) {
  const ops = inst.operands;
  const form = desc.form;
  const ctx = ctxFor(inst);

  if (form === "jcc") {
    const short = !!inst.short;
    let disp = 0n;
    if (!sizing) {
      const target = evalExpression(ops[0].ast, symbols, ctx);
      const size = short ? 2 : 6;
      disp = target - (inst.address + BigInt(size));
      if (short && !fitsSigned(disp, 8)) throw asmError("Short jump target is out of rel8 range", ctx);
      if (!short && !fitsSigned(disp, 32)) throw asmError("Jump target is out of rel32 range", ctx);
    }
    const bytes = short ? [0x70 + desc.ccCode] : [0x0f, 0x80 + desc.ccCode];
    return [...bytes, ...encodeLE(disp, short ? 1 : 4)];
  }
  if (form === "jmp_rel") {
    const short = !!inst.short;
    let disp = 0n;
    if (!sizing) {
      const target = evalExpression(ops[0].ast, symbols, ctx);
      const size = short ? 2 : 5;
      disp = target - (inst.address + BigInt(size));
      if (short && !fitsSigned(disp, 8)) throw asmError("Short jump target is out of rel8 range", ctx);
      if (!short && !fitsSigned(disp, 32)) throw asmError("Jump target is out of rel32 range", ctx);
    }
    return short ? [0xeb, ...encodeLE(disp, 1)] : [0xe9, ...encodeLE(disp, 4)];
  }
  if (form === "call_rel") {
    let disp = 0n;
    if (!sizing) {
      const target = evalExpression(ops[0].ast, symbols, ctx);
      disp = target - (inst.address + 5n);
      if (!fitsSigned(disp, 32)) throw asmError("Call target is out of rel32 range", ctx);
    }
    return [0xe8, ...encodeLE(disp, 4)];
  }

  if (form === "mov_r_imm64" || form === "mov_r_imm") {
    const dst = ops[0];
    const value = immValue(inst, ops[1].ast, symbols, sizing);
    const extra = extraRegEncoding(inst, dst.reg, dst.reg.code & 7);
    const opcode = (desc.width === 1 ? 0xb0 : 0xb8) + extra.low3;
    return finishInstruction(inst, desc, [opcode], combineRex(extra), encodeLE(value, desc.width));
  }

  if (form === "xchg_acc") {
    const other = desc.accOther;
    const extra = extraRegEncoding(inst, other.reg);
    const opcode = 0x90 + (other.reg.code & 7);
    // rax with rax is 90 (nop) with a REX.W when 64-bit; still valid xchg.
    return finishInstruction(inst, desc, [opcode], combineRex(extra), []);
  }

  if (form === "push_reg" || form === "pop_reg") {
    const reg = ops[0].reg;
    const extra = extraRegEncoding(inst, reg);
    const opcode = (form === "push_reg" ? 0x50 : 0x58) + (reg.code & 7);
    return finishInstruction(inst, desc, [opcode], combineRex(extra), []);
  }

  if (form === "push_imm") {
    const value = immValue(inst, ops[0].ast, symbols, sizing);
    const bytes = desc.shortImm ? encodeLE(value, 1) : encodeLE(value, 4);
    return finishInstruction(inst, desc, desc.opcodes, combineRex(), bytes);
  }

  if (form === "bswap") {
    const reg = ops[0].reg;
    const extra = extraRegEncoding(inst, reg);
    const opcode = 0xc8 + (reg.code & 7);
    return finishInstruction(inst, desc, [0x0f, opcode], combineRex(extra), []);
  }

  if (form === "zero") {
    if (desc.op === "cwd") return finishInstruction(inst, desc, desc.opcodes, combineRex(), []);
    return finishInstruction(inst, desc, desc.opcodes, combineRex(), []);
  }

  if (form === "ret" || form === "ret_imm") {
    if (form === "ret") return finishInstruction(inst, desc, [0xc3], combineRex(), []);
    const value = immValue(inst, ops[0].ast, symbols, sizing);
    return finishInstruction(inst, desc, [0xc2], combineRex(), encodeLE(value, 2));
  }

  if (form === "alu_acc" || form === "test_acc") {
    const value = immValue(inst, ops[1].ast, symbols, sizing);
    return finishInstruction(inst, desc, desc.opcodes, combineRex(), encodeLE(value, desc.immSize));
  }

  // Remaining forms have a ModR/M byte.
  let rm;
  let regField;
  let immediate = [];
  let extraRexInfos = [];
  let opcodes = desc.opcodes;

  const opRM = (rmOp, regMeta) => encodeRM(rmOp, regMeta, desc, inst, symbols, sizing);
  const ext = code => ({ isExt: true, code });
  const regMeta = operand => {
    if (operand.kind !== "reg") throw asmError("Internal: register operand expected", ctx);
    return operand;
  };

  switch (form) {
    case "rm_reg":
      rm = opRM(ops[0], regMeta(ops[1]));
      break;
    case "reg_rm":
    case "cmovcc":
    case "movx":
    case "movsxd":
    case "lea":
    case "imul2":
    case "bsx":
    case "popcnt":
      rm = opRM(ops[1], regMeta(ops[0]));
      break;
    case "imul3":
      rm = opRM(ops[1], regMeta(ops[0]));
      immediate = encodeLE(immValue(inst, ops[2].ast, symbols, sizing), desc.immSize);
      break;
    case "test_rm_reg":
      rm = opRM(ops[0], regMeta(ops[1]));
      break;
    case "test_reg_rm":
      rm = opRM(ops[1], regMeta(ops[0]));
      break;
    case "setcc":
      rm = opRM(ops[0], ext(0));
      break;
    case "incdec":
    case "f6f7":
      rm = opRM(ops[0], ext(desc.ext));
      break;
    case "mem_imm":
      // Either mov memory,imm or mov reg64,imm32 (C7 /0). Both put destination in r/m.
      rm = opRM(ops[0], ext(desc.ext ?? 0));
      immediate = encodeLE(immValue(inst, ops[1].ast, symbols, sizing), desc.immSize);
      break;
    case "alu_imm":
    case "alu_imm8":
    case "test_imm":
      rm = opRM(ops[0], ext(desc.ext ?? 0));
      immediate = encodeLE(immValue(inst, ops[1].ast, symbols, sizing), desc.immSize);
      break;
    case "push_mem":
    case "pop_mem":
    case "jmp_rm":
    case "call_rm":
      rm = opRM(ops[0], ext(desc.ext));
      break;
    case "shift_one":
    case "shift_cl":
      rm = opRM(ops[0], ext(desc.ext));
      break;
    case "shift_imm":
      rm = opRM(ops[0], ext(desc.ext));
      immediate = encodeLE(immValue(inst, ops[1].ast, symbols, sizing), 1);
      break;
    case "bt_reg":
      rm = opRM(ops[0], regMeta(ops[1]));
      break;
    case "bt_imm":
      rm = opRM(ops[0], ext(desc.ext));
      immediate = encodeLE(immValue(inst, ops[1].ast, symbols, sizing), 1);
      break;
    default:
      throw asmError("Internal: unsupported encoding form " + form, ctx);
  }
  const rexInfo = combineRex(rm, ...extraRexInfos);
  return finishInstruction(inst, desc, opcodes, rexInfo, [...rm.bytes, ...immediate]);
}

export function instructionSize(inst, constants = {}) {
  if (!inst.desc) analyzeInstruction(inst, constants);
  const desc = inst.desc;
  if (desc.form === "jcc") return inst.short ? 2 : 6;
  if (desc.form === "jmp_rel") return inst.short ? 2 : 5;
  if (desc.form === "call_rel") return 5;
  return encodeDescriptor(inst, desc, constants, true).length;
}

export function encodeInstruction(inst, symbols, constants = {}) {
  if (!inst.desc) analyzeInstruction(inst, constants);
  return encodeDescriptor(inst, inst.desc, symbols, false);
}

export function analyzeAndSize(inst, constants = {}) {
  analyzeInstruction(inst, constants);
  return instructionSize(inst, constants);
}

export { analyzeInstruction, astHasSymbol };
