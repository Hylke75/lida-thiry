import Link from "next/link";
import type { ReactNode } from "react";
import { BeeldPlek } from "@/components/site/BeeldPlek";
import { Pijl, TekstLink } from "@/components/site/Basis";
import { BOVENSCHRIFT, CONTAINER, H3 } from "@/components/site/stijl";

// Onderdelen van de kennisbank-indeling van beheerbare pagina's: kruimelpad,
// kaarten van (onderliggende) pagina's, "Meer over …" en de inhoudsopgave.
// Rustig, zoals de rest van de site (handboek): witte kaarten met een dunne
// warme lijn, een fotoplek met een vaste verhouding, geen verloop.

/** Link in het kruimelpad: ruim genoeg om aan te tikken (zoals bij de blog). */
const KRUIMEL = "inline-flex min-h-8 items-center hover:text-berry hover:underline hover:underline-offset-4";

/** Een pagina als kaart: wat er van een (gepubliceerde) pagina nodig is. */
export interface KaartPagina {
  id: string;
  slug: string;
  titel: string;
  intro: string;
  omslag_url: string | null;
  /** Foto voor de kaart als er geen omslag is (eerste foto in de tekst). */
  kaart_foto?: string | null;
  /** Tekst voor de kaart als er geen intro is (eerste alinea). */
  kaart_tekst?: string;
}

/**
 * Zichtbaar kruimelpad boven de titel: Home / Hoofdpagina / Pagina. De laatste
 * stap is de huidige pagina (geen link, aria-current).
 */
export function Kruimelpad({ items }: { items: readonly { naam: string; href: string }[] }) {
  if (items.length < 2) return null;
  return (
    <nav aria-label="Kruimelpad" className="text-[15px] font-semibold text-ink-soft">
      <ol className="m-0 flex list-none flex-wrap items-center gap-x-2 gap-y-1 p-0">
        {items.map((it, i) => {
          const laatste = i === items.length - 1;
          return (
            <li key={it.href} className="flex min-w-0 items-center gap-x-2">
              {i > 0 && <span aria-hidden="true">/</span>}
              {laatste ? (
                <span aria-current="page" className="inline-flex min-h-8 items-center font-normal break-words">
                  {it.naam}
                </span>
              ) : (
                <Link href={it.href} className={KRUIMEL}>
                  {it.naam}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/**
 * Kaart van een pagina: foto (of een effen zandvlak, zoals het huisstijlhandboek voorschrijft), titel,
 * intro (hooguit drie regels) en "Lees meer". De hele kaart is klikbaar via de
 * titellink (één link per kaart, dus één tabstop); de focusring staat om de kaart.
 */
export function PaginaKaart({ pagina, kop = "h3", sizes }: { pagina: KaartPagina; kop?: "h2" | "h3"; sizes: string }) {
  const Kop = kop;
  const titel = pagina.titel.replace(/\*/g, "");
  const tekst = (pagina.intro.trim() ? pagina.intro : (pagina.kaart_tekst ?? "")).replace(/\s+/g, " ").trim();
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[8px] border border-line bg-white transition-colors hover:border-beeldrand has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-berry">
      <BeeldPlek
        src={pagina.kaart_foto ?? pagina.omslag_url}
        alt=""
        sizes={sizes}
        className="aspect-[1.35/1]"
        beeldKlasse="transition-transform duration-500 motion-safe:group-hover:scale-[1.035]"
      />
      <div className="flex flex-1 flex-col items-start p-5">
        <Kop className={`${H3} mb-2 text-[22px] text-balance break-words hyphens-auto`}>
          <Link
            href={`/${pagina.slug}`}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none group-hover:text-berry group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4"
          >
            {titel}
          </Link>
        </Kop>
        {tekst && <p className="m-0 mb-4 line-clamp-3 text-[15px] leading-[1.6] text-ink-soft">{tekst}</p>}
        <span aria-hidden="true" className="mt-auto inline-flex items-center gap-1 text-[15px] font-bold text-ink group-hover:text-berry">
          Lees meer <Pijl />
        </span>
      </div>
    </article>
  );
}

/** Raster van paginakaarten: 1 kolom op de telefoon, 2 op tablet, 3 met `breed` op desktop. */
export function PaginaKaarten({ paginas, label, breed = false }: { paginas: readonly KaartPagina[]; label: string; breed?: boolean }) {
  return (
    <ul aria-label={label} className={`m-0 grid list-none grid-cols-1 gap-5 p-0 tablet:grid-cols-2 ${breed ? "desktop:grid-cols-3" : ""}`}>
      {paginas.map((p) => (
        <li key={p.id}>
          <PaginaKaart
            pagina={p}
            sizes={breed ? "(min-width: 981px) 380px, (min-width: 641px) 50vw, 100vw" : "(min-width: 760px) 350px, (min-width: 641px) 50vw, 100vw"}
          />
        </li>
      ))}
    </ul>
  );
}

/**
 * "Meer over <hoofdpagina>": onderaan een onderliggende pagina, de andere
 * pagina's onder dezelfde hoofdpagina en een link terug naar die hoofdpagina.
 */
export function MeerOver({ hoofdpagina, paginas }: { hoofdpagina: { slug: string; titel: string }; paginas: readonly KaartPagina[] }) {
  const titel = hoofdpagina.titel.replace(/\*/g, "");
  return (
    <section aria-labelledby="verder-lezen-kop" className="border-t border-line bg-sand py-[56px] tablet:py-[72px]">
      <div className={`${CONTAINER} flex flex-col gap-7`}>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <p className={BOVENSCHRIFT}>Verder lezen</p>
            <h2 id="verder-lezen-kop" className="m-0 font-serif text-[32px] leading-[1.08] font-normal tracking-[-0.015em] text-balance tablet:text-[38px]">
              Meer over {titel}
            </h2>
          </div>
          <TekstLink href={`/${hoofdpagina.slug}`} pijl className="text-[15px]">
            Alles over {titel}
          </TekstLink>
        </div>
        {paginas.length > 0 && <PaginaKaarten paginas={paginas} label={`Meer over ${titel}`} breed />}
      </div>
    </section>
  );
}

/**
 * {inhoudsopgave}: vak "In dit artikel" met de ##-koppen als ankerlinks. Werkt
 * zonder JavaScript (gewone #-links; zacht scrollen staat in globals.css en
 * houdt rekening met wie minder beweging wil).
 */
export function Inhoudsopgave({ koppen }: { koppen: readonly { id: string; tekst: string }[] }): ReactNode {
  if (!koppen.length) return null;
  return (
    <nav aria-labelledby="inhoudsopgave-kop" className="rounded-[8px] border border-line bg-cream px-5 py-5 tablet:px-7 tablet:py-6">
      <p id="inhoudsopgave-kop" className={`${BOVENSCHRIFT} mb-3`}>
        In dit artikel
      </p>
      <ol className="m-0 flex list-none flex-col gap-1 p-0">
        {koppen.map((k) => (
          <li key={k.id}>
            <a
              href={`#${k.id}`}
              className="inline-flex min-h-9 items-start gap-2 py-1 text-[16px] leading-[1.45] font-semibold text-ink underline-offset-4 hover:text-berry hover:underline"
            >
              <span aria-hidden="true" className="text-coral-tekst">
                →
              </span>
              <span>{k.tekst}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
