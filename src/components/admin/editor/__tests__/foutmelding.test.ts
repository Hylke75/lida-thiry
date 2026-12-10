import { afterEach, describe, expect, it, vi } from "vitest";
import { laadFoutTekst, vriendelijkeFout } from "../foutmelding";

describe("vriendelijkeFout", () => {
  // De technische fout gaat naar de console; die houden we hier stil.
  const stil = vi.spyOn(console, "error").mockImplementation(() => {});
  afterEach(() => stil.mockClear());

  it("toont nooit de technische (Engelse) tekst", () => {
    const t = vriendelijkeFout("Opslaan", { message: "relation \"x\" violates check constraint", code: "23514" });
    expect(t).not.toMatch(/relation|constraint/);
    expect(t).toMatch(/^Opslaan is niet gelukt\./);
    expect(stil).toHaveBeenCalled();
  });

  it("herkent veelvoorkomende fouten", () => {
    expect(vriendelijkeFout("Opslaan", { code: "23505", message: "duplicate key" })).toMatch(/bestaat al/);
    expect(vriendelijkeFout("Uploaden", { message: "The object exceeded the maximum allowed size" })).toMatch(/te groot/);
    expect(vriendelijkeFout("Uploaden", new Error("fetch failed"))).toMatch(/geen verbinding/);
  });

  it("kan tegen lege of rare waarden", () => {
    expect(vriendelijkeFout("Opslaan", null)).toMatch(/^Opslaan is niet gelukt\./);
    expect(vriendelijkeFout("Opslaan", "iets")).toMatch(/^Opslaan is niet gelukt\./);
  });

  it("geeft een laadmelding zonder technische tekst", () => {
    expect(laadFoutTekst("De berichten", new Error("JWT expired"))).toBe(
      "De berichten konden niet worden geladen. Vernieuw de pagina. Blijft dit gebeuren? Probeer het later nog een keer.",
    );
  });
});
