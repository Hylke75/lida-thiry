import { describe, expect, it } from "vitest";
import {
  conceptSleutel,
  conceptTijdTekst,
  leesConcept,
  MAX_LEEFTIJD,
  moetConceptTonen,
  schrijfConcept,
  zelfdeWaarden,
} from "../concept";

const NU = new Date(2026, 11, 10, 15, 30).getTime();

describe("concept: bewaren en lezen", () => {
  it("maakt een sleutel per soort en id", () => {
    expect(conceptSleutel("blog", "abc")).toBe("concept-bewaren:blog:abc");
    expect(conceptSleutel("tekst", "home.kop")).not.toBe(conceptSleutel("blog", "home.kop"));
  });

  it("leest terug wat er bewaard is", () => {
    const ruw = schrijfConcept({ titel: "Hoi", tags: ["a"] }, NU - 1000);
    expect(leesConcept(ruw, NU)).toEqual({ tijd: NU - 1000, waarden: { titel: "Hoi", tags: ["a"] } });
  });

  it("negeert leeg, kapot, verkeerd gevormd en te oud", () => {
    expect(leesConcept(null, NU)).toBeNull();
    expect(leesConcept("", NU)).toBeNull();
    expect(leesConcept("{kapot", NU)).toBeNull();
    expect(leesConcept("42", NU)).toBeNull();
    expect(leesConcept(JSON.stringify({ v: 2, tijd: NU, waarden: {} }), NU)).toBeNull();
    expect(leesConcept(JSON.stringify({ v: 1, tijd: "gisteren", waarden: {} }), NU)).toBeNull();
    expect(leesConcept(JSON.stringify({ v: 1, tijd: NU, waarden: "tekst" }), NU)).toBeNull();
    expect(leesConcept(schrijfConcept({}, NU - MAX_LEEFTIJD - 1), NU)).toBeNull();
    expect(leesConcept(schrijfConcept({}, NU - MAX_LEEFTIJD + 1), NU)).not.toBeNull();
  });
});

describe("concept: vergelijken", () => {
  it("let niet op de volgorde van sleutels, wel op die van lijsten", () => {
    expect(zelfdeWaarden({ a: 1, b: { c: "x", d: [1, 2] } }, { b: { d: [1, 2], c: "x" }, a: 1 })).toBe(true);
    expect(zelfdeWaarden({ d: [1, 2] }, { d: [2, 1] })).toBe(false);
    expect(zelfdeWaarden({ a: "1" }, { a: 1 })).toBe(false);
    expect(zelfdeWaarden({ a: undefined, b: 1 }, { b: 1 })).toBe(true);
  });
});

describe("concept: melding tonen", () => {
  const opgeslagen = { titel: "Oud" };
  const op = new Date(NU - 60_000).toISOString();

  it("niet zonder kopie", () => {
    expect(moetConceptTonen(null, op, opgeslagen)).toBe(false);
  });

  it("wel bij een nieuwere, afwijkende kopie", () => {
    expect(moetConceptTonen({ tijd: NU, waarden: { titel: "Nieuw" } }, op, opgeslagen)).toBe(true);
  });

  it("niet als de kopie gelijk is aan wat is opgeslagen", () => {
    expect(moetConceptTonen({ tijd: NU, waarden: { titel: "Oud" } }, op, opgeslagen)).toBe(false);
  });

  it("niet als er daarna nog is opgeslagen (bijv. op een andere computer)", () => {
    expect(moetConceptTonen({ tijd: NU - 120_000, waarden: { titel: "Nieuw" } }, op, opgeslagen)).toBe(false);
  });

  it("zonder (geldig) opslagmoment alleen op inhoud", () => {
    expect(moetConceptTonen({ tijd: 1, waarden: { titel: "Nieuw" } }, null, opgeslagen)).toBe(true);
    expect(moetConceptTonen({ tijd: 1, waarden: { titel: "Nieuw" } }, "onzin", opgeslagen)).toBe(true);
  });
});

describe("concept: tijd in gewone taal", () => {
  it("vandaag, gisteren of een datum", () => {
    expect(conceptTijdTekst(new Date(2026, 11, 10, 9, 5).getTime(), NU)).toBe("vandaag om 9:05");
    expect(conceptTijdTekst(new Date(2026, 11, 9, 23, 59).getTime(), NU)).toBe("gisteren om 23:59");
    expect(conceptTijdTekst(new Date(2026, 11, 3, 16, 0).getTime(), NU)).toBe("3 december om 16:00");
    expect(conceptTijdTekst(new Date(2025, 11, 31, 8, 0).getTime(), NU)).toBe("31 december 2025 om 8:00");
  });
});
