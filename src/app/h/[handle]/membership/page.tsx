import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { Marked } from "@/components/marked";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import type { MembershipOffer } from "@/db/schema";
import type { Part } from "@/lib/booking/book-words";
import { viewerLanguage } from "@/lib/language";
import { openTimesForInvited } from "@/lib/membership/book";
import { hostForMemberByHandle, invitationFor, membershipFor, oldInvitationFor, ownMembershipByHandle, type HostForMember } from "@/lib/membership/access";
import { secretToPay } from "@/lib/membership/charge";
import { cardStepOver, resumeView } from "@/lib/membership/member-page";
import { memberSaidIn } from "@/lib/membership/member-said";
import type { MemberSaid } from "@/lib/membership/member-words";
import { monthTotalCents } from "@/lib/membership/rules";
import { directionOf, type Language } from "@/lib/home/languages";
import { agreementBox, agreementSentences, MEMBERSHIP_WORDING_VERSION } from "@/lib/membership/wording";
import { readNotice } from "@/lib/notice";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { joinAction, payNowAction, resumeAction } from "./actions";
import { MembershipCardForm, PaymentCheck } from "./card-form";
import { cardFormSaid, paymentCheckSaid } from "./card-said";

/** The name of the browser's tab, in the reader's language. The same title whoever asks, so the page's title gives nothing away before it is known who may see it. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "membership-web").joinTabTitle };
}

export const dynamic = "force-dynamic";

/** A sentence given in parts, as the browser draws it: a moment is written in the viewer's own time zone. (The words are the ones the phone app is sent: src/lib/membership/member-words.ts.) */
function Parts({ parts }: { parts: Part[] }) {
  return <>{parts.map((part, at) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={at} iso={part.time} /> : <strong key={at}>{part.bold}</strong>))}</>;
}

/**
 * The invitation, joining and resuming (the rulebook's "Joining" and "A paused membership, and
 * resuming"). For the person an invitation was sent to, for someone at the card step, and for a
 * paused member, also when the host's page is hidden from the public; for everyone else it is
 * "not found", like a page that does not exist.
 *
 * Opening or reloading this page never starts anything: it never makes a payment, a month or a
 * membership, and never moves a deadline. Only the buttons do, through the actions.
 *
 * Every sentence is said in the reader's language (plans/171, part 4, piece 4b), the sentences a person agrees
 * to and the tick box's own line too (wording.ts, the area "membership-terms"); what is recorded with a joining
 * is the wording's version, never the text. A notice arrives already said (./actions.ts).
 */
