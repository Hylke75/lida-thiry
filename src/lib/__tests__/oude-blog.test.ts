import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bepaalLink, htmlNaarOpmaak, kiesCategorieEnTags, type LinkContext } from "../blog/wordpress";
import {
  beeldSleutel,
  berichtIdsInLinks,
  blogRij,
  blogSlugVoorOudAdres,
  controleerOudeBlogUrl,
  normaliseerTitel,
  omslagVan,
  oudeSlugUitPad,
  publicatieMoment,
  suggereerBlogSlug,
  teVolgenPad,
  vindVermoedelijkDubbel,
  yoastSeo,
  type BestaandBericht,
  type WpBlogBericht,
} from "../oude-site/blog-regels";

const fixture = (naam: string): WpBlogBericht =>
  (JSON.parse(readFileSync(new URL(`./fixtures/oude-blog/${naam}.json`, import.meta.url), "utf8")) as WpBlogBericht[])[0];

const budget = fixture("wat-is-een-realistisch-kledingbudget");
const stijlmiddelen = fixture("hoe-kunnen-stijlmiddelen-je-helpen-om-er-beter-uit-te-zien");
const SUPA = "https://abc.supabase.co/storage/v1/object/public/blog";

describe("adres van een oud bericht", () => {
  it("geeft de slug van https://lidathiry.nl/slug/", () => {
    expect(controleerOudeBlogUrl("https://lidathiry.nl/ik-wil-breien/")).toEqual({
      ok: true,
      url: "https://lidathiry.nl/ik-wil-breien/",
      pad: "/ik-wil-breien",
      slug: "ik-wil-breien",
    });
    expect(controleerOudeBlogUrl("https://www.lidathiry.nl/Neutralen-Zijn-Niet-Saai").ok).toBe(true);
  });

  it("weigert andere hosts, diepere paden en de homepage", () => {
    for (const fout of [
      "https://lidathiry.nl/",
      "https://lidathiry.nl/lidathiry.nl/",
      "https://lidathiry.nl/categorie/stijladvies/",
      "https://evil.com/ik-wil-breien/",
      "http://lidathiry.nl/ik-wil-breien/",
      "https://lidathiry.nl/ik_wil_breien/",
      "https://lidathiry.nl/ik-wil-breien/?p=1",
      42,
    ]) {
      expect(controleerOudeBlogUrl(fout).ok, String(fout)).toBe(false);
    }
  });
});

describe("vermoedelijk dubbele berichten", () => {
  const bestaande: BestaandBericht[] = [
    { slug: "stijlmiddelen-kunnen-je-helpen-er-beter-uit-te-zien", titel: "Stijlmiddelen kunnen je helpen er beter uit te zien", samenvatting: "Iets anders.", omslag_url: `${SUPA}/wp/2021/02/IMG_3234-e1632644418294.jpeg` },
    { slug: "neutralen", titel: "Neutralen zijn niet saai – het koel-gedempt kleurtype", samenvatting: "", omslag_url: null },
    {
      slug: "kledingbudget-oud",
      titel: "Een oude titel",
      samenvatting: "Een goed kledingbudget helpt je om keuzes te maken. Je weet wat je kunt besteden, echt waar.",
      omslag_url: null,
    },
  ];

  it("herkent dezelfde titel (zonder accenten, leestekens of sitenaam)", () => {
    expect(normaliseerTitel("Neutralen zijn niet saai &#8211; het koel-gedempt kleurtype - Lida Thiry")).toBe("neutralen zijn niet saai het koel gedempt kleurtype");
    expect(normaliseerTitel("Hoe kunnen stijlmiddelen mij helpen? Vraag van Henriëtte")).toBe("hoe kunnen stijlmiddelen mij helpen vraag van henriette");
    expect(vindVermoedelijkDubbel({ titel: "Neutralen zijn niet saai - het koel-gedempt kleurtype", samenvatting: "", omslagBron: null }, bestaande)).toEqual({
      slug: "neutralen",
      titel: "Neutralen zijn niet saai – het koel-gedempt kleurtype",
      reden: "zelfde titel",
    });
  });

  it("herkent dezelfde omslagfoto, ook als webversie of in een ander formaat", () => {
    const bron = omslagVan(stijlmiddelen, "x")!.bron;
    expect(bron).toBe("https://lidathiry.nl/wp-content/uploads/2021/02/IMG_3234-e1632644418294.jpeg");
    expect(beeldSleutel(bron)).toBe("wp/2021/02/img_3234.jpeg");
    expect(beeldSleutel("https://www.lidathiry.nl/wp-content/uploads/2021/02/IMG_3234-300x200.jpeg")).toBe("wp/2021/02/img_3234.jpeg");
    expect(beeldSleutel(`${SUPA}/opt/wp/2021/02/IMG_3234-e1632644418294.jpeg.webp`)).toBe("wp/2021/02/img_3234.jpeg");
    expect(beeldSleutel(`${SUPA}/opt/wp/2021/02/IMG_3234-e1632644418294.jpeg-400.webp`)).toBe("wp/2021/02/img_3234.jpeg");
    expect(beeldSleutel("https://abc.supabase.co/storage/v1/object/public/media/paginas/1234.jpeg")).toBeNull();
    expect(beeldSleutel(null)).toBeNull();
    const d = vindVermoedelijkDubbel({ titel: htmlTitel(stijlmiddelen), samenvatting: stijlmiddelen.excerpt.rendered, omslagBron: bron }, bestaande);
    expect(d?.slug).toBe("stijlmiddelen-kunnen-je-helpen-er-beter-uit-te-zien");
    expect(d?.reden).toBe("zelfde omslagfoto");
  });

  it("herkent hetzelfde begin van de samenvatting", () => {
    const d = vindVermoedelijkDubbel({ titel: "Wat is een realistisch kledingbudget?", samenvatting: budget.excerpt.rendered, omslagBron: null }, bestaande);
    expect(d).toMatchObject({ slug: "kledingbudget-oud", reden: "zelfde begin van de samenvatting" });
  });

  it("geen dubbel bij een echt nieuw bericht", () => {
    expect(vindVermoedelijkDubbel({ titel: "Ik wil breien", samenvatting: "Lieve volgers, dit blogje gaat over mij.", omslagBron: "https://lidathiry.nl/wp-content/uploads/2026/11/IMG_4896-e1795872514161.jpeg" }, bestaande)).toBeNull();
  });
});

