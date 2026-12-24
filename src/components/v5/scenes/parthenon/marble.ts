import * as THREE from "three";

/*
 * The stones' material: one for every block, tinted block by block. On top of the desk's light it knows three things of
 * its own: how little daylight reaches in under the roof, the floodlights at night (a row of lamps on the ground along
 * each side, and warmer ones inside the colonnade), and the flash of 1687. They are worked out in the shader from where
 * a point is in the temple (metres), so none of them is another light for every other thing in the scene.
 */

export type MarbleDials = {
  /** Night floodlights, 0 to 1. */
  flood: { value: number };
  /** The roof is on: it is dim inside. */
  roof: { value: number };
  /** The explosion's light, 0 to 1. */
  flash: { value: number };
};

export function marbleDials(): MarbleDials {
  return { flood: { value: 0 }, roof: { value: 0 }, flash: { value: 0 } };
}

const VERTEX = /* glsl */ `
#include <project_vertex>
{
  vec4 site = vec4( transformed, 1.0 );
  vec3 siteN = objectNormal;
  #ifdef USE_INSTANCING
    site = instanceMatrix * site;
    siteN = mat3( instanceMatrix ) * siteN;
  #endif
  vSite = site.xyz;
  vSiteN = siteN;
}
`;

const HEAD = /* glsl */ `
varying vec3 vSite;
varying vec3 vSiteN;
uniform float uFlood;
uniform float uRoof;
uniform float uFlash;

/** A row of lamps on the ground, one every 8.6 m, shining at the temple from \`out_\` metres off this side. */
float lampRow( vec3 p, vec3 n, vec2 side, float reach, float out_ ) {
  float across = dot( p.xz, side );
  float along = dot( p.xz, vec2( -side.y, side.x ) );
  float pool = ( fract( along / 8.58 + 0.5 ) - 0.5 ) * 8.58;
  vec3 l = vec3( side.x * ( reach + out_ - across ), -0.4 - p.y, side.y * ( reach + out_ - across ) );
  l.xz -= vec2( -side.y, side.x ) * pool * 0.9;
  float d = length( l );
  return max( dot( n, l / d ), 0.0 ) * 1.0 / ( 1.0 + d * d / 120.0 ) * step( across, reach + out_ );
}
`;

const GLOW = /* glsl */ `
#include <emissivemap_fragment>
if ( uFlood > 0.001 || uFlash > 0.001 ) {
  vec3 sn = normalize( vSiteN );
  vec3 stone = diffuseColor.rgb;
  float inX = smoothstep( 33.2, 32.2, abs( vSite.x ) );
  float inZ = smoothstep( 13.9, 12.9, abs( vSite.z ) );
  float inner = inX * inZ;
  float wash = lampRow( vSite, sn, vec2( 1.0, 0.0 ), 35.0, 7.5 ) + lampRow( vSite, sn, vec2( -1.0, 0.0 ), 35.0, 7.5 )
    + lampRow( vSite, sn, vec2( 0.0, 1.0 ), 15.8, 7.5 ) + lampRow( vSite, sn, vec2( 0.0, -1.0 ), 15.8, 7.5 );
  // Inside, lamps at the foot of the columns light the hall's walls and the backs of the columns.
  float low = exp( -max( vSite.y - 1.6, 0.0 ) / 7.5 );
  float side = 0.35 + 0.65 * ( 1.0 - abs( sn.y ) );
  vec3 light = vec3( 1.0, 0.86, 0.62 ) * wash * mix( 1.0, 0.3, inner ) * 2.3 + vec3( 1.0, 0.66, 0.3 ) * inner * low * side * 0.95;
  totalEmissiveRadiance += stone * light * uFlood;
  if ( uFlash > 0.001 ) {
    vec3 f = vec3( -4.0, 5.0, 0.0 ) - vSite;
    float fd = length( f );
    totalEmissiveRadiance += stone * vec3( 1.0, 0.55, 0.2 ) * ( 0.25 + max( dot( sn, f / fd ), 0.0 ) ) * 9.0 / ( 1.0 + fd * fd / 60.0 ) * uFlash;
  }
}
`;

const SHADE = /* glsl */ `
#include <aomap_fragment>
{
  float deepX = smoothstep( 34.4, 29.0, abs( vSite.x ) );
  float deepZ = smoothstep( 15.2, 10.6, abs( vSite.z ) );
  float under = deepX * deepZ * smoothstep( 15.6, 14.4, vSite.y );
  float shade = mix( 1.0, mix( 0.78, 0.52, uRoof ), under );
  reflectedLight.indirectDiffuse *= shade;
  reflectedLight.indirectSpecular *= shade;
}
`;

export function marble(dials: MarbleDials) {
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.78, metalness: 0, vertexColors: true });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uFlood = dials.flood;
    shader.uniforms.uRoof = dials.roof;
    shader.uniforms.uFlash = dials.flash;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSite;\nvarying vec3 vSiteN;")
      .replace("#include <project_vertex>", VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${HEAD}`)
      .replace("#include <emissivemap_fragment>", GLOW)
      .replace("#include <aomap_fragment>", SHADE);
  };
  m.customProgramCacheKey = () => "parthenon-marble";
  return m;
}

/** Shades a drum's flutes: the grooves are darker than the ridges between them. Other parts are left white. */
export function shadeFlutes(g: THREE.BufferGeometry, fluted: boolean) {
  const p = g.attributes.position;
  const out = new Float32Array(p.count * 3).fill(1);
  if (fluted) {
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getZ(i));
      const full = 1 - 0.015 * p.getY(i);
      const deep = Math.min(1, Math.max(0, (full - r) / 0.05));
      out.fill(1 - deep * 0.24, i * 3, i * 3 + 3);
    }
  }
  g.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return g;
}
