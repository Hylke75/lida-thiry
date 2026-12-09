// Uitleg in het beheer: wat je op elke pagina kunt aanpassen.
//
// - `kort`: één zin; verschijnt als wolkje bij de link in de zijbalk.
// - `punten`: wat je op die pagina doet; verschijnt bij "Uitleg bij deze pagina"
//   bovenaan elke beheerpagina.
//
// Elke link uit het menu (AdminNav) moet hier staan: TypeScript controleert dat.

import type { AdminPagina } from "@/app/admin/AdminNav";

export interface PaginaUitleg {
  kort: string;
  punten: readonly string[];
}

export const PAGINA_UITLEG: Record<AdminPagina, PaginaUitleg> = {
  "/admin": {
    kort: "Hier begin je. Je ziet wat er nieuw is.",
    punten: [
      "Klik op een vak om daarheen te gaan.",
    ],
  },
  "/admin/rondleiding": {
    kort: "Een presentatie: zo werkt het hele systeem, stap voor stap.",
    punten: [
      "Klik op 'Volgende' of gebruik ← en → op je toetsenbord.",
      "Klik op 'Presenteren' om hem over het hele scherm te zien.",
      "Elke dia heeft een knop naar de pagina waar het over gaat.",
    ],
  },
  "/admin/statistieken": {
    kort: "Cijfers: hoeveel mensen kochten en kwamen kijken.",
    punten: [
      "Kies bovenaan welke weken of maanden je wilt zien.",
      "Hier kun je niets kapotmaken. Je kijkt alleen.",
    ],
  },
  "/admin/adresboek": {
    kort: "Een lijst van al je klanten.",
    punten: [
      "Zoek een klant op naam of e-mail.",
      "Klik op een klant. Dan zie je alles van die klant.",
      "Je kunt gegevens van een klant veranderen.",
      "Staat iemand er twee keer in? Voeg ze dan samen tot één.",
    ],
  },
  "/admin/berichten": {
    kort: "Berichten die mensen via je website stuurden.",
    punten: [
      "Klik op een bericht om het te lezen.",
      "Geef aan of je het gelezen of beantwoord hebt.",
      "Het getal in het menu telt de nieuwe berichten.",
    ],
  },
  "/admin/reviews": {
    kort: "Wat klanten over je advies schrijven.",
    punten: [
      "Klik 'goedkeuren'. Dan staat de review op je website.",
      "Klik 'afwijzen'. Dan ziet niemand hem.",
      "Klanten krijgen vanzelf een mail met de vraag om een review.",
    ],
  },
  "/admin/afspraken": {
    kort: "Je agenda met alle afspraken.",
    punten: [
      "Klik op een afspraak om hem te verzetten of te annuleren.",
      "Belt iemand? Maak dan zelf een afspraak met 'Nieuwe afspraak'.",
    ],
  },
  "/admin/afspraken/instellingen": {
    kort: "Hoe klanten een afspraak kunnen maken.",
    punten: [
      "Kies welke soorten afspraken er zijn, hoe lang ze duren en wat ze kosten.",
      "Kies op welke dagen en tijden je werkt.",
      "Op vakantie? Zet die dagen dicht.",
    ],
  },
  "/admin/bestellingen": {
    kort: "Alle keren dat iemand de test of een advies kocht.",
    punten: [
      "Klik op een bestelling. Dan zie je de antwoorden en het advies.",
      "Je kunt het advies nog een keer naar de klant sturen.",
    ],
  },
  "/admin/kortingscodes": {
    kort: "Codes waarmee klanten minder betalen.",
    punten: [
      "Maak een code, bijvoorbeeld ZOMER10.",
      "Kies hoeveel korting het geeft en tot wanneer.",
      "Zet een code uit als je hem niet meer wilt.",
    ],
  },
  "/admin/cadeaubonnen": {
    kort: "Cadeaubonnen die mensen kochten.",
    punten: [
      "Klik op een bon. Dan zie je hoeveel geld er nog op staat.",
      "Je kunt de bon nog een keer mailen.",
    ],
  },
  "/admin/cadeaubonnen/instellingen": {
    kort: "Hoe de cadeaubonnen werken.",
    punten: [
      "Kies welke bedragen mensen kunnen kopen.",
      "Kies hoe lang een bon goed blijft.",
    ],
  },
  "/admin/types": {
    kort: "De adviezen die klanten krijgen (de hand-outs).",
    punten: [
      "Er is één advies per figuur en per maat, bijvoorbeeld 1X.",
      "Klik op een advies om de teksten en plaatjes te veranderen.",
      "Rechts zie je meteen hoe het advies eruitziet.",
      "Dezelfde tekst in veel adviezen tegelijk veranderen? Ga naar 'Teksten per onderdeel'.",
    ],
  },
  "/admin/types/velden": {
    kort: "Eén stukje tekst in alle adviezen tegelijk veranderen.",
    punten: [
      "Kies een stukje, bijvoorbeeld 'Broeken'.",
      "Je ziet welke adviezen dezelfde tekst hebben.",
      "Verander je de tekst hier? Dan verandert hij in al die adviezen.",
    ],
  },
  "/admin/lichaamstypes": {
    kort: "De figuren, zoals de zandloper.",
    punten: [
      "Klik op een figuur om de naam en de uitleg te veranderen.",
      "Elk figuur heeft 12 adviezen: 3 lengtes keer 4 maten.",
      "Je ziet per advies hoeveel al is ingevuld.",
    ],
  },
  "/admin/rekentool": {
    kort: "Hoe de test uitrekent welk figuur iemand heeft.",
    punten: [
      "Kies hoe de test rekent.",
      "Vul maten in om uit te proberen welk figuur eruit komt.",
      "Let op: dit verandert de uitkomst voor nieuwe klanten.",
    ],
  },
  "/admin/meetinstructies": {
    kort: "De plaatjes die laten zien hoe je meet.",
    punten: [
      "Klanten zien ze als ze hun maten opmeten.",
      "Zet er een eigen foto in. Haal hem weg voor het oude plaatje.",
    ],
  },
  "/admin/beeldbank": {
    kort: "Alle plaatjes die in de adviezen staan.",
    punten: [
      "Klik op een plaatje om de naam of het plaatje te veranderen.",
      "Verander je een plaatje? Dan verandert het in alle adviezen.",
      "Rood 'te klein'? Klik op 'vergroten' of zet een groter plaatje erin.",
      "Welk plaatje in een advies staat, kies je bij dat advies.",
    ],
  },
  "/admin/paginas": {
    kort: "De pagina's van je website, zoals 'Over mij'.",
    punten: [
      "Klik op een pagina om de tekst en foto's te veranderen.",
      "Kies of de pagina in het menu bovenaan of onderaan staat.",
      "Kijk eerst hoe het eruitziet. Zet het daarna pas online.",
    ],
  },
  "/admin/website/homepage": {
    kort: "De eerste pagina van je website.",
    punten: [
      "Kies in welke volgorde de blokken staan.",
      "Kies welke blokken je wilt laten zien.",
      "De teksten in de blokken verander je bij 'Teksten'.",
    ],
  },
  "/admin/blog": {
    kort: "Je verhalen op de website (de blog).",
    punten: [
      "Schrijf een nieuw verhaal of verander een oud verhaal.",
      "Kies een foto en de dag dat het online komt.",
    ],
  },
  "/admin/blog/ai": {
    kort: "De computer schrijft een eerste versie van een verhaal.",
    punten: [
      "Typ een paar woorden waar het over moet gaan.",
      "Je krijgt een kladversie. Die komt niet vanzelf online.",
    ],
  },
  "/admin/teksten": {
    kort: "Alle vaste zinnen van je website, de test en de mails.",
    punten: [
      "Kies een groep, bijvoorbeeld 'Homepage'.",
      "Verander een zin en klik op opslaan.",
      "Laat je het vak leeg? Dan blijft de oude zin staan.",
    ],
  },
  "/admin/media": {
    kort: "Alle foto's voor je website, blog en nieuwsbrief.",
    punten: [
      "Zet hier nieuwe foto's neer.",
      "Klik op een foto om er een korte beschrijving bij te zetten.",
      "De plaatjes van de adviezen staan apart, in de Beeldbank.",
    ],
  },
  "/admin/website/seo": {
    kort: "Hoe je pagina's in Google staan.",
    punten: [
      "Schrijf per pagina de titel en de korte zin die Google laat zien.",
      "Laat je het leeg? Dan kiest de website zelf iets.",
    ],
  },
  "/admin/doorverwijzingen": {
    kort: "Een oud webadres laten wijzen naar een nieuw adres.",
    punten: [
      "Zo komt niemand op een lege pagina.",
      "Geef je een pagina een nieuwe naam? Dan gebeurt dit vanzelf.",
    ],
  },
  "/admin/versies/prullenbak": {
    kort: "Weggegooide pagina's en verhalen.",
    punten: [
      "Zet iets terug als je het per ongeluk weggooide.",
    ],
  },
  "/admin/website": {
    kort: "De algemene dingen van je website.",
    punten: [
      "Verander de naam en het logo.",
      "Zet hier je links naar Instagram en Facebook.",
      "Vul je bedrijfsgegevens in. Google gebruikt die.",
    ],
  },
  "/admin/nieuwsbrief": {
    kort: "Een overzicht van je nieuwsbrief.",
    punten: [
      "Je ziet hoeveel mensen je nieuwsbrief krijgen.",
      "Je ziet hoe vaak mensen hem openden.",
    ],
  },
  "/admin/nieuwsbrief/campagnes": {
    kort: "Een nieuwsbrief maken en versturen.",
    punten: [
      "Maak een nieuwe nieuwsbrief en schrijf de tekst.",
      "Stuur hem eerst naar jezelf om te kijken.",
      "Daarna verstuur je hem naar je lezers.",
    ],
  },
  "/admin/nieuwsbrief/contacten": {
    kort: "Iedereen die je nieuwsbrief krijgt.",
    punten: [
      "Zoek iemand of zet er iemand bij.",
      "Geef mensen een label, zoals 'workshop'. Dan kun je hen apart mailen.",
      "Wil iemand niet meer? Die klikt zelf op afmelden in de mail.",
    ],
  },
  "/admin/nieuwsbrief/formulieren": {
    kort: "Vakjes op je website om je aan te melden voor de nieuwsbrief.",
    punten: [
      "Maak een eigen aanmeldvak, bijvoorbeeld voor een actie.",
      "Zet het op een pagina met de code die je hier krijgt.",
    ],
  },
  "/admin/nieuwsbrief/automatisch": {
    kort: "Mails die vanzelf weggaan.",
    punten: [
      "Bijvoorbeeld een welkomstmail voor nieuwe lezers.",
      "Zet een mail aan of uit en verander de tekst.",
    ],
  },
  "/admin/nieuwsbrief/afleverbaarheid": {
    kort: "Komen je mails goed aan, en niet bij de spam?",
    punten: [
      "Groen is goed.",
      "Rood? Dan moet er iets ingesteld worden bij het bedrijf van je webadres.",
    ],
  },
  "/admin/instellingen": {
    kort: "Algemene instellingen, zoals de prijs.",
    punten: [
      "Verander de prijs, termijnen en je gegevens.",
      "Klik onderaan op 'Opslaan'.",
    ],
  },
  "/admin/beheerders": {
    kort: "Wie in dit beheer mag komen.",
    punten: [
      "Nodig iemand uit om mee te helpen.",
      "Kies wat die persoon mag doen.",
      "Haal iemand weg als die niet meer mag.",
    ],
  },
  "/admin/meldingen": {
    kort: "Een seintje op je telefoon of computer.",
    punten: [
      "Bijvoorbeeld als iemand iets koopt of een bericht stuurt.",
      "Kies waarvoor je een seintje wilt.",
    ],
  },
  "/admin/fouten": {
    kort: "Dingen die misgingen op de website.",
    punten: [
      "Dit is vooral voor de bouwer van de website.",
      "Je kunt een fout op 'opgelost' zetten.",
    ],
  },
  "/admin/backup": {
    kort: "Een reservekopie van alles.",
    punten: [
      "Download een kopie en bewaar die goed.",
    ],
  },
  "/admin/beveiliging": {
    kort: "Je wachtwoord en je extra slot.",
    punten: [
      "Verander je wachtwoord.",
      "Het extra slot is een code uit een app op je telefoon.",
    ],
  },
  "/admin/logboek": {
    kort: "Een dagboek: wie deed wat, en wanneer.",
    punten: [
      "Je kijkt alleen. Hier verander je niets.",
    ],
  },
};

