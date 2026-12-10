import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { dosTijd, zipStroom, type ZipBestand } from "../zip";
import { leesMijTekst, nietGeluktTekst, proefdrukBestandsnaam, proefdrukPad } from "../proefdruk";

async function* van(bestanden: ZipBestand[]) {
  for (const b of bestanden) yield b;
}

async function lees(stroom: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const delen: Uint8Array[] = [];
  const lezer = stroom.getReader();
  for (let r = await lezer.read(); !r.done; r = await lezer.read()) delen.push(r.value);
  const uit = new Uint8Array(delen.reduce((n, d) => n + d.length, 0));
  let p = 0;
  for (const d of delen) {
    uit.set(d, p);
    p += d.length;
  }
  return uit;
}

/** Leest een (stored) zipbestand terug via de inhoudsopgave aan het eind. */
function pakUit(zip: Uint8Array): { naam: string; data: Uint8Array; crc: number }[] {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const eind = zip.length - 22;
  expect(v.getUint32(eind, true)).toBe(0x06054b50);
  const aantal = v.getUint16(eind + 10, true);
  let p = v.getUint32(eind + 16, true);
  const uit = [];
  for (let i = 0; i < aantal; i++) {
    expect(v.getUint32(p, true)).toBe(0x02014b50);
    const crc = v.getUint32(p + 16, true);
    const grootte = v.getUint32(p + 20, true);
    const naamLengte = v.getUint16(p + 28, true);
    const offset = v.getUint32(p + 42, true);
    const naam = new TextDecoder().decode(zip.subarray(p + 46, p + 46 + naamLengte));
    expect(v.getUint32(offset, true)).toBe(0x04034b50);
    const start = offset + 30 + v.getUint16(offset + 26, true);
    uit.push({ naam, crc, data: zip.subarray(start, start + grootte) });
    p += 46 + naamLengte;
  }
  return uit;
}

describe("zipStroom", () => {
  it("maakt een geldig zipbestand met alle bestanden, op volgorde", async () => {
    const tekst = (s: string) => new TextEncoder().encode(s);
    const bestanden = [
      { naam: "LEES MIJ.txt", data: tekst("hello") },
      { naam: "A/6A.pdf", data: tekst("%PDF-1.4 nep") },
      { naam: "Ë/leeg.txt", data: new Uint8Array() },
    ];
    const zip = await lees(zipStroom(van(bestanden), new Date(2026, 11, 10, 9, 30, 12)));
    const terug = pakUit(zip);
    expect(terug.map((b) => b.naam)).toEqual(["LEES MIJ.txt", "A/6A.pdf", "Ë/leeg.txt"]);
    terug.forEach((b, i) => {
      expect(Array.from(b.data)).toEqual(Array.from(bestanden[i].data));
      expect(b.crc).toBe(crc32(bestanden[i].data) >>> 0);
    });
    expect(terug[0].crc).toBe(0x3610a686); // bekende CRC-32 van "hello"
  });

  it("een lege lijst geeft een leeg (maar geldig) zipbestand", async () => {
    const zip = await lees(zipStroom(van([])));
    expect(zip.length).toBe(22);
    expect(pakUit(zip)).toEqual([]);
  });

  it("vraagt het volgende bestand pas op als het vorige is gelezen", async () => {
    let gemaakt = 0;
    async function* traag() {
      for (let i = 0; i < 3; i++) {
        gemaakt++;
        yield { naam: `${i}.txt`, data: new Uint8Array([i]) };
      }
    }
    const lezer = zipStroom(traag()).getReader();
    await lezer.read();
    expect(gemaakt).toBeLessThanOrEqual(2);
    await lezer.cancel();
  });
});

describe("dosTijd", () => {
  it("zet datum en tijd om (op 2 seconden)", () => {
    const { tijd, datum } = dosTijd(new Date(2026, 11, 10, 9, 30, 13));
    expect(tijd).toBe((9 << 11) | (30 << 5) | 6);
    expect(datum).toBe(((2026 - 1980) << 9) | (12 << 5) | 10);
  });
});

describe("proefdruk", () => {
  it("maakt veilige namen", () => {
    expect(proefdrukPad("A", "6A")).toBe("A/6A.pdf");
    expect(proefdrukPad("../", "x/../y")).toBe("x/xy.pdf");
    expect(proefdrukBestandsnaam("", "2026-12-10")).toBe("hand-outs-alle-2026-12-10.zip");
    expect(proefdrukBestandsnaam("8", "2026-12-10")).toBe("hand-outs-8-2026-12-10.zip");
  });

  it("legt uit wat erin zit en wat niet gelukt is", () => {
    const t = leesMijTekst({ aantal: 12, letter: "A", klantnaam: "Sanne Voorbeeld", datum: "10 december 2026" });
    expect(t).toContain("12 hand-outs van figuur A");
    expect(t).toContain("Sanne Voorbeeld");
    expect(nietGeluktTekst({ mislukt: [], geenTijd: [] })).toBeNull();
    const n = nietGeluktTekst({ mislukt: ["6A"], geenTijd: ["7A", "8A"] })!;
    expect(n).toContain("Van deze 1 hand-out kon geen PDF");
    expect(n).toContain("7A, 8A");
  });
});
