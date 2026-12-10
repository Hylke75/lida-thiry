import { describe, expect, it } from "vitest";
import {
  BREEDTE,
  HALF,
  PAGINA_INHOUD,
  REGEL,
  TEKEN,
  ongeveer,
  ruimteTekst,
  ruimteVoorVeld,
  tekstVakHoogte,
  type VeldInhoud,
} from "../ruimte";

const v = (tekst: string, beelden = 0, kop = "Kop"): VeldInhoud => ({ kop, tekst, beelden });
const zin = (tekens: number) => "a".repeat(tekens);

describe("tekstVakHoogte", () => {
  it("wordt hoger met meer tekst, een kop, tips en beelden", () => {
    const kaal = tekstVakHoogte(v("Kort."), BREEDTE, false);
    expect(tekstVakHoogte(v("Kort."), BREEDTE, true)).toBeGreaterThan(kaal);
    expect(tekstVakHoogte(v(zin(2000)), BREEDTE, false)).toBeGreaterThan(kaal);
    expect(tekstVakHoogte(v("Kort.\n\n*Een tip.*"), BREEDTE, false)).toBeGreaterThan(kaal);
    expect(tekstVakHoogte(v("Kort.", 1), BREEDTE, false)).toBeGreaterThan(kaal);
    expect(tekstVakHoogte(v("Kort.", 1), BREEDTE, false, false)).toBe(kaal);
  });

  it("een smaller vak heeft meer regels nodig", () => {
    expect(tekstVakHoogte(v(zin(800)), HALF, false)).toBeGreaterThan(tekstVakHoogte(v(zin(800)), BREEDTE, false));
  });
});

describe("ruimteVoorVeld", () => {
  it("geeft niets voor velden die niet op een tekstpagina staan", () => {
    expect(ruimteVoorVeld("profiel", {})).toBeNull();
    expect(ruimteVoorVeld("broeken_beeld1", {})).toBeNull();
    expect(ruimteVoorVeld("bestaat_niet", {})).toBeNull();
  });

  it("een korte tekst past, met ruim de helft van de pagina over", () => {
    const r = ruimteVoorVeld("tops", { tops: v("Een korte tekst.") })!;
    expect(r.status).toBe("past");
    expect(r.pagina).toBe("tops");
    expect(r.paginas).toBe(1);
    const perRegel = Math.floor(BREEDTE / TEKEN);
    expect(r.tekensOver).toBeGreaterThan((PAGINA_INHOUD / 2 / REGEL) * perRegel);
  });

  it("minder ruimte als er meer tekst staat, ook in andere vakken op dezelfde pagina", () => {
    const leeg = ruimteVoorVeld("kleuren", { kleuren: v("Kort.") })!;
    const meer = ruimteVoorVeld("kleuren", { kleuren: v(zin(1500)) })!;
    const buren = ruimteVoorVeld("kleuren", { kleuren: v("Kort."), sjaals: v(zin(1500)) })!;
    expect(meer.tekensOver).toBeLessThan(leeg.tekensOver);
    expect(buren.tekensOver).toBeLessThan(leeg.tekensOver);
    // Ongeveer 1500 tekens minder, op een marge van een paar regels na.
    expect(leeg.tekensOver - meer.tekensOver).toBeGreaterThan(1300);
    expect(leeg.tekensOver - meer.tekensOver).toBeLessThan(1900);
  });

  it("een veel te lange tekst loopt door naar een volgende pagina", () => {
    const r = ruimteVoorVeld("jurken", { jurken: v(zin(12000)) })!;
    expect(r.status).toBe("te_lang");
    expect(r.tekensOver).toBe(0);
    expect(r.paginas).toBeGreaterThanOrEqual(2);
  });

  it("vakken naast elkaar: de hoogste telt, het lagere vak kan groeien tot de hoogte van het andere", () => {
    const zonder = ruimteVoorVeld("schoenen", { schoenen: v("Kort.") })!;
    const naast = ruimteVoorVeld("schoenen", { schoenen: v("Kort."), tassen: v(zin(600)) })!;
    // Met tassen ernaast is het vak half zo breed: minder tekens per regel.
    expect(naast.tekensOver).toBeLessThan(zonder.tekensOver);
    expect(naast.status).toBe("past");
  });

  it("een foto boven de teksten neemt ruimte in", () => {
    const zonder = ruimteVoorVeld("schoenen", { schoenen: v("Kort.") })!;
    const met = ruimteVoorVeld("schoenen", { schoenen: v("Kort."), schoenen_tassen_beeld: v("", 2) })!;
    expect(met.tekensOver).toBeLessThan(zonder.tekensOver);
  });

  it("op de figuurpagina telt de kolom waarin het veld staat", () => {
    const r = ruimteVoorVeld("kenmerken", { kenmerken: v("- lang\n- smal"), silhouet: v("Intro", 1) })!;
    expect(r.pagina).toBe("figuur");
    expect(r.status).not.toBe("te_lang");
  });
});

describe("tekst voor de editor", () => {
  it("rondt grof af", () => {
    expect(ongeveer(47)).toBe(40);
    expect(ongeveer(386)).toBe(350);
    expect(ongeveer(1234)).toBe(1200);
  });

  it("zegt hoeveel er nog bij kan, of dat het te lang is", () => {
    expect(ruimteTekst({ pagina: "tops", paginaTitel: "Tops", status: "past", tekensOver: 47, paginas: 1 })).toBe(
      "Past op de pagina 'Tops': nog ~40 tekens ruimte.",
    );
    expect(ruimteTekst({ pagina: "tops", paginaTitel: "Tops", status: "krap", tekensOver: 4, paginas: 1 })).toMatch(
      /bijna niets meer/,
    );
    expect(ruimteTekst({ pagina: "tops", paginaTitel: "Tops", status: "te_lang", tekensOver: 0, paginas: 2 })).toMatch(
      /^Te lang: .*volgende pagina.*2 pagina's/,
    );
  });
});