/** Uitleg voor pagina's die niet in het menu staan (detailpagina's), op patroon van het pad. */
const DETAIL_UITLEG: readonly { patroon: RegExp; uitleg: PaginaUitleg }[] = [
  {
    patroon: /^\/admin\/types\/[^/]+$/,
    uitleg: {
      kort: "Hier verander je één advies.",
      punten: [
        "Links verander je de tekst en de plaatjes.",
        "Rechts zie je meteen hoe het advies eruitziet.",
        "Klik op 'Opslaan' bij elk stukje dat je verandert.",
        "Klik in een stukje tekst. Dan springt het voorbeeld naar die plek.",
        "Klik 'Groot bekijken' om het voorbeeld heel groot te zien.",
      ],
    },
  },
  {
    patroon: /^\/admin\/lichaamstypes\/(?!nieuw$)[^/]+$/,
    uitleg: {
      kort: "Hier verander je één figuur.",
      punten: [
        "Bovenaan staan de 12 adviezen van dit figuur.",
        "Klik 'Bewerken' om een advies te veranderen. Klik 'PDF' om het te bekijken.",
        "Daaronder staan de naam en de uitleg van het figuur. De klant ziet die bij de uitslag van de test.",
        "De naam en bijnaam staan ook in alle 12 adviezen.",
      ],
    },
  },
  {
    patroon: /^\/admin\/beeldbank\/[^/]+$/,
    uitleg: {
      kort: "Hier verander je één plaatje.",
      punten: [
        "Verander de naam of de zin onder het plaatje.",
        "Zet er een nieuw plaatje in. Het verandert dan in alle adviezen.",
        "Te klein? Klik op 'vergroten'. Niet mooi? Zet de vorige versie terug.",
      ],
    },
  },
  {
    patroon: /^\/admin\/teksten\/[^/]+$/,
    uitleg: {
      kort: "Hier verander je de zinnen van één deel van de website.",
      punten: [
        "Verander een zin en klik op opslaan.",
        "Laat je het vak leeg? Dan blijft de oude zin staan.",
      ],
    },
  },
  {
    patroon: /^\/admin\/paginas\/[^/]+$/,
    uitleg: {
      kort: "Hier verander je één pagina van je website.",
      punten: [
        "Verander de tekst en de foto's.",
        "Kijk eerst hoe het eruitziet. Zet het daarna online.",
        "Onderaan: hoe de pagina in Google staat.",
      ],
    },
  },
  {
    patroon: /^\/admin\/blog\/(?!ai$)[^/]+$/,
    uitleg: {
      kort: "Hier verander je één verhaal.",
      punten: [
        "Schrijf de tekst en kies een foto.",
        "Kies de dag dat het online komt.",
        "Kijk eerst hoe het eruitziet. Zet het daarna online.",
      ],
    },
  },
];

/** Uitleg bij een beheerpad: een menulink, anders een detailpagina, anders de menulink erboven. */
export function uitlegVoorPad(pad: string | undefined): PaginaUitleg | null {
  if (!pad) return null;
  const exact = (PAGINA_UITLEG as Record<string, PaginaUitleg>)[pad];
  if (exact) return exact;
  const detail = DETAIL_UITLEG.find((d) => d.patroon.test(pad));
  if (detail) return detail.uitleg;
  const ouder = Object.keys(PAGINA_UITLEG)
    .filter((h) => h !== "/admin" && pad.startsWith(`${h}/`))
    .sort((a, b) => b.length - a.length)[0];
  return ouder ? (PAGINA_UITLEG as Record<string, PaginaUitleg>)[ouder] : null;
}

/** De uitleg als tekst voor het wolkje: de korte zin en de punten eronder. */
export function uitlegTekst(u: PaginaUitleg): string {
  return [u.kort, ...u.punten.map((p) => `• ${p}`)].join("\n");
}
