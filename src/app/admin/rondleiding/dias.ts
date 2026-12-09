// De dia's van de rondleiding door het beheer (Beheer → Overzicht → Rondleiding).
// Eenvoudige taal: korte zinnen, gewone woorden. Elke dia heeft een plaatje
// (`beeld`, getekend in Rondleiding.tsx) en eventueel een knop naar de pagina.

export type DiaBeeld =
  | "reis"
  | "menu"
  | "uitleg"
  | "figuren"
  | "editor"
  | "onderdelen"
  | "beeldbank"
  | "test"
  | "klanten"
  | "website"
  | "veilig"
  | "klaar";

export interface Dia {
  kicker: string;
  titel: string;
  tekst: string;
  punten: readonly string[];
  beeld: DiaBeeld;
  /** Knop naar de pagina waar dit gebeurt. */
  link?: { href: string; label: string };
}

export const DIAS: readonly Dia[] = [
  {
    kicker: "Welkom",
    titel: "Zo werkt jouw systeem",
    tekst: "Een klant krijgt in vier stappen een persoonlijk kledingadvies. Alles regel jij vanuit dit beheer.",
    punten: [
      "De klant koopt de test op je website.",
      "Ze vult haar maten in en ziet welk figuur ze heeft.",
      "Ze krijgt haar advies als PDF in haar mail.",
    ],
    beeld: "reis",
  },
  {
    kicker: "Het menu",
    titel: "Alles staat links in het menu",
    tekst: "Het menu is verdeeld in vier stukken. Klik op een stuk en de pagina's eronder klappen open.",
    punten: [
      "Klanten: wie er kocht, berichten en afspraken.",
      "Kledingadvies: de adviezen, figuren en plaatjes.",
      "Website en nieuwsbrief: je pagina's, blog en mails.",
      "Onderaan: instellingen en je wachtwoord.",
    ],
    beeld: "menu",
  },
  {
    kicker: "Hulp",
    titel: "Overal een vraagteken",
    tekst: "Twijfel je wat iets doet? Beweeg met je muis over het vraagteken, of klik erop.",
    punten: [
      "Bovenaan elke pagina: 'Uitleg bij deze pagina'.",
      "Bij elk vak en elke knop: een rond vraagteken.",
      "Ook de menu-items laten uitleg zien als je erover beweegt.",
    ],
    beeld: "uitleg",
  },
  {
    kicker: "Kledingadvies",
    titel: "Figuren en hun 12 adviezen",
    tekst: "Elk figuur, zoals de zandloper, heeft 12 adviezen. Eén voor elke lengte en maat.",
    punten: [
      "3 lengtes: kort, gemiddeld en lang.",
      "4 maten: tenger, gemiddeld, vol en plus size.",
      "Op de figuurpagina zie je hoe ver elk advies al is.",
    ],
    beeld: "figuren",
    link: { href: "/admin/lichaamstypes", label: "Naar de figuren" },
  },
  {
    kicker: "Kledingadvies",
    titel: "Een advies aanpassen",
    tekst: "Open een advies. Links verander je de tekst en de plaatjes, rechts zie je meteen de PDF.",
    punten: [
      "Klik in een stukje tekst: de PDF springt naar die plek.",
      "Klik op 'Opslaan' bij elk stukje dat je verandert.",
      "Met 'Groot bekijken' zie je de PDF over het hele scherm.",
    ],
    beeld: "editor",
    link: { href: "/admin/types", label: "Naar de adviezen" },
  },
  {
    kicker: "Kledingadvies",
    titel: "Eén tekst in veel adviezen tegelijk",
    tekst: "Staat dezelfde tekst in veel adviezen? Dan pas je hem in één keer overal aan.",
    punten: [
      "Kies een onderdeel, bijvoorbeeld 'Broeken'.",
      "Je ziet welke adviezen dezelfde tekst hebben.",
      "Verander hem één keer: alle adviezen veranderen mee.",
    ],
    beeld: "onderdelen",
    link: { href: "/admin/types/velden", label: "Naar teksten per onderdeel" },
  },
  {
    kicker: "Kledingadvies",
    titel: "De beeldbank",
    tekst: "Alle plaatjes uit de adviezen staan hier één keer. Verander je een plaatje, dan verandert het overal.",
    punten: [
      "Klik op een plaatje om de naam of het plaatje te veranderen.",
      "Niet mooi geworden? Zet de vorige versie terug.",
      "Welk plaatje in een advies staat, kies je in dat advies.",
    ],
    beeld: "beeldbank",
    link: { href: "/admin/beeldbank", label: "Naar de beeldbank" },
  },
  {
    kicker: "De test",
    titel: "Hoe de test een figuur kiest",
    tekst: "De klant meet zichzelf op. De rekentool rekent daarmee uit welk figuur ze heeft.",
    punten: [
      "Bij de meetinstructies zet je foto's van hoe je meet.",
      "In de rekentool kun je maten uitproberen.",
      "Verander je de rekentool, dan geldt dat voor nieuwe klanten.",
    ],
    beeld: "test",
    link: { href: "/admin/rekentool", label: "Naar de rekentool" },
  },
  {
    kicker: "Klanten",
    titel: "Je klanten op één plek",
    tekst: "Alles van je klanten vind je onder 'Klanten' in het menu.",
    punten: [
      "Relaties: iedereen die kocht of contact zocht.",
      "Afspraken: je agenda.",
      "Verkoop: bestellingen, kortingscodes en cadeaubonnen.",
    ],
    beeld: "klanten",
    link: { href: "/admin/adresboek", label: "Naar je klanten" },
  },
  {
    kicker: "Website en nieuwsbrief",
    titel: "Je website en nieuwsbrief",
    tekst: "Je pagina's, je blog en je nieuwsbrief maak je ook hier.",
    punten: [
      "Pagina's en blog: kijk eerst hoe het eruitziet, zet het dan online.",
      "Teksten: alle vaste zinnen van je site en je mails.",
      "Nieuwsbrief: stuur hem eerst naar jezelf om te kijken.",
    ],
    beeld: "website",
    link: { href: "/admin/paginas", label: "Naar je website" },
  },
  {
    kicker: "Rustig werken",
    titel: "Je kunt bijna alles terugdraaien",
    tekst: "Probeer gerust dingen uit. Er gaat niet snel iets kwijt.",
    punten: [
      "Plaatjes: zet de vorige versie terug.",
      "Pagina's en blog: alles gaat eerst naar de prullenbak.",
      "Adviezen die al verstuurd zijn, veranderen nooit meer.",
    ],
    beeld: "veilig",
  },
  {
    kicker: "Klaar",
    titel: "Je bent klaar om te beginnen",
    tekst: "Begin bij de adviezen. Twijfel je ergens? Kijk bij het vraagteken.",
    punten: [
      "Deze rondleiding staat altijd in het menu onder 'Overzicht'.",
      "Gebruik ← en → op je toetsenbord om te bladeren.",
    ],
    beeld: "klaar",
    link: { href: "/admin/types", label: "Begin met de adviezen" },
  },
];
