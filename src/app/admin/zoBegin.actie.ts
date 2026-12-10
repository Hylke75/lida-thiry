"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { vereisBeheerder } from "@/lib/admin-auth";
import { adminClient } from "@/lib/supabase/admin";
import { META_RONDLEIDING, META_VERBORGEN } from "./zo-begin-regels";

/** Zet een vlag in de eigen user_metadata (de rest blijft staan). Gooit nooit: een vinkje is niet belangrijk genoeg. */
async function zetVlag(sleutel: string): Promise<void> {
  const ik = await vereisBeheerder();
  try {
    const db = adminClient();
    // Zelf samenvoegen, zodat bestaande gegevens (bijv. een naam) nooit verdwijnen.
    const { data } = await db.auth.admin.getUserById(ik.id);
    const meta = { ...(data.user?.user_metadata ?? ik.user_metadata ?? {}), [sleutel]: new Date().toISOString() };
    const { error } = await db.auth.admin.updateUserById(ik.id, { user_metadata: meta });
    if (error) console.error(`Zo begin je: ${sleutel} opslaan mislukt.`, error.message);
  } catch (e) {
    console.error(`Zo begin je: ${sleutel} opslaan mislukt.`, e);
  }
  revalidatePath("/admin");
}

/** Knop "Ik heb hem al gezien". */
export async function markeerRondleidingGezien(): Promise<void> {
  await zetVlag(META_RONDLEIDING);
}

/** Knop "Bekijken": onthoudt dat de rondleiding is geopend en gaat erheen. */
export async function openRondleiding(): Promise<void> {
  await zetVlag(META_RONDLEIDING);
  redirect("/admin/rondleiding");
}

/** Knop "Verbergen": het blok "Zo begin je" komt niet meer terug op het overzicht. */
export async function verbergZoBegin(): Promise<void> {
  await zetVlag(META_VERBORGEN);
}
