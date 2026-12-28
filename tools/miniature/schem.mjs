// Читает .schem (WorldEdit/Sponge, версии 2 и 3). Каждый блок — 2×2×2 кубика,
// поэтому полублоки, ступеньки и заборы остаются узнаваемыми.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { Grid } from "./grid.mjs";

function readNbt(buffer) {
  let at = 0;
  const num = (fn, size) => {
    const v = buffer[fn](at);
    at += size;
    return v;
  };
  const text = () => {
    const size = num("readUInt16BE", 2);
    at += size;
    return buffer.toString("utf8", at - size, at);
  };
  const value = (type) => {
    if (type === 1) return num("readInt8", 1);
    if (type === 2) return num("readInt16BE", 2);
    if (type === 3) return num("readInt32BE", 4);
    if (type === 4) return num("readBigInt64BE", 8);
    if (type === 5) return num("readFloatBE", 4);
    if (type === 6) return num("readDoubleBE", 8);
    if (type === 8) return text();
    if (type === 7 || type === 11 || type === 12) {
      const size = num("readInt32BE", 4) * { 7: 1, 11: 4, 12: 8 }[type];
      at += size;
      return buffer.subarray(at - size, at);
    }
    if (type === 9) {
      const inner = num("readInt8", 1);
      return Array.from({ length: num("readInt32BE", 4) }, () => value(inner));
    }
    if (type === 10) {
      const out = {};
      for (let t = num("readInt8", 1); t; t = num("readInt8", 1)) {
        const key = text();
        out[key] = value(t);
      }
      return out;
    }
    throw new Error(`Непонятный тип NBT: ${type}`);
  };
  const type = num("readInt8", 1);
  text();
  return value(type);
}

const DYES = { white: "#e8ebeb", light_gray: "#9b9b94", gray: "#4a4f53", black: "#1f1f24", brown: "#7a4c2c", red: "#b5342b", orange: "#f1801d", yellow: "#f7c93a", lime: "#7cc52a", green: "#5b7a26", cyan: "#1c9296", light_blue: "#45b3dc", blue: "#3a45a4", purple: "#8034b0", magenta: "#c24fb8", pink: "#f0a0b8" };
const WOODS = { dark_oak: "#4a3018", oak: "#b08d55", spruce: "#7a5733", birch: "#cfbd83", jungle: "#a87954", acacia: "#b55f33", mangrove: "#78332f", cherry: "#e6b3ad", bamboo: "#c9b04f", crimson: "#6b3246", warped: "#2c6f6b", pale_oak: "#e0d8d2" };
// Первое совпадение по имени блока выигрывает, поэтому частное стоит выше общего.
const RULES = [
  [/water|bubble/, "#2f86d8", { gloss: 0.45 }], [/lava|magma/, "#ff7a1a", { glow: 5 }],
  [/lantern|torch|glowstone|shroomlight|froglight|sea_lantern|campfire|candle|redstone_lamp/, "#ffc76a", { glow: 9 }],
  [/grass_block|moss|fern|short_grass|tall_grass|vine|lily|bush|sapling|cactus/, "#6fae3a"],
  [/cherry_leaves/, "#f3b0cf"], [/spruce_leaves/, "#3d6b45"], [/birch_leaves/, "#86a84e"], [/azalea/, "#74953a"], [/leaves/, "#4f9336"],
  [/snow|calcite/, "#f1f5f5"], [/ice/, "#9cc3f5", { gloss: 0.3 }], [/red_sand/, "#bd6a2c"], [/sand|end_stone/, "#dccf9f"], [/dirt|podzol|farmland|mud|rooted/, "#7f5b3c"],
  [/dark_prismarine/, "#355f52"], [/prismarine/, "#66a59a"], [/deepslate|blackstone|basalt/, "#484850"], [/nether_brick|netherrack/, "#5a2028"],
  [/quartz|diorite/, "#e6e0d7"], [/granite/, "#98684f"], [/tuff/, "#6c6d66"], [/copper/, "#c4704e"], [/gold/, "#f7cf3f", { gloss: 0.2 }], [/amethyst/, "#8d65c5"], [/iron|chain/, "#c9c9c9"],
  [/brick(?!s)|bricks_red/, "#9a5442"], [/stone|andesite|cobble|gravel|ore/, "#85868a"], [/glass/, "#a9d3e8", { gloss: 0.3 }], [/hay/, "#c9a52a"], [/bookshelf|barrel|chest|crafting|ladder|scaffold/, "#9d7440"],
  [/flower|tulip|poppy|rose|peony|lilac|orchid|allium|dandelion|daisy/, "#e8688a"],
];
const SKIP = /air$|barrier|structure_void|light$|_button|lever|tripwire|string|rail|pressure_plate|wall_sign|carpet/;

