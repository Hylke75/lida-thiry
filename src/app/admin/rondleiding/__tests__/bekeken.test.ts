import { describe, expect, it } from "vitest";
import { rondleidingBekeken } from "../bekeken";

describe("rondleiding bekeken", () => {
  it("telt pas na de laatste dia of na de helft van de dia's", () => {
    expect(rondleidingBekeken(new Set([0]), 10)).toBe(false);
    expect(rondleidingBekeken(new Set([0, 1, 2, 3]), 10)).toBe(false);
    expect(rondleidingBekeken(new Set([0, 1, 2, 3, 4]), 10)).toBe(true);
    expect(rondleidingBekeken(new Set([0, 9]), 10)).toBe(true);
    expect(rondleidingBekeken(new Set([0, 1]), 3)).toBe(true);
  });

  it("zonder dia's telt niets", () => {
    expect(rondleidingBekeken(new Set([0]), 0)).toBe(false);
  });
});
