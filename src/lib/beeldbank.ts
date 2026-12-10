import "server-only";
import sharp, { type Metadata } from "sharp";
import { adminClient } from "./supabase/admin";
import { sorteerWaarde } from "./lichaamstype-regels";
import {
  BEELD_BUCKET,
  MAX_UPLOAD_BYTES,
  TOEGESTANE_TYPES,
  controleerUpload,
  kaderAfmetingen,
  IDEAAL_FORMAAT,
  STANDAARD_EISEN,
  isTeKlein,
  isFactorTeMeten,
  isVergrotingTeruggezet,
  factorNagemeten,
  getoondeAfmetingen,
  rondFactor,
  vergrotingDoel,
  type Eisen,
} from "./beeldbank-regels";
import { alles } from "./supabase/alles";
import { bestandenVan, inStukken, verdeelVoorVerwijderen } from "./beeldbank-beheer";

/** Thumbnail-hoogte voor beheer (2:3 -> 267 × 400). */
const THUMB_HOOGTE = 400;

export interface Beeld {
  id: string;
  code: string;
  naam: string | null;
  onderdeel: string | null;
  omschrijving: string | null;
  figuur: string | null;
  advies: string | null;
  bijschrift: string | null;
  status: "origineel" | "vervangen" | "goedgekeurd";
  pad: string;
  thumb_pad: string | null;
  origineel_pad: string | null;
  vorige_pad: string | null;
  breedte: number | null;
  hoogte: number | null;
  verhouding_b: number | null;
  verhouding_h: number | null;
  min_breedte: number | null;
  min_hoogte: number | null;
  /** Factor van de laatste automatische vergroting (zie vergrootBeeld); leeg als onbekend of nooit vergroot. */
  vergroot_factor: number | null;
  bijgewerkt_op: string;
}

export interface Gebruik {
  sectie_id: string;
  type_sleutel: string;
  type_titel: string;
  kop: string;
}

export const BEELD_KOLOMMEN =
  "id, code, naam, onderdeel, omschrijving, figuur, advies, bijschrift, status, pad, thumb_pad, origineel_pad, vorige_pad, breedte, hoogte, verhouding_b, verhouding_h, min_breedte, min_hoogte, vergroot_factor, bijgewerkt_op";

/** Signed URLs (1 uur) voor een lijst paden in de beeldbank-bucket, in één aanroep. */
export async function beeldUrls(paden: string[]): Promise<Record<string, string>> {
  const uniek = [...new Set(paden.filter(Boolean))];
  if (uniek.length === 0) return {};
  const { data } = await adminClient().storage.from(BEELD_BUCKET).createSignedUrls(uniek, 3600);
  const urls: Record<string, string> = {};
  for (const r of data ?? []) if (r.path && r.signedUrl) urls[r.path] = r.signedUrl;
  return urls;
}

/** Signed URL (1 uur) die het bestand als download aanbiedt (bijv. het origineel). */
export async function downloadUrl(pad: string, bestandsnaam: string): Promise<string | null> {
  const { data } = await adminClient()
    .storage.from(BEELD_BUCKET)
    .createSignedUrl(pad, 3600, { download: bestandsnaam });
  return data?.signedUrl ?? null;
}

/** Waar wordt een beeld gebruikt (type + sectie)? */
export async function gebruikVan(beeldId: string): Promise<Gebruik[]> {
  const { data } = await adminClient()
    .from("sectie_beelden")
    .select("sectie_id, adviessecties!inner(kop, type_sleutel, adviestypes!inner(titel))")
    .eq("beeld_id", beeldId);
  type Rij = {
    sectie_id: string;
    adviessecties: { kop: string; type_sleutel: string; adviestypes: { titel: string } };
  };
  return ((data ?? []) as unknown as Rij[])
    .map((r) => ({
      sectie_id: r.sectie_id,
      type_sleutel: r.adviessecties.type_sleutel,
      type_titel: r.adviessecties.adviestypes.titel,
      kop: r.adviessecties.kop,
    }))
    .sort((a, b) => sorteerSleutel(a.type_sleutel) - sorteerSleutel(b.type_sleutel));
}

