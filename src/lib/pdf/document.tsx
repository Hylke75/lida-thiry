import path from "node:path";
import { blokken, inlineDelen, zonderOpmaak, type Blok } from "./opmaak";
import { Document, Page, View, Text, Image, StyleSheet } from "@react-pdf/renderer";
import type { Style } from "@react-pdf/types";
import type { ReactNode } from "react";
import { BEDRIJFSNAAM_STANDAARD } from "@/lib/site";
import { ARIAL, MERK_STANDAARD, SANS, type Merk } from "./huisstijl";
import { standaardWaarden, vulIn } from "@/lib/inhoud/schema";
import {
  PDF_ADVIES_INTRO,
  PDF_ADVIES_PAGINAS,
  PDF_ADVIES_SLOT,
  PDF_ADVIES_VOORPAGINA,
  type AdviesPdfTeksten,
} from "@/lib/inhoud/groepen/pdf-advies";

interface PdfBeeld {
  /** Data-URI van het beeld. */
  src: string;
  bijschrift?: string | null;
  /** Breedte / hoogte van het beeld; vanaf BREED_VANAF over de hele breedte (zoals Lida's stroken). */
  verhouding?: number | null;
}

export interface PdfSectie {
  kop: string;
  tekst: string;
  /** Vast onderdeel uit het adviesdocument (bijv. "silhouet"); bepaalt kleine verschillen in de opmaak. */
  soort?: string | null;
  beelden?: PdfBeeld[];
}

export interface AdviesPdfProps {
  klantnaam: string;
  /** Datum van het advies, bijv. "7 oktober 2026" (niet meer op de pagina's; Lida's hand-outs tonen geen datum). */
  datum: string;
  sleutel: string;
  titel: string;
  secties: PdfSectie[];
  /** Het silhouet (onder de silhouettekening), bijv. letter "A" en naam "Peer / driehoek". */
  silhouet?: { letter: string; naam: string; alias?: string | null } | null;
  /** Bedrijfsnaam bovenaan de pagina's (standaard: zoals op de website). */
  merk?: Merk;
  /** Beheerbare teksten (Beheer → Teksten → PDF-advies); standaard de standaardteksten. */
  teksten?: AdviesPdfTeksten;
}

/** De standaardteksten van de advies-PDF (zonder database, bijv. in tests). */
export function standaardAdviesPdfTeksten(): AdviesPdfTeksten {
  return {
    voorpagina: standaardWaarden(PDF_ADVIES_VOORPAGINA),
    paginas: standaardWaarden(PDF_ADVIES_PAGINAS),
    intro: standaardWaarden(PDF_ADVIES_INTRO),
    slot: standaardWaarden(PDF_ADVIES_SLOT),
  };
}

// Vormgeving naar Lida's eigen online stijladvies (Pages-document): een voorpagina
// met de groene baan, het logo en de roze krullen; daarna Arial op wit, met de
// beelden in een smalle kolom links naast de tekst en tips in roze cursief.
const kleur = {
  tekst: "#000000",
  grijs: "#7A7A7A",
  lime: "#B3DB18",
  olijf: "#94AD1B",
  magenta: "#CE026E",
  tip: "#FF4F79",
  doen: "#0433FF",
};

/** De voorpagina zonder titel (baan, logo en krullen), zoals in het origineel. */
const VOORPAGINA = path.join(process.cwd(), "src", "lib", "pdf", "beelden", "advies-voorpagina.png");

const A4 = { breedte: 595.28, hoogte: 841.89 };
const LINKS = 56;
const RECHTS = 56;
/** Breedte van de inhoud. */
const BREEDTE = A4.breedte - LINKS - RECHTS;
/** Ruimte tussen twee kolommen of vakken naast elkaar. */
const TUSSEN = 18;
/** Halve breedte (twee vakken naast elkaar). */
const HALF = (BREEDTE - TUSSEN) / 2;
/** Linkerkolom op de figuurpagina (illustratie en kenmerken). */
const FIGUURKOLOM = 150;

