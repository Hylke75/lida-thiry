/**
 * Leest de body van een verzoek tot `max` bytes; null als hij groter is (dan
 * stoppen we meteen met lezen). Voor de openbare meld-endpoints (/api/fouten,
 * /api/csp-rapport).
 */
export async function leesBeperkt(request: Request, max: number): Promise<string | null> {
  const lengte = Number(request.headers.get("content-length") ?? "0");
  if (lengte > max) return null;
  if (!request.body) return "";
  const lezer = request.body.getReader();
  const delen: Uint8Array[] = [];
  let totaal = 0;
  for (;;) {
    const { done, value } = await lezer.read();
    if (done) break;
    totaal += value.byteLength;
    if (totaal > max) {
      await lezer.cancel().catch(() => undefined);
      return null;
    }
    delen.push(value);
  }
  return Buffer.concat(delen).toString("utf8");
}
