// Rendert de PDF's (advies, cadeaubon, factuur) met voorbeeldgegevens in de
// huisstijl: controleert dat ze renderen en dat de eigen lettertypen erin zitten.
// Met PDF_VOORBEELD_MAP=<map> worden de PDF's ook bewaard (om te bekijken of om
// schermafbeeldingen te maken, zie docs/ontwerp/screenshots).

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  AdviesPdf,
  VELDEN_PER_PAGINA,
  beeldRijen,
  heeftInhoud,
  paginasMetInhoud,
  silhouetVariabelen,
  standaardAdviesPdfTeksten,
  tekstEnTips,
  type AdviesPdfProps,
} from "../pdf/document";
import { PDF_PAGINAS, plekVan } from "../pdf/plekken";
import { maakCadeaubonPdf } from "../pdf/cadeaubon";
import { maakFactuurPdf } from "../pdf/factuur";
import { MERK_STANDAARD } from "../huisstijl";
import { standaardWaarden } from "../inhoud/schema";
import { CADEAUBON_MAIL, CADEAUBON_PDF } from "../inhoud/groepen/cadeaubon";
import { BESTELLEN_FACTUUR } from "../inhoud/groepen/bestellen";

/** Aantal pagina's in een PDF (de /Type /Page-objecten, niet /Pages). */
const paginas = (pdf: Buffer) => pdf.toString("latin1").match(/\/Type\s*\/Page(?!s)/g)?.length ?? 0;

const MAP = process.env.PDF_VOORBEELD_MAP;

function bewaar(naam: string, pdf: Buffer) {
  if (!MAP) return;
  mkdirSync(MAP, { recursive: true });
  writeFileSync(path.join(MAP, naam), pdf);
}

/** De lettertypen staan als ingesloten subset in de PDF (naam met prefix, bijv. ABCDEF+Manrope-Bold). */
function lettertypen(pdf: Buffer): string[] {
  return [...new Set(pdf.toString("latin1").match(/\/BaseFont\s*\/[A-Z]{6}\+[A-Za-z-]+/g) ?? [])];
}

