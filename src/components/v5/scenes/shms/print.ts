import type { DeskFonts } from "@/components/v4/desk/paint";
import { fitText } from "@/components/v4/desk/kit/text-fit";
import { SHMS, SHMS_TOTAL, WARDS, dateText } from "@/lib/v5/shms";
import { BARS, BOARD, CRITICAL_RED, GRID, LEVELS, MONTHS, PHASES, PHASE_COLORS, PLAN, RISK_CARD, TOTAL_DAYS, WARD_ROOMS, rowZ, xAt } from "./layout";
import { pen } from "@/components/v4/desk/kit/pen";

/*
 * The model's printed faces, painted on canvases in centimetres. Each canvas covers exactly its print quad from the
 * Blender kit (UV 0..1, the canvas's top edge at the far side), so (x, z) on the desk maps straight to the canvas.
 * Everything printed is from the plan (src/lib/v5/shms.ts) or plainly a drafting convention (guides, door swings).
 */

const INK = "#1b1b1b";
const inkA = (a: number) => `rgba(27, 27, 27, ${a})`;

type Sheet = { c: HTMLCanvasElement; g: CanvasRenderingContext2D; k: number; x0: number; z0: number };

/** A canvas over [x0, x1] x [z0, z1] cm at k pixels per cm. */
function sheet(x0: number, x1: number, z0: number, z1: number, k: number): Sheet {
  const c = document.createElement("canvas");
  c.width = Math.max(2, Math.round((x1 - x0) * k));
  c.height = Math.max(2, Math.round((z1 - z0) * k));
  const g = pen(c);
  g.textBaseline = "alphabetic";
  return { c, g, k: c.width / (x1 - x0), x0, z0 };
}

const X = (s: Sheet, x: number) => (x - s.x0) * s.k;
const Z = (s: Sheet, z: number) => (z - s.z0) * s.k;

function font(s: Sheet, family: string, weight: number, cm: number) {
  s.g.font = `${weight} ${(cm * s.k).toFixed(2)}px ${family}`;
}

function line(s: Sheet, x0: number, z0: number, x1: number, z1: number, color: string, wCm: number) {
  const g = s.g;
  g.strokeStyle = color;
  g.lineWidth = Math.max(1, wCm * s.k);
  g.beginPath();
  g.moveTo(X(s, x0), Z(s, z0));
  g.lineTo(X(s, x1), Z(s, z1));
  g.stroke();
}

function text(s: Sheet, str: string, x: number, z: number, color: string, align: CanvasTextAlign = "left") {
  s.g.fillStyle = color;
  s.g.textAlign = align;
  s.g.fillText(str, X(s, x), Z(s, z));
}

/** Text sized down (from `cm`) until it fits `maxCm`. */
function fitted(s: Sheet, family: string, weight: number, cm: number, str: string, maxCm: number) {
  fitText(s.g, str, (px) => (s.g.font = `${weight} ${px}px ${family}`), Math.round(cm * s.k), maxCm * s.k, 1);
}

function roundRect(s: Sheet, x0: number, z0: number, x1: number, z1: number, rCm: number) {
  s.g.beginPath();
  s.g.roundRect(X(s, x0), Z(s, z0), (x1 - x0) * s.k, (z1 - z0) * s.k, rCm * s.k);
}

/* ---------------------------------------------------------------- the board's face */

const lastRow = BARS[BARS.length - 1].row;
const rowsTop = rowZ(0) - BOARD.pitch / 2;
const rowsBottom = rowZ(lastRow) + BOARD.pitch / 2;

