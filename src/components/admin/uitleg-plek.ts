// Waar het uitlegwolkje komt: naast het element, binnen het scherm.

export type Kant = "boven" | "onder" | "rechts";

interface Rechthoek {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

const AFSTAND = 8;
const MARGE = 8;

function binnen(waarde: number, min: number, max: number): number {
  return Math.max(min, Math.min(waarde, Math.max(min, max)));
}

/**
 * Linkerbovenhoek van het wolkje bij element `r`. Probeert eerst de gevraagde
 * kant; past het daar niet, dan de andere kant (onder ↔ boven, rechts → onder).
 * Het wolkje blijft altijd binnen het scherm.
 */
export function plaatsBel(
  r: Rechthoek,
  bel: { breedte: number; hoogte: number },
  scherm: { breedte: number; hoogte: number },
  voorkeur: Kant = "onder",
): { x: number; y: number; kant: Kant } {
  const pastOnder = r.bottom + AFSTAND + bel.hoogte <= scherm.hoogte - MARGE;
  const pastBoven = r.top - AFSTAND - bel.hoogte >= MARGE;
  const pastRechts = r.right + AFSTAND + bel.breedte <= scherm.breedte - MARGE;

  let kant: Kant = voorkeur;
  if (kant === "rechts" && !pastRechts) kant = "onder";
  if (kant === "onder" && !pastOnder && pastBoven) kant = "boven";
  else if (kant === "boven" && !pastBoven && pastOnder) kant = "onder";

  const maxX = scherm.breedte - MARGE - bel.breedte;
  const maxY = scherm.hoogte - MARGE - bel.hoogte;
  if (kant === "rechts") {
    return { x: r.right + AFSTAND, y: binnen(r.top + r.height / 2 - bel.hoogte / 2, MARGE, maxY), kant };
  }
  const x = binnen(r.left, MARGE, maxX);
  const y = kant === "onder" ? r.bottom + AFSTAND : r.top - AFSTAND - bel.hoogte;
  return { x, y: binnen(y, MARGE, maxY), kant };
}
