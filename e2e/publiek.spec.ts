import { test, expect, type Page } from "@playwright/test";

// Rooktests voor de publieke site. Ze controleren alleen vaste koppen, landmarks
// en links, geen inhoud uit de database: zonder database (npm run e2e:lokaal)
// toont de site zijn standaardteksten en moeten deze tests ook slagen.
test.skip(!process.env.E2E_BASE_URL, "E2E_BASE_URL is niet gezet (zie playwright.config.ts).");

/** Kop, hoofdinhoud, menu en voettekst: het vaste geraamte van elke publieke pagina. */
async function controleerGeraamte(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("lang", "nl");
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Hoofdmenu" }).first()).toBeAttached();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
}

test.describe("publieke pagina's", () => {
  test("homepage", async ({ page }) => {
    const res = await page.goto("/");
    expect(res?.status()).toBe(200);
    await controleerGeraamte(page);
    await expect(page).toHaveTitle(/Lida Thiry/);
    // De gewone kop met het menu bovenaan, de voettekst van het ontwerp: geen dubbele navigatie.
    await expect(page.getByRole("banner")).toHaveCount(1);
    await expect(page.getByRole("contentinfo")).toHaveCount(1);
    await expect(page.getByRole("banner").locator('a[href="/figuurtest"]').first()).toBeAttached();
    // De primaire knop in de intro gaat naar de figuurtest op de pagina.
    await expect(page.locator(".hero").getByRole("link", { name: /Bekijk de figuurtest/ })).toHaveAttribute("href", "#figuurtest");
    await expect(page.locator(".hero").getByRole("link", { name: "Bekijk een voorbeeldadvies" })).toHaveAttribute("href", "#voorbeeld");
    // Zwevend menu met de vier ankers.
    const dock = page.getByRole("navigation", { name: "Op deze pagina" });
    expect(await dock.getByRole("link").evaluateAll((a) => a.map((x) => x.getAttribute("href")))).toEqual([
      "#figuurtest",
      "#persoonlijk",
      "#artikelen",
      "#lida",
    ]);
    // De secties in de volgorde van het ontwerp.
    for (const id of ["inhoud", "persoonlijk", "figuurtest", "voorbeeld", "artikelen", "werkwijze", "lida"]) {
      await expect(page.locator(`#${id}`)).toHaveCount(1);
    }
    const koppen = await page.getByRole("main").getByRole("heading", { level: 2 }).allTextContents();
    expect(koppen).toEqual([
      "Waar wil je mee beginnen?",
      "Dit haal je uit de test.",
      "Kleur, kleding & stijl",
      "Zo werkt de figuurtest.",
      "Goed om te weten.",
      "Aangenaam,ik ben Lida.",
    ]);
    // Werkwijze: de koopstatus en de knop naar de testpagina.
    await expect(page.locator("#werkwijze .status")).toContainText("figuurtest");
    await expect(page.locator("#werkwijze").getByRole("link", { name: /Bekijk de testpagina/ })).toHaveAttribute("href", "/figuurtest");
    await expect(page.getByRole("link", { name: /Bekijk alle artikelen/ })).toHaveAttribute("href", "/blog");
  });

  test("homepage: artikelfilter en veelgestelde vragen", async ({ page }) => {
    await page.goto("/");
    const filters = page.getByRole("group", { name: "Filter op onderwerp" });
    await expect(filters).toBeVisible();
    // De tegels zijn de nieuwste blogberichten (twee per onderwerp) of, zonder berichten, die uit het ontwerp.
    const tegels = page.locator("#artikelen .tile");
    const zichtbaar = page.locator("#artikelen .tile:visible");
    const onderwerpen = await tegels.evaluateAll((t) => t.map((x) => x.getAttribute("data-topic")));
    expect(onderwerpen.length).toBeGreaterThanOrEqual(3);
    await expect(zichtbaar).toHaveCount(onderwerpen.length);
    const knoppen = { Pasvorm: "pasvorm", Kleur: "kleur", Stijl: "stijl" } as const;
    for (const [naam, onderwerp] of Object.entries(knoppen)) {
      const aantal = onderwerpen.filter((o) => o === onderwerp).length;
      if (!aantal) continue;
      expect(aantal).toBeLessThanOrEqual(2);
      const knop = filters.getByRole("button", { name: naam });
      await knop.click();
      await expect(knop).toHaveAttribute("aria-pressed", "true");
      await expect(zichtbaar).toHaveCount(aantal);
    }
    await filters.getByRole("button", { name: "Alles" }).click();
    await expect(zichtbaar).toHaveCount(onderwerpen.length);
    // Met het toetsenbord.
    const eerste = Object.entries(knoppen).find(([, o]) => onderwerpen.includes(o))!;
    await filters.getByRole("button", { name: eerste[0] }).focus();
    await page.keyboard.press("Enter");
    await expect(zichtbaar).toHaveCount(onderwerpen.filter((o) => o === eerste[1]).length);
    await expect(filters.getByRole("button", { name: "Alles" })).toHaveAttribute("aria-pressed", "false");
    // De FAQ opent en sluit met het toetsenbord.
    const vraag = page.locator("summary", { hasText: "Hoe lang duurt de test?" });
    await vraag.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Reken op ongeveer 15 tot 20 minuten")).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Reken op ongeveer 15 tot 20 minuten")).toBeHidden();
    // Geen horizontaal scrollen op de kleinste breedte.
    await page.setViewportSize({ width: 320, height: 700 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("ga naar inhoud en het mobiele menu", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/blog");
    await page.keyboard.press("Tab");
    const overslaan = page.getByRole("link", { name: "Ga naar inhoud" });
    await expect(overslaan).toBeFocused();
    await expect(overslaan).toHaveAttribute("href", "#inhoud");

    const knop = page.getByRole("banner").getByRole("button", { name: "Menu" });
    await expect(knop).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#hoofdmenu")).toBeHidden();
    await knop.click();
    await expect(knop).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#hoofdmenu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(knop).toHaveAttribute("aria-expanded", "false");
    await expect(knop).toBeFocused();
    await expect(page.locator("#hoofdmenu")).toBeHidden();
  });

  test("startpagina van de test (bestellen)", async ({ page }) => {
    const res = await page.goto("/bestellen");
    expect(res?.status()).toBe(200);
    await controleerGeraamte(page);
    await expect(page.getByRole("link", { name: "← Terug" })).toHaveAttribute("href", "/figuurtest");
  });

  test("blogoverzicht", async ({ page }) => {
    const res = await page.goto("/blog");
    expect(res?.status()).toBe(200);
    await controleerGeraamte(page);
    await expect(page.locator('link[rel="alternate"][type="application/rss+xml"]')).toHaveCount(1);
  });

  test("contactpagina", async ({ page }) => {
    const res = await page.goto("/contact");
    test.skip(res?.status() === 404, "Geen gepubliceerde pagina 'contact' op deze omgeving.");
    expect(res?.status()).toBe(200);
    await controleerGeraamte(page);
    await expect(page.locator("#contactformulier form")).toBeVisible();
  });

  for (const [pad, titel] of [
    ["/privacy", "Privacyverklaring"],
    ["/voorwaarden", "Algemene voorwaarden"],
  ] as const) {
    test(`juridische pagina ${pad}`, async ({ page }) => {
      const res = await page.goto(pad);
      expect(res?.status()).toBe(200);
      await controleerGeraamte(page);
      await expect(page.getByRole("heading", { level: 1, name: titel })).toBeVisible();
    });
  }

  test("onbekend pad geeft een Nederlandse 404", async ({ page }) => {
    const res = await page.goto("/deze-pagina-bestaat-echt-niet-e2e");
    expect(res?.status()).toBe(404);
    await expect(page).toHaveTitle(/Pagina niet gevonden/);
    await expect(page.locator("html")).toHaveAttribute("lang", "nl");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: /Doe de test/ })).toHaveAttribute("href", "/figuurtest");
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  });

  test("voettekst linkt naar privacy en voorwaarden", async ({ page }) => {
    await page.goto("/blog");
    const voet = page.getByRole("contentinfo");
    await expect(voet.locator('a[href="/privacy"]').first()).toBeVisible();
    await expect(voet.locator('a[href="/voorwaarden"]').first()).toBeVisible();
    // De beheerlink staat standaard uit (Beheer → Website → Instellingen).
    await expect(voet.locator('a[href^="/admin"]')).toHaveCount(0);
  });
});

