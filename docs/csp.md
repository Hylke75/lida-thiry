# Content-Security-Policy (CSP)

De site stuurt een volledige CSP mee als **`Content-Security-Policy-Report-Only`**.
De browser blokkeert daarmee nog niets, maar meldt wat hij zou blokkeren: in de
console én aan ons eigen endpoint `/api/csp-rapport`, zodat de meldingen in
**Beheer → Fouten** (bron "CSP") en in het dagelijkse foutenoverzicht staan. Zo zien
we eerst of de regels kloppen voordat ze iets kunnen breken.

- De regels staan in `src/lib/csp.ts` (met uitleg per richtlijn); `next.config.ts`
  zet ze op elke pagina.
- Het Supabase-adres (https voor API en opslag, wss voor realtime) komt uit
  `NEXT_PUBLIC_SUPABASE_URL` tijdens de build.
- De bestaande, **afgedwongen** `Content-Security-Policy: frame-ancestors 'self'`
  (tegen clickjacking) blijft daarnaast gewoon staan.
- Geen nonces: dat zou elke pagina dynamisch maken. Daarom staat er
  `'unsafe-inline'` bij `script-src` (Next.js zet zelf inline scripts in de HTML).

## Overtredingen verzamelen (`/api/csp-rapport`)

- De CSP bevat `report-uri /api/csp-rapport` (Firefox en oudere browsers) en
  `report-to csp`; de header `Reporting-Endpoints: csp="/api/csp-rapport"` koppelt
  die naam aan het endpoint (Chrome, Edge, Safari). Browsers die `report-to` kennen,
  negeren `report-uri`. Alles staat in `src/lib/csp.ts` en `next.config.ts`.
- Het endpoint (`src/app/api/csp-rapport/route.ts`, regels in
  `src/lib/fouten/csp-rapport.ts`) accepteert `application/csp-report` en
  `application/reports+json` (en `application/json`), hooguit 64 KB, en verwerkt
  hooguit 10 verschillende meldingen per verzoek.
- Limieten (bestaande rate limiter): 30 verzoeken per 10 minuten per IP-adres en
  600 per uur in totaal; daarboven `429`.
- Ruis valt weg: meldingen van browserextensies en interne browserpagina's, en
  meldingen over pagina's op een andere host.
- Elke melding wordt een vaste zin, bijv.
  `CSP-overtreding: script-src-elem blokkeert https://cdn.voorbeeld.nl (alleen gemeld)`.
  Van het geblokkeerde adres bewaren we alleen de origin (geen pad of querystring),
  van de pagina alleen het pad. Zo komen herhalingen op één rij (met een teller).
- Er gaat **geen losse mail** per CSP-melding uit (ook niet de eerste keer); ze staan
  in het dagelijkse foutenoverzicht. Pas bij 10/100/1000 keer volgt de gewone
  drempelmail.
- Het antwoord is altijd leeg (`204`, of `413`/`415`/`429`): de invoer wordt nooit
  teruggestuurd.
- Open CSP-meldingen die 90 dagen niet meer zijn gezien, worden automatisch
  opgeruimd (dagelijks, met het foutenoverzicht).

Bekijken: **Beheer → Fouten**, filter "Bron: CSP (beveiligingsregels)". Bij een
melding staan de richtlijn, het geblokkeerde adres, de pagina, het bronbestand en de
browser.

## Overtredingen nalopen in de browser

1. Open de site (productie of een preview) in Chrome, Edge of Firefox.
2. Open de ontwikkelaarstools (F12 of Cmd+Option+I) → tab **Console**.
3. Laad de pagina opnieuw en klik de belangrijke stromen door: home, blog, test
   bestellen en afrekenen (tot Mollie), de test zelf, Mijn advies, inloggen in het
   beheer, media uploaden, nieuwsbriefeditor (voorbeeld), PDF-voorbeelden.
4. Zoek naar meldingen als
   `[Report Only] Refused to load the script 'https://…' because it violates the following Content Security Policy directive: "script-src …"`.
   Filter eventueel op `Report Only` of `Content Security Policy`.
5. Per melding (ook die in Beheer → Fouten): is de bron legitiem (bijv. een nieuwe dienst)? Voeg de host dan toe
   aan de juiste richtlijn in `src/lib/csp.ts`. Onbekende bron (bijv. een
   browserextensie, `chrome-extension://…`)? Negeren.

Controleer ook in de tab **Network** → een pagina → **Headers** dat de header
`content-security-policy-report-only` er staat met het juiste Supabase-adres.

## Later afdwingen

Als een paar weken lang geen echte overtredingen meer verschijnen:

1. Zet in `next.config.ts` de sleutel `Content-Security-Policy-Report-Only` om naar
   `Content-Security-Policy`, en haal de losse regel
   `Content-Security-Policy: frame-ancestors 'self'` weg (de volledige CSP bevat
   `frame-ancestors 'self'` al; twee CSP-headers gelden allebei tegelijk).
2. Eerst op een preview uitproberen en de stromen hierboven opnieuw doorlopen,
   met de console open: nu worden overtredingen echt **geblokkeerd**.
3. Overweeg daarna `upgrade-insecure-requests` toe te voegen (werkt alleen in een
   afgedwongen CSP).
4. Na het afdwingen blijven de meldingen binnenkomen (zonder "(alleen gemeld)" in de
   tekst): dan gaat het om echt geblokkeerde inhoud.
