import * as THREE from "three";
import { SHEET, SPRITES, paintSheet, type Sprite } from "./krillion-art";
import { KR } from "./krillion-colors";
import { NOW_LAYOUT } from "./now-layout";

/*
 * What moves on the home page laptop's split screen, drawn in the screen's own shader so the big painting is never sent
 * again for it. On Spotify's half: the record turning behind its sleeve, and the equaliser. On Krillion's half the
 * painting is only the page, clear where nothing is printed, and the shader puts Krillion's day behind it (its sky,
 * clouds and sun, the boat on the waves, the fish) and its catch in front (the hook, the burst where a round lands).
 */

const num = (n: number) => n.toFixed(4);
const vec = (...n: number[]) => `vec${n.length}(${n.map(num).join(", ")})`;
const box = (r: { x: number; y: number; w: number; h: number }) => vec(r.x, r.y, r.w, r.h);
const sprite = (s: Sprite) => box(s);
/** A colour as Krillion writes it (sRGB, 0 to 1). */
const ink = (hex: string) => vec(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));

const L = NOW_LAYOUT;
const K = L.krillion;

/** Clouds: where each starts across the card (0 to 1), its height (0 the top, 1 the sea), its size and its speed. */
const CLOUDS = [
  [0.22, 0.36, 0.9, 5],
  [0.8, 0.38, 0.72, 7.5],
  [0.3, 0.7, 1.15, 4],
  [0.66, 0.69, 0.66, 9],
  [0.02, 0.8, 0.8, 6],
  [0.5, 0.82, 0.74, 5],
  [0.95, 0.1, 0.95, 3.4],
] as const;
const CLOUD_ART = [SPRITES.cloudA, SPRITES.cloudC, SPRITES.cloudA, SPRITES.cloudB, SPRITES.cloudC, SPRITES.cloudB, SPRITES.cloudB] as const;

