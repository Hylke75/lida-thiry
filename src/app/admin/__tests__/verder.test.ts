import { describe, expect, it } from "vitest";
import { isBewerking, kiesKandidaten, maakVerderLijst, tekstTitel, verderLink, wanneerTekst } from "../verder-regels";

const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const C1 = "33333333-3333-4333-8333-333333333333";
const alles = () => true;

describe("verder waar je was", () => {
  it("laat weggooien en downloaden weg", () => {
    expect(isBewerking("pagina.publiceren")).toBe(true);
    expect(isBewerking("tekst.opslaan")).toBe(true);
    expect(isBewerking("pagina.verwijderen")).toBe(false);
    expect(isBewerking("versie.definitief_wissen")).toBe(false);
    expect(isBewerking("contact.exporteren")).toBe(false);
  });

  it("maakt links naar de juiste plek", () => {
    expect(verderLink("pagina", P1)).toBe(`/admin/paginas/${P1}`);
    expect(verderLink("blog", P1)).toBe(`/admin/blog/${P1}`);
    expect(verderLink("campagne", C1)).toBe(`/admin/nieuwsbrief/campagnes/${C1}`);
    expect(verderLink("pagina", "geen-uuid")).toBeNull();
    expect(verderLink("tekst", "website.hero")).toBe("/admin/teksten/website#website-hero");
    expect(verderLink("tekst", "bestaat.niet")).toBeNull();
    expect(tekstTitel("website.hero")).toContain("Bovenaan de homepage");
    expect(tekstTitel("bestaat.niet")).toBeNull();
  });

  it("neemt per onderdeel de nieuwste keer, nieuwste eerst, en alleen wat je mag openen", () => {
    const k = kiesKandidaten(
      [
        { soort: "pagina", id: P1, op: "2026-12-01T10:00:00Z" },
        { soort: "blog", id: P2, op: "2026-12-03T10:00:00Z" },
        { soort: "pagina", id: P1, op: "2026-12-05T10:00:00Z" },
        { soort: "campagne", id: C1, op: "2026-12-04T10:00:00Z" },
        { soort: "order", id: "x", op: "2026-12-09T10:00:00Z" },
        { soort: null, id: P1, op: "2026-12-09T10:00:00Z" },
        { soort: "blog", id: null, op: "2026-12-09T10:00:00Z" },
      ],
      alles,
    );
    expect(k.map((x) => `${x.soort}:${x.op.slice(0, 10)}`)).toEqual(["pagina:2026-12-05", "campagne:2026-12-04", "blog:2026-12-03"]);

    const zonderNieuwsbrief = kiesKandidaten([{ soort: "campagne", id: C1, op: "2026-12-04T10:00:00Z" }], (h) => !h.includes("nieuwsbrief"));
    expect(zonderNieuwsbrief).toEqual([]);
  });

  it("laat onderdelen zonder titel (verwijderd) weg en houdt het bij vijf", () => {
    const kandidaten = Array.from({ length: 8 }, (_, i) => ({
      soort: "pagina" as const,
      id: String(i),
      op: `2026-12-0${9 - i}T10:00:00Z`,
      href: `/admin/paginas/${i}`,
    }));
    const lijst = maakVerderLijst(kandidaten, (_, id) => (id === "1" ? null : `Pagina ${id}`));
    expect(lijst.map((x) => x.titel)).toEqual(["Pagina 0", "Pagina 2", "Pagina 3", "Pagina 4", "Pagina 5"]);
    expect(lijst[0].soortLabel).toBe("Pagina");
  });

  it("zegt wanneer in gewone taal (Nederlandse tijd)", () => {
    const nu = new Date("2026-12-10T12:00:00Z");
    expect(wanneerTekst("2026-12-10T08:05:00Z", nu)).toBe("vandaag om 09:05");
    expect(wanneerTekst("2026-12-09T23:30:00Z", nu)).toBe("vandaag om 00:30");
    expect(wanneerTekst("2026-12-09T08:00:00Z", nu)).toBe("gisteren om 09:00");
    expect(wanneerTekst("2026-12-01T08:00:00Z", nu)).toMatch(/1 dec/);
  });
});
