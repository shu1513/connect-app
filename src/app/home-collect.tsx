import { amountCut } from "@/lib/home/ready-amount";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { warm } from "@/components/warm-ui";
import { db, schema } from "@/db";
import { say } from "@/lib/home/say";
import type { Language } from "@/lib/home/languages";
import { formatMoney } from "@/lib/payments/access";
import { disputeMessageWaiting, lastCollectionOf, unsentEarnings } from "@/lib/payments/collect";
import { previewOfCollection } from "@/lib/payments/collect-preview";
import { earningsSaidIn } from "@/lib/payments/earnings-said";
import { EARNINGS_WEB_WORDS } from "@/lib/payments/earnings-web-words";
import { sharesText } from "@/lib/payments/own-money";
import { payWayOf } from "@/lib/payments/pay-way";
import { readyLinked } from "@/lib/payments/ready-link";
import { stripeConfigured } from "@/lib/payments/stripe";
import { HOME_COUNTRY } from "@/lib/profiles/countries";
import { hostPartAddress } from "@/lib/profiles/host-part";
import { words } from "@/words/areas";
import { CollectForm } from "./host/collect-form";
import { readyFrom } from "./host/ready-from";

/** How long her Home page says what a collection made on it did. */
const SAID_FOR_MS = 10 * 60_000;

/**
 * "Collect earnings" on a host's Home page, right after her calendar (plans/186-collect-on-home.md; the founder,
 * 28 December 2026: "a direct button right there to collect").
 *
 * The box is there only while a press would be accepted: money is ready, more than the payout fee, her payout
 * account is ready and no dispute message is waiting. In every other case the page shows nothing here, and the
 * earnings box on her Hosting page says why. What a press would do and the button are the earnings box's own
 * (`CollectForm`). Right after a press made here (`collectedId`), the box says what that collection did.
 */
export async function HomeCollect({ hostId, now, collectedId, language }: { hostId: string; /** The moment the page is drawn for. */ now: Date; /** The collection she made on this page a moment ago, as the address names it. */ collectedId: string | null; language: Language }) {
  if (!stripeConfigured()) return null;
  // Read only: her Hosting page is what writes this row.
  const [settings] = await db.select({ stripeAccountId: schema.hostSettings.stripeAccountId, payoutsReady: schema.hostSettings.payoutsReady }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, hostId));
  if (!settings?.stripeAccountId) return null;
  const [profile] = await db.select({ country: schema.hostProfiles.country, priceCurrency: schema.hostProfiles.priceCurrency }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  if (!profile) return null;
  const { country, priceCurrency } = profile;
  const web = words(language, "earnings-web");
  const said = earningsSaidIn(language, { said: web, english: EARNINGS_WEB_WORDS });

  // Hers and no one else's: the address only says which one, the collection is read by its host.
  const made = collectedId ? await lastCollectionOf(hostId) : null;
  // Only for a few minutes: the address stays in her browser, and opened again tomorrow it must not read as news.
  const last = made && made.last.id === collectedId && now.getTime() - made.last.acceptedAt.getTime() < SAID_FOR_MS ? made.last : null;
  const money = (cents: number) => formatMoney(cents, last?.currency ?? "usd");
  // Green only when all of it went through: nothing still being checked, nothing refused, and no payment her bank sent back.
  const whole = last !== null && last.sentCents > 0 && last.checkingCents === 0 && last.checkingFeeCents === 0 && last.unanswered === 0 && last.refusedCents === 0 && !last.cameBack;

  const ready = (await unsentEarnings(now, hostId)).filter((one) => one.heldBack === null);
  const { would, shares: taken, payoutsReady, abroad, onePlace, place } = await previewOfCollection(hostId, ready, { payoutsReady: settings.payoutsReady, abroad: country !== HOME_COUNTRY, ownAccount: payWayOf(country) === "host" }, language);
  const offered = would !== null && payoutsReady && !(await disputeMessageWaiting());
  const line = offered ? readyLinked(said.ready, sharesText(ready, priceCurrency), readyFrom(said, ready)) : null;
  // The amount alone is green (the founder, 1 January 2027), as in the earnings box on her Hosting page.
  const amount = line ? amountCut(line.stressed, sharesText(ready, priceCurrency)) : null;

  return (
    <>
      {last &&
        (whole ? (
          <section className="mt-6 flex items-start gap-3 rounded-3xl border border-[#86efac] bg-[#dcfce7] p-5 text-sm" data-home-collected="whole">
            <span aria-hidden className="text-lg leading-6 font-bold text-[#166534]">
              ✓
            </span>
            {/* Sent to the account linked to her, with its fee: the two lines of this page. Any other collection that went through whole (paid from her own Stripe account) is said as the earnings box says it. */}
            {!last.ownAccount && last.feeCents > 0 ? (
              <div>
                <p className="text-lg font-bold">{say(web.doneSent, { sent: money(last.sentCents) }, language)}</p>
                <p className="mt-1 opacity-80">{say(web.doneAfter, { charge: money(last.feeCents) }, language)}</p>
              </div>
            ) : (
              <p className="text-lg font-bold">{said.last(last, money)}</p>
            )}
          </section>
        ) : (
          // Sent in part, still being checked, or not sent: every word of it, and the way to the box that keeps saying it.
          <section className={`${warm.card} mt-6 text-sm`} data-home-collected="part">
            <p>{said.last(last, money)}</p>
            <p className="mt-2">
              <Link href={hostPartAddress("paid", "")} className="underline underline-offset-2">
                {web.toEarnings}
              </Link>
            </p>
          </section>
        ))}
      {offered && line && would && (
        <section className={`${warm.card} mt-6 text-sm`} data-home-collect>
          <CollectForm
            hostId={hostId}
            would={would}
            place={place}
            taken={taken}
            abroad={abroad}
            onePlace={onePlace}
            said={said}
            language={language}
            home
            lead={
              <p>
                <span className="text-lg font-bold">
                  {amount ? (
                    <>
                      {amount.before}
                      <span className="text-[#166534]" data-ready-amount>
                        {amount.amount}
                      </span>
                      {amount.after}
                    </>
                  ) : (
                    line.stressed
                  )}
                </span>
                {line.before}
                {line.things && (
                  <Link href="/host/ready" className="underline underline-offset-2" data-home-collect-from>
                    {line.things}
                  </Link>
                )}
                {line.after}
              </p>
            }
          />
        </section>
      )}
    </>
  );
}
