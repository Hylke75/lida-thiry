import { haalReviewsVoorBlokken } from "@/lib/reviews/publiek";
import { kiesReviews, parseerReviewsBlok, REVIEWS_ALLE_MAX } from "@/lib/reviews/blok";
import { kortCitaat, metAanhalingstekens, voornaam } from "@/lib/website/weergave";

/** Hooguit zoveel woorden per review in de tekst van een pagina. */
const MAX_WOORDEN = 60;

/**
 * {reviews…} op een pagina: een paar goedgekeurde reviews (zie lib/reviews/blok.ts
 * voor de varianten). `zaad` maakt "willekeurig" per pagina anders maar stabiel.
 * Zonder passende reviews: niets (nooit verzonnen reviews).
 */
export async function ReviewsBlok({ naam, zaad }: { naam: string; zaad: string }) {
  const blok = parseerReviewsBlok(naam);
  if (!blok) return null;
  const reviews = kiesReviews(await haalReviewsVoorBlokken(), blok, zaad);
  if (!reviews.length) return null;
  // {reviews_alle}: de reviewspagina. Volledige teksten, in twee kolommen vanaf tablet.
  const alles = blok.aantal >= REVIEWS_ALLE_MAX;
  return (
    <section aria-label="Ervaringen van klanten" className={alles ? "gap-6 tablet:columns-2" : "flex flex-col gap-6"}>
      {reviews.map((r) => (
        <figure key={r.id} className={`m-0 rounded-ontwerp-md border border-line bg-white p-6 tablet:p-8 ${alles ? "mb-6 break-inside-avoid" : ""}`}>
          {r.sterren != null && (
            <p className="m-0 mb-3 text-[18px] tracking-[2px] text-coral-tekst" role="img" aria-label={`${r.sterren} van 5 sterren`}>
              {"★".repeat(r.sterren)}
              <span className="text-line">{"★".repeat(5 - r.sterren)}</span>
            </p>
          )}
          <blockquote className="m-0">
            <p className="m-0 font-serif text-[19px] leading-[1.45] text-berry">{metAanhalingstekens(alles ? r.tekst : kortCitaat(r.tekst, MAX_WOORDEN))}</p>
          </blockquote>
          {voornaam(r.naam) && <figcaption className="mt-4 text-[15px] font-semibold text-ink-soft">— {voornaam(r.naam)}</figcaption>}
        </figure>
      ))}
    </section>
  );
}
