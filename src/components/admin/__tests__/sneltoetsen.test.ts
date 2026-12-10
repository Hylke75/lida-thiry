import { describe, expect, it } from "vitest";
import { isHulpToets, kiesOpslaanFormulier } from "../sneltoetsen";

const toets = (key: string, extra: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...extra,
});

describe("sneltoetsen: ?", () => {
  it("alleen een kale ?", () => {
    expect(isHulpToets(toets("?"))).toBe(true);
    expect(isHulpToets(toets("/"))).toBe(false);
    expect(isHulpToets(toets("?", { ctrlKey: true }))).toBe(false);
    expect(isHulpToets(toets("?", { metaKey: true }))).toBe(false);
    expect(isHulpToets(toets("?", { altKey: true }))).toBe(false);
  });
});

describe("sneltoetsen: welk formulier Ctrl+S opslaat", () => {
  const f = (focus = false, gewijzigd = false) => ({ focus, gewijzigd });

  it("het formulier met de cursor erin", () => {
    expect(kiesOpslaanFormulier([f(), f(true), f(false, true)])).toBe(1);
  });

  it("anders het enige gewijzigde formulier", () => {
    expect(kiesOpslaanFormulier([f(), f(false, true), f()])).toBe(1);
  });

  it("anders het enige formulier", () => {
    expect(kiesOpslaanFormulier([f()])).toBe(0);
  });

  it("niets als het niet duidelijk is", () => {
    expect(kiesOpslaanFormulier([])).toBe(-1);
    expect(kiesOpslaanFormulier([f(), f()])).toBe(-1);
    expect(kiesOpslaanFormulier([f(false, true), f(false, true)])).toBe(-1);
  });
});
