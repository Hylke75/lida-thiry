import { describe, expect, it } from "vitest";
import {
  cspBericht,
  isCspContentType,
  leesCspRapport,
  MAX_CSP_PER_VERZOEK,
  vereenvoudigGeblokkeerd,
} from "../csp-rapport";
import { cspRichtlijnen, cspWaarde, rapportEindpunten } from "../../csp";
import { meldReden } from "../regels";

const HOST = "www.lida.nl";

function oud(rapport: Record<string, unknown>) {
  return { "csp-report": rapport };
}

function nieuw(body: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return { type: "csp-violation", age: 10, url: `https://${HOST}/blog`, user_agent: "x", body, ...extra };
}

describe("isCspContentType", () => {
  it("accepteert de bekende types, ook met parameters", () => {
    expect(isCspContentType("application/csp-report")).toBe(true);
    expect(isCspContentType("application/reports+json; charset=utf-8")).toBe(true);
    expect(isCspContentType("application/json")).toBe(true);
    expect(isCspContentType("text/plain")).toBe(false);
    expect(isCspContentType(null)).toBe(false);
  });
});

describe("vereenvoudigGeblokkeerd", () => {
  it("houdt alleen de origin of het trefwoord over", () => {
    expect(vereenvoudigGeblokkeerd("https://evil.example/pad/x.js?token=abc")).toBe("https://evil.example");
    expect(vereenvoudigGeblokkeerd("wss://rt.example:443/socket")).toBe("wss://rt.example");
    expect(vereenvoudigGeblokkeerd("inline")).toBe("inline");
    expect(vereenvoudigGeblokkeerd("data:image/png;base64,AAAA")).toBe("data");
    expect(vereenvoudigGeblokkeerd("blob:https://x/1")).toBe("blob");
    expect(vereenvoudigGeblokkeerd("")).toBeNull();
    expect(vereenvoudigGeblokkeerd("%%%")).toBeNull();
  });
});

describe("leesCspRapport", () => {
  it("leest het oude formaat (report-uri)", () => {
    const m = leesCspRapport(
      oud({
        "document-uri": `https://${HOST}/bestellen?email=a@b.nl`,
        "violated-directive": "script-src-elem 'self' https://x",
        "effective-directive": "script-src-elem",
        "blocked-uri": "https://cdn.vreemd.nl/lib.js?v=1",
        "source-file": "https://www.lida.nl/_next/static/chunks/app.js?x=1",
        disposition: "report",
      }),
      HOST,
    );
    expect(m).toEqual([
      {
        richtlijn: "script-src-elem",
        geblokkeerd: "https://cdn.vreemd.nl",
        pagina: "/bestellen",
        bronbestand: "https://www.lida.nl/_next/static/chunks/app.js",
        modus: "report",
      },
    ]);
    expect(cspBericht(m[0])).toBe("CSP-overtreding: script-src-elem blokkeert https://cdn.vreemd.nl (alleen gemeld)");
  });

  it("valt terug op violated-directive en 'inline' bij een leeg geblokkeerd adres", () => {
    const m = leesCspRapport(oud({ "document-uri": `https://${HOST}/`, "violated-directive": "style-src-attr", "blocked-uri": "" }), HOST);
    expect(m[0]).toMatchObject({ richtlijn: "style-src-attr", geblokkeerd: "inline", pagina: "/" });
  });

  it("leest het nieuwe formaat (Reporting API) en slaat andere rapporttypes over", () => {
    const m = leesCspRapport(
      [
        nieuw({ documentURL: `https://${HOST}/blog/x`, effectiveDirective: "img-src", blockedURL: "http://plaatje.nl/a.png", disposition: "enforce" }),
        { type: "deprecation", body: { id: "x" } },
        "rommel",
      ],
      HOST,
    );
    expect(m).toEqual([
      { richtlijn: "img-src", geblokkeerd: "http://plaatje.nl", pagina: "/blog/x", bronbestand: null, modus: "enforce" },
    ]);
  });

  it("laat extensies, vreemde hosts en ongeldige richtlijnen weg", () => {
    const m = leesCspRapport(
      [
        nieuw({ documentURL: `https://${HOST}/`, effectiveDirective: "script-src", blockedURL: "chrome-extension://abc/x.js" }),
        nieuw({ documentURL: `https://${HOST}/`, effectiveDirective: "script-src", sourceFile: "moz-extension://abc/x.js", blockedURL: "eval" }),
        nieuw({ documentURL: "https://andere-site.nl/", effectiveDirective: "script-src", blockedURL: "https://x.nl" }),
        nieuw({ documentURL: `https://${HOST}/`, effectiveDirective: "<script>", blockedURL: "https://x.nl" }),
      ],
      HOST,
    );
    expect(m).toEqual([]);
  });

  it("voegt dubbele meldingen samen en verwerkt er hooguit een paar per verzoek", () => {
    const zelfde = nieuw({ documentURL: `https://${HOST}/`, effectiveDirective: "connect-src", blockedURL: "https://a.nl/1" });
    const nogEens = nieuw({ documentURL: `https://${HOST}/x`, effectiveDirective: "connect-src", blockedURL: "https://a.nl/2" });
    expect(leesCspRapport([zelfde, nogEens], HOST)).toHaveLength(1);
    const veel = Array.from({ length: 30 }, (_, i) =>
      nieuw({ documentURL: `https://${HOST}/`, effectiveDirective: "connect-src", blockedURL: `https://h${i}.nl/` }),
    );
    expect(leesCspRapport(veel, HOST)).toHaveLength(MAX_CSP_PER_VERZOEK);
  });

  it("negeert onzin", () => {
    expect(leesCspRapport(null, HOST)).toEqual([]);
    expect(leesCspRapport({ "csp-report": "x" }, HOST)).toEqual([]);
    expect(leesCspRapport({ iets: 1 }, HOST)).toEqual([]);
  });
});

describe("CSP met rapportage", () => {
  const rapport = { pad: "/api/csp-rapport", groep: "csp" };

  it("voegt report-uri en report-to alleen toe als erom gevraagd wordt", () => {
    expect(cspWaarde({})).not.toContain("report-");
    const r = cspRichtlijnen({ rapport });
    expect(r).toContainEqual(["report-uri", "/api/csp-rapport"]);
    expect(r).toContainEqual(["report-to", "csp"]);
    expect(cspWaarde({ rapport }).endsWith("report-uri /api/csp-rapport; report-to csp")).toBe(true);
  });

  it("maakt de header Reporting-Endpoints", () => {
    expect(rapportEindpunten(rapport)).toBe('csp="/api/csp-rapport"');
  });

  it("mailt niet bij de eerste CSP-melding (openbaar endpoint)", () => {
    expect(meldReden({ bron: "csp", aantal: 1, gemeld_op: null })).toBeNull();
    expect(meldReden({ bron: "server", aantal: 1, gemeld_op: null })).toBe("nieuw");
  });
});
