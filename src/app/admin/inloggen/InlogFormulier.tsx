"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CodeFormulier } from "./CodeFormulier";
import { invoer, knop, tekstFout } from "@/components/admin/stijl";

/** Begrijpelijke melding bij een mislukte inlogpoging (Supabase geeft Engelse fouten). */
function inlogFoutTekst(error: { status?: number; code?: string; message?: string }): string {
  if (error.status === 429 || error.code === "over_request_rate_limit") {
    return "Je hebt het te vaak geprobeerd. Wacht een paar minuten en probeer het dan opnieuw.";
  }
  if (error.code === "email_not_confirmed") {
    return "Je e-mailadres is nog niet bevestigd. Klik eerst op de link in de uitnodigingsmail.";
  }
  if (!error.status || error.status >= 500) {
    return "Inloggen lukt nu even niet. Controleer je internet en probeer het over een paar minuten opnieuw.";
  }
  return "Dit e-mailadres of wachtwoord klopt niet. Let op hoofdletters en probeer het nog een keer.";
}

export function InlogFormulier() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [wachtwoord, setWachtwoord] = useState("");
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const [codeNodig, setCodeNodig] = useState(false);

  async function verstuur(e: React.FormEvent) {
    e.preventDefault();
    setBezig(true);
    setFout(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: wachtwoord,
      });
      if (error) {
        setFout(inlogFoutTekst(error));
        setBezig(false);
        return;
      }
      // Tweestapsverificatie: met een gekoppelde app eerst de code (aal1 → aal2).
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
        setBezig(false);
        setCodeNodig(true);
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setFout("Er is geen verbinding. Controleer je internet en probeer het nog een keer.");
      setBezig(false);
    }
  }

  if (codeNodig) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-foreground/70">
          Je wachtwoord klopt. Vul nu de code van 6 cijfers uit je authenticator-app in.
        </p>
        <CodeFormulier />
      </div>
    );
  }

  return (
    <form onSubmit={verstuur} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-black/70 dark:text-white/70">E-mailadres</span>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="username"
          autoFocus
          className={invoer}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-black/70 dark:text-white/70">Wachtwoord</span>
        <input
          type="password"
          required
          value={wachtwoord}
          onChange={(e) => setWachtwoord(e.target.value)}
          autoComplete="current-password"
          className={invoer}
        />
      </label>
      {fout && (
        <p role="alert" className={`text-sm ${tekstFout}`}>
          {fout}
        </p>
      )}
      <button
        type="submit"
        disabled={bezig}
        className={knop}
      >
        {bezig ? "Bezig met inloggen…" : "Inloggen"}
      </button>
      <p className="text-xs text-foreground/70">
        Wachtwoord vergeten? Vraag een andere beheerder om je een inloglink te sturen (Instellingen → Beheerders). Met
        die link kies je een nieuw wachtwoord.
      </p>
    </form>
  );
}
