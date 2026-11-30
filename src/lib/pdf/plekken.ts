// Waar elk veld van een hand-out in de PDF staat (puur; ook in de browser
// gebruikt). Volgt de schematische paginaproef en src/lib/pdf/document.tsx:
// pas beide samen aan. De vakken zijn fracties van een A4 (x, y, breedte, hoogte).

export interface PdfVak {
  /** Het veld dat in dit vak staat; leeg = vaste vormgeving (logo, titel, voetregel). */
  veld?: string;
  x: number;
  y: number;
  b: number;
  h: number;
  /** Fotovak (anders tekst). */
  foto?: boolean;
}

export interface PdfPagina {
  sleutel: string;
  /** Paginanummer in de proef (zonder optionele introductiepagina). */
  nummer: number;
  titel: string;
  vakken: PdfVak[];
}

const TITEL: PdfVak = { x: 0.08, y: 0.07, b: 0.84, h: 0.06 };
const VOET: PdfVak = { x: 0.08, y: 0.94, b: 0.84, h: 0.02 };
const metSub = (veld: string): PdfVak => ({ veld, x: 0.08, y: 0.07, b: 0.84, h: 0.08 });

export const PDF_PAGINAS: PdfPagina[] = [
  {
    sleutel: "voorpagina",
    nummer: 1,
    titel: "Voorpagina",
    vakken: [
      { x: 0.08, y: 0.04, b: 0.26, h: 0.08 },
      { x: 0.08, y: 0.0, b: 0.12, h: 1, foto: false },
      { x: 0.28, y: 0.33, b: 0.28, h: 0.06 },
      { veld: "profiel", x: 0.28, y: 0.41, b: 0.28, h: 0.05 },
      { veld: "voorpagina_beeld", x: 0.6, y: 0.19, b: 0.33, h: 0.5, foto: true },
    ],
  },
  {
    sleutel: "figuur",
    nummer: 2,
    titel: "Het figuur (bijv. De Appel)",
    vakken: [
      metSub("figuur_subtitel"),
      { veld: "silhouet", x: 0.08, y: 0.18, b: 0.25, h: 0.27, foto: true },
      { veld: "kenmerken", x: 0.08, y: 0.47, b: 0.25, h: 0.17 },
      { veld: "silhouet", x: 0.37, y: 0.18, b: 0.55, h: 0.09 },
      { veld: "kledingplan", x: 0.37, y: 0.29, b: 0.55, h: 0.1 },
      { veld: "schouders", x: 0.37, y: 0.41, b: 0.55, h: 0.08 },
      { veld: "bovenlichaam", x: 0.37, y: 0.51, b: 0.55, h: 0.12 },
      { veld: "taille", x: 0.37, y: 0.65, b: 0.55, h: 0.08 },
      { veld: "onderlichaam", x: 0.37, y: 0.75, b: 0.55, h: 0.08 },
      VOET,
    ],
  },
  {
    sleutel: "kleuren",
    nummer: 3,
    titel: "Kleuren en accessoires",
    vakken: [
      TITEL,
      { veld: "kleuren", x: 0.08, y: 0.16, b: 0.84, h: 0.22 },
      { veld: "sjaals", x: 0.08, y: 0.4, b: 0.84, h: 0.15 },
      { veld: "sieraden", x: 0.08, y: 0.57, b: 0.84, h: 0.07 },
      { veld: "riemen", x: 0.08, y: 0.66, b: 0.84, h: 0.08 },
      VOET,
    ],
  },
  {
    sleutel: "schoenenTassen",
    nummer: 4,
    titel: "Schoenen en tassen",
    vakken: [
      TITEL,
      { veld: "schoenen_tassen_beeld", x: 0.08, y: 0.16, b: 0.84, h: 0.3, foto: true },
      { veld: "schoenen", x: 0.08, y: 0.49, b: 0.4, h: 0.19 },
      { veld: "tassen", x: 0.52, y: 0.49, b: 0.4, h: 0.19 },
      VOET,
    ],
  },
  {
    sleutel: "broeken",
    nummer: 5,
    titel: "Broeken",
    vakken: [
      metSub("broeken_subtitel"),
      { veld: "broeken", x: 0.08, y: 0.18, b: 0.84, h: 0.27 },
      { veld: "broeken_beeld1", x: 0.08, y: 0.48, b: 0.4, h: 0.38, foto: true },
      { veld: "broeken_beeld2", x: 0.52, y: 0.48, b: 0.4, h: 0.38, foto: true },
      VOET,
    ],
  },
  {
    sleutel: "rokken",
    nummer: 6,
    titel: "Rokken",
    vakken: [
      metSub("rokken_subtitel"),
      { veld: "rokken", x: 0.08, y: 0.18, b: 0.84, h: 0.26 },
      { veld: "rokken_doen", x: 0.08, y: 0.46, b: 0.4, h: 0.18 },
      { veld: "rokken_vermijden", x: 0.52, y: 0.46, b: 0.4, h: 0.18 },
      VOET,
    ],
  },
  {
    sleutel: "rokkenBeeld",
    nummer: 7,
    titel: "Rokken in beeld",
    vakken: [
      TITEL,
      { veld: "rokken_beeld1", x: 0.08, y: 0.16, b: 0.84, h: 0.35, foto: true },
      { veld: "rokken_beeld2", x: 0.08, y: 0.54, b: 0.84, h: 0.35, foto: true },
      VOET,
    ],
  },
  {
    sleutel: "tops",
    nummer: 8,
    titel: "Tops",
    vakken: [
      metSub("tops_subtitel"),
      { veld: "tops", x: 0.08, y: 0.18, b: 0.84, h: 0.36 },
      { veld: "tops_tip", x: 0.08, y: 0.56, b: 0.84, h: 0.13 },
      VOET,
    ],
  },
  {
    sleutel: "topsBeeld",
    nummer: 9,
    titel: "Tops in beeld",
    vakken: [
      TITEL,
      { veld: "tops_beeld1", x: 0.08, y: 0.16, b: 0.84, h: 0.35, foto: true },
      { veld: "tops_beeld2", x: 0.08, y: 0.54, b: 0.84, h: 0.35, foto: true },
      VOET,
    ],
  },
  {
    sleutel: "jasjes",
    nummer: 10,
    titel: "Jasjes en mantels",
    vakken: [
      metSub("jasjes_subtitel"),
      { veld: "jasjes", x: 0.08, y: 0.18, b: 0.84, h: 0.32 },
      { veld: "jasjes_tip", x: 0.08, y: 0.52, b: 0.84, h: 0.14 },
      VOET,
    ],
  },
  {
    sleutel: "jasjesBeeld",
    nummer: 11,
    titel: "Jasjes en mantels in beeld",
    vakken: [
      TITEL,
      { veld: "jasjes_beeld1", x: 0.08, y: 0.17, b: 0.4, h: 0.58, foto: true },
      { veld: "jasjes_beeld2", x: 0.52, y: 0.17, b: 0.4, h: 0.58, foto: true },
      VOET,
    ],
  },
  {
    sleutel: "jurken",
    nummer: 12,
    titel: "Jurken",
    vakken: [
      metSub("jurken_subtitel"),
      { veld: "jurken", x: 0.08, y: 0.18, b: 0.84, h: 0.11 },
      { veld: "jurken_model1", x: 0.08, y: 0.31, b: 0.84, h: 0.14 },
      { veld: "jurken_model2", x: 0.08, y: 0.47, b: 0.84, h: 0.12 },
      { veld: "jurken_model3", x: 0.08, y: 0.61, b: 0.84, h: 0.17 },
      VOET,
    ],
  },
  {
    sleutel: "jurkenBeeld",
    nummer: 13,
    titel: "Jurken in beeld",
    vakken: [TITEL, { veld: "jurken_beeld", x: 0.08, y: 0.17, b: 0.84, h: 0.58, foto: true }, VOET],
  },
];