const styles = StyleSheet.create({
  page: {
    paddingTop: 56,
    paddingBottom: 72,
    paddingLeft: LINKS,
    paddingRight: RECHTS,
    fontFamily: ARIAL,
    fontSize: 10,
    lineHeight: 1.2,
    color: kleur.tekst,
    backgroundColor: "#FFFFFF",
  },
  voorpagina: { padding: 0, backgroundColor: "#FFFFFF" },
  voorpaginaBeeld: { position: "absolute", top: 0, left: 0, width: A4.breedte, height: A4.hoogte - 1 },
  voorpaginaTitel: {
    fontFamily: ARIAL,
    fontWeight: 700,
    fontStyle: "italic",
    fontSize: 16,
    color: kleur.olijf,
    textTransform: "uppercase",
  },
  // Voetregel links en rechts, los geplaatst (geen rij met paginanummers; daar liep react-pdf op vast).
  voetLinks: { position: "absolute", top: 800, left: LINKS, fontFamily: SANS, fontSize: 8.5, color: kleur.grijs },
  voetRechts: {
    position: "absolute",
    top: 800,
    left: LINKS,
    right: RECHTS,
    textAlign: "right",
    fontFamily: SANS,
    fontSize: 8.5,
    color: kleur.grijs,
  },
  aanhef: { marginBottom: 8 },
  bijschrift: { fontStyle: "italic", fontSize: 8.5, marginTop: 4, textAlign: "center" },
  para: { marginBottom: 6 },
  bullet: { flexDirection: "row", marginBottom: 1 },
  bulletTeken: { width: 18, paddingLeft: 4 },
  // Opbouw volgens de schematische paginaproef.
  paginaTitel: { marginBottom: 18 },
  paginaTitelTekst: { fontWeight: 700, fontSize: 18, lineHeight: 1.2 },
  titelStreep: { width: 44, height: 3, backgroundColor: kleur.lime, marginTop: 6 },
  subtitel: { fontStyle: "italic", fontSize: 11, color: kleur.grijs, marginTop: 8 },
  tekstVak: { marginBottom: 14 },
  vakKop: { fontWeight: 700, marginBottom: 3 },
  tipVak: { borderWidth: 1, borderColor: kleur.tip, borderRadius: 3, paddingVertical: 9, paddingHorizontal: 12, marginTop: 6, marginBottom: 12 },
  tipTitel: { fontWeight: 700, color: kleur.tip, marginBottom: 4 },
  // Ruimte boven (niet onder) een fotovak: een marge onderaan liep anders door
  // naar een lege extra pagina als het vak precies onderaan de pagina eindigt.
  fotoVak: { marginTop: 10, alignItems: "center" },
  fotoRij: { flexDirection: "row", justifyContent: "center", marginTop: 6 },
  fotoBijschrift: { fontStyle: "italic", fontSize: 9, color: kleur.grijs, textAlign: "center", marginTop: 2 },
  naastElkaar: { flexDirection: "row", justifyContent: "space-between", width: BREEDTE },
  figuurRij: { flexDirection: "row", justifyContent: "space-between", width: BREEDTE },
  illustratie: { marginBottom: 14, alignItems: "center" },
  omslagFoto: { position: "absolute", top: 160, right: RECHTS, width: 210, height: 420 },
  voorpaginaTekst: { position: "absolute", top: 283, left: 170 },
  voorpaginaProfiel: { fontSize: 13, marginTop: 10, color: kleur.tekst },
  // Optionele introductie- en slotpagina (Beheer → Teksten → PDF-advies).
  losTitel: { fontWeight: 700, fontSize: 16, marginBottom: 14, lineHeight: 1.2 },
  accent: { fontStyle: "italic", color: kleur.magenta },
  losKop: { fontWeight: 700, fontSize: 11, marginTop: 10, marginBottom: 4 },
  slotBlok: { marginBottom: 14 },
  slotOproep: { borderLeftWidth: 3, borderLeftColor: kleur.lime, paddingLeft: 12, marginTop: 4, marginBottom: 14 },
  disclaimer: { fontSize: 8, color: kleur.grijs, lineHeight: 1.4, marginTop: 10 },
});

/** Een titel met één woord tussen *sterretjes* als roze cursief accent. */
function TitelMetAccent({ tekst, style }: { tekst: string; style: Style }) {
  const delen = tekst.split(/\*([^*]+)\*/);
  return (
    <Text style={style}>
      {delen.map((d, i) =>
        i % 2 === 1 ? (
          <Text key={i} style={styles.accent}>
            {d}
          </Text>
        ) : (
          d || null
        ),
      )}
    </Text>
  );
}

/** Links uit een beheerbare tekst als leesbare tekst: "[tekst](https://x.nl)" → "tekst (x.nl)". */
function linksAlsTekst(tekst: string): string {
  return tekst.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t: string, url: string) => {
    const kaal = url.replace(/^(mailto:|tel:|https?:\/\/)/i, "").replace(/\/$/, "");
    return kaal && kaal !== t.trim() ? `${t} (${kaal})` : t;
  });
}

/**
 * Regel met opmaak als geneste Text-delen. In het advies staat **vet** onderstreept
 * (zoals "Met rechte pijp:" in Lida's adviezen); op de losse pagina's vet.
 */
function Opgemaakt({ tekst, onderstreept = false }: { tekst: string; onderstreept?: boolean }) {
  return (
    <>
      {inlineDelen(tekst).map((d, i) =>
        d.vet || d.cursief ? (
          <Text
            key={i}
            style={d.vet ? (onderstreept ? { textDecoration: "underline" } : { fontWeight: 700 }) : { fontStyle: "italic" }}
          >
            {d.tekst}
          </Text>
        ) : (
          d.tekst
        ),
      )}
    </>
  );
}

