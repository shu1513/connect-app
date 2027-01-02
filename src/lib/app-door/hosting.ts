/**
 * Hosting, for the phone app (plans/45-phone-apps/14-becoming-a-host.md): what the website's
 * Hosting page reads, gathered field by field, and what its forms check before they send.
 *
 * It only reads, and writes nothing (the website's helper for a host's settings makes their row
 * on first use, and its page asks Stripe afresh: this does neither, so the payout account's
 * state is what was last known). It never reads a project, earnings or a membership, and never
 * hands on the reason a person at Connect typed when a profile was declined or suspended.
 */
import { COUNTRY_CHANGE_WORDS } from "@/lib/home/country-words";
import { sentenceLanguage } from "@/lib/home/day-names";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { acceptedHostAgreementBefore, holdsHostAgreement, hostBoxAgreements, type Shown } from "@/legal/accept";
import { agreementsToAccept } from "@/legal/versions";
import { hasHours } from "@/lib/booking/calendar";
import { DEFAULT_LENGTHS, LENGTHS_MOST, MAX_LENGTH_MINUTES, MIN_LENGTH_MINUTES } from "@/lib/booking/rules";
import { EXAMPLE_PRICE_PER_15_CENTS, examplePriceOf } from "@/lib/payments/fee-parts";
import { feeLineAt } from "@/lib/home/fee-line";
import { hourBox, hourOf } from "@/lib/home/hourly-price";
import { feeSaidIn } from "@/lib/payments/fee-said";
import { countrySaidIn } from "@/lib/profiles/country-said";
import { asPriceCurrency, MIN_PRICE_PER_15_CENTS, PRICE_CURRENCIES, topPriceOf } from "@/lib/payments/pricing";
import { moveCountryNotes, moveCurrencyNotes, movePriceField, newPriceField, priceFieldOf } from "@/lib/profiles/price-currency";
import { moneyMark, moneyText } from "@/lib/home/money";
import { FREE_CANCEL_CHOICES_MINUTES } from "@/lib/payments/rules";
import { stripeConfigured } from "@/lib/payments/stripe";
import { countryChoicesIn, countryNameIn, hostCountries } from "@/lib/profiles/countries";
import { hostProfileSaidIn } from "@/lib/profiles/host-profile-said";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { words } from "@/words/areas";
import { sixCountriesOpen } from "@/lib/safety/switches";
import { guessHostCountry } from "@/lib/profiles/country-guess";
import { headingChoice } from "@/lib/profiles/heading";
import { hostPageAddress } from "@/lib/profiles/host-page";
import { HANDLE_MAX, HANDLE_MIN } from "@/lib/profiles/handles";
import { bioSettings } from "@/lib/profiles/bio-check";
import { HOSTING_WORDS } from "@/lib/profiles/hosting-words";
import { sixSteps, sixStepsIntro } from "@/lib/profiles/six-steps";
import { acceptNeedsOf } from "@/lib/profiles/accept-needs";
import { idNeededSaid } from "@/lib/safety/identity-said";
import { appSetup } from "./requests";
import { hostBoxSaid, hostPressSentences, hostTickSaid } from "@/lib/profiles/host-terms-words";
import { agreementSaid } from "@/lib/home/welcome-words";
import { APP_NAME } from "@/lib/home/app-name";
import { needsPayouts, startLine, startReadings, startShown, withoutStretches } from "@/lib/home/hosting-frame-words";
import { threeStepsSaid } from "@/lib/profiles/three-steps";
import { countryWayOf, moveCountries, settleMove, type CountryWay } from "@/lib/profiles/move";
import { instagramSignInOn } from "@/lib/profiles/instagram";
import { ownPhotoState } from "@/lib/profiles/photo";
import { photoPartSaid } from "@/lib/profiles/photo-said";
import { HOST_LANGUAGES, languageNames, MAX_LANGUAGES } from "@/lib/profiles/languages";
import { ABOUT_MAX, countsForLive, freeHandleFor, isShownToOthers, NAME_MAX, NAME_MIN, pageVisibilityOf, sellerKindOf } from "@/lib/profiles/profiles";
import { isNetwork, NETWORKS } from "@/lib/profiles/social";
import { tiktokSignInOn } from "@/lib/profiles/tiktok";
import { youtubeSignInOn } from "@/lib/profiles/youtube";
import { youtubePhotoOn } from "@/lib/profiles/youtube-photo";
import { YOUTUBE_CHANNEL } from "@/lib/posts/rules";
import { networksWithPosts } from "@/lib/posts/sources";
import { identityState } from "@/lib/safety/identity";
import { shownFrom } from "./shown";
import { callsPauseFor } from "./calls-pause";
import { holdBoxFor } from "./hold";
import { videoSlidesFor } from "./posts";
import type { AppHosting, AppHostingAccounts, AppHostingIntro, AppIntroInPlace, AppHostingPhoto, AppHostingStep, AppHostVideosSlide, AppVideosSlide } from "./types";
import { canShowVideos, saidYes } from "@/lib/customer-videos/shown";
import { introVideoForHosting, introVideoOpen } from "@/lib/intro/intro";
import { INTRO } from "@/lib/intro/rules";
import { accountsSaid, type AccountsSaid } from "@/lib/profiles/accounts-said";

