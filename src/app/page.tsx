import Image from "next/image";
import Link from "next/link";
import type { ComponentProps } from "react";
import { Opmaak } from "@/components/Opmaak";
import { NieuwsbriefAanmelden } from "@/components/NieuwsbriefAanmelden";
import { ArtikelFilter, type ArtikelTegel } from "@/components/homepage/ArtikelFilter";
import { haalReviewSamenvatting } from "@/lib/reviews/publiek";
import { leesPubliekeInstellingen, leesPubliekePrijs } from "@/lib/instellingen";
import { leesSectie } from "@/lib/inhoud/lees";
import { NIEUWSBRIEF_AANMELDEN } from "@/lib/inhoud/groepen/nieuwsbrief";
import { leesWebsite } from "@/lib/website/lees";
import { normaliseerIndeling } from "@/lib/website/homepage";
import { siteUrl } from "@/lib/site";
import { alsGraaf, faqJsonLd, organisatieJsonLd, testProductJsonLd, veiligeJson, type ReviewSamenvatting } from "@/lib/seo/structuur";
import { formatteerBedrag } from "@/lib/prijs";
import { eersteBestaandeLink } from "@/lib/website/links";
import { haalLaatste } from "@/lib/blog/publiek";
import { kiesPerOnderwerp } from "@/lib/blog/onderwerp";
import { berichtBeeld } from "@/components/blog/BlogKaart";
import "./homepage.css";

// Statisch met ISR: de koopstatus (prijs), de nieuwsbriefteksten en de
// instellingen komen uit de database (datacache met tags; opslaan in het beheer
// vernieuwt de pagina direct). Zonder wijziging elk uur opnieuw opgebouwd.
export const revalidate = 3600;

/** Beelden uit het ontwerppakket, byte voor byte in public/lida-home. */
const BEELD = "/lida-home";

/** Veelgestelde vragen van het ontwerp; ook als gestructureerde gegevens voor zoekmachines. */
const VRAGEN = {
  duur: { vraag: "Hoe lang duurt de test?", antwoord: "Reken op ongeveer 15 tot 20 minuten, inclusief het opmeten en invullen." },
  nodig: {
    vraag: "Wat heb ik nodig?",
    antwoord: "Een flexibel meetlint en dunne, aansluitende kleding. Met iemand erbij gaat het meten makkelijker.",
  },
  verschil: {
    vraag: "Wat is het verschil met persoonlijk stijladvies?",
    antwoord:
      "De figuurtest geeft je advies op basis van je maten en antwoorden. Bij persoonlijk stijladvies bekijkt Lida ook je foto’s en werkt ze zelf je advies uit.",
  },
  gegevens: { vraag: "Waar vind ik informatie over mijn gegevens?", antwoord: "Zie de privacyverklaring van de figuurtest." },
} as const;

/** Een link naar een route van deze site gaat via next/link; ankers en externe adressen als gewone <a>. */
function SiteLink({ href, ...rest }: ComponentProps<"a"> & { href: string }) {
  return href.startsWith("/") ? <Link href={href} {...rest} /> : <a href={href} {...rest} />;
}

/**
 * De homepage, volgens het ontwerp uit het overdrachtspakket (bron/index.html):
 * intro, drie advieskeuzes, figuurtest met voorbeeldadvies, artikelen (de
 * nieuwste blogberichten) met filter, werkwijze, veelgestelde vragen, Over Lida
 * en voettekst, plus het zwevende menu met de ankers op deze pagina. Bovenaan
 * staat de gewone kop van de site met het menu. De opmaak staat in
 * ./homepage.css (alleen binnen .lt-home). De gewone voettekst staat hier niet
 * (zie heeftEigenVoettekst).
 *
 * Links naar de adviesdiensten, Over Lida en de artikelen gaan naar de pagina's
 * op deze site; bestaat zo'n pagina (nog) niet, dan naar het adres uit het ontwerp.
 * De koopstatus onder "Zo werkt de figuurtest" volgt de prijs in het beheer.
 * De nieuwsbriefinschrijving (Beheer → Website → Homepage, blok Nieuwsbrief)
 * staat onder de hoofdinhoud.
 */
