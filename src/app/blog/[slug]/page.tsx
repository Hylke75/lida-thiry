import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogBeeld, berichtBeeld } from "@/components/blog/BlogKaart";
import { KopieerLink } from "@/components/blog/KopieerLink";
import { Opmaak } from "@/components/Opmaak";
import { InhoudProza } from "@/components/site/InhoudProza";
import { haalBericht, haalGerelateerd } from "@/lib/blog/publiek";
import { leestijdMinuten, metaOmschrijving } from "@/lib/blog/regels";
import { blogHref, formatteerDatum } from "@/lib/blog/lijst";
import { deelLinks } from "@/lib/blog/delen";
import { blogPostingJsonLd } from "@/lib/blog/structuur";
import { deelMetadata } from "@/lib/seo/delen";
import { alsGraaf, kruimelpadJsonLd, veiligeJson } from "@/lib/seo/structuur";
import { leesBedrijfsnaam, leesWebsite } from "@/lib/website/lees";
import { rssTitel } from "@/lib/website/seo";
import { leesSectie } from "@/lib/inhoud/lees";
import { BLOG_ARTIKEL } from "@/lib/inhoud/groepen/blog";
import { veiligeLink } from "@/lib/website/weergave";
import { NIEUWSBRIEF_AANMELDEN } from "@/lib/inhoud/groepen/nieuwsbrief";
import { afmetingenVoorTekst } from "@/lib/media/publiek";
import { siteUrl } from "@/lib/site";
import { NieuwsbriefAanmelden } from "@/components/NieuwsbriefAanmelden";
import { inhoudsopgave } from "@/lib/inhoud/opmaak";
import { eersteBestaandeLink } from "@/lib/website/links";
import "./artikel.css";

// ISR: elk bericht wordt bij het eerste bezoek gerenderd en daarna uit de cache
// geserveerd. De gegevens hebben de tag "blog" met een levensduur van 120 s; de
// pagina neemt die kortste levensduur over (onder de 300 hieronder). Opslaan in
// het beheer ververst de pagina direct (tag + revalidatePath). Ook een "nog niet
// gepubliceerd" (404) voor een ingepland bericht blijft dus hooguit ~4 minuten staan. generateStaticParams
// geeft bewust een lege lijst: niets wordt tijdens de build gerenderd (de
// database is dan niet nodig), maar elke pagina valt wel onder ISR.
export const revalidate = 300;

export function generateStaticParams(): { slug: string }[] {
  return [];
}

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const [b, site] = await Promise.all([haalBericht(slug), leesWebsite()]);
  if (!b) return { title: "Bericht niet gevonden", robots: { index: false } };
  const titel = b.seo_titel.trim() || b.titel;
  const omschrijving = metaOmschrijving(b);
  const beeld = berichtBeeld(b);
  return {
    title: titel,
    description: omschrijving,
    authors: [{ name: b.auteur || site.standaardAuteur }],
    keywords: b.tags.length ? b.tags : undefined,
    alternates: {
      canonical: `/blog/${b.slug}`,
      types: { "application/rss+xml": [{ url: "/blog/rss.xml", title: rssTitel("Blog", site.korteNaam) }] },
    },
    ...deelMetadata(site, {
      titel,
      omschrijving,
      url: `/blog/${b.slug}`,
      beeld: beeld ? { url: beeld.url, alt: beeld.alt } : null,
      artikel: {
        publishedTime: b.gepubliceerd_op ?? undefined,
        modifiedTime: b.bijgewerkt_op,
        authors: [b.auteur || site.standaardAuteur],
        section: b.categorie ?? undefined,
        tags: b.tags,
      },
    }),
  };
}

/**
 * De titel zoals in het ontwerp: het deel na een gedachtestreepje (" – ") komt
 * cursief op een eigen regel ("Feestelijke kleding is de dresscode / – wat trek je aan?").
 */
function titelDelen(titel: string): { hoofd: string; staart: string | null } {
  const m = /^(.+?)\s+([–—-]\s*.+)$/.exec(titel.trim());
  if (!m || m[1].length < 8) return { hoofd: titel, staart: null };
  return { hoofd: m[1], staart: m[2] };
}

