import { headers } from "next/headers";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { db, schema } from "@/db";
import { hasHours } from "@/lib/booking/calendar";
import { readNotice, withNotice } from "@/lib/notice";
import { formatMoney } from "@/lib/payments/access";
import { EARNINGS_WORDS, earningsRules } from "@/lib/payments/earnings-words";
import { EXAMPLE_PRICE_PER_15_CENTS, feeExampleWords } from "@/lib/payments/fee-parts";
import { getHostSettings, profileCountry, refreshPayoutsReady } from "@/lib/payments/hosts";
import { feeWordsViewFor, payWayOf } from "@/lib/payments/pay-way";
import { ownCurrencyWords, signUpCountryNotes } from "@/lib/profiles/currency-words";
import { PAYOUT_WORDS } from "@/lib/payments/payout-words";
import { MAX_PRICE_PER_15_CENTS, topPriceOf } from "@/lib/payments/pricing";
import { HOME_COUNTRY, hostCountries, hostCountryName } from "@/lib/profiles/countries";
import { FREE_CANCEL_CHOICES_MINUTES } from "@/lib/payments/rules";
import { stripeConfigured } from "@/lib/payments/stripe";
import { bioSettings, isAutomatic } from "@/lib/profiles/bio-check";
import { ownPhotoState } from "@/lib/profiles/photo";
import { languageNames } from "@/lib/profiles/languages";
import { PHOTO } from "@/lib/profiles/photo-rules";
import { guessHostCountry, networkCountry } from "@/lib/profiles/country-guess";
import { ACCOUNT_WORDS, accountIntro, CANCEL_RULE_LABEL, COUNTRY_WORDS, earlierAccountWords, gettingStarted, hostBoxWords, HOSTING_WORDS, MOVE_WORDS, moveSwitched, moveUnderWay, placeOf, topPriceWords } from "@/lib/profiles/hosting-words";
import { countryWayOf, earlierAccountsOf, MOVE_PROJECT_NOTE, moveCountries, projectNoteFor, settleMove, switchedWordsOf, type CountryWay } from "@/lib/profiles/move";
import { headingChoice } from "@/lib/profiles/heading";
import { hostPageAddress } from "@/lib/profiles/host-page";
import { connectAddress } from "@/lib/profiles/host-page-words";
import { ABOUT_MAX, countsForLive, NAME_MAX, NAME_MIN, sellerKindOf } from "@/lib/profiles/profiles";
import { acceptedHostAgreementBefore, holdsHostAgreement, hostBoxAgreements, shownValue } from "@/legal/accept";
import { agreementsToAccept } from "@/legal/versions";
import { isNetwork, NETWORKS } from "@/lib/profiles/social";
import { instagramSignInOn } from "@/lib/profiles/instagram";
import { tiktokSignInOn } from "@/lib/profiles/tiktok";
import { youtubeSignInOn } from "@/lib/profiles/youtube";
import { runningProjectOf, startProblem } from "@/lib/projects/projects";
import { projectsOnFor, sixCountriesOpen, switches } from "@/lib/safety/switches";
import { failingSources } from "@/lib/posts/jobs";
import { isPostNetwork } from "@/lib/posts/rules";
import { NETWORK_NAMES, slidesOf } from "@/lib/posts/views";
import { POST_WORDS } from "@/lib/posts/words";
import { VideosSlide } from "@/components/videos-slide";
import { identityState } from "@/lib/safety/identity";
import { requireUser } from "@/lib/session";
import { CallsPauseBox } from "@/components/calls-pause-box";
import {
  answerHostBoxAction,
  addSocial,
  cancelMoveAction,
  changeCountry,
  continueMove,
  openEarlierAccount,
  connectInstagram,
  connectTikTok,
  connectYouTube,
  createProfile,
  removeOwnPhoto,
  removeSocial,
  pickHeading,
  saveCancelRule,
  saveProfile,
  saveVerifiedOnly,
  setHidden,
  setVideos,
  socialReady,
  startPayoutSetup,
  usePhoto,
  useTikTokPhoto,
} from "./actions";
import { ShareLink } from "@/components/copy-link";
import { HostPhoto } from "@/components/host-photo";
import { SitePage } from "@/components/site-page";
import { Earnings } from "./earnings";
import { CountryField } from "./country-field";
import { LanguagePicker } from "./language-picker";
import { MembershipPart } from "./membership";

export const metadata: Metadata = { title: "Hosting" };


