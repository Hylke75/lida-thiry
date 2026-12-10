// Opmaaksjablonen voor nieuwe campagnes, zoals de basislayouts in Mailchimp. Puur:
// alleen een startpunt met blokken; de eigenaar vult de tekst daarna zelf in.

import type { Blok } from "./blokken";

export interface CampagneSjabloon {
  sleutel: string;
  titel: string;
  uitleg: string;
  blokken: (site: string) => Blok[];
}

export const CAMPAGNE_SJABLONEN: CampagneSjabloon[] = [
  {
    sleutel: "leeg",
    titel: "Eenvoudig",
    uitleg: "Een kop en een tekst. Voeg zelf blokken toe.",
    blokken: () => [
      { id: "kop", soort: "kop", tekst: "" },
      { id: "tekst", soort: "tekst", tekst: "Hoi {voornaam},\n\n" },
    ],
  },
  {
    sleutel: "nieuwsbrief",
    titel: "Nieuwsbrief met artikelen",
    uitleg: "Een opening en drie artikelen met afbeelding en leesknop.",
    blokken: (site) => [
      { id: "kop", soort: "kop", tekst: "Nieuws van deze maand" },
      { id: "intro", soort: "tekst", tekst: "Hoi {voornaam},\n\nDit is er deze maand nieuw. Veel leesplezier!" },
      ...[1, 2, 3].flatMap((n): Blok[] => [
        { id: `lijn${n}`, soort: "scheiding" },
        { id: `beeld${n}`, soort: "afbeelding", url: "", alt: "", link: "" },
        { id: `tekst${n}`, soort: "tekst", tekst: `## Titel van artikel ${n}\n\nEen paar zinnen over het artikel.` },
        { id: `knop${n}`, soort: "knop", tekst: "Lees verder", url: `${site}/blog` },
      ]),
      { id: "slot", soort: "tekst", tekst: "Hartelijke groet,\n\nLida" },
    ],
  },
  {
    sleutel: "aanbieding",
    titel: "Aanbieding of actie",
    uitleg: "Grote afbeelding, korte tekst en één duidelijke knop.",
    blokken: (site) => [
      { id: "beeld", soort: "afbeelding", url: "", alt: "", link: "" },
      { id: "kop", soort: "kop", tekst: "Alleen deze week" },
      {
        id: "tekst",
        soort: "tekst",
        tekst: "Hoi {voornaam},\n\nVertel hier in twee of drie zinnen wat de aanbieding is en tot wanneer hij geldt.",
      },
      { id: "knop", soort: "knop", tekst: "Bekijk de aanbieding", url: `${site}/afspraak` },
      { id: "ruimte", soort: "ruimte" },
      { id: "klein", soort: "tekst", tekst: "Vragen? Beantwoord gewoon deze mail." },
    ],
  },
  {
    sleutel: "aankondiging",
    titel: "Aankondiging",
    uitleg: "Een persoonlijk bericht met een afbeelding, zoals een brief.",
    blokken: () => [
      { id: "kop", soort: "kop", tekst: "" },
      { id: "tekst", soort: "tekst", tekst: "Hoi {voornaam},\n\n" },
      { id: "beeld", soort: "afbeelding", url: "", alt: "", link: "" },
      { id: "slot", soort: "tekst", tekst: "Hartelijke groet,\n\nLida" },
    ],
  },
];

export function vindCampagneSjabloon(sleutel: unknown): CampagneSjabloon {
  return CAMPAGNE_SJABLONEN.find((s) => s.sleutel === sleutel) ?? CAMPAGNE_SJABLONEN[0];
}
