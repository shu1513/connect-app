import { randomUUID } from "node:crypto";
import type { ReactNode } from "react";
import { formatMoney } from "@/lib/payments/access";
import { say } from "@/lib/home/say";
import { seenOf, type Earning } from "@/lib/payments/collect";
import type { CollectPreview } from "@/lib/payments/collect-preview";
import type { EarningsSaid } from "@/lib/payments/earnings-lines";
import type { EarningsWebWords } from "@/lib/payments/earnings-web-words";
import { ownMoneyText, sharesText } from "@/lib/payments/own-money";
import { pressMarkOf } from "@/lib/payments/press-mark";
import { collectEarningsAction } from "./actions";
import { CollectButton } from "./collect-button";

/**
 * What a press would do, and the button: drawn by the earnings box on the Hosting page and by the box on her Home
 * page (plans/186-collect-on-home.md), so both say the same amounts and ask the same question.
 *
 * `lead`: what stands over the sentence (Home: "Ready to collect: …"). `home`: the press comes from her Home page,
 * which then says what the collection did; the button stands beside the sentences on a wide screen.
 */
export function CollectForm({ hostId, would, taken, abroad, onePlace, said, web, language, lead, home }: { /** Whose earnings these are: the press counts only for her (press-mark.ts). */ hostId: string; would: NonNullable<CollectPreview["would"]>; taken: Earning[]; abroad: boolean; onePlace: string | null; said: EarningsSaid; web: EarningsWebWords; language: string; lead?: ReactNode; home?: boolean }) {
  // What she gets, where it is known to the cent: the question names it. Where it is only "about", the question is the apps' "Are you sure?".
  const gets = would.own ? (would.own.exact ? ownMoneyText(would.own.paid) : null) : formatMoney(would.sendCents, would.currency);
  return (
    <form action={collectEarningsAction} className={home ? "md:flex md:items-center md:gap-6" : "mt-2"}>
      <input type="hidden" name="collectionId" value={randomUUID()} />
      {/* The figures she reads here go back with the press: for payments in her own money they are exact, and a press takes these or none (collect.ts, `seen`). */}
      <input type="hidden" name="seen" value={seenOf(would)} />
      <input type="hidden" name="for" value={pressMarkOf(hostId)} />
      {home && <input type="hidden" name="from" value="home" />}
      <div className="min-w-0 flex-1">
        {lead}
        <p className={lead ? "mt-1 opacity-80" : undefined}>
          {/* Her payments in her own money (plans/182, decision 9): the exact charge and what her bank is paid, each written once. */}
          {would.own?.exact
            ? said.collectOwnMoney({ ready: sharesText(taken), charge: ownMoneyText(would.own.fee), paid: ownMoneyText(would.own.paid), kept: would.own.kept ? ownMoneyText(would.own.kept) : null })
            : would.own
              ? said.collectOwnAccount({ ready: sharesText(taken), charge: formatMoney(would.feeCents, would.currency), chargeOwn: ownMoneyText(would.own.fee), paidOwn: ownMoneyText(would.own.paid) })
              : said.collect({ charge: formatMoney(would.feeCents, would.currency), sent: formatMoney(would.sendCents, would.currency), abroad })}
        </p>
        {/* Only a host who changed her country and has earnings ready in two places reads this. */}
        {onePlace && (
          <p className="mt-1 opacity-80" data-one-place>
            {onePlace}
          </p>
        )}
      </div>
      <div className="shrink-0">
        {/* Asked anew when the amount changes under it: her Home page reads itself again every few seconds. */}
        <CollectButton key={gets ?? "sure"} label={said.terms.collectButton} ask={gets ? say(web.ask, { amount: gets }, language) : said.terms.sure} yes={web.askYes} cancel={web.askCancel} />
      </div>
    </form>
  );
}