export function paintBoard(fonts: DeskFonts, k: number) {
  const s = sheet(-BOARD.w / 2 + 0.02, BOARD.w / 2 - 0.02, -BOARD.d / 2 + 0.02, BOARD.d / 2 - 0.02, k);
  const g = s.g;
  g.fillStyle = "#efe9dc";
  g.fillRect(0, 0, s.c.width, s.c.height);

  // Every other month a shade darker, under the ticks and the rows.
  MONTHS.forEach((m, j) => {
    if (j % 2 === 0) return;
    const end = MONTHS[j + 1]?.i ?? TOTAL_DAYS;
    g.fillStyle = "rgba(92, 70, 40, 0.045)";
    g.fillRect(X(s, xAt(m.i)), Z(s, BOARD.tickZ - 0.08), (end - m.i) * BOARD.day * s.k, (rowsBottom - BOARD.tickZ + 0.08) * s.k);
  });
  // Weeks: a faint line every Monday through the rows.
  for (let i = 5; i < TOTAL_DAYS; i += 5) line(s, xAt(i), rowsTop, xAt(i), rowsBottom, inkA(0.06), 0.012);
  // Months: a guide from the month's name down through the rows, and the name.
  font(s, fonts.display, 600, 0.34);
  for (const m of MONTHS) {
    line(s, xAt(m.i), BOARD.monthZ - 0.32, xAt(m.i), rowsBottom, inkA(0.22), 0.016);
    text(s, m.label, xAt(m.i) + 0.1, BOARD.monthZ + 0.12, inkA(0.78));
  }
  line(s, xAt(TOTAL_DAYS), BOARD.monthZ - 0.32, xAt(TOTAL_DAYS), rowsBottom, inkA(0.22), 0.016);
  // The tick comb's spine, and the groove the phase bars lie in.
  line(s, xAt(0), BOARD.tickZ, xAt(TOTAL_DAYS), BOARD.tickZ, inkA(0.5), 0.02);
  g.strokeStyle = inkA(0.14);
  g.lineWidth = Math.max(1, 0.014 * s.k);
  roundRect(s, xAt(0) - 0.05, BOARD.phaseZ - BOARD.phaseD / 2 - 0.05, xAt(TOTAL_DAYS) + 0.05, BOARD.phaseZ + BOARD.phaseD / 2 + 0.05, 0.06);
  g.stroke();
  // A rule between the phases' row groups.
  for (const p of PHASES.slice(1)) {
    const first = BARS.find((b) => b.k === p.k)!.row;
    line(s, xAt(0), rowZ(first) - BOARD.pitch / 2, xAt(TOTAL_DAYS), rowZ(first) - BOARD.pitch / 2, inkA(0.12), 0.012);
  }
  // Task numbers, as in the schedule's ID column.
  font(s, fonts.mono, 500, 0.17);
  for (const b of BARS) text(s, String(b.id), BOARD.x0 - 0.2, rowZ(b.row) + 0.065, inkA(0.55), "right");

  // The key, in the empty corner under the early phases.
  const kx = xAt(2);
  let kz = rowZ(27);
  font(s, fonts.display, 700, 0.24);
  text(s, "Key", kx, kz, inkA(0.85));
  kz += 0.42;
  PHASES.forEach((p, i) => {
    g.fillStyle = PHASE_COLORS[i];
    roundRect(s, kx, kz - 0.18, kx + 0.42, kz + 0.02, 0.03);
    g.fill();
    font(s, fonts.display, 500, 0.21);
    text(s, `${p.name}, ${p.days} working days`, kx + 0.6, kz, inkA(0.8));
    kz += 0.34;
  });
  kz += 0.08;
  line(s, kx, kz - 0.08, kx + 0.42, kz - 0.08, CRITICAL_RED, 0.07);
  text(s, "Critical path", kx + 0.6, kz, inkA(0.8));
  kz += 0.34;
  g.fillStyle = "#4b4f56";
  g.beginPath();
  const dx = X(s, kx + 0.21);
  const dz = Z(s, kz - 0.08);
  const r = 0.13 * s.k;
  g.moveTo(dx, dz - r);
  g.lineTo(dx + r, dz);
  g.lineTo(dx, dz + r);
  g.lineTo(dx - r, dz);
  g.closePath();
  g.fill();
  text(s, "Milestone, the end of a phase", kx + 0.6, kz, inkA(0.8));
  kz += 0.34;
  text(s, `One tick, one working day: ${dateText(SHMS_TOTAL.start, "medium")} to ${dateText(SHMS_TOTAL.end, "medium")}`, kx, kz + 0.04, inkA(0.62));
  return s.c;
}

/* ---------------------------------------------------------------- the risk card */

