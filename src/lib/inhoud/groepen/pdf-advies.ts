// Beheerbare teksten van het persoonlijke advies als PDF (src/lib/pdf/document.tsx):
// de voorpagina en vaste labels, plus een optionele introductie- en slotpagina.
// De adviezen zelf staan bij de adviestypes.

import { sectie, type Groep, type SectieWaarden } from "../schema";

const OPMAAK_UITLEG =
  "Lege regel = nieuwe alinea. Gebruik ## voor een tussenkop, - voor een opsomming en **vet** voor nadruk. Een link [tekst](https://…) wordt in de PDF als ‘tekst (adres)’ geschreven.";

export const PDF_ADVIES_VOORPAGINA = sectie({
  sleutel: "pdf-advies.voorpagina",
  titel: "Voorpagina en vaste teksten",
  uitleg:
    "Teksten die in elke hand-out hetzelfde zijn: de titel op de voorpagina, de aanhef en de titel van de figuurpagina, en de regels onderaan elke pagina. Wat per hand-out verschilt (profiel, foto's, adviesteksten) bewerk je bij Advies → Hand-outs. Nieuwe teksten gelden voor adviezen die vanaf nu worden gemaakt; bekijk het resultaat met de voorbeeld-PDF bij een hand-out.",
  variabelen: {
    naam: "voornaam of naam van de klant (alleen in de aanhef)",
    letter: "letter van het silhouet, bijv. A (alleen in de titel van de figuurpagina)",
    silhouet: "naam van het silhouet, bijv. Peer / driehoek (alleen in de titel van de figuurpagina)",
    alias: "de bijnaam van het silhouet met een hoofdletter, bijv. De Appel (Beheer → Lichaamstypes; leeg = O-silhouet) (alleen in de titel van de figuurpagina)",
    bedrijf: "de bedrijfsnaam (alleen onderaan de pagina's)",
    type: "de code van het figuurtype, bijv. 10A (alleen onderaan de pagina's)",
    titel: "de naam van het figuurtype, bijv. Lang – plus – O-silhouet (alleen onderaan de pagina's)",
  },
  velden: {
    titel: {
      soort: "tekst",
      label: "Titel op de voorpagina",
      uitleg: "Voorpagina, links naast de foto: groene kapitalen. Daaronder staat het profiel van de hand-out (bij Hand-outs → Voorpagina).",
      max: 60,
      standaard: "Online stijladvies basis",
    },
    aanhef: {
      soort: "tekst",
      label: "Aanhef",
      uitleg: "Figuurpagina, rechterkolom: de eerste regel boven de persoonlijke introductie.",
      max: 80,
      standaard: "Beste {naam}",
    },
    silhouet: {
      soort: "tekst",
      label: "Titel van de figuurpagina",
      uitleg: "Bovenaan de tweede pagina (bijv. ‘De Appel’); daaronder de subtitel van de hand-out.",
      max: 60,
      standaard: "{alias}",
    },
    koptekst: {
      soort: "tekst",
      label: "Regel rechtsonder op elke pagina",
      uitleg: "Onderaan elke pagina behalve de voorpagina, rechts, vóór het paginanummer.",
      max: 80,
      standaard: "{bedrijf}",
    },
    voettekst: {
      soort: "tekst",
      label: "Regel linksonder op elke pagina",
      uitleg: "Onderaan elke pagina behalve de voorpagina, links.",
      max: 80,
      standaard: "{titel}",
    },
  },
});