type SocialAccount = typeof schema.socialAccounts.$inferSelect;

/**
 * Where each of the six steps of before plans/176 is done from the app, for a copy of the app from before then
 * (src/lib/profiles/six-steps.ts): its own screens ("website" is for a step whose screen is not built; none is left).
 */
const WHERE: Record<string, AppHostingStep["where"]> = { profile: "profile", identity: "identity", account: "accounts", approval: null, payouts: "payouts", calendar: "calendar" };
/** The screen each thing that step 1 still lacks is done on (plans/176, part 1). */
const MISSING_SCREEN = { profile: "profile", account: "accounts", calendar: "calendar" } as const;

export async function hostingFor(
  person: { id: string; name: string; paused: boolean; timeZone?: string | null },
  now: Date = new Date(),
  network: string | null = null,
  membersNamed = true,
  /**
   * The language to answer in (`AppRequest.language`). The frame of the screen, "Getting started" and applying are
   * said in it (plans/171, piece 3c), the rows about her profile, her price, her cancelling rule and who can ask
   * (piece 3d), her accounts, her intro video and the slide of her videos (piece 3e), and changing her country
   * with the fee under her price (piece 3h), and her photo (piece 3f). English when left out.
   */
  language: Language = ENGLISH,
): Promise<AppHosting> {
  const said = words(language, "hosting");
  // What she agrees to and states when she applies: an area of its own, which only the server says (plans/171, part 3, rule 3).
  const terms = words(language, "host-terms");
  const mine = hostProfileSaidIn(language);
  const hours = words(language, "hours");
  // Changing her country and a move, and the fee wording she reads (plans/171, piece 3h).
  const countrySaid = countrySaidIn(language);
  const fees = feeSaidIn(language);
  // A move whose new payout account Stripe has finished checking is switched before anything is read, as on the
  // website's Hosting page (profiles/move.ts, plans/83 part 2). She is told in writing by that step.
  await settleMove(person.id);
  const [[profile], [settings], identity, socials, anyHours] = await Promise.all([
    db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, person.id)),
    db.select({ payoutsReady: schema.hostSettings.payoutsReady, freeCancelMinutes: schema.hostSettings.freeCancelMinutes, verifiedOnly: schema.hostSettings.verifiedOnly }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, person.id)),
    identityState(person.id),
    db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, person.id)).orderBy(schema.socialAccounts.network),
    hasHours(person.id, now),
  ]);
  // Her own country's line under her price, in the money her price is in. Every host has one (the founder, 30 December 2026).
  const ownFeeLines = profile ? (profile.priceCurrency === "usd" ? fees.countryLines() : fees.countryLinesOwnMoney()) : {};
  const ownFeeLine = profile && Object.hasOwn(ownFeeLines, profile.country) ? ownFeeLines[profile.country] : null;
  const sellerKind = profile ? sellerKindOf(profile) : null;
  // The six countries of plans/78 are on the list unless the founder closed them (safety/switches.ts).
  const sixOpen = await sixCountriesOpen();
  // The money of her price (plans/182, part 4): a host's own; for someone who applies, the money of the country
  // she picks, where the founder opened it. Nobody is asked.
  const priceField = profile ? priceFieldOf(profile) : null;
  const freshField = profile ? null : await newPriceField(hostCountries(sixOpen));
  // How she can change her country, as on the website (plans/83): at once while nothing has happened with money
  // (part 1), by a move after that (part 2), or not at the moment.
  const countryWay: CountryWay = profile ? await countryWayOf(person, profile.country) : { is: "none" };
  const toChoices = (countries: readonly { code: string; name: string }[]) => countryChoicesIn(countries, language).map((country) => ({ value: country.code, label: country.name }));
  // The country inside the app's question "Your new country: Germany." follows that sentence: English while it waits.
  const questionIn = sentenceLanguage(countrySaid.said.sureCountry, COUNTRY_CHANGE_WORDS.sureCountry, language);
  const namedInQuestion = (countries: readonly { code: string }[]) => Object.fromEntries(countries.map((country) => [country.code, countryNameIn(country.code, questionIn)]));
  // A country that cannot be paid in the money of her price asks for her price in US dollars, in the card where she
  // changes her country (plans/182, part 11): which countries, and the field's label. Nothing for a price in US dollars.
  const moveField = profile ? movePriceField(hostCountries(sixOpen), profile.priceCurrency) : null;
  const needPrice = moveField?.countries ?? [];
  // `label` and `sign`: US dollars, for an app from before plans/189. `byCountry`: the label and the mark of the money each country brings.
  const movePrice =
    needPrice.length > 0
      ? { price: { countries: needPrice, label: mine.priceLabels.usd, sign: moneyMark("usd"), byCountry: Object.fromEntries(needPrice.map((code) => [code, { label: mine.priceLabels[moveField!.byCountry[code]], sign: moneyMark(moveField!.byCountry[code]), currency: moveField!.byCountry[code] }])), limits: moveField!.limits } }
      : {};
  const holdsAgreement = profile ? await holdsHostAgreement(person.id, now) : true;
  // What is accepted with a tick: by someone who applies, the Host Agreement; in a host's box, also the Identity
  // Check Notice in effect if she passed the check under an earlier one (plans/62-stand-in-hosts.md, decision 19).
  const agreements = profile ? await hostBoxAgreements(person.id, now) : agreementsToAccept("hosting", now);
  const owesNotice = agreements.some((one) => one.name === "identity-check-notice");
  const boxNeeded = Boolean(profile) && (!holdsAgreement || sellerKind === null || owesNotice);
  const agreementOnly = Boolean(profile) && !holdsAgreement && sellerKind !== null;

  const boxWords = boxNeeded ? hostBoxSaid({ agreementOnly, acceptedBefore: agreementOnly ? await acceptedHostAgreementBefore(person.id) : false, notice: !owesNotice ? undefined : holdsAgreement && sellerKind !== null ? "only" : "also" }, terms, APP_NAME, language) : null;

  const facts = {
    status: profile?.status ?? null,
    identityPassed: identity.passed,
    proven: socials.some(countsForLive),
    paused: person.paused,
    underage: identity.underage,
    paid: profile ? profile.pricePer15Cents > 0 : false,
    payoutsReady: Boolean(settings?.payoutsReady) && stripeConfigured(),
    hasHours: anyHours,
  };
  // "Getting started" in two steps (plans/176-two-steps-to-start.md), each step's own reading, counted, in the
  // asker's language. And the six steps of before, in English, for a copy of the app from before then, which draws
  // one button for each step by its name. The two lists are done at the same moment: all six are done exactly when
  // both steps are done and her page is live.
  const steps = startReadings(facts, said.steps, language);
  // Where no network's sign-in is switched on, a missing account is nothing she can do anything about: the app is
  // not sent it as something to do, and leads her on to what she can do (as the website's Hosting page does).
  const canConnect = tiktokSignInOn() || instagramSignInOn() || youtubeSignInOn();
  const six = sixSteps(facts);
  const startOpen = startShown(facts, steps);
  // What she still needs to accept, with the one button for it (part 3). (The payout account's state is what was last known.)
  const needs = profile && startOpen ? await acceptNeedsOf(person.id) : null;
  const pageShared = profile && profile.status === "approved" && !profile.hidden && !person.paused ? hostPageAddress(profile.handle) : null;
  // Shown first to someone who applies: their own country, as far as it can be guessed. A host's country is on her profile.
  const guessed = profile ? null : guessHostCountry({ timeZone: person.timeZone ?? null, network, sixOpen });

  return {
    // (The website's sentence without its link "Why, and what to do", which the apps do not have here.)
    paused: person.paused ? withoutStretches(said.paused, ["why"]) : null,
    callsPause: profile ? await callsPauseFor(person, membersNamed, language) : null,
    hold: profile ? await holdBoxFor(person, language) : null,
    start: !startOpen
      ? null
      : {
          title: said.startTitle,
          // For a copy of the app from before plans/176: the six steps it can draw, and a line above them that is true today.
          intro: sixStepsIntro(facts.paid),
          // (The payout account's state is what Connect last knew: this reading does not ask Stripe afresh.)
          steps: six.map((step, at) => ({ key: step.key, done: step.done, words: step.text, line: `${at + 1}. ${step.text}`, note: step.key === "payouts" ? say(said.payoutsLastKnown, { app: APP_NAME }, language) : (step.note ?? null), where: step.done ? null : (WHERE[step.key] ?? null) })),
          onWebsite: say(said.onWebsite, { app: APP_NAME }, language),
          // The three large steps (plans/180-three-large-steps.md), as the website's Hosting page draws them: her
          // account, which she has, then the two steps below under their names.
          three: threeStepsSaid(language, steps, needsPayouts(facts)).map((step) => ({ key: step.key, state: step.state, name: startLine(step.said), says: withoutStretches(step.said, []) })),
          two: {
            // No sentence above the two steps any more (the founder, 25 December 2026). Sent empty, not left out: a copy
            // of the app from between plans/176 and that day takes the answer only with a text here.
            intro: "",
            steps: steps.map((step) => ({ key: step.key, done: step.done, line: startLine(step.said), note: step.note ?? null, missing: (step.missing ?? []).filter((what) => what !== "account" || canConnect).map((what) => MISSING_SCREEN[what]) })),
            // Her page's address, to share, once step 1 is done and her page is showing: people can already ask her.
            link: steps[0].done ? pageShared : null,
            accept: needs ? appSetup(needs, language) : null,
            // An ID check that is under way, or has no tries left: its line, with the way to the check's own screen.
            idNeeded: needs && needs.idStand !== "passed" && needs.idStand !== "to_do" ? idNeededSaid(needs.idStand, "toUse", language) : null,
          },
        },
    // `read`: the words of the link that opens the document, above the tick.
    agreements: agreements.map(({ name, title, version, href }) => ({ name, title, version, href, read: say(terms.read, { document: title }, language) })),
    // Always empty since plan 91; the place stays for copies of the app that are already installed.
    coming: [],
    box: boxWords ? { title: boxWords.title, words: boxWords.text } : null,
    seller: {
      question: terms.sellerQuestion,
      choices: [
        { value: "private", label: terms.sellerPrivate },
        { value: "business", label: terms.sellerBusiness },
      ],
      // No sentence under the two choices any more (the founder, 27 December 2026). The place stays, empty, for
      // copies of the app that are already installed: they ask for a text here.
      hint: "",
      chosen: sellerKind,
      // The small "i" beside the question (the founder, 27 December 2026): one short line, opened in place.
      about: { label: terms.sellerAbout, lines: [terms.sellerAboutRule] },
    },
    profile: profile
      ? {
          status: profile.status,
          words: mine.stands(profile),
          // What a person at Connect typed is never sent: only that there is a reason, and where it can be read.
          reason: (profile.status === "declined" || profile.status === "suspended") && profile.decidedReason ? mine.said.reasonElsewhere : null,
          page: profile.status === "approved" && !profile.hidden ? `/@${profile.handle}` : null,
          // For "Share my link": the address the website's button of that name gives, and only for a page anyone can open (plans/70, choices N2 and O).
          shareUrl: profile.status === "approved" && !profile.hidden ? hostPageAddress(profile.handle) : null,
          handle: profile.handle,
          country: mine.basedCountry(profile.country),
          // The one line under her name on the apps' Hosting screen, whole (an app from before it fills the line itself).
          summary: mine.summary({ name: profile.displayName, handle: profile.handle, country: profile.country }),
          countryChange:
            countryWay.is === "at_once"
              ? // (One sentence opens the form and is its button: the apps tell a change at once from a move by that. Two whole sentences, one after the other, where the website has two paragraphs.)
                { open: countrySaid.said.change, hint: !countryWay.anyWay ? `${countrySaid.changeHint} ${countrySaid.payoutsFirst}` : countrySaid.changeHint, choose: mine.said.countryChoose, button: countrySaid.said.change, sure: countrySaid.terms.changeSure, countries: toChoices(hostCountries(sixOpen && countryWay.anyWay).filter((country) => country.code !== profile.country)), notes: moveCurrencyNotes(fees.countryNotes(sixOpen && countryWay.anyWay), profile.priceCurrency), feeLines: moveCountryNotes(fees.countryLines(), fees.countryLinesOwnMoney(), profile.priceCurrency), priceNow: hourBox(profile.pricePer15Cents), named: namedInQuestion(hostCountries(sixOpen && countryWay.anyWay)), ...movePrice }
              : countryWay.is === "move"
                ? { open: countrySaid.said.moveOpen, hint: countrySaid.terms.moveHint, choose: mine.said.countryChoose, button: countrySaid.said.moveButton, sure: countrySaid.terms.moveSure, countries: toChoices(moveCountries(profile.country, sixOpen)), notes: moveCurrencyNotes(fees.countryNotes(sixOpen), profile.priceCurrency), feeLines: moveCountryNotes(fees.countryLines(), fees.countryLinesOwnMoney(), profile.priceCurrency), priceNow: hourBox(profile.pricePer15Cents), named: namedInQuestion(moveCountries(profile.country, sixOpen)), ...movePrice }
                : null,
          // (Refused: the one reason there is, profiles/move.ts: she owes money back, or a bank dispute is open.)
          countryFixed: countryWay.is === "moving" ? countrySaid.underWay(profile.country, countryWay.toCountry) : countryWay.is === "refused" ? countrySaid.refusals.owes : countrySaid.said.fixed,
          move: countryWay.is === "moving" ? { goOn: person.paused ? null : countrySaid.said.goOn, cancel: countrySaid.said.cancel, cancelSure: countrySaid.terms.cancelSure } : null,
          displayName: profile.displayName,
          about: profile.about,
          languages: profile.languages,
          languageNames: languageNames(profile.languages),
          // The three ways her page can stand, for the apps: the line, "Change", the three choices and "Save" (plans/188-unlisted-page.md).
          visibility: { label: mine.said.visLabel, stands: mine.visibilityStands(pageVisibilityOf(profile)), change: mine.said.visChange, chosen: pageVisibilityOf(profile), choices: mine.visibilityChoices.map((one) => ({ value: one.value, label: one.label, line: one.line })), save: mine.said.visSave },
          // (For an installed copy from before that bar: its one button.)
          hidden: profile.hidden,
          hide: profile.hidden ? mine.said.stopHiding : mine.said.hide,
        }
      : null,
    form: {
      // Someone who connected an account as a customer reads that it will be public (plans/129-customers-connect-accounts.md).
      // Nothing else stands above the form any more, as on the website's screens (the founder, 27 December 2026:
      // "Fill this in to become a host. …" is gone). Empty for everyone else; the place stays for installed copies.
      intro: !profile && socials.some(countsForLive) ? said.applyConnected : "",
      // The sentence's English beginning, for copies of the app from before plans/171, piece 3c, which put the
      // documents' names after it; and the whole sentence beside the tick, with a mark around each document's name.
      tick: HOSTING_WORDS.agreementTick,
      tickWhole: hostTickSaid(terms, agreements.map((one) => one.title), language),
      // No box is ticked any more (plans/181, part 2): the line above the app's own button, whose words the app puts in.
      pressWhole: agreementSaid(hostPressSentences(terms), "{button}", agreements.map((one) => one.title), language),
      forGood: mine.said.handleForGood,
      name: { min: NAME_MIN, max: NAME_MAX, hint: "", start: profile ? profile.displayName : person.name },
      // Her page's address comes filled in, with one made from her name that is free, as on the website (plans/181).
      handle: { min: HANDLE_MIN, max: HANDLE_MAX, hint: mine.said.handleHint, start: profile ? "" : ((await freeHandleFor(person.name)) ?? "") },
      about: { max: ABOUT_MAX },
      countries: countryChoicesIn(hostCountries(sixOpen), language).map((country) => ({ value: country.code, label: country.name })),
      // Shown as soon as a country abroad is picked: the currency she is paid in, for a price in US dollars. And under her
      // price, once she has typed one: what she gets of it and the two cuts (the founder, 29 December 2026).
      countryFees: fees.countryNotes(sixOpen),
      feeLines: fees.countryLines(),
      countryHint: mine.said.countryHint,
      countryStart: guessed,
      countryStartNote: mine.said.countryGuessed,
      languages: HOST_LANGUAGES.map((language) => ({ value: language.code, label: language.name })),
      languagesMost: MAX_LANGUAGES,
      languagesNone: mine.said.languagesNone,
      // Her call lengths under her price, for someone who applies (plans/198): 15, 30 and 60 to begin with, and the
      // words and limits of her hours screen's own rows.
      ...(profile ? {} : { lengths: { label: hours.lengthsLabel, offered: [...DEFAULT_LENGTHS], most: LENGTHS_MOST, min: MIN_LENGTH_MINUTES, max: MAX_LENGTH_MINUTES, minutesLabel: hours.lengthsMinutes, minutesWord: hours.lengthsMinutesWord, add: hours.addLength, remove: hours.removeLength } }),
      price: {
        // The money of her price (plans/182, part 4). `own`: for someone who applies, the money by the country she
        // picks. `choices` and `byCountry` stay, empty: no bar is drawn any more (the founder, 28 December 2026),
        // and a test copy of the app from before that asks for both.
        money: { currency: priceField?.currency ?? "usd", choices: [], byCountry: {}, own: freshField?.byCountry ?? {}, labels: mine.priceLabels, countryFees: {}, feeLines: fees.countryLinesOwnMoney(), signs: Object.fromEntries(PRICE_CURRENCIES.map((one) => [one, moneyMark(one)])) },
        label: priceField ? mine.priceLabelIn(priceField.currency) : mine.priceLabel,
        // (A host's own line, which the app fills for what she types; the first of `notes` is the same for her saved price.)
        line: ownFeeLine,
        // A new form starts at $20, or about as much in a round number of the money of the country it starts with
        // (200 kronor, 500 koruna: plans/189); a host from before free calls were taken away is shown the lowest price.
        // (Per hour, as she types it: plans/194, part 2. A new form starts at $80 per hour, which is the $20 it was.)
        start: hourBox(profile ? Math.max(profile.pricePer15Cents, MIN_PRICE_PER_15_CENTS) : examplePriceOf(asPriceCurrency(freshField?.byCountry[guessed ?? ""] ?? "usd"))),
        // What a new build of the app draws under the field while she types (home/price-box.ts): the four sentences,
        // and the lowest and highest price per hour by money. An app installed before this draws the label and the fee line alone.
        box: mine.priceBox,
        limits: priceField?.limits ?? freshField?.limits ?? {},
        // The fee in its two parts comes first (plans/78, part 1), for the price the field starts with: her saved price, or an example.
        notes: profile
          ? [
              // What she gets of her price and the two cuts (the founder, 29 and 30 December 2026; no "card from the European
              // Economic Area"): the line of the sign-up form, worked out here for her saved price, for an app from before `line`.
              ...(ownFeeLine ? [feeLineAt(ownFeeLine, hourOf(Math.max(profile.pricePer15Cents, MIN_PRICE_PER_15_CENTS)))] : []),
              ...(fees.ownCurrency(profile.country, profile.priceCurrency) ? [fees.ownCurrency(profile.country, profile.priceCurrency)!] : []),
              ...(profile.topPricePer15Cents !== null ? [mine.topPrice(moneyText(hourOf(topPriceOf(profile, asPriceCurrency(profile.priceCurrency))), profile.priceCurrency))] : []),
              ...(profile.pricePer15Cents === 0 ? [mine.freeNoMore] : []),
            ]
          : [fees.example(EXAMPLE_PRICE_PER_15_CENTS, { example: true })],
      // (That example is the US-dollar one; a country abroad shows its own note, `countryFees`, as soon as it is picked.)
      },
    },
    rules: {
      cancel: {
        title: mine.terms.cancelTitle,
        intro: mine.terms.cancelIntro,
        choices: FREE_CANCEL_CHOICES_MINUTES.map((minutes) => ({ minutes, label: mine.cancelChoice(minutes) })),
        chosen: settings?.freeCancelMinutes ?? 0,
        save: mine.said.cancelSave,
      },
      verified: {
        title: mine.said.verifiedTitle,
        label: mine.said.verifiedLabel,
        // Nothing stands under the tick any more (the founder, 31 December 2026). Still sent, empty: an app from before reads the answer only with a text here.
        hint: "",
        on: Boolean(settings?.verifiedOnly),
        // The few words on the closed row (plans/183-hosting-rows-open-in-place.md), as on the website's Hosting page.
        // (A host from the days of a price of zero is asked by ID-confirmed people only, whatever she chose.)
        value: settings?.verifiedOnly || profile?.pricePer15Cents === 0 ? mine.said.rowConfirmed : mine.said.rowAnyone,
      },
    },
    accounts: profile ? await accountsPart(person.id, socials, now, language) : null,
    photo: profile ? await photoOf(person.id, socials, true, language) : null,
  };
}

