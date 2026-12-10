import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  achterstalligeTaken,
  achterstalligTekst,
  beoordeelBackup,
  beoordeelFoutenmail,
  beoordeelTaak,
  duurTekst,
  GEPLANDE_TAKEN,
  HARTSLAG_ACTIE,
  intervalVanSchema,
  type GeplandeTaak,
  type TaakStatus,
} from "../taken";
import { maakOverzichtMail } from "../overzicht";
import { opruimGrens } from "../opruimregels";

const NU = new Date("2026-12-10T12:00:00Z");
const uurGeleden = (u: number) => new Date(NU.getTime() - u * 3600_000).toISOString();
const DAG: GeplandeTaak = { pad: "/api/x", naam: "Taak X", schema: "0 3 * * *", interval: "dag" };
const MAAND: GeplandeTaak = { pad: "/api/y", naam: "Taak Y", schema: "30 4 1 * *", interval: "maand" };

describe("geplande taken", () => {
  it("loopt gelijk met vercel.json", () => {
    const pad = fileURLToPath(new URL("../../../../vercel.json", import.meta.url));
    const crons = (JSON.parse(readFileSync(pad, "utf8")) as { crons: { path: string; schedule: string }[] }).crons;
    expect(GEPLANDE_TAKEN.map((t) => [t.pad, t.schema]).sort()).toEqual(crons.map((c) => [c.path, c.schedule]).sort());
    for (const t of GEPLANDE_TAKEN) expect(intervalVanSchema(t.schema)).toBe(t.interval);
  });

  it("herkent het interval uit het schema", () => {
    expect(intervalVanSchema("0 3 * * *")).toBe("dag");
    expect(intervalVanSchema("30 4 1 * *")).toBe("maand");
    expect(intervalVanSchema("0 3 * * 1")).toBeNull();
    expect(intervalVanSchema("onzin")).toBeNull();
  });

  it("schrijft een duur in gewone taal", () => {
    expect(duurTekst(10 * 60_000)).toBe("minder dan een uur");
    expect(duurTekst(40 * 3600_000)).toBe("40 uur");
    expect(duurTekst(50 * 3600_000)).toBe("2 dagen");
  });
});

describe("beoordeelTaak", () => {
  const run = (actie: string, uur: number) => ({ actie, op: uurGeleden(uur) });

  it("amber zonder enige run", () => {
    expect(beoordeelTaak(DAG, null, null, NU).kleur).toBe("amber");
  });

  it("groen als hij op tijd is gelukt", () => {
    expect(beoordeelTaak(DAG, uurGeleden(20), run(HARTSLAG_ACTIE.geslaagd, 20), NU)).toEqual({
      kleur: "groen",
      tekst: "Op tijd gelukt.",
    });
    expect(beoordeelTaak(MAAND, uurGeleden(24 * 30), run(HARTSLAG_ACTIE.geslaagd, 24 * 30), NU).kleur).toBe("groen");
  });

  it("rood als een dagelijkse taak langer dan 36 uur niet is gelukt, een maandelijkse 35 dagen", () => {
    const b = beoordeelTaak(DAG, uurGeleden(37), run(HARTSLAG_ACTIE.mislukt, 5), NU);
    expect(b.kleur).toBe("rood");
    expect(b.tekst).toContain("37 uur");
    expect(beoordeelTaak(MAAND, uurGeleden(24 * 36), run(HARTSLAG_ACTIE.geslaagd, 24 * 36), NU).kleur).toBe("rood");
    expect(beoordeelTaak(DAG, null, run(HARTSLAG_ACTIE.mislukt, 2), NU).tekst).toContain("Nog nooit gelukt");
  });

  it("amber als de laatste run mislukte of bleef hangen, groen als hij nu draait", () => {
    expect(beoordeelTaak(DAG, uurGeleden(26), run(HARTSLAG_ACTIE.mislukt, 2), NU).tekst).toBe("De laatste keer mislukt.");
    expect(beoordeelTaak(DAG, uurGeleden(26), run(HARTSLAG_ACTIE.gestart, 2), NU).tekst).toContain("niet afgemaakt");
    expect(beoordeelTaak(DAG, uurGeleden(24), run(HARTSLAG_ACTIE.gestart, 0.1), NU).tekst).toBe("Draait nu.");
    // Eerste run ooit, nog bezig: niet rood.
    expect(beoordeelTaak(DAG, null, run(HARTSLAG_ACTIE.gestart, 0.1), NU).kleur).toBe("groen");
  });

  it("zet alleen rode taken in de mail", () => {
    const statussen: TaakStatus[] = [
      { taak: DAG, laatstGeslaagd: uurGeleden(40), kleur: "rood", tekst: "Al 40 uur niet gelukt." },
      { taak: MAAND, laatstGeslaagd: null, kleur: "amber", tekst: "Nog geen run vastgelegd." },
    ];
    const regels = achterstalligTekst(achterstalligeTaken(statussen), () => "9 dec");
    expect(regels).toEqual(["- Taak X: Al 40 uur niet gelukt. Laatst gelukt 9 dec."]);
  });
});

describe("back-up en foutenmail", () => {
  it("beoordeelt de laatste back-upcontrole", () => {
    expect(beoordeelBackup(null, NU).kleur).toBe("amber");
    expect(beoordeelBackup({ op: uurGeleden(24), ok: false }, NU).kleur).toBe("rood");
    expect(beoordeelBackup({ op: uurGeleden(24 * 40), ok: true }, NU).kleur).toBe("rood");
    expect(beoordeelBackup({ op: uurGeleden(24 * 10), ok: true }, NU).kleur).toBe("groen");
  });

  it("beoordeelt het laatste foutenoverzicht", () => {
    expect(beoordeelFoutenmail(null).kleur).toBe("amber");
    expect(beoordeelFoutenmail(uurGeleden(3)).kleur).toBe("groen");
  });
});

describe("foutenmail met achterstallige taken", () => {
  const opties = { sinds: new Date(uurGeleden(24)), basisUrl: "https://x.nl", datumTijd: () => "gisteren" };

  it("mailt ook zonder fouten als een taak achterloopt", () => {
    const m = maakOverzichtMail([], { ...opties, achterstallig: ["- Taak X: Al 40 uur niet gelukt."] });
    expect(m.onderwerp).toBe("Foutenoverzicht: 1 geplande taak te lang niet gelukt");
    expect(m.details).toContain("- Taak X: Al 40 uur niet gelukt.");
    expect(m.details).toContain("https://x.nl/admin/status");
    expect(m.details).toContain("Geen nieuwe open fouten");
  });
});

describe("opruimGrens", () => {
  it("rekent het aantal dagen terug", () => {
    expect(opruimGrens(NU, 90).toISOString()).toBe("2026-09-11T12:00:00.000Z");
  });
});