const HEAD = /* glsl */ `
uniform float uNowOn;
uniform float uNowT;
uniform vec4 uRec;
uniform float uRecAngle;
uniform vec3 uRecLabel;
uniform vec4 uEq;
uniform sampler2D uSheet;
uniform float uFront;
uniform float uDim;
uniform vec3 uKrill;
uniform vec4 uWipe;
uniform vec4 uHook;
uniform float uLineX;
uniform vec3 uHookColor;
uniform vec4 uBurst;
uniform vec3 uBurstColor;
const vec4 NOW_SPOTIFY = ${box(L.spotify)};
const vec4 NOW_SLEEVE = ${vec(L.sleeve.x, L.sleeve.y, L.sleeve.s, L.sleeve.s)};
const vec4 NOW_KRILLION = ${box(K)};
const float NOW_SEA = ${num(L.water)};
vec2 nowDx;
vec2 nowDy;
float nowSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0));
}
bool nowIn(vec2 p, vec4 r) { return p.x > r.x && p.x < r.x + r.z && p.y > r.y && p.y < r.y + r.w; }
vec3 nowLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 nowSrgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
// A picture from the sheet, k times its size, with p measured from its middle (premultiplied).
vec4 nowSprite(vec2 p, vec4 s, float k) {
  vec2 q = p / k + 0.5 * s.zw;
  if (q.x < 0.0 || q.y < 0.0 || q.x > s.z || q.y > s.w) return vec4(0.0);
  vec2 size = ${vec(SHEET.w, SHEET.h)};
  return textureGrad(uSheet, (s.xy + q) / size, nowDx / (k * size), nowDy / (k * size));
}
float nowWave(float x) { return NOW_SEA + 3.4 * sin(x * 0.0164 + uNowT * 1.6) + 2.7 * sin(x * 0.009 - uNowT); }
void nowOver(inout vec3 under, vec4 s) { under = s.rgb + under * (1.0 - s.a); }
vec3 nowScene(vec2 P, float px) {
  float wave = nowWave(P.x);
  vec3 col;
  if (P.y < wave) {
    float v = clamp((P.y - NOW_KRILLION.y) / (NOW_SEA - NOW_KRILLION.y), 0.0, 1.0);
    // The sky behind the results, dusky at the top, and the brighter one of Krillion's front page.
    vec3 dusk = mix(${vec(65 / 255, 114 / 255, 144 / 255)}, ${vec(97 / 255, 162 / 255, 192 / 255)}, clamp(v / 0.32, 0.0, 1.0));
    dusk = mix(dusk, ${vec(190 / 255, 222 / 255, 236 / 255)}, clamp((v - 0.32) / 0.36, 0.0, 1.0));
    dusk = mix(dusk, ${vec(250 / 255, 240 / 255, 238 / 255)}, clamp((v - 0.68) / 0.32, 0.0, 1.0));
    vec3 noon = mix(${vec(150 / 255, 206 / 255, 223 / 255)}, ${vec(229 / 255, 244 / 255, 250 / 255)}, clamp(v / 0.8, 0.0, 1.0));
    col = mix(dusk, noon, uFront);
    nowOver(col, nowSprite(P - vec2(NOW_KRILLION.x + NOW_KRILLION.z * 0.85, mix(${num(K.y + 306)}, ${num(K.y + 78)}, uFront)), ${sprite(SPRITES.sun)}, 1.0));
    ${CLOUDS.map(([x, y, k, speed], i) => {
      const s = CLOUD_ART[i];
      const run = K.w + s.w * k;
      return `nowOver(col, nowSprite(P - vec2(NOW_KRILLION.x + mod(${num(x * K.w + (s.w * k) / 2)} + uNowT * ${num(speed)}, ${num(run)}) - ${num((s.w * k) / 2)}, ${num(K.y + y * (L.water - K.y))}), ${sprite(s)}, ${num(k)}));`;
    }).join("\n    ")}
    // Krillion's name across the sky, behind the results; its front page prints it larger.
    nowOver(col, (1.0 - uFront) * nowSprite(P - vec2(NOW_KRILLION.x + 0.5 * NOW_KRILLION.z, ${num(K.y + 183)}), ${sprite(SPRITES.name)}, 1.25));
    // The boat rides the waves, its keel under them.
    float bx = NOW_KRILLION.x + NOW_KRILLION.z * 0.3;
    float roll = 0.035 * sin(uNowT * 1.3);
    vec2 b = P - vec2(bx, nowWave(bx) - ${num(SPRITES.boat.h / 2 - 5)});
    nowOver(col, nowSprite(vec2(b.x + b.y * roll, b.y - b.x * roll), ${sprite(SPRITES.boat)}, 1.0));
  } else {
    float d = P.y - wave;
    vec3 deep = mix(${ink("#1d5580")}, ${ink("#164a70")}, clamp(d / 260.0, 0.0, 1.0));
    col = mix(deep, mix(${ink("#1d5580")}, ${ink("#07101c")}, smoothstep(0.0, 110.0, d)), uFront);
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float x = mod(fi * 197.0 + uNowT * (9.0 + 4.0 * mod(fi, 3.0)), NOW_KRILLION.z + 40.0) - 20.0;
      float y = ${num(L.water + 96)} + mod(fi * 61.0, 150.0) + 3.0 * sin(uNowT * 0.8 + fi);
      nowOver(col, nowSprite(P - vec2(NOW_KRILLION.x + x, y), ${sprite(SPRITES.shoal)}, 0.85 + 0.2 * mod(fi, 2.0)));
    }
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float x = NOW_KRILLION.x + 40.0 + mod(fi * 173.0, NOW_KRILLION.z - 80.0) + 4.0 * sin(uNowT * 0.7 + fi * 2.1);
      float y = NOW_KRILLION.y + NOW_KRILLION.w - mod(uNowT * (13.0 + 5.0 * mod(fi, 3.0)) + fi * 57.0, ${num(K.y + K.h - L.water + 10)});
      float r = 1.8 + mod(fi, 3.0);
      col = mix(col, ${ink(KR.foam)}, 0.45 * smoothstep(1.0 + px, 1.0 - px, abs(length(P - vec2(x, y)) - r)));
    }
  }
  return mix(col, ${ink(KR.foam)}, 0.6 * smoothstep(1.4 + px, 1.4 - px, abs(P.y - wave)));
}`;

