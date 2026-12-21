import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Resources и Purchases обязаны выглядеть одной шириной (22.12). Дважды
// (17.11 и 22.12) расхождение замечал владелец, а не проверка: класс
// ширины совпадал, а рамка внутри — нет. Общая рамка это исключает, тест
// следит, что её не собрали заново руками.
describe("страницы кабинета собраны из одной рамки", () => {
  for (const page of ["purchases", "resources"]) {
    it(page, () => {
      const source = readFileSync(`src/app/(site)/${page}/page.tsx`, "utf8");
      expect(source).toContain("<AccountPage ");
      expect(source).not.toContain("<main");
    });
  }
});
