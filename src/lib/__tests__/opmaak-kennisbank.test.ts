import { describe, expect, it } from "vitest";
import { inhoudsopgave, kopAnkers, opmaakNaarHtml, opmaakNaarTekst, parseerOpmaak, type Blok } from "../inhoud/opmaak";
import { GROEPEN } from "../inhoud/register";
import { STARTPAGINAS } from "../paginas/sjablonen";
import type { Sectie } from "../inhoud/schema";

// Genummerde lijsten, het kader ("> tip") en ankers voor {inhoudsopgave}.
// Plus het bewijs dat bestaande teksten precies hetzelfde blijven: de
// parser van vóór deze uitbreiding staat hieronder als referentie.

/** De parser van vóór de genummerde lijsten en kaders (letterlijk overgenomen, alleen de blokindeling). */
function oudeParser(tekst: string): { soort: string; regels: string[] }[] {
  const uit: { soort: string; regels: string[] }[] = [];
  const regels = tekst.replace(/\r\n?/g, "\n").split("\n");
  let alinea: string[] = [];
  let lijst: string[] = [];
  const sluitAlinea = () => {
    if (alinea.length) uit.push({ soort: "alinea", regels: [alinea.join("\n")] });
    alinea = [];
  };
  const sluitLijst = () => {
    if (lijst.length) uit.push({ soort: "lijst", regels: lijst });
    lijst = [];
  };
  for (const ruweRegel of regels) {
    const regel = ruweRegel.trimEnd();
    const kop = /^(#{2,3})\s+(.+)$/.exec(regel.trim());
    const item = /^\s*[-*]\s+(.+)$/.exec(regel);
    const blok = /^\{([a-z][a-z0-9_]*)\}$/.exec(regel.trim());
    const beeld = /^!\[([^\]\n]*)\]\((https:\/\/[^)\s]+)\)$/.exec(regel.trim());
    if (!regel.trim()) {
      sluitAlinea();
      sluitLijst();
    } else if (kop) {
      sluitAlinea();
      sluitLijst();
      uit.push({ soort: `kop${kop[1].length}`, regels: [kop[2]] });
    } else if (item) {
      sluitAlinea();
      lijst.push(item[1]);
    } else if (beeld) {
      sluitAlinea();
      sluitLijst();
      uit.push({ soort: "afbeelding", regels: [beeld[2], beeld[1].trim()] });
    } else if (blok) {
      sluitAlinea();
      sluitLijst();
      uit.push({ soort: "blok", regels: [blok[1]] });
    } else {
      sluitLijst();
      alinea.push(regel.trim());
    }
  }
  sluitAlinea();
  sluitLijst();
  return uit;
}

/** Dezelfde indeling uit de nieuwe parser: soort en aantal per blok, en de naam of het adres van blokken en afbeeldingen. */
function indeling(blokken: Blok[]): { soort: string; aantal: number; tekst: string }[] {
  return blokken.map((b) => {
    switch (b.soort) {
      case "kop":
        return { soort: `kop${b.niveau}`, aantal: 1, tekst: "" };
      case "lijst":
        return { soort: "lijst", aantal: b.items.length, tekst: "" };
      case "genummerd":
        return { soort: "genummerd", aantal: b.items.length, tekst: "" };
      case "tip":
        return { soort: "tip", aantal: b.alineas.length, tekst: "" };
      case "alinea":
        return { soort: "alinea", aantal: 1, tekst: "" };
      case "blok":
        return { soort: "blok", aantal: 1, tekst: b.naam };
      case "afbeelding":
        return { soort: "afbeelding", aantal: 1, tekst: b.url };
    }
  });
}

function oudeIndeling(tekst: string) {
  return oudeParser(tekst).map((b) => ({
    soort: b.soort,
    aantal: b.soort === "lijst" ? b.regels.length : 1,
    tekst: b.soort === "blok" || b.soort === "afbeelding" ? b.regels[0] : "",
  }));
}

/** Alle opmaakteksten die standaard in de site zitten (Teksten-groepen en startpagina's). */
function bestaandeTeksten(): [string, string][] {
  const uit: [string, string][] = [];
  const vanSectie = (s: Sectie) => {
    for (const [k, v] of Object.entries(s.velden)) {
      if (v.soort === "opmaak") uit.push([`${s.sleutel}.${k}`, v.standaard]);
      if (v.soort === "lijst") {
        v.standaard.forEach((item, i) => {
          for (const [veld, def] of Object.entries(v.velden)) if (def.soort === "opmaak") uit.push([`${s.sleutel}.${k}[${i}].${veld}`, item[veld] ?? ""]);
        });
      }
    }
  };
  for (const g of GROEPEN) g.secties.forEach(vanSectie);
  for (const s of STARTPAGINAS) uit.push([`startpagina ${s.sleutel}`, s.pagina.inhoud ?? ""]);
  return uit;
}

