// Лиса из скина Minecraft: сама модель, её позы и отрисовка на WebGL.
//
// Без библиотек (three.js весит в сотни раз больше самой лисы): модель
// игрока — это 12 коробок (6 частей тела и второй слой на каждой), текстура —
// тот же файл 64×64, что стоит в игре. Поэтому сменить скин = заменить файл.
//
// Здесь только «как нарисовать позу». Куда бежать и что говорить —
// в FoxRunner.tsx.

export type Pose = {
  /** Поворот всего тела: 0 — лицом к зрителю, плюс — вправо. Радианы. */
  yaw: number;
  headYaw: number;
  headPitch: number;
  /** Наклон рук и ног вперёд-назад; Z — руки в стороны. */
  armR: number;
  armL: number;
  armRz: number;
  armLz: number;
  legR: number;
  legL: number;
  /** 0 — стоит, 1 — присел, как по Shift. */
  crouch: number;
  /** 0 — стоит, 1 — сидит, ноги вперёд. */
  sit: number;
  lean: number;
};

export const REST: Pose = {
  yaw: 0, headYaw: 0, headPitch: 0, armR: 0, armL: 0, armRz: 0.06, armLz: 0.06,
  legR: 0, legL: 0, crouch: 0, sit: 0, lean: 0,
};

// Пропорции «мини»: большая голова, короткое тело.
const LEG = 0.66;
const BODY = 0.76;
const HEAD = 1.28;
const HIP = 12 * LEG;
const SHOULDER = HIP + 12 * BODY;

/** Сколько единиц модели помещается в холст по высоте и ширине. */
export const VIEW = { w: 38, h: 36, ground: 2.5 };

type Mat = Float32Array;

function mul(a: Mat, b: Mat): Mat {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
const move = (x: number, y: number, z: number): Mat => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const scale = (x: number, y: number, z: number): Mat => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
function rotX(a: number): Mat {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
}
function rotY(a: number): Mat {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
}
function rotZ(a: number): Mat {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}
const chain = (...m: Mat[]) => m.reduce(mul);

type Box = { u: number; v: number; w: number; h: number; d: number; at: [number, number, number]; grow: number };

/** Коробка скина: шесть граней по развёртке Minecraft. at — нижний левый
 *  задний угол относительно сустава, лицо смотрит в +z. */
function pushBox(out: number[], { u, v, w, h, d, at, grow }: Box) {
  const x0 = at[0] - grow, y0 = at[1] - grow, z0 = at[2] - grow;
  const x1 = at[0] + w + grow, y1 = at[1] + h + grow, z1 = at[2] + d + grow;
  const face = (corners: number[][], n: number[], fu: number, fv: number, fw: number, fh: number) => {
    // corners: верх-лево, верх-право, низ-право, низ-лево
    const uv = [[fu, fv], [fu + fw, fv], [fu + fw, fv + fh], [fu, fv + fh]];
    for (const i of [0, 1, 2, 0, 2, 3]) out.push(...corners[i], uv[i][0] / 64, uv[i][1] / 64, ...n);
  };
  face([[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], [0, 0, 1], u + d, v + d, w, h);
  face([[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]], [0, 0, -1], u + 2 * d + w, v + d, w, h);
  face([[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]], [-1, 0, 0], u, v + d, d, h);
  face([[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]], [1, 0, 0], u + d + w, v + d, d, h);
  face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], u + d, v, w, d);
  face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], u + d + w, v, w, d);
}

type Part = { uv: [number, number]; over: [number, number]; size: [number, number, number]; at: [number, number, number]; grow: number };
const PARTS: Record<"head" | "body" | "armR" | "armL" | "legR" | "legL", Part> = {
  head: { uv: [0, 0], over: [32, 0], size: [8, 8, 8], at: [-4, 0, -4], grow: 0.5 },
  body: { uv: [16, 16], over: [16, 32], size: [8, 12, 4], at: [-4, 0, -2], grow: 0.25 },
  armR: { uv: [40, 16], over: [40, 32], size: [4, 12, 4], at: [-3, -10, -2], grow: 0.25 },
  armL: { uv: [32, 48], over: [48, 48], size: [4, 12, 4], at: [-1, -10, -2], grow: 0.25 },
  legR: { uv: [0, 16], over: [0, 32], size: [4, 12, 4], at: [-2, -12, -2], grow: 0.25 },
  legL: { uv: [16, 48], over: [0, 48], size: [4, 12, 4], at: [-2, -12, -2], grow: 0.25 },
};
type PartName = keyof typeof PARTS;

