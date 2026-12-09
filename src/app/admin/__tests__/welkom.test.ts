import { describe, expect, it } from "vitest";
import { groet, voornaamUitEmail } from "../Welkom";

describe("welkom op het overzicht", () => {
  it("groet op de Nederlandse tijd", () => {
    expect(groet(new Date("2026-12-09T07:30:00Z"))).toBe("Goedemorgen"); // 08:30 in Nederland
    expect(groet(new Date("2026-12-09T13:00:00Z"))).toBe("Goedemiddag");
    expect(groet(new Date("2026-12-09T19:00:00Z"))).toBe("Goedenavond");
    expect(groet(new Date("2026-12-09T03:00:00Z"))).toBe("Goedenavond");
  });

  it("haalt alleen een duidelijke voornaam uit het e-mailadres", () => {
    expect(voornaamUitEmail("lida@thiry.nl")).toBe("Lida");
    expect(voornaamUitEmail("Hylke.de.Vries@example.com")).toBe("Hylke");
    expect(voornaamUitEmail("info123@example.com")).toBeNull();
    expect(voornaamUitEmail("a@example.com")).toBeNull();
    expect(voornaamUitEmail(null)).toBeNull();
  });
});
