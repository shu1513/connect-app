import { saveVerifiedOnly } from "@/app/host/actions";

/**
 * A host's choice "Only people who have confirmed their ID.", drawn where she is (plans/203-after-a-bad-call.md,
 * part B): the Hosting page's own row, "Who can ask me for a call", with its tick and its "Save", and no sentence
 * of its own. It stands on the page after her call with a customer she has blocked or reported, and on the page of
 * her report about them, once it was offered (`offerIdChoice`), and is gone when the switch is on.
 *
 * `back`: the page she is on. Saving brings her back to it, with what the Hosting page says after a save.
 */
export function IdChoiceBox({ back, said }: { back: string; said: { title: string; label: string; save: string } }) {
  return (
    <form action={saveVerifiedOnly} className="mt-4 space-y-2 rounded border border-neutral-400 p-4 text-sm" data-id-choice>
      <input type="hidden" name="back" value={back} />
      <p className="font-semibold">{said.title}</p>
      <label className="flex items-start gap-2">
        <input type="checkbox" name="verifiedOnly" className="mt-1" />
        <span>{said.label}</span>
      </label>
      <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5">
        {said.save}
      </button>
    </form>
  );
}
