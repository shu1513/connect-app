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
import { identityState } from "@/lib/safety/identity";
import { requireUser } from "@/lib/session";
import { unblockAction } from "../report/actions";
import { timeZones } from "@/lib/time-zones";
import { followEmailsOf } from "@/lib/follows/emails";
import { followEmailsOn } from "@/lib/follows/rules";
import { saidAtPhoto } from "@/lib/profiles/photo-address";
import { saidAtAccounts } from "@/lib/profiles/accounts-address";
import { AccountsPart } from "@/components/accounts-part";
import type { AccountWebWords } from "@/lib/account/account-web-words";
import { ACCOUNT_LIMITS, ACCOUNT_WORDS, type AccountWords } from "@/lib/account/account-words";
import { TopPhoto } from "@/components/top-photo";
import { saveAccount, saveCalendarEmails, saveFollowEmails, saveReminders, stopFacebookSignIn, unlinkGoogleCalendar } from "./actions";
import { onAppleDevice } from "@/lib/calendar/apple";
import { yourCalendarOf } from "@/lib/calendar/connections";
import { facebookSignInConfigured, googleSignInConfigured } from "@/lib/auth";
import { FACEBOOK, FACEBOOK_WORDS, facebookSwitchProblem, hasAnotherWayIn, type FacebookWords } from "@/lib/facebook-sign-in";
import { signInWaysOf } from "@/lib/facebook-sign-in-store";
import { SitePage } from "@/components/site-page";
import { switches } from "@/lib/safety/switches";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import { ENGLISH, LANGUAGES } from "@/lib/home/languages";
import { saidAgain } from "@/lib/home/said-again";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { Marked } from "@/components/marked";
import { words } from "@/words/areas";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "account").title };
}

// What a step answers travels in the address as a short name; the page has a sentence for each, in the reader's
// language. The sentences this page shares with the phone app are read from one file (src/lib/account/account-words.ts).
const NOTICES = { saved: "saved", reminders: "remindersSaved", name: "nameWrong", zone: "zoneWrong" } as const satisfies Record<string, keyof AccountWords>;
const FACEBOOK_NOTICES = { "facebook-on": "switchedOn", "facebook-off": "switchedOff", "facebook-only": "needsPassword" } as const satisfies Record<string, keyof FacebookWords>;

const MEMBERSHIP_STATE = {
  invited: "membershipInvited",
  joining: "membershipJoining",
  active: "membershipActive",
  unpaid: "membershipUnpaid",
  paused: "membershipPaused",
  ended: "membershipEnded",
} as const satisfies Record<string, keyof AccountWebWords>;

