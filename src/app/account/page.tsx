import { headers } from "next/headers";
import type { Metadata } from "next";
import { and, eq, inArray, isNull } from "drizzle-orm";
import Link from "next/link";
import { ChangePasswordForm } from "@/components/auth-forms";
import { FacebookSwitchOn } from "@/components/facebook-switch";
import { SignOutButton } from "@/components/sign-out-button";
import { TimeZoneSelect } from "@/components/time-zone-select";
import { db, schema } from "@/db";
import { LocalTime } from "@/components/local-time";
import { tipsBy } from "@/lib/contributions/tips";
import { stateOf, supportedBy } from "@/lib/contributions/views";
import { membershipsOf } from "@/lib/membership/access";
import { readNotice } from "@/lib/notice";
import { Rating } from "@/components/rating";
import { averageFor } from "@/lib/ratings/ratings";
import { blockedBy } from "@/lib/safety/blocks";
import { YOUR_CARDS } from "@/lib/booking/saved-card-rules";
import { identityState } from "@/lib/safety/identity";
import { requireUser } from "@/lib/session";
import { unblockAction } from "../report/actions";
import { timeZones } from "@/lib/time-zones";
import { followEmailsOf } from "@/lib/follows/emails";
import { followEmailsOn } from "@/lib/follows/rules";
import { saidAtPhoto } from "@/lib/profiles/photo-address";
import { ACCOUNT_LIMITS, ACCOUNT_WORDS } from "@/lib/account/account-words";
import { PhotoPart } from "@/components/photo-part";
import { saveAccount, saveCalendarEmails, saveFollowEmails, saveReminders, stopFacebookSignIn, unlinkGoogleCalendar } from "./actions";
import { onAppleDevice } from "@/lib/calendar/apple";
import { yourCalendarOf } from "@/lib/calendar/connections";
import { facebookSignInConfigured, googleSignInConfigured } from "@/lib/auth";
import { FACEBOOK, FACEBOOK_WORDS, facebookSwitchProblem, hasAnotherWayIn } from "@/lib/facebook-sign-in";
import { signInWaysOf } from "@/lib/facebook-sign-in-store";
import { SitePage } from "@/components/site-page";
import { DELETE_WORDS } from "@/lib/profiles/delete-words";
import { switches } from "@/lib/safety/switches";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";

export const metadata: Metadata = { title: ACCOUNT_WORDS.title };

// The sentences this page shares with the phone app are read from one file (src/lib/account/account-words.ts).
const NOTICES: Record<string, string> = {
  saved: ACCOUNT_WORDS.saved,
  reminders: ACCOUNT_WORDS.remindersSaved,
  name: ACCOUNT_WORDS.nameWrong,
  zone: ACCOUNT_WORDS.zoneWrong,
  "facebook-on": FACEBOOK_WORDS.switchedOn,
  "facebook-off": FACEBOOK_WORDS.switchedOff,
  "facebook-only": FACEBOOK_WORDS.needsPassword,
};

const MEMBERSHIP_STATE: Record<string, string> = {
  invited: "Invited",
  joining: "At the card step",
  active: "Member",
  unpaid: "Payment did not go through",
  paused: "Paused",
  ended: "Ended",
};

/**
 * A sentence that names the support address, with the address as a link that opens the email app
 * (plans/75-easier-to-use.md, choice M), the way the page of a paused person writes it. The words stay
 * those of account-words.ts, which the phone apps read too.
 */
function WithSupportLink({ words }: { words: string }) {
  // The last place it stands: a person's own address comes first in the sentence about their email.
  const at = words.lastIndexOf(SUPPORT_EMAIL);
  if (at < 0) return words;
  return (
    <>
      {words.slice(0, at)}
      <a href={`mailto:${SUPPORT_EMAIL}`} className="underline underline-offset-2">
        {SUPPORT_EMAIL}
      </a>
      {words.slice(at + SUPPORT_EMAIL.length)}
    </>
  );
}

