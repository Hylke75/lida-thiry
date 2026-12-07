import { describe, expect, it } from "vitest";
import {
  andereHandouts,
  groepeerOpInhoud,
  normaliseerTekst,
  typesPerBeeld,
  zelfdeTekstPerVeld,
} from "../handout-vergelijk";

const v = (type_sleutel: string, tekst: string, beelden: string[] = []) => ({
  sectie_id: `s-${type_sleutel}`,
  type_sleutel,
  tekst,
  beelden,
});

describe("hand-outs vergelijken", () => {
  it("normaliseert regeleinden en spaties", () => {
    expect(normaliseerTekst("  a \r\nb\t\r\n")).toBe("a\nb");
  });

  it("groepeert op gelijke tekst én beelden, grootste groep eerst, lege apart", () => {
    const { groepen, leeg } = groepeerOpInhoud([
      v("6A", "Tekst B"),
      v("2A", "Tekst A"),
      v("1A", "Tekst A "),
      v("3A", "Tekst A", ["b1"]),
      v("4A", ""),
    ]);
    expect(groepen.map((g) => g.leden.map((l) => l.type_sleutel))).toEqual([["1A", "2A"], ["3A"], ["6A"]]);
    expect(groepen[0].tekst).toBe("Tekst A");
    expect(leeg.map((l) => l.type_sleutel)).toEqual(["4A"]);
  });

  it("een veld met alleen beelden is niet leeg", () => {
    const { groepen, leeg } = groepeerOpInhoud([v("1A", "", ["b1"])]);
    expect(groepen).toHaveLength(1);
    expect(leeg).toHaveLength(0);
  });

  it("vindt per veld de andere hand-outs met precies dezelfde tekst", () => {
    const uit = zelfdeTekstPerVeld(
      [
        { veld_sleutel: "broeken", tekst: "Rechte pijpen" },
        { veld_sleutel: "rokken", tekst: "Eigen tekst" },
        { veld_sleutel: "tassen", tekst: "" },
        { veld_sleutel: null, tekst: "Rechte pijpen" },
      ],
      [
        { type_sleutel: "6A", veld_sleutel: "broeken", tekst: "Rechte pijpen\r\n" },
        { type_sleutel: "1A", veld_sleutel: "broeken", tekst: "Rechte pijpen" },
        { type_sleutel: "2A", veld_sleutel: "rokken", tekst: "Rechte pijpen" },
        { type_sleutel: "3A", veld_sleutel: "tassen", tekst: "" },
      ],
    );
    expect(uit.get("broeken")).toEqual(["1A", "6A"]);
    expect(uit.get("rokken")).toEqual([]);
    expect(uit.has("tassen")).toBe(false);
  });

  it("geeft per beeld de types zonder dubbele, gesorteerd", () => {
    const uit = typesPerBeeld([
      { beeld_id: "b1", type_sleutel: "6A" },
      { beeld_id: "b1", type_sleutel: "1A" },
      { beeld_id: "b1", type_sleutel: "6A" },
    ]);
    expect(uit.get("b1")).toEqual(["1A", "6A"]);
  });

  it("telt andere hand-outs in gewone taal", () => {
    expect(andereHandouts(1)).toBe("1 andere hand-out");
    expect(andereHandouts(3)).toBe("3 andere hand-outs");
  });
});