async function voorbeeldBeeld(kleur: string): Promise<string> {
  const png = await sharp({ create: { width: 200, height: 300, channels: 3, background: kleur } }).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

describe("indeling advies-PDF (schematische paginaproef)", () => {
  const s = (soort: string, tekst = "Tekst.", beelden: { src: string; verhouding?: number }[] = []) => ({
    kop: `Je ${soort}`,
    soort,
    tekst,
    beelden,
  });

  it("alleen pagina's met inhoud; het profiel alleen maakt geen pagina", () => {
    const paginas = paginasMetInhoud([
      s("profiel", "Appel, lang en vol postuur"),
      s("kenmerken", "- smalle heupen"),
      s("kleuren", ""),
      s("broeken_subtitel", "Recht en eenvoudig"),
      s("rokken_beeld1", "", [{ src: "data:," }]),
      { kop: "Eigen", tekst: "Iets extra's" },
    ]);
    expect(paginas).toEqual(["figuur", "broeken", "rokkenBeeld", "overig"]);
  });

  it("lege velden tellen niet; een fotovak met alleen beelden wel", () => {
    expect(heeftInhoud(s("tops", "  "))).toBe(false);
    expect(heeftInhoud(s("tops_beeld1", "", [{ src: "data:," }]))).toBe(true);
  });

  it("tips (cursieve alinea's) gaan naar een tipvak", () => {
    const { tekst, tips } = tekstEnTips("Gewoon.\n\n*Een tip.*\n\n- punt");
    expect(tekst.map((b) => b.type)).toEqual(["para", "bullet"]);
    expect(tips).toHaveLength(1);
  });

  it("titel van de figuurpagina: de bijnaam met hoofdletter, anders de letter", () => {
    expect(silhouetVariabelen({ letter: "O", naam: "O-silhouet", alias: "de Appel" }).alias).toBe("De Appel");
    expect(silhouetVariabelen({ letter: "A", naam: "Peer", alias: "  " }).alias).toBe("A-silhouet");
  });

  it("beelden in rijen: even hoog, een brede strook en een staand beeld niet te klein samen", () => {
    const strook = { src: "data:,", verhouding: 3.15 };
    const staand = { src: "data:,", verhouding: 2 / 3 };
    expect(beeldRijen([strook, staand]).map((r) => r.beelden.length)).toEqual([1, 1]);
    const [rij] = beeldRijen([staand, staand, staand]);
    expect(rij.beelden).toHaveLength(3);
    expect(rij.hoogte).toBe(210);
    expect(beeldRijen(Array.from({ length: 9 }, () => staand)).length).toBeGreaterThan(1);
  });

  it("alle vaste velden van de proef staan op een pagina", () => {
    expect(Object.values(VELDEN_PER_PAGINA).flat()).toContain("jurken_beeld");
  });

  it("de plekken in de editor kloppen met de opbouw van de PDF", () => {
    const pdf = new Set<string>(Object.values(VELDEN_PER_PAGINA).flat());
    const editor = new Set(PDF_PAGINAS.flatMap((p) => p.vakken.map((v) => v.veld).filter(Boolean) as string[]));
    expect([...editor].sort()).toEqual([...pdf].sort());
    for (const v of pdf) expect(plekVan(v)?.omschrijving, v).toBeTruthy();
    // Elke paginasleutel van de PDF heeft een pagina in de editor, in dezelfde volgorde.
    expect(PDF_PAGINAS.map((p) => p.sleutel)).toEqual(Object.keys(VELDEN_PER_PAGINA));
  });

  it("broekfoto's blijven op de broekenpagina, ook bij een lange tekst", async () => {
    const strook = await voorbeeldBeeld("#B9D9EF");
    const alinea =
      "Kies broeken die een slank en recht silhouet creëren. Een model met een rechte, niet te wijde pijp is voor jou de beste keuze. Zorg dat de voorkant van je broek glad is.";
    const metTekst = (n: number) =>
      renderToBuffer(
        createElement(AdviesPdf, {
          klantnaam: "Test",
          datum: "1 december 2026",
          sleutel: "6O",
          titel: "Gemiddeld – gemiddeld – Appel",
          secties: [
            { kop: "Broeken", soort: "broeken", tekst: Array.from({ length: n }, () => alinea).join("\n\n") },
            { kop: "", soort: "broeken_beeld1", tekst: "", beelden: [{ src: strook, verhouding: 1.8 }] },
          ],
        }) as Parameters<typeof renderToBuffer>[0],
      );
    // Voorpagina + broekenpagina: de foto past eronder, ook als de tekst de pagina bijna vult.
    for (const n of [2, 10, 17]) expect(paginas(await metTekst(n)), `${n} alinea's`).toBe(2);
  }, 30_000);
});

describe("PDF's in de huisstijl", () => {
  it("advies: voorpagina in Lida's vormgeving, daarna de secties met beelden links", async () => {
    const props: AdviesPdfProps = {
      klantnaam: "Anna de Vries",
      datum: "6 oktober 2026",
      sleutel: "X2",
      titel: "Zandloper met een korte taille",
      silhouet: { letter: "X", naam: "Zandloper" },
      secties: [
        { kop: "Je hebt", soort: "kenmerken", tekst: "- een duidelijke taille\n\n- schouders en heupen ongeveer even breed" },
        {
          kop: "Je silhouet",
          soort: "silhouet",
          tekst: "Je hebt het X-silhouet, ook wel de Zandloper genoemd",
          beelden: [{ src: await voorbeeldBeeld("#F4C9C9") }],
        },
        {
          kop: "Jouw figuur in het kort",
          tekst:
            "Je hebt een **evenwichtig** figuur met een duidelijke taille. Dat maakt veel mogelijk.\n\n- Benadruk je taille met een riem of een getailleerd jasje\n- Kies stoffen die soepel vallen\n- **Wikkeljurken** zijn een gouden greep\n\n*Tip: draag een riem net boven je natuurlijke taille.*",
        },
        {
          kop: "Broeken",
          tekst:
            "**Bootcut**: verlengt je benen en houdt je silhouet in balans.\n\n**Rechte pijp**: rustig en tijdloos; mooi met een korte enkellaars.\n\nVermijd broeken met veel volume rond de heup.\n\n*Draag kousen en schoenen in dezelfde kleur als je broek: dat maakt je benen langer.*",
          beelden: await Promise.all(
            [
              ["#B9D9EF", "Bootcut in donkere denim"],
              ["#B8D3AE", "Rechte pijp"],
              ["#F6D879", "Wijde pijp met hoge taille"],
              ["#D8A7C6", "Pantalon met plooi"],
            ].map(async ([k, bijschrift]) => ({ src: await voorbeeldBeeld(k), bijschrift })),
          ),
        },
        {
          kop: "Jurken en rokken",
          tekst: Array.from({ length: 6 }, () =>
            "Een jurk die de taille volgt, is voor jou de makkelijkste keuze. Let op de lengte: net onder de knie werkt vaak het best. Combineer met een open schoen of een pump met een lage hak.",
          ).join("\n\n"),
        },
        { kop: "Jassen", tekst: "- Getailleerde blazer\n- Trenchcoat met ceintuur\n- Korte jas tot op de heup" },
      ],
      merk: MERK_STANDAARD,
    };
    const pdf = await renderToBuffer(createElement(AdviesPdf, props) as Parameters<typeof renderToBuffer>[0]);
    bewaar("advies.pdf", pdf);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    const fonts = lettertypen(pdf).join(" ");
    // Arial-achtig (Liberation Sans) voor de tekst, Manrope voor de kop- en voetregel.
    expect(fonts).toMatch(/LiberationSans-Bold/);
    expect(fonts).toMatch(/LiberationSans-Italic/);
    expect(fonts).toMatch(/Manrope-Regular/);
    expect(fonts).not.toMatch(/Helvetica|Times/);

    // Met een ingevulde introductie- en slotpagina (Beheer → Teksten → PDF-advies) komen er twee pagina's bij.
    const standaard = standaardAdviesPdfTeksten();
    const metExtra = await renderToBuffer(
      createElement(AdviesPdf, {
        ...props,
        teksten: {
          ...standaard,
          intro: {
            bovenschrift: "Welkom",
            titel: "Fijn dat je er *bent*, {naam}",
            tekst: "Dit advies is speciaal voor jou gemaakt.\n\n## Zo lees je het\n\n- Begin bij je type\n- Neem het mee als je gaat winkelen",
          },
          slot: {
            titel: "Tot *ziens*",
            over: "Ik ben **Lida Thiry**, imago- en kledingadviseur.",
            contact: "Mail me via [info@example.nl](mailto:info@example.nl).",
            oproep: "Liever persoonlijk advies? [Maak een afspraak](https://www.example.nl/afspraak).",
            disclaimer: "Dit advies is algemeen van aard.",
          },
        },
      }) as Parameters<typeof renderToBuffer>[0],
    );
    bewaar("advies-met-intro-en-slot.pdf", metExtra);
    expect(paginas(metExtra)).toBe(paginas(pdf) + 2);
  }, 30_000);

  it("advies: lang advies met veel secties en beelden", async () => {
    // Regressie: bij een lang advies (17 secties, ~13 pagina's) liep react-pdf vast
    // op een voettekst met paginanummers ("unsupported number: 1.1e+21"), waardoor de
    // klant geen PDF kreeg.
    const alinea =
      "Kies stoffen die soepel vallen en een model dat je taille volgt. **Let op** de lengte: eindig niet op je breedste punt, maar net daarboven of eronder. *Tip: probeer het eens met een hakje.*";
    const tegel = await voorbeeldBeeld("#ccbbaa");
    const secties = Array.from({ length: 17 }, (_, i) => ({
      kop: `Onderdeel ${i + 1}`,
      tekst: Array.from({ length: 2 + (i % 6) }, () => alinea).join("\n\n") + "\n\n- Een punt\n\n- Nog een punt",
      beelden: i % 3 === 0 ? [] : Array.from({ length: 1 + (i % 8) }, (_, k) => ({ src: tegel, bijschrift: k % 2 ? "bijschrift" : null })),
    }));
    const pdf = await renderToBuffer(
      createElement(AdviesPdf, {
        klantnaam: "Anna",
        datum: "7 oktober 2026",
        sleutel: "10A",
        titel: "Peer",
        silhouet: { letter: "A", naam: "Peer / driehoek" },
        secties,
        merk: MERK_STANDAARD,
        teksten: standaardAdviesPdfTeksten(),
      }) as never,
    );
    expect(paginas(pdf)).toBeGreaterThan(8);
  });

  it("cadeaubon (A4 liggend) met boodschap", async () => {
    const pdf = await maakCadeaubonPdf(
      {
        koperNaam: "Marieke",
        ontvangerNaam: "Sanne",
        bedragCent: 4995,
        valuta: "EUR",
        code: "LT-7K4P-QX9M",
        geldigTot: "2027-10-06",
        boodschap: "Gefeliciteerd met je verjaardag! Veel plezier met je persoonlijke advies.",
      },
      "https://www.lidathiry.nl/bestellen",
      MERK_STANDAARD,
      { pdf: standaardWaarden(CADEAUBON_PDF), bon: standaardWaarden(CADEAUBON_MAIL) },
    );
    bewaar("cadeaubon.pdf", pdf);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(lettertypen(pdf).join(" ")).toMatch(/DMSerifDisplay-Regular/);
  }, 30_000);

  it("factuur met korting", async () => {
    const pdf = await maakFactuurPdf(
      {
        factuurnummer: "2026-0042",
        factuurdatum: "6 oktober 2026",
        betaaldOp: "6 oktober 2026",
        verkoper: {
          naam: "Lida Thiry Imago & Kledingadvies",
          adres: "Voorbeeldstraat 1\n1234 AB Voorbeeldstad",
          kvk: "12345678",
          btw: "NL001234567B01",
          email: "info@example.nl",
        },
        koper: { naam: "Anna de Vries", email: "anna@example.nl", adresregels: ["Laan 5", "5678 CD Ergens"] },
        omschrijving: "Persoonlijke kledingadviestest",
        prijsCent: 4995,
        kortingCent: 500,
        kortingscode: "WELKOM",
        totaalCent: 4495,
        valuta: "EUR",
        btwProcent: 21,
      },
      MERK_STANDAARD,
      standaardWaarden(BESTELLEN_FACTUUR),
    );
    bewaar("factuur.pdf", pdf);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(lettertypen(pdf).join(" ")).toMatch(/Manrope-Bold/);
  }, 30_000);
});
