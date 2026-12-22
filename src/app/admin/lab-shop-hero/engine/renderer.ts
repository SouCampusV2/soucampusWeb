import { paintMaterials } from "./materials";
import { apply, chain, lookAt, mul, ortho, perspective, type Mat, type Vec3 } from "./math";
import { STRIDE, type Geometry } from "./model";

// Маленький рендер на WebGL2: солнце с тенью, до четырёх ламп, туман, ореолы.
// Без three.js: он весит около 170 КБ, а сценам нужны только коробки.

export type Mesh = { vao: WebGLVertexArrayObject; count: number; buffers: WebGLBuffer[] };

export type Draw = {
  mesh: Mesh;
  at: Mat;
  /** Своя картинка вместо плиток: фото карты, скин. */
  texture?: WebGLTexture;
  /** Кусок картинки: x, y, ширина, высота в долях. */
  crop?: [number, number, number, number];
  /** 0 — освещается сценой, 1 — показывает картинку как есть. */
  flat?: number;
  /** Подсветка выбранного, 0–1. */
  lift?: number;
  /** Не отбрасывает тень. */
  ghost?: boolean;
  /** Только тень, самой вещи не видно (оконная рама за кадром). */
  shadowOnly?: boolean;
};
export type Glow = { at: Vec3; size: number; color: Vec3; power: number };
export type Lamp = { at: Vec3; color: Vec3; reach: number };

export type Frame = {
  camera: { eye: Vec3; target: Vec3; fov: number; shift: [number, number] };
  sun: { from: Vec3; color: Vec3 };
  sky: Vec3;
  ground: Vec3;
  fog: { color: Vec3; near: number; far: number };
  lamps: Lamp[];
  /** Насколько ярко горят светящиеся части. */
  glow: number;
  /** Куда смотрит тень и какой круг накрывает. */
  shadow: { center: Vec3; radius: number };
  draws: Draw[];
  glows: Glow[];
};

const VERT = `#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec2 t;layout(location=2) in vec3 n;layout(location=3) in vec3 e;
uniform mat4 M,V,S;uniform vec4 crop;
out vec2 uv;out vec3 N,W,E;out vec4 L;out float depth;
void main(){vec4 w=M*vec4(p,1.);W=w.xyz;N=mat3(M)*n;uv=crop.xy+t*crop.zw;E=e;L=S*vec4(w.xyz+normalize(N)*.35,1.);gl_Position=V*w;depth=gl_Position.w;}`;

const FRAG = `#version 300 es
precision highp float;precision highp sampler2DArray;precision highp sampler2DShadow;
in vec2 uv;in vec3 N,W,E;in vec4 L;in float depth;out vec4 o;
uniform sampler2DArray tiles;uniform sampler2D image;uniform sampler2DShadow shade;
uniform bool pic;uniform float flatness,lift,glow,texel;
uniform vec3 sunDir,sunColor,sky,ground,fogColor;uniform vec2 fog;
uniform vec4 lampAt[4];uniform vec3 lampColor[4];
float lit(){vec3 q=L.xyz/L.w*.5+.5;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>1.)return 1.;
float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture(shade,vec3(q.xy+vec2(i,j)*texel*1.3,q.z-.0012));return s/9.;}
void main(){
vec4 c=pic?texture(image,uv):texture(tiles,vec3(uv,E.x));if(c.a<.5)discard;
vec3 a=pow(c.rgb,vec3(2.2)),n=normalize(N);float ao=E.y*E.y*.35+E.y*.65;
float d=max(dot(n,sunDir),0.);
vec3 l=mix(ground,sky,n.y*.5+.5)*ao+sunColor*d*(d>0.?lit():0.)*mix(ao,1.,.6);
for(int i=0;i<4;i++){vec3 v=lampAt[i].xyz-W;float r=length(v);float f=max(1.-r/lampAt[i].w,0.);
l+=lampColor[i]*f*f*(.25+.75*max(dot(n,v/max(r,.01)),0.))*ao;}
vec3 k=a*l+a*E.z*glow;k=mix(k,a,flatness);k+=vec3(1.,.42,.1)*lift*.22;
k=mix(k,fogColor,clamp((depth-fog.x)/(fog.y-fog.x),0.,1.)*(1.-flatness));
if(flatness<.99){vec3 q=k*.78,m=q*(2.51*q+.03)/(q*(2.43*q+.59)+.14);k=mix(m,k,flatness);}
o=vec4(pow(clamp(k,0.,1.),vec3(1./2.2)),1.);}`;