/** Sorteert typesleutels als 1X, 1A, ... 12-8 (categorie, dan lichaamstype). */
export function sorteerSleutel(sleutel: string): number {
  return sorteerWaarde(sleutel);
}

/**
 * Gebruik per beeld (voor de lijst in de beeldbank): het aantal koppelingen en
 * de adviestypes (gesorteerd, zonder dubbele) waarin het beeld staat.
 */
export async function gebruikPerBeeld(): Promise<{
  aantallen: Record<string, number>;
  types: Record<string, string[]>;
}> {
  const aantallen: Record<string, number> = {};
  const sets: Record<string, Set<string>> = {};
  const supabase = adminClient();
  // PostgREST geeft maximaal 1000 rijen per verzoek: pagineren.
  for (let van = 0; ; van += 1000) {
    const { data } = await supabase
      .from("sectie_beelden")
      .select("beeld_id, adviessecties!inner(type_sleutel)")
      .order("sectie_id")
      .order("volgorde")
      .range(van, van + 999);
    const rijen = (data ?? []) as unknown as { beeld_id: string; adviessecties: { type_sleutel: string } }[];
    for (const r of rijen) {
      aantallen[r.beeld_id] = (aantallen[r.beeld_id] ?? 0) + 1;
      (sets[r.beeld_id] ??= new Set()).add(r.adviessecties.type_sleutel);
    }
    if (rijen.length < 1000) break;
  }
  const types: Record<string, string[]> = {};
  for (const [id, set] of Object.entries(sets)) {
    types[id] = [...set].sort((a, b) => sorteerSleutel(a) - sorteerSleutel(b) || a.localeCompare(b));
  }
  return { aantallen, types };
}

/** Signed upload-URL voor een nieuw bestand (de browser uploadt rechtstreeks). */
export async function maakUploadUrl(
  extensie: string,
): Promise<{ pad: string; token: string; signedUrl: string }> {
  const ext = extensie.toLowerCase().replace(/[^a-z]/g, "") || "jpg";
  const pad = `beeldbank/uploads/${crypto.randomUUID()}.${ext}`;
  const { data, error } = await adminClient().storage.from(BEELD_BUCKET).createSignedUploadUrl(pad);
  if (error || !data) throw new Error(`Uploadlink maken mislukt: ${error?.message ?? "onbekend"}`);
  return { pad, token: data.token, signedUrl: data.signedUrl };
}

export type UploadUitkomst = { ok: true; beeld: Beeld } | { ok: false; fouten: string[] };

/**
 * Verwerkt een geüpload bestand: controleert type, verhouding en minimaal
 * formaat, maakt een PDF-versie en een miniatuur, en koppelt het aan het beeld.
 * Het beeld wordt zonder bijsnijden op het standaardkader (2:3) gezet.
 * - beeldId gegeven: vervangt dat beeld.
 * - beeldId null: maakt een nieuw beeld.
 */
