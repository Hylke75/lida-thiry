import { describe, expect, it } from "vitest";
import {
  canoniekeCategorie,
  categorieFilter,
  categorieOpties,
  oudeCategoriePaden,
  telCategorieen,
  type BlogCategorie,
} from "../blog/categorieen";
import { normaliseerCategorieen, valideerBericht } from "../blog/regels";

const cat = (naam: string, wp_slug: string | null, ouder: string | null = null): BlogCategorie => ({ naam, wp_slug, ouder, volgorde: 0 });

const LIJST: BlogCategorie[] = [
  cat("Gezicht en Beauty", "gezicht-en-beauty"),
  cat("Gezichtsvormen & Make-up", "beauty-en-gezichtsvormen", "Gezicht en Beauty"),
  cat("Winkelen", "winkelen"),
  cat("Kennis van stoffen", "kennis-van-stoffen", "Winkelen"),
  cat("Kleur", "kleur"),
];

describe("categorieFilter", () => {
  it("neemt bij een hoofdcategorie de subcategorieën mee", () => {
    expect(categorieFilter("Winkelen", LIJST)).toEqual(["Winkelen", "Kennis van stoffen"]);
  });
  it("gebruikt de schrijfwijze uit de lijst en filtert een subcategorie alleen op zichzelf", () => {
    expect(categorieFilter("kennis VAN stoffen", LIJST)).toEqual(["Kennis van stoffen"]);
  });
  it("laat een onbekende categorie staan", () => {
    expect(categorieFilter(" Iets anders ", LIJST)).toEqual(["Iets anders"]);
  });
  it("loopt niet vast op een kringverwijzing", () => {
    const kring = [cat("A", null, "B"), cat("B", null, "A")];
    expect(categorieFilter("A", kring).sort()).toEqual(["A", "B"]);
  });
});

describe("canoniekeCategorie", () => {
  it("geeft de naam uit de lijst", () => {
    expect(canoniekeCategorie("kleur", LIJST)).toBe("Kleur");
    expect(canoniekeCategorie(" Nieuw ", LIJST)).toBe("Nieuw");
  });
});

describe("telCategorieen", () => {
  it("telt zoals WordPress: alleen berichten met de categorie zelf, subcategorieën genest", () => {
    const telling = telCategorieen(LIJST, [
      ["Winkelen", "Kennis van stoffen"],
      ["Kennis van stoffen"],
      ["kleur"],
      ["Gezichtsvormen & Make-up"],
      ["Eigen categorie"],
    ]);
    expect(telling).toEqual([
      { naam: "Eigen categorie", aantal: 1, kinderen: [] },
      { naam: "Gezicht en Beauty", aantal: 0, kinderen: [{ naam: "Gezichtsvormen & Make-up", aantal: 1 }] },
      { naam: "Kleur", aantal: 1, kinderen: [] },
      { naam: "Winkelen", aantal: 1, kinderen: [{ naam: "Kennis van stoffen", aantal: 2 }] },
    ]);
  });
  it("telt een bericht één keer per categorie en laat lege categorieën weg", () => {
    expect(telCategorieen(LIJST, [["Kleur", "kleur"]])).toEqual([{ naam: "Kleur", aantal: 1, kinderen: [] }]);
  });
  it("volgt de volgorde vóór de naam", () => {
    const lijst = [{ ...cat("B", null), volgorde: 0 }, { ...cat("A", null), volgorde: 1 }];
    expect(telCategorieen(lijst, [["A"], ["B"]]).map((c) => c.naam)).toEqual(["B", "A"]);
  });
});

describe("oudeCategoriePaden", () => {
  it("maakt adressen voor hoofd- en subcategorieën (ook het pad met de ouder)", () => {
    const paden = oudeCategoriePaden(LIJST);
    expect(paden).toContainEqual({ van: "/categorie/winkelen", naar: "/blog?categorie=Winkelen" });
    expect(paden).toContainEqual({ van: "/categorie/kennis-van-stoffen", naar: "/blog?categorie=Kennis%20van%20stoffen" });
    expect(paden).toContainEqual({ van: "/categorie/winkelen/kennis-van-stoffen", naar: "/blog?categorie=Kennis%20van%20stoffen" });
    expect(paden).toContainEqual({
      van: "/categorie/gezicht-en-beauty/beauty-en-gezichtsvormen",
      naar: "/blog?categorie=Gezichtsvormen%20%26%20Make-up",
    });
    expect(paden).toHaveLength(7);
  });
  it("slaat categorieën zonder slug over", () => {
    expect(oudeCategoriePaden([cat("Los", null)])).toEqual([]);
  });
});

describe("categorieOpties", () => {
  it("zet subcategorieën achter hun hoofdcategorie en voegt gebruikte categorieën toe", () => {
    expect(categorieOpties(LIJST, ["kleur", "Eigen", "eigen", null, " "])).toEqual([
      { naam: "Eigen", ouder: null },
      { naam: "Gezicht en Beauty", ouder: null },
      { naam: "Gezichtsvormen & Make-up", ouder: "Gezicht en Beauty" },
      { naam: "Kleur", ouder: null },
      { naam: "Winkelen", ouder: null },
      { naam: "Kennis van stoffen", ouder: "Winkelen" },
    ]);
  });
});

describe("normaliseerCategorieen", () => {
  it("zet de hoofdcategorie voorop en verwijdert dubbelen", () => {
    expect(normaliseerCategorieen(["Kleur", " Winkelen ", "kleur", 3, ""], "Winkelen")).toEqual({
      categorie: "Winkelen",
      categorieen: ["Winkelen", "Kleur"],
    });
  });
  it("neemt de eerste als hoofdcategorie als er geen is", () => {
    expect(normaliseerCategorieen(["Kleur", "Stijl"])).toEqual({ categorie: "Kleur", categorieen: ["Kleur", "Stijl"] });
    expect(normaliseerCategorieen(undefined, null)).toEqual({ categorie: null, categorieen: [] });
  });
  it("wordt gebruikt bij het valideren van een bericht", () => {
    const r = valideerBericht({ titel: "Titel", slug: "titel", inhoud: "x", categorie: "Stijl", categorieen: ["Kleur"] });
    expect(r.ok && r.waarde.categorie).toBe("Stijl");
    expect(r.ok && r.waarde.categorieen).toEqual(["Stijl", "Kleur"]);
  });
});
