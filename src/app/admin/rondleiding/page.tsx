import { vereisBeheerder } from "@/lib/admin-auth";
import { magPad } from "@/lib/rollen";
import { AdminNav } from "../AdminNav";
import { META_RONDLEIDING, metaVlag } from "../zo-begin-regels";
import { DIAS } from "./dias";
import { Rondleiding } from "./Rondleiding";

export const metadata = { title: "Rondleiding · Beheer" };

/** Beheer → Overzicht → Rondleiding: een presentatie over hoe het hele beheer werkt. */
export default async function RondleidingPagina() {
  const ik = await vereisBeheerder();
  // Alleen knoppen tonen naar pagina's die deze beheerder mag openen.
  const toegestaan = DIAS.flatMap((d) => (d.link && magPad(ik.rol, d.link.href) ? [d.link.href] : []));
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <AdminNav actief="/admin/rondleiding" />
      {/* Het vinkje "Rondleiding bekeken" (Zo begin je) zet de rondleiding zelf, na het bladeren. */}
      <Rondleiding toegestaan={toegestaan} alGezien={metaVlag(ik.user_metadata, META_RONDLEIDING)} />
    </main>
  );
}
