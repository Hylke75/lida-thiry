import { describe, expect, it } from "vitest";
import { controleerBackup, type BackupControle } from "../backup/formaat";
import { BACKUP_TABELLEN } from "../backup/tabellen";
import { downloadWaarschuwing, toegestaanVerschil, vergelijkMetLive } from "../backup/vergelijk";

const NU = new Date("2026-12-01T04:30:30.000Z");
const UUR = 60 * 60 * 1000;

function controle(aantallen: Record<string, number> = {}, gemaakt = "2026-12-01T04:30:00.000Z"): BackupControle {
  const c = controleerBackup({
    formaat: "lida-thiry-backup",
    versie: 1,
    gemaakt_op: gemaakt,
    tabellen: Object.fromEntries(
      BACKUP_TABELLEN.map((t) => [
        t.naam,
        Array.from({ length: aantallen[t.naam] ?? 0 }, (_, i) => Object.fromEntries(t.sleutel.map((k) => [k, `${k}${i}`]))),
      ]),
    ),
    manifest: {
      formaat: "lida-thiry-backup",
      versie: 1,
      gemaakt_op: gemaakt,
      project: "abc",
      tabellen: BACKUP_TABELLEN.map((t) => ({ naam: t.naam, aantal: aantallen[t.naam] ?? 0, sleutel: [...t.sleutel] })),
      opslag: { buckets: [] },
      opmerking: "",
    },
  });
  if (!c.ok) throw new Error(c.fouten.join("; "));
  return c;
}

function live(aantallen: Record<string, number | null> = {}): Record<string, number | null> {
  return Object.fromEntries(BACKUP_TABELLEN.map((t) => [t.naam, t.naam in aantallen ? aantallen[t.naam] : 0]));
}

const opties = { nu: NU, maxLeeftijdMs: UUR };

describe("vergelijkMetLive", () => {
  it("een volledige, recente back-up met gelijke aantallen is in orde", () => {
    expect(vergelijkMetLive(controle({ orders: 12 }), live({ orders: 12 }), opties)).toEqual({ fouten: [], waarschuwingen: [] });
  });

  it("geeft de fouten van een onleesbare back-up door", () => {
    expect(vergelijkMetLive({ ok: false, fouten: ["kapot"] }, live(), opties).fouten).toEqual(["kapot"]);
  });

  it("keurt een te oude of toekomstige back-up af", () => {
    expect(vergelijkMetLive(controle({}, "2026-11-30T00:00:00.000Z"), live(), opties).fouten[0]).toMatch(/te oud/);
    expect(vergelijkMetLive(controle({}, "2026-12-01T06:00:00.000Z"), live(), opties).fouten[0]).toMatch(/toekomst/);
  });

  it("een lege tabel terwijl de database rijen heeft is een fout", () => {
    const v = vergelijkMetLive(controle(), live({ orders: 3 }), opties);
    expect(v.fouten).toEqual(["Tabel orders is leeg in de back-up, maar heeft 3 rij(en) in de database."]);
  });

  it("kleine verschillen zijn toegestaan, duidelijk minder rijen niet", () => {
    expect(vergelijkMetLive(controle({ fouten_log: 100 }), live({ fouten_log: 103 }), opties).fouten).toEqual([]);
    expect(vergelijkMetLive(controle({ fouten_log: 100 }), live({ fouten_log: 150 }), opties).fouten).toEqual([
      "Tabel fouten_log: 100 rij(en) in de back-up, maar 150 in de database.",
    ]);
  });

  it("meer rijen in de back-up dan nu is alleen een waarschuwing", () => {
    const v = vergelijkMetLive(controle({ orders: 50 }), live({ orders: 10 }), opties);
    expect(v.fouten).toEqual([]);
    expect(v.waarschuwingen).toEqual(["Tabel orders: 50 rij(en) in de back-up, maar nu 10 in de database."]);
  });

  it("een tabel die live niet te tellen is geeft een waarschuwing", () => {
    expect(vergelijkMetLive(controle(), live({ orders: null }), opties).waarschuwingen).toEqual([
      "Tabel orders: het aantal rijen in de database is niet te tellen.",
    ]);
  });

  it("een ontbrekende of onleesbare tabel is een fout", () => {
    const c = controle();
    if (!c.ok) throw new Error();
    const zonder = { ...c, tabellen: c.tabellen.filter((t) => t.naam !== "orders") };
    expect(vergelijkMetLive(zonder, live(), opties).fouten).toEqual(["Tabel orders ontbreekt in de back-up."]);
    const leesfout = { ...c, tabellen: c.tabellen.map((t) => (t.naam === "media" ? { ...t, leesfout: "geen rechten" } : t)) };
    expect(vergelijkMetLive(leesfout, live(), opties).fouten).toEqual([
      "Tabel media kon bij het maken niet worden gelezen: geen rechten",
    ]);
  });
});

describe("controleerBackup neemt leesfouten uit het manifest mee", () => {
  it("zet de fout bij de tabel", () => {
    const c = controleerBackup({
      formaat: "lida-thiry-backup",
      versie: 1,
      tabellen: { media: [] },
      manifest: { tabellen: [{ naam: "media", aantal: 0, sleutel: ["id"], fout: "stuk" }] },
    });
    expect(c.ok && c.tabellen[0].leesfout).toBe("stuk");
  });
});

describe("toegestaanVerschil", () => {
  it("is minstens 5 rijen, of 2%", () => {
    expect(toegestaanVerschil(0)).toBe(5);
    expect(toegestaanVerschil(1000)).toBe(20);
  });
});

describe("downloadWaarschuwing", () => {
  it("meldt een ontbrekende of te oude download", () => {
    expect(downloadWaarschuwing(null, NU, 14)).toMatch(/nog nooit/);
    expect(downloadWaarschuwing("2026-11-01T00:00:00.000Z", NU, 14)).toMatch(/meer dan 14 dagen/);
    expect(downloadWaarschuwing("2026-11-25T00:00:00.000Z", NU, 14)).toBeNull();
  });
});
