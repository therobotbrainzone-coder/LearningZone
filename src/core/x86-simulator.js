export const R = ["eax", "ebx", "ecx", "edx", "esi", "edi", "esp"];
export const TOP = 0x1000;
export const LOW = TOP - 256;
export const hex = value => "0x" + (value >>> 0).toString(16).toUpperCase().padStart(4, "0");

function assemble(src) {
  const prog = [], labels = {};
  src.split("\n").forEach((raw, i) => {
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
  const num = x => /^-?(0x[0-9a-f]+|\d+)$/.test(x);
  for (const p of prog) {
    const fail = message => { throw Error("Line " + p.line + ": " + message); };
    if (p.a.some(x => num(x) && Math.abs(Number(x.replace("-", ""))) > (x[0] == "-" ? 0x80000000 : 0xffffffff))) fail("number does not fit in 32 bits");
    if (p.op == "push") {
      if (p.a.length != 1 || !(R.includes(p.a[0]) || num(p.a[0]))) fail("push needs one register or number");
    } else if (p.op == "pop") {
      if (p.a.length != 1 || !R.includes(p.a[0])) fail("pop needs one register");
    } else if (/^(jmp|je|jne|jg|jl|jge|jle)$/.test(p.op)) {
      if (p.a.length != 1 || !Object.hasOwn(labels, p.a[0])) fail("jump needs an existing label");
    } else if (/^(inc|dec)$/.test(p.op)) {
      if (p.a.length != 1 || !R.includes(p.a[0])) fail(p.op + " needs one register");
    } else if (/^(mov|add|sub|imul|and|or|xor|cmp)$/.test(p.op)) {
      if (p.a.length != 2 || !R.includes(p.a[0]) || !(R.includes(p.a[1]) || num(p.a[1]))) fail("use " + p.op + " register, register or number");
    } else fail("unknown instruction “" + p.op + "”");
  }
  return {prog, labels};
}

const val = (registers, value) => R.includes(value) ? registers[value] | 0 : (value[0] == "-" ? -Number(value.slice(1)) : Number(value)) | 0;

export function createMachine(src, initialRegisters = {}) {
  const registers = {...Object.fromEntries(R.map(name => [name, 0])), esp: TOP, ...initialRegisters};
  return {...assemble(src), src, mem: {}, r: registers, f: {ZF: 0, SF: 0, CF: 0, OF: 0}, pc: 0, n: 0, hot: ""};
}

export function tickMachine(m) {
  const p = m.prog[m.pc++]; m.n++; m.hot = "";
  const {op, a} = p, {r, f} = m;
  if (op[0] == "j") {
    const lt = f.SF != f.OF, go = {jmp: 1, je: f.ZF, jne: !f.ZF, jg: !f.ZF && !lt, jl: lt, jge: !lt, jle: f.ZF || lt}[op];
    if (go) m.pc = m.labels[a[0]];
    return;
  }
  if (op == "push" || op == "pop") {
    const at = op == "push" ? r.esp - 4 : r.esp;
    if (op == "pop" && r.esp == TOP) throw Error("Line " + p.line + ": the stack is empty, nothing to pop");
    if (at < LOW || at >= TOP || at % 4) throw Error("Line " + p.line + ": " + (op == "push" && at == LOW - 4 ? "stack overflow" : "esp does not point into the stack"));
    if (op == "push") { m.mem[at] = val(r, a[0]); r.esp = at; m.hot = "esp"; }
    else { const v = m.mem[at] | 0; r.esp += 4; r[a[0]] = v; m.hot = a[0] + " esp"; }
    return;
  }
  const d = a[0], x = r[d] | 0;
  let y = 1;
  if (a[1] !== undefined) y = val(r, a[1]);
  if (op == "mov") { r[d] = y; m.hot = d; return; }
  let v, full;
  if (op == "add" || op == "inc") { full = x + y; v = full | 0; f.OF = +(full != v); if (op == "add") f.CF = +((x >>> 0) + (y >>> 0) > 0xffffffff); }
  else if (op == "sub" || op == "dec" || op == "cmp") { full = x - y; v = full | 0; f.OF = +(full != v); if (op != "dec") f.CF = +((x >>> 0) < (y >>> 0)); }
  else if (op == "imul") { v = Math.imul(x, y); f.CF = f.OF = +(BigInt(x) * BigInt(y) != BigInt(v)); r[d] = v; m.hot = d; return; }
  else { v = op == "and" ? x & y : op == "or" ? x | y : x ^ y; f.CF = f.OF = 0; }
  f.ZF = +(v == 0); f.SF = +(v < 0);
  if (op != "cmp") { r[d] = v; m.hot = d; }
}
