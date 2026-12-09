import "server-only";
import { createHash } from "node:crypto";
import { adminClient } from "@/lib/supabase/admin";

/** SHA-256 (hex) van een onderhoudssleutel; zo staat alleen de hash in de database. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Of het verzoek een geldige, nog niet verlopen onderhoudssleutel voor `doel`
 * meestuurt (header `x-onderhoud-token`). De sleutel blijft geldig tot hij
 * verloopt, zodat een taak in meerdere rondes kan lopen.
 */
export async function isGeldigOnderhoudToken(request: Request, doel: string): Promise<boolean> {
  const token = request.headers.get("x-onderhoud-token")?.trim();
  if (!token || token.length < 32) return false;
  const { data } = await adminClient()
    .from("onderhoud_tokens")
    .select("hash")
    .eq("hash", hashToken(token))
    .eq("doel", doel)
    .gt("geldig_tot", new Date().toISOString())
    .maybeSingle();
  return Boolean(data);
}
