import { createSprings, REST, type Mood, type Pose } from "./fox";
import { clamp } from "./math";

// Поведение лисы: куда идти, когда прыгать, что говорить. Про экран и WebGL
// не знает ничего — одна и та же для всех сцен. Длины — в единицах сцены.

type Act = "idle" | "walk" | "run" | "jump" | "wave" | "sit" | "point" | "cheer" | "look";
const WALK = 17, RUN = 62, GRAVITY = 330;
const YAY = ["Hehe!", "Hi, friend!", "Your maps are in good paws!"];
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export type Brain = ReturnType<typeof createBrain>;

export function createBrain({ lines, calm, range }: { lines: string[]; calm: boolean; range: () => [number, number] }) {
  const springs = createSprings();
  let act: Act = calm ? "idle" : "run";
  let left = 1.5, goal = 0, x = calm ? 0 : range()[0] - 30, y = 0, vy = 0, windup = 0;
  let dir = 1, stride = 0, time = 0, speed = 0;
  let after: { say?: string; aim: number } | null = null;
  let aim = 1;
  let line = 0, quiet = calm ? 0 : 2.4, talk = 0, say: string | null = null;
  let blink = 2, happy = 0, hearts = 0;

  const speak = (text: string, seconds = 3.6) => {
    say = text;
    talk = seconds;
    quiet = seconds + 6 + Math.random() * 5;
  };
  const go = (to: number, how: "walk" | "run") => {
    const [a, b] = range();
    goal = clamp(to, a, b);
    act = how;
  };
  const jump = (power: number) => {
    if (y > 0 || windup > 0) return;
    windup = 0.11;
    vy = power;
  };
  const next = () => {
    const roll = Math.random();
    const [a, b] = range();
    if (roll < 0.34) return go(a + Math.random() * (b - a), roll < 0.1 ? "run" : "walk");
    act = pick(["idle", "idle", "look", "wave", "sit", "jump"] as const);
    left = { idle: 2.6, look: 2.4, wave: 1.9, sit: 4, jump: 0.8 }[act as "idle"];
    if (act === "jump") jump(105);
  };

  const target = (gaze: { yaw: number; pitch: number } | null): Pose => {
    const p: Pose = { ...REST };
    const breath = Math.sin(time * 2.3);
    p.armRz += breath * 0.03;
    p.armLz += breath * 0.03;
    p.squash = breath * 0.008;
    p.yaw = dir * 0.38;
    p.tail = Math.sin(time * 2.1) * 0.28;
    p.ears = Math.max(0, Math.sin(time * 0.7) * 8 - 7.6) * 0.8;
    const moving = act === "walk" || act === "run";
    if (moving) {
      const fast = act === "run";
      const s = Math.sin(stride), power = fast ? 0.95 : 0.55;
      p.yaw = dir * (fast ? 1.2 : 1.05);
      p.legR = s * power;
      p.legL = -s * power;
      // Колено сгибается, пока нога идёт вперёд.
      p.kneeR = Math.max(0, Math.cos(stride)) * (fast ? 1.35 : 0.75);
      p.kneeL = Math.max(0, -Math.cos(stride)) * (fast ? 1.35 : 0.75);
      p.armR = -s * power * 0.9;
      p.armL = s * power * 0.9;
      p.elbowR = p.elbowL = fast ? 1.25 : 0.4;
      p.lean = fast ? 0.24 : 0.05;
      p.roll = Math.sin(stride) * 0.04;
      p.squash = Math.cos(stride * 2) * (fast ? 0.045 : 0.02);
      p.headPitch = fast ? -0.08 : 0;
      p.tail = Math.sin(stride) * 0.35;
      p.tailUp = fast ? 0.55 : 0.15;
      p.ears = fast ? 0.35 : 0.05;
    }
    if (act === "wave") {
      p.yaw = 0.05;
      p.armRz = 2.45;
      p.elbowR = 0.3;
      p.armRz += Math.sin(time * 12) * 0.38;
      p.headRoll = -0.14;
      p.tail = Math.sin(time * 9) * 0.5;
    }
    if (act === "point") {
      // Показывает на карту: рука вверх, сама смотрит туда же.
      p.yaw = aim * 0.5;
      const lift = 2.35 + Math.sin(time * 5) * 0.06;
      if (aim > 0) p.armLz = lift; else p.armRz = lift;
      p.headPitch = -0.3;
      p.headYaw = aim * 0.35;
      p.tail = Math.sin(time * 7) * 0.45;
      p.tailUp = 0.3;
    }
    if (act === "look") {
      p.headYaw = Math.sin(time * 2) * 0.75;
      p.headRoll = Math.sin(time * 1) * 0.16;
      p.ears = Math.sin(time * 6) * 0.1;
    }
    if (act === "sit") {
      p.sit = 1;
      p.yaw = dir * 0.3;
      p.armR = p.armL = 0.25;
      p.legR = Math.sin(time * 3.2) * 0.14;
      p.legL = -Math.sin(time * 3.2) * 0.14;
      p.headRoll = Math.sin(time * 0.8) * 0.1;
    }
    if (act === "cheer") {
      p.yaw = Math.sin(time * 6) * 0.25;
      p.armRz = p.armLz = 2.5 + Math.sin(time * 15) * 0.22;
      p.tail = Math.sin(time * 14) * 0.6;
      p.tailUp = 0.5;
      p.headPitch = -0.15;
    }
    if (windup > 0) p.crouch = 1;
    if (y > 0) {
      p.squash = vy > 0 ? -0.1 : -0.04;
      p.legR = 0.55;
      p.kneeR = 0.9;
      p.legL = -0.25;
      p.kneeL = 0.5;
      if (act !== "cheer" && act !== "point") p.armRz = p.armLz = 0.95;
      p.ears = vy > 0 ? 0.35 : -0.12;
      p.tailUp = vy > 0 ? -0.35 : 0.7;
    }
    if (gaze && !moving && act !== "point" && act !== "look") {
      p.headYaw = clamp(gaze.yaw - p.yaw, -0.95, 0.95);
      p.headPitch = clamp(gaze.pitch, -0.5, 0.35);
    }
    return p;
  };

  return {
    get x() { return x; },
    get y() { return y; },
    get say() { return say; },
    /** С какой стороны от головы повесить реплику: не там, куда показывает. */
    get talkSide(): 1 | -1 { return act === "point" ? (aim > 0 ? -1 : 1) : dir > 0 ? 1 : -1; },
    get hearts() { return hearts; },
    get pose() { return springs.pose; },
    get mood(): Mood { return happy > 0 ? "happy" : blink < 0.12 ? "blink" : "open"; },

    /** Нажали на пол. */
    run(to: number) {
      after = null;
      go(to, "run");
    },
    /** Выбрали карту: подбежать и показать на неё. */
    show(to: number, side: 1 | -1, text?: string) {
      after = { say: text, aim: side };
      if (calm || Math.abs(to - x) < 4) goal = x;
      else return go(to, "run");
      act = "run";
    },
    /** Нажали на саму лису. */
    pet() {
      act = "cheer";
      left = 1.5;
      happy = 1.6;
      hearts = 1.6;
      jump(90);
      speak(pick(YAY), 2);
    },
    step(dt: number, gaze: { yaw: number; pitch: number } | null) {
      time += dt;
      if (act === "walk" || act === "run") {
        const top = act === "run" ? RUN : WALK;
        const gap = goal - x;
        if (Math.abs(gap) > 0.5) dir = gap > 0 ? 1 : -1;
        // Разгон и торможение, а не мгновенная скорость.
        const want = Math.min(top, Math.abs(gap) * 5 + 6);
        speed += (want - speed) * Math.min(1, dt * 7);
        x += Math.sign(gap) * Math.min(Math.abs(gap), speed * dt);
        stride += (speed * dt) / (act === "run" ? 4.3 : 2.7);
        if (act === "run" && y === 0 && Math.abs(gap) > 40 && Math.random() < dt * 0.6) jump(82);
        if (Math.abs(goal - x) < 0.6) {
          speed = 0;
          if (after) {
            act = "point";
            aim = after.aim;
            left = 3.4;
            if (after.say) speak(after.say, 3.2);
            after = null;
          } else {
            act = "idle";
            left = 1.1;
          }
        }
      } else {
        left -= dt;
        if (act === "cheer" && y === 0 && left > 0.4) jump(80);
        if (left <= 0) next();
      }
      if (windup > 0) windup = Math.max(0, windup - dt);
      else if (vy !== 0 || y > 0) {
        y += vy * dt;
        vy -= GRAVITY * dt;
        if (y <= 0) {
          y = vy = 0;
          springs.kick("squash", 4.2);
          springs.kick("ears", 5);
        }
      }
      if ((blink -= dt) < 0) blink = Math.random() < 0.2 ? 0.3 : 2 + Math.random() * 3.5;
      happy = Math.max(0, happy - dt);
      hearts = Math.max(0, hearts - dt);
      if (talk > 0 && (talk -= dt) <= 0) say = null;
      if ((quiet -= dt) <= 0 && lines.length) speak(lines[line++ % lines.length]);
      springs.follow(target(gaze), dt);
    },
    /** «Уменьшить движение»: одна спокойная поза. */
    still(to: number) {
      x = to;
      y = 0;
      dir = -1;
      Object.assign(springs.pose, target(null), { yaw: -0.3 });
      say = lines[0] ?? null;
    },
  };
}