export default async function AccountPage(props: PageProps<"/account">) {
  const user = await requireUser("/account");
  const query = await props.searchParams;
  const { notice } = query;
  const sentence = readNotice("/account", query);
  // What a step on the photo has to say stands in the photo part, where the page opens; everything else at the top.
  const photoSaid = saidAtPhoto(query) ? sentence : null;
  const signed = photoSaid ? null : sentence;
  // How this account signs in: with a password, with Google, with Facebook (plans/107-continue-with-facebook.md).
  const ways = await signInWaysOf(user.id);
  const password = ways.includes("credential");
  const facebook = ways.includes(FACEBOOK);
  // The switch came back from Facebook without joining it: a fixed sentence for the reason, never the address bar's own words.
  const facebookProblem = query.via === FACEBOOK && typeof query.error === "string" ? facebookSwitchProblem(query.error) : null;
  const blocked = await blockedBy(user.id);
  const [hasCards] = await db.select({ id: schema.savedCards.id }).from(schema.savedCards).where(and(eq(schema.savedCards.userId, user.id), isNull(schema.savedCards.removedAt))).limit(1);
  const [{ reminders, calendarEmails }] = await db.select({ reminders: schema.user.reminderEmails, calendarEmails: schema.user.calendarEmails }).from(schema.user).where(eq(schema.user.id, user.id));
  // The switch for emails about hosts they follow, only while those emails exist at all (plans/31).
  const followEmails = followEmailsOn() ? await followEmailsOf(user.id) : null;
  const [asHost, asCustomer] = await Promise.all([averageFor(user.id, "host", new Date()), averageFor(user.id, "customer", new Date())]);
  const idConfirmed = (await identityState(user.id)).passed;
  // The person's own memberships as a member (also paused and ended ones, for their receipts).
  const memberships = await membershipsOf(user.id);
  // "Projects you support". One that was left at the card step and never paid is not listed: nothing was contributed.
  const supported = (await supportedBy(user.id)).filter(({ contribution, began }) => began || contribution.status !== "ended");
  // "Tips you gave" (plans/44): kept apart from projects. One that was left at the card step and never paid is not listed.
  const tips = await tipsBy(user.id);
  const hostNames = new Map(
    memberships.length > 0
      ? (await db.select({ id: schema.hostProfiles.userId, name: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, memberships.map((membership) => membership.hostId)))).map((row) => [row.id, row.name])
      : [],
  );
  // "Your photo" (plans/35, plans/129): one part for everyone. A host has here what her Hosting page has, to the letter
  // (the founder, 15 December 2026); someone with no host profile also connects an account in it.
  const [hostProfile] = await db.select({ userId: schema.hostProfiles.userId, displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, user.id));
  // "Your calendar" (plans/145-calls-in-your-own-calendar, parts 3 to 5): Google Calendar, Outlook or Apple's. What shows
  // when is `yourCalendarOf`'s to say.
  // "Subscribe in Apple Calendar" (part 5) shows only to a browser on an iPhone, an iPad or a Mac.
  const calendar = await yourCalendarOf(db, { id: user.id, email: user.email, paused: user.paused, appleDevice: onAppleDevice((await headers()).get("user-agent")) });
  const deletion = (await switches()).accountDeletion;
  const field = "mt-1 w-full rounded border border-neutral-400 bg-transparent px-3 py-2";

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold">{ACCOUNT_WORDS.title}</h1>

      {((typeof notice === "string" && NOTICES[notice]) || signed || facebookProblem) && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {facebookProblem ?? signed ?? NOTICES[String(notice)]}
        </p>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-semibold">{ACCOUNT_WORDS.detailsTitle}</h2>
        <form action={saveAccount} className="mt-3 max-w-sm space-y-3">
          <label className="block text-sm">
            {ACCOUNT_WORDS.name}
            <input name="name" type="text" defaultValue={user.name} required minLength={ACCOUNT_LIMITS.nameMin} maxLength={ACCOUNT_LIMITS.nameMax} className={field} />
          </label>
          <label className="block text-sm">
            {ACCOUNT_WORDS.zone}
            <TimeZoneSelect zones={timeZones()} saved={user.timeZone} />
          </label>
          <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5 text-sm">
            {ACCOUNT_WORDS.save}
          </button>
        </form>
      </section>

      <section id="photo" className="mt-10 scroll-mt-4" data-account-photo>
        <h2 className="text-lg font-semibold">Your photo</h2>
        <PhotoPart userId={user.id} name={hostProfile?.displayName ?? user.name} back="account" said={photoSaid} host={Boolean(hostProfile)} />
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">{ACCOUNT_WORDS.ratingsTitle}</h2>
        <p className="mt-1 text-sm opacity-70">{ACCOUNT_WORDS.ratings}</p>
        {hostProfile && (
          <p className="mt-2 text-sm">
            {ACCOUNT_WORDS.asHost} <Rating shown={asHost} newText={ACCOUNT_WORDS.notEnough} />
          </p>
        )}
        <p className="mt-1 text-sm">
          {ACCOUNT_WORDS.asCustomer} <Rating shown={asCustomer} newText={ACCOUNT_WORDS.notEnough} />
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">{ACCOUNT_WORDS.idTitle}</h2>
        {idConfirmed ? (
          <p className="mt-2 text-sm text-green-700">{ACCOUNT_WORDS.idConfirmed}</p>
        ) : (
          <p className="mt-2 text-sm">
            {ACCOUNT_WORDS.idNot}{" "}
            <Link href="/identity" className="underline underline-offset-2">
              {ACCOUNT_WORDS.idButton}
            </Link>{" "}
            {ACCOUNT_WORDS.idWhy}
          </p>
        )}
        <p className="mt-1 text-sm opacity-70">{ACCOUNT_WORDS.idSmall}</p>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">{ACCOUNT_WORDS.passwordTitle}</h2>
        {password ? (
          <ChangePasswordForm />
        ) : (
          <p className="mt-2 text-sm opacity-70">
            You sign in with {facebook ? (ways.includes("google") ? "Google or Facebook" : "Facebook") : "Google"}, so there is no password here. To
            add one, sign out and use &quot;Forgot password&quot; on the sign-in page.{facebook ? ` ${FACEBOOK_WORDS.passwordNote}` : ""}
          </p>
        )}
      </section>

      {/* "Also sign in with Facebook" (plans/107-continue-with-facebook.md): shown while Facebook sign-in is set up, and to anyone who has it on. */}
      {(facebook || facebookSignInConfigured) && (
        <section id="facebook" className="mt-10 scroll-mt-4" data-account-facebook>
          <h2 className="text-lg font-semibold">{FACEBOOK_WORDS.title}</h2>
          {facebook ? (
            <>
              <p className="mt-2 text-sm">{facebookSignInConfigured ? FACEBOOK_WORDS.on : FACEBOOK_WORDS.onButClosed}</p>
              {hasAnotherWayIn(ways, googleSignInConfigured) ? (
                <form action={stopFacebookSignIn} className="mt-3">
                  <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5 text-sm">
                    {FACEBOOK_WORDS.switchOff}
                  </button>
                </form>
              ) : (
                <p className="mt-1 text-sm opacity-70">{FACEBOOK_WORDS.needsPassword}</p>
              )}
            </>
          ) : (
            <>
              <p className="mt-2 text-sm opacity-70">{FACEBOOK_WORDS.offNote}</p>
              <div className="mt-3">
                <FacebookSwitchOn />
              </div>
            </>
          )}
        </section>
      )}

      {memberships.length > 0 && (
        <section id="memberships" className="mt-10 scroll-mt-4">
          <h2 className="text-lg font-semibold">Memberships</h2>
          <p className="mt-1 text-sm opacity-70">Your memberships with hosts: your time, your receipts, and cancelling or resuming.</p>
          <ul className="mt-2 space-y-1 text-sm">
            {memberships.map((membership) => (
              <li key={membership.id}>
                <Link href={`/memberships/${membership.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                  {hostNames.get(membership.hostId) ?? "A host"}
                </Link>
                <span className="ml-2 opacity-70">{MEMBERSHIP_STATE[membership.status] ?? ""}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {supported.length > 0 && (
        <section id="projects" className="mt-10 scroll-mt-4" data-supported>
          <h2 className="text-lg font-semibold">Projects you support</h2>
          <p className="mt-1 text-sm opacity-70">Your contributions to hosts&apos; projects: each payment, cancelling one that is only held, and stopping a monthly one.</p>
          <ul className="mt-2 space-y-1 text-sm">
            {supported.map(({ contribution, projectName, hostName, latest }) => (
              <li key={contribution.id}>
                <Link href={`/contributions/${contribution.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                  {projectName}, by {hostName}
                </Link>
                <span className="ml-2 opacity-70">
                  {moneyText(contribution.amountCents)}
                  {contribution.kind === "monthly" ? " every month" : ", once"}.{" "}
                  {contribution.status === "ended" ? (
                    contribution.endedHow === "paid" ? "Paid." : "Ended."
                  ) : contribution.status === "card_step" ? (
                    "Waiting for your card."
                  ) : latest?.status === "held" && !latest.endedHow && latest.takeAt ? (
                    <>
                      Held on your card; taken on <LocalTime iso={latest.takeAt.toISOString()} />. You can cancel until then.
                    </>
                  ) : contribution.kind === "monthly" ? (
                    contribution.accountPausedAt ? (
                      "Paused with one of the two accounts; nothing is charged."
                    ) : (
                      "Running."
                    )
                  ) : (
                    ""
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tips.length > 0 && (
        <section id="tips" className="mt-10 scroll-mt-4" data-tips>
          <h2 className="text-lg font-semibold">Tips you gave</h2>
          <p className="mt-1 text-sm opacity-70">Your tips to hosts after a call. A tip that is only held can be cancelled on its own page.</p>
          <ul className="mt-2 space-y-1 text-sm">
            {tips.map(({ tip, row, hostName, callStartsAt }) => {
              const state = stateOf(row.payment);
              return (
                <li key={tip.id}>
                  <Link href={`/contributions/${tip.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                    {moneyText(tip.amountCents)} for {hostName}
                  </Link>
                  <span className="ml-2 opacity-70">
                    {callStartsAt && (
                      <>
                        For your call on <LocalTime iso={callStartsAt.toISOString()} />.{" "}
                      </>
                    )}
                    {state === "held" && row.payment.takeAt ? (
                      <>
                        Held on your card; taken on <LocalTime iso={row.payment.takeAt.toISOString()} />. You can cancel until then.
                      </>
                    ) : state === "taken" ? (
                      row.payment.refundedCents > 0 ? (
                        `Paid; ${moneyText(row.payment.refundedCents)} of it was paid back to your card.`
                      ) : (
                        "Paid."
                      )
                    ) : state === "cancelled" ? (
                      "Cancelled; nothing was charged."
                    ) : state === "cancelling" ? (
                      "Being cancelled."
                    ) : state === "problem" ? (
                      `Being looked at by ${APP_NAME}.`
                    ) : (
                      "Waiting for your card."
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Hosting</h2>
        <p className="mt-2 text-sm">
          <Link href="/host" className="inline-flex min-h-11 items-center underline underline-offset-2">
            Your host profile, payouts and calendar
          </Link>
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">{ACCOUNT_WORDS.noticesTitle}</h2>
        <p className="mt-1 text-sm opacity-70">{ACCOUNT_WORDS.notices}</p>
        <form action={saveReminders} className="mt-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="reminders" defaultChecked={reminders} /> {ACCOUNT_WORDS.reminders}
          </label>
          <button type="submit" className="mt-2 rounded border border-neutral-500 px-3 py-1.5">
            {ACCOUNT_WORDS.save}
          </button>
        </form>
        {/* The second line (plans/145-calls-in-your-own-calendar, part 1): on for everybody from the first day. */}
        <form action={saveCalendarEmails} className="mt-4 text-sm" data-calendar-emails>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="calendar" defaultChecked={calendarEmails} /> {ACCOUNT_WORDS.calendar}
          </label>
          <button type="submit" className="mt-2 rounded border border-neutral-500 px-3 py-1.5">
            {ACCOUNT_WORDS.save}
          </button>
        </form>
        {followEmails !== null && (
          <form action={saveFollowEmails} className="mt-4 text-sm" data-follow-emails>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="follows" defaultChecked={followEmails} /> Email me about hosts I follow, where I asked for it
            </label>
            <p className="mt-1 opacity-70">
              Which emails, for which host, is chosen under{" "}
              <Link href="/following" className="underline underline-offset-2">
                Hosts you follow
              </Link>
              . Nothing is sent about a host you have not ticked there.
            </p>
            <button type="submit" className="mt-2 rounded border border-neutral-500 px-3 py-1.5">
              Save
            </button>
          </form>
        )}
      </section>

      {/* No sentence explains the buttons (the founder, 17 December 2026): what connecting does is on the privacy page. */}
      {calendar && (
        <section id="calendar" className="mt-10 scroll-mt-4" data-account-calendar={calendar.state}>
          <h2 className="text-lg font-semibold">{ACCOUNT_WORDS.yourCalendarTitle}</h2>
          {calendar.line && (
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
              <span>{calendar.line}</span>
              {/* Small and grey, as beside a connected social account (plans/137): taking away is the quiet thing here. */}
              {calendar.unlinkAsk && (
                <form action={unlinkGoogleCalendar}>
                  <button type="submit" className="underline underline-offset-2 opacity-70 hover:opacity-100" aria-label={calendar.unlinkAsk.replace("?", "")}>
                    {ACCOUNT_WORDS.calendarUnlink}
                  </button>
                </form>
              )}
            </div>
          )}
          {/* Each a plain form to an address of its own, which sends the person on to the service's own screen. */}
          {calendar.buttons.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-3">
              {calendar.buttons.map((button) => (
                <form key={button.service} method="post" action={`/api/calendar/${button.service}/start`}>
                  <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5 text-sm" data-calendar-connect={button.service}>
                    {button.label}
                  </button>
                </form>
              ))}
            </div>
          )}
        </section>
      )}

      {/* The cards kept for calls (plans/121-saved-cards.md): a line here once there is one. A card is added by asking for a call. */}
      {hasCards && (
        <section id="cards" className="mt-10 scroll-mt-4" data-account-cards>
          <h2 className="text-lg font-semibold">{YOUR_CARDS.title}</h2>
          <p className="mt-2 text-sm">
            <Link href="/account/cards" className="inline-flex min-h-11 items-center underline underline-offset-2">
              See or remove your saved cards
            </Link>
          </p>
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-lg font-semibold">{ACCOUNT_WORDS.blockedTitle}</h2>
        {blocked.length === 0 ? (
          <p className="mt-2 text-sm opacity-70">{ACCOUNT_WORDS.blockedNone}</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {blocked.map((person) => (
              <li key={person.id} className="flex items-center gap-3">
                <span>{person.name}</span>
                <form action={unblockAction}>
                  <input type="hidden" name="userId" value={person.id} />
                  <button type="submit" className="underline underline-offset-2">
                    {ACCOUNT_WORDS.unblock}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10 text-sm">
        <SignOutButton />
        {/* While the founder's switch is on, the last line is the way to the page where a person deletes their own account (plans/45-phone-apps/19). */}
        {deletion ? (
          <p className="mt-4">
            <Link href="/account/delete" className="underline underline-offset-2 opacity-70 hover:opacity-100">
              {DELETE_WORDS.link}
            </Link>
          </p>
        ) : (
          <p className="mt-4 opacity-70">
            <WithSupportLink words={ACCOUNT_WORDS.close(SUPPORT_EMAIL)} />
          </p>
        )}
      </section>
    </SitePage>
  );
}
