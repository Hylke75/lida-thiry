import { describe, expect, it } from "vitest";
import { legeStukken, plekVanCategorie, voortgangKleur } from "../HandoutTabel";

describe("hand-outtabel van een lichaamstype", () => {
  it("zet categorie 1–12 op lengte (rij) en postuur (kolom)", () => {
    expect(plekVanCategorie(1)).toEqual({ rij: 0, kolom: 0 }); // korte lengte, tenger
    expect(plekVanCategorie(4)).toEqual({ rij: 0, kolom: 3 }); // korte lengte, plus size
    expect(plekVanCategorie(6)).toEqual({ rij: 1, kolom: 1 }); // gemiddelde lengte, gemiddelde maat
    expect(plekVanCategorie(12)).toEqual({ rij: 2, kolom: 3 }); // lange lengte, plus size
  });
});

describe("voortgang per hand-out", () => {
  it("kleurt van rood (weinig) via oranje naar groen (alles ingevuld)", () => {
    expect(voortgangKleur(0)).toBe("rood");
    expect(voortgangKleur(39)).toBe("rood");
    expect(voortgangKleur(40)).toBe("oranje");
    expect(voortgangKleur(75)).toBe("accent");
    expect(voortgangKleur(99)).toBe("accent");
    expect(voortgangKleur(100)).toBe("groen");
  });

  it("noemt de lege stukken, met een maximum", () => {
    expect(legeStukken([])).toBe("Alles is ingevuld.");
    expect(legeStukken([{ kop: "Tops" }, { kop: "Rokken" }])).toBe("Nog leeg: Tops, Rokken.");
    expect(legeStukken([{ kop: "A" }, { kop: "B" }, { kop: "C" }], 2)).toBe("Nog leeg: A, B en nog 1.");
  });
});
