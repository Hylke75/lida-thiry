import { startTransition, type FormEvent } from "react";

/**
 * Verstuurt een formulier naar een actie uit `useActionState`, zónder dat React de velden leegmaakt.
 *
 * Met `<form action={actie}>` zet React na het versturen alle velden terug naar hun beginwaarde, ook als het
 * opslaan mislukt. Dan is alles wat de beheerder net typte weg. Gebruik daarom
 * `<form onSubmit={verstuurZonderLegen(actie)}>`; de waarden blijven dan gewoon staan.
 *
 * `bevestig`: optionele vraag (bijv. bij verwijderen); bij 'Annuleren' gebeurt er niets.
 */
export function verstuurZonderLegen(actie: (fd: FormData) => void, bevestig?: string) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (bevestig && !window.confirm(bevestig)) return;
    // De knop waarop geklikt is (met zijn naam en waarde) hoort er ook bij, net als bij een gewoon formulier.
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => actie(fd));
  };
}
