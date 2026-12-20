import {
  COLS,
  DOTS,
  HELD_ALL,
  LAUNCH,
  OTHER_CANDIDATES,
  RANKED,
  ROWS,
  SAME_SIX_TESTS,
  SCORE_POS,
  SHORTLIST,
  TESTS,
  TOTAL,
  seatHeld,
  word,
} from "./dot-funnel-data";

/**
 * The canvas half of the Rifflect dot funnel, loaded when the scene nears the
 * viewport. Scroll position is read once a frame, smoothed, and mapped to five
 * steps; every dot's position, size, and color is a pure function of that
 * progress, so scrolling back plays the story in reverse. The loop runs only
 * while the scene is on screen and something is still moving.
 */

type Variant = "home" | "full";
export type FunnelOptions = { variant: Variant; onStep: (step: number) => void };

/** Share of the pinned scroll each step gets. The end of each share is a hold. */
const WEIGHTS: Record<Variant, readonly number[]> = {
  home: [0.09, 0.22, 0.18, 0.31, 0.2],
  full: [0.08, 0.22, 0.18, 0.33, 0.19],
};

/** Smoothing time constant for scroll progress, in seconds. */
const TAU = 0.11;
/** How far a screened-out dot falls, in grid cells. */
const DROP = 0.9;
/** The illustrative passes start here in step 4 and fill the rest of the animated span. */
const PASS_START = 0.18;
const PASS_SPAN = 0.74;
const PASS_LEN = PASS_SPAN / TESTS;

/** Tests each seat was held in: five in all nine, the sixth in six (the published result). */
const SEAT_HELD = Array.from({ length: LAUNCH }, (_, s) =>
  Array.from({ length: TESTS }, (_, j) => j).filter((j) => seatHeld(s, j)).length,
);
const Word = (n: number) => word(n).charAt(0).toUpperCase() + word(n).slice(1);
const OTHERS_LABEL = `${Word(OTHER_CANDIDATES)} other candidates`;

type RGB = [number, number, number];

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function parseColor(value: string, fallback: RGB): RGB {
  const v = value.trim();
  const hex = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].replace(/(.)/g, "$1$1") : hex[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  const rgb = v.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
  if (rgb) return [+rgb[1], +rgb[2], +rgb[3]];
  return fallback;
}

const rgbStr = (c: RGB) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;

