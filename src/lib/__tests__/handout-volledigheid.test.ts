import { describe, expect, it } from "vitest";
import { heeftInhoud, splitsDoelen, volgendLeegVeld, volledigheid, volledigheidPerType } from "../handout-volledigheid";

const velden = [{ sleutel: "profiel" }, { sleutel: "silhouet" }, { sleutel: "broeken" }, { sleutel: "jurk_beeld" }];

describe("heeftInhoud", () => {
  it("telt tekst of een beeld als inhoud, maar geen spaties", () => {
    expect(heeftInhoud({ tekst: "Hallo", beelden: 0 })).toBe(true);
    expect(heeftInhoud({ tekst: "", beelden: 2 })).toBe(true);
    expect(heeftInhoud({ tekst: "  \n ", beelden: 0 })).toBe(false);
  });
});

describe("volledigheid", () => {
  it("telt ingevulde vaste velden en geeft de lege in volgorde", () => {
    const v = volledigheid(velden, [
      { veld_sleutel: "silhouet", tekst: "Tekst", beelden: 0 },
      { veld_sleutel: "jurk_beeld", tekst: "", beelden: 1 },
      { veld_sleutel: "broeken", tekst: " ", beelden: 0 },
      // Secties zonder vast veld of van een onbekend veld tellen niet mee.
      { veld_sleutel: null, tekst: "Extra", beelden: 0 },
      { veld_sleutel: "bestaat_niet", tekst: "Oud", beelden: 0 },
    ]);
    expect(v).toEqual({ ingevuld: 2, totaal: 4, procent: 50, leeg: ["profiel", "broeken"] });
  });

  it("rondt het percentage naar beneden af, zodat 100% echt alles is", () => {
    const drie = [{ sleutel: "a" }, { sleutel: "b" }, { sleutel: "c" }];
    const secties = [
      { veld_sleutel: "a", tekst: "x", beelden: 0 },
      { veld_sleutel: "b", tekst: "x", beelden: 0 },
    ];
    expect(volledigheid(drie, secties).procent).toBe(66);
  });

  it("zonder velden is er niets te doen", () => {
    expect(volledigheid([], [])).toEqual({ ingevuld: 0, totaal: 0, procent: 100, leeg: [] });
  });
});

describe("volledigheidPerType", () => {
  it("rekent per hand-out, ook voor hand-outs zonder secties", () => {
    const uit = volledigheidPerType(["1A", "1B"], velden, [
      { type_sleutel: "1A", veld_sleutel: "profiel", tekst: "x", beelden: 0 },
      { type_sleutel: "1A", veld_sleutel: "broeken", tekst: "x", beelden: 0 },
      { type_sleutel: "9Z", veld_sleutel: "profiel", tekst: "x", beelden: 0 },
    ]);
    expect(uit["1A"].ingevuld).toBe(2);
    expect(uit["1B"]).toMatchObject({ ingevuld: 0, totaal: 4 });
    expect(uit["9Z"]).toBeUndefined();
  });
});

describe("volgendLeegVeld", () => {
  const volgorde = velden.map((v) => v.sleutel);

  it("begint bovenaan zonder huidig veld", () => {
    expect(volgendLeegVeld(volgorde, ["broeken", "silhouet"], null)).toBe("silhouet");
  });

  it("neemt het eerstvolgende lege veld na het huidige", () => {
    expect(volgendLeegVeld(volgorde, ["profiel", "broeken"], "silhouet")).toBe("broeken");
  });

  it("begint na het laatste veld weer bovenaan", () => {
    expect(volgendLeegVeld(volgorde, ["profiel", "broeken"], "broeken")).toBe("profiel");
    expect(volgendLeegVeld(volgorde, ["silhouet"], "jurk_beeld")).toBe("silhouet");
  });

  it("blijft bij het huidige veld als dat als enige nog leeg is", () => {
    expect(volgendLeegVeld(volgorde, ["broeken"], "broeken")).toBe("broeken");
  });

  it("geeft null als alles is ingevuld", () => {
    expect(volgendLeegVeld(volgorde, [], "profiel")).toBeNull();
  });
});

describe("splitsDoelen", () => {
  it("scheidt hand-outs die overschreven worden van lege, in de gekozen volgorde", () => {
    expect(splitsDoelen(["2A", "1A", "3A"], new Set(["1A", "9Z"]))).toEqual({ overschrijven: ["1A"], leeg: ["2A", "3A"] });
  });
});
