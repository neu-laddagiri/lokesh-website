/**
 * A sheet of paper turning over. The sheet is a fine mesh laid round a cylinder: up to the fold it lies flat, then it
 * goes round, and what is left of it lies flat again on its back. Units are the page's own CSS pixels, with x from the
 * spine and y down, and z towards the reader.
 */

export type Point = { x: number; y: number };
/** Where the sheet starts to lift (points past `edge` along `dir`), and the cylinder it goes round. */
export type Fold = { dirX: number; dirY: number; edge: number; radius: number };

/** Paper neither stretches nor leaves the spine: how far the point `from` can be carried towards `to`. */
export function reach(h: number, from: Point, to: Point): Point {
  let { x, y } = to;
  for (let i = 0; i < 3; i++) {
    for (const spine of [0, h]) {
      const most = Math.hypot(from.x, from.y - spine);
      const far = Math.hypot(x, y - spine);
      if (far > most) [x, y] = [(x * most) / far, spine + ((y - spine) * most) / far];
    }
  }
  return { x, y };
}

/** The fold that carries the point `from` of the sheet to `to`, or null while it has hardly moved. */
export function foldTo(h: number, from: Point, to: Point, radius: number): Fold | null {
  const p = reach(h, from, to);
  const way = Math.hypot(from.x - p.x, from.y - p.y);
  if (way < 0.5) return null;
  const dirX = (from.x - p.x) / way, dirY = (from.y - p.y) / way;
  // The spine stays down: the sheet may not start to lift before it.
  const room = Math.min(from.x * dirX + from.y * dirY, from.x * dirX + (from.y - h) * dirY);
  const r = Math.max(0, Math.min(radius, way / Math.PI, (2 * room - way) / Math.PI));
  return { dirX, dirY, edge: from.x * dirX + from.y * dirY - (way + Math.PI * r) / 2, radius: r };
}

const HEAD = `#version 300 es
precision highp float;
const float PI = 3.14159265;
uniform vec2 uPage; uniform vec2 uDir; uniform float uEdge; uniform float uR; uniform vec2 uView; uniform vec2 uAt; uniform float uEye;
/* The soft shadow the part lying on its back throws on what is under it, at a flat point q. */
float flap(vec2 q) {
  q -= vec2(0.34, 0.5) * uR;
  float d = dot(q, uDir) - uEdge;
  float along = d > 0.0 ? uR * (PI - asin(min(d / max(uR, 0.01), 1.0))) : PI * uR - d;
  vec2 p = q + uDir * (along - d);
  vec2 off = max(max(-p, p - uPage), 0.0);
  return 0.36 * (1.0 - smoothstep(0.0, 1.7 * uR + 5.0, length(off))) * (1.0 - smoothstep(0.1 * uR, uR + 0.01, d));
}
vec4 seen(vec3 p) {
  vec2 mid = uView * 0.5, s = mid + (p.xy + uAt - mid) * (uEye / (uEye - p.z));
  return vec4(s.x / uView.x * 2.0 - 1.0, 1.0 - s.y / uView.y * 2.0, -p.z / 2000.0, 1.0);
}`;

const SHEET_V = `${HEAD}
in vec2 aUv; out vec2 vUv; out vec2 vAt; out float vTurn;
void main() {
  vec2 p = aUv * uPage;
  float d = dot(p, uDir) - uEdge, z = 0.0;
  vUv = aUv; vTurn = 0.0;
  if (d > 0.0) {
    float turn = uR > 0.01 ? min(d / uR, PI) : PI, rest = max(0.0, d - PI * uR);
    p += uDir * (uR * sin(turn) - rest - d);
    z = uR * (1.0 - cos(turn)) + 0.05;
    vTurn = turn;
  }
  vAt = p;
  gl_Position = seen(vec3(p, z));
}`;

const SHEET_F = `${HEAD}
in vec2 vUv; in vec2 vAt; in float vTurn; out vec4 color;
uniform sampler2D uFront; uniform sampler2D uBack; uniform float uHasBack; uniform float uDim; uniform float uFade; uniform vec2 uGutter;
void main() {
  bool front = gl_FrontFacing;
  vec3 paper = front ? texture(uFront, vUv).rgb
    : uHasBack > 0.5 ? texture(uBack, vec2(1.0 - vUv.x, vUv.y)).rgb
    : mix(vec3(0.985, 0.98, 0.965), texture(uFront, vUv).rgb, 0.09);
  vec3 n = vec3(-uDir * sin(vTurn), cos(vTurn)) * (front ? 1.0 : -1.0);
  float lit = dot(n, vec3(-0.32, -0.46, 0.828));
  float shade = 1.0 + min(0.0, lit - 0.828) * 0.62;
  if (!front) shade *= 1.0 - 0.1 * sin(vTurn);
  if (front) shade *= 1.0 - flap(vAt) * (1.0 - smoothstep(0.0, 1.3, vTurn));
  shade *= 1.0 - 0.2 * (front ? uGutter.x : uGutter.y) * exp(-vUv.x * uPage.x / 15.0);
  color = vec4(paper * shade * uDim, 1.0) * (vTurn > 0.0 ? uFade : 1.0);
}`;

const SHADE_V = `${HEAD}
in vec2 aUv; out vec2 vAt; uniform vec2 uFrom;
void main() { vAt = vec2(mix(uFrom.x, uFrom.y, aUv.x), aUv.y * uPage.y); gl_Position = seen(vec3(vAt, 0.0)); }`;

