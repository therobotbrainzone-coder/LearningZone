// A small x86-64 teaching simulator.
// It models 64-bit general-purpose registers, 64-bit two's-complement
// arithmetic, four status flags, and an 8-byte-slot downward-growing stack.
// General memory operands, sub-register aliases (eax, ax, al, ...), call/ret,
// and most x86-64 instructions are intentionally outside this teaching subset.

export const R = [
  "rax", "rbx", "rcx", "rdx", "rsi", "rdi", "rbp", "rsp",
  "r8", "r9", "r10", "r11", "r12", "r13", "r14", "r15"
];
export const WORD = 8n;
export const TOP = 0x1000n;
export const LOW = TOP - 0x100n;
const U64_MAX = (1n << 64n) - 1n;
const I64_MIN = -(1n << 63n);

export const hex = value => "0x" + BigInt.asUintN(64, BigInt(value)).toString(16).toUpperCase().padStart(16, "0");

const num = x => /^-?(?:0x[0-9a-f]+|\d+)$/.test(x);
const legacy = x => /^(e[abcd]x|e[sd]i|e[sb]p|[abcd][lh]|r(?:[89]|1[0-5])[dwb])$/.test(x);

function parseNumber(text) {
  let sign = 1n, body = text;
  if (body[0] == "-") { sign = -1n; body = body.slice(1); }
  return sign * BigInt(body);
}

const fits64 = text => {
  const value = parseNumber(text);
  return value >= I64_MIN && value <= U64_MAX;
};

const normalize = value => BigInt.asIntN(64, typeof value == "bigint" ? value : typeof value == "number" ? BigInt(value) : parseNumber(String(value).toLowerCase()));

function assemble(src) {
  const prog = [], labels = {};
  src.split(/\r?\n/).forEach((raw, i) => {
    let s = raw.split(";")[0].trim().toLowerCase(), m;
    if (m = s.match(/^([a-z_]\w*):/)) {
      if (Object.hasOwn(labels, m[1])) throw Error("Line " + (i + 1) + ": label “" + m[1] + "” is used twice");
      labels[m[1]] = prog.length;
      s = s.slice(m[0].length).trim();
    }
    if (!s) return;
    const op = s.split(/\s+/)[0], a = s.slice(op.length).split(",").map(x => x.trim()).filter(Boolean);
    prog.push({op, a, line: i + 1, s});
  });
  for (const p of prog) {
    const fail = message => { throw Error("Line " + p.line + ": " + message); };
    const badRegister = p.a.find(x => legacy(x));
    if (badRegister) fail("“" + badRegister + "” is a 32-bit or partial register name; use a 64-bit register such as rax");
    if (p.a.some(x => num(x) && !fits64(x))) fail("number does not fit in 64 bits");
    if (p.op == "push") {
      if (p.a.length != 1 || !(R.includes(p.a[0]) || num(p.a[0]))) fail("push needs one 64-bit register or number");
    } else if (p.op == "pop") {
      if (p.a.length != 1 || !R.includes(p.a[0])) fail("pop needs one 64-bit register");
    } else if (/^(jmp|je|jne|jg|jl|jge|jle|ja|jae|jb|jbe)$/.test(p.op)) {
      if (p.a.length != 1 || !Object.hasOwn(labels, p.a[0])) fail("jump needs an existing label");
    } else if (/^(inc|dec)$/.test(p.op)) {
      if (p.a.length != 1 || !R.includes(p.a[0])) fail(p.op + " needs one 64-bit register");
    } else if (/^(mov|add|sub|imul|and|or|xor|cmp)$/.test(p.op)) {
      if (p.a.length != 2 || !R.includes(p.a[0]) || !(R.includes(p.a[1]) || num(p.a[1]))) fail("use " + p.op + " destination register, source register or number");
    } else fail("unknown instruction “" + p.op + "”");
  }
  return {prog, labels};
}

const val = (registers, value) => R.includes(value) ? registers[value] : normalize(parseNumber(value));

