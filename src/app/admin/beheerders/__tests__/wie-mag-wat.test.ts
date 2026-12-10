import { describe, expect, it } from "vitest";
import { ALLE_RECHTEN, RECHT_GROEPEN, rolSamenvatting } from "@/lib/rollen";

describe("wie mag wat", () => {
  it("zet elk recht in precies één groep", () => {
    const alle = RECHT_GROEPEN.flatMap((g) => g.rechten);
    expect([...alle].sort()).toEqual([...ALLE_RECHTEN].sort());
    expect(new Set(alle).size).toBe(alle.length);
  });

  it("heeft geen lege groepen en unieke namen", () => {
    for (const g of RECHT_GROEPEN) expect(g.rechten.length).toBeGreaterThan(0);
    expect(new Set(RECHT_GROEPEN.map((g) => g.label)).size).toBe(RECHT_GROEPEN.length);
  });

  it("vat elke rol samen in gewone woorden", () => {
    expect(rolSamenvatting("eigenaar")).toBe("Mag alles.");
    expect(rolSamenvatting("beheerder")).toBe(
      "Mag alles bij Overzicht, Relaties, Afspraken, Kledingadvies en Nieuwsbrief. Een deel van Verkoop, Website en Instellingen.",
    );
    expect(rolSamenvatting("redacteur")).toBe(
      "Mag een deel van Relaties, Website en Nieuwsbrief. Niet bij Overzicht, Afspraken, Verkoop, Kledingadvies en Instellingen.",
    );
  });
});