/** Tekstblokken (alinea's en opsommingen). */
function Blokken({ items, onderstreept = false, vet = false }: { items: Blok[]; onderstreept?: boolean; vet?: boolean }) {
  return (
    <>
      {items.map((b, j) =>
        b.type === "bullet" ? (
          <View key={j} style={styles.bullet} wrap={false}>
            <Text style={styles.bulletTeken}>•</Text>
            <Text style={{ flex: 1 }}>
              <Opgemaakt tekst={b.tekst} onderstreept={onderstreept} />
            </Text>
          </View>
        ) : (
          <Text key={j} style={vet ? [styles.para, { fontWeight: 700 }] : styles.para}>
            <Opgemaakt tekst={b.tekst} onderstreept={onderstreept} />
          </Text>
        ),
      )}
    </>
  );
}

/** Tekst met eenvoudige opmaak (## kop, - opsomming, **vet**) voor de introductie- en slotpagina. */
function OpmaakTekst({ tekst }: { tekst: string }) {
  // Tussenkoppen ("## …") splitsen de tekst; de stukken ertussen gaan door blokken().
  const stukken: { kop?: string; tekst: string }[] = [{ tekst: "" }];
  for (const regel of linksAlsTekst(tekst).split("\n")) {
    const kop = /^#{2,3}\s+(.+)$/.exec(regel.trim());
    if (kop) stukken.push({ kop: kop[1], tekst: "" });
    else stukken[stukken.length - 1].tekst += `${regel}\n`;
  }
  return (
    <>
      {stukken.map((st, i) => (
        <View key={i}>
          {st.kop ? (
            <Text style={styles.losKop} minPresenceAhead={40}>
              {zonderOpmaak(st.kop)}
            </Text>
          ) : null}
          <Blokken items={blokken(st.tekst)} />
        </View>
      ))}
    </>
  );
}

/** Een alinea die helemaal cursief is ("*Draag kousen …*"): een tip, links in roze. */
function isTip(b: Blok): boolean {
  if (b.type !== "para") return false;
  const delen = inlineDelen(b.tekst);
  return delen.length === 1 && delen[0].cursief;
}

const RIJ_TUSSEN = 12;
/**
 * Beelden in rijen, gecentreerd, alle beelden in een rij even hoog (hooguit
 * maxHoogte). Een nieuw beeld gaat naar de volgende rij als de rij anders lager
 * dan minHoogte zou worden. Beelden zonder verhouding zijn 2:3.
 */
export function beeldRijen(
  beelden: PdfBeeld[],
  breedte = BREEDTE,
  maxHoogte = 210,
  minHoogte = 150,
): { beelden: { beeld: PdfBeeld; breedte: number }[]; hoogte: number }[] {
  const r = (b: PdfBeeld) => (b.verhouding && b.verhouding > 0 ? b.verhouding : 2 / 3);
  const hoogteVan = (rij: PdfBeeld[]) =>
    Math.min(maxHoogte, (breedte - RIJ_TUSSEN * (rij.length - 1)) / rij.reduce((n, b) => n + r(b), 0));
  const rijen: PdfBeeld[][] = [];
  for (const b of beelden) {
    const laatste = rijen[rijen.length - 1];
    if (laatste && hoogteVan([...laatste, b]) >= minHoogte) laatste.push(b);
    else rijen.push([b]);
  }
  return rijen.map((rij) => {
    const hoogte = hoogteVan(rij);
    return { hoogte, beelden: rij.map((beeld) => ({ beeld, breedte: hoogte * r(beeld) })) };
  });
}

function Beeld({ beeld, stijl }: { beeld: PdfBeeld; stijl: Style }) {
  // react-pdf Image (geen HTML img); alt bestaat hier niet.
  // eslint-disable-next-line jsx-a11y/alt-text
  return <Image src={beeld.src} style={stijl} />;
}

/** Variabelen voor de titel van de figuurpagina. Bijnaam met hoofdletter, anders "O-silhouet". */
export function silhouetVariabelen(s: { letter: string; naam: string; alias?: string | null }) {
  const a = s.alias?.trim();
  return {
    letter: s.letter,
    silhouet: s.naam,
    alias: a ? a.charAt(0).toUpperCase() + a.slice(1) : `${s.letter}-silhouet`,
  };
}

/** Bestemming in de PDF per vast onderdeel ("veld-broeken"), voor het voorbeeld in het beheer. */
const ankerVan = (soort: string | null | undefined) => (soort ? `veld-${soort}` : undefined);

