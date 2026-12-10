import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  beeldIdUitHash,
  controleerOudeUrl,
  herkenBeeld,
  magVolgen,
  nieuweSlugVoor,
  oudeHtmlNaarOpmaak,
  onderwerpVoorPagina,
  paginaLink,
  schoneSeoTitel,
  uitHtmlPagina,
  voegBlokVoorOproepIn,
  type PaginaLinkContext,
} from "../oude-site/regels";
import { isTeLangVoorBeheer, leesReview, parseerHomepageReviews, parseerOudeReviews, reviewTekstHash } from "../reviews/oude-site";
import { classificeerOnderwerpen } from "../reviews/regels";
import { kiesReviews, parseerReviewsBlok, reviewsBlokNaam, reviewSleutel } from "../reviews/blok";
import { onbekendeBlokken } from "../paginas/regels";
import { blokLabel } from "../paginas/beheer";
import { parseerOpmaak } from "../inhoud/opmaak";

const fixture = (naam: string) => readFileSync(new URL(`./fixtures/oude-site/${naam}.html`, import.meta.url), "utf8");

const ctx: PaginaLinkContext = {
  paden: new Map([
    ["/kleurengids/het-78colorsystem", "/het-78colorsystem"],
    ["/kleuradvies-op-afstand", "/kleuradvies-op-afstand"],
    ["/kleuradvies", "/kleuradvies"],
    ["/dit-maakt-de-personal-color-card-zo-speciaal", "/dit-maakt-de-personal-color-card-zo-speciaal"],
  ]),
  paginaIds: new Map([[1177, "/kleuradvies"]]),
  paginaSlugs: new Set(["over-mij"]),
  blogSlugs: new Set(["het-kleurcontrast-in-jouw-kleding", "zelf-je-kleurtype-ontdekken"]),
};

const zetOm = (naam: string) =>
  oudeHtmlNaarOpmaak(fixture(naam), {
    afbeelding: (src) => `https://x.supabase.co/storage/v1/object/public/media/paginas/${src.split("/").pop()}`,
    link: (href) => paginaLink(href, ctx),
  });

describe("adressen van de oude site", () => {
  it("staat alleen https://lidathiry.nl en www toe", () => {
    expect(controleerOudeUrl("https://lidathiry.nl/kleuradvies/")).toEqual({ ok: true, url: "https://lidathiry.nl/kleuradvies/", pad: "/kleuradvies" });
    expect(controleerOudeUrl("https://WWW.lidathiry.nl/kleurengids/het-78colorsystem")).toEqual({
      ok: true,
      url: "https://www.lidathiry.nl/kleurengids/het-78colorsystem/",
      pad: "/kleurengids/het-78colorsystem",
    });
    for (const fout of [
      "http://lidathiry.nl/kleuradvies/",
      "https://lidathiry.nl.evil.com/x/",
      "https://evil.com/lidathiry.nl/",
      "https://sub.lidathiry.nl/x/",
      "https://lidathiry.nl:8443/x/",
      "https://user:pw@lidathiry.nl/x/",
      "https://lidathiry.nl/x/?page_id=1",
      "https://lidathiry.nl/x/#y",
      "https://lidathiry.nl/%2e%2e/admin/",
      "file:///etc/passwd",
      "",
      42,
    ]) {
      expect(controleerOudeUrl(fout).ok, String(fout)).toBe(false);
    }
  });

  it("volgt doorverwijzingen alleen binnen de oude site", () => {
    expect(magVolgen("/reviews/", "https://lidathiry.nl/")).toBe("https://lidathiry.nl/reviews/");
    expect(magVolgen("https://www.lidathiry.nl/a", "https://lidathiry.nl/")).toBe("https://www.lidathiry.nl/a");
    expect(magVolgen("https://example.com/a", "https://lidathiry.nl/")).toBeNull();
    expect(magVolgen("http://lidathiry.nl/a", "https://lidathiry.nl/")).toBeNull();
    expect(magVolgen("//169.254.169.254/latest", "https://lidathiry.nl/")).toBeNull();
  });

  it("kiest de slug op de nieuwe site", () => {
    expect(nieuweSlugVoor("/kleurengids/het-78colorsystem")).toBe("het-78colorsystem");
    expect(nieuweSlugVoor("/kleuradvies")).toBe("kleuradvies");
    expect(nieuweSlugVoor("/blog")).toBe("blog-pagina");
    expect(nieuweSlugVoor("/")).toBeNull();
  });
});