/**
 * A person's photo part for the app's Account screen: their accounts are read here. `host`: whether they have a host profile.
 * `language`: the asker's (plans/171, pieces 3e and 3f): every sentence of the part is said in it.
 */
export async function photoPartFor(userId: string, host: boolean, language: Language = ENGLISH): Promise<AppHostingPhoto> {
  return photoOf(userId, await db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, userId)), host, language);
}

/**
 * A person's photo as the app shows it: the website's photo part, with its sentences and the buttons there are
 * (plans/129-customers-connect-accounts.md: one part for everyone, as on the website). A button for each connected
 * account that can give a picture now. TikTok's needs a sign-in at TikTok each time, which the app opens in the
 * phone's browser sheet; only an account that has TikTok's number can be used that way, and for one from the days
 * of a code the app says that it is done on the website. Someone with no host profile reads who sees the photo,
 * and, with no such account connected, that connecting is done on the website.
 */
async function photoOf(userId: string, socials: SocialAccount[], host = true, language: Language = ENGLISH): Promise<AppHostingPhoto> {
  const { photo, locked } = await ownPhotoState(userId);
  // "Unlink" and "Unlink Instagram?" beside a connected account, in the asker's language (plans/171, piece 3e).
  const mine = host ? null : await accountsSaid(language);
  // The photo's own sentences, in the asker's language (plans/171, piece 3f).
  const own = await photoPartSaid(language);
  const said = own.photo;
  const confirmed = (network: string) => socials.find((social) => social.network === network && social.confirmedAt);
  const can = { instagram: Boolean(bioSettings().instagram), tiktok: tiktokSignInOn(), youtube: youtubePhotoOn() };
  const fromInstagram = can.instagram && Boolean(confirmed("instagram"));
  const tiktok = can.tiktok ? confirmed("tiktok") : undefined;
  const fromTikTok = Boolean(tiktok?.providerAccountId);
  const fromYouTube = can.youtube && YOUTUBE_CHANNEL.test(confirmed("youtube")?.providerAccountId ?? "");
  const label = (network: string) => (isNetwork(network) ? NETWORKS[network].label : network);
  const button = (network: string) => (photo?.network === network ? said.update : own.use(label(network)));
  // Said to someone with no host profile while a sign-in is set up and they have connected none of those accounts.
  // (Whether they have connected one, not whether its picture can be taken just now: with an account connected the
  // sentence would be untrue.)
  const connectedAny = ["instagram", "tiktok", "youtube"].some((network) => confirmed(network));
  const connectFirst = !host && !locked && (can.instagram || can.tiktok || can.youtube) && !connectedAny;
  return {
    title: said.title,
    locked: locked ? own.locked : null,
    // No sentence above the photo in the apps: none for a host (the founder, 15 December 2026) and none for anyone
    // else (the founder, 16 December 2026). An account is connected on the website only, and the website still says
    // there who sees it (plans/132). The key stays because the apps look for it.
    intro: "",
    id: locked ? null : (photo?.id ?? null),
    from: !photo ? [host ? said.none : said.noneForHosts] : photo.network === "upload" ? [] : [own.from(label(photo.network), String(photo.sourceNameKey))],
    // What a person agrees to before the first photo is checked: an area of its own (plans/171, part 3, rule 3). The
    // other answer is the apps' own "Not now".
    consent: { title: own.terms.title, words: own.terms.consent, agree: own.terms.agree, no: own.notNow },
    upload: locked ? null : { label: photo ? said.uploadAnother : said.uploadFirst, fromPictures: said.fromPictures, fromCamera: said.fromCamera },
    instagram: !locked && fromInstagram ? button("instagram") : null,
    youtube: !locked && fromYouTube ? button("youtube") : null,
    tiktok: !locked && fromTikTok ? button("tiktok") : null,
    // "Remove" is the word of "My cards" (a sentence stands once).
    remove: !locked && photo ? own.remove : null,
    after: null,
    // (The line about TikTok is sent whenever a TikTok account is connected, as it always was: an app from before
    // the TikTok button knows no other way. An app that draws the button leaves the line out.)
    elsewhere: locked ? [] : [...(tiktok ? [host ? own.tiktokOnWebsite : own.tiktokOnWebsiteAccount] : []), ...(connectFirst ? [own.connectOnWebsite] : [])],
    // The accounts someone with no host profile has connected, each with "Unlink", as on the website's Account
    // page (plans/137-disconnect-an-account.md). Also beside a locked photo: an account can still be taken away then.
    accounts: !mine
      ? []
      : socials
          .filter((social) => social.confirmedAt && isNetwork(social.network))
          // `says`: one whole sentence for a screen reader, with the account as the row names it.
          .map((social) => ({ id: social.id, name: `${label(social.network)} @${social.nameKey}`, disconnect: mine.unlink, says: mine.unlinkSays(`${label(social.network)} @${social.nameKey}`), ask: mine.unlinkAsk(label(social.network)), hostVideos: videosSlideOf(social, null, mine) })),
  };
}