/** Onder elke pagina: links het type, rechts de bedrijfsnaam en het paginanummer. */
function Rand({ kop, voet }: { kop: string; voet: string }) {
  return (
    <>
      <Text style={styles.voetLinks} fixed>
        {voet}
      </Text>
      <Text
        style={styles.voetRechts}
        fixed
        render={({ pageNumber, totalPages }) => `${kop}${kop ? "   " : ""}${pageNumber} / ${totalPages}`}
      />
    </>
  );
}

/** Heeft een veld inhoud (tekst of beelden)? Lege velden komen niet in de PDF. */
export const heeftInhoud = (s: PdfSectie | undefined): s is PdfSectie =>
  Boolean(s && (s.tekst.trim() || (s.beelden?.length ?? 0) > 0));

/** Paginatitel met (optioneel) een subtitel, zoals in de paginaproef. */
function PaginaTitel({ titel, sub }: { titel: string; sub?: PdfSectie }) {
  return (
    <View style={styles.paginaTitel} id={sub?.soort ? ankerVan(sub.soort) : undefined} wrap={false}>
      <Text style={styles.paginaTitelTekst}>{titel}</Text>
      <View style={styles.titelStreep} />
      {sub && sub.tekst.trim() ? <Text style={styles.subtitel}>{zonderOpmaak(sub.tekst.trim())}</Text> : null}
    </View>
  );
}

/** Tipvak: een kader met een titel in roze (Tip, Doen, Liever vermijden). */
function TipVak({ titel, items, breedte = BREEDTE }: { titel: string; items: Blok[]; breedte?: number }) {
  return (
    <View style={[styles.tipVak, { width: breedte }]} wrap={false}>
      <Text style={styles.tipTitel}>{titel}</Text>
      <Blokken items={items} />
    </View>
  );
}

/** Fotovak: de beelden van een veld, gecentreerd in rijen, met het bijschrift eronder. */
function FotoVak({
  sectie,
  breedte = BREEDTE,
  maxHoogte = 260,
  minHoogte,
}: {
  sectie: PdfSectie;
  breedte?: number;
  maxHoogte?: number;
  /** Een beeld gaat naar een nieuwe rij als de rij anders lager wordt dan dit. */
  minHoogte?: number;
}) {
  const beelden = sectie.beelden ?? [];
  const bijschrift = sectie.tekst.trim();
  const rijen = beeldRijen(beelden, breedte, maxHoogte, minHoogte ?? Math.min(120, maxHoogte * 0.55));
  // Eén rij: het vak blijft heel (anders kon een lege rest op een extra pagina belanden).
  return (
    <View style={[styles.fotoVak, { width: breedte }]} id={ankerVan(sectie.soort)} wrap={rijen.length > 1}>
      {rijen.map((rij, r) => (
        <View key={r} style={[styles.fotoRij, { width: breedte }]} wrap={false}>
          {rij.beelden.map(({ beeld, breedte: b }, k) => (
            <View key={k} style={{ width: b, marginLeft: k ? RIJ_TUSSEN : 0, alignItems: "center" }}>
              <Beeld beeld={beeld} stijl={{ width: b, height: rij.hoogte, objectFit: "contain" }} />
              {beeld.bijschrift ? <Text style={[styles.bijschrift, { width: b }]}>{beeld.bijschrift}</Text> : null}
            </View>
          ))}
        </View>
      ))}
      {bijschrift ? <Text style={[styles.fotoBijschrift, { width: breedte }]}>{zonderOpmaak(bijschrift)}</Text> : null}
    </View>
  );
}

/** Splitst een tekst in gewone blokken en tips (alinea's die helemaal cursief zijn). */
export function tekstEnTips(tekst: string): { tekst: Blok[]; tips: Blok[] } {
  const alles = blokken(linksAlsTekst(tekst));
  return { tekst: alles.filter((b) => !isTip(b)), tips: alles.filter(isTip) };
}

/** Tekstvak: kop (optioneel), tekst, tips in een tipvak en eventuele beelden eronder. */
function TekstVak({
  sectie,
  kop = true,
  breedte = BREEDTE,
  tipTitel = "Tip",
}: {
  sectie: PdfSectie;
  kop?: boolean;
  breedte?: number;
  tipTitel?: string;
}) {
  const { tekst, tips } = tekstEnTips(sectie.tekst);
  return (
    <View style={[styles.tekstVak, { width: breedte }]} id={ankerVan(sectie.soort)}>
      {kop && sectie.kop.trim() ? (
        <Text style={styles.vakKop} minPresenceAhead={36}>
          {zonderOpmaak(sectie.kop)}
        </Text>
      ) : null}
      <Blokken items={tekst} onderstreept />
      {tips.length > 0 ? <TipVak titel={tipTitel} items={tips} breedte={breedte} /> : null}
      {(sectie.beelden?.length ?? 0) > 0 ? <FotoVak sectie={{ ...sectie, tekst: "" }} breedte={breedte} maxHoogte={180} /> : null}
    </View>
  );
}