const SHADE_F = `${HEAD}
in vec2 vAt; out vec4 color;
void main() {
  float d = dot(vAt, uDir) - uEdge;
  float under = vAt.x > 0.0 && d > 0.0 ? 0.4 * exp(-max(0.0, d - uR * 0.9) / (uR * 1.1 + 1.0)) * smoothstep(0.0, 12.0, uR) : 0.0;
  color = vec4(0.0, 0.0, 0.0, 1.0 - (1.0 - under) * (1.0 - flap(vAt)));
}`;

export type Curl = {
  /** The page's size, whether there is a page left of the spine too, and the room round them that a bulge may use. */
  size(page: { w: number; h: number }, spread: boolean, room: number, scale: number): void;
  /** A page's picture, kept on the graphics card until it is dropped. */
  keep(picture: TexImageSource): WebGLTexture | null;
  drop(texture: WebGLTexture): void;
  /** `dim`: how bright white is. `fade`: how solid the lifted part is. `gutter`: 1 where the front, or the back, meets another page at the spine. */
  draw(fold: Fold, front: WebGLTexture, back: WebGLTexture | null, look: { dim: number; fade: number; gutter: [number, number] }): void;
  clear(): void;
  gone(): boolean;
  dispose(): void;
};

/** Null where the browser has no WebGL 2; the reader then changes pages without the turn. */
export async function createCurl(canvas: HTMLCanvasElement): Promise<Curl | null> {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, depth: true, powerPreference: "high-performance" });
  if (!gl) return null;

  const link = (vertex: string, fragment: string) => {
    const program = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.bindAttribLocation(program, 0, "aUv");
    gl.linkProgram(program);
    return program;
  };
  const programs = [link(SHEET_V, SHEET_F), link(SHADE_V, SHADE_F)];
  // Asking for the result at once would hold the page still while the driver compiles.
  const wait = gl.getExtension("KHR_parallel_shader_compile");
  while (wait && !gl.isContextLost() && !programs.every((p) => gl.getProgramParameter(p, wait.COMPLETION_STATUS_KHR))) {
    await new Promise((next) => requestAnimationFrame(next));
  }
  if (!programs.every((p) => gl.getProgramParameter(p, gl.LINK_STATUS))) return null;
  const [sheet, shade] = programs.map((program) => {
    const at = new Map<string, WebGLUniformLocation | null>();
    return {
      program,
      u: (name: string) => {
        if (!at.has(name)) at.set(name, gl.getUniformLocation(program, name));
        return at.get(name)!;
      },
    };
  });

  // One mesh for both: the shadow only needs its corners.
  const ACROSS = 84, DOWN = 96;
  const uv = new Float32Array((ACROSS + 1) * (DOWN + 1) * 2);
  const order = new Uint16Array(ACROSS * DOWN * 6);
  for (let j = 0, n = 0; j <= DOWN; j++) for (let i = 0; i <= ACROSS; i++) [uv[n++], uv[n++]] = [i / ACROSS, j / DOWN];
  for (let j = 0, n = 0; j < DOWN; j++) {
    for (let i = 0; i < ACROSS; i++) {
      const a = j * (ACROSS + 1) + i, b = a + ACROSS + 1;
      for (const v of [a, a + 1, b, a + 1, b + 1, b]) order[n++] = v;
    }
  }
  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
  gl.frontFace(gl.CW);
  gl.depthFunc(gl.LEQUAL);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const soft = gl.getExtension("EXT_texture_filter_anisotropic");
  let page = { w: 1, h: 1 };
  let from = 0, left = 0, top = 0, width = 1, height = 1;

  const set = (p: { program: WebGLProgram; u: (name: string) => WebGLUniformLocation | null }, fold: Fold) => {
    gl.useProgram(p.program);
    gl.uniform2f(p.u("uPage"), page.w, page.h);
    gl.uniform2f(p.u("uDir"), fold.dirX, fold.dirY);
    gl.uniform1f(p.u("uEdge"), fold.edge);
    gl.uniform1f(p.u("uR"), fold.radius);
    gl.uniform2f(p.u("uView"), width, height);
    gl.uniform2f(p.u("uAt"), left, top);
    gl.uniform1f(p.u("uEye"), page.h * 2.6);
  };

  const curl: Curl = {
    size(next, spread, room, scale) {
      page = next;
      from = spread ? -page.w : 0;
      left = room - from;
      top = room;
      width = page.w - from + 2 * room;
      height = page.h + 2 * room;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      canvas.style.cssText = `left:${from - room}px;top:${-room}px;width:${width}px;height:${height}px`;
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    keep(picture) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (soft) gl.texParameteri(gl.TEXTURE_2D, soft.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      return texture;
    },
    drop: (texture) => gl.deleteTexture(texture),
    draw(fold, front, back, { dim, fade, gutter }) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      set(shade, fold);
      gl.uniform2f(shade.u("uFrom"), from, page.w);
      gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
      gl.enable(gl.DEPTH_TEST);
      set(sheet, fold);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, back ?? front);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, front);
      gl.uniform1i(sheet.u("uFront"), 0);
      gl.uniform1i(sheet.u("uBack"), 1);
      gl.uniform1f(sheet.u("uHasBack"), back ? 1 : 0);
      gl.uniform1f(sheet.u("uDim"), dim);
      gl.uniform1f(sheet.u("uFade"), fade);
      gl.uniform2f(sheet.u("uGutter"), gutter[0], gutter[1]);
      gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
    },
    clear() {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    },
    gone: () => gl.isContextLost(),
    dispose: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
  // The first drawing is the slow one. It is made here, and wiped before anyone can see it.
  const speck = curl.keep(new ImageData(1, 1))!;
  curl.draw({ dirX: 1, dirY: 0, edge: 0.5, radius: 0.1 }, speck, speck, { dim: 1, fade: 1, gutter: [1, 1] });
  curl.clear();
  curl.drop(speck);
  return curl;
}
