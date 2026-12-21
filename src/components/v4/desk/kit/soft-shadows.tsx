"use client";

import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";

/*
 * Contact-hardening soft shadows (PCSS) for every desk canvas on a page.
 *
 * drei's <SoftShadows> patches three's global shadow shader chunk on mount
 * and restores it on unmount. With two canvases on one page the second one
 * patches the already-patched chunk, the PCSS helpers are defined twice, and
 * every shadowed material fails to compile. This version patches the chunk
 * once per page and leaves it patched; each renderer only switches itself to
 * the shadow map type the patched chunk needs.
 *
 * The PCSS code is adapted from @react-three/drei (MIT), which credits
 * @N8Programs and the three.js PCSS example.
 */

type PatchState = { packedDepth: boolean };
const KEY = "__deskSoftShadows";
type Store = { [KEY]?: PatchState };

function pcss({ focus, size, samples }: { focus: number; size: number; samples: number }, packedDepth: boolean) {
  const depthSample = packedDepth
    ? "unpackRGBAToDepth( texture2D( shadowMap, uv + offset ) )"
    : "texture2D( shadowMap, uv + offset ).r";
  return `
#define PENUMBRA_FILTER_SIZE float(${size})
#define RGB_NOISE_FUNCTION(uv) (randRGB(uv))
vec3 randRGB(vec2 uv) {
  return vec3(
    fract(sin(dot(uv, vec2(12.75613, 38.12123))) * 13234.76575),
    fract(sin(dot(uv, vec2(19.45531, 58.46547))) * 43678.23431),
    fract(sin(dot(uv, vec2(23.67817, 78.23121))) * 93567.23423)
  );
}
vec3 lowPassRandRGB(vec2 uv) {
  vec3 result = vec3(0);
  result += RGB_NOISE_FUNCTION(uv + vec2(-1.0, -1.0));
  result += RGB_NOISE_FUNCTION(uv + vec2(-1.0,  0.0));
  result += RGB_NOISE_FUNCTION(uv + vec2(-1.0, +1.0));
  result += RGB_NOISE_FUNCTION(uv + vec2( 0.0, -1.0));
  result += RGB_NOISE_FUNCTION(uv + vec2( 0.0,  0.0));
  result += RGB_NOISE_FUNCTION(uv + vec2( 0.0, +1.0));
  result += RGB_NOISE_FUNCTION(uv + vec2(+1.0, -1.0));
  result += RGB_NOISE_FUNCTION(uv + vec2(+1.0,  0.0));
  result += RGB_NOISE_FUNCTION(uv + vec2(+1.0, +1.0));
  result *= 0.111111111;
  return result;
}
vec3 highPassRandRGB(vec2 uv) {
  return RGB_NOISE_FUNCTION(uv) - lowPassRandRGB(uv) + 0.5;
}
vec2 pcssVogelDiskSample(int sampleIndex, int sampleCount, float angle) {
  const float goldenAngle = 2.399963f;
  float r = sqrt(float(sampleIndex) + 0.5f) / sqrt(float(sampleCount));
  float theta = float(sampleIndex) * goldenAngle + angle;
  return vec2(cos(theta), sin(theta)) * r;
}
float penumbraSize( const in float zReceiver, const in float zBlocker ) {
  return (zReceiver - zBlocker) / zBlocker;
}
float findBlocker(sampler2D shadowMap, vec2 uv, float compare, float angle) {
  float texelSize = 1.0 / float(textureSize(shadowMap, 0).x);
  float blockerDepthSum = float(${focus});
  float blockers = 0.0;
  int j = 0;
  vec2 offset = vec2(0.);
  float depth = 0.;
  #pragma unroll_loop_start
  for(int i = 0; i < ${samples}; i ++) {
    offset = (pcssVogelDiskSample(j, ${samples}, angle) * texelSize) * 2.0 * PENUMBRA_FILTER_SIZE;
    depth = ${depthSample};
    if (depth < compare) {
      blockerDepthSum += depth;
      blockers++;
    }
    j++;
  }
  #pragma unroll_loop_end
  if (blockers > 0.0) return blockerDepthSum / blockers;
  return -1.0;
}
float vogelFilter(sampler2D shadowMap, vec2 uv, float zReceiver, float filterRadius, float angle) {
  float texelSize = 1.0 / float(textureSize(shadowMap, 0).x);
  float shadow = 0.0f;
  int j = 0;
  vec2 vogelSample = vec2(0.0);
  vec2 offset = vec2(0.0);
  #pragma unroll_loop_start
  for (int i = 0; i < ${samples}; i++) {
    vogelSample = pcssVogelDiskSample(j, ${samples}, angle) * texelSize;
    offset = vogelSample * (1.0 + filterRadius * float(${size}));
    shadow += step( zReceiver, ${depthSample} );
    j++;
  }
  #pragma unroll_loop_end
  return shadow * 1.0 / ${samples}.0;
}
float PCSS (sampler2D shadowMap, vec4 coords) {
  vec2 uv = coords.xy;
  float zReceiver = coords.z;
  float angle = highPassRandRGB(gl_FragCoord.xy).r * PI2;
  float avgBlockerDepth = findBlocker(shadowMap, uv, zReceiver, angle);
  if (avgBlockerDepth == -1.0) return 1.0;
  float penumbraRatio = penumbraSize(zReceiver, avgBlockerDepth);
  return vogelFilter(shadowMap, uv, zReceiver, 1.25 * penumbraRatio, angle);
}`;
}

