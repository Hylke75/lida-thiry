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
import { AdviesPdf, beeldRijen, beeldenNaastTekst, breedMaat, maakGroepen, maakPaginaGroepen, silhouetVariabelen, splitsDelen, standaardAdviesPdfTeksten, type AdviesPdfProps } from "../pdf/document";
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

describe("indeling advies-PDF", () => {
  const beeld = (bijschrift: string | null = null) => ({ src: "data:,", bijschrift });

  it("beelden staan links naast de secties zonder beelden die volgen; tips gaan naar links", () => {
    const groepen = maakGroepen(
      [
        { kop: "Je hebt", tekst: "- een smalle taille" },
        { kop: "Je silhouet", soort: "silhouet", tekst: "Je hebt het A-silhouet", beelden: [beeld(), beeld()] },
        { kop: "Je kledingplan", tekst: "Kijk uit naar …" },
        { kop: "Je schoenen", tekst: "Passend bij de kous.", beelden: [beeld(), beeld()] },
        { kop: "Je tassen", tekst: "Een handtas.", beelden: [beeld()] },
        { kop: "Je broeken", tekst: "Lang genoeg.\n\n*Draag kousen in dezelfde kleur.*", beelden: [beeld("rechte pijp")] },
      ],
      "A-silhouet",
    );
    expect(groepen.map((g) => g.secties.map((s) => s.sectie.kop))).toEqual([
      ["Je hebt", "Je silhouet", "Je kledingplan"],
      // Schoenen en tassen: klein, dus samen.
      ["Je schoenen", "Je tassen"],
      ["Je broeken"],
    ]);
    expect(groepen[0].beelden[0].label).toBe("A-silhouet");
    expect(groepen[0].beelden[1].label).toBeUndefined();
    expect(groepen[2].tips).toEqual(["Draag kousen in dezelfde kleur."]);
    expect(groepen[2].secties[0].tekst).toEqual([{ type: "para", tekst: "Lang genoeg." }]);
  });

  it("veel beelden bij weinig tekst: de rest komt in rijen onder de tekst", () => {
    const [groep] = maakGroepen([{ kop: "Je rokken", tekst: "Kort.", beelden: Array.from({ length: 7 }, () => beeld()) }], "");
    expect(beeldenNaastTekst(groep)).toBe(1);
    // Eén beeld over gaat ook in de kolom.
    const [twee] = maakGroepen([{ kop: "Je tassen", tekst: "Kort.", beelden: [beeld(), beeld()] }], "");
    expect(beeldenNaastTekst(twee)).toBe(2);
  });

  it("brede beelden (stroken) gaan over de hele breedte onder de tekst", () => {
    const [groep] = maakGroepen(
      [{ kop: "Je tassen", tekst: "Kort.", beelden: [{ ...beeld(), verhouding: 3 }, { ...beeld(), verhouding: 2 / 3 }] }],
      "",
    );
    expect(groep.breed).toHaveLength(1);
    expect(groep.beelden).toHaveLength(1);
    // Hele breedte, tenzij het beeld dan te hoog wordt.
    expect(breedMaat(3).hoogte).toBeLessThan(200);
    expect(breedMaat(0.9).hoogte).toBe(230);
  });

  it("vanaf de kleuren over de hele breedte: kleuren t/m tassen samen, elk kledingstuk op een eigen pagina", () => {
    const s = (soort: string, tekst = "Tekst.") => ({ kop: `Je ${soort}`, soort, tekst });
    const { lichaam, kleding } = splitsDelen([s("silhouet"), s("onderlichaam"), s("kleuren"), s("tassen"), s("broeken"), s("jurken")]);
    expect(lichaam.map((x) => x.soort)).toEqual(["silhouet", "onderlichaam"]);
    const groepen = maakPaginaGroepen([
      ...kleding.slice(0, 3),
      s("jurken", "Kort.\n\n*Een tip.*\n\n**Doen:**\n\n- Iets\n\nNiet doen:\n\n- Iets anders"),
    ]);
    expect(groepen.map((g) => g.secties.map((x) => x.sectie.soort))).toEqual([["kleuren", "tassen"], ["broeken"], ["jurken"]]);
    expect(groepen[2].tips).toEqual(["Een tip."]);
    expect(groepen[2].doen).toHaveLength(4);
    expect(groepen[2].secties[0].tekst).toEqual([{ type: "para", tekst: "Kort." }]);
    // Zonder vaste onderdelen (eigen secties) blijft alles met beelden links.
    expect(splitsDelen([{ kop: "Eigen", tekst: "" }]).kleding).toEqual([]);
  });

  it("onderschrift bij de silhouettekening: de bijnaam met hoofdletter, anders de letter", () => {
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