/** Где стоит каждая часть тела в этой позе. */
function place(p: Pose): Record<PartName, Mat> {
  const drop = -p.crouch * 1.6 - p.sit * (HIP - 3.4);
  // Камера чуть сверху, как в игре от третьего лица.
  const root = chain(rotX(0.16), rotY(p.yaw), move(0, drop, 0));
  const bend = p.lean + p.crouch * 0.45;
  const torso = chain(root, move(0, HIP, -p.crouch * 1.5), rotX(bend));
  const top = 12 * BODY;
  const arm = (side: 1 | -1, swing: number, out: number) =>
    chain(torso, move(side * 5, top - 2 * BODY, 0), rotZ(side * out), rotX(swing - bend * 0.6), scale(1, BODY, 1));
  const leg = (side: 1 | -1, swing: number) =>
    chain(root, move(side * 2, HIP, -p.crouch * 1.5), rotZ(side * p.sit * 0.18), rotX(swing - p.sit * 1.45), scale(1, LEG, 1));
  return {
    body: chain(torso, scale(1, BODY, 1)),
    head: chain(torso, move(0, top, 0), rotX(-bend), rotY(p.headYaw), rotX(p.headPitch), scale(HEAD, HEAD, HEAD)),
    armR: arm(-1, p.armR, p.armRz),
    armL: arm(1, p.armL, p.armLz),
    legR: leg(-1, p.legR),
    legL: leg(1, p.legL),
  };
}

const VERT = `attribute vec3 p;attribute vec2 t;attribute vec3 n;uniform mat4 m;uniform vec4 v;varying vec2 uv;varying float l;
void main(){vec4 w=m*vec4(p,1.);gl_Position=vec4(w.x*v.x,w.y*v.y+v.z,-w.z*.01,1.);uv=t;
vec3 k=normalize(mat3(m)*n);l=.66+.34*max(0.,dot(k,normalize(vec3(-.35,.75,.6))))+.1*max(0.,k.z);}`;
const FRAG = `precision mediump float;uniform sampler2D s;uniform float r;varying vec2 uv;varying float l;
void main(){vec4 c=texture2D(s,uv);if(c.a<.5)discard;gl_FragColor=vec4(mix(c.rgb*l,vec3(.95,.2,.15),r),1.);}`;

export type FoxRenderer = { draw: (pose: Pose, hurt: number) => void; dispose: () => void };

/** null — браузер не дал WebGL: тогда лисы просто нет, страница цела. */
export function createFox(canvas: HTMLCanvasElement, skin: TexImageSource): FoxRenderer | null {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const data: number[] = [];
  const ranges = {} as Record<PartName, [number, number]>;
  for (const name of Object.keys(PARTS) as PartName[]) {
    const { uv, over, size: [w, h, d], at, grow } = PARTS[name];
    const start = data.length / 8;
    pushBox(data, { u: uv[0], v: uv[1], w, h, d, at, grow: 0 });
    pushBox(data, { u: over[0], v: over[1], w, h, d, at, grow });
    ranges[name] = [start, data.length / 8 - start];
  }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  for (const [name, size, offset] of [["p", 3, 0], ["t", 2, 12], ["n", 3, 20]] as const) {
    const loc = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 32, offset);
  }

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, skin);
  // NEAREST: пиксели скина остаются квадратами, без размытия.
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
  for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  const matrix = gl.getUniformLocation(program, "m");
  const view = gl.getUniformLocation(program, "v");
  const red = gl.getUniformLocation(program, "r");

  return {
    draw(pose, hurt) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(view, 2 / VIEW.w, 2 / VIEW.h, (2 * VIEW.ground) / VIEW.h - 1, 0);
      gl.uniform1f(red, hurt * 0.45);
      const mats = place(pose);
      for (const name of Object.keys(ranges) as PartName[]) {
        gl.uniformMatrix4fv(matrix, false, mats[name]);
        gl.drawArrays(gl.TRIANGLES, ...ranges[name]);
      }
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    },
  };
}

/** Макушка в долях высоты холста — от неё считается место подписи. */
export const TOP_SHARE = (VIEW.ground + SHOULDER + 8 * HEAD) / VIEW.h;
