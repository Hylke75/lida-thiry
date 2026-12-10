// Pure regel voor wanneer de rondleiding als "bekeken" telt (zonder React), zodat hij te testen is.

/**
 * Of de rondleiding als bekeken telt: de laatste dia is bereikt, of minstens de helft van de dia's is gezien.
 * `gezien` zijn de nummers (vanaf 0) van de dia's die op het scherm stonden.
 */
export function rondleidingBekeken(gezien: ReadonlySet<number>, totaal: number): boolean {
  if (totaal <= 0) return false;
  return gezien.has(totaal - 1) || gezien.size >= Math.ceil(totaal / 2);
}
