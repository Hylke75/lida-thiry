import { describe, expect, it } from "vitest";
import {
  bedrijfsgegevensIngevuld,
  handoutBewerkt,
  heeftEigenWachtwoord,
  metaVlag,
  zoBeginStappen,
  type ZoBeginGegevens,
} from "../zo-begin-regels";

const alles = () => true;
const basis: ZoBeginGegevens = { wachtwoord: false, tweestap: false, rondleiding: false, bedrijfsgegevens: false, handout: false };

describe("zo begin je", () => {
  it("leest vlaggen uit user_metadata", () => {
    expect(metaVlag({ a: "2026-12-10T10:00:00Z" }, "a")).toBe(true);
    expect(metaVlag({ a: "" }, "a")).toBe(false);
    expect(metaVlag({ a: null }, "a")).toBe(false);
    expect(metaVlag({}, "a")).toBe(false);
    expect(metaVlag(null, "a")).toBe(false);
    expect(metaVlag("tekst", "a")).toBe(false);
  });

  it("weet of iemand een eigen wachtwoord heeft", () => {
    expect(heeftEigenWachtwoord({ uitgenodigdOp: null, wachtwoordGelogd: false })).toBe(true);
    expect(heeftEigenWachtwoord({ uitgenodigdOp: "2026-12-01T10:00:00Z", wachtwoordGelogd: false })).toBe(false);
    expect(heeftEigenWachtwoord({ uitgenodigdOp: "2026-12-01T10:00:00Z", wachtwoordGelogd: true })).toBe(true);
  });

  it("gebruikt voor bedrijfsgegevens dezelfde regel als de livegang", () => {
    const vol = { bedrijfsnaam: "Lida", bedrijf_adres: "Straat 1", kvk_nummer: "12345678", contact_email: "a@b.nl" };
    expect(bedrijfsgegevensIngevuld(vol)).toBe(true);
    expect(bedrijfsgegevensIngevuld({ ...vol, kvk_nummer: " " })).toBe(false);
    expect(bedrijfsgegevensIngevuld({})).toBe(false);
  });

  it("ziet een hand-out pas als bewerkt na een echte wijziging", () => {
    const update = "2026-10-02T15:00:00Z";
    const rijen = [
      { aangemaakt_op: "2026-09-28T12:00:00Z", bijgewerkt_op: update },
      { aangemaakt_op: "2026-09-28T12:00:00Z", bijgewerkt_op: update },
      // Later toegevoegd: aanmaken en bijwerken vallen samen.
      { aangemaakt_op: "2026-11-01T09:00:00Z", bijgewerkt_op: "2026-11-01T09:00:00.500Z" },
    ];
    expect(handoutBewerkt(rijen)).toBe(false);
    expect(handoutBewerkt([...rijen, { aangemaakt_op: "2026-09-28T12:00:00Z", bijgewerkt_op: "2026-12-09T08:00:00Z" }])).toBe(true);
    expect(handoutBewerkt([])).toBe(false);
    expect(handoutBewerkt([{ aangemaakt_op: null, bijgewerkt_op: null }])).toBe(false);
  });

  it("geeft de stappen in vaste volgorde en vinkt af wat klaar is", () => {
    const stappen = zoBeginStappen({ ...basis, tweestap: true, handout: true }, alles);
    expect(stappen.map((s) => s.id)).toEqual(["wachtwoord", "tweestap", "rondleiding", "bedrijfsgegevens", "handout"]);
    expect(stappen.filter((s) => s.ok).map((s) => s.id)).toEqual(["tweestap", "handout"]);
  });

  it("laat stappen weg die onbekend zijn of naar een verboden pagina wijzen", () => {
    const stappen = zoBeginStappen(
      { ...basis, wachtwoord: null, handout: null },
      (href) => !href.startsWith("/admin/instellingen"),
    );
    expect(stappen.map((s) => s.id)).toEqual(["tweestap", "rondleiding"]);
  });
});
