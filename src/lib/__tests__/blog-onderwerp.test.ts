import { describe, expect, it } from "vitest";
import { kiesPerOnderwerp, onderwerpVan } from "@/lib/blog/onderwerp";

describe("onderwerp van een blogbericht", () => {
  it("kleur gaat voor stijl, pasvorm voor stijl", () => {
    expect(onderwerpVan(["Garderobemanagement", "Kleuren dragen"])).toBe("kleur");
    expect(onderwerpVan(["Figuurproblemen", "Stijlmiddelen"])).toBe("pasvorm");
    expect(onderwerpVan(["Gezicht en Beauty", "Ontdek zelf je kleurtype"])).toBe("kleur");
    expect(onderwerpVan(["Garderobemanagement", "Winkelen"])).toBe("stijl");
    expect(onderwerpVan(["Zeven bodytypes"])).toBe("pasvorm");
  });

  it("geen onderwerp voor een persoonlijke boodschap of zonder categorie", () => {
    expect(onderwerpVan(["Boodschap van Lida"])).toBeNull();
    expect(onderwerpVan([null, ""])).toBeNull();
  });

  it("kiest per onderwerp de nieuwste berichten, in de oorspronkelijke volgorde", () => {
    const b = (slug: string, ...categorieen: string[]) => ({ slug, categorie: categorieen[0] ?? null, categorieen });
    const lijst = [
      b("breien", "Boodschap van Lida"),
      b("feest", "Garderobemanagement", "Kledingcodes"),
      b("schouder", "Figuurproblemen", "Stijlmiddelen"),
      b("budget", "Garderobemanagement", "Winkelen"),
      b("broek", "Figuurproblemen"),
      b("warm", "Garderobemanagement", "Kleuren dragen"),
      b("stijl", "Stijladvies"),
      b("o", "Zeven bodytypes"),
      b("koel", "Kleuren dragen"),
      b("rood", "Ontdek zelf je kleurtype"),
    ];
    const keuze = kiesPerOnderwerp(lijst, 2);
    expect(keuze.map((k) => `${k.bericht.slug}:${k.onderwerp}`)).toEqual([
      "feest:stijl",
      "schouder:pasvorm",
      "budget:stijl",
      "broek:pasvorm",
      "warm:kleur",
      "koel:kleur",
    ]);
  });
});