const SHADOW_VERT = `#version 300 es
layout(location=0) in vec3 p;uniform mat4 M,S;void main(){gl_Position=S*M*vec4(p,1.);}`;
const SHADOW_FRAG = `#version 300 es
precision mediump float;void main(){}`;

const GLOW_VERT = `#version 300 es
uniform mat4 V;uniform vec4 at;uniform float aspect;out vec2 q;
void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec4 c=V*vec4(at.xyz,1.);gl_Position=c+vec4(q.x*at.w/aspect,q.y*at.w,-.6,0.);}`;
const GLOW_FRAG = `#version 300 es
precision mediump float;in vec2 q;uniform vec3 color;out vec4 o;
void main(){float d=max(1.-length(q),0.);o=vec4(color*d*d*d,0.);}`;

function compile(gl: WebGL2RenderingContext, vert: string, frag: string) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error("[scene]", gl.getProgramInfoLog(program));
    return null;
  }
  const cache = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
    return cache.get(name)!;
  };
  return { program, at };
}

export type Renderer = NonNullable<ReturnType<typeof createRenderer>>;

/** null — WebGL2 нет: баннер покажет обычное фото. */
export function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" });
  if (!gl) return null;
  const main = compile(gl, VERT, FRAG);
  const cast = compile(gl, SHADOW_VERT, SHADOW_FRAG);
  const halo = compile(gl, GLOW_VERT, GLOW_FRAG);
  if (!main || !cast || !halo) return null;

  const meshes: Mesh[] = [];
  const textures: WebGLTexture[] = [];

  // Плитки материалов.
  const { data, count } = paintMaterials();
  const tiles = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tiles);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA, 16, 16, count, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR);

  // Карта теней.
  const SHADOW = window.matchMedia("(pointer: coarse)").matches ? 1024 : 2048;
  const shade = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shade);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
  for (const [k, v] of [
    [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);
  let view: Mat = chain(ortho(1, 0, 1));

  return {
    mesh({ vertices, indices }: Geometry): Mesh {
      const vao = gl.createVertexArray();
      const buffers = [gl.createBuffer(), gl.createBuffer()];
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      for (const [i, size, offset] of [[0, 3, 0], [1, 2, 3], [2, 3, 5], [3, 3, 8]]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
      }
      gl.bindVertexArray(null);
      const mesh = { vao, count: indices.length, buffers };
      meshes.push(mesh);
      return mesh;
    },

    /** pixel — без сглаживания, для скина. */
    texture(source: TexImageSource, pixel = false): WebGLTexture {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (pixel) {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      } else {
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
        if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      }
      textures.push(texture);
      return texture;
    },

    render(f: Frame) {
      const aspect = canvas.width / canvas.height;
      const { eye, target: aim, fov, shift } = f.camera;
      view = mul(perspective(fov, aspect, 10, 2400, shift), lookAt(eye, aim));
      const { center, radius } = f.shadow;
      const from: Vec3 = [center[0] + f.sun.from[0] * 400, center[1] + f.sun.from[1] * 400, center[2] + f.sun.from[2] * 400];
      const light = mul(ortho(radius, 400 - radius * 1.6, 400 + radius * 1.6), lookAt(from, center));

      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, SHADOW, SHADOW);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(cast.program);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
      gl.uniformMatrix4fv(cast.at("S"), false, light);
      for (const d of f.draws) {
        if (d.ghost) continue;
        gl.uniformMatrix4fv(cast.at("M"), false, d.at);
        gl.bindVertexArray(d.mesh.vao);
        gl.drawElements(gl.TRIANGLES, d.mesh.count, gl.UNSIGNED_INT, 0);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const u = main.at;
      gl.useProgram(main.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tiles);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, shade);
      gl.activeTexture(gl.TEXTURE1);
      gl.uniform1i(u("tiles"), 0);
      gl.uniform1i(u("image"), 1);
      gl.uniform1i(u("shade"), 2);
      gl.uniform1f(u("texel"), 1 / SHADOW);
      gl.uniformMatrix4fv(u("V"), false, view);
      gl.uniformMatrix4fv(u("S"), false, light);
      gl.uniform3fv(u("sunDir"), f.sun.from);
      gl.uniform3fv(u("sunColor"), f.sun.color);
      gl.uniform3fv(u("sky"), f.sky);
      gl.uniform3fv(u("ground"), f.ground);
      gl.uniform3fv(u("fogColor"), f.fog.color);
      gl.uniform2f(u("fog"), f.fog.near, f.fog.far);
      gl.uniform1f(u("glow"), f.glow);
      for (let i = 0; i < 4; i++) {
        const lamp = f.lamps[i];
        gl.uniform4f(u(`lampAt[${i}]`), ...(lamp?.at ?? [0, 0, 0]), lamp?.reach ?? 1);
        gl.uniform3fv(u(`lampColor[${i}]`), lamp?.color ?? [0, 0, 0]);
      }
      for (const d of f.draws) {
        if (d.shadowOnly) continue;
        gl.uniform1i(u("pic"), d.texture ? 1 : 0);
        gl.bindTexture(gl.TEXTURE_2D, d.texture ?? null);
        gl.uniform4fv(u("crop"), d.crop ?? [0, 0, 1, 1]);
        gl.uniform1f(u("flatness"), d.flat ?? 0);
        gl.uniform1f(u("lift"), d.lift ?? 0);
        gl.uniformMatrix4fv(u("M"), false, d.at);
        gl.bindVertexArray(d.mesh.vao);
        gl.drawElements(gl.TRIANGLES, d.mesh.count, gl.UNSIGNED_INT, 0);
      }

      // Ореолы: складываются со светом под ними, глубину не пишут.
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(halo.program);
      gl.bindVertexArray(null);
      gl.uniformMatrix4fv(halo.at("V"), false, view);
      gl.uniform1f(halo.at("aspect"), aspect);
      const zoom = 1 / Math.tan(fov / 2);
      for (const g of f.glows) {
        if (g.power <= 0.01) continue;
        gl.uniform4f(halo.at("at"), ...g.at, g.size * zoom);
        gl.uniform3f(halo.at("color"), g.color[0] * g.power, g.color[1] * g.power, g.color[2] * g.power);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    },

    /** Точка сцены → доли холста от левого верхнего угла. */
    project(p: Vec3): [number, number] {
      const [x, y, , w] = apply(view, p);
      return [(x / w) * 0.5 + 0.5, 0.5 - (y / w) * 0.5];
    },

    /** Обратно: точка экрана (в долях) → точка на плоскости, где координата
     *  axis равна value. Так курсор попадает на стену или на стол. */
    pick(sx: number, sy: number, axis: 1 | 2, value: number): Vec3 {
      const nx = sx * 2 - 1, ny = 1 - sy * 2;
      const other = axis === 1 ? 2 : 1;
      const row = (n: number, r: 0 | 1) => {
        const k = (c: number) => view[c * 4 + r] - n * view[c * 4 + 3];
        return [k(0), k(other), -(k(axis) * value + k(3))];
      };
      const [a, b, e] = row(nx, 0), [c, d, g] = row(ny, 1);
      const det = a * d - b * c || 1e-6;
      const out: Vec3 = [(e * d - b * g) / det, 0, 0];
      out[other] = (a * g - e * c) / det;
      out[axis] = value;
      return out;
    },

    dispose() {
      for (const m of meshes) {
        gl.deleteVertexArray(m.vao);
        m.buffers.forEach((b) => gl.deleteBuffer(b));
      }
      [tiles, shade, ...textures].forEach((t) => gl.deleteTexture(t));
      gl.deleteFramebuffer(target);
      [main, cast, halo].forEach((p) => gl.deleteProgram(p.program));
    },
  };
}