describe("links", () => {
  it("herschrijft interne links naar relatieve paden", () => {
    expect(paginaLink("https://www.lidathiry.nl/kleurengids/het-78colorsystem/", ctx)).toBe("/het-78colorsystem");
    expect(paginaLink("https://www.lidathiry.nl/?page_id=1177", ctx)).toBe("/kleuradvies");
    expect(paginaLink("https://lidathiry.nl/het-kleurcontrast-in-jouw-kleding/", ctx)).toBe("/blog/het-kleurcontrast-in-jouw-kleding");
    expect(paginaLink("https://lidathiry.nl/over-mij/", ctx)).toBe("/over-mij");
    expect(paginaLink("https://lidathiry.nl/advies__trashed/contact/", ctx)).toBe("/advies/contact");
    expect(paginaLink("https://lidathiry.nl/iets-anders/", ctx)).toBe("/iets-anders");
    expect(paginaLink("https://nl.pinterest.com/lidathiry/", ctx)).toBe("https://nl.pinterest.com/lidathiry/");
    expect(paginaLink("https://lidathiry.us6.list-manage.com/subscribe?u=1", ctx)).toBe(false);
  });
});

describe("HTML → opmaak (echte pagina's van de oude site)", () => {
  it("kleuradvies-op-afstand: reacties eruit, links relatief, nieuwsbriefbanner weg", () => {
    const o = zetOm("kleuradvies-op-afstand");
    expect(o.hadReacties).toBe(true);
    expect(o.opmaak).not.toMatch(/REACTIES|Veel liefs, Pia|list-manage|lidathiry\.nl/);
    expect(o.opmaak).toContain("[kleurcontrast](/blog/het-kleurcontrast-in-jouw-kleding)");
    expect(o.opmaak).toContain("- Je draagt geen sieraden.");
    // De <pre> is een gewone alinea geworden (cursief vervalt).
    expect(o.opmaak).toContain("De vraag of ik een online kleurenanalyse kan doen");
    expect(o.opmaak).not.toMatch(/!\[/); // de enige afbeelding was de nieuwsbriefbanner
  });

  it("kleuradvies: geen Pinterest-'Bewaren' en geen stijlen", () => {
    const o = zetOm("kleuradvies");
    expect(o.opmaak).not.toMatch(/Bewaren|style=|<span/);
    expect(o.opmaak.startsWith("## Een kleuradvies is een cadeau aan jezelf")).toBe(true);
    expect(o.opmaak).toContain("[Een persoonlijk online kleuradvies](/kleuradvies-op-afstand)");
  });

  it("het-78colorsystem: twee afbeeldingen, lijsten en koppen", () => {
    const o = zetOm("het-78colorsystem");
    expect(o.opmaak.match(/^!\[/gm)).toHaveLength(2);
    expect(o.opmaak).toContain("![De complete gids voor kleurencombinaties, in vier afleveringen(1)](https://x.supabase.co/storage/v1/object/public/media/paginas/kleurschakeringen-basiskleur.png)");
    expect(o.opmaak).toContain("[kleurenanalyse](/kleuradvies)");
    const blokken = parseerOpmaak(o.opmaak);
    // Opsommingen en (sinds <ol> een echte genummerde lijst wordt) genummerde lijsten.
    expect(blokken.filter((b) => b.soort === "lijst" || b.soort === "genummerd").length).toBeGreaterThanOrEqual(3);
    expect(o.opmaak).not.toMatch(/^- \d+\. /m);
  });

  it("analyseer-zelf-je-kleurtype: kop zonder dubbele vetzetting, <pre> in alinea's", () => {
    const o = zetOm("analyseer-zelf-je-kleurtype");
    expect(o.opmaak.startsWith("## Het 12-seizoenensysteem\n")).toBe(true);
    expect(o.opmaak).toContain("**DE PERSONAL COLOR CARD MET HANDLEIDING**\n\nVoor **€35,00**");
    expect(o.opmaak).toContain("[PCC](/dit-maakt-de-personal-color-card-zo-speciaal)");
  });

  it("berichten (een-eigen-kledingstijl, personal-color-card) worden ook omgezet", () => {
    expect(zetOm("een-eigen-kledingstijl").opmaak).toContain("## In zes stappen naar een eigen kledingstijl");
    const pcc = zetOm("dit-maakt-de-personal-color-card-zo-speciaal").opmaak;
    expect(pcc.match(/^!\[/gm)).toHaveLength(2);
    expect(pcc).toContain("[Ontdek je kleurtype in vier stappen](/blog/zelf-je-kleurtype-ontdekken)");
  });

  it("zet het reviewsblok vóór de afsluitende oproep", () => {
    const blok = "reviews_3_willekeurig_kleur";
    const zet = (naam: string) => voegBlokVoorOproepIn(zetOm(naam).opmaak, blok).split("\n\n");
    const na = (naam: string) => {
      const b = zet(naam);
      return b[b.indexOf(`{${blok}}`) + 1];
    };
    expect(na("kleuradvies-op-afstand")).toMatch(/^Wil je een \*\*Persoonlijk online kleuradvies\*\*/);
    expect(na("het-78colorsystem")).toMatch(/^\*\*Lees ook\*\*/);
    expect(na("een-eigen-kledingstijl")).toBe("**Wil je meer weten over de afzonderlijke kledingstijlen?**");
    expect(na("analyseer-zelf-je-kleurtype")).toMatch(/^Kom je er niet uit/);
    expect(na("dit-maakt-de-personal-color-card-zo-speciaal")).toMatch(/^\*\*Voor het KLOA mail je mij foto's\*\*/);
    expect(voegBlokVoorOproepIn("Alleen tekst.", blok)).toBe(`Alleen tekst.\n\n{${blok}}`);
    expect(voegBlokVoorOproepIn("", blok)).toBe(`{${blok}}`);
  });

  it("leest titel en meta uit de gewone HTML-pagina (terugval)", () => {
    const html = `<title>De methode van analyseren - Lida Thiry</title><meta name="description" content="Ik werk met het 78ColorSystem." /><h1 class="entry-title">De methode van analyseren</h1><div class="entry-content"><p>Tekst</p><div class="addtoany_share_save_container"><a href="https://x">Delen</a></div></div><!-- .entry-content -->`;
    const h = uitHtmlPagina(html)!;
    expect(h.titel).toBe("De methode van analyseren");
    expect(h.seoOmschrijving).toBe("Ik werk met het 78ColorSystem.");
    expect(schoneSeoTitel(h.seoTitel)).toBe("De methode van analyseren");
    expect(oudeHtmlNaarOpmaak(h.inhoud, { afbeelding: () => null, link: () => null }).opmaak).toBe("Tekst");
  });
});

describe("afbeeldingen", () => {
  it("herkent het echte type aan de eerste bytes", () => {
    expect(herkenBeeld(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(herkenBeeld(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(herkenBeeld(new TextEncoder().encode("GIF89a...."))).toBe("image/gif");
    expect(herkenBeeld(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(herkenBeeld(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg">'))).toBeNull();
    expect(herkenBeeld(new TextEncoder().encode("<html>"))).toBeNull();
  });

  it("maakt een vaste id in uuid-vorm", () => {
    expect(beeldIdUitHash("a".repeat(64))).toBe("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
  });
});

describe("reviews van de oude site", () => {
  const reviews = parseerOudeReviews(fixture("reviews"));

  it("vindt de tien reviews met de naam waarmee ze ondertekend zijn", () => {
    expect(reviews.map((r) => r.naam)).toEqual(["Karin", "Pia", "Marjo", "Ellen", "Yvet", "Christine", "Bregje", "Anneke", "Sanne", "Lucy"]);
  });

  it("neemt de tekst letterlijk over, zonder aanhef en ondertekening", () => {
    const karin = reviews[0];
    expect(karin.tekst.startsWith("Bedankt voor de STOA, ik ben hier heel blij mee!")).toBe(true);
    expect(karin.tekst.endsWith("Ik ga nu met je adviezen in de hand mijn kast induiken.")).toBe(true);
    expect(karin.tekst).toContain("het werd nu echt tijd"); // "nu</em> e<em>cht" zonder losse spatie
    expect(reviews.find((r) => r.naam === "Bregje")!.tekst.endsWith("mooi bij elkaar passen")).toBe(true);
    for (const r of reviews) {
      expect(r.tekst).not.toMatch(/<|&#|Groet, |^Beste Lida|^Hoi Lida|^Hallo Lida/);
      expect(isTeLangVoorBeheer(r.tekst)).toBe(false);
    }
  });

  it("deelt de reviews in op onderwerp", () => {
    expect(reviews[0].onderwerpen).toEqual(["stijl", "kleding", "afstand"]);
    expect(reviews.find((r) => r.naam === "Ellen")!.onderwerpen).toEqual(["kleur"]);
    expect(classificeerOnderwerpen("Fijn kleuradvies op afstand")).toEqual(["kleur", "afstand"]);
    expect(classificeerOnderwerpen("De STOA hielp me met mijn garderobe")).toEqual(["stijl", "kleding", "afstand"]);
    expect(classificeerOnderwerpen("Heel fijn contact")).toEqual([]);
  });

  it("slaat stukken zonder ondertekening over en ontdubbelt", () => {
    expect(leesReview("Een losse alinea zonder naam aan het eind, die is geen review.")).toBeNull();
    expect(leesReview("Kort. Groet, Anna")).toBeNull();
    const dubbel = parseerOudeReviews("<ul><li>Ik ben heel blij met het advies, echt een aanrader. Groet, Anna</li><li>Ik ben heel blij met het advies, echt een aanrader. Groet, Anna</li></ul>");
    expect(dubbel).toHaveLength(1);
    expect(reviewTekstHash("Een  Tekst")).toBe(reviewTekstHash("een tekst"));
  });

  it("neemt van de homepage alleen een echt reviewsblok mee (geen lezersvraag uit een blogbericht)", () => {
    const blog = `<article class="post"><div class="entry-content"><p><em>Hi Lida, ik moet het met een kleiner inkomen doen en ben nu aan het uitrekenen wat ik nog aan kleding uit kan geven. Heb jij tips daarvoor? Groet, Bianca. </em></p></div></article>`;
    expect(parseerHomepageReviews(blog)).toEqual([]);
    const metBlok = `<section><h2>Wat klanten zeggen</h2><ul><li>Het kleuradvies heeft mijn kast veranderd, dank je wel! – Anna</li></ul></section><article><p>Mooie blog, groet, Bianca</p></article>`;
    expect(parseerHomepageReviews(metBlok).map((r) => r.naam)).toEqual(["Anna"]);
  });
});

describe("reviewsblok", () => {
  it("leest en schrijft de bloknamen", () => {
    expect(parseerReviewsBlok("reviews")).toEqual({ aantal: 3, keuze: "willekeurig", onderwerp: null, ids: [] });
    expect(parseerReviewsBlok("reviews_2_nieuwste_kleur")).toEqual({ aantal: 2, keuze: "nieuwste", onderwerp: "kleur", ids: [] });
    expect(parseerReviewsBlok("reviews_keuze_1a2b3c4d_5e6f7a8b")).toEqual({ aantal: 2, keuze: "gekozen", onderwerp: null, ids: ["1a2b3c4d", "5e6f7a8b"] });
    expect(parseerReviewsBlok("reviews_9")).toBeNull();
    expect(parseerReviewsBlok("reviews_3_willekeurig_onzin")).toBeNull();
    expect(parseerReviewsBlok("reviewsx")).toBeNull();
    expect(reviewsBlokNaam({ aantal: 3, keuze: "willekeurig", onderwerp: "stijl" })).toBe("reviews_3_willekeurig_stijl");
    expect(reviewsBlokNaam({ aantal: 9, keuze: "nieuwste" })).toBe("reviews_6_nieuwste");
    expect(reviewsBlokNaam({ aantal: 1, keuze: "gekozen", ids: ["1A2B3C4D-0000-0000-0000-000000000000"] })).toBe("reviews_keuze_1a2b3c4d");
    for (const naam of ["reviews_3_willekeurig_stijl", "reviews_6_nieuwste", "reviews_keuze_1a2b3c4d"]) {
      expect(reviewsBlokNaam(parseerReviewsBlok(naam)!)).toBe(naam);
    }
  });

  it("is een bekend blok in de editor", () => {
    expect(onbekendeBlokken("{reviews}\n\n{reviews_2_nieuwste}\n\n{reviews_7}", [])).toEqual(["reviews_7"]);
    expect(blokLabel("reviews_3_willekeurig_kleur", [])).toEqual({ label: "Reviews: 3 reviews, willekeurig gekozen (bij voorkeur over kleuradvies en kleuren)", bekend: true });
  });

  const id = (n: number) => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;
  const alle = [
    { id: id(1), tekst: "Mooie kleuren", datum: "2026-01-01", onderwerpen: [] },
    { id: id(2), tekst: "De STOA was top", datum: "2026-03-01", onderwerpen: ["stijl"] },
    { id: id(3), tekst: "Fijn contact", datum: null, onderwerpen: [] },
    { id: id(4), tekst: "Kleuradvies", datum: "2026-02-01", onderwerpen: [] },
  ];

  it("kiest nieuwste, gekozen en op onderwerp (aangevuld met andere)", () => {
    expect(kiesReviews(alle, parseerReviewsBlok("reviews_2_nieuwste")!, "x").map((r) => r.id)).toEqual([id(2), id(4)]);
    expect(kiesReviews(alle, parseerReviewsBlok(`reviews_keuze_${reviewSleutel(id(3))}_${reviewSleutel(id(1))}`)!, "x").map((r) => r.id)).toEqual([id(3), id(1)]);
    const stijl = kiesReviews(alle, parseerReviewsBlok("reviews_2_willekeurig_stijl")!, "x");
    expect(stijl[0].id).toBe(id(2));
    expect(stijl).toHaveLength(2);
    const kleur = kiesReviews(alle, parseerReviewsBlok("reviews_2_nieuwste_kleur")!, "x").map((r) => r.id);
    expect(kleur).toEqual([id(4), id(1)]);
  });

  it("kiest willekeurig maar stabiel per zaad", () => {
    const b = parseerReviewsBlok("reviews_3")!;
    expect(kiesReviews(alle, b, "kleuradvies:2026-12-10")).toEqual(kiesReviews(alle, b, "kleuradvies:2026-12-10"));
    expect(kiesReviews(alle, b, "a")).toHaveLength(3);
    expect(kiesReviews([], b, "a")).toEqual([]);
  });

  it("kiest een onderwerp voor een overgenomen pagina", () => {
    expect(onderwerpVoorPagina("In zes stappen naar een eigen kledingstijl een-eigen-kledingstijl", "", classificeerOnderwerpen)).toBe("stijl");
    expect(onderwerpVoorPagina("De methode van analyseren het-78colorsystem", "Elke kleur heeft eigenschappen", classificeerOnderwerpen)).toBe("kleur");
    expect(onderwerpVoorPagina("Over mij", "Hallo", classificeerOnderwerpen)).toBeNull();
  });
});
