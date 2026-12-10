// Uploaden van één beeld vanuit de browser: controle, rechtstreeks naar de opslag en dan verwerken op de server.
// Gedeeld door de gewone uploadknop (BeeldUpload) en het uploaden van veel beelden tegelijk (BulkUpload).

import { createClient } from "@/lib/supabase/client";
import { BEELD_BUCKET, MAX_UPLOAD_BYTES, TOEGESTANE_TYPES, controleerUpload } from "@/lib/beeldbank-regels";
import { vriendelijkeFout } from "@/components/admin/editor/foutmelding";
import { verwerkBeeld, vraagUploadUrl } from "./acties";

/** Leest de werkelijke afmetingen van een afbeelding in de browser. */
export async function leesAfmetingen(bestand: File): Promise<{ breedte: number; hoogte: number }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(bestand);
      const afm = { breedte: bitmap.width, hoogte: bitmap.height };
      bitmap.close();
      return afm;
    } catch {
      // Val terug op een <img>-element.
    }
  }
  const url = URL.createObjectURL(bestand);
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ breedte: img.naturalWidth, hoogte: img.naturalHeight });
      img.onerror = () => reject(new Error("geen afbeelding"));
      img.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Snelle controle vóór het uploaden (type en grootte); null als het bestand in orde lijkt. */
export function snelleControle(bestand: File): string | null {
  if (!(TOEGESTANE_TYPES as readonly string[]).includes(bestand.type)) {
    return "Dit bestandstype wordt niet ondersteund. Gebruik een JPG-, PNG- of WebP-bestand.";
  }
  if (bestand.size > MAX_UPLOAD_BYTES) {
    return "Het bestand is groter dan 15 MB. Sla het kleiner op en probeer het opnieuw.";
  }
  return null;
}

export type UploadStap = "controleren" | "uploaden" | "verwerken";

export type UploadResultaat =
  | { ok: true; id: string; melding: string | null }
  | { ok: false; fouten: string[]; nietsGeupload?: boolean };

/**
 * Uploadt één bestand via de bestaande route (vraagUploadUrl → opslag → verwerkBeeld).
 * - beeldId gegeven: vervangt dat beeld; null: voegt een nieuw beeld toe.
 * - `stil`: de server ververst de beeldbankpagina niet (bij veel uploads ververst de pagina één keer aan het eind).
 * Gooit niet: ook netwerkfouten komen terug als vriendelijke melding.
 */
export async function uploadBeeld(
  bestand: File,
  beeldId: string | null,
  opties: { stap?: (stap: UploadStap) => void; stil?: boolean } = {},
): Promise<UploadResultaat> {
  const snel = snelleControle(bestand);
  if (snel) return { ok: false, fouten: [snel], nietsGeupload: true };
  try {
    opties.stap?.("controleren");
    let afm: { breedte: number; hoogte: number };
    try {
      afm = await leesAfmetingen(bestand);
    } catch {
      return {
        ok: false,
        fouten: ["Dit bestand kon niet als afbeelding worden geopend. Kies een ander bestand."],
        nietsGeupload: true,
      };
    }
    const controle = controleerUpload(afm.breedte, afm.hoogte);
    if (controle.fouten.length) return { ok: false, fouten: controle.fouten, nietsGeupload: true };

    opties.stap?.("uploaden");
    const url = await vraagUploadUrl(bestand.type, bestand.size);
    if (!url.ok) return { ok: false, fouten: [url.fout] };
    const { error } = await createClient()
      .storage.from(BEELD_BUCKET)
      .uploadToSignedUrl(url.pad, url.token, bestand, { contentType: bestand.type });
    if (error) return { ok: false, fouten: [vriendelijkeFout("Uploaden", error)] };

    opties.stap?.("verwerken");
    const klaar = await verwerkBeeld(url.pad, beeldId, { stil: opties.stil });
    if (!klaar.ok) return { ok: false, fouten: klaar.fouten };
    return { ok: true, id: klaar.id, melding: controle.melding };
  } catch {
    return { ok: false, fouten: ["Uploaden is niet gelukt. Controleer je internetverbinding en probeer het opnieuw."] };
  }
}