export function paintRisk(fonts: DeskFonts, k: number) {
  const s = sheet(RISK_CARD.x0 + 0.015, RISK_CARD.x1 - 0.015, RISK_CARD.z0 + 0.015, RISK_CARD.z1 - 0.015, k);
  const g = s.g;
  g.fillStyle = "#f8f6f0";
  g.fillRect(0, 0, s.c.width, s.c.height);
  font(s, fonts.display, 750, 0.4);
  text(s, "Risk register", RISK_CARD.x0 + 0.45, RISK_CARD.z0 + 0.66, INK);
  font(s, fonts.display, 500, 0.2);
  text(s, "Probability and impact are categories, not scores", RISK_CARD.x0 + 0.45, RISK_CARD.z0 + 1.0, inkA(0.6));
  const { x0, z0, cell } = GRID;
  // The cell the report gives the greatest attention: high probability, high impact.
  g.fillStyle = "#f2d2cd";
  g.fillRect(X(s, x0 + 2 * cell), Z(s, z0), cell * s.k, cell * s.k);
  for (let i = 0; i <= 3; i++) {
    const w = i === 0 || i === 3 ? 0.028 : 0.016;
    line(s, x0 + i * cell, z0, x0 + i * cell, z0 + 3 * cell, inkA(0.5), w);
    line(s, x0, z0 + i * cell, x0 + 3 * cell, z0 + i * cell, inkA(0.5), w);
  }
  font(s, fonts.display, 500, 0.24);
  [...LEVELS].reverse().forEach((lvl, r) => text(s, lvl, x0 - 0.18, z0 + (r + 0.5) * cell + 0.08, inkA(0.75), "right"));
  LEVELS.forEach((lvl, c) => text(s, lvl, x0 + (c + 0.5) * cell, z0 + 3 * cell + 0.38, inkA(0.75), "center"));
  font(s, fonts.display, 650, 0.24);
  text(s, "Probability", x0 + 1.5 * cell, z0 + 3 * cell + 0.8, inkA(0.85), "center");
  g.save();
  g.translate(X(s, RISK_CARD.x0 + 0.5), Z(s, z0 + 1.5 * cell));
  g.rotate(-Math.PI / 2);
  g.fillStyle = inkA(0.85);
  g.textAlign = "center";
  g.fillText("Impact", 0, 0);
  g.restore();
  return s.c;
}

/* ---------------------------------------------------------------- the plan's floor */