/** Hoogte van de tekstruimte op een pagina (A4 min de marges boven en onder). */
const PAGINA_INHOUD = A4.hoogte - 56 - 72;
const REGEL = 12; // 10 pt × regelafstand 1,2
/** Gemiddelde tekenbreedte (Arial 10 pt), aan de ruime kant. */
const TEKEN = 5.1;

/** Geschatte hoogte van tekstblokken in een vak van `breedte` punten breed. */
function blokkenHoogte(items: Blok[], breedte: number): number {
  return items.reduce((h, b) => {
    const ruimte = b.type === "bullet" ? breedte - 18 : breedte;
    const regels = zonderOpmaak(b.tekst)
      .split("\n")
      .reduce((n, r) => n + Math.max(1, Math.ceil((r.length * TEKEN) / ruimte)), 0);
    return h + regels * REGEL + (b.type === "bullet" ? 1 : 6);
  }, 0);
}

/** Geschatte hoogte van de paginatitel (met subtitel) en een tekstvak zonder kop. */
function geschatteHoogte(titel: string, sub: PdfSectie | undefined, tekst: PdfSectie | undefined): number {
  let h = Math.ceil((titel.length * 9.5) / BREEDTE) * 21.6 + 9 + 18;
  if (sub?.tekst.trim()) h += 8 + Math.ceil((sub.tekst.trim().length * 5.6) / BREEDTE) * 13.2;
  if (tekst) {
    const { tekst: gewoon, tips } = tekstEnTips(tekst.tekst);
    h += blokkenHoogte(gewoon, BREEDTE) + 14;
    if (tips.length) h += 9 * 2 + 2 + REGEL + 4 + blokkenHoogte(tips, BREEDTE - 26) + 18;
  }
  return h;
}

/**
 * Hoogste beeldhoogte waarbij een rij foto's (met bijschriften) nog onder de
 * tekst op dezelfde pagina past; tussen `min` en `max`.
 */
function fotoHoogteOnder(bezet: number, fotos: (PdfSectie | undefined)[], max: number, min = 110): number {
  const bijschrift = fotos.some((s) => s?.beelden?.some((b) => b.bijschrift)) ? 15 : 0;
  const onder = fotos.some((s) => s?.tekst.trim()) ? 24 : 0;
  const vrij = PAGINA_INHOUD - bezet - 10 - 6 - bijschrift - onder - 12; // marges en wat speling
  return Math.max(min, Math.min(max, Math.floor(vrij)));
}

/** Twee vakken naast elkaar; is er maar één, dan over de hele breedte. */
function NaastElkaar({ links, rechts }: { links?: (b: number) => ReactNode; rechts?: (b: number) => ReactNode }) {
  if (links && rechts) {
    return (
      <View style={styles.naastElkaar}>
        <View style={{ width: HALF }}>{links(HALF)}</View>
        <View style={{ width: HALF }}>{rechts(HALF)}</View>
      </View>
    );
  }
  const een = links ?? rechts;
  return een ? <View>{een(BREEDTE)}</View> : null;
}

/** De vaste velden van de hand-out, per pagina van de schematische paginaproef. */
export const VELDEN_PER_PAGINA = {
  voorpagina: ["profiel", "voorpagina_beeld"],
  figuur: ["figuur_subtitel", "silhouet", "kenmerken", "kledingplan", "schouders", "bovenlichaam", "taille", "onderlichaam"],
  kleuren: ["kleuren", "sjaals", "sieraden", "riemen"],
  schoenenTassen: ["schoenen_tassen_beeld", "schoenen", "tassen"],
  broeken: ["broeken_subtitel", "broeken", "broeken_beeld1", "broeken_beeld2"],
  rokken: ["rokken_subtitel", "rokken", "rokken_doen", "rokken_vermijden"],
  rokkenBeeld: ["rokken_beeld1", "rokken_beeld2"],
  tops: ["tops_subtitel", "tops", "tops_tip"],
  topsBeeld: ["tops_beeld1", "tops_beeld2"],
  jasjes: ["jasjes_subtitel", "jasjes", "jasjes_tip"],
  jasjesBeeld: ["jasjes_beeld1", "jasjes_beeld2"],
  jurken: ["jurken_subtitel", "jurken", "jurken_model1", "jurken_model2", "jurken_model3"],
  jurkenBeeld: ["jurken_beeld"],
} as const;

const ALLE_VASTE = new Set<string>(Object.values(VELDEN_PER_PAGINA).flat());