/**
 * The part "My intro video" as the app shows it (plans/136-host-intro-video.md, part 3): the website's part, with
 * its sentences. The link is pasted in the app. A YouTube channel is connected on the website, as every account is.
 */
async function introPart(userId: string, mine: AccountsSaid): Promise<AppHostingIntro> {
  const intro = await introVideoForHosting(userId);
  const youtubeOn = youtubeSignInOn();
  const own = mine.intro;
  // (Where two sentences are said one after the other, each is a whole sentence of its own, as on the website's
  // page, which draws them as two lines.)
  const note = !intro.channel
    ? youtubeOn
      ? mine.introConnectFirstApp
      : `${own.connectFirst} ${own.connectNotOpen}`
    : !introVideoOpen()
      ? own.notOpen
      : !intro.channel.hasNumber
        ? // A channel from the days of a code in the bio. While Google's sign-in is off there is no button to send her to.
          youtubeOn
          ? mine.introNeedsSignInApp
          : `${mine.introOutcome("needs_sign_in", intro.channel.nameKey)} ${own.connectNotOpen}`
        : null;
  return {
    title: own.title,
    // (What an intro video is, is no longer explained, on the website or in the apps: the founder, 27 December 2026. The place stays, empty.)
    about: "",
    form: note === null ? { label: own.linkLabel, hint: own.linkHint, button: mine.save, most: INTRO.linkMax } : null,
    note,
    set: intro.videoKey ? { words: own.isSet, remove: mine.remove } : null,
  };
}