/** Initialen van de auteur voor het rondje naast de naam. */
function initialen(naam: string): string {
  return naam
    .split(/\s+/)
    .map((w) => w.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default async function BlogBerichtPagina({ params }: { params: Params }) {
  const { slug } = await params;
  const b = await haalBericht(slug);
  if (!b) notFound();

  const [t, nieuwsbrief, gerelateerd, afmetingen, site, uitgever, overLink] = await Promise.all([
    leesSectie(BLOG_ARTIKEL),
    leesSectie(NIEUWSBRIEF_AANMELDEN),
    haalGerelateerd(b, 3),
    afmetingenVoorTekst(b.inhoud),
    leesWebsite(),
    leesBedrijfsnaam(),
    eersteBestaandeLink("/over-mij", "/contact"),
  ]);
  const auteur = b.auteur || site.standaardAuteur;

  const basis = siteUrl();
  const url = `${basis}/blog/${b.slug}`;
  const beeld = berichtBeeld(b);
  const jsonLd = blogPostingJsonLd({
    titel: b.seo_titel.trim() || b.titel,
    omschrijving: metaOmschrijving(b),
    url,
    afbeelding: beeld?.url,
    gepubliceerdOp: b.gepubliceerd_op ?? b.aangemaakt_op,
    bijgewerktOp: b.bijgewerkt_op,
    auteur,
    uitgever,
    tags: b.tags,
    categorie: b.categorie,
    siteUrl: basis,
  });
  const breadcrumbs = kruimelpadJsonLd(basis, [
    { naam: "Home", pad: "/" },
    { naam: "Blog", pad: "/blog" },
    { naam: b.titel, pad: `/blog/${b.slug}` },
  ]);

  const opgave = inhoudsopgave(b.inhoud);
  const { hoofd, staart } = titelDelen(b.titel);
  const ctaLink = veiligeLink(t.cta_link, "/figuurtest");

  return (
    <main className="lt-artikel">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: veiligeJson(alsGraaf([jsonLd, breadcrumbs])) }} />

      <article aria-labelledby="titel">
        <div className="article-hero">
          <div className="wrap">
            <nav className="crumb" aria-label="Kruimelpad">
              <ol>
                <li>
                  <Link href="/">Home</Link>
                </li>
                <li>
                  <Link href="/blog">Blog</Link>
                </li>
                {b.categorie && (
                  <li>
                    <Link href={blogHref({ categorie: b.categorie })}>{b.categorie}</Link>
                  </li>
                )}
              </ol>
            </nav>
            <div className={`feature${b.omslag_url ? "" : " zonder-beeld"}`}>
              <div>
                <h1 id="titel" className={b.titel.length > 70 ? "lang" : undefined}>
                  {hoofd} {staart && <em>{staart}</em>}
                </h1>
                {b.samenvatting && <p className="intro">{b.samenvatting}</p>}
                <div className="author">
                  <span className="author-mark" aria-hidden="true">
                    {initialen(auteur)}
                  </span>
                  <Link href={overLink}>{auteur}</Link>
                  {b.gepubliceerd_op && (
                    <>
                      <span aria-hidden="true">·</span>
                      <time dateTime={b.gepubliceerd_op}>{formatteerDatum(b.gepubliceerd_op)}</time>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{leestijdMinuten(b.inhoud)} min lezen</span>
                </div>
              </div>
              {b.omslag_url && (
                <figure className="feature-image">
                  <BlogBeeld bericht={b} prioriteit sizes="(min-width: 731px) 560px, 100vw" className="aspect-[4/3] w-full" />
                </figure>
              )}
            </div>
          </div>
        </div>

        <div className={`wrap story-shell${opgave.length ? "" : " zonder-index"}`}>
          {opgave.length > 0 && (
            <nav className="index" aria-label="In dit artikel">
              <strong>In dit artikel</strong>
              <ul>
                {opgave.map((k) => (
                  <li key={k.id}>
                    <a href={`#${k.id}`}>{k.tekst}</a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <div className="story">
            <InhoudProza>
              <Opmaak tekst={b.inhoud} afmetingen={afmetingen} ankers beeldSizes="(min-width: 760px) 690px, 100vw" />
            </InhoudProza>

            {b.categorieen.length > 0 && (
              <p className="categorieen">
                {b.categorieen.length === 1 ? "Categorie" : "Categorieën"}:{" "}
                {b.categorieen.map((c, i) => (
                  <span key={c}>
                    {i > 0 && ", "}
                    <Link href={blogHref({ categorie: c })}>{c}</Link>
                  </span>
                ))}
              </p>
            )}

            {b.tags.length > 0 && (
              <ul className="tags" aria-label="Onderwerpen">
                {b.tags.map((tag) => (
                  <li key={tag}>
                    <Link href={blogHref({ tag })}>{tag.charAt(0).toUpperCase() + tag.slice(1)}</Link>
                  </li>
                ))}
              </ul>
            )}

            <section className="share" aria-labelledby="delen">
              <p id="delen">
                <strong>{t.delen_label}</strong>
              </p>
              <div className="share-actions">
                <KopieerLink url={url} teksten={{ kopieer: t.kopieer, gekopieerd: t.gekopieerd, vraag: t.kopieer_vraag }} />
                {deelLinks(url, b.titel).map((d) => (
                  <a key={d.id} href={d.href} {...(d.id === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
                    {d.label}
                    {d.id !== "email" && <span className="sr-only"> (opent in nieuw venster)</span>}
                  </a>
                ))}
              </div>
            </section>
          </div>
        </div>
      </article>

      {/* Oproep tot de test (teksten: Beheer → Teksten → Blog → Onder elk bericht). */}
      <aside className="wrap" aria-label="Figuurtest">
        <div className="test-banner">
          <div>
            <h2>{t.cta_titel}</h2>
            {t.cta_tekst && <p>{t.cta_tekst}</p>}
          </div>
          <Link className="button" href={ctaLink}>
            {t.cta_knop} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </aside>

      {gerelateerd.length > 0 ? (
        <section className="wrap read-more" aria-labelledby="lees-ook">
          <div className="related-head">
            <h2 id="lees-ook">{t.lees_ook}</h2>
            <Link className="arrow" href="/blog">
              {t.alle_artikelen} →
            </Link>
          </div>
          <div className="related">
            {gerelateerd.map((g) => (
              <Link key={g.id} href={`/blog/${g.slug}`}>
                {g.categorie && <small>{g.categorie}</small>}
                <h3>{g.titel}</h3>
                <span aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <div className="read-more" />
      )}

      <section className="newsletter" aria-label="Nieuwsbrief">
        <div className="wrap">
          <NieuwsbriefAanmelden
            weergave="paneel"
            teksten={{ ...nieuwsbrief, titel: t.nieuwsbrief_titel || nieuwsbrief.titel }}
            toestemming={<Opmaak tekst={nieuwsbrief.toestemming_tekst} />}
          />
        </div>
      </section>
    </main>
  );
}