export function startFunnel(root: HTMLElement, opts: FunnelOptions): () => void {
  const q = <T extends Element>(sel: string) => root.querySelector<T>(sel);
  const track = q<HTMLElement>("[data-df-track]");
  const frameEl = q<HTMLElement>("[data-df-frame]");
  const stage = q<HTMLElement>("[data-df-stage]");
  const canvas = q<HTMLCanvasElement>("[data-df-canvas]");
  const numEl = q<HTMLElement>("[data-df-num]");
  const labelEl = q<HTMLElement>("[data-df-label]");
  const stepsEl = q<HTMLElement>("[data-df-steps]");
  const ctx = canvas?.getContext("2d");
  if (!track || !frameEl || !stage || !canvas || !numEl || !labelEl || !ctx) return () => {};

  const weights = WEIGHTS[opts.variant];
  const starts = weights.map((_, k) => weights.slice(0, k).reduce((a, b) => a + b, 0));

  // ---------- Colors (re-read on theme change) ----------
  const PINK: RGB = [236, 72, 153];
  let INK: RGB = [22, 25, 29];
  let GRAPHITE: RGB = [85, 92, 99];
  let RULE: RGB = [180, 187, 193];
  let HAIR: RGB = [216, 220, 223];
  let PAPER: RGB = [246, 247, 245];
  let font = "sans-serif";
  const readTheme = () => {
    const cs = getComputedStyle(root);
    INK = parseColor(cs.getPropertyValue("--ink"), INK);
    GRAPHITE = parseColor(cs.getPropertyValue("--graphite"), GRAPHITE);
    RULE = parseColor(cs.getPropertyValue("--rule-strong"), RULE);
    HAIR = parseColor(cs.getPropertyValue("--rule"), HAIR);
    PAPER = parseColor(cs.getPropertyValue("--paper"), PAPER);
    font = getComputedStyle(canvas).fontFamily || font;
  };

  // ---------- Layout (re-computed on resize) ----------
  let W = 0;
  let H = 0;
  let c = 0;
  let fieldRows: number = ROWS;
  let fieldX0 = 0;
  let fieldX1 = 0;
  let fieldY0 = 0;
  let r0 = 0;
  let rc = 0;
  let rp = 0;
  let seatX = 0;
  let axis0 = 0;
  let axis1 = 0;
  let tallyX = 0;
  let tallyEnd = 0;
  let headY = 0;
  let cutY = 0;
  let small = false;
  const gx = new Float32Array(TOTAL);
  const gy = new Float32Array(TOTAL);
  const clusterX = new Float32Array(SHORTLIST);
  const clusterY = new Float32Array(SHORTLIST);
  const rowY = new Float32Array(SHORTLIST);
  const colX = new Float32Array(TESTS);
  let topPx = 64;
  let frameH = 0;

  const layout = () => {
    const rect = stage.getBoundingClientRect();
    W = rect.width;
    H = rect.height;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    small = W < 480;

    // The field: the same 15 by 13 grid the server-rendered SVG draws, turned
    // on its side (13 by 15) when the stage is taller than wide, as on phones.
    const portrait = H > W * 1.1;
    const cols = portrait ? ROWS : COLS;
    fieldRows = portrait ? COLS : ROWS;
    c = Math.min(W / cols, H / fieldRows);
    const ox = (W - cols * c) / 2;
    const oy = (H - fieldRows * c) / 2;
    fieldX0 = ox;
    fieldX1 = ox + cols * c;
    fieldY0 = oy + c / 2;
    r0 = c * 0.18;
    for (const d of DOTS) {
      gx[d.i] = ox + ((portrait ? d.row : d.col) + 0.5) * c;
      gy[d.i] = oy + ((portrait ? d.col : d.row) + 0.5) * c;
    }

    // The shortlist as one tight group (rows of 4, 3, 4) in the middle.
    rc = Math.max(6, r0 * 1.45);
    const step = rc * 2.9;
    const slots: [number, number][] = [];
    [4, 3, 4].forEach((n, row) => {
      for (let k = 0; k < n; k++) slots.push([(k - (n - 1) / 2) * step, (row - 1) * step * 0.88]);
    });
    // Nearest-first assignment keeps the glide paths from crossing much.
    const byX = [...RANKED].sort((a, b) => gx[a] - gx[b] || gy[a] - gy[b]);
    const slotOrder = slots.map((s, k) => k).sort((a, b) => slots[a][0] - slots[b][0] || slots[a][1] - slots[b][1]);
    byX.forEach((dot, n) => {
      const rank = RANKED.indexOf(dot);
      const [sx, sy] = slots[slotOrder[n]];
      clusterX[rank] = W / 2 + sx;
      clusterY[rank] = H / 2 + sy;
    });

    // The ranked plot and the stability grid share rows and a left edge.
    // Room above the first row holds the axis label, then the test numbers.
    const head = small ? 34 : 44;
    const foot = small ? 8 : 12;
    const rowGap = Math.min((H - head - foot) / (SHORTLIST - 1 + 0.5), small ? 34 : 46);
    rp = Math.max(4.5, Math.min(rowGap * 0.27, 11));
    const rowsTop = head + (H - head - foot - rowGap * (SHORTLIST - 1)) / 2;
    for (let k = 0; k < SHORTLIST; k++) rowY[k] = rowsTop + k * rowGap;
    ctx.font = `500 ${small ? 12 : 13}px ${font}`;
    const tallyW = ctx.measureText("9 of 9").width;
    const pad = small ? 4 : 12;
    const usable = W - pad * 2 - rp * 2 - tallyW - 14;
    const colGap = Math.min(usable / (TESTS - 1 + 1.25), rowGap * 1.35);
    const blockW = rp * 2 + colGap * (TESTS - 1 + 1.25) + 14 + tallyW;
    const left = (W - blockW) / 2;
    seatX = left + rp;
    const firstCol = seatX + colGap * 1.25;
    for (let j = 0; j < TESTS; j++) colX[j] = firstCol + j * colGap;
    axis0 = seatX;
    axis1 = colX[TESTS - 1];
    tallyX = colX[TESTS - 1] + rp + 14;
    tallyEnd = tallyX + tallyW;
    headY = rowY[0] - Math.max(rp + (small ? 12 : 14), rowGap * 0.6);
    cutY = (rowY[LAUNCH - 1] + rowY[LAUNCH]) / 2;

    topPx = parseFloat(getComputedStyle(root).getPropertyValue("--df-top")) || 64;
    frameH = frameEl.getBoundingClientRect().height;
  };

  // ---------- Per-frame state ----------
  const X = new Float32Array(TOTAL);
  const Y = new Float32Array(TOTAL);
  const R = new Float32Array(TOTAL);
  const FA = new Float32Array(TOTAL);
  const RA = new Float32Array(TOTAL);
  const FILL: RGB[] = Array.from({ length: TOTAL }, () => [0, 0, 0] as RGB);
  const setFill = (i: number, a: RGB, b: RGB, t: number) => {
    const f = FILL[i];
    f[0] = lerp(a[0], b[0], t);
    f[1] = lerp(a[1], b[1], t);
    f[2] = lerp(a[2], b[2], t);
  };

  let enterCur = 0;
  let enterTarget = 0;
  let pinCur = 0;
  let pinTarget = 0;

  const measure = () => {
    const rect = track.getBoundingClientRect();
    const vh = window.innerHeight;
    const range = Math.max(1, rect.height - frameH);
    pinTarget = clamp01((topPx - rect.top) / range);
    enterTarget = clamp01((vh - rect.top) / Math.max(1, vh - topPx));
  };

  const stepAt = (pin: number) => {
    let k = 0;
    for (let s = 1; s < starts.length; s++) if (pin >= starts[s]) k = s;
    return { k, t: clamp01((pin - starts[k]) / weights[k]) };
  };

  let lastNum = "";
  let lastLabel = "";
  let lastStep = -1;
  let lastP = -1;
  let lastFinal = false;

  const writeText = (num: string, label: string) => {
    if (num !== lastNum) {
      numEl.textContent = num;
      lastNum = num;
    }
    if (label !== lastLabel) {
      labelEl.textContent = label;
      lastLabel = label;
    }
  };

  const render = () => {
    if (W === 0 || H === 0) return;
    const { k: scene, t } = stepAt(pinCur);

    // ---------- Overlays for this frame ----------
    let scanA = 0;
    let scanY = 0;
    let trackA = 0;
    let axisLabelA = 0;
    let cutA = 0;
    let headA = 0;
    let cellsA = 0;
    let tallyA = 0;
    let othersA = 0;
    let testNow = 0;
    if (scene === 1) {
      const scanP = easeInOut(seg(t, 0, 0.6));
      scanY = fieldY0 - c * 1.2 + scanP * ((fieldRows - 1) * c + c * 3.4);
      // The line keeps going past the last row so every drop finishes, fading as it leaves the field.
      const lastRowY = fieldY0 + (fieldRows - 1) * c;
      scanA = seg(t, 0, 0.04) * (1 - clamp01((scanY - lastRowY - c * 0.5) / (c * 1.2)));
    } else if (scene === 2) {
      trackA = seg(t, 0.28, 0.5);
      axisLabelA = seg(t, 0.42, 0.62);
      cutA = seg(t, 0.72, 0.88);
    } else if (scene === 3) {
      trackA = 1 - seg(t, 0, 0.1);
      axisLabelA = 1 - seg(t, 0, 0.08);
      cutA = 1;
      headA = seg(t, 0.1, 0.18);
      cellsA = 1;
      othersA = seg(t, 0.1, 0.2);
      tallyA = seg(t, 0.93, 0.99);
      testNow = Math.min(TESTS, Math.max(1, Math.floor((t - PASS_START) / PASS_LEN) + 1));
    } else if (scene === 4) {
      const fade = 1 - seg(t, 0.04, 0.2);
      cutA = fade;
      headA = fade;
      cellsA = fade;
      tallyA = fade;
      othersA = fade;
      testNow = TESTS;
    }

    // ---------- Dots ----------
    let stillIn = 0;
    for (const d of DOTS) {
      const i = d.i;
      const k = d.rank;
      FA[i] = 1;
      RA[i] = 0;

      if (scene === 0) {
        const a = easeOut(seg(enterCur, 0.16 + 0.62 * d.diag, 0.32 + 0.62 * d.diag));
        X[i] = gx[i];
        Y[i] = gy[i];
        R[i] = r0 * (0.55 + 0.45 * a);
        FA[i] = a;
        setFill(i, GRAPHITE, GRAPHITE, 0);
      } else if (scene === 1) {
        if (k < 0) {
          const p = clamp01((scanY - gy[i]) / (c * 1.8));
          const e = easeInOut(p);
          X[i] = gx[i];
          Y[i] = gy[i] + e * DROP * c;
          R[i] = r0 * (1 - 0.35 * e);
          FA[i] = 1 - p;
          setFill(i, GRAPHITE, GRAPHITE, 0);
          if (p < 0.5) stillIn++;
        } else {
          const pass = easeOut(clamp01((scanY - gy[i] + c * 0.3) / c));
          const g = easeInOut(seg(t, 0.5 + 0.015 * k, 0.72 + 0.015 * k));
          X[i] = lerp(gx[i], clusterX[k], g);
          Y[i] = lerp(gy[i], clusterY[k], g);
          R[i] = lerp(r0 * (1 + 0.3 * pass), rc, g);
          setFill(i, GRAPHITE, INK, pass);
          RA[i] = pass * (1 - g);
          stillIn++;
        }
      } else if (k < 0) {
        // Screened out: gone until the last step brings them back, faint.
        // The field returns from the far corner, so it closes in as the candidates glide home.
        const far = 1 - d.diag;
        const back = scene === 4 ? easeInOut(seg(t, 0.2 + 0.32 * far, 0.4 + 0.32 * far)) : 0;
        X[i] = gx[i];
        Y[i] = gy[i] + (1 - back) * DROP * c;
        R[i] = r0;
        FA[i] = back;
        setFill(i, RULE, RULE, 0);
      } else if (scene === 2) {
        const a = easeInOut(seg(t, 0.02 + 0.018 * k, 0.32 + 0.018 * k));
        const b = easeInOut(seg(t, 0.4 + 0.016 * k, 0.7 + 0.016 * k));
        X[i] = lerp(lerp(clusterX[k], seatX, a), lerp(axis0, axis1, SCORE_POS[k]), b);
        Y[i] = lerp(clusterY[k], rowY[k], a);
        R[i] = lerp(rc, rp, a);
        setFill(i, INK, INK, 0);
      } else if (scene === 3) {
        const back = easeInOut(seg(t, 0.012 * k, 0.13 + 0.012 * k));
        X[i] = lerp(lerp(axis0, axis1, SCORE_POS[k]), seatX, back);
        Y[i] = rowY[k];
        if (k >= LAUNCH) {
          R[i] = lerp(rp, rp * 0.82, back);
          FA[i] = 1 - back;
          RA[i] = back;
          setFill(i, INK, GRAPHITE, back);
        } else {
          R[i] = rp;
          setFill(i, INK, INK, 0);
        }
      } else {
        // The six turn pink, the grid clears, and every candidate goes home.
        const pinkT = easeOut(seg(t, 0.02, 0.2));
        const home = easeInOut(seg(t, 0.38 + 0.02 * k, 0.66 + 0.02 * k));
        X[i] = lerp(seatX, gx[i], home);
        Y[i] = lerp(rowY[k], gy[i], home);
        if (k < LAUNCH) {
          R[i] = lerp(rp, r0 * 1.22, home);
          setFill(i, INK, PINK, pinkT);
        } else {
          R[i] = lerp(rp * 0.82, r0, home);
          FA[i] = 0;
          RA[i] = 1;
          setFill(i, GRAPHITE, GRAPHITE, 0);
        }
      }
    }

    // ---------- Draw ----------
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = "round";
    const label = `500 ${small ? 12 : 13}px ${font}`;
    const ink = rgbStr(INK);
    const graphite = rgbStr(GRAPHITE);
    const paper = rgbStr(PAPER);
    // Labels get a paper halo, like the SVG figures, so a dot never cuts through them.
    const write = (text: string, x: number, y: number) => {
      ctx.lineJoin = "round";
      ctx.lineWidth = 5;
      ctx.strokeStyle = paper;
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
    };

    if (scanA > 0) {
      const x0 = fieldX0;
      const x1 = fieldX1;
      ctx.globalAlpha = scanA;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x0, scanY);
      ctx.lineTo(x1, scanY);
      ctx.stroke();
      ctx.font = label;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = graphite;
      // Just above the line, where the rows it passed have already cleared.
      write("Screen", x1 - 2, scanY - c * 0.42);
    }

    // Score tracks (0 to 100) and the filled part of each row up to its dot.
    if (scene === 2 || scene === 3) {
      ctx.lineWidth = 2;
      for (let k = 0; k < SHORTLIST; k++) {
        const i = RANKED[k];
        if (trackA > 0) {
          ctx.globalAlpha = trackA;
          ctx.strokeStyle = rgbStr(HAIR);
          ctx.beginPath();
          ctx.moveTo(axis0, rowY[k]);
          ctx.lineTo(axis1, rowY[k]);
          ctx.stroke();
        }
        if (X[i] - seatX > 1 && Math.abs(Y[i] - rowY[k]) < 0.5) {
          ctx.globalAlpha = 1;
          ctx.strokeStyle = rgbStr(RULE);
          ctx.beginPath();
          ctx.moveTo(seatX, rowY[k]);
          ctx.lineTo(X[i], rowY[k]);
          ctx.stroke();
        }
      }
    }

    ctx.font = label;
    if (axisLabelA > 0) {
      ctx.globalAlpha = axisLabelA;
      ctx.fillStyle = graphite;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      write(small ? "Score out of 100, illustrative" : "Score out of 100, positions illustrative", seatX - rp, headY);
    }

    const lineEnd = tallyEnd;
    if (cutA > 0) {
      ctx.globalAlpha = cutA;
      ctx.strokeStyle = graphite;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(seatX - rp - 4, cutY);
      ctx.lineTo(lineEnd, cutY);
      ctx.stroke();
      ctx.setLineDash([]);
      // "Top six" names the cut in the ranking; the grid's own rows take over after.
      const labelA = scene === 2 ? cutA : scene === 3 ? cutA * (1 - headA) : 0;
      if (labelA > 0) {
        ctx.globalAlpha = labelA;
        ctx.fillStyle = graphite;
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        ctx.fillText("Top six", lineEnd, cutY - 4);
      }
    }

    if (headA > 0) {
      ctx.globalAlpha = headA;
      ctx.textBaseline = "alphabetic";
      // "Test" heads the number row, ending just before the first column.
      ctx.textAlign = "right";
      ctx.fillStyle = graphite;
      ctx.fillText("Test", colX[0] - (colX[1] - colX[0]) * 0.5, headY);
      ctx.textAlign = "center";
      for (let j = 0; j < TESTS; j++) {
        const current = scene === 3 && j === testNow - 1;
        ctx.fillStyle = current ? ink : graphite;
        ctx.font = current ? `700 ${small ? 12 : 13}px ${font}` : label;
        ctx.fillText(String(j + 1), colX[j], headY);
      }
      ctx.font = label;
    }

    // The stability grid: one row per seat in the top six, one column per test.
    if (cellsA > 0) {
      const tt = scene === 3 ? t : 1;
      const cr = rp * 0.78;
      for (let j = 0; j < TESTS; j++) {
        const pt = (tt - PASS_START - j * PASS_LEN) / PASS_LEN;
        for (let s = 0; s < LAUNCH; s++) {
          const a = scene === 3 ? easeOut(seg(pt, 0.06 * s, 0.06 * s + 0.36)) : 1;
          if (a <= 0) continue;
          ctx.globalAlpha = cellsA;
          ctx.beginPath();
          ctx.arc(colX[j], rowY[s], Math.max(0.5, cr * a), 0, Math.PI * 2);
          if (seatHeld(s, j)) {
            ctx.fillStyle = ink;
            ctx.fill();
          } else {
            ctx.strokeStyle = graphite;
            ctx.lineWidth = Math.max(1.5, cr * 0.26);
            ctx.stroke();
          }
        }
      }
    }

    if (othersA > 0) {
      ctx.globalAlpha = othersA;
      ctx.fillStyle = graphite;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`${OTHERS_LABEL}`, seatX + rp + 12, rowY[LAUNCH + 2]);
    }

    if (tallyA > 0) {
      ctx.globalAlpha = tallyA;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      for (let s = 0; s < LAUNCH; s++) {
        const held = SEAT_HELD[s];
        ctx.fillStyle = held === TESTS ? ink : graphite;
        ctx.fillText(`${held} of ${TESTS}`, tallyX, rowY[s]);
      }
    }

    // Dots: the field first, then the candidates on top.
    for (let layer = 0; layer < 2; layer++) {
      for (const d of DOTS) {
        if ((layer === 1) !== d.rank >= 0) continue;
        const i = d.i;
        const r = R[i];
        if (r <= 0.1) continue;
        if (FA[i] > 0.004) {
          ctx.globalAlpha = FA[i];
          ctx.fillStyle = rgbStr(FILL[i]);
          ctx.beginPath();
          ctx.arc(X[i], Y[i], r, 0, Math.PI * 2);
          ctx.fill();
        }
        if (RA[i] > 0.004) {
          // In the screen, a halo marks a school that passed; later, a ring marks a candidate that didn't win.
          const halo = scene === 1;
          ctx.globalAlpha = RA[i];
          ctx.strokeStyle = halo ? ink : graphite;
          ctx.lineWidth = halo ? 1.25 : Math.max(1.5, r * 0.24);
          ctx.beginPath();
          ctx.arc(X[i], Y[i], halo ? r + Math.max(3, r * 0.45) : r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;

    // ---------- Readout and steps ----------
    if (scene === 0) {
      writeText(String(TOTAL), "New England schools");
    } else if (scene === 1) {
      writeText(String(stillIn), stillIn > SHORTLIST ? "schools still in" : "candidates after the screen");
    } else if (scene === 2) {
      writeText(String(SHORTLIST), "candidates, each scored out of 100");
    } else if (scene === 3 && t < PASS_START) {
      writeText(String(SHORTLIST), `candidates, about to be tested ${word(TESTS)} ways`);
    } else if (scene === 3) {
      const done = t >= PASS_START + PASS_SPAN;
      writeText(
        `Test ${testNow} of ${TESTS}`,
        done
          ? `Same six on top in ${word(SAME_SIX_TESTS)}; ${word(HELD_ALL)} held in all ${word(TESTS)}`
          : "Hollow: another candidate took the seat",
      );
    } else {
      writeText(String(LAUNCH), t < 0.5 ? "launch campuses" : `launch campuses, from ${TOTAL} schools`);
    }

    const stepUnits = pinCur > 0 ? scene + t : 0;
    if (stepsEl && Math.abs(stepUnits - lastP) > 0.002) {
      stepsEl.style.setProperty("--df-p", stepUnits.toFixed(3));
      lastP = stepUnits;
    }
    if (scene !== lastStep) {
      lastStep = scene;
      opts.onStep(scene);
    }
    const isFinal = scene === 4 && t > 0.78;
    if (isFinal !== lastFinal) {
      lastFinal = isFinal;
      root.toggleAttribute("data-final", isFinal);
    }
  };

  // ---------- Loop ----------
  let raf = 0;
  let running = false;
  let visible = false;
  let last = 0;
  let isLive = false;

  const frame = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    measure();
    const k = 1 - Math.exp(-dt / TAU);
    enterCur += (enterTarget - enterCur) * k;
    pinCur += (pinTarget - pinCur) * k;
    const settled = Math.abs(enterTarget - enterCur) < 2e-4 && Math.abs(pinTarget - pinCur) < 2e-4;
    if (settled) {
      enterCur = enterTarget;
      pinCur = pinTarget;
    }
    render();
    if (settled || !visible || !isLive) {
      running = false;
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  const kick = () => {
    if (running || !visible || !isLive) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const checkMode = () => {
    const nowLive = getComputedStyle(root).getPropertyValue("--df-live").trim() === "1";
    if (nowLive === isLive) return;
    isLive = nowLive;
    if (isLive) {
      layout();
      measure();
      enterCur = enterTarget;
      pinCur = pinTarget;
      render();
      root.setAttribute("data-ready", "");
    } else {
      cancelAnimationFrame(raf);
      running = false;
      root.removeAttribute("data-ready");
      root.removeAttribute("data-final");
      opts.onStep(0);
      lastStep = -1;
    }
  };

  readTheme();
  checkMode();

  const onScroll = () => kick();
  window.addEventListener("scroll", onScroll, { passive: true });

  const ro = new ResizeObserver(() => {
    checkMode();
    if (!isLive) return;
    layout();
    measure();
    render();
  });
  ro.observe(stage);
  ro.observe(root);

  const io = new IntersectionObserver(
    ([entry]) => {
      visible = !!entry?.isIntersecting;
      if (visible) kick();
    },
    { rootMargin: "200px 0px" },
  );
  io.observe(track);

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const onMotion = () => checkMode();
  motion.addEventListener("change", onMotion);

  const mo = new MutationObserver(() => {
    readTheme();
    if (isLive) render();
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

  let alive = true;
  document.fonts?.ready.then(() => {
    if (!alive) return;
    readTheme();
    if (isLive) {
      layout();
      render();
    }
  });

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    window.removeEventListener("scroll", onScroll);
    ro.disconnect();
    io.disconnect();
    mo.disconnect();
    motion.removeEventListener("change", onMotion);
    root.removeAttribute("data-ready");
    root.removeAttribute("data-final");
  };
}