/**
 * What "Add my intro video" opens in place on her own page in the apps (the founder, 29 December 2026): the box and
 * the sentences of the part above, for a host with no video, and "Cancel" (the website's word for the same button).
 */
export async function introInPlaceFor(userId: string, language: Language): Promise<AppIntroInPlace> {
  const part = await introPart(userId, await accountsSaid(language));
  return { form: part.form, note: part.note, cancel: words(language, "notify").cancel };
}

/** Her accounts screen: the list, the slides under it and the part "My intro video", in the asker's language (plans/171, piece 3e). */
async function accountsPart(userId: string, socials: SocialAccount[], now: Date, language: Language): Promise<AppHostingAccounts> {
  const mine = await accountsSaid(language);
  return accountsOf(socials, await videoSlidesFor(userId, now, mine), await introPart(userId, mine), mine, (await ownPhotoState(userId)).photo?.network ?? null, await networksWithPosts(userId));
}

/**
 * A host's social media accounts as the app shows them: the website's list of connected accounts, with the buttons
 * beside each. An account is connected by signing in at its network (plans/106-sign-in-only.md). Where the website
 * has a button that leads there, the app says that this is done on the website for now (part 14b).
 */
/**
 * The one slide "Show my YouTube videos" for one linked account (plans/205-one-videos-slide.md), or null where there
 * is none, as the website draws it (src/lib/profiles/videos-slide.ts says how it stands: on while either of the two
 * is on). `posts`: a host's slide for her new videos as posts on that network (`videoSlidesFor`), or null for someone
 * who does not host and for a network the founder has not switched on.
 */