function paint(name) {
  for (const [dye, hex] of Object.entries(DYES)) if (new RegExp(`^${dye}_(wool|concrete|terracotta|glazed|stained|bed|banner|shulker)`).test(name)) return [hex, name.includes("glass") ? { gloss: 0.3 } : {}];
  if (name === "terracotta") return ["#98593f", {}];
  for (const [re, hex, extra] of RULES) if (re.test(name)) return [hex, extra ?? {}];
  for (const [wood, hex] of Object.entries(WOODS)) if (name.includes(wood)) return [hex, {}];
  return ["#9a9a9a", {}];
}

/** Какие из восьми кубиков заняты. Координаты [x, y, z], y — юг. */
function shape(name, props) {
  if (/_slab/.test(name) && props.type !== "double") return (x, y, z) => (props.type === "top") === (z === 1);
  if (/_stairs/.test(name)) {
    const step = { east: (x) => x === 1, west: (x) => x === 0, south: (x, y) => y === 1, north: (x, y) => y === 0 }[props.facing] ?? (() => true);
    const base = props.half === "top" ? 1 : 0;
    return (x, y, z) => z === base || step(x, y);
  }
  if (/fence|_wall$|chain|lantern|torch|candle|rod|pane|bars/.test(name) && name !== "sea_lantern") return (x, y) => !x && !y;
  if (/flower|tulip|poppy|orchid|allium|daisy|dandelion|short_grass|fern|sapling|bush|trapdoor|snow$|lily/.test(name)) return (x, y, z) => !z && (/trapdoor|snow|lily/.test(name) || x === y);
  return () => true;
}

export function loadSchem(file) {
  let nbt = readNbt(gunzipSync(readFileSync(file)));
  if (nbt.Schematic) nbt = nbt.Schematic;
  const data = nbt.Blocks?.Data ?? nbt.BlockData;
  const palette = nbt.Blocks?.Palette ?? nbt.Palette;
  if (!data || !palette) throw new Error("Это не .schem от WorldEdit (нет BlockData и Palette)");
  const [w, h, l] = [nbt.Width, nbt.Height, nbt.Length].map((v) => v & 0xffff);
  if (w * h * l > 60e6) throw new Error(`Слишком большая схема: ${w}×${h}×${l}. Вырежи нужный кусок в WorldEdit`);
  const grid = new Grid(w * 2, l * 2, h * 2);
  const kinds = [];
  for (const [full, id] of Object.entries(palette)) {
    const [, name, props = ""] = full.match(/^(?:\w+:)?(\w+)(?:\[(.*)\])?$/) ?? [null, full];
    if (SKIP.test(name)) continue;
    const [hex, extra] = paint(name);
    kinds[id] = { m: grid.mat(hex, extra), has: shape(name, Object.fromEntries(props.split(",").map((p) => p.split("=")))) };
  }
  let at = 0;
  for (let i = 0; i < w * h * l; i++) {
    let id = 0;
    for (let shift = 0; ; shift += 7) {
      const byte = data[at++];
      id |= (byte & 127) << shift;
      if (!(byte & 128)) break;
    }
    const kind = kinds[id];
    if (!kind) continue;
    const [x, y, z] = [i % w, Math.floor(i / w) % l, Math.floor(i / (w * l))];
    for (let k = 0; k < 8; k++) {
      const [a, b, c] = [k & 1, (k >> 1) & 1, k >> 2];
      if (kind.has(a, b, c)) grid.put(x * 2 + a, y * 2 + b, z * 2 + c, kind.m);
    }
  }
  return grid;
}
