import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { hasHours } from "@/lib/booking/calendar";
import { readNotice, withNotice } from "@/lib/notice";
import { formatMoney } from "@/lib/payments/access";
import { unsentEarnings } from "@/lib/payments/collect";
import { moneysShown } from "@/lib/payments/earnings-lines";
import { earningsSaidIn } from "@/lib/payments/earnings-said";
import { feeSaidIn } from "@/lib/payments/fee-said";
import { getHostSettings, profileCountry, refreshPayoutsReady } from "@/lib/payments/hosts";
import { feeWordsViewFor, payWayOf } from "@/lib/payments/pay-way";
import { asPriceCurrency, MIN_PRICE_PER_15_CENTS, topPriceOf } from "@/lib/payments/pricing";
import { moveCountryNotes, moveCurrencyNotes, movePriceField, priceFieldOf } from "@/lib/profiles/price-currency";
import { PriceField } from "@/components/price-field";
import { hourBox, hourOf } from "@/lib/home/hourly-price";
import { moneyText } from "@/lib/home/money";
import { countryChoicesIn, HOME_COUNTRY, hostCountries } from "@/lib/profiles/countries";
import { FREE_CANCEL_CHOICES_MINUTES } from "@/lib/payments/rules";
import { stripeConfigured } from "@/lib/payments/stripe";
import { languageNames } from "@/lib/profiles/languages";
import { countrySaidIn } from "@/lib/profiles/country-said";
import { hostBoxSaid, hostPressSentences } from "@/lib/profiles/host-terms-words";
import { AgreementSentence } from "@/components/agreement-sentence";
import { startReadings, startShown } from "@/lib/home/hosting-frame-words";
import { APP_NAME } from "@/lib/home/app-name";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { AboutPop } from "@/components/about-pop";
import { Marked } from "@/components/marked";
import { countryWayOf, earlierAccountsOf, lastSwitchOf, moveCountries, projectNoteFor, settleMove, type CountryWay } from "@/lib/profiles/move";
import { headingChoice } from "@/lib/profiles/heading";
import { hostPageAddress } from "@/lib/profiles/host-page";
import { hostProfileSaidIn } from "@/lib/profiles/host-profile-said";
import { ABOUT_MAX, countsForLive, isShownToOthers, NAME_MAX, NAME_MIN, pageVisibilityOf, sellerKindOf } from "@/lib/profiles/profiles";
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
import { networksWithPosts } from "@/lib/posts/sources";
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
  removeSocial,
  pickHeading,
  saveCancelRule,
  saveProfile,
  saveVerifiedOnly,
  setVisibility,
  setVideos,
  startPayoutSetup,
} from "./actions";
import { AcceptSetup } from "@/components/accept-setup";
import { FoldPart } from "@/components/fold-part";
import { OpenPart } from "@/components/open-part";
import { hostPartAt, type HostPart } from "@/lib/profiles/host-part";
import { warm } from "@/components/warm-ui";
import { say } from "@/lib/home/say";
import { nextStartScreen, startAddress } from "@/lib/profiles/start-screens";
import { ShareLink } from "@/components/copy-link";
import { HostIdNeeded } from "@/components/host-id-needed";
import { acceptNeedsOf } from "@/lib/profiles/accept-needs";
import { shareLinkSaid } from "@/lib/share-link-said";
import { PhotoPart } from "@/components/photo-part";
import { SitePage } from "@/components/site-page";
import { Earnings } from "./earnings";
import { CountryChangeFields } from "./country-change-fields";
import { LanguagePicker } from "./language-picker";
import { MembershipPart } from "./membership";
import { membershipRowStep } from "@/lib/membership/row-address";
import { UnlinkButton } from "./unlink-button";
import { ShowPart } from "@/components/show-part";
import { ownPhotoState } from "@/lib/profiles/photo";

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
  // Someone with no host profile starts on the small screens of `/start` (plans/181-steps-on-their-own-pages.md): the
  // form she applied with stood on this page until then. (Not a paused account, which `/start` would send to the page
  // about the pause: this page says that she is paused, and nobody is sent back and forth. For the same reason not
  // someone whose ID check gave an age under 18: `/start` has no screen for them, and would send them back here.)
  if (!profile && !user.paused && !identity.underage) redirect("/start");
  // The money of her price (plans/182, part 4): she is never asked for one.
  const priceField = profile ? priceFieldOf(profile) : null;
  // The part a step was just done in is drawn open, with what the step has to say at its top, where she is looking
  // (plans/183-hosting-rows-open-in-place.md; `saidIn`, further down). Everything else is said at the top of the page.
  const at = hostPartAt(query);
  // The Host Agreement in effect, as the forms below show and send it (plans/46, part 1).
  const hostAgreements = agreementsToAccept("hosting", new Date());
  const sellerKind = profile ? sellerKindOf(profile) : null;
  // A host from before the Host Agreement existed, or one who has not said business or private, is asked in a box at the top.
  const holdsAgreement = profile ? await holdsHostAgreement(user.id, new Date()) : true;
  // What the box's button accepts: the Host Agreement, and, for a host who passed the identity check under an
  // earlier Identity Check Notice, the notice in effect (plans/62-stand-in-hosts.md, decision 19).
  const boxAgreements = profile ? await hostBoxAgreements(user.id, new Date()) : hostAgreements;
  const owesNotice = boxAgreements.some((one) => one.name === "identity-check-notice");
  const boxNeeded = Boolean(profile) && (!holdsAgreement || sellerKind === null || owesNotice);
  // The box's words follow what is missing. A host who has said business or private is only asked for the Host
  // Agreement: as "a new version" if she accepted an earlier one (part 2), and as the one thing missing if not.
  const agreementOnly = Boolean(profile) && !holdsAgreement && sellerKind !== null;
  const boxWords = hostBoxSaid({ agreementOnly, acceptedBefore: agreementOnly ? await acceptedHostAgreementBefore(user.id) : false, notice: !owesNotice ? undefined : holdsAgreement && sellerKind !== null ? "only" : "also" }, terms, APP_NAME, language);
  // `asked`: the id of the question, which names the two choices; the page draws this in two places.
  const sellerChoice = (chosen: string | null, asked: string) => (
    // The question alone names the two choices: the "i" and its little box stand beside it, not inside a legend, so a
    // screen reader never reads them as part of the question (Astra's check). (Positioned: the box hangs under the
    // question, and greys out nothing.)
    <fieldset className="relative text-sm" aria-labelledby={asked}>
      <div className="flex w-full items-center gap-1" data-seller-question>
        <span id={asked}>{terms.sellerQuestion}</span>
        <AboutPop label={terms.sellerAbout} lines={[terms.sellerAboutRule]} close={words(language, "home-calendar").close} />
      </div>
      {/* The two choices beside each other where there is room, and no sentence under them (the founder, 27 December 2026). */}
      <div className="flex flex-wrap gap-x-6" data-seller-choices>
        <label className="mt-1 flex items-start gap-2">
          <input type="radio" name="sellerKind" value="private" required defaultChecked={chosen === "private"} className="mt-1" />
          <span>{terms.sellerPrivate}</span>
        </label>
        <label className="mt-1 flex items-start gap-2">
          <input type="radio" name="sellerKind" value="business" required defaultChecked={chosen === "business"} className="mt-1" />
          <span>{terms.sellerBusiness}</span>
        </label>
      </div>
    </fieldset>
  );
  // No box is ticked for an agreement (the founder, 26 December 2026): one line right above the button names the
  // button and each document, with each name a link to exactly the version shown, by its place in the sentence:
  // no name can lead to another document's version. With no sentence for the number of documents there are, the
  // page fails: never a line that leaves a document out.
  const agreementLine = (agreements: typeof hostAgreements, button: string) => (
    <>
      <input type="hidden" name="shown" value={shownValue(agreements)} />
      <p className="text-sm" data-host-agree>
        <AgreementSentence sentences={hostPressSentences(terms)} button={button} agreements={agreements} language={language} />
      </p>
    </>
  );
  const ownAccounts = await db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, user.id)).orderBy(schema.socialAccounts.network);
  const socials = profile ? ownAccounts : [];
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
  // Under a list of countries, once one is picked: its own fee and the money she is paid in. For a host there
  // already is: the note of the money her price will be in there (plans/189, `moveCountryNotes`).
  // Under a country in the two country forms: the currency sentence where her price will be in US dollars, and the
  // one line that says what she gets of her price there, in the money her price will be in (plans/189).
  const countryNotes = profile ? moveCurrencyNotes(fees.countryNotes(sixOpen), profile.priceCurrency) : fees.countryNotes(sixOpen);
  const countryLines = profile ? moveCountryNotes(fees.countryLines(), fees.countryLinesOwnMoney(), profile.priceCurrency) : fees.countryLines();
  // (Her price as the field shows it: per hour, plans/194, part 2.)
  const priceNow = profile ? hourBox(profile.pricePer15Cents) : "";
  // Her own country's line, in the money her price is in. Every host has one (the founder, 30 December 2026: a host in
  // the United States reads both fees under her price too, with nothing to press).
  const ownFeeLines = profile ? (profile.priceCurrency === "usd" ? fees.countryLines() : fees.countryLinesOwnMoney()) : {};
  const ownFeeLine = profile && Object.hasOwn(ownFeeLines, profile.country) ? ownFeeLines[profile.country] : null;
  // A country that cannot be paid in the money of her price asks for her price in US dollars, in the two country
  // forms (plans/182, part 11). None for a price in US dollars.
  const movePrice = profile ? { ...movePriceField(hostCountries(sixOpen), profile.priceCurrency), labels: mine.priceLabels, box: mine.priceBox } : null;
  // A host with a project who could move to a country where she is paid in her own name reads what that does to
  // her project (website only). Not tied to the six-country switch: since plans/189 Germany or France stop a project too.
  const projectNote = profile && (countryWay.is === "move" || (countryWay.is === "at_once" && countryWay.anyWay)) ? await projectNoteFor(user.id, profile.country) : false;
  // One of her project's sentences (the area "project-terms", plans/171, piece 4k), with the six countries named in its own language.
  const moveProjectNote = projectNote ? moveNoteSaid(words(language, "project-terms")) : null;
  // The payout accounts she had before a move: they stay open, and she can still put their bank details right.
  // (Not for a paused account, which gets no button that leads to Stripe; the app's screen does the same.)
  const earlierAccounts = profile && !user.paused && stripeConfigured() ? await earlierAccountsOf(user.id) : [];
  // A host outside the United States is paid in their own money, which Stripe turns their dollars into.
  const abroad = profile ? profile.country !== HOME_COUNTRY : false;
  // What she has not collected yet, read once for the page: the earnings box draws it, and the paragraph about her
  // own money ("Your earnings are counted in US dollars. …") is said only above shares it is true for (plans/182, part 14).
  const uncollected = stripeConfigured() && settings.stripeAccountId ? await unsentEarnings(now, user.id) : [];
  const moneyRule = profile ? earned.rulesAbroad(abroad, payWayOf(profile.country) === "host", profile.priceCurrency !== "usd", moneysShown(uncollected)) : null;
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
  // For the question before "Unlink": a photo taken from an account goes with it (plans/29), and a network as its own name.
  const ownPhoto = (await ownPhotoState(user.id)).photo;
  // The networks she has posts from, whatever her slide and the founder's switch say: unlinking takes them with it.
  const hasPosts = await networksWithPosts(user.id);
  const networkName = (network: string) => (isNetwork(network) ? NETWORKS[network].label : network);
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
  // "Getting started": the two steps of plans/176-two-steps-to-start.md, part 1, which the page draws as the second
  // and third of three large steps (plans/180-three-large-steps.md, further down). The rule is the app's too
  // (src/lib/home/hosting-frame-words.ts); where the links of "Set up my profile" lead, and what they are called, is
  // this page's: each by the name its place already has.
  const startFacts = { status: profile?.status ?? null, identityPassed: identity.passed, proven, paused: Boolean(user.paused), underage: identity.underage, paid, payoutsReady: settings.payoutsReady, hasHours: anyHours };
  const steps = startReadings(startFacts, said.steps, language);
  const startOpen = startShown(startFacts, steps);
  // "Getting started" is not drawn here any more (plans/183): the steps stand on the small screens of `/start`
  // (plans/181). What is left of it on this page is one green button, for the step she is on. While her account or her
  // hours are missing it leads to `/start`, which shows the screen she has not done yet. (Not where `/start` has no
  // screen for her: her account is paused, an account is the one thing missing and no network's sign-in is switched
  // on, or her page is declined or suspended.)
  const guided = !user.paused && nextStartScreen({ ...startFacts, moving: countryWay.is === "moving", canConnect: tiktokOn || instagramOn || youtubeOn }) !== "hosting";
  const pageStep = steps.find((step) => step.key === "page");
  const acceptStep = steps.find((step) => step.key === "accept");
  const setUpOpen = Boolean(profile) && startOpen && guided && pageStep?.done === false;
  // Otherwise the one button for what she still needs to accept a call (plans/176, part 3): read as the button's own step reads it.
  const acceptNeeds = profile && startOpen && !setUpOpen && acceptStep?.done === false ? await acceptNeedsOf(user.id) : null;
  const projectsOn = await projectsOnFor(user.id);
  // The parts that are drawn for her. A sentence for a part that is not drawn is said at the top of the page.
  const drawn: Record<HostPart, boolean> = { profile: Boolean(profile), social: Boolean(profile), intro: Boolean(profile && intro && introShown), photo: Boolean(profile), paid: true, membership: true, project: projectsOn, cancelling: true, "who-can-ask": true };
  const open = (part: HostPart): boolean => at === part;
  const saidIn = (part: HostPart): string | null => (at === part ? sentence : null);
  // She was sent to "My photo" by an unlinking that took her photo with it (./actions.ts, `removeSocial`): the part
  // is brought to the top with an outline that fades once, and the line beside her letter says what changed.
  const photoGone = at === "photo" && query.gone === "1" && !ownPhoto;
  const notice = at && drawn[at] ? null : sentence;
  // The grey words on the row of her accounts: the networks she has connected, as a list in her language.
  const networksSaid = new Intl.ListFormat(language, { style: "narrow", type: "unit" }).format([...new Set(connected.map((social) => (isNetwork(social.network) ? NETWORKS[social.network].label : social.network)))]);

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold">{words(language, "frame").hosting}</h1>
      {/* (No links at the top any more, and none that jump to this page's parts: the founder, 25 and 27 December 2026. Her requests and the connection check stand at the foot of the page; her hours are on her home page.) */}
      {/* Where her page stands, at the top and not inside a part that may be closed. A public page: its address in full, and the link leads to that very address: what she reads, what the browser's own "copy link" gives and what the button shares or copies are one (plans/70, choice M; plans/74-share-your-link.md). */}
      {profile && (
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" data-page-stands={profile.status}>
          {profile.status === "pending" && mine.said.pending}
          {profile.status === "declined" && mine.said.declined}
          {profile.status === "suspended" && mine.said.suspended}
          {(profile.status === "declined" || profile.status === "suspended") && profile.decidedReason && (
            <span className="basis-full" data-decided-reason>
              {mine.reason(profile.decidedReason)}
            </span>
          )}
          {profile.status === "approved" && profile.hidden && mine.said.approvedHidden}
          {profile.status === "approved" && !profile.hidden && (
            <>
              {/* An unlisted page says so before its address (plans/188-unlisted-page.md); a public one shows the address alone. */}
              {profile.unlisted && <span data-page-unlisted>{mine.said.approvedUnlisted}</span>}
              <Link href={hostPageAddress(profile.handle)} className="underline underline-offset-2">
                {hostPageAddress(profile.handle).replace(/^https?:\/\//, "")}
              </Link>
              <ShareLink address={hostPageAddress(profile.handle)} said={await shareLinkSaid()} />
            </>
          )}
        </p>
      )}
      {/* Only while something else keeps a page that is not public yet from showing; and for someone with no profile whose ID check gave an age under 18, why nothing leads on. (A declined or suspended page says so in the line above.) */}
      {(!profile || profile.status === "pending") && pageStep?.note && (
        <p className="mt-1 text-sm opacity-80" data-start-note>
          {pageStep.note}
        </p>
      )}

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

      {/* What is left of "Getting started" (plans/183): one green button for the step she is on, and nothing once both are done. */}
      {setUpOpen && (
        <p className="mt-5" data-next-step="page">
          <Link href={startAddress()} className="rounded bg-green-700 px-4 py-2 font-medium text-white hover:bg-green-800">
            {said.three.page}
          </Link>
        </p>
      )}
      {acceptNeeds && (
        <div className="mt-5 space-y-2" data-next-step="accept">
          {/* The line about an ID check that is under way or has no tries left. */}
          {acceptNeeds.idStand !== "passed" && acceptNeeds.idStand !== "to_do" && <HostIdNeeded stand={acceptNeeds.idStand} line="toUse" next="/host" />}
          {/* Not for a paused account: the press would only lead to the page about the pause, which the box above names. The button for both carries the step's own name, which stood over it in the list. */}
          {!user.paused && <AcceptSetup needs={acceptNeeds} from="host" owner={user.id} label={acceptNeeds.button === "both" ? said.three.accept : undefined} />}
        </div>
      )}

      {boxNeeded && (
        <section className="mt-8 rounded border border-neutral-500 p-4" data-host-box>
          <h2 className="text-lg font-semibold">{boxWords.title}</h2>
          {boxWords.text !== "" && <p className="mt-2 text-sm">{boxWords.text}</p>}
          <form action={answerHostBoxAction} className="mt-3 max-w-md space-y-3">
            {/* Whose box this is: a page left open while someone else signed in in this browser accepts nothing for them. */}
            <input type="hidden" name="owner" value={user.id} />
            {sellerChoice(sellerKind, "seller-asked-box")}
            {/* The button's word is the Following page's (a sentence stands once); the line above it names it. */}
            {agreementLine(boxAgreements, words(language, "following").save)}
            <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
              {words(language, "following").save}
            </button>
          </form>
        </section>
      )}

      {/* (The form someone applies with is not here any more: it is the first two screens of `/start`, plans/181.) */}
      {/* Her page: her profile, her accounts, her intro video, her photo. Each a row that opens in place (plans/183). */}
      {profile && (
      <div className={warm.parts} data-parts="page">
      {profile && (
      <FoldPart id="profile" title={mine.said.title} value={profile.pricePer15Cents > 0 ? say(mine.said.rowPrice, { price: formatMoney(hourOf(profile.pricePer15Cents), profile.priceCurrency) }, language) : null} open={open("profile")} said={saidIn("profile")}>
          <>
            {/* Above the profile's own form, not inside it: the change of country is a form of its own, so that Enter in a field of the profile saves the profile. */}
            <div className="max-w-md space-y-3">
              {/* Never "@handle": the Connect handle must not look like a social media account (plans/62-stand-in-hosts.md, decision 28). */}
              {/* While her page is public its address stands in full at the top of the page: not a second time. */}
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
                    <CountryChangeFields label={countrySaid.said.moveLabel} choose={mine.said.countryChoose} countries={countryChoicesIn(moveCountries(profile.country, sixOpen), mine.language)} fees={countryNotes} feeLines={countryLines} priceNow={priceNow} price={movePrice!} className={field} />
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
                    {countryWay.is === "at_once" && !countryWay.anyWay && (
                      <p className="opacity-70" data-payouts-first>
                        {countrySaid.payoutsFirst}
                      </p>
                    )}
                    <CountryChangeFields
                      label={countrySaid.said.label}
                      choose={mine.said.countryChoose}
                      countries={countryChoicesIn(hostCountries(sixOpen && countryWay.is === "at_once" && countryWay.anyWay).filter((country) => country.code !== profile.country), mine.language)}
                      fees={countryNotes}
                      feeLines={countryLines}
                      priceNow={priceNow}
                      price={movePrice!}
                      className={field}
                    />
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
              {sellerChoice(sellerKind, "seller-asked-profile")}
              <div className="text-sm">
                {/* A host from before free calls were taken away is shown the lowest price, and must save one. */}
                <PriceField labels={mine.priceLabels} currency={priceField!.currency} price={hourBox(Math.max(profile.pricePer15Cents, MIN_PRICE_PER_15_CENTS))} limits={priceField!.limits} className={field} feeLine={ownFeeLine} box={mine.priceBox} topNote={profile.topPricePer15Cents !== null ? mine.topPrice(moneyText(hourOf(topPriceOf(profile, priceField!.currency)), priceField!.currency)) : undefined}>
                {/* (`topNote`: only a host the founder gave a higher top price than everyone's is told about it, plans/48.) */}
                {/* Under the field (`feeLine`) every host reads what she gets of the price in it and the two cuts, and it follows
                    the field while she types (the founder, 29 and 30 December 2026; no "card from the European Economic Area"). */}
                {/* A host abroad types dollars but is paid in her own currency, named here (the founder's words of 4 December 2026). */}
                {fees.ownCurrency(profile.country, profile.priceCurrency) && (
                  <span className="mt-1 block opacity-70" data-own-currency>
                    {fees.ownCurrency(profile.country, profile.priceCurrency)}
                  </span>
                )}
                {profile.pricePer15Cents === 0 && (
                  <span className="mt-1 block text-sm" data-free-no-more>
                    {mine.freeNoMore}
                  </span>
                )}
                </PriceField>
              </div>
              <button type="submit" className={smallButton}>
                {mine.said.save}
              </button>
            </form>
            {/* How her page stands, in one line, with a small grey "Change" beside it (the founder, 28 December 2026).
                "Change" opens the three ways (plans/188-unlisted-page.md): radio buttons, each with what it does, and
                nothing changes until "Save". The button shows only while her choice is another than the saved one:
                the page's style reads that from the radio buttons (`group-has-`), so it needs no script. (With "!":
                the warm look's own rule for a rounded button would win over it otherwise.) */}
            <details className="mt-4 text-sm" data-page-visibility={pageVisibilityOf(profile)}>
              <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-3 [&::-webkit-details-marker]:hidden">
                <span id="page-visibility-label" data-page-visibility-stands>{mine.visibilityStands(pageVisibilityOf(profile))}</span>
                <span className="text-xs underline underline-offset-2 opacity-70" data-page-visibility-change>{mine.said.visChange}</span>
              </summary>
              <form action={setVisibility} className="group">
                <fieldset aria-labelledby="page-visibility-label">
                  {mine.visibilityChoices.map((one) => {
                    const saved = pageVisibilityOf(profile) === one.value;
                    return (
                      <label key={one.value} className="mt-2 flex items-start gap-2" data-visibility={one.value}>
                        <input type="radio" name="to" value={one.value} defaultChecked={saved} data-saved={saved ? "" : undefined} className="mt-1" />
                        <span>
                          <span className="block font-medium">{one.label}</span>
                          {/* "Hidden" says on the website who still opens her page: her members (the founder, 1 January 2027).
                              The phone apps keep the shorter line, which names no membership. */}
                          <span className="block opacity-70" data-visibility-line>{one.value === "hidden" ? words(language, "host-membership-web").hiddenPageLine : one.line}</span>
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
                <button type="submit" className={`${smallButton} mt-3 group-has-[input[data-saved]:checked]:hidden!`} data-visibility-save>
                  {mine.said.visSave}
                </button>
              </form>
            </details>
          </>
      </FoldPart>
      )}

      {profile && (
        <FoldPart id="social" title={accountsMine.accounts.title} value={networksSaid} open={open("social")} said={saidIn("social")}>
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
                      {/* Asked first, in a little box at the word (the founder, 30 December 2026): what goes, "Not now" first. */}
                      <UnlinkButton
                        label={accountsMine.unlink}
                        says={accountsMine.unlinkSays(`${networkName(social.network)} @${social.nameKey}`)}
                        sure={{
                          title: accountsMine.unlinkAsk(networkName(social.network)),
                          lines: accountsMine.unlinkLines(networkName(social.network), { photo: ownPhoto?.network === social.network, posts: hasPosts.has(social.network) }),
                          yes: accountsMine.unlink,
                          no: accountsMine.notNow,
                        }}
                      />
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </FoldPart>
      )}

      {profile && intro && introShown && (
        <FoldPart id="intro" title={accountsMine.intro.title} open={open("intro")} said={saidIn("intro")}>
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
              <Link href={`/@${profile.handle}`} className="underline underline-offset-2">
                {accountsMine.intro.seePage}
              </Link>
              <form action={removeIntro}>
                <button type="submit" className="underline underline-offset-2" data-intro-remove>
                  {accountsMine.remove}
                </button>
              </form>
            </div>
          )}
        </FoldPart>
      )}

      {profile && (
        // The heading is the Account page's, over the same part (plans/171, piece 3f: a sentence stands once). What a step on the photo has to say stands in the part itself, as on the Account page.
        <FoldPart id="photo" title={words(language, "account-web").photoTitle} open={open("photo")} lit={photoGone}>
          <PhotoPart userId={user.id} name={profile.displayName} back="host" said={saidIn("photo")} host justRemoved={photoGone} />
          {photoGone && <ShowPart id="photo" />}
        </FoldPart>
      )}
      </div>
      )}

      {/* Her money: getting paid, her membership, and her project where projects are switched on for her. */}
      <div className={warm.parts} data-parts="money">
      {/* The area "hosting" (`jump.paid`, once the word of a link at the top too): a sentence stands once. */}
      <FoldPart id="paid" title={said.jump.paid} open={open("paid")} said={saidIn("paid")}>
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
                {earned.rules(feeWordsViewFor(profile.country, asPriceCurrency(profile.priceCurrency))).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              {/* (For a host abroad `moneyRule`, above: none while a share on the page is in another money than the paragraph says.) */}
              {payWayOf(profile.country) === "host" ? (
                // Paid in the host's own name (plans/78): the money is in her own Stripe account, in her own money.
                // (Her price in her own money, plans/182: nothing is exchanged, and each amount is written once.)
                moneyRule && (
                  <p className="mt-1 opacity-70" data-paid-own-account>
                    {moneyRule}
                  </p>
                )
              ) : abroad ? (
                moneyRule && (
                  <p className="mt-1 opacity-70" data-paid-abroad>
                    {moneyRule}
                  </p>
                )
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
        {stripeConfigured() && settings.stripeAccountId && <Earnings hostId={user.id} earnings={uncollected} payoutsReady={settings.payoutsReady} abroad={abroad} ownAccount={profile ? payWayOf(profile.country) === "host" : false} currency={profile?.priceCurrency ?? "usd"} />}
        {/* Every host has it, whatever she earned and whether or not payouts are set up (plans/46, part 5). */}
        {profile && (
          <p className="mt-4 text-sm">
            <Link href="/host/statement" className="underline underline-offset-2" data-statement-link>
              {paidSaid.statement}
            </Link>
          </p>
        )}
      </FoldPart>

      <MembershipPart hostId={user.id} regularPricePer15Cents={profile?.pricePer15Cents ?? null} payoutsReady={Boolean(settings.payoutsReady) && stripeConfigured()} now={now} open={open("membership")} notice={saidIn("membership")} typed={at === "membership" && typeof query.memberPrice === "string" && typeof query.memberMinutes === "string" ? { price: query.memberPrice, minutes: query.memberMinutes } : null} step={at === "membership" ? membershipRowStep(query.step) : null} timeZone={user.timeZone} />

      {projectsOn && <ProjectPart hostId={user.id} language={language} open={open("project")} notice={saidIn("project")} />}
      </div>

      {/* Her two rules. */}
      <div className={warm.parts} data-parts="rules">
      <FoldPart id="cancelling" title={mine.terms.cancelTitle} value={mine.cancelChoice(settings.freeCancelMinutes)} open={open("cancelling")} said={saidIn("cancelling")}>
        <p className="text-sm opacity-70">{mine.terms.cancelIntro}</p>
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
      </FoldPart>

      <FoldPart id="who-can-ask" title={mine.said.verifiedTitle} value={settings.verifiedOnly || profile?.pricePer15Cents === 0 ? mine.said.rowConfirmed : mine.said.rowAnyone} open={open("who-can-ask")} said={saidIn("who-can-ask")}>
        <form action={saveVerifiedOnly} className="space-y-2">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="verifiedOnly" defaultChecked={settings.verifiedOnly} className="mt-1" />
            <span>{mine.said.verifiedLabel}</span>
          </label>
          <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5 text-sm">
            {mine.smallSave}
          </button>
        </form>
      </FoldPart>
      </div>

      {/* What stood at the head of the page: her requests (the whole list, with the earlier ones) and the connection check. Her hours are on her home page. */}
      <p className="mt-5 flex flex-wrap gap-x-5 px-5 text-sm" data-hosting-links>
        <Link href="/host/requests" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {said.requests}
        </Link>
        {/* Her hours: the only way there for a host whom neither the button above nor Home's line leads on (Astra's check). */}
        {profile && (
          <Link href="/host/calendar" className="inline-flex min-h-11 items-center underline underline-offset-2">
            {said.app.hours}
          </Link>
        )}
        {/* The link's words are this page's; the page of the connection check reads them for its own name too (plans/171, part 4, piece 4j). */}
        <Link href="/connection-test" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {said.testConnection}
        </Link>
      </p>
      {/* A link from another page or an email that names a part ("/host#paid") opens it. */}
      <OpenPart />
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
async function ProjectPart({ hostId, language, open, notice }: { hostId: string; language: Language; open: boolean; notice: string | null }) {
  const running = await runningProjectOf(hostId);
  const cannotStart = running ? null : await startProblem(hostId);
  const said = words(language, "project");
  return (
    <FoldPart id="project" title={said.title} open={open} said={notice}>
      <p className="text-sm">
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
    </FoldPart>
  );
}
