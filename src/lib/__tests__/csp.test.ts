import { describe, expect, it } from "vitest";
import { cspRichtlijnen, cspWaarde, supabaseBronnen } from "../csp";

const URL_SUPA = "https://abc.supabase.co";

function richtlijn(naam: string, o: Parameters<typeof cspRichtlijnen>[0] = { supabaseUrl: URL_SUPA }): string[] {
  return cspRichtlijnen(o).find((r) => r[0] === naam)?.slice(1) ?? [];
}

describe("CSP", () => {
  it("haalt de Supabase-hosts uit de URL (https en wss)", () => {
    expect(supabaseBronnen(URL_SUPA)).toEqual({ https: [URL_SUPA], wss: ["wss://abc.supabase.co"] });
    expect(supabaseBronnen("http://127.0.0.1:54321")).toEqual({ https: ["http://127.0.0.1:54321"], wss: ["ws://127.0.0.1:54321"] });
    expect(supabaseBronnen(undefined)).toEqual({ https: [], wss: [] });
    expect(supabaseBronnen("geen url")).toEqual({ https: [], wss: [] });
  });

  it("staat Supabase toe voor verbindingen en houdt frame-ancestors op self", () => {
    expect(richtlijn("connect-src")).toEqual(expect.arrayContaining(["'self'", URL_SUPA, "wss://abc.supabase.co"]));
    expect(richtlijn("frame-ancestors")).toEqual(["'self'"]);
    expect(richtlijn("object-src")).toEqual(["'none'"]);
    expect(richtlijn("form-action")).toContain("https://www.mollie.com");
  });

  it("alleen in ontwikkeling unsafe-eval", () => {
    expect(richtlijn("script-src")).not.toContain("'unsafe-eval'");
    expect(richtlijn("script-src", { supabaseUrl: URL_SUPA, dev: true })).toContain("'unsafe-eval'");
  });

  it("maakt een geldige headerwaarde zonder regeleinden", () => {
    const w = cspWaarde({ supabaseUrl: URL_SUPA });
    expect(w).not.toMatch(/[\n\r]/);
    expect(w.startsWith("default-src 'self'; script-src 'self' 'unsafe-inline'")).toBe(true);
  });
});
