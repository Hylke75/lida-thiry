import Link from "next/link";
import { berichtBeeld, BerichtMeta } from "@/components/blog/BlogKaart";
import type { BlogBericht } from "@/lib/blog/regels";
import { BeeldPlek } from "./BeeldPlek";
import { Pijl, TekstLink } from "./Basis";
import { H3 } from "./stijl";

// De artikelkaart als tegel uit het ontwerp (homepage .tile): foto 1,8:1, het
// onderwerp in kleine kapitalen (gedempt), de titel in de systeemletter met een
// pijl ernaast. De hele kaart is één link (titel als kop erin). Bewust zonder
// extra metadata.

/** Onderwerp boven de titel (.tile-topic). */
const CATEGORIE = "m-0 col-span-2 text-[0.72rem] leading-[1.6] font-bold tracking-[0.09em] text-ink-soft uppercase";

const HOVER_TITEL = "hover:underline hover:decoration-1 hover:underline-offset-4";

export function ArtikelKaart({
  bericht,
  kop = "h3",
  leesVerder = "Lees verder",
  sizes = "(min-width: 981px) 400px, 100vw",
  compact = false,
}: {
  bericht: Pick<BlogBericht, "slug" | "titel" | "categorie" | "omslag_url" | "omslag_alt" | "inhoud">;
  kop?: "h2" | "h3";
  /** Toegankelijke aanvulling op de link (de zichtbare pijl staat er altijd). */
  leesVerder?: string;
  /** Getoonde breedte van de foto (next/image `sizes`). */
  sizes?: string;
  /** Kleinere titel (smalle kolommen, bijv. binnen een pagina). */
  compact?: boolean;
}) {
  const Kop = kop;
  const beeld = berichtBeeld(bericht);
  const href = `/blog/${bericht.slug}`;
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[1rem] border border-line bg-white">
      <BeeldPlek src={beeld?.url} alt="" sizes={sizes} className="aspect-[1.8/1] rounded-none" beeldKlasse="" />
      <div className="grid flex-1 grid-cols-[1fr_auto] content-start gap-x-[0.6rem] gap-y-1 p-4">
        {bericht.categorie && <p className={CATEGORIE}>{bericht.categorie}</p>}
        <Kop
          className={`m-0 font-sans leading-[1.28] font-[620] tracking-normal text-ink text-balance break-words hyphens-auto ${compact ? "text-[1.02rem]" : "text-[1.1rem]"}`}
        >
          {/* De link dekt de hele kaart (::after), zodat de foto ook klikbaar is. */}
          <Link href={href} className="after:absolute after:inset-0 after:content-[''] group-hover:underline">
            {bericht.titel}
            <span className="sr-only"> — {leesVerder}</span>
          </Link>
        </Kop>
        <span aria-hidden="true" className="self-end">
          <Pijl />
        </span>
      </div>
    </article>
  );
}

/** Raster van artikelkaarten (.article-grid): 3 kolommen op desktop, 2 op tablet, 1 op de telefoon. */
export function ArtikelRaster({
  berichten,
  kop = "h3",
  leesVerder,
  label,
}: {
  berichten: readonly BlogBericht[];
  kop?: "h2" | "h3";
  leesVerder?: string;
  /** Toegankelijke naam van de lijst (optioneel). */
  label?: string;
}) {
  return (
    <ul aria-label={label} className="m-0 grid list-none grid-cols-1 gap-5 p-0 tablet:grid-cols-2 desktop:grid-cols-3">
      {berichten.map((b) => (
        <li key={b.id}>
          <ArtikelKaart bericht={b} kop={kop} leesVerder={leesVerder} sizes="(min-width: 981px) 380px, (min-width: 641px) 50vw, 100vw" />
        </li>
      ))}
    </ul>
  );
}

/**
 * Het uitgelichte bericht bovenaan het blogoverzicht: dezelfde kaart, maar
 * breed (foto links, tekst rechts) met samenvatting, datum en leestijd.
 */
export function ArtikelUitgelicht({
  bericht,
  label,
  leesVerder = "Lees verder",
}: {
  bericht: BlogBericht;
  /** Bijv. "Uitgelicht". */
  label: string;
  leesVerder?: string;
}) {
  const beeld = berichtBeeld(bericht);
  const href = `/blog/${bericht.slug}`;
  return (
    <article className="group grid overflow-hidden rounded-[1.2rem] border border-line bg-white desktop:grid-cols-[1.15fr_1fr]">
      <BeeldPlek
        src={beeld?.url}
        alt=""
        prioriteit
        sizes="(min-width: 981px) 630px, 100vw"
        className="aspect-[1.35/1] desktop:aspect-auto desktop:min-h-[400px]"
        beeldKlasse="transition-transform duration-500 motion-safe:group-hover:scale-[1.035]"
      />
      <div className="flex flex-col items-start justify-center p-6 tablet:p-10 desktop:p-12">
        <p className={`${CATEGORIE} flex flex-wrap items-center gap-x-3 gap-y-1`}>
          <span className="rounded-full bg-mint px-3 py-0.5 text-ink">{label}</span>
          {bericht.categorie && <span>{bericht.categorie}</span>}
        </p>
        <h2 className={`${H3} mt-4 mb-4 text-[30px] text-balance break-words hyphens-auto tablet:text-[40px]`}>
          <Link href={href} className={HOVER_TITEL}>
            {bericht.titel}
          </Link>
        </h2>
        {bericht.samenvatting && <p className="mt-0 mb-5 max-w-[520px] text-[17px] text-ink-soft tablet:text-[18px]">{bericht.samenvatting}</p>}
        <BerichtMeta bericht={bericht} className="mb-4" />
        <TekstLink href={href} pijl tabIndex={-1} aria-hidden="true" className="text-[15px]">
          {leesVerder}
        </TekstLink>
      </div>
    </article>
  );
}
