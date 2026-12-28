import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { SitePage } from "@/components/site-page";
import { db, schema } from "@/db";
import type { Part } from "@/lib/booking/book-words";
import { callSaid } from "@/lib/call-page/call-said";
import { sentenceLanguage } from "@/lib/home/day-names";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { membershipFor } from "@/lib/membership/access";
import { secretToPay } from "@/lib/membership/charge";
import { monthToPay, payingIsOver } from "@/lib/membership/member-page";
import { memberSaidIn } from "@/lib/membership/member-said";
import { hostInside, MEMBERSHIP_WEB_WORDS } from "@/lib/membership/member-sentences";
import { readNotice, withNotice } from "@/lib/notice";
import { approveOffer } from "@/lib/payments/steps";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { payNowAction } from "@/app/h/[handle]/membership/actions";
import { MembershipPayStep, PaymentCheck } from "@/app/h/[handle]/membership/card-form";
import { cardFormSaid, paymentCheckSaid } from "@/app/h/[handle]/membership/card-said";

/** The name of the browser's tab, in the reader's language. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "membership").payTitle };
}

export const dynamic = "force-dynamic";

/** A sentence given in parts, as the browser draws it: a moment is written in the viewer's own time zone. (The words are the ones the phone app is sent: src/lib/membership/member-words.ts.) */
function Parts({ parts }: { parts: Part[] }) {
  return <>{parts.map((part, at) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={at} iso={part.time} /> : <strong key={at}>{part.bold}</strong>))}</>;
}

/**
 * "Pay now" after a monthly payment that did not go through, reached from the email and from the
 * member's page. For the member of that membership only. Opening or reloading it starts nothing:
 * the card form is shown for the payment the month already has, once the "Pay now" button (an
 * action) has made it ready to be paid by hand. When the saved card only waits for its owner's
 * approval at the bank, "Approve with my bank" is shown in the form's place, with the form one
 * press away (plans/66-approve-the-membership-month.md).
 *
 * Every sentence is said in the reader's language (plans/171, part 4, piece 4b2). A notice arrives already said.
 */
export default async function PayPage(props: PageProps<"/memberships/[id]/pay">) {
  const { id } = await props.params;
  const user = await requireUser(`/memberships/${id}/pay`);
  const found = await membershipFor(user.id, id);
  if (!found) notFound();
  const { membership, months } = found;
  const here = `/memberships/${membership.id}/pay`;
  const notice = readNotice(here, await props.searchParams);
  const now = new Date();
  const month = months.find((m) => m.id === membership.currentMonthId) ?? null;
  const language = await viewerLanguage();
  // (The month to pay is written in its own money: plans/182, part 7.)
  const said = memberSaidIn(language, month?.currency);
  const check = paymentCheckSaid(language);

  // Paid meanwhile (by this form, by the saved card, or in another tab): the member's page says how it stands.
  if (membership.status === "active" && month && (month.status === "held" || month.status === "running")) {
    redirect(withNotice(`/memberships/${membership.id}`, said.paid));
  }

  const [profile] = await db.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, membership.hostId));
  const hostName = profile?.displayName ?? said.yourHost;
  // Which month can be paid by hand, and whether its time is over: the one rule the phone app's address uses too (src/lib/membership/member-page.ts).
  const toPay = monthToPay(membership, month, now);
  // Read only: the secret of the payment this month already has, when it is ready to be paid by hand.
  // If the payment service cannot be reached, the page still opens and says so, with the way back to the membership.
  const read = toPay ? await secretToPay({ monthId: toPay.id, memberId: user.id, now }).then((secret) => ({ secret, reached: true }), () => ({ secret: null, reached: false })) : { secret: null, reached: true };
  const secret = read.secret;

  const back = words(language, "membership-web").backToMembership;
  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href={`/memberships/${membership.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
          {say(back, { host: hostInside(hostName, said.yourHost, sentenceLanguage(back, MEMBERSHIP_WEB_WORDS.backToMembership, language)) }, language)}
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">{said.payTitle}</h1>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {month && payingIsOver(membership, month, now) ? (
        <div className="mt-4 text-sm">
          {/* A hold placed in time, whose way back arrived late, still counts: nothing is claimed before the bank was asked. */}
          <p>{said.payOver}</p>
          <PaymentCheck membershipId={membership.id} monthId={month.id} said={check} />
        </div>
      ) : !toPay ? (
        <p className="mt-4 text-sm">{said.nothingToPay(membership.status)}</p>
      ) : (
        <div className="mt-4 text-sm">
          <p>
            <Parts parts={said.payWhat(toPay.totalCents, toPay.includedMinutes, hostName, toPay.needsAction)} />
          </p>
          {toPay.giveUpAt && (
            <p className="mt-2 opacity-80">
              <Parts parts={said.payUntil(toPay.giveUpAt)} />
            </p>
          )}
          {secret ? (
            <>
              <MembershipPayStep membershipId={membership.id} monthId={toPay.id} clientSecret={secret.clientSecret} publishableKey={stripePublishableKey()} button={said.payButton(toPay.totalCents)} approve={secret.approve ? approveOffer(secret.approve, callSaid(language)) : null} said={cardFormSaid(language)} />
              <p className="mt-3 opacity-70">{said.paySmall}</p>
            </>
          ) : !read.reached ? (
            <p role="alert" className="mt-4 rounded border border-red-600 p-3">
              {said.cardNotReached}
            </p>
          ) : (
            <>
              <form action={payNowAction} className="mt-4">
                <input type="hidden" name="membership" value={membership.id} />
                {/* The month this page shows: if another month is the one to pay by the time the button is pressed, nothing is started. */}
                <input type="hidden" name="month" value={toPay.id} />
                <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
                  {said.payNowButton}
                </button>
                {/* Not when the bank only wants an approval: the next step may then ask for no card at all. */}
                {!toPay.needsAction && <span className="ms-2 opacity-70">{said.payNowSmall}</span>}
              </form>
              <PaymentCheck membershipId={membership.id} monthId={toPay.id} said={check} />
            </>
          )}
        </div>
      )}
    </SitePage>
  );
}