const BODY = /* glsl */ `
#ifdef USE_MAP
if (uNowOn > 0.5) {
  // The screen's layout units (1280 x 800, y down), and how many of them one pixel covers, for soft edges.
  vec2 P = vMapUv * ${vec(L.size.w, L.size.h)};
  nowDx = dFdx(P);
  nowDy = dFdy(P);
  float px = max(length(abs(nowDx) + abs(nowDy)), 0.5);
  vec3 lit = diffuse;
  // The record: ours, turning behind the cover's sleeve, never drawn over it. Its colours are linear: #121212 is 0.006.
  if (uRec.w > 0.5 && nowIn(P, NOW_SPOTIFY) && !nowIn(P, vec4(NOW_SLEEVE.xy - 0.5, NOW_SLEEVE.zw + 1.0))) {
    vec2 d = P - uRec.xy;
    float r = length(d);
    if (r < uRec.z + px) {
      float ca = cos(uRecAngle), sa = sin(uRecAngle);
      vec2 q = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
      float rn = r / uRec.z;
      vec3 col = vec3(0.006) + 0.003 * sin(rn * 240.0);
      col += 0.006 * (smoothstep(0.90, 0.92, rn) - smoothstep(0.95, 0.97, rn));
      // The sheen stays with the room's light while the grooves turn under it.
      float th = atan(d.y, d.x);
      col += 0.05 * pow(abs(cos(th + 0.9)), 16.0) * smoothstep(0.36, 0.7, rn) * (1.0 - smoothstep(0.9, 1.0, rn));
      float lab = 0.34;
      vec3 labCol = uRecLabel;
      float qa = atan(q.y, q.x);
      labCol = mix(labCol, vec3(1.0), 0.6 * smoothstep(0.012, 0.0, abs(rn - lab * 0.84)));
      labCol = mix(labCol, vec3(1.0), 0.75 * step(abs(qa - 1.1), 0.55) * smoothstep(0.016, 0.0, abs(rn - lab * 0.6)));
      labCol = mix(labCol, vec3(0.002), smoothstep(0.05, 0.035, rn));
      col = mix(col, labCol, smoothstep(lab + px / uRec.z, lab - px / uRec.z, rn));
      // The sleeve's shadow on the record, just past its edge.
      col *= 1.0 - 0.6 * smoothstep(16.0, 0.0, P.x - (NOW_SLEEVE.x + NOW_SLEEVE.z));
      diffuseColor.rgb = mix(diffuseColor.rgb, col * lit, smoothstep(uRec.z + px, uRec.z - px, r));
    }
  }
  // The equaliser beside the label, while a song plays: Spotify green #1ed760, linear.
  if (uEq.z > 0.5) {
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float hgt = 22.0 * (0.35 + 0.65 * abs(sin(uNowT * (3.1 + fi * 0.9) + fi * 1.7)));
      float bx = uEq.x + fi * 9.0;
      if (P.x > bx && P.x < bx + 5.0 && P.y > uEq.y - hgt && P.y < uEq.y) diffuseColor.rgb = vec3(0.013, 0.680, 0.117) * lit;
    }
  }
  // Krillion, mixed in sRGB as a browser mixes the page itself.
  if (nowIn(P, NOW_KRILLION)) {
    vec3 col = mix(nowScene(P, px), ${ink(KR.abyss)}, uDim);
    if (uKrill.z > 0.0) nowOver(col, uKrill.z * nowSprite(P - uKrill.xy, ${sprite(SPRITES.krill)}, 0.8));
    // The page. While a dive plays, the day's curve and what it says stay hidden, then appear from the left.
    bool shown = P.x < uWipe.x || P.y < uWipe.y || P.y > uWipe.z;
    if (shown) nowOver(col, vec4(nowSrgb(sampledDiffuseColor.rgb), sampledDiffuseColor.a));
    else col = mix(col, ${ink(KR.cyan)}, uWipe.w * 0.6 * smoothstep(12.0, 0.0, P.x - uWipe.x));
    if (uHook.w > 0.5) {
      vec2 h = P - uHook.xy;
      float line = nowSeg(P, vec2(uLineX, uHook.z), uHook.xy - vec2(0.0, 27.0));
      // The hook: eye, shank, the bend round the bottom and up, and the barb.
      float dd = min(abs(length(h - vec2(0.0, -24.0)) - 3.0), nowSeg(h, vec2(0.0, -21.0), vec2(0.0)));
      vec2 hc = h - vec2(8.0, 0.0);
      if (atan(hc.y, hc.x) > -0.75) dd = min(dd, abs(length(hc) - 8.0));
      dd = min(dd, nowSeg(h, vec2(13.85, -5.45), vec2(10.6, -1.2)));
      col += uHookColor * (0.4 * exp(-line * line / 26.0) + 0.5 * exp(-dd * dd / 60.0));
      col = mix(col, uHookColor, smoothstep(1.3 + px, 1.3 - px, line));
      col = mix(col, mix(uHookColor, vec3(1.0), 0.45), smoothstep(2.0 + px, 2.0 - px, dd));
    }
    if (uBurst.w > 0.5) {
      // A round lands: a ring, and eight sparks as square as the rest of it.
      vec2 b = P - uBurst.xy;
      float age = uBurst.z;
      float go = 1.0 - (1.0 - age) * (1.0 - age);
      float fade = 1.0 - age;
      col = mix(col, uBurstColor, fade * smoothstep(2.2 + px, 2.2 - px, abs(length(b) - (12.0 + go * 44.0))));
      for (int i = 0; i < 8; i++) {
        float an = float(i) * 0.7854 + 0.3;
        vec2 s = abs(b - vec2(cos(an), sin(an)) * go * (46.0 + 22.0 * mod(float(i), 2.0)));
        col = mix(col, uBurstColor, fade * step(max(s.x, s.y), 3.2));
      }
    }
    // Krillion's scan lines, let go of where the screen is too small on the page to draw them.
    float rows = length(vec2(nowDx.y, nowDy.y));
    col *= 1.0 - 0.15 * (1.0 - smoothstep(1.2, 2.2, rows)) * smoothstep(0.3, 0.7, abs(fract(P.y / 4.9) * 2.0 - 1.0));
    diffuseColor.rgb = nowLinear(clamp(col, 0.0, 1.0)) * lit;
  }
}
#endif`;