const htmlTitel = (wp: WpBlogBericht) => wp.title.rendered;

describe("omzetten zoals de oorspronkelijke blogimport", () => {
  it("publicatiemoment uit date_gmt", () => {
    expect(publicatieMoment(budget.date_gmt)).toBe("2026-11-21T15:00:50.000Z");
    expect(publicatieMoment("gisteren")).toBeNull();
  });

  it("Yoast: dezelfde titel blijft leeg, een eigen omschrijving komt mee", () => {
    expect(yoastSeo(budget.yoast_head_json, "Wat is een realistisch kledingbudget? Vraag van Bianca")).toEqual({
      seo_titel: "",
      seo_omschrijving: "Wat is een realistisch kledingbudget? Dat is afhankelijk van je inkomen, maar ook van het leven dat je nu leidt",
    });
    // Langer dan 70 tekens maar gelijk aan de titel: niet afgekapt als eigen SEO-titel.
    expect(yoastSeo(stijlmiddelen.yoast_head_json, "Hoe kunnen stijlmiddelen mij helpen om er beter uit te zien? Vraag van Henriëtte").seo_titel).toBe("");
    const eigen = yoastSeo({ title: "Een heel andere en bijzonder lange titel voor Google die echt veel te lang is om te tonen - Lida Thiry" }, "Kort");
    expect(eigen.seo_titel.length).toBeLessThanOrEqual(70);
    expect(eigen.seo_titel).toBe("Een heel andere en bijzonder lange titel voor Google die echt veel te");
  });

  it("maakt de rij voor blog_berichten", () => {
    const omslag = omslagVan(budget, "x")!;
    expect(omslag).toMatchObject({ alt: "Wat is een realistisch kledingbudget", breedte: 1000, hoogte: 555 });
    const termen = budget._embedded!["wp:term"]!.flat();
    const { categorie, tags } = kiesCategorieEnTags(
      termen.filter((t) => t.taxonomy === "category"),
      termen.filter((t) => t.taxonomy === "post_tag"),
      () => undefined,
    );
    const rij = blogRij(budget, { slug: budget.slug, inhoud: "Tekst", omslagUrl: `${SUPA}/wp/2026/11/IMG_4707.jpeg`, omslagAlt: omslag.alt, categorie, categorieen: categorie ? [categorie] : [], tags, gepubliceerdOp: "2026-11-21T15:00:50.000Z" });
    expect(rij).toMatchObject({
      slug: "wat-is-een-realistisch-kledingbudget",
      titel: "Wat is een realistisch kledingbudget? Vraag van Bianca",
      categorie: "Garderobemanagement",
      status: "gepubliceerd",
      gepubliceerd_op: "2026-11-21T15:00:50.000Z",
      omslag_alt: "Wat is een realistisch kledingbudget",
      auteur: "Lida Thiry",
    });
    expect(rij.tags).toContain("kledingbudget");
    expect(rij.samenvatting.startsWith("Een goed kledingbudget helpt je om keuzes te maken.")).toBe(true);
    expect(blogRij(budget, { slug: "x", inhoud: "", omslagUrl: null, omslagAlt: "alt", categorie: null, categorieen: [], tags: [], gepubliceerdOp: "" }).omslag_alt).toBe("");
  });

  it("zet de tekst om met links naar bestaande berichten", () => {
    const ctx: LinkContext = { slugVanId: new Map(), slugs: new Set(["de-stralingskracht-van-een-kleur", "stoffig-imago"]), categorieen: new Map() };
    const opmaak = htmlNaarOpmaak(stijlmiddelen.content.rendered, {
      afbeelding: (src) => `${SUPA}/${src.split("/").pop()}`,
      link: (href) => bepaalLink(href, ctx),
    });
    expect(opmaak).toContain("## Stijlmiddelen kunnen helpen er beter uit te zien");
    expect(opmaak).toContain("[stralingskracht](/blog/de-stralingskracht-van-een-kleur)");
    expect(opmaak).toContain("[Een stof(fig) imago](/blog/stoffig-imago)");
    expect(opmaak).toContain("[lage balans](/een-modeontwerper-en-zijn-muze)");
    expect(opmaak).toMatch(/^!\[[^\]]*\]\(https:\/\/abc\.supabase\.co\/.+IMG_3544\.jpeg\)$/m);
    expect(opmaak).not.toMatch(/lidathiry\.nl|<[a-z]/);
  });

  it("weet welke paden op de oude site nagelopen moeten worden", () => {
    expect(teVolgenPad("/een-modeontwerper-en-zijn-muze")).toBe("/een-modeontwerper-en-zijn-muze");
    expect(teVolgenPad("/stoffig-imago#kop")).toBe("/stoffig-imago");
    expect(teVolgenPad("/blog/stoffig-imago")).toBeNull();
    expect(teVolgenPad("/blog?categorie=x")).toBeNull();
    expect(teVolgenPad("/")).toBeNull();
    expect(teVolgenPad("https://example.com/")).toBeNull();
    expect(teVolgenPad(null)).toBeNull();
    expect(teVolgenPad(false)).toBeNull();
  });

  it("vindt bericht-id's in links als /?p=5732", () => {
    expect(berichtIdsInLinks('<a href="https://www.lidathiry.nl/?p=5732">x</a> <a href="/?page_id=12&amp;p=88">y</a> <a href="/?p=5732">z</a>')).toEqual([5732, 88]);
    expect(berichtIdsInLinks('<a href="/?page_id=12">x</a>')).toEqual([]);
  });
});