/** Titels van de pagina's en de tipvakken (zelfde voor elke hand-out). */
export const PDF_ADVIES_PAGINAS = sectie({
  sleutel: "pdf-advies.paginas",
  titel: "Paginatitels en tipvakken",
  uitleg:
    "De vaste titels bovenaan de pagina's van de hand-out en boven de tipvakken. De subtitel onder een paginatitel verschilt per hand-out en bewerk je bij Advies → Hand-outs. Een pagina zonder inhoud valt weg, met zijn titel.",
  velden: {
    kleuren: { soort: "tekst", label: "Pagina 3: kleuren en accessoires", max: 60, standaard: "Kleuren en accessoires" },
    schoenen: { soort: "tekst", label: "Pagina 4: schoenen en tassen", max: 60, standaard: "Schoenen en tassen" },
    broeken: { soort: "tekst", label: "Pagina 5: broeken", max: 60, standaard: "Broeken" },
    rokken: { soort: "tekst", label: "Pagina 6: rokken", max: 60, standaard: "Rokken" },
    rokkenBeeld: { soort: "tekst", label: "Pagina 7: rokken in beeld", max: 60, standaard: "Rokken in beeld" },
    tops: { soort: "tekst", label: "Pagina 8: tops", max: 60, standaard: "Tops" },
    topsBeeld: { soort: "tekst", label: "Pagina 9: tops in beeld", max: 60, standaard: "Tops in beeld" },
    jasjes: { soort: "tekst", label: "Pagina 10: jasjes en mantels", max: 60, standaard: "Jasjes en mantels" },
    jasjesBeeld: { soort: "tekst", label: "Pagina 11: jasjes en mantels in beeld", max: 60, standaard: "Jasjes en mantels in beeld" },
    jurken: { soort: "tekst", label: "Pagina 12: jurken", max: 60, standaard: "Jurken" },
    jurkenBeeld: { soort: "tekst", label: "Pagina 13: jurken in beeld", max: 60, standaard: "Jurken in beeld" },
    tip: {
      soort: "tekst",
      label: "Titel van een tipvak",
      uitleg: "Boven de tip bij tops en jasjes, en boven tips in een tekst (een hele alinea *cursief*).",
      max: 40,
      standaard: "Tip",
    },
    doen: { soort: "tekst", label: "Rokken: titel van het linker tipvak", max: 40, standaard: "Doen" },
    vermijden: { soort: "tekst", label: "Rokken: titel van het rechter tipvak", max: 40, standaard: "Liever vermijden" },
  },
});

export const PDF_ADVIES_INTRO = sectie({
  sleutel: "pdf-advies.intro",
  titel: "Introductiepagina (optioneel)",
  uitleg:
    "Een pagina direct na de voorpagina, bijvoorbeeld een persoonlijk woord van Lida of uitleg over hoe je het advies leest. Leeg = geen introductiepagina.",
  variabelen: { naam: "naam van de klant" },
  velden: {
    bovenschrift: { soort: "tekst", label: "Klein label boven de titel", max: 60, standaard: "" },
    titel: {
      soort: "tekst",
      label: "Titel",
      uitleg: "Zet één woord tussen *sterretjes* om het als cursief roze accent te tonen.",
      max: 120,
      standaard: "",
    },
    tekst: {
      soort: "opmaak",
      label: "Tekst",
      uitleg: `${OPMAAK_UITLEG} Zonder tekst wordt de pagina niet getoond.`,
      regels: 10,
      max: 8_000,
      standaard: "",
    },
  },
});

export const PDF_ADVIES_SLOT = sectie({
  sleutel: "pdf-advies.slot",
  titel: "Slotpagina (optioneel)",
  uitleg:
    "Een laatste pagina na het advies, met bijvoorbeeld iets over Lida, contactgegevens, een uitnodiging voor een persoonlijke afspraak en een disclaimer. Blokken die leeg zijn, worden overgeslagen; als alles leeg is, is er geen slotpagina.",
  variabelen: { naam: "naam van de klant" },
  velden: {
    titel: {
      soort: "tekst",
      label: "Titel",
      uitleg: "Zet één woord tussen *sterretjes* om het als cursief roze accent te tonen.",
      max: 120,
      standaard: "",
    },
    over: { soort: "opmaak", label: "Over Lida", uitleg: OPMAAK_UITLEG, regels: 6, max: 4_000, standaard: "" },
    contact: { soort: "opmaak", label: "Contact", uitleg: OPMAAK_UITLEG, regels: 4, max: 2_000, standaard: "" },
    oproep: {
      soort: "opmaak",
      label: "Uitnodiging (bijv. voor een persoonlijke afspraak)",
      uitleg: OPMAAK_UITLEG,
      regels: 4,
      max: 2_000,
      standaard: "",
    },
    disclaimer: { soort: "tekstvak", label: "Disclaimer (kleine letters onderaan)", regels: 3, max: 1_500, standaard: "" },
  },
});

export const PDF_ADVIES: Groep = {
  sleutel: "pdf-advies",
  titel: "PDF-advies",
  omschrijving:
    "Het persoonlijke advies als PDF: de voorpagina en vaste teksten, en een optionele introductie- en slotpagina. De adviezen zelf beheer je bij Hand-outs.",
  secties: [PDF_ADVIES_VOORPAGINA, PDF_ADVIES_PAGINAS, PDF_ADVIES_INTRO, PDF_ADVIES_SLOT],
};

/** Alle beheerbare teksten van de advies-PDF (op de server gelezen, als prop doorgegeven). */
export interface AdviesPdfTeksten {
  voorpagina: SectieWaarden<typeof PDF_ADVIES_VOORPAGINA>;
  paginas: SectieWaarden<typeof PDF_ADVIES_PAGINAS>;
  intro: SectieWaarden<typeof PDF_ADVIES_INTRO>;
  slot: SectieWaarden<typeof PDF_ADVIES_SLOT>;
}
