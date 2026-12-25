import * as THREE from "three";

/**
 * The security foil on the ID badge: an engraved rosette whose grooves split the light, so its colours run as the card
 * leans or the light moves. It is lit by whichever lamp of its scene is on (followLight), and costs one small draw.
 */

/** Where it is stuck on the 5.4 x 8.6 cm card: in the white beside the black square, measured from the card's middle. */
export const FOIL_AT = [1.05, -0.58] as const;

export const foilShape = () => new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2).scale(0.92, 1, 1.12);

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
varying vec2 vAt;
varying vec3 vPos;
varying vec3 vAcross;
varying vec3 vDown;
varying vec3 vUp;
void main() {
  float r = length(vAt);
  float soft = fwidth(r);
  // The foil is an oval, the flower on it is round.
  vec2 at = vAt * vec2(1.0, 1.217);
  float a = atan(at.y, at.x);
  float flower = length(at) - 0.7 * (0.82 + 0.18 * cos(a * 8.0));
  float bud = length(at) - 0.28 * (0.86 + 0.14 * cos(a * 8.0 + 3.1416));
  float inFlower = smoothstep(-soft, soft, bud) - smoothstep(-soft, soft, flower);

  vec3 toEye = normalize(cameraPosition - vPos);
  vec3 toLight = normalize(uLight - vPos);
  vec3 both = toEye + toLight;
  // The flower is cut across the ground's grooves: when one lights up, the other goes dark.
  vec2 cut = mix(vec2(0.87, 0.5), vec2(-0.5, 0.87), inFlower);
  float bend = dot(both, cut.x * vAcross + cut.y * vDown);
  float along = dot(vAt, cut);
  vec3 colours = 0.5 + 0.5 * cos(6.2831853 * (bend * 3.6 + along * 0.34 + inFlower * 0.4 + vec3(0.0, 0.33, 0.67)));
  float flash = pow(0.5 + 0.5 * cos(6.2831853 * (bend * 2.3 + along * 0.3 + inFlower * 0.5)), 2.0);

  vec3 seen = mix(vec3(0.5, 0.52, 0.55), vec3(0.14) + colours * 0.8, 0.42 + 0.45 * flash) * (0.72 + 0.42 * flash);
  // Engraved lines: the edge of the flower, its bud and the rim.
  float line = min(min(abs(flower), abs(bud)), abs(r - 0.86));
  seen *= 0.55 + 0.45 * smoothstep(0.4 * soft, 1.6 * soft, line);
  gl_FragColor = vec4(seen * uPower, 1.0 - smoothstep(1.0 - 1.6 * soft, 1.0, r));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const foilInk = () =>
  new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { uLight: { value: new THREE.Vector3(-80, 85, -95) }, uPower: { value: 1 } },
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