/** The shader's inputs; everything is off until the home page sets uNowOn. */
export function nowUniforms() {
  return {
    uNowOn: { value: 0 },
    uNowT: { value: 0 },
    /** The record: its middle, its radius, on. */
    uRec: { value: new THREE.Vector4() },
    uRecAngle: { value: 0 },
    uRecLabel: { value: new THREE.Color("#d9d4c7") },
    uEq: { value: new THREE.Vector4() },
    uSheet: { value: null as THREE.Texture | null },
    /** 1 while no dive is in: Krillion's front page instead of its results. */
    uFront: { value: 0 },
    /** How far the day is dimmed behind the page. */
    uDim: { value: 0.75 },
    /** The krill beside the score: its middle, and how much of it shows. */
    uKrill: { value: new THREE.Vector3() },
    /** The curve's reveal: how far across it is, the stretch of page it covers (top, bottom), and its edge's light. */
    uWipe: { value: new THREE.Vector4(1e4, 0, 0, 0) },
    /** The hook: its middle, the top of its line, on; and where the line hangs from. */
    uHook: { value: new THREE.Vector4() },
    uLineX: { value: 0 },
    uHookColor: { value: new THREE.Vector3(1, 1, 1) },
    /** Where a round landed, how long ago (0 to 1), on. */
    uBurst: { value: new THREE.Vector4() },
    uBurstColor: { value: new THREE.Vector3(1, 1, 1) },
  };
}
export type NowUniforms = ReturnType<typeof nowUniforms>;

/** Teaches the screen's material what moves on the split screen. */
export function addNowShader(m: THREE.MeshBasicMaterial, uniforms: NowUniforms) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${HEAD}`)
      .replace("#include <map_fragment>", `#include <map_fragment>\n${BODY}`);
  };
}

/** Gives the shader its sheet of things in Krillion's sky and sea (colours untouched, no flip); returns the undo. */
export function hangSheet(uniforms: NowUniforms, day: Date, font: string) {
  const canvas = document.createElement("canvas");
  canvas.width = SHEET.w * 2;
  canvas.height = SHEET.h * 2;
  paintSheet(canvas.getContext("2d")!, day, font);
  const t = new THREE.CanvasTexture(canvas);
  t.flipY = false;
  t.premultiplyAlpha = true;
  t.anisotropy = 4;
  uniforms.uSheet.value = t;
  return () => {
    uniforms.uSheet.value = null;
    t.dispose();
  };
}
