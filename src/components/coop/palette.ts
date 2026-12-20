/**
 * The site's color tokens (globals.css) as concrete colors, for the two places
 * that cannot use CSS variables: the intro's canvas and MapLibre's style.
 * Read when a scene starts and again whenever the theme changes, so the intro
 * and the card follow light and dark exactly like the rest of the page.
 */

export type CoopPalette = {
  dark: boolean;
  paper: string;
  paper2: string;
  paper3: string;
  ink: string;
  ink2: string;
  graphite: string;
  rule: string;
  ruleStrong: string;
  estimate: string;
};

/** The light tokens, for the rare case a variable cannot be read. */
const LIGHT: Omit<CoopPalette, "dark"> = {
  paper: "#f6f7f5",
  paper2: "#eceeeb",
  paper3: "#e2e5e1",
  ink: "#16191d",
  ink2: "#2b3036",
  graphite: "#555c63",
  rule: "#d8dcdf",
  ruleStrong: "#b4bbc1",
  estimate: "#c8102e",
};

type Rgb = [number, number, number];

function parse(color: string): Rgb | null {
  const hex = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgb = color.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : null;
}

const toHex = ([r, g, b]: Rgb) =>
  `#${[r, g, b].map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("")}`;

/** `a` mixed with `b` by `f` (0 is all `a`), in sRGB. */
export function mix(a: string, b: string, f: number): string {
  const ca = parse(a);
  const cb = parse(b);
  if (!ca || !cb) return a;
  return toHex([ca[0] + (cb[0] - ca[0]) * f, ca[1] + (cb[1] - ca[1]) * f, ca[2] + (cb[2] - ca[2]) * f]);
}

/** The color with an alpha, as rgba(), for strokes and fills that need one. */
export function alpha(color: string, a: number): string {
  const c = parse(color);
  return c ? `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})` : color;
}

function luminance(color: string): number {
  const c = parse(color);
  if (!c) return 1;
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function readPalette(): CoopPalette {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => {
    const value = style.getPropertyValue(name).trim();
    return parse(value) ? value : fallback;
  };
  const palette = {
    paper: read("--paper", LIGHT.paper),
    paper2: read("--paper-2", LIGHT.paper2),
    paper3: read("--paper-3", LIGHT.paper3),
    ink: read("--ink", LIGHT.ink),
    ink2: read("--ink-2", LIGHT.ink2),
    graphite: read("--graphite", LIGHT.graphite),
    rule: read("--rule", LIGHT.rule),
    ruleStrong: read("--rule-strong", LIGHT.ruleStrong),
    estimate: read("--estimate", LIGHT.estimate),
  };
  return { ...palette, dark: luminance(palette.paper) < 0.2 };
}

/**
 * Calls back with the new palette when the theme changes: next-themes swaps
 * the class on <html>, and visitors on "system" follow the OS setting. Other
 * class changes on <html> (skim mode, the theme wipe) are ignored.
 */
export function watchPalette(initial: CoopPalette, onChange: (palette: CoopPalette) => void): () => void {
  let current = `${initial.paper}${initial.ink}${initial.estimate}`;
  const check = () => {
    const next = readPalette();
    const key = `${next.paper}${next.ink}${next.estimate}`;
    if (key === current) return;
    current = key;
    onChange(next);
  };
  const observer = new MutationObserver(check);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", check);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", check);
  };
}
