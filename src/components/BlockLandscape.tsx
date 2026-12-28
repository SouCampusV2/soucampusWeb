"use client";

import { useEffect, useRef } from "react";

// Живой фон для миниатюр на главной (HomeShop): пейзаж из крупных блоков в несколько слоёв, дальние
// светлее, ближние темнее. Внизу слои уходят почти в чёрный, там текст.
// Первая версия (светящиеся волны в духе Spotify Wrapped) показалась владельцу
// слишком «сайфайной», от неё остались зерно и свечение.

export type Land = "mesa" | "sea" | "forest";
const LANDS: Land[] = ["mesa", "sea", "forest"];

const VERTEX = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size; uniform float time; uniform int land; uniform vec3 ramp[5]; uniform vec2 mouse;
out vec4 color;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(hash(vec2(i, 1.7)), hash(vec2(i + 1., 1.7)), f); }

const float CELLS = 34.;

// Высота слоя в блоках над столбцом x.
float ridge(int layer, float x){
  float l = float(layer);
  if (land == 0) {
    // Плоские вершины и крутые бока, как у терракотовых гор.
    float n = noise(x * .09 + l * 13.) ;
    return smoothstep(.36, .56, n) * (12. - l * 1.6) + smoothstep(.6, .72, n) * 4. + noise(x * .4 + l * 5.) * 1.4;
  }
  if (land == 1) return (sin(x * .42 + time * (.55 + l * .12) + l * 2.1) + sin(x * .19 - time * .35 + l)) * 1.35 + 2.;
  // Ельник: у каждого дерева ступенчатая верхушка.
  float cell = floor(x / 5.);
  float tall = 4. + hash(vec2(cell, l * 3.1 + 2.)) * 6.;
  float side = abs(mod(x, 5.) - 2.);
  return max(0., tall - side * 2.6) + noise(x * .08 + l * 9.) * 6.;
}

void main(){
  vec2 uv = gl_FragCoord.xy / size.x;
  float rows = CELLS * size.y / size.x;
  vec2 cell = floor(uv * CELLS);
  float tall = cell.y / rows;

  // Небо ступенями: светлее у горизонта.
  float glow = 1. - smoothstep(.0, .62, distance(vec2(cell.x / CELLS, tall), vec2(.5, .62)));
  float bands = floor((glow + (hash(cell) - .5) * .07) * 7.) / 7.;
  vec3 c = mix(ramp[3], ramp[4], clamp(bands * 1.25, 0., 1.));

  // Квадратное солнце за постройкой.
  vec2 sun = abs(cell + .5 - vec2(CELLS * .74, rows * .86) - floor(mouse * -2.));
  if (max(sun.x, sun.y) < 3.) c = mix(ramp[4], vec3(1), .55);
  else if (max(sun.x, sun.y) < 4.) c = mix(c, ramp[4], .6);

  // Пять слоёв от дальнего к ближнему.
  for (int i = 0; i < 5; i++) {
    float l = float(i);
    float shift = land == 1 ? 0. : floor(time * (.12 + l * .1) + mouse.x * (l + 1.) * 2.5);
    float x = cell.x + shift + l * 31.;
    float top = floor(rows * (.64 - l * .078) + ridge(i, x));
    if (cell.y >= top) continue;
    vec3 near = mix(ramp[2], ramp[1], clamp(l / 2., 0., 1.));
    near = mix(near, ramp[0], clamp((l - 2.) / 2., 0., 1.));
    float deep = top - cell.y;
    // Верхний блок светлее, как трава на земле; ниже лёгкая рябь блоков.
    near *= deep < 1.5 ? 1.22 : 1. + (hash(vec2(x, cell.y + l * 50.)) - .5) * .07;
    if (land == 0 && mod(cell.y + l * 2., 5.) < 1.) near *= .88;
    if (land == 1 && deep < 1.5) near = mix(near, vec3(1), .3 - l * .05);
    c = near;
  }

  // Текст внизу лежит на почти чёрном.
  c *= mix(.16, 1., smoothstep(.2, .5, uv.y * size.x / size.y));
  c += (hash(gl_FragCoord.xy + fract(time) * 61.) - .5) * .03;
  color = vec4(c, 1.);
}`;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export function BlockLandscape({ land, ramp, className = "" }: { land: Land; ramp: string[]; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const colors = ramp.join();
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    // Секция далеко внизу главной: видеокарту трогаем, только когда до неё
    // почти доскроллили, иначе это тормозит загрузку первого экрана.
    let stop: (() => void) | undefined;
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        stop = start(canvas, land, colors);
      },
      { rootMargin: "600px" },
    );
    near.observe(canvas);
    return () => {
      near.disconnect();
      stop?.();
    };
  }, [land, colors]);
  return <canvas ref={ref} aria-hidden className={`block h-full w-full ${className}`} />;
}

function start(canvas: HTMLCanvasElement, land: Land, colors: string) {
  const gl = canvas.getContext("webgl2", { antialias: false, powerPreference: "low-power" });
  // Нет WebGL — остаётся градиент под холстом.
  if (!gl) return;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error("BlockLandscape:", gl.getProgramInfoLog(program));
    return;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform1i(at("land"), LANDS.indexOf(land));
  gl.uniform3fv(at("ramp"), colors.split(",").flatMap(rgb));
  const [size, time, mouse] = [at("size"), at("time"), at("mouse")];

  const card = canvas.parentElement!;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const aim = { x: 0, y: 0, speed: 1 };
  const now = { x: 0, y: 0, speed: 1, clock: 11 };
  let frame = 0;
  let last = 0;
  const draw = () => {
    const scale = Math.min(1.5, window.devicePixelRatio);
    const [w, h] = [Math.round(canvas.clientWidth * scale), Math.round(canvas.clientHeight * scale)];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.uniform2f(size, w, h);
    gl.uniform1f(time, now.clock);
    gl.uniform2f(mouse, now.x, now.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const tick = (t: number) => {
    frame = requestAnimationFrame(tick);
    // 30 кадров в секунду: движение медленное, больше не нужно.
    if (t - last < 32) return;
    const dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    now.x += (aim.x - now.x) * 0.08;
    now.y += (aim.y - now.y) * 0.08;
    now.speed += (aim.speed - now.speed) * 0.06;
    now.clock += dt * now.speed;
    draw();
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const box = card.getBoundingClientRect();
    Object.assign(aim, { x: (e.clientX - box.left) / box.width - 0.5, y: 0.5 - (e.clientY - box.top) / box.height, speed: 1.6 });
  };
  const leave = () => Object.assign(aim, { x: 0, y: 0, speed: 1 });
  const seen = new IntersectionObserver(([e]) => {
    cancelAnimationFrame(frame);
    if (e.isIntersecting && !still) frame = requestAnimationFrame(tick);
  });
  const resize = new ResizeObserver(draw);
  resize.observe(canvas);
  seen.observe(canvas);
  if (!still) {
    card.addEventListener("pointermove", move);
    card.addEventListener("pointerleave", leave);
  }
  return () => {
    cancelAnimationFrame(frame);
    seen.disconnect();
    resize.disconnect();
    card.removeEventListener("pointermove", move);
    card.removeEventListener("pointerleave", leave);
  };
}
