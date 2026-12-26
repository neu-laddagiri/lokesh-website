import * as THREE from "three";
import { picture } from "./materials";

/**
 * The security foil on the co-op ID: Verisk's own mark, cut into a round of silver whose grooves split the light, so the
 * colours run as the card leans or the light moves. It is lit by whichever lamp of its scene is on (followLight), and
 * costs one small draw.
 */

/** Where it is stuck on the 5.4 x 8.6 cm card: in the white beside the black square, measured from the card's middle. */
export const FOIL_AT = [1.24, -0.6] as const;
/** In cm. */
const RADIUS = 1.1;

export const foilShape = () => new THREE.CircleGeometry(RADIUS, 64).rotateX(-Math.PI / 2);

/** The logo's mark as distances to its edges (tools/v5/verisk-mark.py): red for the dark stripes, green for the light stroke. */
const MARK = { url: "/v4/textures/verisk-mark.webp", box: 340, radius: 153, spread: 17 } as const;
/** How much of the foil's radius the mark takes. */
const FILLS = 0.8;

const vertexShader = /* glsl */ `
varying vec2 vAt;
varying vec3 vPos;
varying vec3 vAcross;
varying vec3 vDown;
varying vec3 vUp;
void main() {
  vAt = uv * 2.0 - 1.0;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vPos = world.xyz;
  mat3 turn = mat3(modelMatrix);
  vAcross = normalize(turn * vec3(1.0, 0.0, 0.0));
  vDown = normalize(turn * vec3(0.0, 0.0, 1.0));
  vUp = normalize(turn * vec3(0.0, 1.0, 0.0));
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const fragmentShader = /* glsl */ `
uniform vec3 uLight;
uniform float uPower;
uniform sampler2D uMark;
varying vec2 vAt;
varying vec3 vPos;
varying vec3 vAcross;
varying vec3 vDown;
varying vec3 vUp;
const float FILLS = ${FILLS.toFixed(3)};
const float TO_BOX = ${(MARK.radius / MARK.box).toFixed(4)};
// One radius of the foil in steps of the mark's distances.
const float STEPS = ${(MARK.radius / (FILLS * 2 * MARK.spread)).toFixed(4)};

vec3 bothWays;
/** What grooves cut that way send to the eye: the colours of the spectrum they are at, and how much they flash. */
vec4 grooves(vec2 cut, float phase) {
  float bend = dot(bothWays, cut.x * vAcross + cut.y * vDown);
  float along = dot(vAt, cut);
  vec3 colours = 0.5 + 0.5 * cos(6.2831853 * (bend * 3.6 + along * 0.34 + phase + vec3(0.0, 0.33, 0.67)));
  float flash = pow(0.5 + 0.5 * cos(6.2831853 * (bend * 2.3 + along * 0.3 + phase * 1.25)), 2.0);
  return vec4(colours, flash);
}

void main() {
  float r = length(vAt);
  float soft = fwidth(r);
  vec2 edge = texture2D(uMark, vAt / FILLS * TO_BOX + 0.5).rg;
  float px = 0.7 * soft * STEPS;
  float bands = smoothstep(0.5 - px, 0.5 + px, edge.r);
  float stroke = smoothstep(0.5 - px, 0.5 + px, edge.g);

  bothWays = normalize(cameraPosition - vPos) + normalize(uLight - vPos);
  // Three sets of grooves, each across the others: when one lights up, its neighbours go dark.
  vec4 g = grooves(vec2(0.87, 0.5), 0.0);
  vec4 b = grooves(vec2(-0.5, 0.87), 0.4);
  vec4 s = grooves(vec2(0.26, 0.97), 0.7);

  vec3 seen = mix(vec3(0.56, 0.58, 0.61), vec3(0.2) + g.rgb * 0.8, 0.34 + 0.4 * g.a) * (0.86 + 0.34 * g.a);
  // The mark keeps the logo's two blues, and flashes in the spectrum over them.
  vec3 dark = vec3(0.0, 0.034, 0.27) * (0.8 + 0.9 * b.a) + b.rgb * b.a * b.a * 0.3;
  vec3 light = vec3(0.02, 0.18, 0.72) * (0.82 + 0.5 * s.a) + s.rgb * s.a * s.a * 0.2;
  seen = mix(mix(seen, dark, bands), light, stroke);
  // The engraved rim.
  seen *= 0.6 + 0.4 * smoothstep(0.4 * soft, 1.6 * soft, abs(r - 0.93));
  gl_FragColor = vec4(seen * uPower, 1.0 - smoothstep(1.0 - 1.6 * soft, 1.0, r));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const foilInk = () =>
  new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { uLight: { value: new THREE.Vector3(-80, 85, -95) }, uPower: { value: 1 }, uMark: { value: picture(MARK.url) } },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

const from = new THREE.Vector3();
const to = new THREE.Vector3();
const here = new THREE.Vector3();

/** 1 in the middle of the lamp's light, 0 outside it. */
function inCone(lamp: THREE.SpotLight, o: THREE.Object3D) {
  lamp.getWorldPosition(from);
  lamp.target.getWorldPosition(to).sub(from).normalize();
  o.getWorldPosition(here).sub(from).normalize();
  return THREE.MathUtils.smoothstep(to.dot(here), Math.cos(lamp.angle), Math.cos(lamp.angle * 0.35));
}

const lamps = new WeakMap<THREE.Scene, THREE.Light[]>();

/** The mesh's onBeforeRender: the desk lamp when it is on, otherwise the sun. */
export function followLight(this: THREE.Object3D, _gl: THREE.WebGLRenderer, scene: THREE.Scene, _camera: THREE.Camera, _geometry: THREE.BufferGeometry, material: THREE.Material) {
  const ink = material as THREE.ShaderMaterial;
  // The desk's contact shadow draws everything with a material of its own.
  if (!ink.uniforms?.uLight) return;
  let found = lamps.get(scene);
  if (!found?.length || !found[0].parent) {
    found = [];
    scene.traverse((o) => ((o as THREE.SpotLight).isSpotLight || (o as THREE.DirectionalLight).isDirectionalLight) && found!.push(o as THREE.Light));
    lamps.set(scene, found);
  }
  const lamp = found.find((l) => (l as THREE.SpotLight).isSpotLight && l.visible && l.intensity > 0) as THREE.SpotLight | undefined;
  const light = lamp ?? found.find((l) => (l as THREE.DirectionalLight).isDirectionalLight);
  if (light) light.getWorldPosition(ink.uniforms.uLight.value as THREE.Vector3);
  // Outside the lamp's circle the foil goes dark with the card.
  ink.uniforms.uPower.value = lamp ? 0.2 + 0.45 * inCone(lamp, this) : 1;
  ink.uniformsNeedUpdate = true;
}