test.describe("machineleesbare bestanden", () => {
  test("robots.txt", async ({ request }) => {
    const res = await request.get("/robots.txt");
    expect(res.status()).toBe(200);
    const tekst = await res.text();
    expect(tekst).toMatch(/User-Agent: \*/i);
    expect(tekst).toContain("Disallow: /admin");
    expect(tekst).toMatch(/Sitemap: https?:\/\/\S+\/sitemap\.xml/);
  });

  test("sitemap.xml", async ({ request }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("xml");
    const xml = await res.text();
    expect(xml).toContain("<urlset");
    for (const pad of ["/figuurtest", "/bestellen", "/blog", "/privacy", "/voorwaarden"]) {
      expect(xml).toMatch(new RegExp(`<loc>https?://[^<]+${pad}</loc>`));
    }
    expect(xml).not.toContain("/admin");
  });

  test("RSS-feed van de blog", async ({ request }) => {
    const res = await request.get("/blog/rss.xml");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/rss+xml");
    const xml = await res.text();
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toMatch(/<channel>[\s\S]*<title>[^<]+<\/title>[\s\S]*<link>https?:\/\/[^<]+\/blog<\/link>/);
  });

  test("webmanifest", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.status()).toBe(200);
    const manifest = (await res.json()) as { name?: string; lang?: string };
    expect(manifest.name).toBeTruthy();
  });
});
