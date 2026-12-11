import { describe, expect, it } from "vitest";
import {
  htmlNaarTekst,
  maakAbsoluut,
  ontvangerVariabelen,
  renderNieuwsbrief,
  schoonHtml,
  valideerBlokken,
  controleerVoorVerzenden,
  vertaalMergeTags,
  type Blok,
} from "../nieuwsbrief/blokken";
import { opmaakNaarMailTekst } from "../inhoud/opmaak";
import { beschrijfDoelgroep, normaliseerDoelgroep } from "../nieuwsbrief/doelgroep";
import { analyseerImport } from "../nieuwsbrief/csv";
import { CAMPAGNE_SJABLONEN, vindCampagneSjabloon } from "../nieuwsbrief/campagne-sjablonen";
import { ontleedInteresses, tagsNaVoorkeuren } from "../nieuwsbrief/contactregels";
import { beschrijfMoment } from "../nieuwsbrief/sjablonen";

const basis = {
  preheader: "",
  ontvanger: { naam: "Anna de Vries", email: "anna@voorbeeld.nl" },
  afmeldUrl: "https://site.nl/nieuwsbrief/afmelden/abc",
  afzender: { naam: "Lida", adres: null },
};

describe("Mailchimp-samenvoegcodes", () => {
  it("zet *|FNAME|* en andere codes om, laat onbekende staan", () => {
    expect(vertaalMergeTags("Hoi *|FNAME|* *|LNAME|* (*|EMAIL|*) *|ONBEKEND|*")).toBe("Hoi {voornaam} {achternaam} ({email}) *|ONBEKEND|*");
  });

  it("achternaam is alles na de voornaam", () => {
    expect(ontvangerVariabelen({ naam: "Anna  de Vries", email: "a@b.nl" })).toMatchObject({ voornaam: "Anna", achternaam: "de Vries" });
    expect(ontvangerVariabelen({ naam: null, email: "a@b.nl" })).toMatchObject({ voornaam: "daar", achternaam: "" });
  });

  it("werkt in onderwerp en tekst", () => {
    const r = renderNieuwsbrief({ ...basis, onderwerp: "Voor *|FNAME|*", blokken: [{ id: "t", soort: "tekst", tekst: "Dag *|FNAME|*" }] });
    expect(r.onderwerp).toBe("Voor Anna");
    expect(r.html).toContain("Dag Anna");
  });
});

describe("HTML-blok", () => {
  it("verwijdert scripts, iframes, formulieren, on-attributen en javascript:-links", () => {
    const vies =
      '<p onclick="x()">Hoi</p><script>alert(1)</script><iframe src="https://x"></iframe><form><input></form>' +
      '<a href="javascript:alert(1)">a</a><img src="data:text/html;base64,xx"><style>p{}</style><!-- c --><scr<script>ipt>x</script>';
    const schoon = schoonHtml(vies);
    expect(schoon).not.toMatch(/<script|<iframe|<form|<input|onclick|javascript:|data:|<style|<!--/i);
    expect(schoon).toContain("<p>Hoi</p>");
  });

  it("wordt bij het valideren opgeschoond en telt als inhoud", () => {
    const { blokken } = valideerBlokken([{ id: "h", soort: "html", html: '<p>Welkom</p><script>x</script>' }]);
    expect(blokken).toEqual([{ id: "h", soort: "html", html: "<p>Welkom</p>" }]);
    expect(controleerVoorVerzenden({ onderwerp: "x", blokken })).toEqual([]);
  });

  it("vult variabelen veilig in, ook *|UNSUB|*", () => {
    const blok: Blok = { id: "h", soort: "html", html: '<p>Hoi *|FNAME|*</p><a href="*|UNSUB|*">weg</a>' };
    const r = renderNieuwsbrief({
      ...basis,
      ontvanger: { naam: "<b>Anna</b>", email: "a@b.nl" },
      onderwerp: "x",
      blokken: [blok],
    });
    expect(r.html).toContain("Hoi &lt;b&gt;Anna&lt;/b&gt;");
    expect(r.html).toContain(`href="${basis.afmeldUrl}"`);
  });

  it("platte tekst van HTML houdt alinea's en links", () => {
    expect(htmlNaarTekst('<p>Een <a href="https://x.nl">link</a></p><p>Twee&amp;drie<br>vier</p><ul><li>a</li><li>b</li></ul>')).toBe(
      "Een link (https://x.nl)\n\nTwee&drie\nvier\n\n- a\n\n- b",
    );
  });
});

describe("links en webversie", () => {
  it("maakt interne paden absoluut, laat // en volledige adressen staan", () => {
    expect(maakAbsoluut('<a href="/pakketten">x</a><a href="//x.nl">y</a><a href="https://a.nl">z</a><img src="/b.png">', "https://site.nl/")).toBe(
      '<a href="https://site.nl/pakketten">x</a><a href="//x.nl">y</a><a href="https://a.nl">z</a><img src="https://site.nl/b.png">',
    );
  });

  it("interne links in tekstblokken worden volledig en gemeten", () => {
    const r = renderNieuwsbrief({
      ...basis,
      onderwerp: "x",
      blokken: [{ id: "t", soort: "tekst", tekst: "Zie [de pakketten](/pakketten)." }],
      basisUrl: "https://site.nl",
      volgLink: (u) => `https://site.nl/api/nb/k/1?u=${encodeURIComponent(u)}`,
    });
    expect(r.html).toContain(`href="https://site.nl/api/nb/k/1?u=${encodeURIComponent("https://site.nl/pakketten")}"`);
    expect(r.tekst).toContain("de pakketten (https://site.nl/pakketten)");
  });

  it("toont de webversielink in HTML en platte tekst", () => {
    const r = renderNieuwsbrief({ ...basis, onderwerp: "x", blokken: [{ id: "t", soort: "tekst", tekst: "Hoi" }], webversieUrl: "https://site.nl/api/nb/w/1?s=a" });
    expect(r.html).toContain("Bekijk deze mail in je browser");
    expect(r.tekst.startsWith("Bekijk deze mail in je browser: https://site.nl/api/nb/w/1?s=a")).toBe(true);
  });
});

