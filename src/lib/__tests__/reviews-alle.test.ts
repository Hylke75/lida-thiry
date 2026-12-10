import { describe, expect, it } from "vitest";
import { parseerReviewsBlok, REVIEWS_ALLE_MAX, reviewsBlokLabel, reviewsBlokNaam } from "@/lib/reviews/blok";

describe("{reviews_alle}", () => {
  it("leest alle reviews, nieuwste eerst, met of zonder onderwerp", () => {
    expect(parseerReviewsBlok("reviews_alle")).toEqual({ aantal: REVIEWS_ALLE_MAX, keuze: "nieuwste", onderwerp: null, ids: [] });
    expect(parseerReviewsBlok("reviews_alle_stijl")?.onderwerp).toBe("stijl");
    expect(parseerReviewsBlok("reviews_alle_onzin")).toBeNull();
  });
  it("schrijft en omschrijft het blok", () => {
    expect(reviewsBlokNaam({ aantal: REVIEWS_ALLE_MAX, keuze: "willekeurig" })).toBe("reviews_alle");
    expect(reviewsBlokNaam({ aantal: REVIEWS_ALLE_MAX, keuze: "nieuwste", onderwerp: "kleur" })).toBe("reviews_alle_kleur");
    expect(reviewsBlokLabel(parseerReviewsBlok("reviews_alle")!)).toContain("alle reviews");
  });
});
