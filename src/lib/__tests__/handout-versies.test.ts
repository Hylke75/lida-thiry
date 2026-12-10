import { describe, expect, it } from "vitest";
import {
  MAX_VERSIES_PER_VELD,
  bestaandeBeelden,
  isLeegMoment,
  moetBewaren,
  teVerwijderen,
  voorproefje,
} from "../handout-versies";

const moment = (tekst: string, beeld_ids: string[] = [], kop = "Kop") => ({ kop, tekst, beeld_ids });

describe("moetBewaren", () => {
  it("bewaart de oude inhoud als de tekst verandert", () => {
    expect(moetBewaren(moment("oud"), { tekst: "nieuw" }, false, null)).toBe(true);
  });

  it("slaat een leeg veld over: daar valt niets terug te zetten", () => {
    expect(moetBewaren(moment("  "), { tekst: "nieuw" }, false, null)).toBe(false);
    expect(isLeegMoment(moment("", ["b1"]))).toBe(false);
  });

  it("slaat over als er niets verandert", () => {
    expect(moetBewaren(moment("zelfde"), { tekst: "zelfde", kop: "Kop" }, false, null)).toBe(false);
  });

  it("een andere kop is ook een wijziging", () => {
    expect(moetBewaren(moment("tekst"), { tekst: "tekst", kop: "Nieuwe kop" }, false, null)).toBe(true);
  });

  it("andere beelden tellen alleen als de beelden mee veranderen", () => {
    expect(moetBewaren(moment("t", ["a", "b"]), { tekst: "t", beeld_ids: ["b", "a"] }, true, null)).toBe(true);
    expect(moetBewaren(moment("t", ["a", "b"]), { tekst: "t", beeld_ids: ["b", "a"] }, false, null)).toBe(false);
  });

  it("slaat over als precies dit al de nieuwste versie is", () => {
    expect(moetBewaren(moment("oud"), { tekst: "nieuw" }, false, moment("oud"))).toBe(false);
    expect(moetBewaren(moment("oud"), { tekst: "nieuw" }, false, moment("ouder"))).toBe(true);
  });

  it("leegmaken bewaart de tekst en de beelden", () => {
    expect(moetBewaren(moment("", ["a"]), { tekst: "", beeld_ids: [] }, true, null)).toBe(true);
  });
});

describe("teVerwijderen", () => {
  const rij = (id: string, veld: string, minuut: number, type = "8X") => ({
    id,
    type_sleutel: type,
    veld_sleutel: veld,
    op: `2026-12-10T10:${String(minuut).padStart(2, "0")}:00.000Z`,
  });

  it("houdt per veld de nieuwste versies en geeft de rest", () => {
    const rijen = Array.from({ length: MAX_VERSIES_PER_VELD + 3 }, (_, i) => rij(`v${i}`, "tops", i));
    // In willekeurige volgorde aangeleverd.
    const weg = teVerwijderen([...rijen].reverse().sort((a, b) => a.id.localeCompare(b.id)));
    expect(weg.sort()).toEqual(["v0", "v1", "v2"]);
  });

  it("telt elk veld en elke hand-out apart", () => {
    const rijen = [rij("a1", "tops", 1), rij("a2", "tops", 2), rij("b1", "rokken", 1), rij("c1", "tops", 1, "8A")];
    expect(teVerwijderen(rijen, 1)).toEqual(["a1"]);
  });
});

describe("hulpjes", () => {
  it("bestaandeBeelden houdt de volgorde en laat verdwenen en dubbele beelden weg", () => {
    expect(bestaandeBeelden(["c", "a", "x", "c", "b"], new Set(["a", "b", "c"]))).toEqual(["c", "a", "b"]);
  });

  it("voorproefje maakt de tekst plat en kort", () => {
    expect(voorproefje("Een\n\n- twee   drie")).toBe("Een - twee drie");
    expect(voorproefje("  ")).toBe("(geen tekst)");
    expect(voorproefje("a".repeat(50), 10)).toBe(`${"a".repeat(9)}…`);
  });
});
