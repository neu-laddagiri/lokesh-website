/**
 * A BA II Plus, as far as the story and a curious reader need it, after the BA II PLUS Guidebook: the standard
 * calculator in chain mode (the calculator's default: operations run in the order they are keyed, so 3 + 2 x 4 is
 * 20), the five TVM keys with P/Y, C/Y and BGN/END, the cash flow worksheet with NPV and IRR, ten memories, the
 * decimal format, the last answer, and reset. Worksheets the story never opens (amortization, bond, depreciation,
 * statistics, dates and so on) do nothing here.
 *
 * Pure: press(state, key) returns a new state and display(state) what the LCD shows. Nothing in here knows about
 * three.js or the page.
 *
 * Unlike a calculator straight out of its box (P/Y = C/Y = 12), this one starts at P/Y = C/Y = 1, the way a
 * course's annual examples are worked; RESET restores the factory 12.
 */

export type KeyId =
  | "cpt" | "enter" | "up" | "down" | "onoff"
  | "2nd" | "cf" | "npv" | "irr" | "bksp"
  | "n" | "iy" | "pv" | "pmt" | "fv"
  | "pct" | "sqrt" | "sq" | "recip" | "div"
  | "inv" | "lpar" | "rpar" | "pow" | "mul"
  | "ln" | "7" | "8" | "9" | "sub"
  | "sto" | "4" | "5" | "6" | "add"
  | "rcl" | "1" | "2" | "3" | "eq"
  | "clr" | "0" | "dot" | "neg";

type Op = "add" | "sub" | "mul" | "div" | "pow" | "npr" | "ncr";
type Frame = { acc: number | null; op: Op | null };
type Tvm = { n: number; iy: number; pv: number; pmt: number; fv: number };
type TvmKey = keyof Tvm;

type Mode =
  | { kind: "std" }
  /** Cash flows: 0 is CFo, then C01, F01, C02, F02 ... */
  | { kind: "cf"; at: number }
  /** NPV: 0 is I (the rate), 1 is NPV. */
  | { kind: "npv"; at: number }
  | { kind: "irr" }
  /** 0 is P/Y, 1 is C/Y. */
  | { kind: "py"; at: number }
  | { kind: "bgn" }
  | { kind: "fmt" }
  | { kind: "rst" };

export type Calc = {
  on: boolean;
  mode: Mode;
  second: boolean;
  inv: boolean;
  hyp: boolean;
  compute: boolean;
  /** The number being keyed, as typed ("-1000", "0.09", "12."), or null. */
  entry: string | null;
  /** The value on display when nothing is being keyed. */
  x: number;
  /** A TVM label left on the display in standard mode ("PV"), or null. */
  label: string | null;
  assigned: boolean;
  computed: boolean;
  /** Chain arithmetic: frames[0] is the expression, each open parenthesis adds one. */
  frames: Frame[];
  /** The last key was a binary operation (a second one replaces it). */
  opLast: boolean;
  mem: "sto" | "rcl" | null;
  tvm: Tvm;
  py: number;
  cy: number;
  bgn: boolean;
  /** Cash flows after CFo: amount and frequency. */
  cf0: number;
  flows: { c: number; f: number }[];
  rate: number;
  npv: number | null;
  irr: number | null;
  /** Which TVM values were computed (the * indicator stays with them). */
  tvmComputed: TvmKey | null;
  memory: number[];
  dec: number;
  ans: number;
  seed: number;
  error: number | null;
};

export const START: Calc = {
  on: false,
  mode: { kind: "std" },
  second: false,
  inv: false,
  hyp: false,
  compute: false,
  entry: null,
  x: 0,
  label: null,
  assigned: false,
  computed: false,
  frames: [{ acc: null, op: null }],
  opLast: false,
  mem: null,
  tvm: { n: 0, iy: 0, pv: 0, pmt: 0, fv: 0 },
  py: 1,
  cy: 1,
  bgn: false,
  cf0: 0,
  flows: [],
  rate: 0,
  npv: null,
  irr: null,
  tvmComputed: null,
  memory: Array.from({ length: 10 }, () => 0),
  dec: 2,
  ans: 0,
  seed: 0x2201,
  error: null,
};

