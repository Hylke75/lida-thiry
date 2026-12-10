"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TOEGESTANE_TYPES } from "@/lib/beeldbank-regels";
import { knop, tekstSucces } from "@/components/admin/stijl";
import { uploadBeeld, type UploadStap } from "./upload";

const STAP_TEKST: Record<UploadStap, string> = {
  controleren: "Beeld controleren…",
  uploaden: "Bezig met uploaden…",
  verwerken: "Beeld verwerken…",
};

/**
 * Knop om een beeld te kiezen en te uploaden.
 * - beeldId gegeven: vervangt dat beeld (eerst controle in de browser).
 * - beeldId null: voegt een nieuw beeld toe en opent daarna de detailpagina.
 */
export function BeeldUpload({
  beeldId,
  label,
}: {
  beeldId: string | null;
  label: string;
}) {
  const router = useRouter();
  const invoer = useRef<HTMLInputElement>(null);
  const [bezig, setBezig] = useState<string | null>(null);
  const [fouten, setFouten] = useState<string[]>([]);
  const [gelukt, setGelukt] = useState(false);
  const [melding, setMelding] = useState<string | null>(null);

  async function upload(bestand: File) {
    setFouten([]);
    setGelukt(false);
    setMelding(null);
    try {
      const uitkomst = await uploadBeeld(bestand, beeldId, { stap: (s) => setBezig(STAP_TEKST[s]) });
      if (!uitkomst.ok) {
        return setFouten(
          uitkomst.nietsGeupload && beeldId
            ? [...uitkomst.fouten, "Er is niets geüpload; het huidige beeld blijft gewoon staan."]
            : uitkomst.fouten,
        );
      }
      setMelding(uitkomst.melding);
      if (beeldId) {
        setGelukt(true);
        router.refresh();
      } else {
        router.push(`/admin/beeldbank/${uitkomst.id}?nieuw=1`);
      }
    } finally {
      setBezig(null);
      if (invoer.current) invoer.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={invoer}
        type="file"
        accept={TOEGESTANE_TYPES.join(",")}
        className="hidden"
        onChange={(e) => {
          const bestand = e.target.files?.[0];
          if (bestand) void upload(bestand);
        }}
      />
      <button
        type="button"
        disabled={bezig !== null}
        onClick={() => invoer.current?.click()}
        className={`${knop} w-fit`}
        data-uitleg={
          beeldId
            ? "Kies een nieuwe foto van je computer. Hij komt in plaats van deze, in alle hand-outs."
            : "Zet een nieuwe foto of tekening van je computer in de beeldbank."
        }
      >
        {bezig ?? label}
      </button>
      {fouten.length > 0 && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
          <span className="block font-medium">Dat ging niet goed:</span>
          {fouten.map((f) => (
            <span key={f} className="block">
              • {f}
            </span>
          ))}
        </div>
      )}
      {melding && !fouten.length && (
        <p role="status" className="text-sm text-foreground/70">
          {melding}
        </p>
      )}
      {gelukt && (
        <p role="status" className={`text-sm ${tekstSucces}`}>
          ✓ Het beeld is vervangen. Alle adviestypes gebruiken nu het nieuwe beeld.
        </p>
      )}
    </div>
  );
}
