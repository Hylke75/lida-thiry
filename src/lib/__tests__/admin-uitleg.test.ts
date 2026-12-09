import { describe, expect, it } from "vitest";
import { PAGINA_UITLEG, uitlegTekst, uitlegVoorPad } from "../admin-uitleg";

describe("PAGINA_UITLEG", () => {
  it("heeft bij elke pagina een korte zin en minstens één punt", () => {
    for (const [pad, u] of Object.entries(PAGINA_UITLEG)) {
      expect(u.kort.trim(), pad).not.toBe("");
      expect(u.punten.length, pad).toBeGreaterThan(0);
      expect(u.kort.length, pad).toBeLessThan(140);
    }
  });
});

describe("uitlegVoorPad", () => {
  it("geeft de uitleg van een menupagina", () => {
    expect(uitlegVoorPad("/admin/beeldbank")).toBe(PAGINA_UITLEG["/admin/beeldbank"]);
    expect(uitlegVoorPad("/admin")).toBe(PAGINA_UITLEG["/admin"]);
  });

  it("geeft eigen uitleg bij detailpagina's", () => {
    expect(uitlegVoorPad("/admin/types/1X")?.kort).toMatch(/één advies/);
    expect(uitlegVoorPad("/admin/beeldbank/abc")?.kort).toMatch(/één plaatje/);
    expect(uitlegVoorPad("/admin/lichaamstypes/X")?.kort).toMatch(/één figuur/);
  });

  it("valt terug op de dichtstbijzijnde menupagina", () => {
    expect(uitlegVoorPad("/admin/lichaamstypes/nieuw")).toBe(PAGINA_UITLEG["/admin/lichaamstypes"]);
    expect(uitlegVoorPad("/admin/types/velden")).toBe(PAGINA_UITLEG["/admin/types/velden"]);
    expect(uitlegVoorPad("/admin/blog/ai")).toBe(PAGINA_UITLEG["/admin/blog/ai"]);
    expect(uitlegVoorPad("/admin/nieuwsbrief/campagnes/12/rapport")).toBe(PAGINA_UITLEG["/admin/nieuwsbrief/campagnes"]);
  });

  it("geeft niets buiten het beheer", () => {
    expect(uitlegVoorPad("/over-mij")).toBeNull();
    expect(uitlegVoorPad(undefined)).toBeNull();
  });
});

describe("uitlegTekst", () => {
  it("zet de punten op eigen regels", () => {
    expect(uitlegTekst({ kort: "Kort.", punten: ["Een", "Twee"] })).toBe("Kort.\n• Een\n• Twee");
  });
});