export function paintFloor(fonts: DeskFonts, k: number) {
  const { x0, x1, z0, z1 } = PLAN.print;
  const s = sheet(x0, x1, z0, z1, k);
  const g = s.g;
  g.fillStyle = "#f4f1ea";
  g.fillRect(0, 0, s.c.width, s.c.height);
  const half = PLAN.doorW / 2;
  for (const w of WARD_ROOMS) {
    // The door: a leaf open into the ward and its swing, hinged on the left jamb.
    const hx = PLAN.centres[w.bay] - half;
    const into = w.door === w.z1 ? -1 : 1;
    line(s, hx, w.door, hx, w.door + into * PLAN.doorW, inkA(0.5), 0.03);
    g.strokeStyle = inkA(0.36);
    g.lineWidth = Math.max(1, 0.016 * s.k);
    g.beginPath();
    if (into < 0) g.arc(X(s, hx), Z(s, w.door), PLAN.doorW * s.k, -Math.PI / 2, 0);
    else g.arc(X(s, hx), Z(s, w.door), PLAN.doorW * s.k, 0, Math.PI / 2);
    g.stroke();
    // The ward's name, toward the outside wall, clear of the door.
    font(s, fonts.display, 700, 0.62);
    text(s, `Ward ${w.ward}`, w.cx, w.cz + into * 0.9 + 0.22, inkA(0.82), "center");
  }
  font(s, fonts.display, 500, 0.3);
  g.save();
  const label = "Corridor";
  g.fillStyle = inkA(0.42);
  g.textAlign = "center";
  if ("letterSpacing" in g) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${(0.06 * s.k).toFixed(1)}px`;
  g.fillText(label, X(s, 0), Z(s, (PLAN.corridor.z0 + PLAN.corridor.z1) / 2 + 0.1));
  g.restore();
  return s.c;
}

/* ---------------------------------------------------------------- the title block */

export function paintTitle(fonts: DeskFonts, k: number) {
  const t = PLAN.title;
  const s = sheet(t.x0 + 0.03, t.x1 - 0.03, t.z0 + 0.03, t.z1 - 0.03, k);
  const g = s.g;
  const L = (cm: number) => t.x0 + 0.03 + cm;
  const T = (cm: number) => t.z0 + 0.03 + cm;
  const W = t.x1 - t.x0 - 0.06;
  const H = t.z1 - t.z0 - 0.06;
  g.fillStyle = "#fbfaf6";
  g.fillRect(0, 0, s.c.width, s.c.height);
  const m = 0.15;
  const split = 10.2;
  const mid = 6.3;
  const rows = [m, 1.62, 2.72, 3.66, H - m];
  // Frame and cells.
  g.strokeStyle = INK;
  g.lineWidth = Math.max(1, 0.03 * s.k);
  g.strokeRect(X(s, L(m)), Z(s, T(m)), (W - 2 * m) * s.k, (H - 2 * m) * s.k);
  line(s, L(split), T(m), L(split), T(H - m), INK, 0.022);
  for (const r of rows.slice(1, -1)) line(s, L(m), T(r), L(split), T(r), inkA(0.7), 0.014);
  line(s, L(mid), T(rows[2]), L(mid), T(rows[4]), inkA(0.7), 0.014);
  const cap = (str: string, x: number, z: number) => {
    font(s, fonts.mono, 500, 0.15);
    text(s, str, L(x), T(z), inkA(0.55));
  };
  const val = (str: string, x: number, z: number, weight: number, cm: number, max: number) => {
    fitted(s, fonts.display, weight, cm, str, max);
    text(s, str, L(x), T(z), INK);
  };
  cap("Project", 0.32, 0.48);
  val("Smart Health Monitoring System rollout", 0.32, 1.28, 750, 0.4, split - 0.6);
  cap("Hospital", 0.32, 1.92);
  val(`${SHMS.hospital} (fictional)`, 0.32, 2.48, 650, 0.32, split - 0.6);
  cap("Drawing", 0.32, 2.98);
  val(`${WARDS.length} inpatient wards, schematic`, 0.32, 3.44, 500, 0.24, mid - 0.5);
  cap("Scale", mid + 0.2, 2.98);
  val("Not to scale", mid + 0.2, 3.44, 500, 0.24, split - mid - 0.4);
  cap("Course", 0.32, 3.92);
  val(SHMS.course, 0.32, 4.38, 500, 0.24, mid - 0.5);
  cap("Schedule", mid + 0.2, 3.92);
  val(`${dateText(SHMS_TOTAL.start, "medium")} to ${dateText(SHMS_TOTAL.end, "medium")}`, mid + 0.2, 4.38, 500, 0.2, split - mid - 0.4);
  // The status cell: what an architect stamps on a drawing, here the plan's framing.
  cap("Status", split + 0.25, 0.48);
  const cx = (split + W - m) / 2;
  fitted(s, fonts.display, 800, 0.86, "Fictional", W - m - split - 0.9);
  g.textAlign = "center";
  const tw = g.measureText("Fictional").width / s.k;
  g.fillStyle = INK;
  g.fillText("Fictional", X(s, L(cx)), Z(s, T(2.42)));
  g.lineWidth = Math.max(1, 0.04 * s.k);
  g.strokeStyle = INK;
  roundRect(s, L(cx) - tw / 2 - 0.22, T(1.38), L(cx) + tw / 2 + 0.22, T(2.72), 0.08);
  g.stroke();
  font(s, fonts.display, 500, 0.19);
  g.textAlign = "left";
  text(s, "A course case, not a real hospital", L(cx), T(3.3), inkA(0.75), "center");
  text(s, `${TOTAL_DAYS} working days, ${PHASES.length} phases`, L(cx), T(3.66), inkA(0.6), "center");
  return s.c;
}
