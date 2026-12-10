"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { vriendelijkeFout } from "@/components/admin/editor/foutmelding";
import { MEET_BUCKET, MEET_MAX_BYTES, MEET_TYPES } from "@/lib/meetbeelden-regels";
import { bevestigUpload, maakUploadUrl } from "./acties";
import { knop, tekstFout, tekstSucces } from "@/components/admin/stijl";

/** Knop om een meetfoto te kiezen en direct te uploaden. */
export function FotoUpload({ sleutel, heeftFoto }: { sleutel: string; heeftFoto: boolean }) {
  const router = useRouter();
  const invoer = useRef<HTMLInputElement>(null);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const [gelukt, setGelukt] = useState(false);

  async function upload(bestand: File) {
    setFout(null);
    setGelukt(false);
    if (!MEET_TYPES[bestand.type]) return setFout("Kies een foto van het type JPG, PNG of WebP.");
    if (bestand.size > MEET_MAX_BYTES) return setFout("De foto is te groot. Kies een foto van maximaal 5 MB.");

    setBezig(true);
    try {
      const url = await maakUploadUrl(sleutel, bestand.type, bestand.size);
      if (!url.ok) return setFout(url.fout);
      const { error } = await createClient()
        .storage.from(MEET_BUCKET)
        .uploadToSignedUrl(url.pad, url.token, bestand, { contentType: bestand.type });
      if (error) return setFout(vriendelijkeFout("Uploaden", error));
      const klaar = await bevestigUpload(sleutel, url.pad);
      if (!klaar.ok) return setFout(klaar.fout);
      setGelukt(true);
      router.refresh();
    } catch {
      setFout("Uploaden is niet gelukt. Controleer je internetverbinding en probeer het opnieuw.");
    } finally {
      setBezig(false);
      if (invoer.current) invoer.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={invoer}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const bestand = e.target.files?.[0];
          if (bestand) void upload(bestand);
        }}
      />
      <button
        type="button"
        disabled={bezig}
        onClick={() => invoer.current?.click()}
        className={`${knop} w-fit`}
        data-uitleg={
          heeftFoto
            ? "Kies een andere foto van je computer. De klant ziet die meteen in de test."
            : "Kies een foto van je computer. De klant ziet die in de test in plaats van de tekening."
        }
      >
        {bezig ? "Bezig met uploaden…" : heeftFoto ? "Andere foto kiezen" : "Foto uploaden"}
      </button>
      {fout && <p role="alert" className={`text-sm ${tekstFout}`}>{fout}</p>}
      {gelukt && <p role="status" className={`text-sm ${tekstSucces}`}>✓ Foto opgeslagen. De klant ziet hem nu in de test.</p>}
    </div>
  );
}