/** De pagina's van de hand-out die inhoud hebben (lege pagina's vallen weg). */
export function paginasMetInhoud(secties: PdfSectie[]): (keyof typeof VELDEN_PER_PAGINA | "overig")[] {
  const per = new Map(secties.filter((s) => s.soort).map((s) => [s.soort!, s]));
  const uit = (Object.keys(VELDEN_PER_PAGINA) as (keyof typeof VELDEN_PER_PAGINA)[]).filter((p) =>
    // Het profiel alleen maakt geen voorpagina; die is er altijd (zie AdviesPdf).
    VELDEN_PER_PAGINA[p].some((v) => v !== "profiel" && heeftInhoud(per.get(v))),
  );
  const overig = secties.some((s) => (!s.soort || !ALLE_VASTE.has(s.soort)) && heeftInhoud(s));
  return overig ? [...uit, "overig"] : uit;
}

/** Een gewone pagina met de voetregel. */
function Pagina({ rand, children }: { rand: { kop: string; voet: string }; children: ReactNode }) {
  return (
    <Page size="A4" style={styles.page}>
      <Rand {...rand} />
      {children}
    </Page>
  );
}

export function AdviesPdf({
  klantnaam,
  sleutel,
  titel,
  secties,
  silhouet,
  merk = MERK_STANDAARD,
  teksten = standaardAdviesPdfTeksten(),
}: AdviesPdfProps) {
  const t = teksten.voorpagina;
  // Oudere aanroepen (zonder paginateksten) krijgen de standaard.
  const pt = teksten.paginas ?? standaardWaarden(PDF_ADVIES_PAGINAS);
  const bedrijfsnaam = merk.bedrijfsnaam?.trim() || BEDRIJFSNAAM_STANDAARD;
  const voornaam = klantnaam.trim().split(/\s+/)[0] ?? "";
  const rand = {
    kop: vulIn(t.koptekst, { bedrijf: bedrijfsnaam, type: sleutel, titel }),
    voet: vulIn(t.voettekst, { bedrijf: bedrijfsnaam, type: sleutel, titel }),
  };
  const metNaam = (tekst: string) => vulIn(tekst, { naam: klantnaam });
  const intro = teksten.intro;
  const toonIntro = intro.tekst.trim() !== "";
  const slot = teksten.slot;
  const slotBlokken = [slot.over, slot.contact].filter((b) => b.trim());
  const toonSlot = Boolean(slot.titel.trim() || slotBlokken.length || slot.oproep.trim() || slot.disclaimer.trim());

  const per = new Map(secties.filter((s) => s.soort).map((s) => [s.soort!, s]));
  const veld = (k: string) => {
    const s = per.get(k);
    return heeftInhoud(s) ? s : undefined;
  };
  const paginas = new Set(paginasMetInhoud(secties));
  const figuurTitel = silhouet ? vulIn(t.silhouet, silhouetVariabelen(silhouet)) : titel;
  const profiel = per.get("profiel")?.tekst.trim() ?? "";
  const omslag = per.get("voorpagina_beeld")?.beelden?.[0];
  const illustratie = per.get("silhouet")?.beelden?.[0];
  const overige = secties.filter((s) => (!s.soort || !ALLE_VASTE.has(s.soort)) && heeftInhoud(s));

  /** Tekstvakken van de gegeven velden onder elkaar. */
  const tekstVakken = (sleutels: readonly string[], kop = true) =>
    sleutels.map((k) => {
      const s = veld(k);
      return s ? <TekstVak tipTitel={pt.tip} key={k} sectie={s} kop={kop} /> : null;
    });
  /** Tipvak uit een tekstveld (opsomming of alinea's). */
  const tip = (k: string, titelTip: string) => {
    const s = veld(k);
    return s ? (b: number) => <TipVak titel={titelTip} items={blokken(linksAlsTekst(s.tekst))} breedte={b} /> : undefined;
  };
  const foto = (k: string, maxHoogte: number, minHoogte?: number) => {
    const s = veld(k);
    return s ? (b: number) => <FotoVak sectie={s} breedte={b} maxHoogte={maxHoogte} minHoogte={minHoogte} /> : undefined;
  };
  const aantalBeelden = (k: string) => veld(k)?.beelden?.length ?? 0;
  // Weinig beelden op een "in beeld"-pagina: liever onder elkaar en groot dan klein naast elkaar.
  const fotoGroot = (k: string, max: number) =>
    aantalBeelden(k) <= 1 ? foto(k, max) : aantalBeelden(k) <= 3 ? foto(k, Math.min(max, 360), 200) : foto(k, max);
  /** "In beeld"-pagina met twee fotovakken onder elkaar. */
  const inBeeldOnder = (titelPagina: string, a: string, b: string) => (
    <Pagina rand={rand}>
      <PaginaTitel titel={titelPagina} />
      {foto(a, 280)?.(BREEDTE)}
      {foto(b, 280)?.(BREEDTE)}
    </Pagina>
  );

  return (
    <Document title={`${zonderOpmaak(t.titel)} – ${titel}`} author={bedrijfsnaam}>
      {/* 1. Voorpagina: groene baan, logo en krullen (beeld), titel, profiel en een compleet kledingvoorbeeld. */}
      <Page size="A4" style={styles.voorpagina}>
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <Image src={VOORPAGINA} style={styles.voorpaginaBeeld} />
        {omslag ? (
          <View style={styles.omslagFoto}>
            <Beeld beeld={omslag} stijl={{ width: 210, height: 420, objectFit: "contain" }} />
          </View>
        ) : null}
        <View style={[styles.voorpaginaTekst, { right: omslag ? 280 : RECHTS }]}>
          <Text style={styles.voorpaginaTitel}>{zonderOpmaak(t.titel)}</Text>
          {profiel ? (
            <Text style={styles.voorpaginaProfiel} id={ankerVan("profiel")}>
              {zonderOpmaak(profiel)}
            </Text>
          ) : null}
        </View>
      </Page>

      {/* Optionele introductie (Beheer → Teksten → PDF-advies) */}
      {toonIntro && (
        <Pagina rand={rand}>
          {intro.bovenschrift.trim() ? <Text style={{ color: kleur.grijs, marginBottom: 4 }}>{metNaam(intro.bovenschrift)}</Text> : null}
          {intro.titel.trim() ? <TitelMetAccent tekst={metNaam(intro.titel)} style={styles.losTitel} /> : null}
          <OpmaakTekst tekst={metNaam(intro.tekst)} />
        </Pagina>
      )}

      {/* 2. Het figuur: illustratie en kenmerken links, introductie en lichaamsdelen rechts. */}
      {paginas.has("figuur") && (
        <Pagina rand={rand}>
          <PaginaTitel titel={figuurTitel} sub={veld("figuur_subtitel")} />
          <View style={styles.figuurRij}>
            <View style={{ width: FIGUURKOLOM }}>
              {illustratie ? (
                <View style={styles.illustratie} id={ankerVan("silhouet")}>
                  <Beeld beeld={illustratie} stijl={{ width: FIGUURKOLOM, height: 225, objectFit: "contain" }} />
                </View>
              ) : null}
              {veld("kenmerken") ? <TekstVak tipTitel={pt.tip} sectie={veld("kenmerken")!} breedte={FIGUURKOLOM} /> : null}
            </View>
            <View style={{ width: BREEDTE - FIGUURKOLOM - TUSSEN }}>
              {t.aanhef.trim() ? <Text style={styles.aanhef}>{vulIn(t.aanhef, { naam: voornaam })}</Text> : null}
              {veld("silhouet") ? (
                <TekstVak tipTitel={pt.tip} sectie={{ ...veld("silhouet")!, beelden: [] }} kop={false} breedte={BREEDTE - FIGUURKOLOM - TUSSEN} />
              ) : null}
              {["kledingplan", "schouders", "bovenlichaam", "taille", "onderlichaam"].map((k) => {
                const s = veld(k);
                return s ? <TekstVak tipTitel={pt.tip} key={k} sectie={s} breedte={BREEDTE - FIGUURKOLOM - TUSSEN} /> : null;
              })}
            </View>
          </View>
        </Pagina>
      )}

      {/* 3. Kleuren en accessoires */}
      {paginas.has("kleuren") && (
        <Pagina rand={rand}>
          <PaginaTitel titel={pt.kleuren} />
          {tekstVakken(VELDEN_PER_PAGINA.kleuren)}
        </Pagina>
      )}

      {/* 4. Schoenen en tassen: foto boven, twee teksten naast elkaar. */}
      {paginas.has("schoenenTassen") && (
        <Pagina rand={rand}>
          <PaginaTitel titel={pt.schoenen} />
          {foto("schoenen_tassen_beeld", 210)?.(BREEDTE)}
          <NaastElkaar
            links={veld("schoenen") ? (b) => <TekstVak tipTitel={pt.tip} sectie={veld("schoenen")!} breedte={b} /> : undefined}
            rechts={veld("tassen") ? (b) => <TekstVak tipTitel={pt.tip} sectie={veld("tassen")!} breedte={b} /> : undefined}
          />
        </Pagina>
      )}

      {/* 5. Broeken: tekst, twee fotovakken naast elkaar. */}
      {paginas.has("broeken") && (
        <Pagina rand={rand}>
          <PaginaTitel titel={pt.broeken} sub={veld("broeken_subtitel")} />
          {tekstVakken(["broeken"], false)}
          {/* De foto's worden lager als de tekst lang is, zodat ze op deze pagina blijven. */}
          {(() => {
            const max = fotoHoogteOnder(
              geschatteHoogte(pt.broeken, veld("broeken_subtitel"), veld("broeken")),
              [veld("broeken_beeld1"), veld("broeken_beeld2")],
              300,
            );
            return <NaastElkaar links={foto("broeken_beeld1", max)} rechts={foto("broeken_beeld2", max)} />;
          })()}
        </Pagina>
      )}

      {/* 6. Rokken: tekst, tipvakken Doen en Liever vermijden. 7. Rokken in beeld. */}
      {paginas.has("rokken") && (
        <Pagina rand={rand}>
          <PaginaTitel titel={pt.rokken} sub={veld("rokken_subtitel")} />
          {tekstVakken(["rokken"], false)}
          <NaastElkaar links={tip("rokken_doen", pt.doen)} rechts={tip("rokken_vermijden", pt.vermijden)} />
        </Pagina>
      )}
      {paginas.has("rokkenBeeld") && inBeeldOnder(pt.rokkenBeeld, "rokken_beeld1", "rokken_beeld2")}

      {/* 8. Tops: tekst en tip. 9. Tops in beeld. */}
      {paginas.has("tops") && (
        <Pagina rand={rand}>
          <PaginaTitel titel={pt.tops} sub={veld("tops_subtitel")} />
          {tekstVakken(["tops"], false)}
          {tip("tops_tip", pt.tip)?.(BREEDTE)}
        </Pagina>
      )}
      {paginas.has("topsBeeld") && inBeeldOnder(pt.topsBeeld, "tops_beeld1", "tops_beeld2")}

      {/* 10. Jasjes en mantels: tekst en tip. 11. In beeld: twee fotovakken naast elkaar. */}
      {paginas.has("jasjes") && (
        <Pagina rand={rand}>
          <PaginaTitel titel={pt.jasjes} sub={veld("jasjes_subtitel")} />
          {tekstVakken(["jasjes"], false)}
          {tip("jasjes_tip", pt.tip)?.(BREEDTE)}
        </Pagina>
      )}
      {paginas.has("jasjesBeeld") && (
        <Pagina rand={rand}>
          <PaginaTitel titel={pt.jasjesBeeld} />
          {aantalBeelden("jasjes_beeld1") > 0 && aantalBeelden("jasjes_beeld2") > 0 ? (
            <NaastElkaar links={foto("jasjes_beeld1", 420)} rechts={foto("jasjes_beeld2", 420)} />
          ) : (
            fotoGroot(aantalBeelden("jasjes_beeld1") > 0 ? "jasjes_beeld1" : "jasjes_beeld2", 420)?.(BREEDTE)
          )}
        </Pagina>
      )}

      {/* 12. Jurken: algemeen en per model. 13. Jurken in beeld. */}
      {paginas.has("jurken") && (
        <Pagina rand={rand}>
          <PaginaTitel titel={pt.jurken} sub={veld("jurken_subtitel")} />
          {tekstVakken(["jurken", "jurken_model1", "jurken_model2", "jurken_model3"], false)}
        </Pagina>
      )}
      {paginas.has("jurkenBeeld") && (
        <Pagina rand={rand}>
          <PaginaTitel titel={pt.jurkenBeeld} />
          {fotoGroot("jurken_beeld", 440)?.(BREEDTE)}
        </Pagina>
      )}

      {/* Eigen secties die bij geen vast veld horen. */}
      {overige.length > 0 && (
        <Pagina rand={rand}>
          {overige.map((s, i) =>
            // Alleen beelden (bijv. "Voorbeelden voor jouw figuur"): kop en grote beelden.
            s.tekst.trim() ? (
              <TekstVak tipTitel={pt.tip} key={i} sectie={s} />
            ) : (
              <View key={i} id={ankerVan(s.soort)}>
                {s.kop.trim() ? <PaginaTitel titel={zonderOpmaak(s.kop)} /> : null}
                {/* Eén beeld zo groot mogelijk; meer beelden twee per rij (twee rijen passen op de pagina). */}
                <FotoVak sectie={s} maxHoogte={(s.beelden?.length ?? 0) <= 1 ? 420 : 300} minHoogte={240} />
              </View>
            ),
          )}
        </Pagina>
      )}

      {/* Optionele slotpagina (Beheer → Teksten → PDF-advies) */}
      {toonSlot && (
        <Page size="A4" style={styles.page}>
          <Rand {...rand} />
          {slot.titel.trim() ? <TitelMetAccent tekst={metNaam(slot.titel)} style={styles.losTitel} /> : null}
          {slotBlokken.map((b, i) => (
            <View key={i} style={styles.slotBlok}>
              <OpmaakTekst tekst={metNaam(b)} />
            </View>
          ))}
          {slot.oproep.trim() ? (
            <View style={styles.slotOproep} wrap={false}>
              <OpmaakTekst tekst={metNaam(slot.oproep)} />
            </View>
          ) : null}
          {slot.disclaimer.trim() ? <Text style={styles.disclaimer}>{metNaam(slot.disclaimer)}</Text> : null}
        </Page>
      )}
    </Document>
  );
}
