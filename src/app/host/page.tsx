import { headers } from "next/headers";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { hasHours } from "@/lib/booking/calendar";
import { readNotice, withNotice } from "@/lib/notice";
import { formatMoney } from "@/lib/payments/access";
import { earningsSaidIn } from "@/lib/payments/earnings-said";
import { EXAMPLE_PRICE_PER_15_CENTS } from "@/lib/payments/fee-parts";
import { feeSaidIn } from "@/lib/payments/fee-said";
import { getHostSettings, profileCountry, refreshPayoutsReady } from "@/lib/payments/hosts";
import { feeWordsViewFor, payWayOf } from "@/lib/payments/pay-way";
import { MAX_PRICE_PER_15_CENTS, MIN_PRICE_PER_15_CENTS, topPriceOf } from "@/lib/payments/pricing";
import { countryChoicesIn, HOME_COUNTRY, hostCountries } from "@/lib/profiles/countries";
import { FREE_CANCEL_CHOICES_MINUTES } from "@/lib/payments/rules";
import { stripeConfigured } from "@/lib/payments/stripe";
import { languageNames } from "@/lib/profiles/languages";
import { guessHostCountry, networkCountry } from "@/lib/profiles/country-guess";
import { countrySaidIn } from "@/lib/profiles/country-said";
import { hostBoxSaid, hostTickSaid } from "@/lib/profiles/host-terms-words";
import { startReadings, startShown } from "@/lib/home/hosting-frame-words";
import { AGREEMENT_PLACES } from "@/lib/home/welcome-words";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { Marked } from "@/components/marked";
import { countryWayOf, earlierAccountsOf, lastSwitchOf, moveCountries, projectNoteFor, settleMove, type CountryWay } from "@/lib/profiles/move";
import { headingChoice } from "@/lib/profiles/heading";
import { hostPageAddress } from "@/lib/profiles/host-page";
import { hostProfileSaidIn } from "@/lib/profiles/host-profile-said";
import { ABOUT_MAX, countsForLive, isShownToOthers, NAME_MAX, NAME_MIN, sellerKindOf } from "@/lib/profiles/profiles";
import { acceptedHostAgreementBefore, holdsHostAgreement, hostBoxAgreements, shownValue } from "@/legal/accept";
import { agreementsToAccept } from "@/legal/versions";
import { isNetwork, NETWORKS } from "@/lib/profiles/social";
import { instagramSignInOn } from "@/lib/profiles/instagram";
import { tiktokSignInOn } from "@/lib/profiles/tiktok";
import { youtubeSignInOn } from "@/lib/profiles/youtube";
import { Sentence } from "@/components/sentence";
import type { Language } from "@/lib/home/languages";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { moveNoteSaid } from "@/lib/projects/lines";
import { runningProjectOf, startProblem } from "@/lib/projects/projects";
import { startProblemSaid } from "@/lib/projects/said";
import { projectsOnFor, sixCountriesOpen, switches } from "@/lib/safety/switches";
import { failingSources } from "@/lib/posts/jobs";
import { isPostNetwork } from "@/lib/posts/rules";
import { NETWORK_NAMES, slidesOf } from "@/lib/posts/views";
import { VideosSlide } from "@/components/videos-slide";
import { CustomerVideosSlide } from "@/components/customer-videos-slide";
import { setVideosForHosts } from "@/app/account/actions";
import { canShowVideos, saidYes } from "@/lib/customer-videos/shown";
import { introVideoForHosting, introVideoOpen } from "@/lib/intro/intro";
import { accountsSaid } from "@/lib/profiles/accounts-said";
import { identityState } from "@/lib/safety/identity";
import { requireUser } from "@/lib/session";
import { CallsPauseBox } from "@/components/calls-pause-box";
import { HoldBox } from "@/components/hold-box";
import {
  answerHostBoxAction,
  cancelMoveAction,
  changeCountry,
  continueMove,
  openEarlierAccount,
  connectInstagram,
  connectTikTok,
  connectYouTube,
  removeIntro,
  saveIntro,
  createProfile,
  removeSocial,
  pickHeading,
  saveCancelRule,
  saveProfile,
  saveVerifiedOnly,
  setHidden,
  setVideos,
  startPayoutSetup,
} from "./actions";
import { AcceptSetup } from "@/components/accept-setup";
import { ShareLink } from "@/components/copy-link";
import { HostIdNeeded } from "@/components/host-id-needed";
import { acceptNeedsOf } from "@/lib/profiles/accept-needs";
import { shareLinkSaid } from "@/lib/share-link-said";
import { PhotoPart } from "@/components/photo-part";
import { saidAtPhoto } from "@/lib/profiles/photo-address";
import { SitePage } from "@/components/site-page";
import { Earnings } from "./earnings";
import { CountryField } from "./country-field";
import { LanguagePicker } from "./language-picker";
import { MembershipPart } from "./membership";

// The page's name is the top bar's word (plans/171, piece 3c: a sentence stands once).
export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "frame").hosting };
}

