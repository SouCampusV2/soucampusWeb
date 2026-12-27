import { gzipSync } from "node:zlib";
import { expect, it } from "vitest";
import { readSchemSize } from "@/lib/schem-size";

const short = (name: string, value: number) =>
  Buffer.concat([Buffer.from([2, 0, name.length]), Buffer.from(name), Buffer.from([value >> 8, value & 255])]);
const nbt = Buffer.concat([
  Buffer.from([10, 0, 0]),
  short("Width", 150),
  short("Height", 73),
  short("Length", 300),
  Buffer.from([0]),
]);

it("reads the size from a schematic", async () => {
  expect(await readSchemSize(gzipSync(nbt))).toEqual({ length: 300, height: 73, width: 150 });
});

it("gives up quietly on anything else", async () => {
  expect(await readSchemSize(Buffer.from("PK\u0003\u0004broken"))).toBeNull();
  expect(await readSchemSize(gzipSync(Buffer.from([10, 0, 0, 0])))).toBeNull();
});