describe("doorverwijzingen herstellen", () => {
  const slugs = new Set(["de-preppy-look", "neutralen-zijn-niet-saai", "zo-camoufleer-je-een-buikje"]);

  it("haalt de slug uit een oud pad", () => {
    expect(oudeSlugUitPad("/preppy")).toBe("preppy");
    expect(oudeSlugUitPad("/Preppy/")).toBe("preppy");
    expect(oudeSlugUitPad("/blog/preppy")).toBe("preppy");
    expect(oudeSlugUitPad("/categorie/stijl")).toBeNull();
    expect(oudeSlugUitPad("/")).toBeNull();
  });

  it("herkent een doorverwijzing van de oude site naar een bestaand bericht", () => {
    expect(blogSlugVoorOudAdres("https://lidathiry.nl/zo-camoufleer-je-een-buikje/", slugs)).toBe("zo-camoufleer-je-een-buikje");
    expect(blogSlugVoorOudAdres("https://www.lidathiry.nl/neutralen-zijn-niet-saai", slugs)).toBe("neutralen-zijn-niet-saai");
    expect(blogSlugVoorOudAdres("/de-preppy-look/", slugs)).toBe("de-preppy-look");
    expect(blogSlugVoorOudAdres("https://lidathiry.nl/iets-anders/", slugs)).toBeNull();
    expect(blogSlugVoorOudAdres("https://evil.com/de-preppy-look/", slugs)).toBeNull();
    expect(blogSlugVoorOudAdres("https://lidathiry.nl/categorie/de-preppy-look/", slugs)).toBeNull();
  });

  it("stelt (alleen ter informatie) een gelijkend bericht voor", () => {
    expect(suggereerBlogSlug("preppy", slugs)).toBe("de-preppy-look");
    expect(suggereerBlogSlug("een-buikje", slugs)).toBe("zo-camoufleer-je-een-buikje");
    expect(suggereerBlogSlug("hoge-heup", slugs)).toBeNull();
    expect(suggereerBlogSlug("een-de", slugs)).toBeNull();
    // Gelijkspel: geen suggestie.
    expect(suggereerBlogSlug("look", new Set(["a-look", "b-look"]))).toBeNull();
  });
});