export default async function HostPage(props: PageProps<"/host">) {
  const user = await requireUser("/host");
  const notice = readNotice("/host", await props.searchParams);
  const identity = await identityState(user.id);
  // A move whose new payout account Stripe has finished checking is switched before anything is read
  // (profiles/move.ts, plans/83 part 2): the page then shows her new country, and says so.
  if ((await settleMove(user.id)) === "switched") redirect(withNotice("/host", (await switchedWordsOf(user.id)) ?? moveSwitched(hostCountryName((await profileCountry(user.id)) ?? ""))));
  const [profile] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, user.id));
  // The Host Agreement in effect, as the forms below show and send it (plans/46, part 1).
  const hostAgreements = agreementsToAccept("hosting", new Date());
  const sellerKind = profile ? sellerKindOf(profile) : null;
  // A host from before the Host Agreement existed, or one who has not said business or private, is asked in a box at the top.
  const holdsAgreement = profile ? await holdsHostAgreement(user.id, new Date()) : true;
  // What the box's one tick accepts: the Host Agreement, and, for a host who passed the identity check under an
  // earlier Identity Check Notice, the notice in effect (plans/62-stand-in-hosts.md, decision 19).
  const boxAgreements = profile ? await hostBoxAgreements(user.id, new Date()) : hostAgreements;
  const owesNotice = boxAgreements.some((one) => one.name === "identity-check-notice");
  const boxNeeded = Boolean(profile) && (!holdsAgreement || sellerKind === null || owesNotice);
  // The box's words follow what is missing. A host who has said business or private is only asked for the Host
  // Agreement: as "a new version" if she accepted an earlier one (part 2), and as the one thing missing if not.
  const agreementOnly = Boolean(profile) && !holdsAgreement && sellerKind !== null;
  const boxWords = hostBoxWords({ agreementOnly, acceptedBefore: agreementOnly ? await acceptedHostAgreementBefore(user.id) : false, notice: !owesNotice ? undefined : holdsAgreement && sellerKind !== null ? "only" : "also" });
  const sellerChoice = (chosen: string | null) => (
    <fieldset className="text-sm">
      <legend>{HOSTING_WORDS.sellerQuestion}</legend>
      <label className="mt-1 flex items-start gap-2">
        <input type="radio" name="sellerKind" value="private" required defaultChecked={chosen === "private"} className="mt-1" />
        <span>{HOSTING_WORDS.sellerPrivate}</span>
      </label>
      <label className="mt-1 flex items-start gap-2">
        <input type="radio" name="sellerKind" value="business" required defaultChecked={chosen === "business"} className="mt-1" />
        <span>{HOSTING_WORDS.sellerBusiness}</span>
      </label>
      <span className="mt-1 block opacity-70">{HOSTING_WORDS.sellerHint}</span>
    </fieldset>
  );
  const agreementTick = (agreements: typeof hostAgreements) => (
    <>
      <input type="hidden" name="shown" value={shownValue(agreements)} />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="hostAgreement" required className="mt-1" />
        <span>
          I have read and accept the{" "}
          {agreements.map((agreement, index) => (
            <span key={agreement.name}>
              {index > 0 && " and the "}
              <Link href={agreement.href} target="_blank" className="underline underline-offset-2" data-agreement={`${agreement.name}@${agreement.version}`}>
                {agreement.title}
              </Link>
            </span>
          ))}
          .
        </span>
      </label>
    </>
  );
  const hostAgreementTick = agreementTick(hostAgreements);
  const socials = profile
    ? await db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, user.id)).orderBy(schema.socialAccounts.network)
    : [];
  const field = "mt-1 w-full rounded border border-neutral-400 bg-transparent px-3 py-2";
  const smallButton = "rounded border border-neutral-500 px-3 py-1.5 text-sm";
  const primaryButton = "rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white";
  const now = new Date();

  let settings = await getHostSettings(user.id);
  // Always ask Stripe; never assume the account is ready. If Stripe cannot be asked, the page says so:
  // what it then shows is what was last known, not a fresh answer.
  let payoutsUnchecked = false;
  if (settings.stripeAccountId && stripeConfigured()) {
    await refreshPayoutsReady(user.id).catch(() => {
      payoutsUnchecked = true;
    });
    settings = await getHostSettings(user.id);
  }

  // "Getting started": what a new host has to do before anyone can ask for a call, in order. It reads what is already stored.
  const anyHours = await hasHours(user.id, now);
  const paid = profile ? profile.pricePer15Cents > 0 : false;
  // How she can change her country (plans/83-a-host-changes-her-country.md): at once while nobody has asked her for
  // a call or paid her (part 1), by a move after that (part 2), or not at the moment.
  const countryWay: CountryWay = profile ? await countryWayOf({ id: user.id, paused: Boolean(user.paused) }, profile.country) : { is: "none" };
  const mayChangeCountry = countryWay.is === "at_once";
  // The six countries of plans/78 are on the lists unless the founder closed them (safety/switches.ts).
  const sixOpen = await sixCountriesOpen();
  // A host with a project who could move into one of the six reads what that does to her project (website only).
  const projectNote = profile && sixOpen && (countryWay.is === "move" || (countryWay.is === "at_once" && countryWay.anyWay)) ? await projectNoteFor(user.id, profile.country) : false;
  // The payout accounts she had before a move: they stay open, and she can still put their bank details right.
  // (Not for a paused account, which gets no button that leads to Stripe; the app's screen does the same.)
  const earlierAccounts = profile && !user.paused && stripeConfigured() ? await earlierAccountsOf(user.id) : [];
  // For someone who applies: the country the form shows first, from her time zone or her network.
  const guessedCountry = profile ? null : guessHostCountry({ timeZone: user.timeZone, network: networkCountry(await headers()), sixOpen });
  // A host outside the United States is paid in their own money, which Stripe turns their dollars into.
  const abroad = profile ? profile.country !== HOME_COUNTRY : false;
  // The host's saved languages by name; none for a host who has not chosen yet (plans/34-host-languages.md).
  const savedLanguages = profile ? languageNames(profile.languages) : [];
  // Only an account that was confirmed automatically counts for the page going live (plans/62-stand-in-hosts.md, decision 25).
  const proven = socials.some(countsForLive);
  // With two or more such accounts she can pick which one is her heading (plans/62-stand-in-hosts.md, "Heading choice").
  const heading = headingChoice(socials);
  const checkSettings = bioSettings();
  // Her new videos as posts (plans/103-new-videos-as-posts.md): the networks the founder switched on, her slides, and a source that could not be read for days.
  const postsOn = (await switches()).postsNetworks;
  const videoSlides = postsOn.length > 0 ? await slidesOf(user.id) : new Map<string, { on: boolean }>();
  const videosFailing = postsOn.length > 0 ? await failingSources(now, user.id) : [];
  // While this is on, a TikTok account is proven by signing in at TikTok, and no longer with a code.
  const tiktokOn = tiktokSignInOn();
  // While this is on, an Instagram account can also be proven by signing in at Meta. The code stays.
  const instagramOn = instagramSignInOn();
  // While this is on, a YouTube channel is proven by signing in at Google, and no longer with a code (plans/104-connect-your-youtube.md).
  const youtubeOn = youtubeSignInOn();
  /** The networks with a "Connect your …" button in place of a code, and the button's words. */
  const signInButton: Partial<Record<string, string>> = { ...(tiktokOn ? { tiktok: "Connect your TikTok" } : {}), ...(youtubeOn ? { youtube: ACCOUNT_WORDS.connectYouTube } : {}) };
  // The host's photo (plans/29, plans/33): taken from a confirmed Instagram account, with the key that reads bios,
  // or from a confirmed TikTok account, at a sign-in there (Connect keeps no key from TikTok).
  const photoState = profile ? await ownPhotoState(user.id) : { photo: null, locked: false };
  const photoFromInstagram = Boolean(checkSettings.instagram) && socials.some((social) => social.network === "instagram" && social.confirmedAt);
  const photoFromTikTok = tiktokOn && socials.some((social) => social.network === "tiktok" && social.confirmedAt);
  // The list's own words are the app's too (src/lib/profiles/hosting-words.ts); where a line leads is this page's.
  const stepHref = { profile: "#profile", identity: "/identity?next=%2Fhost", account: "#social", approval: undefined, payouts: "#paid", calendar: "/host/calendar" } as const;
  const steps = gettingStarted({ status: profile?.status ?? null, identityPassed: identity.passed, proven, paused: Boolean(user.paused), underage: identity.underage, paid, payoutsReady: settings.payoutsReady, hasHours: anyHours }).map((step) => ({
    ...step,
    href: step.go ? stepHref[step.key] : undefined,
  }));
  const allDone = steps.every((step) => step.done);
  const projectsOn = await projectsOnFor(user.id);
  // The sections of this page that can be jumped to, in the order they stand, each with the name its link has.
  const jumps = [
    ...(identity.passed ? [] : [["identity", "Who you are"]]),
    ["profile", "Profile"],
    ...(profile ? [["social", "Social accounts"], ["photo", "Photo"]] : []),
    ["paid", "Getting paid"],
    ["membership", "Membership"],
    ...(projectsOn ? [["project", "Project"]] : []),
    ["cancelling", "Cancelling rule"],
    ["who-can-ask", "Who can ask"],
  ];

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold">Hosting</h1>
      <p className="mt-2 text-sm">
        <Link href="/host/requests" className="underline underline-offset-2">
          Requests for calls
        </Link>
        <Link href="/host/calendar" className="ml-4 underline underline-offset-2">
          Available hours (and call lengths)
        </Link>
        <Link href="/connection-test" className="ml-4 underline underline-offset-2">
          Test your connection
        </Link>
      </p>
      {/* One row of links that jump to this page's sections; only to those that are drawn (plans/75-easier-to-use.md, choice T). */}
      <nav aria-label="On this page" className="mt-1 flex flex-wrap items-center gap-x-4 text-sm" data-jump-links>
        <span className="opacity-70">On this page:</span>
        {jumps.map(([id, words]) => (
          <Link key={id} href={`#${id}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {words}
          </Link>
        ))}
      </nav>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {user.paused && (
        <p className="mt-6 rounded border border-red-600 p-3 text-sm">
          {HOSTING_WORDS.paused}{" "}
          <Link href="/paused" className="underline underline-offset-2">
            Why, and what to do
          </Link>
        </p>
      )}

      {/* Paused for missed calls (plans/99-host-misses-calls.md): why, and the way back. */}
      {profile && !user.paused && <CallsPauseBox hostId={user.id} from="hosting" />}

      {!allDone && (
        <section className="mt-6 rounded border border-blue-600 p-4 text-sm">
          <h2 className="text-base font-semibold">{HOSTING_WORDS.startTitle}</h2>
          <p className="mt-1 opacity-80">{HOSTING_WORDS.startIntro}</p>
          <ol className="mt-3 space-y-2">
            {steps.map((step, index) => (
              <li key={step.text} className="flex gap-2">
                <span aria-hidden className={step.done ? "text-green-700" : "opacity-50"}>
                  {step.done ? "✓" : "○"}
                </span>
                <span>
                  <span className="sr-only">{step.done ? "Done: " : "To do: "}</span>
                  {index + 1}. {step.text}
                  {!step.done && step.href && (
                    <>
                      {" "}
                      <Link href={step.href} className="underline underline-offset-2">
                        {step.go}
                      </Link>
                    </>
                  )}
                  {!step.done && step.note && <span className="block opacity-80">{step.note}</span>}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Only while the check is still to do: a finished step does not stay on the page (plans/91). "Your account" says that it is confirmed. */}
      {!identity.passed && (
        <section id="identity" className="mt-8 scroll-mt-4">
          <h2 className="text-lg font-semibold">Confirm who you are</h2>
          <p className="mt-2 text-sm">
            Before you can accept a call, confirm that you are a real adult with a photo of your ID and a selfie, on Stripe&apos;s own
            pages. Your page can go live before that.{" "}
            <Link href="/identity?next=%2Fhost" className="underline underline-offset-2">
              Start here
            </Link>
            .
          </p>
        </section>
      )}

      {boxNeeded && (
        <section className="mt-8 rounded border border-neutral-500 p-4" data-host-box>
          <h2 className="text-lg font-semibold">{boxWords.title}</h2>
          <p className="mt-2 text-sm">{boxWords.text}</p>
          <form action={answerHostBoxAction} className="mt-3 max-w-md space-y-3">
            {sellerChoice(sellerKind)}
            {agreementTick(boxAgreements)}
            <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
              Save
            </button>
          </form>
        </section>
      )}

      <section id="profile" className="mt-8 scroll-mt-4">
        <h2 className="text-lg font-semibold">Your host profile</h2>
        {!profile ? (
          <>
            <p className="mt-2 text-sm opacity-70">{HOSTING_WORDS.applyIntro}</p>
            <form action={createProfile} className="mt-3 max-w-md space-y-3">
              <label className="block text-sm">
                Display name (what people see)
                <input name="displayName" type="text" defaultValue={user.name} required minLength={NAME_MIN} maxLength={NAME_MAX} className={field} />
              </label>
              <label className="block text-sm">
                Handle (the address of your page: /h/your_handle)
                <input name="handle" type="text" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_]+" autoCapitalize="none" className={field} />
                <span className="mt-1 block opacity-70">{HOSTING_WORDS.handleHint}</span>
              </label>
              <label className="block text-sm">
                About you (up to {ABOUT_MAX} characters)
                <textarea name="about" rows={3} maxLength={ABOUT_MAX} className={field} />
              </label>
              <LanguagePicker chosen={[]} />
              <label className="block text-sm">
                {HOSTING_WORDS.priceLabel}
                <input name="price" type="number" min={5} max={MAX_PRICE_PER_15_CENTS / 100} step="0.01" defaultValue="20" required className={field} />
                {/* The fee in its two parts, worked out for the price the form starts with (plans/78, part 1). */}
                <span className="mt-1 block opacity-70" data-fee-example>
                  {feeExampleWords(EXAMPLE_PRICE_PER_15_CENTS, { example: true })}
                </span>
              </label>
              <label className="block text-sm">
                Where are you based?
                {/* Her own country is shown first, as far as it can be guessed (profiles/country-guess.ts). She can choose another. */}
                {/* A country with a fee of its own (the six of plans/78) shows that fee as soon as it is picked. */}
                <CountryField countries={hostCountries(sixOpen)} start={guessedCountry ?? ""} fees={signUpCountryNotes(sixOpen)} className={field} />
                {guessedCountry && (
                  <span className="mt-1 block" data-country-guessed>
                    {HOSTING_WORDS.countryGuessed}
                  </span>
                )}
                <span className="mt-1 block opacity-70">{HOSTING_WORDS.countryHint}</span>
              </label>
              {sellerChoice(null)}
              {hostAgreementTick}
              <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
                Create my host profile
              </button>
            </form>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm">
              {profile.status === "pending" && HOSTING_WORDS.pending}
              {profile.status === "declined" && HOSTING_WORDS.declined}
              {profile.status === "suspended" && HOSTING_WORDS.suspended}
              {(profile.status === "declined" || profile.status === "suspended") && profile.decidedReason && (
                <span className="mt-1 block" data-decided-reason>
                  The reason: {profile.decidedReason}
                </span>
              )}
              {profile.status === "approved" && profile.hidden && HOSTING_WORDS.approvedHidden}
              {profile.status === "approved" && !profile.hidden && (
                <>
                  {/* The address in full, and the link leads to that very address: what she reads, what the browser's own "copy link" gives and what the button shares or copies are one (plans/70, choice M; plans/74-share-your-link.md). */}
                  {HOSTING_WORDS.approvedPublic}{" "}
                  <Link href={hostPageAddress(profile.handle)} className="underline underline-offset-2">
                    {hostPageAddress(profile.handle)}
                  </Link>{" "}
                  <ShareLink address={hostPageAddress(profile.handle)} />
                </>
              )}
            </p>
            {/* Above the profile's own form, not inside it: the change of country is a form of its own, so that Enter in a field of the profile saves the profile. */}
            <div className="mt-3 max-w-md space-y-3">
              {/* Never "@handle": the Connect handle must not look like a social media account (plans/62-stand-in-hosts.md, decision 28). */}
              <p className="text-sm opacity-70" data-connect-address>
                {connectAddress(profile.handle)} (contact support to change it)
              </p>
              <p className="text-sm opacity-70" data-host-country={profile.country}>
                {COUNTRY_WORDS.basedIn} {hostCountryName(profile.country)}
                {countryWay.is === "none" ? ` ${COUNTRY_WORDS.fixed}` : ""}
              </p>
              {countryWay.is === "refused" && (
                <p className="text-sm opacity-70" data-move-refused>
                  {countryWay.words}
                </p>
              )}
              {/* A host with customers and money moves: a second payout account first, then the switch (part 2). */}
              {countryWay.is === "move" && (
                <details className="text-sm" data-start-move>
                  <summary className="cursor-pointer underline underline-offset-2">{MOVE_WORDS.open}</summary>
                  <form action={changeCountry} className="mt-2 space-y-2 rounded border border-neutral-300 p-3">
                    <p className="opacity-70">{MOVE_WORDS.hint}</p>
                    {projectNote && (
                      <p className="opacity-70" data-move-project-note>
                        {MOVE_PROJECT_NOTE}
                      </p>
                    )}
                    <label className="block">
                      {MOVE_WORDS.label}
                      {/* The fee of one of the six countries, and the currency she is paid in, are shown as soon as she picks. */}
                      <CountryField name="newCountry" choose={COUNTRY_WORDS.choose} countries={moveCountries(profile.country, sixOpen)} start="" fees={signUpCountryNotes(sixOpen)} className={field} />
                    </label>
                    <button type="submit" className={smallButton}>
                      {MOVE_WORDS.button}
                    </button>
                  </form>
                </details>
              )}
              {countryWay.is === "moving" && (
                <div className="space-y-2 rounded border border-neutral-300 p-3 text-sm" data-move-under-way={countryWay.toCountry}>
                  <p>{moveUnderWay(hostCountryName(profile.country), hostCountryName(countryWay.toCountry))}</p>
                  <div className="flex flex-wrap gap-2">
                    {!user.paused && (
                      <form action={continueMove}>
                        <button type="submit" className={smallButton}>
                          {MOVE_WORDS.goOn}
                        </button>
                      </form>
                    )}
                    <form action={cancelMoveAction}>
                      <button type="submit" className="px-1 py-1.5 text-sm underline underline-offset-2">
                        {MOVE_WORDS.cancel}
                      </button>
                    </form>
                  </div>
                </div>
              )}
              {/* While nobody has asked her for a call or paid her, she changes a wrong country herself (plans/83-a-host-changes-her-country.md, part 1). */}
              {mayChangeCountry && (
                <details className="text-sm" data-change-country>
                  <summary className="cursor-pointer underline underline-offset-2">{COUNTRY_WORDS.open}</summary>
                  <form action={changeCountry} className="mt-2 space-y-2 rounded border border-neutral-300 p-3">
                    <p className="opacity-70">{COUNTRY_WORDS.hint}</p>
                    {projectNote && (
                      <p className="opacity-70" data-move-project-note>
                        {MOVE_PROJECT_NOTE}
                      </p>
                    )}
                    {/* Without a payout account, while Connect holds money for her: the six are not on her list, and she reads why. */}
                    {sixOpen && countryWay.is === "at_once" && !countryWay.anyWay && (
                      <p className="opacity-70" data-payouts-first>
                        {MOVE_WORDS.payoutsFirstHint}
                      </p>
                    )}
                    <label className="block">
                      {COUNTRY_WORDS.label}
                      <CountryField
                        name="newCountry"
                        choose={COUNTRY_WORDS.choose}
                        countries={hostCountries(sixOpen && countryWay.is === "at_once" && countryWay.anyWay).filter((country) => country.code !== profile.country)}
                        start=""
                        fees={signUpCountryNotes(sixOpen)}
                        className={field}
                      />
                    </label>
                    <button type="submit" className={smallButton}>
                      {COUNTRY_WORDS.button}
                    </button>
                  </form>
                </details>
              )}
            </div>
            <form action={saveProfile} className="mt-3 max-w-md space-y-3">
              <label className="block text-sm">
                Display name
                <input name="displayName" type="text" defaultValue={profile.displayName} required minLength={NAME_MIN} maxLength={NAME_MAX} className={field} />
                <span className="mt-1 block opacity-70">{HOSTING_WORDS.displayNameHint}</span>
              </label>
              <label className="block text-sm">
                About you (up to {ABOUT_MAX} characters)
                <textarea name="about" rows={3} maxLength={ABOUT_MAX} defaultValue={profile.about} className={field} />
              </label>
              <p className="text-sm" data-host-languages={savedLanguages.length}>
                {savedLanguages.length > 0 ? (
                  <span className="opacity-70">{`Saved languages: ${savedLanguages.join(", ")}`}</span>
                ) : (
                  HOSTING_WORDS.languagesNone
                )}
              </p>
              <LanguagePicker chosen={profile.languages} />
              {sellerChoice(sellerKind)}
              <label className="block text-sm">
                {HOSTING_WORDS.priceLabel}
                {/* A host from before free calls were taken away is shown the lowest price, and must save one. */}
                <input name="price" type="number" min={5} max={topPriceOf(profile) / 100} step="0.01" defaultValue={(Math.max(profile.pricePer15Cents, 500) / 100).toFixed(2)} required className={field} />
                {/* The fee in its two parts, for the price in the field as it opens (plans/78, part 1): her saved price, or the lowest one
                    as an example for a host from before free calls ended. It does not follow the field while she types. */}
                <span className="mt-1 block opacity-70" data-fee-example>
                  {feeExampleWords(Math.max(profile.pricePer15Cents, 500), { example: profile.pricePer15Cents === 0, view: feeWordsViewFor(profile.country) })}
                </span>
                {/* A host abroad types dollars but is paid in her own currency, named here (the founder's words of 4 December 2026). */}
                {ownCurrencyWords(profile.country) && (
                  <span className="mt-1 block opacity-70" data-own-currency>
                    {ownCurrencyWords(profile.country)}
                  </span>
                )}
                {/* Only a host the founder gave a higher top price than everyone's is told about it (plans/48). */}
                {profile.topPricePer15Cents !== null && (
                  <span className="mt-1 block text-sm" data-top-price>
                    {topPriceWords(formatMoney(topPriceOf(profile)))}
                  </span>
                )}
                {profile.pricePer15Cents === 0 && (
                  <span className="mt-1 block text-sm" data-free-no-more>
                    {HOSTING_WORDS.freeNoMore}
                  </span>
                )}
              </label>
              <button type="submit" className={smallButton}>
                Save profile
              </button>
            </form>
            <form action={setHidden} className="mt-3">
              <input type="hidden" name="hidden" value={profile.hidden ? "no" : "yes"} />
              <button type="submit" className="text-sm underline underline-offset-2">
                {profile.hidden ? HOSTING_WORDS.stopHiding : HOSTING_WORDS.hide}
              </button>
            </form>
          </>
        )}
      </section>

      {profile && (
        <section id="social" className="mt-10 scroll-mt-4">
          <h2 className="text-lg font-semibold">{ACCOUNT_WORDS.title}</h2>
          <p className="mt-2 text-sm opacity-70">{accountIntro(youtubeOn)}</p>
          {youtubeOn && (
            <form action={connectYouTube} className="mt-3">
              <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white" data-connect-youtube>
                {ACCOUNT_WORDS.connectYouTube}
              </button>
              <p className="mt-1 text-sm opacity-70">{ACCOUNT_WORDS.connectYouTubeWords}</p>
            </form>
          )}
          {tiktokOn && (
            <form action={connectTikTok} className="mt-3">
              <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white">
                Connect your TikTok
              </button>
              <p className="mt-1 text-sm opacity-70">
                For TikTok there is no code: you sign in at TikTok, and your account is confirmed at once. We never see your
                TikTok password.
              </p>
            </form>
          )}
          {instagramOn && (
            <form action={connectInstagram} className="mt-3">
              <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white">
                Connect your Instagram
              </button>
              <p className="mt-1 text-sm opacity-70">
                A way to confirm your Instagram account without a code: sign in at Meta and share the account with us. It works for
                Creator and Business accounts. Meta will ask you to pick a business portfolio and the account to share; share only
                the one for your page. Meta&apos;s screen says we can &quot;access profile and posts&quot;; we read the account&apos;s number
                and name and nothing else. We never see your password.
              </p>
            </form>
          )}
          {socials.length > 0 && (
            <ul className="mt-3 space-y-3">
              {socials.map((social) => {
                const expired = social.codeExpiresAt <= now;
                // Connect looks itself (Instagram and YouTube, when their settings are there), or the founder does.
                const automatic = isAutomatic(social.network, checkSettings);
                const place = placeOf(social.network);
                // TikTok or YouTube while its sign-in is on: no code and no "I've done it"; the button above is the way.
                const button = signInButton[social.network];
                const bySignIn = button !== undefined;
                return (
                  <li key={social.id} className="rounded border border-neutral-400 p-3 text-sm">
                    <p className="font-medium">
                      {isNetwork(social.network) ? NETWORKS[social.network].label : social.network}: @{social.nameKey}
                    </p>
                    {social.confirmedAt ? (
                      <p className="mt-1 text-green-700">
                        {social.providerAccountId ? ACCOUNT_WORDS.confirmedBySignIn : social.confirmedBy ? ACCOUNT_WORDS.confirmedByHand : ACCOUNT_WORDS.confirmed}
                      </p>
                    ) : bySignIn && (expired || !social.claimedAt || automatic) ? (
                      <p className="mt-1">Press &quot;{button}&quot; above to confirm this account.</p>
                    ) : expired ? (
                      <p className="mt-1">{ACCOUNT_WORDS.expired}</p>
                    ) : social.claimedAt && !automatic ? (
                      <p className="mt-1">
                        Waiting for us to check. Keep <code className="font-mono">{social.code}</code> in {place} until it is confirmed.
                        {bySignIn && ` Or press "${button}" above to finish at once.`}
                      </p>
                    ) : (
                      <>
                        <p className="mt-1">
                          Put this code anywhere in {place}: <code className="font-mono font-semibold">{social.code}</code>
                        </p>
                        <p className="mt-1 opacity-70">
                          The code works until <LocalTime iso={social.codeExpiresAt.toISOString()} />.
                          {automatic && social.network === "instagram" && ACCOUNT_WORDS.creatorOnly}
                        </p>

                      </>
                    )}
                    {/* Her new videos as posts (plans/103-new-videos-as-posts.md): a slide under a confirmed account, while the founder has switched this network on. */}
                    {social.confirmedAt && isPostNetwork(social.network) && postsOn.includes(social.network) && (
                      <div className="mt-2 flex items-center gap-3" data-videos-slide={videoSlides.get(social.network)?.on ? "on" : "off"}>
                        <VideosSlide network={social.network} on={videoSlides.get(social.network)?.on ?? false} label={POST_WORDS.slide(NETWORK_NAMES[social.network])} change={setVideos} />
                        <p className="min-w-0">
                          <span className="font-medium">{POST_WORDS.slide(NETWORK_NAMES[social.network])}</span>
                          <span className="block opacity-70">
                            {videoSlides.get(social.network)?.on ? POST_WORDS.slideOn(NETWORK_NAMES[social.network]) : POST_WORDS.slideOff(NETWORK_NAMES[social.network])}
                          </span>
                          {videosFailing.some((failing) => failing.network === social.network) && (
                            <span className="mt-1 block" data-videos-failing>
                              {POST_WORDS.failing(NETWORK_NAMES[social.network])}
                            </span>
                          )}
                        </p>
                      </div>
                    )}
                    {heading?.current === social.id && (
                      <p className="mt-1 opacity-70" data-heading-now>
                        {ACCOUNT_WORDS.isHeading}
                      </p>
                    )}
                    {/* For an Instagram account that is not confirmed, in whatever state its code is: the other way. */}
                    {instagramOn && social.network === "instagram" && !social.confirmedAt && <p className="mt-1 opacity-70">Or press &quot;Connect your Instagram&quot; above.</p>}
                    <div className="mt-2 flex gap-4">
                      {!social.confirmedAt && !expired && !bySignIn && (automatic || !social.claimedAt) && (
                        <form action={socialReady}>
                          <input type="hidden" name="id" value={social.id} />
                          <button type="submit" className={smallButton}>
                            {automatic ? ACCOUNT_WORDS.checkNow : ACCOUNT_WORDS.doneIt}
                          </button>
                        </form>
                      )}
                      {heading?.others.includes(social.id) && (
                        <form action={pickHeading}>
                          <input type="hidden" name="id" value={social.id} />
                          <button type="submit" className={smallButton} data-use-as-heading>
                            {ACCOUNT_WORDS.asHeading}
                          </button>
                        </form>
                      )}
                      <form action={removeSocial}>
                        <input type="hidden" name="id" value={social.id} />
                        <button type="submit" className="underline underline-offset-2">
                          Remove
                        </button>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <form action={addSocial} className="mt-4 flex max-w-md flex-wrap items-end gap-2">
            <label className="block text-sm">
              Network
              <select name="network" className={field}>
                {Object.entries(NETWORKS)
                  .filter(([key]) => signInButton[key] === undefined)
                  .map(([key, rule]) => (
                    <option key={key} value={key}>
                      {rule.label}
                    </option>
                  ))}
              </select>
            </label>
            <label className="block flex-1 text-sm">
              Account name
              <input name="name" type="text" required maxLength={200} placeholder="@yourname" autoCapitalize="none" className={field} />
            </label>
            <button type="submit" className={smallButton}>
              Add
            </button>
          </form>
          <p className="mt-1 text-sm opacity-70">{ACCOUNT_WORDS.onePer}</p>
        </section>
      )}

      {profile && (
        <section id="photo" className="mt-10 scroll-mt-4">
          <h2 className="text-lg font-semibold">Your photo</h2>
          {photoState.locked ? (
            <p className="mt-2 text-sm">Your photo was removed by Connect, and you cannot choose another one. If you have questions, write to us.</p>
          ) : (
            <>
              <p className="mt-2 text-sm opacity-70">
                Your page and the search results can show a photo in place of the first letter of your name. You can upload a picture
                {checkSettings.instagram || tiktokOn ? `, or use the profile picture of your confirmed ${checkSettings.instagram ? "Instagram" : "TikTok"}${checkSettings.instagram && tiktokOn ? " or TikTok" : ""} account` : ""}
                . We make our own copy and have it checked automatically before anyone sees it. For the check, our copy is sent to a
                checking service, without your name. We keep our copy until you remove it (the privacy page says when we must keep one
                longer). You have one photo at a time, and {PHOTO.triesPerDay} tries in 24 hours. Of a picture you upload, the middle is
                shown, in a circle. When you ask another host for a call, they see this photo beside your name.
                {Boolean(checkSettings.instagram) && " On Instagram it works for Creator and Business accounts."}
                {tiktokOn && " For TikTok you sign in at TikTok once more: that is how we get the picture. Your account on this page is not changed by it."}
              </p>
              <div className="mt-3 flex items-center gap-4">
                <HostPhoto photoId={photoState.photo?.id ?? null} name={profile.displayName} />
                <p className="text-sm">
                  {photoState.photo?.network === "upload" ? (
                    <>
                      Uploaded <LocalTime iso={photoState.photo.takenAt.toISOString()} />.
                    </>
                  ) : photoState.photo ? (
                    <>
                      From {isNetwork(photoState.photo.network) ? NETWORKS[photoState.photo.network].label : photoState.photo.network} @{photoState.photo.sourceNameKey}, taken{" "}
                      <LocalTime iso={photoState.photo.takenAt.toISOString()} />.
                    </>
                  ) : (
                    "You have no photo yet. Your page shows this letter."
                  )}
                </p>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-4">
                {/* One button for each confirmed account that can give a photo. The one the photo came from reads "Update". */}
                {photoFromInstagram && (
                  <form action={usePhoto}>
                    <input type="hidden" name="network" value="instagram" />
                    <button type="submit" className={photoState.photo ? smallButton : primaryButton}>
                      {photoState.photo?.network === "instagram" ? "Update" : "Use my Instagram photo"}
                    </button>
                  </form>
                )}
                {photoFromTikTok && (
                  <form action={useTikTokPhoto}>
                    <button type="submit" className={photoState.photo ? smallButton : primaryButton}>
                      {photoState.photo?.network === "tiktok" ? "Update" : "Use my TikTok photo"}
                    </button>
                  </form>
                )}
                {photoState.photo && (
                  <form action={removeOwnPhoto}>
                    <button type="submit" className="text-sm underline underline-offset-2">
                      Remove
                    </button>
                  </form>
                )}
              </div>
              {/* A plain form to an address of its own: a picture does not fit into the app's ordinary forms (plans/35). */}
              <form method="post" action="/photo" encType="multipart/form-data" className="mt-4 text-sm" data-photo-upload>
                <label className="block">
                  {photoState.photo ? "Upload another picture" : "Upload a picture"} (JPEG, PNG or WebP, up to 10 MB)
                  <input name="picture" type="file" accept="image/jpeg,image/png,image/webp" required className="mt-1 block w-full" />
                </label>
                <button type="submit" className={`mt-2 ${!photoState.photo && !photoFromInstagram && !photoFromTikTok ? primaryButton : smallButton}`}>
                  Upload a photo
                </button>
              </form>
              {photoState.photo && (
                <p className="mt-2 text-sm opacity-70">
                  {photoState.photo.network !== "upload" && <>&quot;Update&quot; fetches your profile picture again, for when you have changed it. </>}
                  Your photo stays as it is until a new one has passed the check. (One exception: if the check refuses the very picture you already have,
                  that photo is taken down.)
                </p>
              )}
            </>
          )}
        </section>
      )}

      <section id="paid" className="mt-10 scroll-mt-4">
        <h2 className="text-lg font-semibold">{PAYOUT_WORDS.title}</h2>
        {payoutsUnchecked && (
          <p className="mt-2 text-sm text-amber-700" data-payouts-unchecked>
            {PAYOUT_WORDS.lastKnown}
          </p>
        )}
        {!stripeConfigured() ? (
          <p className="mt-2 text-sm opacity-70">{PAYOUT_WORDS.off}</p>
        ) : !profile ? (
          // The payout account is opened for the country on the profile, so the profile comes first. (Also for someone
          // who set payouts up before applying, which was possible once: their buttons would only be refused.)
          <p className="mt-2 text-sm opacity-70" data-paid-needs-profile>
            To host paid calls you set up a payout account at Stripe. First send your host profile above: the account is opened for the country you
            are based in.
          </p>
        ) : settings.payoutsReady ? (
          <>
            <p className="mt-2 text-sm text-green-700">{PAYOUT_WORDS.ready}</p>
            <p className="mt-1 text-sm opacity-70">{earningsRules(feeWordsViewFor(profile.country))}</p>
            {payWayOf(profile.country) === "host" ? (
              // Paid in the host's own name (plans/78): the money is in her own Stripe account, in her own money.
              <p className="mt-1 text-sm opacity-70" data-paid-own-account>
                {EARNINGS_WORDS.rulesOwnAccount}
              </p>
            ) : abroad ? (
              <p className="mt-1 text-sm opacity-70" data-paid-abroad>
                {EARNINGS_WORDS.rulesAbroad}
              </p>
            ) : null}
            <form action={startPayoutSetup} className="mt-3">
              <button type="submit" className="text-sm underline underline-offset-2">
                {PAYOUT_WORDS.update}
              </button>
            </form>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm">
              {settings.stripeAccountId
                ? PAYOUT_WORDS.notReady
                : PAYOUT_WORDS.notStarted}
            </p>
            <form action={startPayoutSetup} className="mt-3">
              <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
                {settings.stripeAccountId ? PAYOUT_WORDS.goOn : PAYOUT_WORDS.setUp}
              </button>
            </form>
          </>
        )}
        {/* A host who moved: the account she had before stays open (plans/83, part 2). Its bank details are hers to keep right. */}
        {earlierAccounts.map((earlier) => (
          <form key={earlier.id} action={openEarlierAccount} className="mt-3 text-sm" data-earlier-account={earlier.country}>
            <input type="hidden" name="earlier" value={earlier.id} />
            <p className="opacity-70">{earlierAccountWords(hostCountryName(earlier.country))}</p>
            <button type="submit" className="mt-1 underline underline-offset-2">
              {MOVE_WORDS.earlierButton}
            </button>
          </form>
        ))}
        {/* Also shown while the payout account is not ready: money already earned is still theirs to see. */}
        {stripeConfigured() && settings.stripeAccountId && <Earnings hostId={user.id} payoutsReady={settings.payoutsReady} abroad={abroad} ownAccount={profile ? payWayOf(profile.country) === "host" : false} now={now} />}
        {/* Every host has it, whatever she earned and whether or not payouts are set up (plans/46, part 5). */}
        {profile && (
          <p className="mt-4 text-sm">
            <Link href="/host/statement" className="underline underline-offset-2" data-statement-link>
              Your yearly statement
            </Link>{" "}
            <span className="opacity-70">A summary of a year for your own records: what customers paid, our fees, and what was sent to you. It is not a tax form.</span>
          </p>
        )}
      </section>

      <MembershipPart hostId={user.id} regularPricePer15Cents={profile?.pricePer15Cents ?? null} payoutsReady={Boolean(settings.payoutsReady) && stripeConfigured()} now={now} />

      {projectsOn && <ProjectPart hostId={user.id} />}

      <section id="cancelling" className="mt-10 scroll-mt-4">
        <h2 className="text-lg font-semibold">{HOSTING_WORDS.cancelTitle}</h2>
        <p className="mt-2 text-sm opacity-70">{HOSTING_WORDS.cancelIntro}</p>
        <form action={saveCancelRule} className="mt-3 space-y-2">
          {FREE_CANCEL_CHOICES_MINUTES.map((minutes) => (
            <label key={minutes} className="flex items-center gap-2 text-sm">
              <input type="radio" name="freeCancelMinutes" value={minutes} defaultChecked={settings.freeCancelMinutes === minutes} />
              {CANCEL_RULE_LABEL[minutes]}
            </label>
          ))}
          <button type="submit" className="mt-2 rounded border border-neutral-500 px-3 py-1.5 text-sm">
            {HOSTING_WORDS.cancelSave}
          </button>
        </form>
      </section>

      <section id="who-can-ask" className="mt-10 scroll-mt-4">
        <h2 className="text-lg font-semibold">{HOSTING_WORDS.verifiedTitle}</h2>
        <form action={saveVerifiedOnly} className="mt-3 space-y-2">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="verifiedOnly" defaultChecked={settings.verifiedOnly} className="mt-1" />
            <span>{HOSTING_WORDS.verifiedLabel}</span>
          </label>
          <p className="text-sm opacity-70">
            {HOSTING_WORDS.verifiedHint}
            {profile?.pricePer15Cents === 0 ? HOSTING_WORDS.verifiedFree : ""}
          </p>
          <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5 text-sm">
            Save
          </button>
        </form>
      </section>
    </SitePage>
  );
}

/**
 * The part "Your project" of Hosting: a short note and the way to the project's own page, where
 * everything about it is done (plans/24, choice 1). The page draws it, and the link that jumps to
 * it, only while projects are switched on for her (plans/69, choice U).
 */
async function ProjectPart({ hostId }: { hostId: string }) {
  const running = await runningProjectOf(hostId);
  const cannotStart = running ? null : await startProblem(hostId);
  return (
    <section id="project" className="mt-10 scroll-mt-4">
      <h2 className="text-lg font-semibold">Your project</h2>
      <p className="mt-2 text-sm opacity-70">Something you are working on, with a diary anyone can read on your page.</p>
      <p className="mt-2 text-sm">
        {running ? (
          <>
            Running: <strong>{running.name}</strong>.{" "}
          </>
        ) : cannotStart ? (
          <>{cannotStart} </>
        ) : (
          "You have no project at the moment. "
        )}
        <Link href="/host/project" className="underline underline-offset-2">
          {running ? "Write a post, change or end it" : cannotStart ? "See your earlier projects" : "Start a project"}
        </Link>
      </p>
    </section>
  );
}