export async function verwerkUpload(
  uploadPad: string,
  beeldId: string | null,
): Promise<UploadUitkomst> {
  const supabase = adminClient();
  if (!uploadPad.startsWith("beeldbank/uploads/")) return { ok: false, fouten: ["Ongeldig uploadpad."] };

  const { data: blob } = await supabase.storage.from(BEELD_BUCKET).download(uploadPad);
  if (!blob) return { ok: false, fouten: ["Het geüploade bestand is niet gevonden. Probeer het opnieuw."] };
  if (blob.size > MAX_UPLOAD_BYTES) {
    await supabase.storage.from(BEELD_BUCKET).remove([uploadPad]);
    return { ok: false, fouten: ["Het bestand is groter dan 15 MB."] };
  }

  const invoer = Buffer.from(await blob.arrayBuffer());
  let meta: Metadata;
  try {
    meta = await sharp(invoer).metadata();
  } catch {
    await supabase.storage.from(BEELD_BUCKET).remove([uploadPad]);
    return { ok: false, fouten: ["Dit bestand is geen geldige afbeelding."] };
  }
  const mime = `image/${meta.format}`;
  if (!(TOEGESTANE_TYPES as readonly string[]).includes(mime)) {
    await supabase.storage.from(BEELD_BUCKET).remove([uploadPad]);
    return { ok: false, fouten: ["Gebruik een JPG-, PNG- of WebP-bestand."] };
  }
  // Rekening houden met EXIF-rotatie (foto's van een telefoon).
  const gedraaid = (meta.orientation ?? 1) >= 5;
  const breedte = gedraaid ? meta.height! : meta.width!;
  const hoogte = gedraaid ? meta.width! : meta.height!;

  let bestaand: Beeld | null = null;
  if (beeldId) {
    const { data } = await supabase.from("beelden").select(BEELD_KOLOMMEN).eq("id", beeldId).single();
    bestaand = (data as Beeld | null) ?? null;
    if (!bestaand) return { ok: false, fouten: ["Beeld niet gevonden."] };
  }

  // Standaard 2:3: het beeld wordt zonder bijsnijden op een wit kader gezet.
  const eisen: Eisen = STANDAARD_EISEN;
  const { fouten } = controleerUpload(breedte, hoogte);
  if (fouten.length > 0) {
    await supabase.storage.from(BEELD_BUCKET).remove([uploadPad]);
    return { ok: false, fouten };
  }
  const kader = kaderAfmetingen(breedte, hoogte);

  // PDF-versie en miniatuur: gedraaid, op wit (transparantie en kader), als JPEG.
  const opKader = () =>
    sharp(invoer)
      .rotate()
      .flatten({ background: "#ffffff" })
      .resize({ width: kader.breedte, height: kader.hoogte, fit: "contain", background: "#ffffff" });
  const pdfVersie = await sharp(await opKader().toBuffer())
    .resize({ width: IDEAAL_FORMAAT.breedte, height: IDEAAL_FORMAAT.hoogte, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 85, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });
  const thumb = await sharp(await opKader().toBuffer())
    .resize({ height: THUMB_HOOGTE, withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toBuffer();

  const code = bestaand?.code ?? ((await supabase.rpc("volgende_beeldcode")).data as string);
  if (!code) return { ok: false, fouten: ["Kon geen beeldnummer aanmaken."] };
  const stempel = Date.now();
  const map = `beeldbank/${code}`;
  const pad = `${map}/${stempel}.jpg`;
  const thumbPad = `${map}/${stempel}-thumb.jpg`;
  const origineelPad = `${map}/${stempel}-origineel.${meta.format === "jpeg" ? "jpg" : meta.format}`;

  const opslag = supabase.storage.from(BEELD_BUCKET);
  const r1 = await opslag.upload(pad, pdfVersie.data, { contentType: "image/jpeg" });
  const r2 = await opslag.upload(thumbPad, thumb, { contentType: "image/jpeg" });
  const r3 = await opslag.move(uploadPad, origineelPad);
  if (r1.error || r2.error || r3.error) {
    return { ok: false, fouten: ["Opslaan van het beeld mislukte. Probeer het opnieuw."] };
  }

  const velden = {
    pad,
    thumb_pad: thumbPad,
    origineel_pad: origineelPad,
    breedte: pdfVersie.info.width,
    hoogte: pdfVersie.info.height,
    ...eisen,
  };

  if (bestaand) {
    const { data, error } = await supabase
      .from("beelden")
      .update({ ...velden, vorige_pad: bestaand.pad, status: "vervangen" })
      .eq("id", bestaand.id)
      .select(BEELD_KOLOMMEN)
      .single();
    if (error || !data) return { ok: false, fouten: ["Bijwerken van het beeld mislukte."] };
    return { ok: true, beeld: data as Beeld };
  }

  const { data, error } = await supabase
    .from("beelden")
    .insert({ ...velden, code, status: "vervangen" })
    .select(BEELD_KOLOMMEN)
    .single();
  if (error || !data) return { ok: false, fouten: ["Opslaan van het nieuwe beeld mislukte."] };
  return { ok: true, beeld: data as Beeld };
}

/** Zet de vorige versie van een beeld terug (één stap ongedaan maken). */
export async function zetVorigeVersieTerug(beeldId: string): Promise<boolean> {
  const supabase = adminClient();
  const { data: b } = await supabase.from("beelden").select("pad, vorige_pad").eq("id", beeldId).single();
  if (!b?.vorige_pad) return false;
  const afm = await afmetingenVan(b.vorige_pad);
  const { error } = await supabase
    .from("beelden")
    .update({
      pad: b.vorige_pad,
      vorige_pad: b.pad,
      thumb_pad: null,
      ...(afm ?? {}),
    })
    .eq("id", beeldId);
  return !error;
}

async function afmetingenVan(pad: string): Promise<{ breedte: number; hoogte: number } | null> {
  const { data } = await adminClient().storage.from(BEELD_BUCKET).download(pad);
  if (!data) return null;
  try {
    const m = await sharp(Buffer.from(await data.arrayBuffer())).metadata();
    if (!m.width || !m.height) return null;
    return { breedte: m.width, hoogte: m.height };
  } catch {
    return null;
  }
}

/**
 * Bepaalt afmetingen (en, als die nog ontbreken, de eisen) van beelden waarvan
 * die nog onbekend zijn. Verwerkt maximaal `aantal` beelden per aanroep, de
 * langst niet bijgewerkte eerst. Een onleesbaar beeld (beschadigd of ontbrekend
 * bestand) krijgt een nieuwe bijgewerkt_op en schuift zo achteraan de rij, zodat
 * de volgende aanroep met de andere beelden verdergaat i.p.v. vast te lopen.
 * Geeft terug hoeveel er verwerkt zijn, hoeveel er onleesbaar waren en hoeveel
 * er nog openstaan.
 */
export async function bepaalOntbrekendeAfmetingen(
  aantal = 150,
): Promise<{ verwerkt: number; onleesbaar: number; open: number }> {
  const supabase = adminClient();
  const { data } = await supabase
    .from("beelden")
    .select("id, pad, verhouding_b")
    .is("breedte", null)
    .order("bijgewerkt_op", { ascending: true })
    .order("id", { ascending: true })
    .limit(aantal);
  let verwerkt = 0;
  let onleesbaar = 0;
  const rijen = data ?? [];
  // In kleine groepen parallel om de opslag niet te overbelasten.
  for (let i = 0; i < rijen.length; i += 10) {
    await Promise.all(
      rijen.slice(i, i + 10).map(async (r) => {
        const afm = await afmetingenVan(r.pad);
        if (!afm) {
          onleesbaar++;
          // Achteraan de rij zetten (de trigger zet bijgewerkt_op op nu).
          await supabase.from("beelden").update({ bijgewerkt_op: new Date().toISOString() }).eq("id", r.id);
          return;
        }
        const eisen = r.verhouding_b ? {} : STANDAARD_EISEN;
        const { error } = await supabase
          .from("beelden")
          .update({ ...afm, ...eisen })
          .eq("id", r.id);
        if (!error) verwerkt++;
      }),
    );
  }
  const { count } = await supabase
    .from("beelden")
    .select("id", { count: "exact", head: true })
    .is("breedte", null);
  return { verwerkt, onleesbaar, open: count ?? 0 };
}

export type VergrootUitkomst = { ok: true; factor: number } | { ok: false; fout: string };

/**
 * Vergroot een te klein beeld tot het minimum van de beeldbank (600 × 900 px),
 * vanuit de grootste versie die er is (het origineel als dat er is). Vergroot met
 * Lanczos (de scherpste gewone methode) en verscherpt daarna licht, zodat de
 * randen niet zacht worden. De vorige versie blijft bewaard: "Vorige versie
 * terugzetten" maakt het ongedaan. Het nieuwe bestand eindigt op -vergroot.jpg,
 * zodat het beheer kan laten zien dat het om een vergroting gaat.
 */
export async function vergrootBeeld(beeldId: string): Promise<VergrootUitkomst> {
  const supabase = adminClient();
  const { data } = await supabase.from("beelden").select(BEELD_KOLOMMEN).eq("id", beeldId).maybeSingle();
  const b = data as Beeld | null;
  if (!b) return { ok: false, fout: "Beeld niet gevonden." };
  if (!isTeKlein(b)) return { ok: false, fout: "Dit beeld is al groot genoeg." };

  const opslag = supabase.storage.from(BEELD_BUCKET);
  // De grootste bron: het origineel als dat er is en groter is, anders de huidige versie.
  const bronnen = [b.origineel_pad, b.pad].filter((p): p is string => Boolean(p));
  let invoer: Buffer | null = null;
  let afm: { breedte: number; hoogte: number } | null = null;
  for (const pad of bronnen) {
    const { data: blob } = await opslag.download(pad);
    if (!blob) continue;
    const buf = Buffer.from(await blob.arrayBuffer());
    try {
      const kandidaat = getoondeAfmetingen(await sharp(buf).metadata());
      if (!kandidaat) continue;
      // Zelfde keuze als grootsteBron (en dus als factorNagemeten): meeste pixels, bij gelijkspel de eerste.
      if (!afm || kandidaat.breedte * kandidaat.hoogte > afm.breedte * afm.hoogte) {
        invoer = buf;
        afm = kandidaat;
      }
    } catch {
      // Onleesbaar bestand: probeer de volgende bron.
    }
  }
  if (!invoer || !afm) return { ok: false, fout: "Het bestand van dit beeld is niet te lezen." };

  const eisen = {
    min_breedte: b.min_breedte ?? STANDAARD_EISEN.min_breedte,
    min_hoogte: b.min_hoogte ?? STANDAARD_EISEN.min_hoogte,
  };
  const kader = kaderAfmetingen(afm.breedte, afm.hoogte);
  const doel = vergrotingDoel(afm.breedte, afm.hoogte, eisen);
  // Al groot genoeg in de bron (alleen de PDF-versie was klein): niet groter dan het ideale formaat maken.
  const schaal =
    doel.factor > 1
      ? { width: doel.breedte, height: doel.hoogte, fit: "fill" as const }
      : {
          width: IDEAAL_FORMAAT.breedte,
          height: IDEAAL_FORMAAT.hoogte,
          fit: "inside" as const,
          withoutEnlargement: true,
        };
  const opKader = await sharp(invoer)
    .rotate()
    .flatten({ background: "#ffffff" })
    .resize({
      width: kader.breedte,
      height: kader.hoogte,
      fit: "contain",
      background: "#ffffff",
    })
    .toBuffer();
  const pdfVersie = await sharp(opKader)
    .resize({ ...schaal, kernel: "lanczos3" })
    // Lichte verscherping, iets sterker naarmate er meer vergroot is.
    .sharpen({
      sigma: Math.min(1.2, 0.5 + 0.5 * (doel.factor - 1)),
      m1: 0.5,
      m2: 2,
    })
    .jpeg({ quality: 90, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });
  const thumb = await sharp(pdfVersie.data)
    .resize({ height: THUMB_HOOGTE, withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toBuffer();

  const stempel = Date.now();
  const map = `beeldbank/${b.code}`;
  const pad = `${map}/${stempel}-vergroot.jpg`;
  const thumbPad = `${map}/${stempel}-vergroot-thumb.jpg`;
  const r1 = await opslag.upload(pad, pdfVersie.data, {
    contentType: "image/jpeg",
  });
  const r2 = await opslag.upload(thumbPad, thumb, {
    contentType: "image/jpeg",
  });
  if (r1.error || r2.error) {
    await opslag.remove([pad, thumbPad]);
    return { ok: false, fout: "Opslaan van de vergrote versie mislukte." };
  }

  // Alleen bijwerken als het beeld intussen niet is vervangen (upload, terugzetten of een
  // gelijktijdige vergroting); anders zou die nieuwere versie stilletjes overschreven worden.
  const { data: bijgewerkt, error } = await supabase
    .from("beelden")
    .update({
      pad,
      thumb_pad: thumbPad,
      vorige_pad: b.pad,
      breedte: pdfVersie.info.width,
      hoogte: pdfVersie.info.height,
      // Bewaard zodat het beheer sterk vergrote (mogelijk wazige) beelden kan aanwijzen.
      vergroot_factor: rondFactor(doel.factor),
    })
    .eq("id", b.id)
    .eq("pad", b.pad)
    .select("id");
  if (error || !bijgewerkt?.length) {
    await opslag.remove([pad, thumbPad]);
    return { ok: false, fout: error ? "Bijwerken van het beeld mislukte." : "Het beeld is intussen gewijzigd." };
  }

  // Opruimen wat nergens meer naar verwijst: de oude miniatuur en de versie van vóór de vorige.
  const inGebruik = new Set([pad, thumbPad, b.pad, b.origineel_pad]);
  const weg = [b.thumb_pad, b.vorige_pad].filter((p): p is string =>
    Boolean(p && p.startsWith("beeldbank/") && !inGebruik.has(p)),
  );
  if (weg.length) await opslag.remove(weg);
  return { ok: true, factor: doel.factor };
}

/**
 * Vergroot een deel van de te kleine beelden (maximaal `aantal` per aanroep, in
 * kleine groepen parallel), de langst niet bijgewerkte eerst. Geeft terug hoeveel er vergroot zijn, welke codes
 * mislukten en hoeveel er nog te klein zijn.
 */
export async function vergrootTeKleineBeelden(
  aantal = 25,
): Promise<{ vergroot: number; mislukt: string[]; open: number }> {
  const supabase = adminClient();
  const rijen = await alles<{
    id: string;
    code: string;
    breedte: number | null;
    hoogte: number | null;
    min_breedte: number | null;
    min_hoogte: number | null;
    pad: string;
    vorige_pad: string | null;
  }>((van, tot) =>
    supabase
      .from("beelden")
      .select("id, code, breedte, hoogte, min_breedte, min_hoogte, pad, vorige_pad")
      // Langst niet bijgewerkt eerst: een beeld dat mislukt schuift achteraan (zie hieronder).
      .order("bijgewerkt_op", { ascending: true })
      .order("id", { ascending: true })
      .range(van, tot),
  );
  // Een vergroting die met "Vorige versie terugzetten" ongedaan is gemaakt, niet opnieuw vergroten.
  const teKlein = rijen.filter((r) => isTeKlein(r) && !isVergrotingTeruggezet(r));
  const nu = teKlein.slice(0, aantal);
  let vergroot = 0;
  const mislukt: string[] = [];
  for (let i = 0; i < nu.length; i += 5) {
    await Promise.all(
      nu.slice(i, i + 5).map(async (r) => {
        const u = await vergrootBeeld(r.id).catch(() => ({
          ok: false as const,
          fout: "onbekende fout",
        }));
        if (u.ok) vergroot++;
        else {
          mislukt.push(r.code);
          // Achteraan de rij, zodat de volgende klik met de andere beelden verdergaat.
          await supabase.from("beelden").update({ bijgewerkt_op: new Date().toISOString() }).eq("id", r.id);
        }
      }),
    );
  }
  return { vergroot, mislukt, open: teKlein.length - vergroot };
}

/** Breedte en hoogte (zoals getoond) van een bestand in de beeldbank; null als het ontbreekt of onleesbaar is. */
async function getoondeAfmetingenVan(pad: string | null): Promise<{ breedte: number; hoogte: number } | null> {
  if (!pad) return null;
  const { data } = await adminClient().storage.from(BEELD_BUCKET).download(pad);
  if (!data) return null;
  try {
    // Alleen de kop van het bestand lezen (metadata); er wordt niets omgerekend.
    return getoondeAfmetingen(await sharp(Buffer.from(await data.arrayBuffer())).metadata());
  } catch {
    return null;
  }
}

/**
 * Meet achteraf de vergrotingsfactor na van beelden die automatisch zijn vergroot vóór de kolom vergroot_factor
 * bestond. Per beeld: de versie van vóór de vergroting (vorige_pad) en het origineel lezen, en daaruit de factor
 * berekenen zoals vergrootBeeld dat doet. Werkt in kleine groepen en stopt na `aantal` beelden of na `maxMs`
 * milliseconden. Idempotent: alleen beelden zonder factor, en alleen zolang het huidige bestand die vergroting
 * nog is. Is de oude versie onleesbaar, dan schuift het beeld achteraan de rij (de volgende keer de andere eerst).
 */
export async function meetVergrotingenNa(
  aantal = 40,
  maxMs = 60_000,
): Promise<{ gemeten: number; onleesbaar: number; open: number }> {
  const start = Date.now();
  const supabase = adminClient();
  const open = () =>
    supabase
      .from("beelden")
      .select("id", { count: "exact", head: true })
      .like("pad", "%-vergroot.jpg")
      .is("vergroot_factor", null)
      .not("vorige_pad", "is", null);
  const { data, error } = await supabase
    .from("beelden")
    .select("id, pad, vorige_pad, origineel_pad, min_breedte, min_hoogte, vergroot_factor")
    .like("pad", "%-vergroot.jpg")
    .is("vergroot_factor", null)
    .not("vorige_pad", "is", null)
    .order("bijgewerkt_op", { ascending: true })
    .order("id", { ascending: true })
    .limit(aantal);
  if (error) throw new Error(`beelden lezen: ${error.message}`);
  const rijen = (data ?? []).filter(isFactorTeMeten);

  let gemeten = 0;
  let onleesbaar = 0;
  for (let i = 0; i < rijen.length && Date.now() - start < maxMs; i += 5) {
    await Promise.all(
      rijen.slice(i, i + 5).map(async (r) => {
        const vorige = await getoondeAfmetingenVan(r.vorige_pad);
        if (!vorige) {
          onleesbaar++;
          await supabase.from("beelden").update({ bijgewerkt_op: new Date().toISOString() }).eq("id", r.id);
          return;
        }
        // Het origineel telt mee als het groter is (vergrootBeeld vergroot vanuit de grootste bron).
        const origineel = r.origineel_pad && r.origineel_pad !== r.vorige_pad
          ? await getoondeAfmetingenVan(r.origineel_pad)
          : null;
        const factor = factorNagemeten([origineel, vorige], r);
        if (factor == null) return;
        const { data: bijgewerkt } = await supabase
          .from("beelden")
          .update({ vergroot_factor: factor })
          .eq("id", r.id)
          .eq("pad", r.pad)
          .is("vergroot_factor", null)
          .select("id");
        if (bijgewerkt?.length) gemeten++;
      }),
    );
  }
  const { count } = await open();
  return { gemeten, onleesbaar, open: count ?? 0 };
}

/**
 * Gooit beelden weg die nergens gebruikt worden, inclusief hun bestanden (huidige versie, miniatuur, origineel
 * en vorige versie). Een beeld dat in een hand-out staat of de foto van een lichaamstype is, blijft staan.
 * Geeft de codes terug van wat weg is, wat bleef omdat het gebruikt wordt en wat niet lukte.
 */
export async function verwijderBeelden(
  ids: string[],
): Promise<{ verwijderd: string[]; inGebruik: string[]; mislukt: string[] }> {
  const supabase = adminClient();
  const uit = { verwijderd: [] as string[], inGebruik: [] as string[], mislukt: [] as string[] };
  // In stukken: de id's gaan in de URL van het verzoek.
  for (const stuk of inStukken([...new Set(ids)], 100)) {
    const [{ data: rijen, error }, { data: inHandout }, { data: alsFoto }] = await Promise.all([
      supabase.from("beelden").select("id, code, pad, thumb_pad, origineel_pad, vorige_pad").in("id", stuk),
      supabase.from("sectie_beelden").select("beeld_id").in("beeld_id", stuk),
      supabase.from("lichaamstypes").select("beeld_id").in("beeld_id", stuk),
    ]);
    if (error) throw new Error(`beelden lezen: ${error.message}`);
    const gebruikt = new Set([...(inHandout ?? []), ...(alsFoto ?? [])].map((r) => r.beeld_id as string));
    const { weg, blijft } = verdeelVoorVerwijderen(rijen ?? [], gebruikt);
    uit.inGebruik.push(...blijft.map((r) => r.code));
    if (!weg.length) continue;

    const { data: verwijderd, error: fout } = await supabase
      .from("beelden")
      .delete()
      .in("id", weg.map((r) => r.id))
      .select("id");
    if (fout) {
      console.error("[beeldbank] verwijderen mislukt:", fout);
      uit.mislukt.push(...weg.map((r) => r.code));
      continue;
    }
    const echtWeg = new Set((verwijderd ?? []).map((r) => r.id as string));
    const paden = bestandenVan(weg.filter((r) => echtWeg.has(r.id)));
    if (paden.length) await supabase.storage.from(BEELD_BUCKET).remove(paden);
    for (const r of weg) (echtWeg.has(r.id) ? uit.verwijderd : uit.mislukt).push(r.code);
  }
  return uit;
}