function videosSlideOf(social: SocialAccount, posts: AppVideosSlide | null, mine: Pick<AccountsSaid, "slide">): AppHostVideosSlide | null {
  if (!posts && !canShowVideos(social)) return null;
  const name = isNetwork(social.network) ? NETWORKS[social.network].label : social.network;
  const booked = saidYes(social);
  return {
    label: mine.slide(name),
    on: Boolean(posts?.on) || booked,
    channel: social.providerAccountId ?? "",
    // No line stands under it (the founder, 1 January 2027): the slide itself says on or off.
    failing: posts?.failing ?? null,
  };
}

function accountsOf(socials: SocialAccount[], videoSlides: Map<string, AppVideosSlide>, introVideo: AppHostingIntro, mine: AccountsSaid, /** The network her profile photo came from, or null. */ photoFrom: string | null, /** The networks she has stored posts from. */ hasPosts: Set<string>): AppHostingAccounts {
  const said = mine.accounts;
  const label = (social: SocialAccount) => (isNetwork(social.network) ? NETWORKS[social.network].label : social.network);
  const introApp = say(said.introApp, { app: APP_NAME }, mine.language);
  const tiktokOn = tiktokSignInOn();
  const instagramOn = instagramSignInOn();
  const youtubeOn = youtubeSignInOn();
  // With two or more accounts, she can pick which one is her heading (plans/62-stand-in-hosts.md, "Heading choice").
  // (A YouTube channel whose name is not shown cannot be the heading: plans/136-host-intro-video.md, rule 12.)
  const heading = headingChoice(socials.filter(isShownToOthers));
  return {
    title: said.title,
    // One line and no more (the founder, 16 December 2026): where an account is connected, or that none can be
    // just now. The lines that said so once more for each network are gone; the key stays for the apps.
    intro: tiktokOn || instagramOn || youtubeOn ? introApp : said.none,
    elsewhere: [],
    // Only a confirmed account is listed: no other kind is made any more.
    list: socials
      .filter((social) => social.confirmedAt)
      .map((social) => ({
        id: social.id,
        name: `${label(social)}: @${social.nameKey}`,
        lines: [[!isShownToOthers(social) ? said.confirmedNotShown : countsForLive(social) ? said.confirmed : said.confirmedByHand]],
        code: null,
        ready: null,
        remove: mine.unlink,
        ask: mine.unlinkAsk(label(social)),
        // As the website's box: her photo and her posts are named only where unlinking really takes them.
        askLines: mine.unlinkLines(label(social), { found: isShownToOthers(social), photo: photoFrom === social.network, posts: hasPosts.has(social.network) }),
        // One whole sentence for a screen reader, with the account as the row names it.
        removeSays: mine.unlinkSays(`${label(social)}: @${social.nameKey}`),
        heading: heading?.current === social.id ? said.isHeading : null,
        asHeading: heading?.others.includes(social.id) ? said.asHeading : null,
        // One slide since plans/205-one-videos-slide.md: her new videos as posts (plans/103, part 3, for a network the
        // founder switched on) and her newest videos for the hosts SHE books (plans/166, rule 4). The old key stays, empty.
        videos: null,
        hostVideos: videosSlideOf(social, videoSlides.get(social.network) ?? null, mine),
      })),
    introVideo,
    // ("Connecting another account of the same network replaces the old one." is no longer said, on the website
    // or in the apps: the founder, 27 December 2026. The places stay, empty, for installed copies.)
    hint: "",
    // For an app from before plans/106-sign-in-only.md (see the type): no network to choose and no letter to type.
    add: { network: say(said.onWebsiteOnly, { app: APP_NAME }, mine.language), networks: [], name: "", nameMost: 0, hint: "", button: said.title },
  };
}