export default async function HostPage(props: PageProps<"/host">) {
  const user = await requireUser("/host");
  const query = await props.searchParams;
  // The frame of the page, "Getting started" and applying are said in the reader's language (plans/171, piece 3c).
  const language = await viewerLanguage();
  const said = words(language, "hosting");
  // What she agrees to and states when she applies: an area of its own (plans/171, part 3, rule 3).
  const terms = words(language, "host-terms");
  const sentence = readNotice("/host", query);
  // "My host profile", the cancelling rule and "Who can ask me for a call", in the reader's language (plans/171, piece 3d).
  const mine = hostProfileSaidIn(language);
  // "Getting paid", changing her country and a move, and the fee wording she reads (plans/171, piece 3h).
  const countrySaid = countrySaidIn(language);
  const paidSaid = countrySaid.paid;
  const fees = feeSaidIn(language);
  // When her money is ready and how she is paid, behind "Fees and how I am paid" (plans/171, piece 3i).
  const earned = earningsSaidIn(language);
  const identity = await identityState(user.id);
  // A move whose new payout account Stripe has finished checking is switched before anything is read
  // (profiles/move.ts, plans/83 part 2): the page then shows her new country, and says so.
  if ((await settleMove(user.id)) === "switched") {
    const last = await lastSwitchOf(user.id);
    redirect(withNotice("/host", countrySaid.switched(last?.to ?? (await profileCountry(user.id)) ?? "", last?.across)));
  }
  const [profile] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, user.id));
  // What a step on the photo has to say stands in the photo part, where the page opens; everything else at the top.
  // (Someone with no profile has no photo part here, so for them it stays at the top.)
  const photoSaid = profile && saidAtPhoto(query) ? sentence : null;
  const notice = photoSaid ? null : sentence;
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
  const boxWords = hostBoxSaid({ agreementOnly, acceptedBefore: agreementOnly ? await acceptedHostAgreementBefore(user.id) : false, notice: !owesNotice ? undefined : holdsAgreement && sellerKind !== null ? "only" : "also" }, terms, APP_NAME, language);
  const sellerChoice = (chosen: string | null) => (
    <fieldset className="text-sm">
      <legend>{terms.sellerQuestion}</legend>
      <label className="mt-1 flex items-start gap-2">
        <input type="radio" name="sellerKind" value="private" required defaultChecked={chosen === "private"} className="mt-1" />
        <span>{terms.sellerPrivate}</span>
      </label>
      <label className="mt-1 flex items-start gap-2">
        <input type="radio" name="sellerKind" value="business" required defaultChecked={chosen === "business"} className="mt-1" />
        <span>{terms.sellerBusiness}</span>
      </label>
      <span className="mt-1 block opacity-70">{terms.sellerHint}</span>
    </fieldset>
  );
  // The sentence beside the tick is one whole sentence, with each document's name a link to exactly the version
  // shown, by its place in the sentence: no name can lead to another document's version. With no sentence for the
  // number of documents there are, the page fails: never a tick that leaves a document out.
  const agreementTick = (agreements: typeof hostAgreements) => {
    const tick = hostTickSaid(terms, agreements.map((agreement) => agreement.title), language);
    if (tick === null) throw new Error(`No sentence names ${agreements.length} documents beside the Host Agreement's tick.`);
    const marks = Object.fromEntries(
      agreements.map((agreement, at) => [
        AGREEMENT_PLACES[at],
        () => (
          <Link href={agreement.href} target="_blank" className="underline underline-offset-2" data-agreement={`${agreement.name}@${agreement.version}`}>
            {agreement.title}
          </Link>
        ),
      ]),
    );
    return (
      <>
        <input type="hidden" name="shown" value={shownValue(agreements)} />
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="hostAgreement" required className="mt-1" />
          <span>
            <Marked sentence={tick} marks={marks} />
          </span>
        </label>
      </>
    );
  };
  const hostAgreementTick = agreementTick(hostAgreements);
  const ownAccounts = await db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, user.id)).orderBy(schema.socialAccounts.network);
  const socials = profile ? ownAccounts : [];
  // Someone who connected an account as a customer, for their photo, and now applies: a host's accounts are public
  // (plans/129-customers-connect-accounts.md).
  const connectedBefore = !profile && ownAccounts.some(countsForLive);
  const field = "mt-1 w-full rounded border border-neutral-400 bg-transparent px-3 py-2";
  const smallButton = "rounded border border-neutral-500 px-3 py-1.5 text-sm";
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
  // Under a list of countries, once one is picked: its own fee (the six of plans/78) and the money she is paid in.
  const countryNotes = fees.countryNotes(sixOpen);
  // A host with a project who could move into one of the six reads what that does to her project (website only).
  const projectNote = profile && sixOpen && (countryWay.is === "move" || (countryWay.is === "at_once" && countryWay.anyWay)) ? await projectNoteFor(user.id, profile.country) : false;
  // One of her project's sentences (the area "project-terms", plans/171, piece 4k), with the six countries named in its own language.
  const moveProjectNote = projectNote ? moveNoteSaid(words(language, "project-terms"), countrySaid.six, language) : null;
  // The payout accounts she had before a move: they stay open, and she can still put their bank details right.
  // (Not for a paused account, which gets no button that leads to Stripe; the app's screen does the same.)
  const earlierAccounts = profile && !user.paused && stripeConfigured() ? await earlierAccountsOf(user.id) : [];
  // For someone who applies: the country the form shows first, from her time zone or her network.
  const guessedCountry = profile ? null : guessHostCountry({ timeZone: user.timeZone, network: networkCountry(await headers()), sixOpen });
  // A host outside the United States is paid in their own money, which Stripe turns their dollars into.
  const abroad = profile ? profile.country !== HOME_COUNTRY : false;
  // The host's saved languages by name; none for a host who has not chosen yet (plans/34-host-languages.md).
  const savedLanguages = profile ? languageNames(profile.languages) : [];
  // One confirmed account is what the page needs to go live (plans/62-stand-in-hosts.md, decision 25).
  // (Counted over every account she has, so that someone who connected one as a customer is not told to connect one.)
  const proven = ownAccounts.some(countsForLive);
  // With two or more such accounts she can pick which one is her heading (plans/62-stand-in-hosts.md, "Heading choice").
  // (A YouTube channel whose name is not shown cannot be the heading: plans/136-host-intro-video.md, rule 12.)
  const heading = headingChoice(socials.filter(isShownToOthers));
  // Her new videos as posts (plans/103-new-videos-as-posts.md): the networks the founder switched on, her slides, and a source that could not be read for days.
  const postsOn = (await switches()).postsNetworks;
  const videoSlides = postsOn.length > 0 ? await slidesOf(user.id) : new Map<string, { on: boolean }>();
  const videosFailing = postsOn.length > 0 ? await failingSources(now, user.id) : [];
  // An account is connected by signing in at its network (plans/106-sign-in-only.md): a button for each network whose sign-in is set up.
  const tiktokOn = tiktokSignInOn();
  const instagramOn = instagramSignInOn();
  const youtubeOn = youtubeSignInOn();
  // Her accounts, her intro video and the slide of her videos, in the reader's language (plans/171, piece 3e).
  const accountsMine = await accountsSaid(language);
  // Only a confirmed account is listed. (No other kind is made any more; one left from the days of a code in the bio is not shown.)
  const connected = socials.filter((social) => social.confirmedAt);
  // Her introduction video (plans/136-host-intro-video.md): her YouTube channel, and the video while it is that channel's.
  const intro = profile ? await introVideoForHosting(user.id) : null;
  const introOpen = introVideoOpen();
  // Less to read (the founder, 21 December 2026): the part is drawn only when there is something to do in it, or a
  // video to remove. "Not open yet." with nothing under it is not a part.
  const introShown = Boolean(intro) && (Boolean(intro?.videoKey) || (intro?.channel ? introOpen : youtubeOn));
  // "Getting started" in two steps (plans/176-two-steps-to-start.md, part 1). The list's own words are the app's too
  // (src/lib/home/hosting-frame-words.ts); where the links of step 1 lead, and what they are called, is this page's:
  // each by the name its place already has.
  const startFacts = { status: profile?.status ?? null, identityPassed: identity.passed, proven, paused: Boolean(user.paused), underage: identity.underage, paid, payoutsReady: settings.payoutsReady, hasHours: anyHours };
  const steps = startReadings(startFacts, said.steps, language);
  const startOpen = startShown(startFacts, steps);
  const missingLinks = { profile: ["#profile", mine.said.title], account: ["#social", accountsMine.accounts.title], calendar: ["/host/calendar", said.app.hours] } as const;
  // What she still needs to accept, and the one button for it (part 3): read as the button's own step reads it.
  const acceptNeeds = profile && startOpen ? await acceptNeedsOf(user.id) : null;
  // Her link with "Share", right under step 1 once that step is done and her page is showing (the founder, 25 December 2026).
  const pageShowing = profile?.status === "approved" && !profile.hidden && !user.paused;
  const shareSaid = pageShowing ? await shareLinkSaid() : null;
  // Her link stands once (the founder, 25 December 2026: "there are 2 share my links. shouldn't we only have 1?"): while
  // "Getting started" shows it under step 1, the line "Your page is public: …" under "My host profile" is not drawn.
  const linkInStart = startOpen && Boolean(shareSaid) && steps.some((step) => step.key === "page" && step.done);
  const projectsOn = await projectsOnFor(user.id);

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold">{words(language, "frame").hosting}</h1>
      <p className="mt-2 text-sm">
        <Link href="/host/requests" className="underline underline-offset-2">
          {said.requests}
        </Link>
        <Link href="/host/calendar" className="ms-4 underline underline-offset-2">
          {said.hours}
        </Link>
        {/* The link's words are this page's; the page of the connection check reads them for its own name too (plans/171, part 4, piece 4j). */}
        <Link href="/connection-test" className="ms-4 underline underline-offset-2">
          {said.testConnection}
        </Link>
      </p>
      {/* (No row of links that jump to this page's parts: the founder, 25 December 2026, "way too much stuff on there". The parts keep their names, which links on other pages lead to.) */}

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {user.paused && (
        <p className="mt-6 rounded border border-red-600 p-3 text-sm">
          <Marked
            sentence={said.paused}
            marks={{
              why: (label) => (
                <Link href="/paused" className="underline underline-offset-2">
                  {label}
                </Link>
              ),
            }}
          />
        </p>
      )}

      {/* Paused for missed calls (plans/99-host-misses-calls.md): why, and the way back. */}
      {profile && !user.paused && <CallsPauseBox hostId={user.id} from="hosting" />}
      {profile && !user.paused && <HoldBox hostId={user.id} />}

      {startOpen && (
        <section className="mt-6 rounded border border-blue-600 p-4 text-sm" data-getting-started>
          <h2 className="text-base font-semibold">{said.startTitle}</h2>
          {/* (No sentence above the two steps: the founder, 25 December 2026, on "You need step 2 to accept a call.": "it is as if you don't need step 1".) */}
          <ol className="mt-3 space-y-3">
            {steps.map((step) => (
              <li key={step.key} className="flex gap-2" data-start-step={step.key} data-start-done={step.done ? "yes" : "no"}>
                {/* A done step: a green dot with a tick in it (the founder, 25 December 2026). One still to do: a ring of the same size. */}
                <span
                  aria-hidden
                  className={
                    step.done
                      ? "mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-green-700 text-[10px] font-bold leading-none text-white"
                      : "mt-0.5 inline-block h-4 w-4 shrink-0 rounded-full border border-current opacity-50"
                  }
                >
                  {step.done ? "✓" : null}
                </span>
                <div className="min-w-0">
                  {/* One whole sentence for each reading of a step, counted: what only a screen reader is told stands inside it, marked. */}
                  <p>
                    <Marked sentence={step.said} marks={{ sr: (label) => <span className="sr-only">{label}</span> }} />
                  </p>
                  {/* Step 1: a link for each thing that is still missing. */}
                  {step.key === "page" && (step.missing ?? []).length > 0 && (
                    <p className="flex flex-wrap gap-x-4" data-start-missing>
                      {(step.missing ?? []).map((what) => (
                        <Link key={what} href={missingLinks[what][0]} className="inline-flex min-h-11 items-center underline underline-offset-2">
                          {missingLinks[what][1]}
                        </Link>
                      ))}
                    </p>
                  )}
                  {/* Only while something keeps her page from showing. */}
                  {step.note && <p className="opacity-80" data-start-note>{step.note}</p>}
                  {/* Her link, to share: people can already ask her (plans/176, part 1). While it stands here, it does not stand under her profile. */}
                  {step.key === "page" && step.done && shareSaid && profile && (
                    <p className="mt-1" data-start-link>
                      <Link href={hostPageAddress(profile.handle)} className="underline underline-offset-2">
                        {hostPageAddress(profile.handle)}
                      </Link>{" "}
                      <ShareLink address={hostPageAddress(profile.handle)} said={shareSaid} />
                    </p>
                  )}
                  {/* Step 2: the one button, or the line about an ID check that is under way or has no tries left. */}
                  {step.key === "accept" && !step.done && acceptNeeds && (
                    <div className="mt-2 space-y-2">
                      {acceptNeeds.idStand !== "passed" && acceptNeeds.idStand !== "to_do" && <HostIdNeeded stand={acceptNeeds.idStand} line="toUse" next="/host" />}
                      {/* Not for a paused account: the press would only lead to the page about the pause, which the line above the list names. */}
                      {!user.paused && <AcceptSetup needs={acceptNeeds} from="host" />}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* The ID check stands once, in the list above, with its button (the founder, 21 December 2026: less to read). */}

      {boxNeeded && (
        <section className="mt-8 rounded border border-neutral-500 p-4" data-host-box>
          <h2 className="text-lg font-semibold">{boxWords.title}</h2>
          <p className="mt-2 text-sm">{boxWords.text}</p>
          <form action={answerHostBoxAction} className="mt-3 max-w-md space-y-3">
            {sellerChoice(sellerKind)}
            {agreementTick(boxAgreements)}
            <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
              {/* The Following page's word (a sentence stands once). */}
              {words(language, "following").save}
            </button>
          </form>
        </section>
      )}

      <section id="profile" className="mt-8 scroll-mt-4">
        <h2 className="text-lg font-semibold">{mine.said.title}</h2>
        {!profile ? (
          <>
            <p className="mt-2 text-sm opacity-70">{say(said.applyIntro, { app: APP_NAME }, language)}</p>
            {connectedBefore && <p className="mt-2 text-sm" data-apply-connected>{said.applyConnected}</p>}
            <form action={createProfile} className="mt-3 max-w-md space-y-3">
              <label className="block text-sm">
                {mine.said.nameApply}
                <input dir="auto" name="displayName" type="text" defaultValue={user.name} required minLength={NAME_MIN} maxLength={NAME_MAX} className={field} />
              </label>
              <label className="block text-sm">
                {mine.said.handle}
                <input dir="ltr" name="handle" type="text" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_]+" autoCapitalize="none" className={field} />
                <span className="mt-1 block opacity-70">{mine.said.handleHint}</span>
              </label>
              <label className="block text-sm">
                {mine.about(ABOUT_MAX)}
                <textarea dir="auto" name="about" rows={3} maxLength={ABOUT_MAX} className={field} />
              </label>
              <LanguagePicker chosen={[]} summary={mine.languagesChoose} legend={mine.said.languages} />
              <label className="block text-sm">
                {mine.priceLabel}
                <input dir="ltr" name="price" type="number" min={MIN_PRICE_PER_15_CENTS / 100} max={MAX_PRICE_PER_15_CENTS / 100} step="0.01" defaultValue="20" required className={field} />
                {/* The fee in its two parts, worked out for the price the form starts with (plans/78, part 1). */}
                <span className="mt-1 block opacity-70" data-fee-example>
                  {fees.example(EXAMPLE_PRICE_PER_15_CENTS, { example: true })}
                </span>
              </label>
              <label className="block text-sm">
                {mine.said.countryAsk}
                {/* Her own country is shown first, as far as it can be guessed (profiles/country-guess.ts). She can choose another. */}
                {/* A country with a fee of its own (the six of plans/78) shows that fee as soon as it is picked. */}
                <CountryField choose={mine.said.countryChoose} countries={countryChoicesIn(hostCountries(sixOpen), mine.language)} start={guessedCountry ?? ""} fees={countryNotes} className={field} />
                {guessedCountry && (
                  <span className="mt-1 block" data-country-guessed>
                    {mine.said.countryGuessed}
                  </span>
                )}
                <span className="mt-1 block opacity-70">{mine.said.countryHint}</span>
              </label>
              {sellerChoice(null)}
              {hostAgreementTick}
              <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
                {mine.said.create}
              </button>
            </form>
          </>
        ) : (
          <>
            {/* Not while "Getting started" shows her link: it stands once on the page. */}
            {!(linkInStart && profile.status === "approved" && !profile.hidden) && (
            <p className="mt-2 text-sm">
              {profile.status === "pending" && mine.said.pending}
              {profile.status === "declined" && mine.said.declined}
              {profile.status === "suspended" && mine.said.suspended}
              {(profile.status === "declined" || profile.status === "suspended") && profile.decidedReason && (
                <span className="mt-1 block" data-decided-reason>
                  {mine.reason(profile.decidedReason)}
                </span>
              )}
              {profile.status === "approved" && profile.hidden && mine.said.approvedHidden}
              {profile.status === "approved" && !profile.hidden && (
                <>
                  {/* The address in full, and the link leads to that very address: what she reads, what the browser's own "copy link" gives and what the button shares or copies are one (plans/70, choice M; plans/74-share-your-link.md). */}
                  {mine.said.approvedPublic}{" "}
                  <Link href={hostPageAddress(profile.handle)} className="underline underline-offset-2">
                    {hostPageAddress(profile.handle)}
                  </Link>{" "}
                  <ShareLink address={hostPageAddress(profile.handle)} said={await shareLinkSaid()} />
                </>
              )}
            </p>
            )}
            {/* Above the profile's own form, not inside it: the change of country is a form of its own, so that Enter in a field of the profile saves the profile. */}
            <div className="mt-3 max-w-md space-y-3">
              {/* Never "@handle": the Connect handle must not look like a social media account (plans/62-stand-in-hosts.md, decision 28). */}
              {/* While her page is public its address stands in full just above: not a second time. */}
              {!(profile.status === "approved" && !profile.hidden) && (
                <p className="text-sm opacity-70" data-connect-address>
                  {mine.address(profile.handle)}
                </p>
              )}
              <p className="text-sm opacity-70" data-host-country={profile.country}>
                {mine.basedIn(profile.country, countryWay.is === "none")}
              </p>
              {countryWay.is === "refused" && (
                <p className="text-sm opacity-70" data-move-refused>
                  {/* The one reason there is (profiles/move.ts): she owes money back, or a bank dispute is open. */}
                  {countrySaid.refusals.owes}
                </p>
              )}
              {/* A host with customers and money moves: a second payout account first, then the switch (part 2). */}
              {countryWay.is === "move" && (
                <details className="text-sm" data-start-move>
                  <summary className="cursor-pointer underline underline-offset-2">{countrySaid.said.moveOpen}</summary>
                  <form action={changeCountry} className="mt-2 space-y-2 rounded border border-neutral-300 p-3">
                    <p className="opacity-70">{countrySaid.terms.moveHint}</p>
                    {projectNote && (
                      <p className="opacity-70" data-move-project-note>
                        {moveProjectNote}
                      </p>
                    )}
                    <label className="block">
                      {countrySaid.said.moveLabel}
                      {/* The fee of one of the six countries, and the currency she is paid in, are shown as soon as she picks. */}
                      <CountryField name="newCountry" choose={mine.said.countryChoose} countries={countryChoicesIn(moveCountries(profile.country, sixOpen), mine.language)} start="" fees={countryNotes} className={field} />
                    </label>
                    <button type="submit" className={smallButton}>
                      {countrySaid.said.moveButton}
                    </button>
                  </form>
                </details>
              )}
              {countryWay.is === "moving" && (
                <div className="space-y-2 rounded border border-neutral-300 p-3 text-sm" data-move-under-way={countryWay.toCountry}>
                  <p>{countrySaid.underWay(profile.country, countryWay.toCountry)}</p>
                  <div className="flex flex-wrap gap-2">
                    {!user.paused && (
                      <form action={continueMove}>
                        <button type="submit" className={smallButton}>
                          {countrySaid.said.goOn}
                        </button>
                      </form>
                    )}
                    <form action={cancelMoveAction}>
                      <button type="submit" className="px-1 py-1.5 text-sm underline underline-offset-2">
                        {countrySaid.said.cancel}
                      </button>
                    </form>
                  </div>
                </div>
              )}
              {/* While nobody has asked her for a call or paid her, she changes a wrong country herself (plans/83-a-host-changes-her-country.md, part 1). */}
              {mayChangeCountry && (
                <details className="text-sm" data-change-country>
                  <summary className="cursor-pointer underline underline-offset-2">{countrySaid.said.change}</summary>
                  <form action={changeCountry} className="mt-2 space-y-2 rounded border border-neutral-300 p-3">
                    <p className="opacity-70">{countrySaid.changeHint}</p>
                    {projectNote && (
                      <p className="opacity-70" data-move-project-note>
                        {moveProjectNote}
                      </p>
                    )}
                    {/* Without a payout account, while Connect holds money for her: the six are not on her list, and she reads why. */}
                    {sixOpen && countryWay.is === "at_once" && !countryWay.anyWay && (
                      <p className="opacity-70" data-payouts-first>
                        {countrySaid.payoutsFirst}
                      </p>
                    )}
                    <label className="block">
                      {countrySaid.said.label}
                      <CountryField
                        name="newCountry"
                        choose={mine.said.countryChoose}
                        countries={countryChoicesIn(hostCountries(sixOpen && countryWay.is === "at_once" && countryWay.anyWay).filter((country) => country.code !== profile.country), mine.language)}
                        start=""
                        fees={countryNotes}
                        className={field}
                      />
                    </label>
                    <button type="submit" className={smallButton}>
                      {countrySaid.said.change}
                    </button>
                  </form>
                </details>
              )}
            </div>
            <form action={saveProfile} className="mt-3 max-w-md space-y-3">
              <label className="block text-sm">
                {mine.said.name}
                <input dir="auto" name="displayName" type="text" defaultValue={profile.displayName} required minLength={NAME_MIN} maxLength={NAME_MAX} className={field} />
              </label>
              <label className="block text-sm">
                {mine.about(ABOUT_MAX)}
                <textarea dir="auto" name="about" rows={3} maxLength={ABOUT_MAX} defaultValue={profile.about} className={field} />
              </label>
              <p className="text-sm" data-host-languages={savedLanguages.length}>
                {/* The ticks below say which are saved. */}
                {savedLanguages.length > 0 ? null : mine.said.languagesNone}
              </p>
              <LanguagePicker chosen={profile.languages} summary={mine.languagesChoose} legend={mine.said.languages} />
              {sellerChoice(sellerKind)}
              <label className="block text-sm">
                {mine.priceLabel}
                {/* A host from before free calls were taken away is shown the lowest price, and must save one. */}
                <input dir="ltr" name="price" type="number" min={MIN_PRICE_PER_15_CENTS / 100} max={topPriceOf(profile) / 100} step="0.01" defaultValue={(Math.max(profile.pricePer15Cents, MIN_PRICE_PER_15_CENTS) / 100).toFixed(2)} required className={field} />
                {/* The fee in its two parts, for the price in the field as it opens (plans/78, part 1): her saved price, or the lowest one
                    as an example for a host from before free calls ended. It does not follow the field while she types. */}
                <span className="mt-1 block opacity-70" data-fee-short>
                  {fees.short(Math.max(profile.pricePer15Cents, MIN_PRICE_PER_15_CENTS), feeWordsViewFor(profile.country))}
                </span>
                {/* A host abroad types dollars but is paid in her own currency, named here (the founder's words of 4 December 2026). */}
                {fees.ownCurrency(profile.country) && (
                  <span className="mt-1 block opacity-70" data-own-currency>
                    {fees.ownCurrency(profile.country)}
                  </span>
                )}
                {/* Only a host the founder gave a higher top price than everyone's is told about it (plans/48). */}
                {profile.topPricePer15Cents !== null && (
                  <span className="mt-1 block text-sm" data-top-price>
                    {mine.topPrice(formatMoney(topPriceOf(profile)))}
                  </span>
                )}
                {profile.pricePer15Cents === 0 && (
                  <span className="mt-1 block text-sm" data-free-no-more>
                    {mine.freeNoMore}
                  </span>
                )}
              </label>
              {/* Outside the label, so that a press on it opens the fold and nothing else. */}
              <details className="-mt-2 text-sm opacity-70" data-fee-fold>
                <summary className="cursor-pointer underline underline-offset-2">{paidSaid.feeFold}</summary>
                <span className="mt-1 block" data-fee-example>
                  {fees.example(Math.max(profile.pricePer15Cents, MIN_PRICE_PER_15_CENTS), { example: profile.pricePer15Cents === 0, view: feeWordsViewFor(profile.country) })}
                </span>
              </details>
              <button type="submit" className={smallButton}>
                {mine.said.save}
              </button>
            </form>
            <form action={setHidden} className="mt-3">
              <input type="hidden" name="hidden" value={profile.hidden ? "no" : "yes"} />
              <button type="submit" className="text-sm underline underline-offset-2">
                {profile.hidden ? mine.said.stopHiding : mine.said.hide}
              </button>
            </form>
          </>
        )}
      </section>

      {profile && (
        <section id="social" className="mt-10 scroll-mt-4">
          <h2 className="text-lg font-semibold">{accountsMine.accounts.title}</h2>
          {/* An account is connected by signing in at its network, and in no other way (plans/106-sign-in-only.md). */}
          {!youtubeOn && !tiktokOn && !instagramOn && (
            <p className="mt-3 text-sm" data-connect-none>
              {accountsMine.accounts.none}
            </p>
          )}
          {instagramOn && (
            <form action={connectInstagram} className="mt-3">
              <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white" data-connect-instagram>
                {accountsMine.connect(NETWORKS.instagram.label)}
              </button>
              <p className="mt-1 text-sm opacity-70">{accountsMine.terms.instagram}</p>
              <p className="mt-1 text-sm opacity-70" data-instagram-kind>
                {accountsMine.terms.instagramKind}
              </p>
            </form>
          )}
          {tiktokOn && (
            <form action={connectTikTok} className="mt-3">
              <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white" data-connect-tiktok>
                {accountsMine.connect(NETWORKS.tiktok.label)}
              </button>
              <p className="mt-1 text-sm opacity-70">{accountsMine.terms.tiktok}</p>
            </form>
          )}
          {youtubeOn && (
            <form action={connectYouTube} className="mt-3">
              <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white" data-connect-youtube>
                {accountsMine.connect(NETWORKS.youtube.label)}
              </button>
              <p className="mt-1 text-sm opacity-70">{accountsMine.youtubeTerms}</p>
            </form>
          )}
          {connected.length > 0 && (
            <ul className="mt-3 space-y-3">
              {connected.map((social) => (
                <li key={social.id} className="rounded border border-neutral-400 p-3 text-sm" data-account={social.network}>
                  <p className="font-medium">
                    {isNetwork(social.network) ? NETWORKS[social.network].label : social.network}: @{social.nameKey}
                  </p>
                  {/* An ordinary connected account says nothing more: only what is not ordinary is said. */}
                  <p className={!isShownToOthers(social) || !countsForLive(social) ? "mt-1 text-green-700" : "hidden"} data-account-shown={isShownToOthers(social) ? "yes" : "no"}>
                    {!isShownToOthers(social) ? accountsMine.accounts.confirmedNotShown : countsForLive(social) ? null : accountsMine.accounts.confirmedByHand}
                  </p>
                  {/* Her new videos as posts (plans/103-new-videos-as-posts.md): a slide under an account, while the founder has switched this network on. */}
                  {isPostNetwork(social.network) && postsOn.includes(social.network) && (
                    <div className="mt-2 flex items-center gap-3" data-videos-slide={videoSlides.get(social.network)?.on ? "on" : "off"}>
                      <VideosSlide network={social.network} on={videoSlides.get(social.network)?.on ?? false} label={accountsMine.slide(NETWORK_NAMES[social.network])} change={setVideos} />
                      <p className="min-w-0">
                        <span className="font-medium">{accountsMine.slide(NETWORK_NAMES[social.network])}</span>
                        {/* While it is off the slide itself says so. */}
                        {videoSlides.get(social.network)?.on && <span className="block opacity-70">{accountsMine.slideOn(NETWORK_NAMES[social.network])}</span>}
                        {videosFailing.some((failing) => failing.network === social.network) && (
                          <span className="mt-1 block" data-videos-failing>
                            {accountsMine.failing(NETWORK_NAMES[social.network])}
                          </span>
                        )}
                      </p>
                    </div>
                  )}
                  {/* Her own yes to showing this channel's newest videos to the hosts SHE books as a customer (plans/166, rule 4): apart from the slide above, which is about her public page. */}
                  {canShowVideos(social) && (
                    <div className="mt-2 flex items-center gap-3" data-host-videos-slide={saidYes(social) ? "on" : "off"}>
                      <CustomerVideosSlide id={social.id} channel={social.providerAccountId ?? ""} on={saidYes(social)} label={words(language, "people").videosSlide} back="host" change={setVideosForHosts} />
                      <p className="min-w-0 font-medium">{words(language, "people").videosSlide}</p>
                    </div>
                  )}
                  {heading?.current === social.id && (
                    <p className="mt-1 opacity-70" data-heading-now>
                      {accountsMine.accounts.isHeading}
                    </p>
                  )}
                  <div className="mt-2 flex gap-4">
                    {heading?.others.includes(social.id) && (
                      <form action={pickHeading}>
                        <input type="hidden" name="id" value={social.id} />
                        <button type="submit" className={smallButton} data-use-as-heading>
                          {accountsMine.accounts.asHeading}
                        </button>
                      </form>
                    )}
                    <form action={removeSocial}>
                      <input type="hidden" name="id" value={social.id} />
                      <button type="submit" className="underline underline-offset-2">
                        {accountsMine.unlink}
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm opacity-70">{accountsMine.accounts.onePer}</p>
        </section>
      )}

      {profile && intro && introShown && (
        <section id="intro" className="mt-10 scroll-mt-4" data-intro-part>
          <h2 className="text-lg font-semibold">{accountsMine.intro.title}</h2>
          <p className="mt-2 text-sm opacity-70">{accountsMine.intro.about}</p>
          {!intro.channel ? (
            // A host with no YouTube channel, for example one with only Instagram or TikTok, is invited to connect one (the founder, 15 December 2026).
            <>
              <p className="mt-3 text-sm" data-intro-connect>
                {accountsMine.intro.connectFirst}
              </p>
              {youtubeOn ? (
                <form action={connectYouTube} className="mt-3">
                  <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white">
                    {accountsMine.connect(NETWORKS.youtube.label)}
                  </button>
                </form>
              ) : (
                <p className="mt-2 text-sm opacity-70" data-intro-connect-closed>
                  {accountsMine.intro.connectNotOpen}
                </p>
              )}
            </>
          ) : !introOpen ? (
            <p className="mt-3 text-sm" data-intro-closed>
              {accountsMine.intro.notOpen}
            </p>
          ) : !intro.channel.hasNumber ? (
            // A channel from the days of a code in the bio: Connect holds no lasting number for it, so she signs in once.
            <>
              <p className="mt-3 text-sm" data-intro-sign-in>
                {accountsMine.introOutcome("needs_sign_in", intro.channel.nameKey)}
              </p>
              {youtubeOn ? (
                <form action={connectYouTube} className="mt-3">
                  <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white">
                    {accountsMine.connect(NETWORKS.youtube.label)}
                  </button>
                </form>
              ) : (
                <p className="mt-2 text-sm opacity-70">{accountsMine.intro.connectNotOpen}</p>
              )}
            </>
          ) : (
            <form action={saveIntro} className="mt-3 text-sm" data-intro-form>
              <label className="block">
                {accountsMine.intro.linkLabel}
                <input dir="ltr" type="text" name="link" required maxLength={300} inputMode="url" autoComplete="off" placeholder="https://youtu.be/…" className="mt-1 block w-full rounded border border-neutral-400 px-3 py-2" />
              </label>
              <p className="mt-1 opacity-70">{accountsMine.intro.linkHint}</p>
              <button type="submit" className="mt-3 rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white">
                {accountsMine.save}
              </button>
            </form>
          )}
          {intro.videoKey && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm" data-intro-set>
              <span>{accountsMine.intro.isSet}</span>
              <Link href={`/h/${profile.handle}`} className="underline underline-offset-2">
                {accountsMine.intro.seePage}
              </Link>
              <form action={removeIntro}>
                <button type="submit" className="underline underline-offset-2" data-intro-remove>
                  {accountsMine.remove}
                </button>
              </form>
            </div>
          )}
        </section>
      )}

      {profile && (
        <section id="photo" className="mt-10 scroll-mt-4">
          {/* The heading is the Account page's, over the same part (plans/171, piece 3f: a sentence stands once). */}
          <h2 className="text-lg font-semibold">{words(language, "account-web").photoTitle}</h2>
          <PhotoPart userId={user.id} name={profile.displayName} back="host" said={photoSaid} host />
        </section>
      )}

      <section id="paid" className="mt-10 scroll-mt-4">
        {/* The area "hosting" (`jump.paid`, once the word of a link at the top too): a sentence stands once. */}
        <h2 className="text-lg font-semibold">{said.jump.paid}</h2>
        {payoutsUnchecked && (
          <p className="mt-2 text-sm text-amber-700" data-payouts-unchecked>
            {paidSaid.lastKnown}
          </p>
        )}
        {!stripeConfigured() ? (
          <p className="mt-2 text-sm opacity-70">{paidSaid.off}</p>
        ) : !profile ? (
          // The payout account is opened for the country on the profile, so the profile comes first. (Also for someone
          // who set payouts up before applying, which was possible once: their buttons would only be refused.)
          <p className="mt-2 text-sm opacity-70" data-paid-needs-profile>
            {paidSaid.needsProfile}
          </p>
        ) : settings.payoutsReady ? (
          <>
            {/* "You can host paid calls." only once she can: her ID check is the other half of accepting (plans/176). */}
            <p className="mt-2 text-sm text-green-700">{identity.passed ? paidSaid.ready : paidSaid.readyOnReturn}</p>
            {/* Folded (the founder, 21 December 2026: less to read): a host reads the rules once, not on every visit. */}
            <details className="mt-1 text-sm" data-paid-rules>
              <summary className="cursor-pointer underline underline-offset-2">{paidSaid.feesFold}</summary>
              {/* Short lines, one sentence each (the founder, 21 December 2026): opened, it must not be a wall of text. */}
              <ul className="mt-1 space-y-1 opacity-70" data-paid-rule-lines>
                {/* When her money is ready (the area "earnings-terms"), then the fee for her country, which closes the list (the area "fee-terms"): each line in the reader's language. */}
                {earned.rules(feeWordsViewFor(profile.country)).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              {payWayOf(profile.country) === "host" ? (
                // Paid in the host's own name (plans/78): the money is in her own Stripe account, in her own money.
                <p className="mt-1 opacity-70" data-paid-own-account>
                  {earned.terms.rulesOwnAccount}
                </p>
              ) : abroad ? (
                <p className="mt-1 opacity-70" data-paid-abroad>
                  {earned.terms.rulesAbroad}
                </p>
              ) : (
                <p className="mt-1 opacity-70">{earned.terms.afterHome}</p>
              )}
            </details>
            <form action={startPayoutSetup} className="mt-3">
              <button type="submit" className="text-sm underline underline-offset-2">
                {paidSaid.update}
              </button>
            </form>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm">
              {settings.stripeAccountId
                ? paidSaid.notReady
                : paidSaid.notStarted}
            </p>
            <form action={startPayoutSetup} className="mt-3">
              <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
                {settings.stripeAccountId ? paidSaid.goOn : paidSaid.setUp}
              </button>
            </form>
          </>
        )}
        {/* A host who moved: the account she had before stays open (plans/83, part 2). Its bank details are hers to keep right. */}
        {earlierAccounts.map((earlier) => (
          <form key={earlier.id} action={openEarlierAccount} className="mt-3 text-sm" data-earlier-account={earlier.country}>
            <input type="hidden" name="earlier" value={earlier.id} />
            <p className="opacity-70">{countrySaid.earlier(earlier.country)}</p>
            <button type="submit" className="mt-1 underline underline-offset-2">
              {paidSaid.earlierButton}
            </button>
          </form>
        ))}
        {/* Also shown while the payout account is not ready: money already earned is still theirs to see. */}
        {stripeConfigured() && settings.stripeAccountId && <Earnings hostId={user.id} payoutsReady={settings.payoutsReady} abroad={abroad} ownAccount={profile ? payWayOf(profile.country) === "host" : false} now={now} />}
        {/* Every host has it, whatever she earned and whether or not payouts are set up (plans/46, part 5). */}
        {profile && (
          <p className="mt-4 text-sm">
            <Link href="/host/statement" className="underline underline-offset-2" data-statement-link>
              {paidSaid.statement}
            </Link>
          </p>
        )}
      </section>

      <MembershipPart hostId={user.id} regularPricePer15Cents={profile?.pricePer15Cents ?? null} payoutsReady={Boolean(settings.payoutsReady) && stripeConfigured()} now={now} />

      {projectsOn && <ProjectPart hostId={user.id} language={language} />}

      <section id="cancelling" className="mt-10 scroll-mt-4">
        <h2 className="text-lg font-semibold">{mine.terms.cancelTitle}</h2>
        <p className="mt-2 text-sm opacity-70">{mine.terms.cancelIntro}</p>
        <form action={saveCancelRule} className="mt-3 space-y-2">
          {FREE_CANCEL_CHOICES_MINUTES.map((minutes) => (
            <label key={minutes} className="flex items-center gap-2 text-sm">
              <input type="radio" name="freeCancelMinutes" value={minutes} defaultChecked={settings.freeCancelMinutes === minutes} />
              {mine.cancelChoice(minutes)}
            </label>
          ))}
          <button type="submit" className="mt-2 rounded border border-neutral-500 px-3 py-1.5 text-sm">
            {mine.said.cancelSave}
          </button>
        </form>
      </section>

      <section id="who-can-ask" className="mt-10 scroll-mt-4">
        <h2 className="text-lg font-semibold">{mine.said.verifiedTitle}</h2>
        <form action={saveVerifiedOnly} className="mt-3 space-y-2">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="verifiedOnly" defaultChecked={settings.verifiedOnly} className="mt-1" />
            <span>{mine.said.verifiedLabel}</span>
          </label>
          <p className="text-sm opacity-70">
            {mine.verifiedHint(profile?.pricePer15Cents === 0)}
          </p>
          <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5 text-sm">
            {mine.smallSave}
          </button>
        </form>
      </section>
    </SitePage>
  );
}

/**
 * The part "My project" of Hosting: a short note and the way to the project's own page, where
 * everything about it is done (plans/24, choice 1). The page draws it, and the link that jumps to
 * it, only while projects are switched on for her (plans/69, choice U).
 *
 * In the reader's language (plans/171, piece 4k): the area "project", which only the website reads.
 */
async function ProjectPart({ hostId, language }: { hostId: string; language: Language }) {
  const running = await runningProjectOf(hostId);
  const cannotStart = running ? null : await startProblem(hostId);
  const said = words(language, "project");
  return (
    <section id="project" className="mt-10 scroll-mt-4">
      <h2 className="text-lg font-semibold">{said.title}</h2>
      <p className="mt-2 text-sm">
        {running ? (
          <>
            <Sentence parts={sentenceParts(said.hosting.running, { name: running.name }, {}, language)} />{" "}
          </>
        ) : cannotStart ? (
          <>{startProblemSaid(cannotStart, language)} </>
        ) : (
          <>{said.hosting.none} </>
        )}
        <Link href="/host/project" className="underline underline-offset-2">
          {running ? said.hosting.manage : cannotStart ? said.hosting.seeEarlier : said.start}
        </Link>
      </p>
    </section>
  );
}
