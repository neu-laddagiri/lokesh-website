/*
 * The light over the model through the story: the sun crosses while the temple goes up, stands south-west in 1687,
 * leaves for the night the floodlights are on, and comes back low and golden from the west-north-west, where it stood
 * on the evening of June 18 in Athens (about 13 degrees up at half past seven).
 */

export type Sky = {
  at: number;
  /** The sun's bearing in the temple's own compass (0 north, 90 east), and its height, in degrees. */
  from: number;
  up: number;
  color: readonly [number, number, number];
  sun: number;
  env: number;
  air: number;
  flood: number;
  roof: number;
  /** How dark its shadows lie on the desk. */
  shadow: number;
};

const NOON = [1, 0.95, 0.87] as const;
const GOLD = [1, 0.76, 0.49] as const;
const MOON = [0.55, 0.66, 1] as const;

const KEYS: readonly Sky[] = [
  { at: 0, from: 118, up: 52, color: NOON, sun: 2.2, env: 0.6, air: 0.3, flood: 0, roof: 0, shadow: 0.34 },
  { at: 1.05, from: 122, up: 46, color: NOON, sun: 2.3, env: 0.6, air: 0.3, flood: 0, roof: 0, shadow: 0.34 },
  { at: 1.72, from: 206, up: 40, color: NOON, sun: 2.9, env: 0.62, air: 0.3, flood: 0, roof: 0.2, shadow: 0.34 },
  { at: 1.9, from: 214, up: 36, color: NOON, sun: 3.1, env: 0.64, air: 0.3, flood: 0, roof: 1, shadow: 0.34 },
  { at: 2.3, from: 224, up: 34, color: NOON, sun: 3.0, env: 0.62, air: 0.3, flood: 0, roof: 1, shadow: 0.34 },
  { at: 2.42, from: 226, up: 34, color: NOON, sun: 2.9, env: 0.6, air: 0.3, flood: 0, roof: 0, shadow: 0.34 },
  { at: 3.0, from: 232, up: 36, color: NOON, sun: 2.8, env: 0.6, air: 0.3, flood: 0, roof: 0, shadow: 0.34 },
  { at: 3.4, from: 298, up: 38, color: NOON, sun: 2.8, env: 0.6, air: 0.3, flood: 0, roof: 0, shadow: 0.34 },
  { at: 3.95, from: 306, up: 32, color: NOON, sun: 2.8, env: 0.6, air: 0.3, flood: 0, roof: 0, shadow: 0.34 },
  { at: 4.14, from: 304, up: 12, color: MOON, sun: 0.1, env: 0.05, air: 0.03, flood: 0.2, roof: 0, shadow: 0 },
  { at: 4.3, from: 304, up: 26, color: MOON, sun: 0.12, env: 0.035, air: 0.02, flood: 1, roof: 0, shadow: 0 },
  { at: 4.98, from: 304, up: 26, color: MOON, sun: 0.12, env: 0.035, air: 0.02, flood: 1, roof: 0, shadow: 0 },
  { at: 5.14, from: 302, up: 13.4, color: GOLD, sun: 1.2, env: 0.24, air: 0.12, flood: 0.1, roof: 0, shadow: 0.2 },
  { at: 5.32, from: 302, up: 13.4, color: GOLD, sun: 3.4, env: 0.4, air: 0.2, flood: 0, roof: 0, shadow: 0.34 },
  { at: 6, from: 302, up: 13.4, color: GOLD, sun: 3.4, env: 0.4, air: 0.2, flood: 0, roof: 0, shadow: 0.34 },
];

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export function skyAt(t: number): Sky {
  let i = 0;
  while (i < KEYS.length - 1 && t >= KEYS[i + 1].at) i++;
  const a = KEYS[i];
  const b = KEYS[Math.min(KEYS.length - 1, i + 1)];
  const x = b.at > a.at ? Math.min(1, Math.max(0, (t - a.at) / (b.at - a.at))) : 0;
  const k = x * x * (3 - 2 * x);
  return {
    at: t,
    from: mix(a.from, b.from, k),
    up: mix(a.up, b.up, k),
    color: [mix(a.color[0], b.color[0], k), mix(a.color[1], b.color[1], k), mix(a.color[2], b.color[2], k)],
    sun: mix(a.sun, b.sun, k),
    env: mix(a.env, b.env, k),
    air: mix(a.air, b.air, k),
    flood: mix(a.flood, b.flood, k),
    roof: mix(a.roof, b.roof, k),
    shadow: mix(a.shadow, b.shadow, k),
  };
}
