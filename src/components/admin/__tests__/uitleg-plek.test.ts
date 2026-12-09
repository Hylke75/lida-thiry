import { describe, expect, it } from "vitest";
import { plaatsBel } from "../uitleg-plek";

const scherm = { breedte: 1000, hoogte: 800 };
const bel = { breedte: 200, hoogte: 60 };
const rect = (left: number, top: number, width = 20, height = 20) => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
});

describe("plaatsBel", () => {
  it("zet het wolkje standaard onder het element", () => {
    expect(plaatsBel(rect(100, 100), bel, scherm)).toEqual({ x: 100, y: 128, kant: "onder" });
  });

  it("gaat naar boven als het onder niet past", () => {
    const p = plaatsBel(rect(100, 760), bel, scherm);
    expect(p.kant).toBe("boven");
    expect(p.y).toBe(760 - 8 - 60);
  });

  it("zet het rechts als daar ruimte is", () => {
    const p = plaatsBel(rect(10, 300, 230, 40), bel, scherm, "rechts");
    expect(p).toEqual({ x: 248, y: 290, kant: "rechts" });
  });

  it("valt terug naar onder als rechts niet past", () => {
    expect(plaatsBel(rect(900, 300), bel, scherm, "rechts").kant).toBe("onder");
  });

  it("blijft binnen het scherm", () => {
    const p = plaatsBel(rect(950, 100), bel, scherm);
    expect(p.x).toBe(1000 - 8 - 200);
  });
});