describe("opmaak: bestaande teksten blijven gelijk", () => {
  const teksten = bestaandeTeksten();

  it("vindt de bestaande teksten", () => {
    expect(teksten.length).toBeGreaterThan(20);
  });

  it.each(teksten)("%s: zelfde blokindeling als vóór de uitbreiding", (_, tekst) => {
    expect(indeling(parseerOpmaak(tekst))).toEqual(oudeIndeling(tekst));
  });

  it.each([
    "## Kop\n\nEen\ntwee\n\n- a\n- b\n{bedrijfsgegevens}\n### Sub",
    "Tekst met 2026. jaartal\n\n2026. Een jaar vol kleur",
    "Prijs: € 95. Inclusief btw.\n- a\n* b\nslot",
    "Iets > iets anders\n\n>geen spatie is geen kader",
    "![Jurk](https://x.nl/a.png)\n\nTekst **vet** [link](/a) {naam}",
  ])("randgeval %#: zelfde blokindeling", (tekst) => {
    expect(indeling(parseerOpmaak(tekst))).toEqual(oudeIndeling(tekst));
  });

  it("maakt dezelfde HTML voor gewone tekst", () => {
    expect(opmaakNaarHtml("## Kop\n\n- a\n- **b**\n\nAlinea met [link](https://x.nl)")).toBe(
      '<h2>Kop</h2>\n<ul><li>a</li><li><strong>b</strong></li></ul>\n<p>Alinea met <a href="https://x.nl">link</a></p>',
    );
  });
});

describe("opmaak: genummerde lijsten", () => {
  it("herkent 1. 2. 3. als één lijst, met het startnummer", () => {
    expect(parseerOpmaak("1. Een\n2. **Twee**\n\n3. Drie")).toEqual([
      {
        soort: "genummerd",
        start: 1,
        items: [[{ soort: "tekst", tekst: "Een" }], [{ soort: "vet", kinderen: [{ soort: "tekst", tekst: "Twee" }] }]],
      },
      { soort: "genummerd", start: 3, items: [[{ soort: "tekst", tekst: "Drie" }]] },
    ]);
  });

  it("scheidt opsommingen, genummerde lijsten en alinea's", () => {
    expect(parseerOpmaak("Inleiding\n1. a\n2. b\n- c\nSlot").map((b) => b.soort)).toEqual(["alinea", "genummerd", "lijst", "alinea"]);
  });

  it("maakt <ol> in HTML en platte tekst", () => {
    expect(opmaakNaarHtml("1. a\n2. b")).toBe("<ol><li>a</li><li>b</li></ol>");
    expect(opmaakNaarHtml("4. d", { stijl: { ul: "margin:0" } })).toBe('<ol start="4" style="margin:0"><li>d</li></ol>');
    expect(opmaakNaarTekst("1. a\n2. b")).toBe("a b");
  });
});

describe("opmaak: kader (tip)", () => {
  it("bundelt opeenvolgende > regels; > alleen begint een nieuwe alinea", () => {
    expect(parseerOpmaak("Voor\n\n> **Tip:** draag koraal\n> bij je gezicht\n>\n> Tweede alinea\n\nNa")).toEqual([
      { soort: "alinea", inhoud: [{ soort: "tekst", tekst: "Voor" }] },
      {
        soort: "tip",
        alineas: [
          [{ soort: "vet", kinderen: [{ soort: "tekst", tekst: "Tip:" }] }, { soort: "tekst", tekst: " draag koraal" }, { soort: "regel" }, { soort: "tekst", tekst: "bij je gezicht" }],
          [{ soort: "tekst", tekst: "Tweede alinea" }],
        ],
      },
      { soort: "alinea", inhoud: [{ soort: "tekst", tekst: "Na" }] },
    ]);
  });

  it("een leeg kader telt niet; HTML en platte tekst", () => {
    expect(parseerOpmaak(">\n>")).toEqual([]);
    expect(opmaakNaarHtml("> Let op", { stijl: { p: "color:red" } })).toBe('<p style="color:red">Let op</p>');
    expect(opmaakNaarHtml("> Let op", { stijl: { p: "color:red", tip: "color:blue" } })).toBe('<p style="color:blue">Let op</p>');
    expect(opmaakNaarTekst("> Een\n>\n> Twee")).toBe("Een Twee");
  });
});

describe("opmaak: ankers en inhoudsopgave", () => {
  it("maakt stabiele, unieke ankers voor koppen", () => {
    const blokken = parseerOpmaak("## Wat is een A-figuur?\n\nTekst\n\n### Kenmerken\n\n## Wat is een A-figuur?\n\n## **Café** & crème\n\n## ???");
    expect([...kopAnkers(blokken).values()]).toEqual(["wat-is-een-a-figuur", "kenmerken", "wat-is-een-a-figuur-2", "cafe-en-creme", "kop"]);
  });

  it("de inhoudsopgave bevat alleen ##-koppen, als platte tekst", () => {
    expect(inhoudsopgave("{inhoudsopgave}\n\n## Een **vet** stuk\n\n### Sub\n\n## Twee [link](/a)")).toEqual([
      { id: "een-vet-stuk", tekst: "Een vet stuk" },
      { id: "twee-link", tekst: "Twee link" },
    ]);
    expect(inhoudsopgave("Geen koppen")).toEqual([]);
  });
});
