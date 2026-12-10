import { describe, expect, it } from "vitest";
import { alsBoom, hoofdpaginaFout, kaartFoto, kaartTekst, hoofdpaginaKeuzes, kinderen, nakomelingen, verwantePaginas, voorouders, type BoomKnoop } from "../paginas/boom";
import { leesBijwerkVerzoek, leesPaginaBijwerking, MAX_PAGINAS_PER_VERZOEK, samengevoegdeInvoer } from "../paginas/bijwerk-regels";
import { valideerPagina } from "../paginas/beheer";
import { blogCategorieBlokNaam, blokkenInTekst, onbekendeBlokken, parseerBlogCategorieBlok } from "../paginas/regels";
import { parseerOpmaak } from "../inhoud/opmaak";

const k = (id: string, hoofdpagina_id: string | null, volgorde = 0, titel = id): BoomKnoop => ({ id, titel, volgorde, hoofdpagina_id });

// figuurtypes ─┬─ peer (20)
//              ├─ zandloper (10)
//              └─ appel (10) ── appel-tips
// kleuren (los)
const RIJEN = [k("figuurtypes", null, 10), k("peer", "figuurtypes", 20), k("zandloper", "figuurtypes", 10), k("appel", "figuurtypes", 10), k("appel-tips", "appel"), k("kleuren", null, 20)];

describe("paginastructuur (boom)", () => {
  it("vindt kinderen op volgorde, dan titel", () => {
    expect(kinderen("figuurtypes", RIJEN).map((r) => r.id)).toEqual(["appel", "zandloper", "peer"]);
    expect(kinderen("kleuren", RIJEN)).toEqual([]);
  });

  it("vindt nakomelingen en voorouders (bovenste eerst, hooguit 3 niveaus)", () => {
    expect([...nakomelingen("figuurtypes", RIJEN)].sort()).toEqual(["appel", "appel-tips", "peer", "zandloper"]);
    expect(voorouders("appel-tips", RIJEN).map((r) => r.id)).toEqual(["figuurtypes", "appel"]);
    const diep = [k("a", null), k("b", "a"), k("c", "b"), k("d", "c"), k("e", "d")];
    expect(voorouders("e", diep).map((r) => r.id)).toEqual(["b", "c", "d"]);
  });

  it("stopt het kruimelpad bij een hoofdpagina die er niet bij is (concept)", () => {
    const gepubliceerd = RIJEN.filter((r) => r.id !== "appel");
    expect(voorouders("appel-tips", gepubliceerd)).toEqual([]);
  });

  it("geeft verwante pagina's zonder de pagina zelf", () => {
    expect(verwantePaginas("zandloper", RIJEN).map((r) => r.id)).toEqual(["appel", "peer"]);
    expect(verwantePaginas("kleuren", RIJEN)).toEqual([]);
    const veel = [k("o", null), ...Array.from({ length: 9 }, (_, i) => k(`p${i}`, "o", i))];
    expect(verwantePaginas("p0", veel)).toHaveLength(6);
  });

  it("weigert kringlopen en zichzelf als hoofdpagina", () => {
    expect(hoofdpaginaFout("figuurtypes", "figuurtypes", RIJEN)).toMatch(/zichzelf/);
    expect(hoofdpaginaFout("figuurtypes", "appel-tips", RIJEN)).toMatch(/staat zelf al onder/);
    expect(hoofdpaginaFout("appel", "onbekend", RIJEN)).toMatch(/bestaat niet/);
    expect(hoofdpaginaFout("kleuren", "appel-tips", RIJEN)).toBeNull();
    expect(hoofdpaginaFout("kleuren", null, RIJEN)).toBeNull();
  });

  it("biedt als hoofdpagina alles behalve zichzelf en wat eronder staat", () => {
    expect(hoofdpaginaKeuzes("appel", RIJEN).map((r) => r.pagina.id)).toEqual(["figuurtypes", "zandloper", "peer", "kleuren"]);
  });

  it("zet de lijst als boom, ook met een kringloop of ontbrekende hoofdpagina", () => {
    expect(alsBoom(RIJEN).map((r) => `${r.diepte}:${r.pagina.id}`)).toEqual(["0:figuurtypes", "1:appel", "2:appel-tips", "1:zandloper", "1:peer", "0:kleuren"]);
    const raar = [k("x", "y"), k("y", "x"), k("wees", "weg")];
    expect(alsBoom(raar).map((r) => `${r.diepte}:${r.pagina.id}`)).toEqual(["0:wees", "0:x", "1:y"]);
  });
});