function add64(a, b) {
  const unsigned = BigInt.asUintN(64, a) + BigInt.asUintN(64, b);
  const v = BigInt.asIntN(64, unsigned);
  return {
    v,
    cf: unsigned > U64_MAX ? 1 : 0,
    of: (a < 0n) === (b < 0n) && (v < 0n) !== (a < 0n) ? 1 : 0
  };
}

function sub64(a, b) {
  const ua = BigInt.asUintN(64, a), ub = BigInt.asUintN(64, b);
  const v = BigInt.asIntN(64, ua - ub);
  return {
    v,
    cf: ua < ub ? 1 : 0,
    of: (a < 0n) !== (b < 0n) && (v < 0n) !== (a < 0n) ? 1 : 0
  };
}

export function createMachine(src, initialRegisters = {}) {
  const {prog, labels} = assemble(src);
  const registers = Object.fromEntries(R.map(name => [name, 0n]));
  registers.rsp = TOP;
  for (const [name, raw] of Object.entries(initialRegisters)) {
    if (!R.includes(name)) {
      const hint = legacy(name) ? " Use the 64-bit name such as rax." : "";
      throw Error("Unknown register “" + name + "”." + hint);
    }
    registers[name] = normalize(raw);
  }
  return {prog, labels, src, mem: {}, r: registers, f: {ZF: 0, SF: 0, CF: 0, OF: 0}, pc: 0, n: 0, hot: ""};
}

export function tickMachine(m) {
  const p = m.prog[m.pc];
  if (!p) throw Error("There is no instruction at program counter " + m.pc);
  m.pc++; m.n++; m.hot = "";
  const {op, a} = p, {r, f} = m;
  if (op[0] == "j") {
    const lt = f.SF !== f.OF;
    const go = {
      jmp: true,
      je: f.ZF === 1,
      jne: f.ZF === 0,
      jg: f.ZF === 0 && !lt,
      jl: lt,
      jge: !lt,
      jle: f.ZF === 1 || lt,
      ja: f.CF === 0 && f.ZF === 0,
      jae: f.CF === 0,
      jb: f.CF === 1,
      jbe: f.CF === 1 || f.ZF === 1
    }[op];
    if (go) m.pc = m.labels[a[0]];
    return;
  }
  if (op == "push" || op == "pop") {
    const at = op == "push" ? r.rsp - WORD : r.rsp;
    if (op == "pop" && r.rsp === TOP) throw Error("Line " + p.line + ": the stack is empty, nothing to pop");
    if (at < LOW || at >= TOP || at % WORD !== 0n) {
      const overflow = op == "push" && at < LOW && r.rsp >= LOW && r.rsp < TOP;
      throw Error("Line " + p.line + ": " + (overflow ? "stack overflow" : "rsp does not point to an 8-byte-aligned address inside the stack"));
    }
    if (op == "push") {
      m.mem[at] = val(r, a[0]);
      r.rsp = at;
      m.hot = "rsp";
    } else {
      const v = m.mem[at] ?? 0n;
      r.rsp += WORD;
      r[a[0]] = v;
      m.hot = a[0] + " rsp";
    }
    return;
  }
  const d = a[0], x = r[d];
  let y = 1n;
  if (a[1] !== undefined) y = val(r, a[1]);
  if (op == "mov") { r[d] = y; m.hot = d; return; }
  let v;
  if (op == "add" || op == "inc") {
    const result = add64(x, y);
    v = result.v;
    if (op == "add") f.CF = result.cf;
    f.OF = result.of;
  } else if (op == "sub" || op == "dec" || op == "cmp") {
    const result = sub64(x, y);
    v = result.v;
    if (op != "dec") f.CF = result.cf;
    f.OF = result.of;
  } else if (op == "imul") {
    const product = x * y;
    v = BigInt.asIntN(64, product);
    f.CF = f.OF = product !== v ? 1 : 0;
    r[d] = v;
    m.hot = d;
    return;
  } else {
    v = BigInt.asIntN(64, op == "and" ? x & y : op == "or" ? x | y : x ^ y);
    f.CF = f.OF = 0;
  }
  f.ZF = v === 0n ? 1 : 0;
  f.SF = v < 0n ? 1 : 0;
  if (op != "cmp") { r[d] = v; m.hot = d; }
}
