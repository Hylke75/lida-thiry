import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseerPaginaReacties } from "@/lib/reviews/oude-site";

const fixture = (naam: string) => readFileSync(join(__dirname, "fixtures/oude-site", naam), "utf8");

describe("parseerPaginaReacties", () => {
  it("leest de ondertekende reacties onder Stijladvies op afstand", () => {
    const r = parseerPaginaReacties(fixture("stijladvies-op-afstand-inhoud.html"));
    expect(r.map((x) => x.naam)).toEqual([
      "Aletta", "Annet", "Femke", "Mariette", "Connie", "Danielle", "Suzanne", "Joke", "Esmeralda", "Thea", "Carolien", "Thea",
    ]);
    // Een reactie over meerdere regels blijft één review; de banner erna valt weg.
    expect(r[1].tekst).toContain("prinsessenlijn");
    expect(r.every((x) => !/list-manage|<|Groet/i.test(x.tekst.slice(-30)))).toBe(true);
  });

  it("leest de reacties onder Kleuradvies op afstand, ook als één reactie over meerdere alinea's staat", () => {
    const r = parseerPaginaReacties(fixture("kleuradvies-op-afstand-inhoud.html"));
    expect(r.map((x) => x.naam)).toEqual(["Pia", "Marjo", "Ellen", "Yvet", "Christine", "Bregje", "Anneke", "Sanne"]);
    expect(r[0].tekst.startsWith("Ik ben heel blij met de Kloa")).toBe(true);
    expect(r[0].tekst).toContain("eye-opener");
  });

  it("geeft niets zonder reactieskop", () => {
    expect(parseerPaginaReacties("<p>Gewone pagina. Groet, Anna</p>")).toEqual([]);
  });
});