describe("pagina valideren: hoofdpagina", () => {
  const basis = { titel: "Peer", slug: "peer" };
  it("laat de hoofdpagina ongemoeid als het veld ontbreekt", () => {
    const v = valideerPagina(basis);
    expect(v.ok && "hoofdpagina_id" in v.waarde).toBe(false);
  });
  it("accepteert een uuid of leeg (= geen), en weigert onzin", () => {
    const id = "0F8FAD5B-D9CB-469F-A165-70867728950E";
    const a = valideerPagina({ ...basis, hoofdpagina_id: id });
    expect(a.ok && a.waarde.hoofdpagina_id).toBe(id.toLowerCase());
    const b = valideerPagina({ ...basis, hoofdpagina_id: "" });
    expect(b.ok && b.waarde.hoofdpagina_id).toBeNull();
    expect(valideerPagina({ ...basis, hoofdpagina_id: "figuurtypes" }).ok).toBe(false);
  });
});

describe("blokken: blogcategorie, inhoudsopgave, onderliggende pagina's", () => {
  it("leest {blog_categorie_<slug>} met optioneel aantal 1–12", () => {
    expect(parseerBlogCategorieBlok("blog_categorie_gezichtsvormen")).toEqual({ slug: "gezichtsvormen", aantal: 6 });
    expect(parseerBlogCategorieBlok("blog_categorie_kleuren-dragen_3")).toEqual({ slug: "kleuren-dragen", aantal: 3 });
    expect(parseerBlogCategorieBlok("blog_categorie_top-10_12")).toEqual({ slug: "top-10", aantal: 12 });
    expect(parseerBlogCategorieBlok("blog_categorie_kleuren_13")).toBeNull();
    expect(parseerBlogCategorieBlok("blog_categorie_kleuren_0")).toBeNull();
    expect(parseerBlogCategorieBlok("blog_categorie_")).toBeNull();
    expect(blogCategorieBlokNaam("kleuren-dragen")).toBe("blog_categorie_kleuren-dragen");
    expect(blogCategorieBlokNaam("kleuren-dragen", 3)).toBe("blog_categorie_kleuren-dragen_3");
  });

  it("herkent de nieuwe blokken in de tekst (ook met streepjes in de categorie)", () => {
    const tekst = "{inhoudsopgave}\n\n## Kop\n\n{onderliggende_paginas}\n\n{blog_categorie_kleuren-dragen}\n\n{iets-anders}";
    expect(blokkenInTekst(tekst)).toEqual(["inhoudsopgave", "onderliggende_paginas", "blog_categorie_kleuren-dragen"]);
    expect(parseerOpmaak(tekst).filter((b) => b.soort === "blok").map((b) => (b as { naam: string }).naam)).toEqual([
      "inhoudsopgave",
      "onderliggende_paginas",
      "blog_categorie_kleuren-dragen",
    ]);
    expect(onbekendeBlokken(tekst, [])).toEqual([]);
    expect(onbekendeBlokken("{blog_categorie_x_99}", [])).toEqual(["blog_categorie_x_99"]);
  });
});