export default async function MembershipJoinPage(props: PageProps<"/h/[handle]/membership">) {
  const { handle } = await props.params;
  const query = await props.searchParams;
  const invite = typeof query.invite === "string" ? query.invite : "";
  const here = `/h/${handle}/membership`;
  const user = await requireUser(invite ? `${here}?invite=${encodeURIComponent(invite)}` : here);
  const notice = readNotice(here, query);
  const now = new Date();
  const language = await viewerLanguage();
  const said = memberSaidIn(language);
  const web = words(language, "membership-web");
  const check = paymentCheckSaid(language);

  // An invitation's link: for the person it was sent to, for this host, and for exactly that invitation.
  if (invite) {
    const invited = await invitationFor(user.id, invite, now);
    if (invited && invited.host.handle === handle.toLowerCase()) {
      return <Invitation said={said} invite={invite} host={invited.host} offer={invited.offer} minutes={invited.membership.inviteMinutes ?? invited.offer.includedMinutes} expiresAt={invited.membership.inviteExpiresAt} expired={invited.expired} notice={notice} now={now} />;
    }
  }

  const host = await hostForMemberByHandle(user.id, handle, now);
  // Their own membership with this host. It is found apart from the host's page: when a card step's time has just run out,
  // the host's page is closed to a first-time joiner again, but what became of their payment is still theirs to see.
  const own = await ownMembershipByHandle(user.id, handle);
  const mine = own && (host || own.membership.status === "joining") ? own.membership : undefined;

  if (invite) {
    // An old link says what became of it, and never opens a newer invitation. Someone else's link is "not found".
    const old = await oldInvitationFor(user.id, invite);
    if (!old) notFound();
    // After "Join", the same link leads on to the card step or to the membership.
    if (old.outcome !== "accepted" || !mine || mine.inviteId?.toLowerCase() !== invite.toLowerCase()) {
      return (
        <Frame title={web.closedTitle}>
          {old.outcome === "accepted" ? (
            <p className="mt-4 text-sm">
              <Marked
                sentence={web.closedUsed}
                marks={{
                  account: (text) => (
                    <Link href="/account#memberships" className="underline underline-offset-2">
                      {text}
                    </Link>
                  ),
                }}
              />
            </p>
          ) : (
            <>
              {/* What became of it, by the outcome the database keeps; an outcome that has no sentence gets the plain one. */}
              <p className="mt-4 text-sm">
                {Object.hasOwn(web.closedWhy, old.outcome) ? web.closedWhy[old.outcome as keyof typeof web.closedWhy] : web.closedOther} {words(language, "member-terms").nothingCharged}
              </p>
              <p className="mt-2 text-sm">{web.closedAskAgain}</p>
            </>
          )}
        </Frame>
      );
    }
  }
  if (!own || !mine) notFound();
  const hostName = host?.displayName ?? own.hostName;

  // Their own open invitation, reached without its link: the link is theirs to have.
  if (mine.status === "invited") redirect(mine.inviteId ? `${here}?invite=${mine.inviteId}` : `/h/${own.handle}`);
  if (mine.status === "active" || mine.status === "unpaid") redirect(`/memberships/${mine.id}`);

  if (mine.status === "joining") {
    const found = await membershipFor(user.id, mine.id);
    const month = found?.months.find((m) => m.id === mine.currentMonthId);
    if (!month) notFound();
    const ranOut = cardStepOver(month, now);
    // (The first month is written in its own money: plans/182, part 7.)
    const ofMonth = memberSaidIn(language, month.currency);
    // While the host's page is closed to this person, the only thing shown is what became of a card step whose time is
    // over: never the card form, and never a way to start or continue a payment.
    if (!host && !ranOut) notFound();
    // Read only: the secret of the payment this month already has, for its member, while it can still be paid.
    // If the payment service cannot be reached, the page still opens and says so; nothing else is offered meanwhile.
    const read = ranOut ? { secret: null, reached: true } : await secretToPay({ monthId: month.id, memberId: user.id, now }).then((secret) => ({ secret, reached: true }), () => ({ secret: null, reached: false }));
    const secret = read.secret;
    return (
      <Frame title={said.cardTitle(hostName)} back={host ? { href: `/h/${host.handle}`, text: `${backArrow(language)} ${host.displayName}` } : undefined}>
        {notice && <Notice text={notice} />}
        <p className="mt-4 text-sm">
          <Parts parts={ofMonth.cardWhat(month.totalCents, month.includedMinutes, hostName, ranOut)} />
        </p>
        {ranOut ? (
          <>
            {/* Nothing is claimed before the bank was asked: a hold placed in time, whose way back arrived late, still counts. */}
            <p role="alert" className="mt-4 rounded border border-red-600 p-3 text-sm">
              {said.cardOver}
            </p>
            <PaymentCheck membershipId={mine.id} monthId={month.id} said={check} />
          </>
        ) : secret ? (
          <>
            {month.cardStepExpiresAt && (
              <p className="mt-2 text-sm opacity-70">
                <Parts parts={said.cardOpenUntil(month.cardStepExpiresAt)} />
              </p>
            )}
            <MembershipCardForm membershipId={mine.id} monthId={month.id} clientSecret={secret.clientSecret} publishableKey={stripePublishableKey()} button={ofMonth.cardButton(month.totalCents)} said={cardFormSaid(language)} />
            <p className="mt-3 text-sm opacity-70">{said.cardSmall}</p>
          </>
        ) : !read.reached ? (
          <p role="alert" className="mt-4 rounded border border-red-600 p-3 text-sm">
            {said.cardNotReached}
          </p>
        ) : (
          <>
            <p className="mt-4 text-sm">{said.cardNotReady}</p>
            <form action={payNowAction} className="mt-3">
              <input type="hidden" name="membership" value={mine.id} />
              <input type="hidden" name="month" value={month.id} />
              <input type="hidden" name="from" value="join" />
              <button type="submit" className={warm.button}>
                {said.cardContinue}
              </button>
            </form>
            <PaymentCheck membershipId={mine.id} monthId={month.id} said={check} />
          </>
        )}
      </Frame>
    );
  }

  // Only a card step is shown while the host's page is closed to this person.
  if (!host) notFound();

  // Paused: resuming is joining again without an invitation, on the host's membership as it is now (two kinds of pause keep the member's price). What they come
  // back with is worked out where the phone app's address works it out too (src/lib/membership/member-page.ts).
  const { offer, open, terms } = await resumeView(host, mine);
  return (
    <Frame title={said.resumeTitle(host.displayName)} back={{ href: `/memberships/${mine.id}`, text: web.backToMine }}>
      {notice && <Notice text={notice} />}
      <p className="mt-4 text-sm">{said.resumePaused}</p>
      {!offer || !open ? (
        <p className="mt-2 text-sm">{!host.canBook ? said.resumeNotTakingCalls(host.displayName, mine.pausedReason) : said.resumeNotOffered(host.displayName)}</p>
      ) : (
        <>
          <p className="mt-2 text-sm">{terms.kept ? said.resumeKept(host.displayName, mine.pausedReason) : terms.ownPrice ? said.resumeOwnPrice(host.displayName) : said.resumeAnew(host.displayName)}</p>
          <Terms said={said} host={host} offer={offer} minutes={terms.includedMinutes} pricePer15Cents={terms.pricePer15Cents} />
          <form action={resumeAction} className="mt-5 text-sm">
            <input type="hidden" name="handle" value={host.handle} />
            <input type="hidden" name="membership" value={mine.id} />
            <input type="hidden" name="offerVersion" value={offer.version} />
            <input type="hidden" name="shownPrice" value={terms.pricePer15Cents} />
            <input type="hidden" name="shownMinutes" value={terms.includedMinutes} />
            <Agree hostName={host.displayName} language={said.language} />
            <button type="submit" className={`${warm.button} mt-4`}>
              {said.resumeButton}
            </button>
            <p className="mt-2 opacity-70">{said.resumeSmall(host.displayName)}</p>
          </form>
        </>
      )}
    </Frame>
  );
}

