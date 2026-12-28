import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { borderColor, paintPatches, patchPixels } from "@/lib/picture-patches";

it("takes the most common colour on the edge and ignores the text inside", () => {
  const [bg, text, frame] = [[22, 17, 14, 255], [255, 170, 80, 255], [255, 105, 0, 255]];
  const rows = [
    [bg, bg, bg, frame],
    [bg, text, text, bg],
    [bg, bg, bg, bg],
  ];
  expect(borderColor(rows.flat(2), 4, 3)).toBe("rgb(22, 17, 14)");
});

it("rounds outwards and stays inside the picture", () => {
  expect(patchPixels({ x: 0.105, y: 0.5, w: 0.1, h: 0.1 }, 100, 10)).toEqual({ left: 10, top: 5, width: 11, height: 1 });
  expect(patchPixels({ x: 0.9, y: 0.9, w: 0.5, h: 0.5 }, 100, 100)).toEqual({ left: 90, top: 90, width: 10, height: 10 });
});

it("the extension paints exactly the same", () => {
  const code = readFileSync("tools/form-filler/run.js", "utf8");
  const extension = new Function(`${code};return paintPatches`)() as typeof paintPatches;
  const patches = [{ x: 0.773, y: 0.921, w: 0.19, h: 0.017, color: "rgb(1, 2, 3)" }];
  const calls = (paint: typeof paintPatches) => {
    const fillRect = vi.fn();
    paint({ fillRect } as unknown as CanvasRenderingContext2D, patches, 1920, 1080);
    return fillRect.mock.calls;
  };
  expect(calls(extension)).toEqual(calls(paintPatches));
});
