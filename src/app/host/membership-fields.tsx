import { MonthTotal } from "@/components/month-total";
import type { Language } from "@/lib/home/languages";
import { MEMBERSHIP_TIMES } from "@/lib/membership/host-page";
import type { HostSaid } from "@/lib/membership/host-words";
import { words } from "@/words/areas";

/**
 * The two fields of a host's membership and the line under them: her member price per hour, the time included each
 * month, and what a month then costs a member and gives them, said while she types (plans/123). Drawn inside the
 * form that saves them, in two places: the Membership row of Hosting (plans/193) and, for a host who has no
 * membership yet, the box on the page after a call (plans/199-first-membership-after-a-call.md).
 *
 * `sign`: the sign of the money her price is in ("$", "A$", "£"). `regular`: her regular price for 15 minutes.
 */
export function MembershipFields({ said, language, sign, currency, regular, fields }: { said: HostSaid; language: Language; sign: string; currency: string; regular: number | null; fields: { price: string; minutes: number } }) {
  return (
    <>
      {/* The money's sign in front of the field and "per hour" behind it (the founder, 30 December 2026; plans/194, part 4). The browser judges only that it is an amount: the lowest price and "not above your regular price" are the server's, in words, for the price as it is taken ($29.99 is taken as $30.00). */}
      <label className="basis-full">
        {said.formPriceShort}
        <span className="mt-1 flex items-center gap-2">
          <span aria-hidden>{sign}</span>
          <input dir="ltr" name="price" type="number" min={0} step="0.01" required defaultValue={fields.price} aria-label={said.formPrice(regular, currency)} className="w-32 rounded border border-neutral-400 bg-transparent px-3 py-2" />
          <span>{said.formPer}</span>
        </span>
      </label>
      <label>
        {said.formTime}
        <select name="minutes" defaultValue={fields.minutes} className="mt-1 block rounded border border-neutral-400 bg-transparent px-3 py-2">
          {MEMBERSHIP_TIMES.map((minutes) => (
            <option key={minutes} value={minutes}>
              {said.formTimeChoice(minutes)}
            </option>
          ))}
        </select>
      </label>
      {/* What a month costs a member, as she types (plans/123). */}
      <MonthTotal price={fields.price} minutes={fields.minutes} times={MEMBERSHIP_TIMES.map((minutes) => ({ minutes, words: said.formTimeChoice(minutes) }))} regularPricePer15Cents={regular} said={{ words: words(language, "membership-total"), language }} currency={currency} takenAs={words(language, "host-profile").priceTakenAs} />
    </>
  );
}