/** The arrow before a host's name. It follows the reading: "back" points to the right in a language written from the right (plans/171-the-app-in-your-language/06-arabic-from-the-right.md, rule 3). */
const backArrow = (language: Language) => (directionOf(language) === "rtl" ? "→" : "←");

/** `back.text`: the whole text of the way back, with its arrow: a host's name after the arrow, or the sentence "← My membership". */
function Frame(props: { title: string; back?: { href: string; text: string }; children: React.ReactNode }) {
  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-12">
      {props.back && (
        <p className="text-sm">
          <Link href={props.back.href} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {props.back.text}
          </Link>
        </p>
      )}
      <h1 className={`${warm.title} mt-2`}>{props.title}</h1>
      {props.children}
    </SitePage>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <p role="alert" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
      {text}
    </p>
  );
}

/** What the membership is: the monthly amount, the time, the member price beside the regular price, and the sentences the person agrees to. */
function Terms({ said, host, offer, minutes, pricePer15Cents = offer.pricePer15Cents }: { said: MemberSaid; host: HostForMember; offer: MembershipOffer; minutes: number; /** The member's price when it is not the host's member price of today (a resume after a pause with an account). */ pricePer15Cents?: number }) {
  const monthly = monthTotalCents(pricePer15Cents, minutes);
  // What is agreed to is in the money of her offer (plans/182-a-hosts-own-currency.md, part 7).
  const ofOffer = memberSaidIn(said.language, offer.currency);
  return (
    <section className={`${warm.card} mt-5`}>
      <p className="text-lg font-semibold">{ofOffer.terms(monthly, minutes)}</p>
      <p className="mt-1 text-sm">{ofOffer.termsPrices(pricePer15Cents, host.displayName, host.pricePer15Cents, monthTotalCents(host.pricePer15Cents, minutes))}</p>
      <ul className="mt-4 list-disc space-y-2 ps-5 text-sm">
        {/* The sentences a person agrees to (wording.ts, the area "membership-terms"), said to this reader. */}
        {agreementSentences({ hostName: host.displayName, monthlyCents: monthly, currency: offer.currency, includedMinutes: minutes }, said.language).map((sentence) => (
          <li key={sentence}>{sentence}</li>
        ))}
      </ul>
    </section>
  );
}

