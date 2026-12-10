import { describe, expect, it } from "vitest";
import type { WpTerm } from "../blog/wordpress";
import {
  bepaalSyncWijziging,
  exacteTermen,
  importGrens,
  lijktVanOudeSite,
  lijstVerschil,
  type SyncRij,
  type WpLijstBericht,
} from "../oude-site/blog-regels";

const term = (id: number, name: string, slug: string, parent = 0): WpTerm => ({ id, name, slug, taxonomy: "category", parent });
const WINKELEN = term(5, "Winkelen", "winkelen");
const STOFFEN = term(9, "Kennis van stoffen", "kennis-van-stoffen", 5);
const KLEUR = term(3, "Kleur &amp; Stijl", "kleur");
const GEEN = term(1, "Uncategorized", "uncategorized");
const ouders = new Map([[9, 5]]);
const ouderVan = (id: number) => ouders.get(id) ?? 0;
const tag = (id: number, name: string): WpTerm => ({ id, name, slug: `t${id}`, taxonomy: "post_tag" });

describe("exacteTermen", () => {
  it("neemt alle categorieën over, de subcategorie als hoofdcategorie, zonder 'uncategorized'", () => {
    expect(exacteTermen([KLEUR, STOFFEN, GEEN, WINKELEN], [tag(1, "Linnen"), tag(2, "zomer")], ouderVan)).toEqual({
      categorie: "Kennis van stoffen",
      categorieen: ["Kennis van stoffen", "Kleur & Stijl", "Winkelen"],
      tags: ["linnen", "zomer"],
    });
  });
  it("houdt de bestaande hoofdcategorie als die nog bij het bericht hoort", () => {
    expect(exacteTermen([STOFFEN, WINKELEN], [], ouderVan, "winkelen")).toMatchObject({
      categorie: "Winkelen",
      categorieen: ["Winkelen", "Kennis van stoffen"],
    });
  });
  it("kiest opnieuw als de bestaande hoofdcategorie verdwenen is", () => {
    expect(exacteTermen([KLEUR], [], ouderVan, "Winkelen")).toMatchObject({ categorie: "Kleur & Stijl", categorieen: ["Kleur & Stijl"] });
  });
  it("geeft geen categorie bij alleen 'uncategorized'", () => {
    expect(exacteTermen([GEEN], [], ouderVan)).toEqual({ categorie: null, categorieen: [], tags: [] });
  });
});

describe("lijstVerschil", () => {
  it("geeft wat erbij en eraf gaat, hoofdletterongevoelig", () => {
    expect(lijstVerschil(["a", "B", "c"], ["b", "d"])).toEqual({ erbij: ["d"], eraf: ["a", "c"] });
  });
});

const wp: WpLijstBericht = {
  id: 10,
  slug: "linnen",
  date_gmt: "2021-05-03T08:00:00",
  title: { rendered: "Linnen &#8211; zo draag je het" },
  categories: [9, 5],
  tags: [1],
};
const termen = { categorie: "Kennis van stoffen", categorieen: ["Kennis van stoffen", "Winkelen"], tags: ["linnen"] };
const rij = (extra: Partial<SyncRij> = {}): SyncRij => ({
  id: "r1",
  slug: "linnen",
  titel: "Linnen – zo draag je het",
  categorie: "Kennis van stoffen",
  categorieen: ["Kennis van stoffen", "Winkelen"],
  tags: ["linnen"],
  status: "gepubliceerd",
  gepubliceerd_op: "2021-05-03T08:00:00.000Z",
  ...extra,
});

describe("bepaalSyncWijziging", () => {
  it("doet niets als alles al gelijk is", () => {
    const w = bepaalSyncWijziging(rij(), wp, termen, false);
    expect(w.velden).toEqual({});
    expect(w.concept).toBe(false);
  });
  it("zet categorieën, tags en datum gelijk", () => {
    const w = bepaalSyncWijziging(
      rij({ categorie: "Winkelen", categorieen: null, tags: ["kennis van stoffen", "linnen"], gepubliceerd_op: "2024-01-01T00:00:00Z" }),
      wp,
      termen,
      false,
    );
    expect(w.velden).toEqual({
      categorie: "Kennis van stoffen",
      categorieen: ["Kennis van stoffen", "Winkelen"],
      tags: ["linnen"],
      gepubliceerd_op: "2021-05-03T08:00:00.000Z",
    });
    expect(w.categorieen).toEqual({ van: ["Winkelen"], naar: ["Kennis van stoffen", "Winkelen"], hoofdVan: "Winkelen", hoofdNaar: "Kennis van stoffen" });
    expect(w.tags).toEqual({ erbij: [], eraf: ["kennis van stoffen"] });
  });
  it("past de titel alleen aan als die niet in het beheer is bewerkt", () => {
    const anders = rij({ titel: "Oude titel" });
    expect(bepaalSyncWijziging(anders, wp, termen, false).velden.titel).toBe("Linnen – zo draag je het");
    const bewerkt = bepaalSyncWijziging(anders, wp, termen, true);
    expect(bewerkt.velden.titel).toBeUndefined();
    expect(bewerkt.titel).toEqual({ nieuweSite: "Oude titel", oudeSite: "Linnen – zo draag je het", aangepast: false });
  });
  it("laat de datum van een concept staan en meldt het concept", () => {
    const w = bepaalSyncWijziging(rij({ status: "concept", gepubliceerd_op: null }), wp, termen, false);
    expect(w.velden.gepubliceerd_op).toBeUndefined();
    expect(w.concept).toBe(true);
  });
});

describe("importGrens en lijktVanOudeSite", () => {
  const aangemaakt = Array.from({ length: 20 }, (_, i) => `2025-03-01T10:${String(i).padStart(2, "0")}:00Z`);
  const grens = importGrens([...aangemaakt, "2026-11-01T00:00:00Z"]);
  it("legt de grens net na de oorspronkelijke import, niet bij een latere overname", () => {
    expect(grens).toBe(new Date("2025-03-01T11:19:00Z").getTime());
    expect(importGrens([])).toBeNull();
  });
  it("herkent berichten uit de import en laat later geschreven en AI-berichten staan", () => {
    const basis = { ai_gegenereerd: false, omslag_url: null };
    expect(lijktVanOudeSite({ ...basis, aangemaakt_op: "2025-03-01T10:30:00Z" }, grens, false)).toBe(true);
    expect(lijktVanOudeSite({ ...basis, aangemaakt_op: "2025-06-01T00:00:00Z" }, grens, true)).toBe(false);
    expect(lijktVanOudeSite({ ...basis, ai_gegenereerd: true, aangemaakt_op: "2025-03-01T10:30:00Z" }, grens, false)).toBe(false);
  });
  it("valt zonder grens terug op afbeeldingen van de oude site", () => {
    const basis = { ai_gegenereerd: false, aangemaakt_op: "2025-06-01T00:00:00Z" };
    expect(lijktVanOudeSite({ ...basis, omslag_url: "https://x.supabase.co/storage/v1/object/public/blog/wp/2020/01/a.jpg" }, null, false)).toBe(true);
    expect(lijktVanOudeSite({ ...basis, omslag_url: null }, null, true)).toBe(true);
    expect(lijktVanOudeSite({ ...basis, omslag_url: null }, null, false)).toBe(false);
  });
});