describe("platte tekst van een mail", () => {
  it("houdt alinea's, lijsten, regels en linkadressen", () => {
    expect(opmaakNaarMailTekst("Hoi {voornaam},\nregel twee\n\n- een\n- [twee](https://x.nl)\n\n1. a\n2. b\n\n## Kop", { voornaam: "Anna" })).toBe(
      "Hoi Anna,\nregel twee\n\n- een\n- twee (https://x.nl)\n\n1. a\n2. b\n\nKOP",
    );
  });

  it("mailto-links tonen het adres", () => {
    expect(opmaakNaarMailTekst("[mail mij](mailto:a@b.nl)")).toBe("mail mij (a@b.nl)");
  });
});

describe("opnieuw sturen naar niet-openers", () => {
  it("bewaart een geldig campagne-id en beschrijft het", () => {
    const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
    const d = normaliseerDoelgroep({ nietGeopendVan: id.toUpperCase() });
    expect(d).toEqual({ nietGeopendVan: id });
    expect(beschrijfDoelgroep(d)).toContain("niet openden");
    expect(normaliseerDoelgroep({ nietGeopendVan: "x" })).toEqual({});
  });
});

describe("import uit Mailchimp", () => {
  it("leest Email Address, First Name, Last Name en TAGS", () => {
    const csv = 'Email Address,First Name,Last Name,TAGS\nanna@voorbeeld.nl,Anna,de Vries,"""klant"",""vip"""\n';
    const a = analyseerImport(csv);
    expect(a.rijen).toEqual([{ regel: 2, email: "anna@voorbeeld.nl", naam: "Anna de Vries", tags: ["klant", "vip"] }]);
  });
});

describe("campagnesjablonen", () => {
  it("leveren geldige blokken met unieke id's", () => {
    for (const s of CAMPAGNE_SJABLONEN) {
      const ruw = s.blokken("https://site.nl");
      const { blokken, fouten } = valideerBlokken(ruw);
      expect(fouten).toEqual([]);
      expect(blokken.map((b) => b.id)).toEqual(ruw.map((b) => b.id));
    }
    expect(vindCampagneSjabloon("bestaat-niet").sleutel).toBe("leeg");
  });
});

describe("voorkeurencentrum (onderwerpen)", () => {
  it("leest onderwerpen per regel, met of zonder eigen tag", () => {
    expect(ontleedInteresses("Kleuradvies\n\nkleur = Kleur en kleuradvies\n kleuradvies \n")).toEqual([
      { tag: "kleuradvies", label: "Kleuradvies" },
      { tag: "kleur", label: "Kleur en kleuradvies" },
    ]);
    expect(ontleedInteresses(null)).toEqual([]);
  });

  it("verandert alleen onderwerp-tags", () => {
    const interesses = ontleedInteresses("kleur = Kleur\nstijl = Stijl");
    expect(tagsNaVoorkeuren(["vip", "kleur"], interesses, ["stijl", "onbekend"])).toEqual(["vip", "stijl"]);
    expect(tagsNaVoorkeuren(["vip", "kleur"], interesses, [])).toEqual(["vip"]);
  });

  it("de afmeldlink kan 'voorkeuren aanpassen' heten", () => {
    const r = renderNieuwsbrief({ ...basis, onderwerp: "x", blokken: [{ id: "t", soort: "tekst", tekst: "Hoi" }], afmeldLabel: "Afmelden of voorkeuren aanpassen" });
    expect(r.html).toContain(">Afmelden of voorkeuren aanpassen</a>");
    expect(r.tekst).toContain("Afmelden of voorkeuren aanpassen: https://site.nl/nieuwsbrief/afmelden/abc");
  });
});

describe("activiteit en tag-trigger", () => {
  it("normaliseert activiteit met een toegestane periode", () => {
    expect(normaliseerDoelgroep({ activiteit: "inactief", activiteitDagen: 180 })).toEqual({ activiteit: "inactief", activiteitDagen: 180 });
    expect(normaliseerDoelgroep({ activiteit: "actief", activiteitDagen: 7 })).toEqual({ activiteit: "actief", activiteitDagen: 90 });
    expect(normaliseerDoelgroep({ activiteit: "x" })).toEqual({});
    expect(beschrijfDoelgroep({ activiteit: "inactief", activiteitDagen: 180 })).toContain("laatste 180 dagen geen mail openden");
  });

  it("beschrijft het moment van een tag-trigger", () => {
    expect(beschrijfMoment("tag", 0, "workshop")).toBe("Direct nadat het contact de tag ‘workshop’ krijgt");
    expect(beschrijfMoment("tag", 2, "")).toBe("2 dagen nadat het contact een tag (kies welke) krijgt");
  });
});
