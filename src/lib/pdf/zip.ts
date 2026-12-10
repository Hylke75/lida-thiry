import { crc32 } from "node:zlib";

// Een eenvoudig ZIP-bestand als stroom, zonder extra bibliotheek. De bestanden worden niet nog eens
// ingepakt (methode "stored"): PDF's zijn al gecomprimeerd, dus dat scheelt nauwelijks ruimte en wel
// rekentijd. Elk bestand wordt pas gemaakt als de stroom erom vraagt, zodat er nooit meer dan één
// PDF tegelijk in het geheugen staat. Geen ZIP64: hooguit 65535 bestanden en 4 GB in totaal.

export interface ZipBestand {
  /** Pad in het zipbestand, met "/" voor mappen (bijv. "A/6A.pdf"). */
  naam: string;
  data: Uint8Array;
}

const MAX_32 = 0xffffffff;
/** Bit 11: de naam is UTF-8 (voor bijv. "ë" in een bestandsnaam). */
const UTF8 = 0x0800;

/** Datum en tijd in het oude DOS-formaat dat ZIP gebruikt (op 2 seconden nauwkeurig). */
export function dosTijd(d: Date): { tijd: number; datum: number } {
  const jaar = Math.max(1980, d.getFullYear());
  return {
    tijd: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    datum: ((jaar - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

interface Ingang {
  naam: Uint8Array;
  crc: number;
  grootte: number;
  offset: number;
}

/** Kop vóór de gegevens van een bestand (local file header). */
export function lokaleKop(i: Omit<Ingang, "offset">, t: { tijd: number; datum: number }): Uint8Array {
  const b = new Uint8Array(30 + i.naam.length);
  const v = new DataView(b.buffer);
  v.setUint32(0, 0x04034b50, true);
  v.setUint16(4, 20, true); // nodig: versie 2.0
  v.setUint16(6, UTF8, true);
  v.setUint16(8, 0, true); // stored
  v.setUint16(10, t.tijd, true);
  v.setUint16(12, t.datum, true);
  v.setUint32(14, i.crc, true);
  v.setUint32(18, i.grootte, true); // ingepakt
  v.setUint32(22, i.grootte, true); // uitgepakt
  v.setUint16(26, i.naam.length, true);
  v.setUint16(28, 0, true);
  b.set(i.naam, 30);
  return b;
}

/** Regel in de inhoudsopgave aan het eind (central directory header). */
export function centraleKop(i: Ingang, t: { tijd: number; datum: number }): Uint8Array {
  const b = new Uint8Array(46 + i.naam.length);
  const v = new DataView(b.buffer);
  v.setUint32(0, 0x02014b50, true);
  v.setUint16(4, 20, true); // gemaakt met versie 2.0
  v.setUint16(6, 20, true);
  v.setUint16(8, UTF8, true);
  v.setUint16(10, 0, true);
  v.setUint16(12, t.tijd, true);
  v.setUint16(14, t.datum, true);
  v.setUint32(16, i.crc, true);
  v.setUint32(20, i.grootte, true);
  v.setUint32(24, i.grootte, true);
  v.setUint16(28, i.naam.length, true);
  // Extra veld, commentaar, schijf, interne en externe kenmerken: allemaal 0.
  v.setUint32(42, i.offset, true);
  b.set(i.naam, 46);
  return b;
}

/** Afsluiting van het zipbestand (end of central directory record). */
export function eindRecord(aantal: number, grootte: number, offset: number): Uint8Array {
  const b = new Uint8Array(22);
  const v = new DataView(b.buffer);
  v.setUint32(0, 0x06054b50, true);
  v.setUint16(8, aantal, true);
  v.setUint16(10, aantal, true);
  v.setUint32(12, grootte, true);
  v.setUint32(16, offset, true);
  return b;
}

/**
 * Maakt een zipbestand als stroom van de bestanden die `bestanden` één voor één oplevert. De
 * volgende wordt pas opgevraagd als de vorige is doorgegeven (de browser bepaalt het tempo).
 */
export function zipStroom(bestanden: AsyncIterable<ZipBestand>, nu = new Date()): ReadableStream<Uint8Array> {
  const bron = bestanden[Symbol.asyncIterator]();
  const t = dosTijd(nu);
  const ingangen: Ingang[] = [];
  const namen = new TextEncoder();
  let offset = 0;

  return new ReadableStream<Uint8Array>({
    async pull(stroom) {
      const volgende = await bron.next();
      if (volgende.done) {
        const centraal = ingangen.map((i) => centraleKop(i, t));
        const grootte = centraal.reduce((n, c) => n + c.length, 0);
        for (const c of centraal) stroom.enqueue(c);
        stroom.enqueue(eindRecord(ingangen.length, grootte, offset));
        stroom.close();
        return;
      }
      const { naam, data } = volgende.value;
      if (ingangen.length >= 0xffff || offset + data.length > MAX_32) {
        throw new Error("Het zipbestand wordt te groot (meer dan 65535 bestanden of 4 GB).");
      }
      const ingang: Ingang = { naam: namen.encode(naam), crc: crc32(data) >>> 0, grootte: data.length, offset };
      const kop = lokaleKop(ingang, t);
      stroom.enqueue(kop);
      stroom.enqueue(data);
      ingangen.push(ingang);
      offset += kop.length + data.length;
    },
    async cancel() {
      // De download is afgebroken: stop met het maken van nieuwe bestanden.
      await bron.return?.();
    },
  });
}