/** Whether this person has a host profile: asked before the steps that need one. */
export async function hasProfile(userId: string): Promise<boolean> {
  const [profile] = await db.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
  return Boolean(profile);
}

const text = (value: unknown): string | null => (typeof value === "string" ? value : null);

/**
 * What the app sent for a profile, checked as the website's own form checks it before it sends
 * (a required field, a length, the handle as typed), and before anything is tidied. Gives back
 * the fields for the shared functions, or the sentence to show.
 */
export function profileFieldsFrom(sent: Record<string, unknown>, applying: boolean, language: Language = ENGLISH): { problem: string } | { displayName: string; about: string; price: unknown; /** The money of her price, sent only by an app that drew the choice (plans/182, part 4). */ priceCurrency?: string; languages: string[]; sellerKind: string; handle: string; country: string; agreements: Shown | null } {
  // What is refused here is said in the asker's language (the area "host-profile-refusals", plans/171, piece 3d).
  const refusals = words(language, "host-profile-refusals");
  const displayName = text(sent.displayName);
  // A value of the wrong kind is refused, never read as empty: a malformed change must not wipe what is saved.
  if ((sent.about !== undefined && typeof sent.about !== "string") || !Array.isArray(sent.languages) || !sent.languages.every((one) => typeof one === "string")) return { problem: refusals.somethingMissing };
  const about = text(sent.about) ?? "";
  // Her name is asked only of someone applying (plans/204-one-display-name.md): "My host profile" has no name field.
  if (applying && (displayName === null || displayName.length < NAME_MIN || displayName.length > NAME_MAX)) return { problem: say(refusals.nameLength, { min: NAME_MIN, max: NAME_MAX }, language) };
  if (about.length > ABOUT_MAX) return { problem: say(refusals.aboutLength, { max: ABOUT_MAX }, language) };
  if (sent.priceCurrency !== undefined && typeof sent.priceCurrency !== "string") return { problem: refusals.somethingMissing };
  const handle = text(sent.handle) ?? "";
  if (applying && !new RegExp(`^[A-Za-z0-9_]{${HANDLE_MIN},${HANDLE_MAX}}$`).test(handle)) return { problem: refusals.handleAsTyped };
  const languages = sent.languages as string[];
  return {
    displayName: displayName ?? "",
    about,
    price: typeof sent.price === "string" || typeof sent.price === "number" ? sent.price : "",
    // Only what an app that drew the choice sent: without it her price stays in the money it is in.
    ...(typeof sent.priceCurrency === "string" ? { priceCurrency: sent.priceCurrency } : {}),
    languages,
    // Always sent on, also when missing: the shared function then says that it must be chosen. (An older form of
    // the website may leave it out; the app's never may.)
    sellerKind: text(sent.sellerKind) ?? "",
    handle,
    country: text(sent.country) ?? "",
    // The Host Agreement as the app showed it; nothing when its box was not ticked, whatever else was sent.
    agreements: sent.agreed === true ? shownFrom(sent.agreements) : null,
  };
}
