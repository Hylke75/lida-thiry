import type { NextConfig } from "next";
import { opslagPatroon } from "./src/lib/media/afbeelding";
import { cspWaarde, rapportEindpunten } from "./src/lib/csp";
import { CSP_RAPPORT_GROEP, CSP_RAPPORT_PAD } from "./src/lib/fouten/csp-rapport";

// Beeldoptimalisatie (next/image): alleen openbare bestanden uit de opslag van
// ons eigen Supabase-project (afgeleid van NEXT_PUBLIC_SUPABASE_URL tijdens de
// build) en eigen paden. Andere adressen tonen we als gewone <img> (zie
// src/components/Afbeelding.tsx), zodat de optimalisatie niet te misbruiken is.
const opslag = opslagPatroon(process.env.NEXT_PUBLIC_SUPABASE_URL);

// Lettertypen van de huisstijl (src/lib/pdf/fonts, SIL OFL). Ze worden met
// fs gelezen vanaf process.cwd() (src/lib/pdf/huisstijl.tsx, app/opengraph-image.tsx),
// dus de bestandstracering ziet ze niet vanzelf: meegeven aan elke functie die
// een PDF of de deelafbeelding maakt. PDF's ontstaan in API-routes (testlink,
// Mollie-webhook, onderhoud) en in serveracties en routes van het beheer.
// Hetzelfde geldt voor de vaste beelden van de PDF's (src/lib/pdf/beelden).
const LETTERTYPEN = ["./src/lib/pdf/fonts/**/*", "./src/lib/pdf/beelden/**/*"];

// Beveiligingskoppen voor elk antwoord: de site (en vooral het beheer) mag niet
// in een iframe op een andere site staan (clickjacking); eigen iframes, zoals de
// PDF-voorbeelden in het beheer, blijven werken. nosniff: de browser houdt zich
// aan het opgegeven Content-Type.
//
// Daarnaast een volledige CSP in report-only: de browser meldt in de console wat
// hij zou blokkeren, maar blokkeert (nog) niets. Hosts (Supabase) komen uit
// NEXT_PUBLIC_SUPABASE_URL, net als bij de beelden. Overtredingen gaan ook naar
// /api/csp-rapport (report-uri en report-to via Reporting-Endpoints) en komen zo in
// Beheer → Fouten. Zie src/lib/csp.ts en docs/csp.md.
// De afgedwongen frame-ancestors hierboven blijft staan tot de volledige CSP afdwingt.
const CSP_RAPPORT = { pad: CSP_RAPPORT_PAD, groep: CSP_RAPPORT_GROEP };
const BEVEILIGINGSKOPPEN = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  {
    key: "Content-Security-Policy-Report-Only",
    value: cspWaarde({
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      dev: process.env.NODE_ENV === "development",
      rapport: CSP_RAPPORT,
    }),
  },
  { key: "Reporting-Endpoints", value: rapportEindpunten(CSP_RAPPORT) },
  { key: "X-Content-Type-Options", value: "nosniff" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: BEVEILIGINGSKOPPEN }];
  },
  outputFileTracingIncludes: {
    "/api/**": LETTERTYPEN,
    "/admin/**": LETTERTYPEN,
    "/opengraph-image": LETTERTYPEN,
  },
  images: {
    remotePatterns: opslag ? [opslag] : [],
    // WebP: goed ondersteund en snel te maken. (AVIF is kleiner maar kost veel
    // meer rekentijd per beeld; voor deze site niet de moeite.)
    formats: ["image/webp"],
    // Breedtes voor schermvullende beelden (telefoon → groot scherm) en voor
    // kleinere beelden met `sizes` (kaarten, logo, miniaturen).
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [96, 128, 160, 256, 320, 384],
    qualities: [75],
    // Geüploade bestanden krijgen een uniek adres (uuid) en veranderen niet: lang bewaren.
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
};

export default nextConfig;