/**
 * A sentence that names the support address, with the address as a link that opens the email app
 * (plans/75-easier-to-use.md, choice M), the way the page of a paused person writes it. The words stay
 * those of account-words.ts, which the phone apps read too; the address is found in a sentence of any language.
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
  const language = await viewerLanguage();
  const said = words(language, "account");
  const web = words(language, "account-web");
  // What many pages say alike: a person's average, and the names of the time zones (plans/171, piece 2a).
  const small = words(language, "small");
  const zones = words(language, "zones");
  const facebookSaid = words(language, "facebook");
  const signIn = words(language, "sign-in");
  // Some sentences reach this page as finished English: a notice that travelled in the address ("Unblocked. …"), the
  // calendar buttons' names, which one rule hands to the website and the phone apps alike. One that is, to the letter,
  // a sentence of this page is said in the reader's language (src/lib/home/said-again.ts).
  const again = saidAgain([[ACCOUNT_WORDS, said], [FACEBOOK_WORDS, facebookSaid]], { app: APP_NAME, supportEmail: SUPPORT_EMAIL }, language);
  const sentence = readNotice("/account", query);
  // What a step on the photo has to say stands in the photo part, where the page opens; everything else at the top.
  // (The photo part's own sentences are moved with the Hosting page, which shows the same part.)
  const photoSaid = saidAtPhoto(query) ? sentence : null;
  // So does a step in "My social media accounts" (plans/206-accounts-in-my-account.md): said in that part.
  const accountsSaidHere = saidAtAccounts(query) ? sentence : null;
  const signed = photoSaid || accountsSaidHere || sentence === null ? null : again(sentence);
  const namedBy = typeof notice === "string" ? notice : "";
  // How this account signs in: with a password, with Google, with Facebook (plans/107-continue-with-facebook.md).
  const ways = await signInWaysOf(user.id);
  const password = ways.includes("credential");
  const facebook = ways.includes(FACEBOOK);
  // The switch came back from Facebook without joining it: a fixed sentence for the reason, never the address bar's own words.
  const facebookProblem = query.via === FACEBOOK && typeof query.error === "string" ? facebookSwitchProblem(query.error, facebookSaid) : null;
  const blocked = await blockedBy(user.id);
  const [hasCards] = await db.select({ id: schema.savedCards.id }).from(schema.savedCards).where(and(eq(schema.savedCards.userId, user.id), isNull(schema.savedCards.removedAt))).limit(1);
  const [{ reminders, calendarEmails }] = await db.select({ reminders: schema.user.reminderEmails, calendarEmails: schema.user.calendarEmails }).from(schema.user).where(eq(schema.user.id, user.id));
  // The switch for emails about hosts they follow, only while those emails exist at all (plans/31).
  const followEmails = followEmailsOn() ? await followEmailsOf(user.id) : null;
  const [asHost, asCustomer] = await Promise.all([averageFor(user.id, "host", new Date()), averageFor(user.id, "customer", new Date())]);
  const idConfirmed = (await identityState(user.id)).passed;
  // The person's own memberships as a member (also paused and ended ones, for their receipts).
  const memberships = await membershipsOf(user.id);
  // "Projects I support". One that was left at the card step and never paid is not listed: nothing was contributed.
  const supported = (await supportedBy(user.id)).filter(({ contribution, began }) => began || contribution.status !== "ended");
  // "Tips I gave" (plans/44): kept apart from projects. One that was left at the card step and never paid is not listed.
  const tips = await tipsBy(user.id);
  const hostNames = new Map(
    memberships.length > 0
      ? (await db.select({ id: schema.hostProfiles.userId, name: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, memberships.map((membership) => membership.hostId)))).map((row) => [row.id, row.name])
      : [],
  );
  // Their photo (plans/35, plans/129): one part for everyone, at the top of this page and nowhere else (the founder,
  // 1 January 2027; a host's Hosting page shows her photo as a link to here). Someone with no host profile also
  // connects an account in "My social media accounts", further down, as a host does.
  const [hostProfile] = await db.select({ userId: schema.hostProfiles.userId, displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, user.id));
  // "My calendar" (plans/145-calls-in-your-own-calendar, parts 3 to 5): Google Calendar, Outlook or Apple's. What shows
  // when is `yourCalendarOf`'s to say.
  // "Subscribe in Apple Calendar" (part 5) shows only to a browser on an iPhone, an iPad or a Mac.
  const calendar = await yourCalendarOf(db, { id: user.id, email: user.email, paused: user.paused, appleDevice: onAppleDevice((await headers()).get("user-agent")) });
  const site = await switches();
  const deletion = site.accountDeletion;
  // The "Language" row (plans/171-the-app-in-your-language): only while there is a language to choose.
  const languageRow = language !== ENGLISH || site.openLanguages.length > 0;
  // A Facebook notice only while it is true of this account: the address alone cannot make the page say that Facebook is on, or off.
  const facebookNamed = Object.hasOwn(FACEBOOK_NOTICES, namedBy) && (namedBy === "facebook-off") !== facebook ? facebookSaid[FACEBOOK_NOTICES[namedBy as keyof typeof FACEBOOK_NOTICES]] : null;
  // ("at": a host's display name holds an "@", which her page's rule refuses; said as her host profile says it.)
  const named = namedBy === "at" ? words(language, "host-profile-refusals").nameNoAt : Object.hasOwn(NOTICES, namedBy) ? said[NOTICES[namedBy as keyof typeof NOTICES]] : facebookNamed;
  const top = facebookProblem ?? signed ?? named;
  const when = (at: Date) => ({ when: () => <LocalTime iso={at.toISOString()} /> });
  const field = "mt-1 w-full rounded border border-neutral-400 bg-transparent px-3 py-2";

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <TopPhoto userId={user.id} name={hostProfile?.displayName ?? user.name} said={photoSaid} open={saidAtPhoto(query)} host={Boolean(hostProfile)} label={web.photoTitle} gone={query.gone === "1"} />
      <h1 className="text-2xl font-semibold">{said.title}</h1>

      {top && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {top}
        </p>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-semibold">{said.detailsTitle}</h2>
        <form action={saveAccount} className="mt-3 max-w-sm space-y-3">
          <label className="block text-sm">
            {said.name}
            <input dir="auto" name="name" type="text" defaultValue={user.name} required minLength={ACCOUNT_LIMITS.nameMin} maxLength={ACCOUNT_LIMITS.nameMax} className={field} />
          </label>
          <label className="block text-sm">
            {said.zone}
            <TimeZoneSelect zones={timeZones()} saved={user.timeZone} words={zones} />
          </label>
          <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5 text-sm">
            {said.save}
          </button>
        </form>
      </section>

      {/* "My social media accounts": for everyone, here and nowhere else (the founder, 1 January 2027). */}
      <AccountsPart userId={user.id} host={Boolean(hostProfile)} said={accountsSaidHere} language={language} now={new Date()} />

      {/* The language's own name, and the way to the page "Language", which leads back here. */}
      {languageRow && (
        <section id="language" className="mt-10 scroll-mt-4" data-account-language={language}>
          <h2 className="text-lg font-semibold">{said.languageTitle}</h2>
          <p className="mt-2 flex flex-wrap items-center gap-3 text-sm">
            <span lang={language}>{LANGUAGES.find((one) => one.code === language)?.name}</span>
            <Link href={`/language?next=${encodeURIComponent("/account#language")}`} className="underline underline-offset-2">
              {said.languageChange}
            </Link>
          </p>
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-lg font-semibold">{said.ratingsTitle}</h2>
        <p className="mt-1 text-sm opacity-70">{said.ratings}</p>
        {hostProfile && (
          <p className="mt-2 text-sm">
            {said.asHost} <Rating shown={asHost} newText={said.notEnough} words={small} language={language} />
          </p>
        )}
        <p className="mt-1 text-sm">
          {said.asCustomer} <Rating shown={asCustomer} newText={said.notEnough} words={small} language={language} />
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">{said.idTitle}</h2>
        {idConfirmed ? (
          <p className="mt-2 text-sm text-green-700">{said.idConfirmed}</p>
        ) : (
          <p className="mt-2 text-sm">
            {said.idNot}{" "}
            <Link href="/identity" className="underline underline-offset-2">
              {said.idButton}
            </Link>
          </p>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">{said.passwordTitle}</h2>
        {password ? (
          <ChangePasswordForm
            words={signIn}
            account={{ passwordCurrent: said.passwordCurrent, passwordNew: said.passwordNew, passwordButton: said.passwordButton, passwordWrong: said.passwordWrong, passwordChanged: said.passwordChanged }}
          />
        ) : (
          <p className="mt-2 text-sm opacity-70">
            {say(web.noPassword, { service: facebook ? (ways.includes("google") ? web.googleOrFacebook : "Facebook") : "Google", forgot: signIn.forgotLink }, language)}
            {facebook ? ` ${facebookSaid.passwordNote}` : ""}
          </p>
        )}
      </section>

      {/* "Also sign in with Facebook" (plans/107-continue-with-facebook.md): shown while Facebook sign-in is set up, and to anyone who has it on. */}
      {(facebook || facebookSignInConfigured) && (
        <section id="facebook" className="mt-10 scroll-mt-4" data-account-facebook>
          <h2 className="text-lg font-semibold">{facebookSaid.title}</h2>
          {facebook ? (
            <>
              <p className="mt-2 text-sm">{facebookSignInConfigured ? facebookSaid.on : say(facebookSaid.onButClosed, { app: APP_NAME }, language)}</p>
              {hasAnotherWayIn(ways, googleSignInConfigured) ? (
                <form action={stopFacebookSignIn} className="mt-3">
                  <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5 text-sm">
                    {facebookSaid.switchOff}
                  </button>
                </form>
              ) : (
                <p className="mt-1 text-sm opacity-70">{facebookSaid.needsPassword}</p>
              )}
            </>
          ) : (
            <>
              <p className="mt-2 text-sm opacity-70">{facebookSaid.offNote}</p>
              <div className="mt-3">
                <FacebookSwitchOn label={facebookSaid.off} notWorked={facebookSaid.notWorked} />
              </div>
            </>
          )}
        </section>
      )}

      {memberships.length > 0 && (
        <section id="memberships" className="mt-10 scroll-mt-4">
          <h2 className="text-lg font-semibold">{web.membershipsTitle}</h2>
          <p className="mt-1 text-sm opacity-70">{web.membershipsLead}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {memberships.map((membership) => (
              <li key={membership.id}>
                <Link href={`/memberships/${membership.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                  {hostNames.get(membership.hostId) ?? web.aHost}
                </Link>
                <span className="ms-2 opacity-70">{Object.hasOwn(MEMBERSHIP_STATE, membership.status) ? web[MEMBERSHIP_STATE[membership.status as keyof typeof MEMBERSHIP_STATE]] : ""}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {supported.length > 0 && (
        <section id="projects" className="mt-10 scroll-mt-4" data-supported>
          <h2 className="text-lg font-semibold">{web.projectsTitle}</h2>
          <p className="mt-1 text-sm opacity-70">{web.projectsLead}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {supported.map(({ contribution, projectName, hostName, latest }) => (
              <li key={contribution.id}>
                <Link href={`/contributions/${contribution.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                  {say(web.projectBy, { project: projectName, host: hostName }, language)}
                </Link>
                <span className="ms-2 opacity-70">
                  {say(contribution.kind === "monthly" ? web.monthly : web.once, { amount: moneyText(contribution.amountCents) }, language)}{" "}
                  {contribution.status === "ended" ? (
                    contribution.endedHow === "paid" ? web.paid : web.ended
                  ) : contribution.status === "card_step" ? (
                    web.waitingCard
                  ) : latest?.status === "held" && !latest.endedHow && latest.takeAt ? (
                    <Marked sentence={web.held} marks={when(latest.takeAt)} />
                  ) : contribution.kind === "monthly" ? (
                    contribution.accountPausedAt ? (
                      web.pausedAccount
                    ) : (
                      web.running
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
          <h2 className="text-lg font-semibold">{web.tipsTitle}</h2>
          <p className="mt-1 text-sm opacity-70">{web.tipsLead}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {tips.map(({ tip, row, hostName, callStartsAt }) => {
              const state = stateOf(row.payment);
              return (
                <li key={tip.id}>
                  <Link href={`/contributions/${tip.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                    {say(web.tipFor, { amount: moneyText(tip.amountCents, tip.currency), host: hostName }, language)}
                  </Link>
                  <span className="ms-2 opacity-70">
                    {callStartsAt && (
                      <>
                        <Marked sentence={web.forCall} marks={when(callStartsAt)} />{" "}
                      </>
                    )}
                    {state === "held" && row.payment.takeAt ? (
                      <Marked sentence={web.tipHeld} marks={when(row.payment.takeAt)} />
                    ) : state === "taken" ? (
                      row.payment.refundedCents > 0 ? (
                        say(web.paidBack, { amount: moneyText(row.payment.refundedCents, tip.currency) }, language)
                      ) : (
                        web.tipPaid
                      )
                    ) : state === "cancelled" ? (
                      web.cancelled
                    ) : state === "cancelling" ? (
                      web.cancelling
                    ) : state === "problem" ? (
                      say(web.lookedAt, { app: APP_NAME }, language)
                    ) : (
                      web.tipWaitingCard
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-lg font-semibold">{web.hostingTitle}</h2>
        <p className="mt-2 text-sm">
          <Link href="/host" className="inline-flex min-h-11 items-center underline underline-offset-2">
            {web.hostingLink}
          </Link>
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">{said.noticesTitle}</h2>
        <form action={saveReminders} className="mt-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="reminders" defaultChecked={reminders} /> {said.reminders}
          </label>
          <button type="submit" className="mt-2 rounded border border-neutral-500 px-3 py-1.5">
            {said.save}
          </button>
        </form>
        {/* The second line (plans/145-calls-in-your-own-calendar, part 1): on for everybody from the first day. */}
        <form action={saveCalendarEmails} className="mt-4 text-sm" data-calendar-emails>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="calendar" defaultChecked={calendarEmails} /> {said.calendar}
          </label>
          <button type="submit" className="mt-2 rounded border border-neutral-500 px-3 py-1.5">
            {said.save}
          </button>
        </form>
        {followEmails !== null && (
          <form action={saveFollowEmails} className="mt-4 text-sm" data-follow-emails>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="follows" defaultChecked={followEmails} /> {web.followEmails}
            </label>
            <p className="mt-1 opacity-70">
              <Marked
                sentence={web.followWhere}
                marks={{
                  following: (name) => (
                    <Link href="/following" className="underline underline-offset-2">
                      {name}
                    </Link>
                  ),
                }}
              />
            </p>
            <button type="submit" className="mt-2 rounded border border-neutral-500 px-3 py-1.5">
              {said.save}
            </button>
          </form>
        )}
      </section>

      {/* No sentence explains the buttons (the founder, 17 December 2026): what connecting does is on the privacy page. */}
      {calendar && (
        <section id="calendar" className="mt-10 scroll-mt-4" data-account-calendar={calendar.state}>
          <h2 className="text-lg font-semibold">{said.yourCalendarTitle}</h2>
          {calendar.line && (
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
              <span>{again(calendar.line)}</span>
              {/* Small and grey, as beside a connected social account (plans/137): taking away is the quiet thing here. */}
              {calendar.unlinkAsk && (
                <form action={unlinkGoogleCalendar}>
                  {/* (The question without its question mark, as each language writes one.) */}
                  <button type="submit" className="underline underline-offset-2 opacity-70 hover:opacity-100" aria-label={again(calendar.unlinkAsk).replace(/[?？؟¿\u037e]/g, "").trim()}>
                    {said.calendarUnlink}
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
                    {again(button.label)}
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
          <h2 className="text-lg font-semibold">{web.cardsTitle}</h2>
          <p className="mt-2 text-sm">
            <Link href="/account/cards" className="inline-flex min-h-11 items-center underline underline-offset-2">
              {web.cardsLink}
            </Link>
          </p>
        </section>
      )}

      {/* Only when somebody is blocked (the founder, 21 December 2026: less to read). */}
      {blocked.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">{said.blockedTitle}</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {blocked.map((person) => (
              <li key={person.id} className="flex items-center gap-3">
                <span>{person.name}</span>
                <form action={unblockAction}>
                  <input type="hidden" name="userId" value={person.id} />
                  <button type="submit" className="underline underline-offset-2">
                    {said.unblock}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10 text-sm">
        <SignOutButton label={words(language, "frame").signOut} />
        {/* While the founder's switch is on, the last line is the way to the page where a person deletes their own account (plans/45-phone-apps/19). */}
        {deletion ? (
          <p className="mt-4">
            <Link href="/account/delete" className="underline underline-offset-2 opacity-70 hover:opacity-100">
              {web.deleteLink}
            </Link>
          </p>
        ) : (
          <p className="mt-4 opacity-70">
            <WithSupportLink words={say(said.close, { supportEmail: SUPPORT_EMAIL }, language)} />
          </p>
        )}
      </section>
    </SitePage>
  );
}