export default async function Home() {
  const site = await leesWebsite();
  const toontNieuwsbrief = normaliseerIndeling(site.homepageIndeling).some((i) => i.blok === "nieuwsbrief" && i.zichtbaar);

  const [nieuwsbrief, berichten, kleuradvies, stijladvies, overLida] = await Promise.all([
    leesSectie(NIEUWSBRIEF_AANMELDEN),
    haalLaatste(40),
    eersteBestaandeLink("/kleuradvies-op-afstand", "https://lidathiry.nl/kleuradvies-op-afstand/"),
    eersteBestaandeLink("/stijladvies-op-afstand", "https://lidathiry.nl/stijladvies-op-afstand/"),
    eersteBestaandeLink("/over-mij", "https://lidathiry.nl/lidathiry/"),
  ]);
  // Overgenomen artikelen van de oude site (de oude adressen verwijzen hierheen door).
  const grijsHaar = "/blog/naar-een-ander-kleurenpalet-overgaan";
  const jaslengte = "/blog/kort-middendeel-en-korte-bovenbenen";

  let prijsCent: number | null = null;
  let valuta = "EUR";
  try {
    const prijs = await leesPubliekePrijs();
    valuta = prijs.valuta;
    prijsCent = prijs.prijsCent;
  } catch {
    prijsCent = null;
  }
  const status = prijsCent
    ? `De figuurtest is te bestellen voor ${formatteerBedrag(prijsCent, valuta)}.`
    : "De figuurtest is momenteel nog niet te bestellen.";

  const ontwerpTegels: ArtikelTegel[] = [
    { onderwerp: "pasvorm", href: "#figuurtest", beeld: `${BEELD}/figuurtest.webp`, label: "Welke kleding past bij jouw figuur?" },
    { onderwerp: "kleur", href: kleuradvies, beeld: `${BEELD}/kleurstalen.webp`, label: "Welke tinten staan jou?" },
    { onderwerp: "stijl", href: stijladvies, beeld: `${BEELD}/garderobe.webp`, label: "Een frisse blik op je kledingstijl" },
    { onderwerp: "kleur", href: grijsHaar, beeld: `${BEELD}/grijs-haar.webp`, label: "Welke kleuren draag je bij grijs haar?" },
    { onderwerp: "pasvorm", href: jaslengte, beeld: `${BEELD}/jaslengte.webp`, label: "Wat doet de lengte van je jasje?" },
    { onderwerp: "stijl", href: "#voorbeeld", beeld: `${BEELD}/voorbeeldadvies.webp`, label: "Bekijk een voorbeeld van het kledingadvies" },
  ];
  // De artikelen zijn de nieuwste blogberichten: twee per onderwerp (Pasvorm,
  // Kleur, Stijl, afgeleid uit de categorieën). Zonder berichten (of zonder
  // database) de tegels uit het ontwerp.
  const blogTegels: ArtikelTegel[] = kiesPerOnderwerp(berichten, 2).flatMap(({ bericht, onderwerp }) => {
    const beeld = berichtBeeld(bericht);
    return beeld ? [{ onderwerp, href: `/blog/${bericht.slug}`, beeld: beeld.url, label: bericht.titel }] : [];
  });
  const tegels = blogTegels.length >= 3 ? blogTegels : ontwerpTegels;

  const jsonLd = await structuur({ site, prijsCent, valuta, vragen: Object.values(VRAGEN) });

  return (
    <div className="lt-home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: veiligeJson(alsGraaf(jsonLd)) }} />
      <nav className="dock" aria-label="Op deze pagina">
        <a href="#figuurtest">Figuurtest</a>
        <a href="#persoonlijk">Advies</a>
        <a href="#artikelen">Artikelen</a>
        <a href="#lida">Over Lida</a>
      </nav>
      <main id="inhoud" tabIndex={-1}>
        <section className="hero" aria-labelledby="testintro">
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">Online figuurtest &amp; kledingadvies</p>
              <h1 id="testintro">
                Kleding die past <em>bij jouw figuur.</em>
              </h1>
              <p>
                Welke broek, jas of jurk zit zoals jij het graag hebt? Ontdek welke pasvormen en lengtes bij jouw verhoudingen passen.
                Met praktisch advies voor in je kledingkast én in de winkel.
              </p>
              <div className="actions">
                <a className="button" href="#figuurtest">
                  Bekijk de figuurtest <span aria-hidden="true">→</span>
                </a>
                <a href="#voorbeeld">Bekijk een voorbeeldadvies</a>
              </div>
              <ul className="facts">
                <li>15–20 minuten</li>
                <li>Vanuit huis</li>
                <li>Kledingadvies als PDF</li>
              </ul>
            </div>
            <figure className="photo">
              <span className="orb mint" aria-hidden="true" />
              <span className="orb blue" aria-hidden="true" />
              <span className="orb rose" aria-hidden="true" />
              <span className="orb yellow" aria-hidden="true" />
              {/* Via next/image: per scherm een passende maat (WebP met transparantie blijft behouden). De jas
                  staat in een vak van 490px (mobiel 325px) hoog: ca. 330px (mobiel 220px) breed. */}
              <Image
                src={`${BEELD}/zilvergrijze-jas.webp`}
                alt="Een sculpturale zilvergrijze jas"
                width={634}
                height={950}
                sizes="(min-width: 731px) 330px, 220px"
                loading="eager"
                fetchPriority="high"
              />
            </figure>
          </div>
        </section>

        <section className="routes" id="persoonlijk">
          <div className="wrap">
            <h2>Waar wil je mee beginnen?</h2>
            <div className="cards">
              <article className="card">
                <h3>Wat past bij mijn figuur?</h3>
                <p>Meet jezelf thuis op en krijg kledingadvies op basis van je maten en antwoorden.</p>
                <a href="#figuurtest">Bekijk de online figuurtest →</a>
              </article>
              <article className="card">
                <h3>Welke kleuren staan mij?</h3>
                <p>Lida beoordeelt je foto’s en geeft kleuradvies met een kleurenkaart voor je garderobe.</p>
                <SiteLink href={kleuradvies}>Bekijk persoonlijk kleuradvies →</SiteLink>
              </article>
              <article className="card">
                <h3>Ik wil dat Lida meekijkt</h3>
                <p>Vraag Lida om persoonlijk stijladvies op basis van je foto’s en lichaamsmaten.</p>
                <SiteLink href={stijladvies}>Bekijk persoonlijk stijladvies →</SiteLink>
              </article>
            </div>
          </div>
        </section>

        <section className="wrap detail" id="figuurtest">
          <div>
            <p className="eyebrow">Online figuurtest</p>
            <h2>Dit haal je uit de test.</h2>
            <p>
              Je ziet welke kledingmodellen, lijnen en lengtes aansluiten bij jouw figuur. Gebruik je advies om eerst eens met de kleding te
              proberen die je al hebt.
            </p>
            <ul>
              <li>Je figuurtype op basis van je maten en antwoorden</li>
              <li>Tips over pasvormen en lengtes</li>
              <li>Een PDF om te bewaren of mee te nemen tijdens het winkelen</li>
            </ul>
            <a className="button" href="#werkwijze">
              Bekijk de werkwijze <span aria-hidden="true">↓</span>
            </a>
          </div>
          <figure className="sample" id="voorbeeld">
            <div className="sheet">
              <p className="eyebrow">Voorbeeldadvies</p>
              <h3>Van maat naar pasvorm</h3>
              <p>
                <strong>Broek</strong>
                <br />
                Pas een rechte pijp en een wijder model. Kijk bij beide hoe de stof vanaf je heup valt.
              </p>
              <p>
                <strong>Jasje</strong>
                <br />
                Vergelijk een kort jasje met een langer model over dezelfde broek. Kijk wat de lengte doet met je verhoudingen.
              </p>
              <p>
                <strong>Thuis proberen</strong>
                <br />
                Maak twee foto’s van dezelfde outfit, telkens met een ander jasje. Zo zie je het verschil naast elkaar.
              </p>
            </div>
            <figcaption>Illustratief voorbeeld van de opbouw. De tips in je eigen advies hangen af van je maten en antwoorden.</figcaption>
          </figure>
        </section>

        <section className="gallery" id="artikelen" aria-labelledby="titel">
          <div className="section-title">
            <div className="wrap">
              <h2 id="titel">Kleur, kleding &amp; stijl</h2>
              <p>Ontdek wat bij je past, van de kleur van je trui tot de lengte van je jasje.</p>
            </div>
          </div>
          <ArtikelFilter tegels={tegels} />
          <div className="wrap">
            <p className="gallery-link">
              <Link className="arrow" href="/blog">
                Bekijk alle artikelen →
              </Link>
            </p>
          </div>
        </section>

        <section className="disclosure" id="werkwijze">
          <div className="wrap">
            <div>
              <h2>Zo werkt de figuurtest.</h2>
              <p className="status">{status}</p>
              <div className="actions">
                <Link className="button" href="/figuurtest">
                  Bekijk de testpagina <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
            <ol>
              <li>
                <strong>Leg een flexibel meetlint klaar.</strong> Draag dunne, aansluitende kleding. Iemand die even helpt met meten is handig.
              </li>
              <li>
                <strong>Meet jezelf op en vul de vragen in.</strong> De test gebruikt je lengte, maten en antwoorden om je figuurtype te bepalen.
              </li>
              <li>
                <strong>Bekijk je uitslag en bewaar je advies.</strong> Je ziet je figuurtype na het invullen en krijgt je kledingadvies per
                e-mail.
              </li>
            </ol>
          </div>
        </section>

        <section className="wrap faq" aria-labelledby="vragen">
          <h2 id="vragen">Goed om te weten.</h2>
          <details>
            <summary>{VRAGEN.duur.vraag}</summary>
            <p>{VRAGEN.duur.antwoord}</p>
          </details>
          <details>
            <summary>{VRAGEN.nodig.vraag}</summary>
            <p>{VRAGEN.nodig.antwoord}</p>
          </details>
          <details>
            <summary>{VRAGEN.verschil.vraag}</summary>
            <p>
              De figuurtest geeft je advies op basis van je maten en antwoorden. Bij <SiteLink href={stijladvies}>persoonlijk stijladvies</SiteLink>{" "}
              bekijkt Lida ook je foto’s en werkt ze zelf je advies uit.
            </p>
          </details>
          <details>
            <summary>{VRAGEN.gegevens.vraag}</summary>
            <p>
              Zie de <Link href="/privacy">privacyverklaring</Link> van de figuurtest.
            </p>
          </details>
        </section>

        <section className="about" id="lida">
          <div className="wrap">
            <h2>
              Aangenaam,
              <br />
              ik ben Lida.
            </h2>
            <div>
              <p>
                Ik geef al meer dan twintig jaar imago- en kledingadvies. Na mijn opleiding aan de Academie voor Beeldende Vorming gaf ik les in
                beeldende vakken en kunstgeschiedenis. Daarna volgde ik de opleiding tot imageconsultant.
              </p>
              <p>
                <SiteLink className="arrow" href={overLida}>
                  Meer over Lida Thiry →
                </SiteLink>
              </p>
            </div>
          </div>
        </section>
      </main>

      {toontNieuwsbrief && (
        <section id="nieuwsbrief" aria-label="Nieuwsbrief" className="lt-nieuwsbrief">
          <div className="wrap">
            <NieuwsbriefAanmelden weergave="paneel" teksten={nieuwsbrief} toestemming={<Opmaak tekst={nieuwsbrief.toestemming_tekst} />} />
          </div>
        </section>
      )}

      <footer className="foot">
        <div className="wrap">
          <a className="brand" href="#inhoud">
            Lida Thiry<small>Kleur- en kledingadvies</small>
          </a>
          <nav aria-label="Voettekst">
            <Link href="/cadeaubon">Cadeaubon</Link>
            <Link href="/mijn-advies">Mijn advies</Link>
            <Link href="/contact">Contact</Link>
            <Link href="/privacy">Privacy</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

/** Een ingevulde instelling zonder invulplek als "[adres]"; anders null. */
function echt(w: string | null | undefined): string | null {
  const t = w?.trim();
  return t && !t.includes("[") ? t : null;
}

/**
 * Gestructureerde gegevens voor zoekmachines: de organisatie, de test als
 * product met prijs, en de veelgestelde vragen van de pagina.
 */
async function structuur(o: {
  site: Awaited<ReturnType<typeof leesWebsite>>;
  prijsCent: number | null;
  valuta: string;
  vragen: readonly { vraag: string; antwoord: string }[];
}): Promise<Record<string, unknown>[]> {
  const basis = siteUrl();
  let inst: Record<string, string | null> = {};
  try {
    inst = await leesPubliekeInstellingen();
  } catch {
    inst = {};
  }
  // Gemiddelde score uit goedgekeurde reviews (met toestemming); zonder reviews geen score.
  const samenvatting = await haalReviewSamenvatting().catch(() => null);
  const beoordeling: ReviewSamenvatting | null = samenvatting && samenvatting.aantal > 0 ? samenvatting : null;
  const uit: Record<string, unknown>[] = [
    organisatieJsonLd({
      naam: echt(inst.bedrijfsnaam) ?? o.site.volledigeNaam,
      url: basis,
      omschrijving: o.site.omschrijving,
      logo: o.site.logoUrl,
      email: echt(inst.contact_email),
      adres: echt(inst.bedrijf_adres),
      sameAs: o.site.social.map((s) => s.url),
      telefoon: o.site.telefoon,
      werkgebied: o.site.werkgebied,
      type: o.site.bedrijfType,
    }),
    testProductJsonLd({
      naam: echt(inst.product_naam) ?? "Online kledingadviestest",
      omschrijving: o.site.omschrijving,
      url: basis,
      pad: "/figuurtest",
      prijsCent: o.prijsCent,
      valuta: o.valuta,
      afbeelding: o.site.deelAfbeeldingUrl ?? o.site.logoUrl,
      beoordeling,
    }),
  ];
  const faq = faqJsonLd(o.vragen);
  if (faq) uit.push(faq);
  return uit;
}
