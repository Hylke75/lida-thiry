# Content-Security-Policy (CSP)

De site stuurt een volledige CSP mee als **`Content-Security-Policy-Report-Only`**.
De browser blokkeert daarmee nog niets, maar meldt in de console wat hij zou
blokkeren. Zo zien we eerst of de regels kloppen voordat ze iets kunnen breken.

- De regels staan in `src/lib/csp.ts` (met uitleg per richtlijn); `next.config.ts`
  zet ze op elke pagina.
- Het Supabase-adres (https voor API en opslag, wss voor realtime) komt uit
  `NEXT_PUBLIC_SUPABASE_URL` tijdens de build.
- De bestaande, **afgedwongen** `Content-Security-Policy: frame-ancestors 'self'`
  (tegen clickjacking) blijft daarnaast gewoon staan.
- Geen nonces: dat zou elke pagina dynamisch maken. Daarom staat er
  `'unsafe-inline'` bij `script-src` (Next.js zet zelf inline scripts in de HTML).

## Overtredingen bekijken

1. Open de site (productie of een preview) in Chrome, Edge of Firefox.
2. Open de ontwikkelaarstools (F12 of Cmd+Option+I) → tab **Console**.
3. Laad de pagina opnieuw en klik de belangrijke stromen door: home, blog, test
   bestellen en afrekenen (tot Mollie), de test zelf, Mijn advies, inloggen in het
   beheer, media uploaden, nieuwsbriefeditor (voorbeeld), PDF-voorbeelden.
4. Zoek naar meldingen als
   `[Report Only] Refused to load the script 'https://…' because it violates the following Content Security Policy directive: "script-src …"`.
   Filter eventueel op `Report Only` of `Content Security Policy`.
5. Per melding: is de bron legitiem (bijv. een nieuwe dienst)? Voeg de host dan toe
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

Wil je overtredingen centraal verzamelen in plaats van in de console: voeg een
`report-to`/`report-uri` toe met een eigen endpoint. Dat is nu bewust niet gedaan
(veel ruis van extensies).