describe("onderhoudsroute paginas-bijwerken: verzoek lezen", () => {
  it("weigert een verzoek zonder (geldige) lijst of met te veel pagina's", () => {
    expect(leesBijwerkVerzoek(null).ok).toBe(false);
    expect(leesBijwerkVerzoek([]).ok).toBe(false);
    expect(leesBijwerkVerzoek({}).ok).toBe(false);
    expect(leesBijwerkVerzoek({ paginas: [] }).ok).toBe(false);
    const teVeel = leesBijwerkVerzoek({ paginas: Array.from({ length: MAX_PAGINAS_PER_VERZOEK + 1 }, (_, i) => ({ slug: `p${i}` })) });
    expect(teVeel.ok).toBe(false);
    expect(leesBijwerkVerzoek({ paginas: Array.from({ length: MAX_PAGINAS_PER_VERZOEK }, (_, i) => ({ slug: `p${i}` })) }).ok).toBe(true);
  });

  it("leest een volledige pagina", () => {
    const r = leesPaginaBijwerking({
      slug: "peer",
      titel: "Peer",
      intro: "Smal boven",
      inhoud: "## Kop",
      hoofdpagina: "/figuurtypes/",
      in_menu: false,
      in_footer: true,
      menu_label: "Peer",
      volgorde: 20,
      seo_titel: "Peerfiguur",
      seo_omschrijving: "Uitleg",
      omslag_url: "https://x.nl/a.jpg",
      omslag_alt: "Silhouet",
      publiceren: true,
      oude_paden: ["/figuur/peer/", " /figuur/peer/ ", ""],
    });
    expect(r).toEqual({
      ok: true,
      waarde: {
        slug: "peer",
        velden: {
          titel: "Peer",
          intro: "Smal boven",
          inhoud: "## Kop",
          menu_label: "Peer",
          seo_titel: "Peerfiguur",
          seo_omschrijving: "Uitleg",
          omslag_alt: "Silhouet",
          in_menu: false,
          in_footer: true,
          volgorde: 20,
          omslag_url: "https://x.nl/a.jpg",
        },
        hoofdpagina: "figuurtypes",
        publiceren: true,
        oude_paden: ["/figuur/peer/"],
      },
    });
  });

  it("laat weggelaten velden weg en kent hoofdpagina null (= geen)", () => {
    expect(leesPaginaBijwerking({ slug: "peer" })).toEqual({ ok: true, waarde: { slug: "peer", velden: {}, publiceren: false, oude_paden: [] } });
    const r = leesPaginaBijwerking({ slug: "peer", hoofdpagina: null, omslag_url: "" });
    expect(r.ok && r.waarde.hoofdpagina).toBeNull();
    expect(r.ok && r.waarde.velden.omslag_url).toBeNull();
  });

  it("meldt per pagina verkeerde soorten, onbekende velden en een ontbrekende slug", () => {
    const r = leesPaginaBijwerking({ titel: 5, in_menu: "ja", volgorde: 1.5, publiceren: "true", oude_paden: "/x", hoofdpagina: 3, kleur: "rood" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.slug).toBeNull();
    expect(r.fouten).toEqual([
      expect.stringMatching(/slug ontbreekt/),
      'Onbekend veld "kleur".',
      "titel moet tekst zijn.",
      "in_menu moet true of false zijn.",
      expect.stringMatching(/volgorde/),
      expect.stringMatching(/hoofdpagina/),
      "publiceren moet true of false zijn.",
      expect.stringMatching(/oude_paden/),
    ]);
    expect(leesPaginaBijwerking({ slug: "peer", hoofdpagina: "peer" }).ok).toBe(false);
    expect(leesPaginaBijwerking({ slug: "peer", oude_paden: Array.from({ length: 21 }, (_, i) => `/p${i}`) }).ok).toBe(false);
  });

  it("gaat door na een foute pagina en meldt een dubbele slug", () => {
    const r = leesBijwerkVerzoek({ paginas: [{ slug: "a" }, { slug: "b", titel: 1 }, { slug: "a" }, "x"] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.paginas.map((p) => p.ok)).toEqual([true, false, false, false]);
    expect(r.paginas[2]).toEqual({ ok: false, slug: "a", fouten: ["Deze pagina staat al eerder in het verzoek."] });
  });

  it("voegt de wijzigingen samen met de huidige pagina (webadres blijft gelijk)", () => {
    const huidig = {
      titel: "Oud",
      slug: "peer",
      intro: "i",
      inhoud: "x",
      omslag_url: null,
      omslag_alt: "",
      in_menu: true,
      in_footer: false,
      menu_label: "",
      volgorde: 5,
      seo_titel: "",
      seo_omschrijving: "",
      niet_indexeren: false,
    };
    const ruw = samengevoegdeInvoer(huidig, { titel: "Nieuw", volgorde: 7 });
    expect(ruw).toMatchObject({ titel: "Nieuw", slug: "peer", intro: "i", in_menu: true, volgorde: 7 });
    expect("hoofdpagina_id" in ruw).toBe(false);
    expect(samengevoegdeInvoer(huidig, {}, null)).toMatchObject({ hoofdpagina_id: null });
    expect(valideerPagina(ruw).ok).toBe(true);
  });
});

describe("kaartFoto en kaartTekst", () => {
  it("neemt de omslag, anders de eerste https-foto uit de tekst", () => {
    expect(kaartFoto("https://x/omslag.jpg", "![a](https://x/b.jpg)")).toBe("https://x/omslag.jpg");
    expect(kaartFoto(null, "Tekst\n\n![Het X-silhouet](https://x/b.jpg)\n\n![c](https://x/c.jpg)")).toBe("https://x/b.jpg");
    expect(kaartFoto("  ", "![a](http://x/b.jpg)")).toBeNull();
    expect(kaartFoto(null, "")).toBeNull();
  });

  it("neemt de intro, anders de eerste gewone alinea zonder opmaak", () => {
    expect(kaartTekst(" Eigen  intro ", "Alinea")).toBe("Eigen intro");
    expect(kaartTekst("", "{inhoudsopgave}\n\n## Kop\n\n- lijst\n\n![f](https://x/f.jpg)\n\nHet **X-silhouet** heeft [een taille](/een-smalle-taille).")).toBe(
      "Het X-silhouet heeft een taille.",
    );
    expect(kaartTekst(null, "## Alleen een kop")).toBe("");
    const lang = kaartTekst("", "woord ".repeat(100));
    expect(lang.length).toBeLessThanOrEqual(320);
    expect(lang.endsWith("…")).toBe(true);
  });
});