const TVM_LABEL: Record<TvmKey, string> = { n: "N", iy: "I/Y", pv: "PV", pmt: "PMT", fv: "FV" };
const DIGIT: Partial<Record<KeyId, string>> = { "0": "0", "1": "1", "2": "2", "3": "3", "4": "4", "5": "5", "6": "6", "7": "7", "8": "8", "9": "9" };
const BINARY: Partial<Record<KeyId, Op>> = { add: "add", sub: "sub", mul: "mul", div: "div", pow: "pow" };

/* ---------------------------------------------------------------- numbers */

const MAX = 9.9999999999999e99;

class CalcError extends Error {
  constructor(public code: number) {
    super(`Error ${code}`);
  }
}

function check(v: number): number {
  if (!Number.isFinite(v) || Math.abs(v) > MAX) throw new CalcError(1);
  // 13 significant digits inside, like the calculator.
  return v === 0 ? 0 : Number(v.toPrecision(13));
}

function fact(n: number) {
  if (!Number.isInteger(n) || n < 0 || n > 69) throw new CalcError(2);
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function apply(a: number, op: Op, b: number): number {
  switch (op) {
    case "add":
      return check(a + b);
    case "sub":
      return check(a - b);
    case "mul":
      return check(a * b);
    case "div":
      if (b === 0) throw new CalcError(2);
      return check(a / b);
    case "pow": {
      if (a < 0 && !Number.isInteger(b) && !Number.isInteger(1 / b)) throw new CalcError(2);
      if (a < 0) {
        const r = Math.abs(a) ** b;
        const odd = Number.isInteger(b) ? Math.abs(b) % 2 === 1 : Math.abs(1 / b) % 2 === 1;
        return check(odd ? -r : r);
      }
      return check(a ** b);
    }
    case "npr":
      return check(fact(a) / fact(a - b));
    case "ncr":
      return check(fact(a) / (fact(b) * fact(a - b)));
  }
}

/* ---------------------------------------------------------------- TVM and cash flows */

/** The rate per payment period, from I/Y, P/Y and C/Y. */
function periodic(iy: number, py: number, cy: number) {
  return (1 + iy / (100 * cy)) ** (cy / py) - 1;
}

/** The TVM equation's residual: zero when the five values agree (TI's sign convention). */
function tvmResidual(t: Tvm, i: number, bgn: boolean) {
  if (Math.abs(i) < 1e-12) return t.pv + t.pmt * t.n + t.fv;
  const v = (1 + i) ** -t.n;
  return t.pv + (1 + (bgn ? i : 0)) * t.pmt * ((1 - v) / i) + t.fv * v;
}

function solveTvm(s: Calc, k: TvmKey): number {
  const t = s.tvm;
  if (s.py <= 0 || s.cy <= 0) throw new CalcError(5);
  const i = periodic(t.iy, s.py, s.cy);
  const S = s.bgn ? i : 0;
  if (k === "iy") {
    const f = (r: number) => tvmResidual(t, r, s.bgn);
    const r = root(f, -0.99, 100);
    if (r === null) throw new CalcError(5);
    return check(100 * s.cy * ((1 + r) ** (s.py / s.cy) - 1));
  }
  if (Math.abs(i) < 1e-12) {
    if (k === "pv") return check(-(t.pmt * t.n + t.fv));
    if (k === "fv") return check(-(t.pv + t.pmt * t.n));
    if (k === "pmt") {
      if (t.n === 0) throw new CalcError(5);
      return check(-(t.pv + t.fv) / t.n);
    }
    if (t.pmt === 0) throw new CalcError(5);
    return check(-(t.pv + t.fv) / t.pmt);
  }
  const v = (1 + i) ** -t.n;
  const a = (1 - v) / i;
  switch (k) {
    case "pv":
      return check(-((1 + S) * t.pmt * a + t.fv * v));
    case "fv":
      return check(-(t.pv + (1 + S) * t.pmt * a) / v);
    case "pmt":
      if (a === 0) throw new CalcError(5);
      return check(-(t.pv + t.fv * v) / ((1 + S) * a));
    case "n": {
      const k1 = ((1 + S) * t.pmt) / i;
      const u = (t.pv + k1) / (k1 - t.fv);
      if (!(u > 0)) throw new CalcError(5);
      return check(-Math.log(u) / Math.log(1 + i));
    }
  }
}

function npvAt(s: Calc, r: number) {
  let v = s.cf0;
  let period = 0;
  for (const fl of s.flows) {
    for (let k = 0; k < fl.f; k++) {
      period++;
      v += fl.c / (1 + r) ** period;
    }
  }
  return v;
}

/** A root of f in (lo, hi): scan for a sign change nearest zero, then bisect. Null if there is none. */
function root(f: (r: number) => number, lo: number, hi: number): number | null {
  const steps = 4000;
  let best: [number, number] | null = null;
  let prevR = lo;
  let prevF = f(lo);
  for (let k = 1; k <= steps; k++) {
    // Denser near zero, where rates live.
    const u = k / steps;
    const r = lo + (hi - lo) * u * u;
    const fr = f(r);
    if (Number.isFinite(prevF) && Number.isFinite(fr) && Math.sign(fr) !== Math.sign(prevF)) {
      if (!best || Math.abs(prevR) < Math.abs(best[0])) best = [prevR, r];
      break;
    }
    prevR = r;
    prevF = fr;
  }
  if (!best) return null;
  let [a, b] = best;
  let fa = f(a);
  for (let k = 0; k < 200; k++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (Math.sign(fm) === Math.sign(fa)) {
      a = m;
      fa = fm;
    } else b = m;
  }
  return (a + b) / 2;
}

/* ---------------------------------------------------------------- the cash flow worksheet's variables */

/** The label and value of cash flow variable `at` (CFo, C01, F01, ...). */
function cfVar(s: Calc, at: number): { label: string; value: number; freq: boolean } {
  if (at === 0) return { label: "CFo", value: s.cf0, freq: false };
  const j = Math.ceil(at / 2);
  const nn = String(j).padStart(2, "0");
  const fl = s.flows[j - 1];
  return at % 2 === 1 ? { label: `C${nn}`, value: fl?.c ?? 0, freq: false } : { label: `F${nn}`, value: fl?.f ?? 1, freq: true };
}

/** The last variable ↓ can reach: the next empty Cnn after the flows entered. */
const cfLast = (s: Calc) => Math.min(48, s.flows.length * 2 + 1);

/* ---------------------------------------------------------------- pressing a key */

const valueOf = (s: Calc) => (s.entry !== null ? Number(s.entry) : s.x);

function fresh(s: Calc): Calc {
  return { ...s, frames: [{ acc: null, op: null }], opLast: false, compute: false };
}

/** The value now shown for the current worksheet variable (after an entry is dropped). */
function showVar(s: Calc): Calc {
  const m = s.mode;
  switch (m.kind) {
    case "cf":
      return { ...s, x: cfVar(s, m.at).value, entry: null, assigned: true, computed: false };
    case "npv":
      return m.at === 0
        ? { ...s, x: s.rate, entry: null, assigned: true, computed: false }
        : { ...s, x: s.npv ?? 0, entry: null, assigned: s.npv !== null, computed: s.npv !== null };
    case "irr":
      return { ...s, x: s.irr ?? 0, entry: null, assigned: s.irr !== null, computed: s.irr !== null };
    case "py":
      return { ...s, x: m.at === 0 ? s.py : s.cy, entry: null, assigned: true, computed: false };
    case "fmt":
      return { ...s, x: s.dec, entry: null, assigned: true, computed: false };
    default:
      return { ...s, entry: null };
  }
}

function toStandard(s: Calc): Calc {
  return fresh({ ...s, mode: { kind: "std" }, entry: null, x: 0, label: null, assigned: false, computed: false, mem: null });
}

/** Assign the entry (or the value on display) to the current worksheet variable. */
function enter(s: Calc): Calc {
  const m = s.mode;
  const v = valueOf(s);
  switch (m.kind) {
    case "cf": {
      if (m.at === 0) return { ...s, cf0: v, npv: null, irr: null, x: v, entry: null, assigned: true };
      const j = Math.ceil(m.at / 2) - 1;
      const flows = s.flows.map((f) => ({ ...f }));
      if (m.at % 2 === 1) {
        if (j >= flows.length) flows.push({ c: v, f: 1 });
        else flows[j].c = v;
      } else {
        if (!Number.isInteger(v) || v < 1 || v > 9999) throw new CalcError(6);
        if (j >= flows.length) return s;
        flows[j].f = v;
      }
      return { ...s, flows, npv: null, irr: null, x: v, entry: null, assigned: true };
    }
    case "npv":
      if (m.at !== 0) return s;
      return { ...s, rate: v, npv: null, x: v, entry: null, assigned: true };
    case "py": {
      if (v <= 0) throw new CalcError(5);
      // Setting P/Y sets C/Y to match, as on the calculator.
      return m.at === 0 ? { ...s, py: v, cy: v, x: v, entry: null, assigned: true } : { ...s, cy: v, x: v, entry: null, assigned: true };
    }
    case "fmt": {
      const d = Math.round(v);
      if (d < 0 || d > 9) return s;
      return { ...s, dec: d, x: d, entry: null, assigned: true };
    }
    case "rst":
      return { ...START, on: true, py: 12, cy: 12, seed: s.seed, x: 0 };
    default:
      return s;
  }
}

function unary(s: Calc, f: (v: number) => number): Calc {
  const r = check(f(valueOf(s)));
  return { ...s, x: r, entry: null, label: s.mode.kind === "std" ? null : s.label, assigned: false, computed: false, opLast: false };
}

function binary(s: Calc, op: Op): Calc {
  const frames = s.frames.map((f) => ({ ...f }));
  const top = frames[frames.length - 1];
  if (s.opLast && s.entry === null) {
    top.op = op;
    return { ...s, frames };
  }
  if (frames.reduce((n, f) => n + (f.op ? 1 : 0), 0) >= 8) throw new CalcError(3);
  const v = valueOf(s);
  top.acc = top.op && top.acc !== null ? apply(top.acc, top.op, v) : v;
  top.op = op;
  return { ...s, frames, x: top.acc, entry: null, label: s.mode.kind === "std" ? null : s.label, assigned: false, computed: false, opLast: true };
}

function close(s: Calc): Calc {
  if (s.frames.length < 2) return s;
  const frames = s.frames.map((f) => ({ ...f }));
  const top = frames.pop()!;
  const v = valueOf(s);
  const r = top.op && top.acc !== null ? apply(top.acc, top.op, v) : v;
  return { ...s, frames, x: r, entry: null, opLast: false, assigned: false, computed: false };
}

function equals(s: Calc): Calc {
  let v = valueOf(s);
  for (let i = s.frames.length - 1; i >= 0; i--) {
    const f = s.frames[i];
    if (f.op && f.acc !== null) v = apply(f.acc, f.op, v);
  }
  return { ...s, frames: [{ acc: null, op: null }], x: v, ans: v, entry: null, opLast: false, label: s.mode.kind === "std" ? null : s.label, assigned: false, computed: false };
}

function percent(s: Calc): Calc {
  const top = s.frames[s.frames.length - 1];
  const v = valueOf(s);
  // A percent add-on or discount (498 + 7 %) shows the amount; otherwise x %  is x / 100.
  const r = top.op && top.acc !== null && (top.op === "add" || top.op === "sub") ? (top.acc * v) / 100 : v / 100;
  return { ...s, x: check(r), entry: null, assigned: false, computed: false, opLast: false };
}

function digit(s: Calc, d: string): Calc {
  if (s.mem) {
    const i = Number(d);
    if (s.mem === "sto") {
      const memory = s.memory.slice();
      memory[i] = valueOf(s);
      return { ...s, memory, mem: null, x: valueOf(s), entry: null };
    }
    return { ...s, mem: null, x: s.memory[i], entry: null, label: s.mode.kind === "std" ? null : s.label, assigned: false, computed: false, opLast: false };
  }
  let e = s.entry;
  if (e === null) e = d === "." ? "0." : d;
  else {
    const digits = e.replace(/[^0-9]/g, "").length;
    if (d === "." && e.includes(".")) return s;
    if (d !== "." && digits >= 10) return s;
    if (e === "0" && d !== ".") e = d;
    else if (e === "-0" && d !== ".") e = `-${d}`;
    else e += d;
  }
  return { ...s, entry: e, label: s.mode.kind === "std" ? null : s.label, assigned: false, computed: false, opLast: false, compute: false };
}

function rand(s: Calc): Calc {
  const seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return { ...s, seed, x: Number((seed / 4294967296).toPrecision(10)), entry: null, assigned: false, computed: false, opLast: false };
}

const DEG = Math.PI / 180;

/** Press a key. Errors show as Error n until CE|C. */
export function press(s: Calc, key: KeyId): Calc {
  if (!s.on) return key === "onoff" ? { ...toStandard({ ...s, on: true }), error: null, second: false, inv: false, hyp: false } : s;
  if (key === "onoff") return { ...s, on: false, second: false, inv: false, hyp: false, compute: false, entry: null, error: null, mem: null };
  if (s.error !== null) {
    if (key !== "clr") return s;
    const cleared = { ...s, error: null, second: false };
    return s.mode.kind === "std" ? toStandard(cleared) : showVar(cleared);
  }
  try {
    const second = s.second;
    const t: Calc = { ...s, second: false };
    const out = second ? pressSecond(t, key) : pressFirst(t, key);
    // INV and HYP last for one operation.
    if (key !== "inv" && key !== "2nd") return { ...out, inv: false, hyp: false };
    return out;
  } catch (e) {
    if (e instanceof CalcError) return { ...s, second: false, error: e.code, entry: null, compute: false };
    throw e;
  }
}

function pressFirst(s: Calc, key: KeyId): Calc {
  const d = DIGIT[key];
  if (d !== undefined) return digit(s, d);
  const op = BINARY[key];
  if (op) return binary(s, op);
  switch (key) {
    case "2nd":
      return { ...s, second: true };
    case "dot":
      return digit(s, ".");
    case "neg":
      if (s.entry !== null) return { ...s, entry: s.entry.startsWith("-") ? s.entry.slice(1) : `-${s.entry}` };
      return { ...s, x: -s.x, assigned: false, computed: false };
    case "bksp": {
      if (s.entry === null) return s;
      const e = s.entry.slice(0, -1);
      return e === "" || e === "-" ? { ...s, entry: null, x: 0 } : { ...s, entry: e };
    }
    case "clr":
      if (s.mem) return { ...s, mem: null };
      if (s.mode.kind === "rst") return toStandard(s);
      if (s.entry !== null) return s.mode.kind === "std" ? { ...s, entry: null, x: 0 } : showVar(s);
      return s.mode.kind === "std" ? toStandard(s) : { ...s, compute: false };
    case "cpt": {
      const m = s.mode;
      if (m.kind === "npv" && m.at === 1) {
        const npv = check(npvAt(s, s.rate / 100));
        return { ...s, npv, x: npv, entry: null, assigned: true, computed: true, compute: false };
      }
      if (m.kind === "irr") {
        if (!s.flows.length) throw new CalcError(5);
        const signs = new Set([Math.sign(s.cf0), ...s.flows.map((f) => Math.sign(f.c))].filter((v) => v !== 0));
        if (signs.size < 2) throw new CalcError(5);
        const r = root((x) => npvAt(s, x), -0.99, 10);
        if (r === null) throw new CalcError(7);
        const irr = check(r * 100);
        return { ...s, irr, x: irr, entry: null, assigned: true, computed: true, compute: false };
      }
      if (m.kind === "std") return { ...s, compute: true };
      return s;
    }
    case "enter":
      return enter(s);
    case "up":
    case "down": {
      const dir = key === "down" ? 1 : -1;
      const m = s.mode;
      if (m.kind === "cf") return showVar({ ...s, mode: { kind: "cf", at: Math.max(0, Math.min(cfLast(s), m.at + dir)) } });
      if (m.kind === "npv") return showVar({ ...s, mode: { kind: "npv", at: Math.max(0, Math.min(1, m.at + dir)) } });
      if (m.kind === "py") return showVar({ ...s, mode: { kind: "py", at: Math.max(0, Math.min(1, m.at + dir)) } });
      return s;
    }
    case "cf":
      return showVar(fresh({ ...s, mode: { kind: "cf", at: 0 }, label: null }));
    case "npv":
      return showVar(fresh({ ...s, mode: { kind: "npv", at: 0 }, label: null }));
    case "irr":
      return showVar(fresh({ ...s, mode: { kind: "irr" }, label: null }));
    case "n":
    case "iy":
    case "pv":
    case "pmt":
    case "fv": {
      const k = key as TvmKey;
      const base = s.mode.kind === "std" ? s : { ...s, mode: { kind: "std" } as Mode };
      if (s.compute) {
        const v = solveTvm(base, k);
        return fresh({ ...base, tvm: { ...base.tvm, [k]: v }, tvmComputed: k, x: v, entry: null, label: TVM_LABEL[k], assigned: true, computed: true });
      }
      const v = valueOf(s);
      return fresh({
        ...base,
        tvm: { ...base.tvm, [k]: v },
        tvmComputed: base.tvmComputed === k ? null : base.tvmComputed,
        x: v,
        entry: null,
        label: TVM_LABEL[k],
        assigned: true,
        computed: false,
      });
    }
    case "pct":
      return percent(s);
    case "sqrt":
      return unary(s, (v) => {
        if (v < 0) throw new CalcError(2);
        return Math.sqrt(v);
      });
    case "sq":
      return unary(s, (v) => v * v);
    case "recip":
      return unary(s, (v) => {
        if (v === 0) throw new CalcError(2);
        return 1 / v;
      });
    case "ln":
      return unary(s, (v) => {
        if (s.inv) return Math.exp(v);
        if (v <= 0) throw new CalcError(2);
        return Math.log(v);
      });
    case "inv":
      return { ...s, inv: !s.inv };
    case "lpar":
      if (s.frames.length >= 16) throw new CalcError(3);
      return { ...s, frames: [...s.frames.map((f) => ({ ...f })), { acc: null, op: null }], entry: null, opLast: false };
    case "rpar":
      return close(s);
    case "eq":
      return equals(s);
    case "sto":
      return { ...s, mem: "sto" };
    case "rcl":
      return { ...s, mem: "rcl" };
    default:
      return s;
  }
}

function trig(s: Calc, fn: "sin" | "cos" | "tan"): Calc {
  return unary(s, (v) => {
    if (s.hyp) {
      if (s.inv) return fn === "sin" ? Math.asinh(v) : fn === "cos" ? Math.acosh(v) : Math.atanh(v);
      return fn === "sin" ? Math.sinh(v) : fn === "cos" ? Math.cosh(v) : Math.tanh(v);
    }
    if (s.inv) {
      const r = fn === "sin" ? Math.asin(v) : fn === "cos" ? Math.acos(v) : Math.atan(v);
      if (Number.isNaN(r)) throw new CalcError(2);
      return r / DEG;
    }
    const r = fn === "sin" ? Math.sin(v * DEG) : fn === "cos" ? Math.cos(v * DEG) : Math.tan(v * DEG);
    return Math.abs(r) < 1e-12 ? 0 : r;
  });
}

function pressSecond(s: Calc, key: KeyId): Calc {
  switch (key) {
    case "2nd":
      return s;
    case "cpt":
      return toStandard(s);
    case "fv":
      return toStandard({ ...s, tvm: { n: 0, iy: 0, pv: 0, pmt: 0, fv: 0 }, tvmComputed: null });
    case "clr": {
      const m = s.mode.kind;
      if (m === "cf" || m === "npv" || m === "irr")
        return showVar({ ...s, cf0: 0, flows: [], rate: 0, npv: null, irr: null, mode: m === "cf" ? { kind: "cf", at: 0 } : s.mode, entry: null });
      if (m === "py") return showVar({ ...s, py: 12, cy: 12, mode: { kind: "py", at: 0 } });
      return s;
    }
    case "iy":
      return showVar(fresh({ ...s, mode: { kind: "py", at: 0 }, label: null }));
    case "pmt":
      return fresh({ ...s, mode: { kind: "bgn" }, entry: null, label: null });
    case "enter":
      if (s.mode.kind === "bgn") return { ...s, bgn: !s.bgn };
      return s;
    case "dot":
      return showVar(fresh({ ...s, mode: { kind: "fmt" }, label: null }));
    case "neg":
      return fresh({ ...s, mode: { kind: "rst" }, entry: null, label: null });
    case "n":
      return unary(s, (v) => v * s.py);
    case "eq":
      return { ...s, x: s.ans, entry: null, assigned: false, computed: false, opLast: false };
    case "ln":
      return unary(s, (v) => Math.exp(v));
    case "mul":
      return unary(s, (v) => fact(v));
    case "sub":
      return binary(s, "npr");
    case "add":
      return binary(s, "ncr");
    case "div":
      return rand(s);
    case "sto": {
      const k = 10 ** Math.min(s.dec, 9);
      return unary(s, (v) => (s.dec === 9 ? v : Math.round(v * k) / k));
    }
    case "inv":
      return { ...s, hyp: !s.hyp };
    case "lpar":
      return trig(s, "sin");
    case "rpar":
      return trig(s, "cos");
    case "pow":
      return trig(s, "tan");
    case "up":
    case "down": {
      // DEL and INS: delete or insert a cash flow (Cnn and its Fnn).
      const m = s.mode;
      if (m.kind !== "cf" || m.at === 0) return s;
      const j = Math.ceil(m.at / 2) - 1;
      const flows = s.flows.map((f) => ({ ...f }));
      if (key === "up") {
        if (j >= flows.length) return s;
        flows.splice(j, 1);
      } else {
        if (flows.length >= 24 || j > flows.length) return s;
        flows.splice(j, 0, { c: 0, f: 1 });
      }
      return showVar({ ...s, flows, npv: null, irr: null, mode: { kind: "cf", at: j * 2 + 1 } });
    }
    default:
      // Worksheets this model leaves out.
      return s;
  }
}

/* ---------------------------------------------------------------- the display */

export type Display = {
  on: boolean;
  /** Up to three characters left of the number (CFo, I/Y, NPV), or "". */
  label: string;
  /** The = after the label: the value is assigned to it. */
  eq: boolean;
  /** A word in place of the number (END, BGN, RST ?, Error 5), or null. */
  word: string | null;
  /** Digits with separators and decimal point ("1,000.00"), no sign. */
  value: string;
  neg: boolean;
  /** The value was computed (the small * at the top right). */
  star: boolean;
  ind: {
    second: boolean;
    inv: boolean;
    hyp: boolean;
    compute: boolean;
    enter: boolean;
    set: boolean;
    updown: boolean;
    del: boolean;
    ins: boolean;
    bgn: boolean;
  };
};

function group(int: string) {
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** A value as the calculator shows it: dec places (9: floating), US separators, ten digits at most. */
export function formatValue(v: number, dec: number): { neg: boolean; text: string } {
  const neg = v < 0 && Math.abs(v) >= 5 * 10 ** -(Math.min(dec, 9) + 1);
  const a = Math.abs(v);
  if (a !== 0 && (a >= 1e10 || (dec === 9 && a < 1e-9))) {
    // Scientific: mantissa and a two-digit exponent.
    const [m, e] = a.toExponential(5).split("e");
    return { neg, text: `${m.replace(/0+$/, "").replace(/\.$/, ".")} ${Number(e) < 0 ? "-" : ""}${String(Math.abs(Number(e))).padStart(2, "0")}` };
  }
  const intDigits = a < 1 ? 1 : Math.floor(Math.log10(a)) + 1;
  let places = dec === 9 ? Math.max(0, 10 - intDigits) : Math.min(dec, Math.max(0, 10 - intDigits));
  let s = a.toFixed(places);
  if (dec === 9 && s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, ".");
  if (dec !== 9 && places === 0) s += ".";
  const [int, frac] = s.split(".");
  places = frac?.length ?? 0;
  return { neg, text: `${group(int)}.${frac ?? ""}` };
}

function entryText(e: string): { neg: boolean; text: string } {
  const neg = e.startsWith("-");
  const body = neg ? e.slice(1) : e;
  const [int, frac] = body.split(".");
  return { neg, text: body.includes(".") ? `${group(int)}.${frac}` : group(int) };
}

export function display(s: Calc): Display {
  const off: Display["ind"] = { second: false, inv: false, hyp: false, compute: false, enter: false, set: false, updown: false, del: false, ins: false, bgn: false };
  if (!s.on) return { on: false, label: "", eq: false, word: null, value: "", neg: false, star: false, ind: off };
  const ind = { ...off, second: s.second, inv: s.inv, hyp: s.hyp, compute: s.compute, bgn: s.bgn };
  if (s.error !== null) return { on: true, label: "", eq: false, word: `Error ${s.error}`, value: "", neg: false, star: false, ind };
  const m = s.mode;
  let label = s.mode.kind === "std" ? (s.label ?? "") : "";
  let word: string | null = null;
  switch (m.kind) {
    case "cf": {
      const v = cfVar(s, m.at);
      label = v.label;
      ind.enter = true;
      ind.updown = true;
      ind.del = m.at > 0;
      ind.ins = m.at > 0;
      break;
    }
    case "npv":
      label = m.at === 0 ? "I" : "NPV";
      ind.enter = m.at === 0;
      ind.updown = true;
      break;
    case "irr":
      label = "IRR";
      break;
    case "py":
      label = m.at === 0 ? "P/Y" : "C/Y";
      ind.enter = true;
      ind.updown = true;
      break;
    case "bgn":
      word = s.bgn ? "BGN" : "END";
      ind.set = true;
      break;
    case "fmt":
      label = "DEC";
      ind.enter = true;
      break;
    case "rst":
      word = "RST ?";
      ind.enter = true;
      break;
    default:
      break;
  }
  if (word) return { on: true, label: "", eq: false, word, value: "", neg: false, star: false, ind };
  const shown = s.entry !== null ? entryText(s.entry) : formatValue(s.x, s.dec);
  return {
    on: true,
    label,
    eq: !!label && s.assigned && s.entry === null,
    word: null,
    value: shown.text,
    neg: shown.neg,
    star: s.computed && s.entry === null,
    ind,
  };
}

/** A few words for screen readers: what the display says. */
export function describe(d: Display): string {
  if (!d.on) return "Calculator off";
  if (d.word) return d.word;
  const v = `${d.neg ? "minus " : ""}${d.value.replace(/\.$/, "")}`;
  return d.label ? `${d.label} ${d.eq ? "equals " : ""}${v}${d.star ? ", computed" : ""}` : v;
}
