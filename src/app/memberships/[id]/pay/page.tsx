import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { SitePage } from "@/components/site-page";
import { db, schema } from "@/db";
import type { Part } from "@/lib/booking/book-words";
import { membershipFor } from "@/lib/membership/access";
import { secretToPay } from "@/lib/membership/charge";
import { monthToPay, payingIsOver } from "@/lib/membership/member-page";
import { MEMBER_WORDS } from "@/lib/membership/member-words";
import { readNotice, withNotice } from "@/lib/notice";
import { approveOffer } from "@/lib/payments/steps";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { requireUser } from "@/lib/session";
import { payNowAction } from "@/app/h/[handle]/membership/actions";
import { MembershipPayStep, PaymentCheck } from "@/app/h/[handle]/membership/card-form";

export const metadata: Metadata = { title: "Pay for your membership" };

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
 * approval at the bank, "Approve with your bank" is shown in the form's place, with the form one
 * press away (plans/66-approve-the-membership-month.md).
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

  // Paid meanwhile (by this form, by the saved card, or in another tab): the member's page says how it stands.
  if (membership.status === "active" && month && (month.status === "held" || month.status === "running")) {
    redirect(withNotice(`/memberships/${membership.id}`, MEMBER_WORDS.paid));
  }

  const [profile] = await db.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, membership.hostId));
  const hostName = profile?.displayName ?? MEMBER_WORDS.yourHost;
  // Which month can be paid by hand, and whether its time is over: the one rule the phone app's address uses too (src/lib/membership/member-page.ts).
  const toPay = monthToPay(membership, month, now);
  // Read only: the secret of the payment this month already has, when it is ready to be paid by hand.
  // If the payment service cannot be reached, the page still opens and says so, with the way back to the membership.
  const read = toPay ? await secretToPay({ monthId: toPay.id, memberId: user.id, now }).then((secret) => ({ secret, reached: true }), () => ({ secret: null, reached: false })) : { secret: null, reached: true };
  const secret = read.secret;

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href={`/memberships/${membership.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Your membership with {hostName}
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">{MEMBER_WORDS.payTitle}</h1>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {month && payingIsOver(membership, month, now) ? (
        <div className="mt-4 text-sm">
          {/* A hold placed in time, whose way back arrived late, still counts: nothing is claimed before the bank was asked. */}
          <p>{MEMBER_WORDS.payOver}</p>
          <PaymentCheck membershipId={membership.id} monthId={month.id} />
        </div>
      ) : !toPay ? (
        <p className="mt-4 text-sm">{MEMBER_WORDS.nothingToPay(membership.status)}</p>
      ) : (
        <div className="mt-4 text-sm">
          <p>
            <Parts parts={MEMBER_WORDS.payWhat(toPay.totalCents, toPay.includedMinutes, hostName, toPay.needsAction)} />
          </p>
          {toPay.giveUpAt && (
            <p className="mt-2 opacity-80">
              <Parts parts={MEMBER_WORDS.payUntil(toPay.giveUpAt)} />
            </p>
          )}
          {secret ? (
            <>
              <MembershipPayStep membershipId={membership.id} monthId={toPay.id} clientSecret={secret.clientSecret} publishableKey={stripePublishableKey()} button={MEMBER_WORDS.payButton(toPay.totalCents)} approve={secret.approve ? approveOffer(secret.approve) : null} />
              <p className="mt-3 opacity-70">{MEMBER_WORDS.paySmall}</p>
            </>
          ) : !read.reached ? (
            <p role="alert" className="mt-4 rounded border border-red-600 p-3">
              {MEMBER_WORDS.cardNotReached}
            </p>
          ) : (
            <>
              <form action={payNowAction} className="mt-4">
                <input type="hidden" name="membership" value={membership.id} />
                {/* The month this page shows: if another month is the one to pay by the time the button is pressed, nothing is started. */}
                <input type="hidden" name="month" value={toPay.id} />
                <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
                  {MEMBER_WORDS.payNowButton}
                </button>
                {/* Not when the bank only wants an approval: the next step may then ask for no card at all. */}
                {!toPay.needsAction && <span className="ml-2 opacity-70">{MEMBER_WORDS.payNowSmall}</span>}
              </form>
              <PaymentCheck membershipId={membership.id} monthId={toPay.id} />
            </>
          )}
        </div>
      )}
    </SitePage>
  );
}