/** Velden waarvan de kop (bijv. "Je kledingplan") boven de tekst in de PDF staat. */
export const KOP_IN_PDF: ReadonlySet<string> = new Set([
  "kenmerken",
  "kledingplan",
  "schouders",
  "bovenlichaam",
  "taille",
  "onderlichaam",
  "kleuren",
  "sjaals",
  "sieraden",
  "riemen",
  "schoenen",
  "tassen",
]);

/** Korte omschrijving van de plek per veld, voor in de editor. */
const OMSCHRIJVING: Record<string, string> = {
  profiel: "onder de titel, links naast de foto",
  voorpagina_beeld: "de grote foto rechts",
  figuur_subtitel: "onder de titel van de pagina",
  silhouet: "de figuurillustratie links; de tekst rechts bovenaan, onder de aanhef",
  kenmerken: "linkerkolom, onder de figuurillustratie",
  kledingplan: "rechterkolom, na de introductie",
  schouders: "rechterkolom",
  bovenlichaam: "rechterkolom",
  taille: "rechterkolom",
  onderlichaam: "rechterkolom, onderaan",
  kleuren: "bovenaan, over de hele breedte",
  sjaals: "onder de kleuren",
  sieraden: "onder de sjaals (alleen als ingevuld)",
  riemen: "onderaan",
  schoenen_tassen_beeld: "de foto bovenaan, over de hele breedte",
  schoenen: "linkerkolom onder de foto",
  tassen: "rechterkolom onder de foto",
  broeken_subtitel: "onder de titel van de pagina",
  broeken: "de tekst onder de titel",
  broeken_beeld1: "fotovak linksonder",
  broeken_beeld2: "fotovak rechtsonder",
  rokken_subtitel: "onder de titel van de pagina",
  rokken: "de tekst onder de titel",
  rokken_doen: "tipvak links onder de tekst",
  rokken_vermijden: "tipvak rechts onder de tekst",
  rokken_beeld1: "bovenste fotovak",
  rokken_beeld2: "onderste fotovak",
  tops_subtitel: "onder de titel van de pagina",
  tops: "de tekst onder de titel",
  tops_tip: "tipvak onder de tekst",
  tops_beeld1: "bovenste fotovak",
  tops_beeld2: "onderste fotovak",
  jasjes_subtitel: "onder de titel van de pagina",
  jasjes: "de tekst onder de titel",
  jasjes_tip: "tipvak onder de tekst",
  jasjes_beeld1: "fotovak links",
  jasjes_beeld2: "fotovak rechts",
  jurken_subtitel: "onder de titel van de pagina",
  jurken: "de eerste tekst onder de titel",
  jurken_model1: "tweede tekstblok",
  jurken_model2: "derde tekstblok",
  jurken_model3: "vierde tekstblok",
  jurken_beeld: "de grote foto, over de hele breedte",
};

/** Plek van een veld in de PDF: de pagina en een omschrijving; null bij een eigen sectie. */
export function plekVan(veld: string | null): { pagina: PdfPagina; omschrijving: string } | null {
  if (!veld) return null;
  const pagina = PDF_PAGINAS.find((p) => p.vakken.some((v) => v.veld === veld));
  return pagina ? { pagina, omschrijving: OMSCHRIJVING[veld] ?? "" } : null;
}