/** The tick box, the version of the sentences that were shown, and a request id made now, when the page is drawn: a second press of the same form joins once. */
function Agree({ hostName, language }: { hostName: string; language: Language }) {
  return (
    <>
      <input type="hidden" name="wording" value={MEMBERSHIP_WORDING_VERSION} />
      <input type="hidden" name="request" value={randomUUID()} />
      <label className="flex items-start gap-2">
        <input type="checkbox" name="agreed" required className="mt-1" />
        <span>{agreementBox(hostName, language)}</span>
      </label>
    </>
  );
}

async function Invitation(props: { said: MemberSaid; invite: string; host: HostForMember; offer: MembershipOffer; minutes: number; expiresAt: Date | null; expired: boolean; notice: string | null; now: Date }) {
  const { said, host, offer, minutes, now } = props;
  if (props.expired) {
    return (
      <Frame title={said.inviteRanOutTitle}>
        <p className="mt-4 text-sm">{said.inviteRanOut(host.displayName)}</p>
      </Frame>
    );
  }
  // The host's open times for the coming weeks, as a member would find them (general hours and hours for members only).
  const times = host.canBook ? await openTimesForInvited(host.userId, now) : [];
  return (
    <Frame title={said.inviteTitle(host.displayName)} back={{ href: `/h/${host.handle}`, text: `${backArrow(await viewerLanguage())} ${host.displayName}` }}>
      {props.notice && <Notice text={props.notice} />}
      <p className="mt-4 text-sm">
        <Parts parts={said.inviteWhat(host.displayName, props.expiresAt)} />
      </p>
      <Terms said={said} host={host} offer={offer} minutes={minutes} />
      <section className="mt-5 text-sm">
        <h2 className="font-semibold">{said.openTimesTitle(host.displayName)}</h2>
        {times.length === 0 ? (
          <p className="mt-1 opacity-70">{said.noOpenTimes(host.displayName, host.canBook, host.notTakingCalls)}</p>
        ) : (
          <ul className="mt-1 list-disc space-y-1 ps-5">
            {times.map((time) => (
              <li key={time.toISOString()}>
                <LocalTime iso={time.toISOString()} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <form action={joinAction} className="mt-6 text-sm">
        <input type="hidden" name="handle" value={host.handle} />
        <input type="hidden" name="invite" value={props.invite} />
        <Agree hostName={host.displayName} language={said.language} />
        <button type="submit" className={`${warm.button} mt-4`}>
          {said.join}
        </button>
        <p className="mt-2 opacity-70">{said.joinSmall}</p>
      </form>
    </Frame>
  );
}
