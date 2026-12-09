import { describe, expect, it } from "vitest";
import { plekVanCategorie } from "../HandoutTabel";

describe("hand-outtabel van een lichaamstype", () => {
  it("zet categorie 1–12 op lengte (rij) en postuur (kolom)", () => {
    expect(plekVanCategorie(1)).toEqual({ rij: 0, kolom: 0 }); // korte lengte, tenger
    expect(plekVanCategorie(4)).toEqual({ rij: 0, kolom: 3 }); // korte lengte, plus size
    expect(plekVanCategorie(6)).toEqual({ rij: 1, kolom: 1 }); // gemiddelde lengte, gemiddelde maat
    expect(plekVanCategorie(12)).toEqual({ rij: 2, kolom: 3 }); // lange lengte, plus size
  });
});
