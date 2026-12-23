"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { HorizontalBlurShader } from "three/examples/jsm/shaders/HorizontalBlurShader.js";
import { VerticalBlurShader } from "three/examples/jsm/shaders/VerticalBlurShader.js";
import { framesHeld, holdFrames, registerContactKit } from "./frame-hold";
import { compileContact } from "./compile-ahead";

/**
 * Soft shadows where things touch the desk: the scene drawn from below with a depth material into a target, blurred
 * twice, laid on the desk. drei's ContactShadows, with two changes: it draws nothing while its canvas holds its frames
 * (a scene arriving, its shaders compiling: drawing then would wait for them inside the frame, as the shadow pass in
 * this draw did, 230 ms on the Work desk), and it hands its materials to the canvas's warm-up so they compile ahead.
 */
export function DeskContactShadows({
  position,
  scale,
  resolution = 512,
  blur = 1,
  far = 10,
  opacity = 1,
  color = "#000000",
}: {
  position: [number, number, number];
  scale: [number, number];
  resolution?: number;
  blur?: number;
  far?: number;
  opacity?: number;
  color?: string;
}) {
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const group = useRef<THREE.Group>(null);
  const cam = useRef<THREE.OrthographicCamera>(null);
  const [w, h] = scale;
  const kit = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(resolution, resolution);
    const targetBlur = new THREE.WebGLRenderTarget(resolution, resolution);
    target.texture.generateMipmaps = targetBlur.texture.generateMipmaps = false;
    const plane = new THREE.PlaneGeometry(w, h).rotateX(Math.PI / 2);
    const blurPlane = new THREE.Mesh(plane);
    const depth = new THREE.MeshDepthMaterial();
    depth.depthTest = depth.depthWrite = false;
    depth.onBeforeCompile = (shader) => {
      shader.uniforms = { ...shader.uniforms, ucolor: { value: new THREE.Color(color) } };
      shader.fragmentShader = shader.fragmentShader.replace("void main() {", "uniform vec3 ucolor;\nvoid main() {");
      // Coloured, and fading with height so the middle stays darker.
      shader.fragmentShader = shader.fragmentShader.replace(
        "vec4( vec3( 1.0 - fragCoordZ ), opacity );",
        "vec4( ucolor * fragCoordZ * 2.0, ( 1.0 - fragCoordZ ) * 1.0 );",
      );
    };
    const blurH = new THREE.ShaderMaterial(HorizontalBlurShader);
    const blurV = new THREE.ShaderMaterial(VerticalBlurShader);
    blurH.depthTest = blurV.depthTest = false;
    return { target, targetBlur, plane, blurPlane, depth, blurH, blurV };
  }, [resolution, w, h, color]);

  useEffect(() => {
    const off = registerContactKit(gl, kit.depth, [kit.blurH, kit.blurV]);
    // Its own programs before its first draw: it can arrive after the scene's compile, which then had none to make.
    holdFrames(gl, compileContact(gl, scene, camera));
    return off;
  }, [gl, kit, scene, camera]);
  useEffect(
    () => () => {
      kit.target.dispose();
      kit.targetBlur.dispose();
      kit.plane.dispose();
      kit.depth.dispose();
      kit.blurH.dispose();
      kit.blurV.dispose();
    },
    [kit],
  );

  useFrame(() => {
    const c = cam.current;
    const g = group.current;
    if (!c || !g || framesHeld(gl)) return;
    drawShadow(gl, scene, kit, c, g, blur);
  });

  return (
    <group ref={group} position={position} rotation-x={Math.PI / 2}>
      <mesh geometry={kit.plane} scale={[1, -1, 1]} rotation={[-Math.PI / 2, 0, 0]}>
        <meshBasicMaterial transparent map={kit.target.texture} opacity={opacity} depthWrite={false} />
      </mesh>
      <orthographicCamera ref={cam} args={[-w / 2, w / 2, h / 2, -h / 2, 0, far]} />
    </group>
  );
}

type Kit = {
  target: THREE.WebGLRenderTarget;
  targetBlur: THREE.WebGLRenderTarget;
  blurPlane: THREE.Mesh;
  blurH: THREE.ShaderMaterial;
  blurV: THREE.ShaderMaterial;
};

/** The scene from below with the depth material, into the target (the shadow's own plane hidden), then blurred. */
function drawShadow(gl: THREE.WebGLRenderer, scene: THREE.Scene, k: Kit & { depth: THREE.Material }, cam: THREE.Camera, own: THREE.Object3D, blur: number) {
  const background = scene.background;
  const override = scene.overrideMaterial;
  own.visible = false;
  scene.background = null;
  scene.overrideMaterial = k.depth;
  gl.setRenderTarget(k.target);
  gl.render(scene, cam);
  blurPass(gl, k, cam, blur);
  blurPass(gl, k, cam, blur * 0.4);
  gl.setRenderTarget(null);
  own.visible = true;
  scene.overrideMaterial = override;
  scene.background = background;
}

/** One blur, across then down, back into the shadow's target. */
function blurPass(gl: THREE.WebGLRenderer, k: Kit, cam: THREE.Camera, amount: number) {
  k.blurPlane.visible = true;
  k.blurPlane.material = k.blurH;
  k.blurH.uniforms.tDiffuse.value = k.target.texture;
  k.blurH.uniforms.h.value = amount / 256;
  gl.setRenderTarget(k.targetBlur);
  gl.render(k.blurPlane, cam);
  k.blurPlane.material = k.blurV;
  k.blurV.uniforms.tDiffuse.value = k.targetBlur.texture;
  k.blurV.uniforms.v.value = amount / 256;
  gl.setRenderTarget(k.target);
  gl.render(k.blurPlane, cam);
  k.blurPlane.visible = false;
}
