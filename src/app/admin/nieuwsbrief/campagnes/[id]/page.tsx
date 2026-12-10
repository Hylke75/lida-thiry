import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { vereisBeheerder } from "@/lib/admin-auth";
import { UUID_PATROON } from "@/lib/nieuwsbrief/links";
import { haalCampagne } from "@/lib/nieuwsbrief/verzenden";
import { abUitCampagne } from "@/lib/nieuwsbrief/ab-test";
import { standaardInplanmoment } from "@/lib/datum";
import { Melding } from "../../../AdminNav";
import { alsInhoud, laadEditorContext } from "../../_editor/laden";
import { NieuwsbriefKop, StatusBadge } from "../../_editor/onderdelen";
import { CampagneEditor } from "./CampagneEditor";
import { AdminKop } from "@/components/admin/AdminKop";

export const metadata: Metadata = { title: "Campagne · Beheer" };

export const dynamic = "force-dynamic";
// Verzenden start een eerste ronde mails na het antwoord (after()); geef die de tijd.
export const maxDuration = 300;

export default async function CampagnePagina({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ gekopieerd?: string; nietgeopend?: string }>;
}) {
  const gebruiker = await vereisBeheerder("nieuwsbrief");
  const { id } = await params;
  const { gekopieerd, nietgeopend } = await searchParams;
  if (!UUID_PATROON.test(id)) notFound();
  const c = await haalCampagne(id);
  if (!c) notFound();
  if (c.soort === "automatisch") redirect(`/admin/nieuwsbrief/automatisch/${id}`);

  const context = await laadEditorContext(true);
  const ab = abUitCampagne(c);

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <NieuwsbriefKop actief="/admin/nieuwsbrief/campagnes" pad={[{ href: "/admin/nieuwsbrief/campagnes", label: "Campagnes" }, { label: c.naam }]} />
      <AdminKop
        titel={c.naam}
        naastTitel={<StatusBadge status={c.status} />}
        acties={
          c.status !== "concept" &&
          c.status !== "ingepland" && (
            <Link
              href={`/admin/nieuwsbrief/campagnes/${id}/rapport`}
              className="text-sm text-accent underline underline-offset-4"
              data-uitleg="Zie hoeveel mensen deze mail kregen, openden en erop klikten."
            >
              Rapport bekijken →
            </Link>
          )
        }
      />
      {gekopieerd && <Melding soort="ok">Kopie gemaakt. Pas de kopie aan en verstuur hem wanneer je wilt.</Melding>}
      {nietgeopend && (
        <Melding soort="ok">
          Kopie gemaakt voor iedereen die de vorige campagne niet opende. Tip: geef hem een ander onderwerp, dan valt hij beter op.
        </Melding>
      )}
      <CampagneEditor
        id={id}
        status={c.status}
        ingeplandOp={c.ingepland_op}
        maxPerDag={context.maxPerDag}
        standaardMoment={standaardInplanmoment()}
        beginInhoud={alsInhoud(c)}
        opgeslagenOp={c.bijgewerkt_op}
        afzender={context.afzender}
        tags={context.tags}
        typen={context.typen}
        testAdres={gebruiker.email ?? ""}
        ab={{ wachtUren: ab?.wachtUren ?? null, percentage: ab?.percentage ?? null, winnaar: c.ab_winnaar }}
      />
    </main>
  );
}
