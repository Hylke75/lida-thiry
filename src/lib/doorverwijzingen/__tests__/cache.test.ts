import { afterEach, describe, expect, it, vi } from "vitest";
import { haalIndex, legeDoorverwijzingCache } from "../cache";

describe("doorverwijzingen: koude start", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    legeDoorverwijzingCache();
  });

  it("wacht kort op een trage eerste lading en geeft de tabel bij het volgende verzoek", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sleutel");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise((klaar) =>
            setTimeout(
              () => klaar(new Response(JSON.stringify([{ van: "/oud", naar: "/nieuw", permanent: true }]), { status: 200 })),
              60,
            ),
          ),
      ),
    );
    // Eerste verzoek: niet langer wachten dan afgesproken, dan zonder doorverwijzingen verder.
    const eerst = await haalIndex(10);
    expect(eerst.exact.size).toBe(0);
    // Het laden liep door; even later is de tabel er.
    await new Promise((r) => setTimeout(r, 80));
    const daarna = await haalIndex(10);
    expect(daarna.exact.size).toBe(1);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
