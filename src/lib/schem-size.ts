import { promisify } from "node:util";
import { gunzip, inflateRaw } from "node:zlib";
import { readEntries } from "@/lib/map-scan";

// Настоящий размер постройки — из самого файла .schem (28.12). В описании
// размер пишет человек, и он может ошибиться; в схематике ширина, высота и
// длина записаны числами.
//
// ⚠️ Это размер ВЫДЕЛЕНИЯ вместе с воздухом вокруг: он бывает чуть больше
// самой постройки. .litematic хранит размер иначе и здесь не читается.

export type SchemSize = { length: number; height: number; width: number };

const MAX_BYTES = 128 * 1024 * 1024;
const unzip = promisify(gunzip);
const inflate = promisify(inflateRaw);

/** Число NBT типа short по имени: 02, длина имени, имя, два байта. */
function readShort(nbt: Buffer, name: string): number | null {
  const tag = Buffer.concat([Buffer.from([2, 0, name.length]), Buffer.from(name, "latin1")]);
  const at = nbt.indexOf(tag);
  return at < 0 || at + tag.length + 2 > nbt.length ? null : nbt.readUInt16BE(at + tag.length);
}

/** Файл карты (.schem или zip с ним) → размер. null — прочитать не вышло. */
export async function readSchemSize(file: Uint8Array): Promise<SchemSize | null> {
  try {
    let bytes = Buffer.from(file.buffer, file.byteOffset, file.byteLength);
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
      const schems = readEntries(bytes).filter((e) => /\.schem(atic)?$/i.test(e.name));
      // Несколько схематик — непонятно, чей размер называть.
      if (schems.length !== 1) return null;
      const data = bytes.subarray(schems[0].dataStart, schems[0].dataStart + schems[0].compressedSize);
      bytes = schems[0].method === 0 ? data : await inflate(data, { maxOutputLength: MAX_BYTES });
    }
    const nbt = bytes[0] === 0x1f ? await unzip(bytes, { maxOutputLength: MAX_BYTES }) : bytes;
    const [length, height, width] = ["Length", "Height", "Width"].map((name) => readShort(nbt, name));
    return length && height && width ? { length, height, width } : null;
  } catch {
    return null;
  }
}
