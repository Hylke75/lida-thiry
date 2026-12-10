import { describe, expect, it } from "vitest";
import {
  groepeerFouten,
  maakOverzichtMail,
  MAX_GROEPEN_IN_MAIL,
  vensterStart,
  type OverzichtRij,
} from "../fouten/overzicht";

const NU = new Date("2026-12-10T05:15:00.000Z");
const SINDS = new Date("2026-12-09T05:15:00.000Z");

function rij(o: Partial<OverzichtRij> & { id: string }): OverzichtRij {
  return {
    bron: "server",
    bericht: "Iets ging mis",
    pad: null,
    aantal: 1,
    eerst_op: "2026-12-09T10:00:00.000Z",
    laatst_op: "2026-12-09T10:00:00.000Z",
    ...o,
  };
}

describe("vensterStart", () => {
  it("begint bij het einde van het vorige overzicht", () => {
    expect(vensterStart("2026-12-09T05:15:00.000Z", NU).toISOString()).toBe("2026-12-09T05:15:00.000Z");
  });
  it("zonder vorig overzicht (of ongeldig): 24 uur terug", () => {
    expect(vensterStart(null, NU).toISOString()).toBe("2026-12-09T05:15:00.000Z");
    expect(vensterStart("onzin", NU).toISOString()).toBe("2026-12-09T05:15:00.000Z");
  });
  it("hooguit 14 dagen terug en nooit in de toekomst", () => {
    expect(vensterStart("2026-01-01T00:00:00.000Z", NU).toISOString()).toBe("2026-11-26T05:15:00.000Z");
    expect(vensterStart("2027-01-01T00:00:00.000Z", NU).toISOString()).toBe(NU.toISOString());
  });
});

describe("groepeerFouten", () => {
  it("laat fouten van vóór het venster weg", () => {
    expect(groepeerFouten([rij({ id: "a", laatst_op: "2026-12-08T10:00:00.000Z" })], SINDS)).toEqual([]);
  });

  it("bundelt op melding (spaties en hoofdletters gelijk) en telt op", () => {
    const g = groepeerFouten(
      [
        rij({ id: "a", bericht: "Database  time-out", aantal: 3, pad: "/a", laatst_op: "2026-12-09T12:00:00.000Z" }),
        rij({
          id: "b",
          bericht: "database time-out",
          bron: "cron",
          aantal: 2,
          pad: "/b",
          eerst_op: "2026-12-09T08:00:00.000Z",
          laatst_op: "2026-12-09T20:00:00.000Z",
        }),
      ],
      SINDS,
    );
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({
      aantal: 5,
      bronnen: ["cron", "server"],
      paden: ["/b", "/a"],
      ids: ["b", "a"],
      eerst_op: "2026-12-09T08:00:00.000Z",
      laatst_op: "2026-12-09T20:00:00.000Z",
      nieuw: true,
    });
  });

  it("een melding is alleen nieuw als geen enkele rij van vóór het venster is", () => {
    const g = groepeerFouten(
      [
        rij({ id: "a", bericht: "X" }),
        rij({ id: "b", bericht: "x", eerst_op: "2026-11-01T00:00:00.000Z", laatst_op: "2026-12-09T09:00:00.000Z" }),
      ],
      SINDS,
    );
    expect(g[0].nieuw).toBe(false);
  });

  it("sorteert nieuw eerst, dan op aantal, dan op recentheid", () => {
    const g = groepeerFouten(
      [
        rij({ id: "oud-veel", bericht: "A", aantal: 100, eerst_op: "2026-10-01T00:00:00.000Z" }),
        rij({ id: "nieuw-weinig", bericht: "B", aantal: 1 }),
        rij({ id: "nieuw-veel", bericht: "C", aantal: 7 }),
      ],
      SINDS,
    );
    expect(g.map((x) => x.ids[0])).toEqual(["nieuw-veel", "nieuw-weinig", "oud-veel"]);
  });
});

describe("maakOverzichtMail", () => {
  const opties = { sinds: SINDS, basisUrl: "https://lida.nl", datumTijd: (iso: string) => iso.slice(0, 16) };

  it("noemt aantal, nieuw, eerst/laatst gezien en links naar het beheer", () => {
    const g = groepeerFouten(
      [rij({ id: "abc", bericht: "Mail mislukt", aantal: 4, pad: "/api/x", bron: "cron" })],
      SINDS,
    );
    const m = maakOverzichtMail(g, opties);
    expect(m.onderwerp).toBe("Foutenoverzicht: 1 soort fout (1 nieuw)");
    expect(m.details).toContain("1. [NIEUW] Mail mislukt");
    expect(m.details).toContain("4× · Nachtelijke taak · /api/x");
    expect(m.details).toContain("Eerst gezien 2026-12-09T10:00 · laatst 2026-12-09T10:00");
    expect(m.details).toContain("https://lida.nl/admin/fouten/abc");
    expect(m.details).toContain("Alle open fouten: https://lida.nl/admin/fouten");
  });

  it("kapt af na het maximum aantal groepen", () => {
    const rijen = Array.from({ length: MAX_GROEPEN_IN_MAIL + 3 }, (_, i) => rij({ id: `id${i}`, bericht: `Fout ${i}` }));
    const m = maakOverzichtMail(groepeerFouten(rijen, SINDS), opties);
    expect(m.onderwerp).toContain(`${MAX_GROEPEN_IN_MAIL + 3} soorten fouten`);
    expect(m.details).toContain("En nog 3 andere soort(en).");
  });
});
