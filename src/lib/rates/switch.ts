/**
 * Whether the rough "about" figure is shown (plans/182-a-hosts-own-currency.md, part 13). There is one switch for
 * the whole plan: the figure is shown once the founder has opened another money than US dollars at all
 * (`own_currency` is "everyone", src/lib/safety/switches.ts; that is where it starts, since 28 December 2026).
 * While that switch is "off", every price
 * stands alone, as it always did, also for a reader abroad.
 */
import { db } from "@/db";
import { switches } from "@/lib/safety/switches";

/** Has the founder switched the rough figure on? Every place that would show the figure asks this each time. */
export async function roughFigureOn(reader: Pick<typeof db, "select"> = db): Promise<boolean> {
  return (await switches(reader)).ownCurrency !== "off";
}