/** Patch three's shadow chunk for PCSS, once per page. Returns the patch state, or null if it can't. */
function ensurePatched(opts: { focus: number; size: number; samples: number }): PatchState | null {
  const store = THREE.ShaderChunk as unknown as Store;
  if (store[KEY]) return store[KEY];
  const original = THREE.ShaderChunk.shadowmap_pars_fragment;
  // Newer three.js uses a comparison sampler for PCF, which hides the raw depth
  // PCSS needs; the Basic shadow path keeps a plain sampler2D.
  const packedDepth = !original.includes("sampler2DShadow");
  const anchor = "if ( frustumTest ) {";
  const start = original.lastIndexOf("float getShadow( sampler2D shadowMap");
  const end = original.indexOf(anchor, start) + anchor.length;
  if (start < 0 || end < anchor.length) {
    console.warn("[desk] soft shadows: injection point not found; using plain shadows");
    return null;
  }
  const hasIntensity = original.slice(start, end).includes("shadowIntensity");
  const ret = hasIntensity
    ? "return mix( 1.0, PCSS( shadowMap, shadowCoord ), shadowIntensity );"
    : "return PCSS( shadowMap, shadowCoord );";
  THREE.ShaderChunk.shadowmap_pars_fragment = (original.slice(0, end) + "\n" + ret + original.slice(end)).replace(
    "#ifdef USE_SHADOWMAP",
    "#ifdef USE_SHADOWMAP\n" + pcss(opts, packedDepth),
  );
  store[KEY] = { packedDepth };
  return store[KEY];
}

export function DeskSoftShadows({ focus = 0.55, size = 18, samples = 16 }: { focus?: number; size?: number; samples?: number }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const state = ensurePatched({ focus, size, samples });
    if (!state) return;
    const { gl, scene, invalidate } = get();
    if (!state.packedDepth) gl.shadowMap.type = THREE.BasicShadowMap;
    gl.shadowMap.needsUpdate = true;
    // Anything this renderer compiled before the patch recompiles with it.
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (!m) return;
      for (const mat of Array.isArray(m) ? m : [m]) mat.needsUpdate = true;
    });
    invalidate();
    // Deliberately no cleanup: other canvases on the page share the patch.
  }, [get, focus, size, samples]);
  return null;
}
