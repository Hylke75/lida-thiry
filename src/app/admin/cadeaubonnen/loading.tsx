import { LaadSkelet } from "@/components/admin/LaadSkelet";

/** Meteen zichtbaar na een klik, terwijl de pagina nog laadt. */
export default function Laden() {
  return <LaadSkelet soort="lijst" breedte="4xl" titel="Cadeaubonnen" />;
}
