import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connectInstagram, connectTikTok, connectYouTube } from "@/app/host/actions";
import { AcceptSetup } from "@/components/accept-setup";
import { ShareLink } from "@/components/copy-link";
import { StartPhoto } from "./start-photo";
import { HostIdNeeded } from "@/components/host-id-needed";
import { HoursGrid } from "@/components/hours-grid";
import { SitePage } from "@/components/site-page";
import { StartSteps } from "@/components/start-steps";
import { warm } from "@/components/warm-ui";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { agreementsToAccept } from "@/legal/versions";
import { shownValue } from "@/legal/accept";
import { calendarOf, mayKeepMemberHours, weeklyHoursOf } from "@/lib/booking/calendar";
import { keepWeekFor } from "@/lib/booking/kept-times";
import { ownDaysOf } from "@/lib/booking/own-days";
import { DEFAULT_LENGTHS, readLengths, SHORTEST_NOTICE_MINUTES } from "@/lib/booking/rules";
import { todayIn } from "@/lib/booking/slots";
import { addDays } from "@/lib/home/calendar";
import { needsPayouts, startPlan } from "@/lib/home/hosting-frame-words";
import { hoursGridSaid } from "@/lib/hours-grid-said";
import { viewerLanguage } from "@/lib/language";
import { readNotice, withNotice } from "@/lib/notice";
import { shareLinkSaid } from "@/lib/share-link-said";
import { hourBox, hourOf } from "@/lib/home/hourly-price";
import { examplePriceOf } from "@/lib/payments/fee-parts";
import { feeSaidIn } from "@/lib/payments/fee-said";
import { newPriceField, priceFieldOf } from "@/lib/profiles/price-currency";
import { acceptNeedsOf } from "@/lib/profiles/accept-needs";
import { accountsSaid } from "@/lib/profiles/accounts-said";
import { countryChoicesIn, hostCountries, isHostCountry } from "@/lib/profiles/countries";
import { guessHostCountry, networkCountry } from "@/lib/profiles/country-guess";
import { HANDLE_MAX, HANDLE_MIN } from "@/lib/profiles/handles";
import { hostPageAddress } from "@/lib/profiles/host-page";
import { hostProfileSaidIn } from "@/lib/profiles/host-profile-said";
import { hostPressSentences } from "@/lib/profiles/host-terms-words";
import { AgreementSentence } from "@/components/agreement-sentence";
import { HOST_LANGUAGES, MAX_LANGUAGES } from "@/lib/profiles/languages";
import { ABOUT_MAX, countsForLive, freeHandleFor, NAME_MAX, NAME_MIN, sellerKindOf } from "@/lib/profiles/profiles";
import { isNetwork, NETWORKS } from "@/lib/profiles/social";
import { backFrom, startAddress, startScreen } from "@/lib/profiles/start-screens";
import { startStandOf } from "@/lib/profiles/start-stand";
import { threeStepsSaid } from "@/lib/profiles/three-steps";
import { sixCountriesOpen } from "@/lib/safety/switches";
import { idCheckTitle } from "@/lib/safety/identity-said";
import { requireActiveUser } from "@/lib/session";
import { timeZones } from "@/lib/time-zones";
import { waitNumbersOf } from "@/lib/waits/numbers";
import { words } from "@/words/areas";
import { ForgetStartDraft, ProfileScreens } from "./profile-screens";
import { ZoneForm } from "./zone-form";

// The page's name is the name of "Getting started", which these screens are (a sentence stands once).
export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "hosting").startTitle };
}

/**
 * Steps 2 and 3 of starting out, on small screens of their own (plans/181-steps-on-their-own-pages.md): where
 * "Start" on "Become a host" and the link in the confirmation email lead. The three large steps stand at the left
 * (above, on a phone), and one card holds the screen she is on: "Set up my profile" and "My price" (one form),
 * "My available hours", "Connect and verify my accounts", "My page is ready:", then "Verify who I am and set up payouts".
 *
 * Which screen is worked out from what she has done (src/lib/profiles/start-screens.ts), read afresh every time
 * the page is made. Whoever these screens cannot help is sent to the Hosting page, which says what is the matter;
 * so is a host who has finished.
 *
 * Nothing on these screens explains a rule (the founder's standing rule), and nothing of the Hosting page's other
 * parts stands here: her photo, her rules, her members stay there.
 */
export default async function StartPage(props: PageProps<"/start">) {
  // A paused account starts nothing: it is sent to the page about the pause, as by every step here.
  const user = await requireActiveUser("/start");
  const query = await props.searchParams;
  const { profile, accounts, facts, networks } = await startStandOf(user, { askStripe: true });
  const screen = startScreen(facts, typeof query.at === "string" ? query.at : undefined);
  // (What a step had to say goes along: a sign-in that finished the last thing still open says so on the Hosting page.)
  const notice = readNotice("/start", query);
  if (screen === "hosting") redirect(notice ? withNotice("/host", notice) : "/host");

  const language = await viewerLanguage();
  const said = words(language, "hosting");
  const mine = hostProfileSaidIn(language);
  const goOn = words(language, "sign-in").goOn;
  const backWord = words(language, "app").back;
  // The three large steps (plans/180-three-large-steps.md), from the same plan as "Getting started" on the Hosting page.
  const steps = threeStepsSaid(language, startPlan(facts, said.steps), needsPayouts(facts));
  const back = backFrom(screen, facts);
  // The screen she has not done yet: where "Continue" leads on a screen she came back to.
  const onward = startScreen(facts);

  // `centred`: only "My page is ready:", whose heading stands over the one thing it announces.
  const top = (title: string, centred = false) => (
    <>
      {back && (
        <p className="text-sm">
          <Link href={startAddress(back)} className={warm.startBack} data-start-back={back}>
            ‹ {backWord}
          </Link>
        </p>
      )}
      <h1 className={centred ? `${warm.title} text-center` : warm.title} data-start-screen={screen}>
        {title}
      </h1>
    </>
  );
  const status = notice && (
    <p role="status" className="mb-4 text-sm" data-start-notice>
      {notice}
    </p>
  );
  /** "Continue" on a screen she came back to, or whose step is done already: on to the one she has not done yet. */
  const onwardTo = (to: string) => (
    <Link href={to} className={`${warm.button} mt-6 flex w-full items-center justify-center`} data-start-continue={screen}>
      {goOn}
    </Link>
  );
  const onwardLink = onwardTo("/start");
  // What ends step 2 leads to "My page is ready:", which shows the screen she has not done yet while her page is not public.
  const toLive = startAddress("live");

  let card: React.ReactNode;
  if (screen === "profile" || screen === "price") {
    const sixOpen = await sixCountriesOpen();
    const terms = words(language, "host-terms");
    // The Host Agreement in effect, as the form shows and sends it (plans/46, part 1). No box is ticked for it
    // (the founder, 26 December 2026): one line right above the button names the button and the document, with
    // the document's name a link to exactly the version shown.
    const agreements = agreementsToAccept("hosting", new Date());
    // Someone who connected an account as a customer, for their photo: a host's accounts are public, and the form
    // says so before she applies (plans/129-customers-connect-accounts.md; the Privacy Policy promises it).
    const connectedBefore = !profile && accounts.some(countsForLive);
    const ownLanguage = HOST_LANGUAGES.some((one) => one.code === language) ? [language] : [];
    // The money of her price (plans/182, part 4): a host there is has hers; someone who applies gets the money of
    // the country she picks, where the founder opened it. Nobody is asked.
    const fees = feeSaidIn(language);
    const field = profile ? priceFieldOf(profile) : null;
    const fresh = profile ? null : await newPriceField(hostCountries(sixOpen));
    // A form that came back because its price was in another money than her country's names that country
    // (actions.ts, `createFromStart`): it is picked, in place of the guess, and the price field starts empty.
    const sentBack = !profile && typeof query.country === "string" && isHostCountry(query.country, sixOpen) ? query.country : null;
    const guessed = profile ? "" : (sentBack ?? guessHostCountry({ timeZone: user.timeZone, network: networkCountry(await headers()), sixOpen }) ?? "");
    const money = {
      byCountry: field ? {} : fresh!.byCountry,
      labels: mine.priceLabels,
      box: mine.priceBox,
      limits: field ? field.limits : fresh!.limits,
      feeLines: fees.countryLinesOwnMoney(),
    };
    // Her call lengths (plans/198-call-lengths-on-my-price.md): 15, 30 and 60 minutes to begin with; a host who came
    // back here with "Back" sees the ones she saved, and so does someone whose form was refused after her lengths
    // were written. (Read only: her calendar is made where something is written.)
    const hours = words(language, "hours");
    const [ownCalendar] = await db.select({ lengths: schema.hostCalendars.lengths }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, user.id));
    const savedLengths = ownCalendar ? readLengths(ownCalendar.lengths) : [];
    const lengths = (savedLengths.length > 0 ? savedLengths : DEFAULT_LENGTHS).map(String);
    const start = profile
      ? { displayName: profile.displayName, handle: profile.handle, about: profile.about ?? "", languages: [...profile.languages], price: hourBox(profile.pricePer15Cents), priceCurrency: field!.currency, country: profile.country, sellerKind: sellerKindOf(profile) ?? "", lengths }
      : {
          displayName: user.name,
          // An address made from her name that nobody has at this moment; she can type her own over it.
          handle: (await freeHandleFor(user.name)) ?? "",
          about: "",
          // The language she reads the app in is ticked to begin with; she sees it named, and can change it.
          languages: ownLanguage,
          // (80 US dollars per hour, or about as much in a round number of her own money: 800 kronor, 2,000 koruna. plans/189; per hour since plans/194.)
          price: sentBack ? "" : String(hourOf(examplePriceOf(fresh!.byCountry[guessed] ?? "usd")) / 100),
          // The money of her own country, where it has one.
          priceCurrency: fresh!.byCountry[guessed] ?? "usd",
          // Her own country first, as far as it can be guessed from her time zone or her network (profiles/country-guess.ts).
          country: guessed,
          sellerKind: "",
          lengths,
        };
    card = (
      <>
        {status}
        <ProfileScreens
          said={{
            profileTitle: said.three.page,
            priceTitle: said.screens.price,
            name: mine.said.name,
            address: said.screens.address,
            addressFree: mine.said.addressFree,
            addressTaken: mine.said.addressTaken,
            about: mine.about(ABOUT_MAX),
            languages: mine.said.languages,
            languagesChoose: mine.languagesChoose,
            countryAsk: mine.said.countryAsk,
            countryChoose: mine.said.countryChoose,
            sellerQuestion: terms.sellerQuestion,
            sellerPrivate: terms.sellerPrivate,
            sellerBusiness: terms.sellerBusiness,
            sellerAbout: { label: terms.sellerAbout, lines: [terms.sellerAboutRule], close: words(language, "home-calendar").close },
            lengths: { lengthsLabel: hours.lengthsLabel, lengthsMinutes: hours.lengthsMinutes, lengthsMinutesWord: hours.lengthsMinutesWord, addLength: hours.addLength, removeLength: hours.removeLength },
            goOn,
            back: backWord,
            wentWrong: words(language, "following").wentWrong,
          }}
          lengthWords={words(language, "lengths")}
          start={start}
          // A form that was refused comes back on the part that has the field to put right, whatever part she was on.
          // (Only then does the address name a part before her profile is made: nobody starts on "My price".)
          part={(profile ? screen : notice !== null && query.at) === "price" ? "price" : "profile"}
          forced={!profile && notice !== null}
          made={Boolean(profile)}
          owner={user.id}
          addressStart={hostPageAddress("").replace(/^https?:\/\//, "")}
          money={money}
          limits={{ nameMin: NAME_MIN, nameMax: NAME_MAX, aboutMax: ABOUT_MAX, handleMin: HANDLE_MIN, handleMax: HANDLE_MAX, languagesMost: MAX_LANGUAGES }}
          languageList={HOST_LANGUAGES.map(({ code, name }) => ({ code, name }))}
          countries={countryChoicesIn(hostCountries(sixOpen), mine.language)}
          countryFees={fees.countryNotes(sixOpen)}
          feeLines={fees.countryLines()}
        >
          {!profile && (
            <>
              {connectedBefore && (
                <p className="text-sm" data-apply-connected>
                  {said.applyConnected}
                </p>
              )}
              <input type="hidden" name="shown" value={shownValue(agreements)} />
              <p className="text-sm" data-host-agree>
                <AgreementSentence sentences={hostPressSentences(terms)} button={goOn} agreements={agreements} language={language} />
              </p>
            </>
          )}
        </ProfileScreens>
      </>
    );
  } else if (screen === "account") {
    const accountsMine = await accountsSaid(language);
    const connected = accounts.filter((account) => account.confirmedAt);
    const buttons = [
      { network: "instagram", on: networks.instagram, action: connectInstagram },
      { network: "youtube", on: networks.youtube, action: connectYouTube },
      { network: "tiktok", on: networks.tiktok, action: connectTikTok },
    ] as const;
    card = (
      <>
        {top(said.screens.account)}
        {/* One short line: what connecting is for (the founder, 27 December 2026). */}
        <p className="mt-2 text-sm" data-account-why>
          {said.screens.accountWhy}
        </p>
        {status && <div className="mt-4">{status}</div>}
        {connected.length > 0 && (
          <ul className="mt-4 space-y-1 text-sm" data-start-accounts>
            {connected.map((account) => (
              <li key={account.id} data-account={account.network}>
                {isNetwork(account.network) ? NETWORKS[account.network].label : account.network}: @{account.nameKey}
              </li>
            ))}
          </ul>
        )}
        {/* Her photo, only once she has connected an account (the founder, 27 December 2026). */}
        {facts.proven && <StartPhoto userId={user.id} name={profile?.displayName ?? user.name} changeLabel={said.screens.changePhoto} />}
        <div className="mt-6 space-y-3">
          {buttons
            .filter((button) => button.on)
            .map((button) => (
              <form key={button.network} action={button.action}>
                {/* The sign-in is told that it was started here, so that it comes back here (src/lib/profiles/start-back.ts). */}
                <input type="hidden" name="from" value="start" />
                <input type="hidden" name="owner" value={user.id} />
                <button type="submit" className={`${warm.startChoice} w-full`} data-connect={button.network}>
                  {accountsMine.connect(NETWORKS[button.network].label)}
                </button>
                {/* Nothing stands under a button (the founder, 28 December 2026: the line about Instagram's Creator or Business
                    accounts "seems oddly placed" here). A sign-in Meta shared no account in comes back here and says so. */}
              </form>
            ))}
        </div>
        {facts.proven && onwardTo(toLive)}
      </>
    );
  } else if (screen === "live" && profile) {
    // The end of step 2: her page is public. Its address, which is the link to it (in a tab of its own, so these
    // screens stay where they are; the founder, 28 December 2026, in place of a button "Look at my page"), the same
    // "Share my link" her Hosting page has, and the way on to step 3.
    // The heading ends in a colon and the address answers it: both in the middle, the address in the blue everyone
    // reads as "press me" (the founder, 29 December 2026; every other link of the app is black on an orange line).
    const address = hostPageAddress(profile.handle);
    card = (
      <>
        {top(said.screens.live, true)}
        {status && <div className="mt-4">{status}</div>}
        {/* (To copy it there is "Share my link": a press on the address opens her page.) */}
        <p className="mt-2 text-center" dir="ltr">
          <a href={address} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center font-semibold break-all text-[#2563eb] underline decoration-[#2563eb] underline-offset-4" data-live-address>
            {address.replace(/^https?:\/\//, "")}
          </a>
        </p>
        <div className="mt-4 space-y-3">
          <div className={warm.startShare} data-live-share>
            <ShareLink address={address} said={await shareLinkSaid()} />
          </div>
        </div>
        {onwardLink}
      </>
    );
  } else if (screen === "hours") {
    const calendar = await calendarOf(user.id, user.timeZone);
    const now = new Date();
    const hours = await weeklyHoursOf(user.id);
    const today = todayIn(calendar.timeZone, now);
    const ownDays = await ownDaysOf(db, user.id);
    const keepWeek = await keepWeekFor(user.id, now);
    const gridSaid = await hoursGridSaid();
    card = (
      <>
        {top(said.screens.hours)}
        {status && <div className="mt-4">{status}</div>}
        <div className="mt-4">
          <ZoneForm zones={timeZones()} saved={calendar.timeZone} owner={user.id} words={words(language, "zones")} label={said.screens.zone} save={words(language, "following").save} />
        </div>
        <HoursGrid
          // The calendar's own button reads "Continue" here: saving her hours is what leads on.
          said={{ ...gridSaid, words: { ...gridSaid.words, save: goOn as typeof gridSaid.words.save } }}
          owner={user.id}
          timeZone={calendar.timeZone}
          today={today}
          weekly={hours.map((h) => ({ id: h.id, weekday: h.weekday, startMinute: h.startMinute, endMinute: h.endMinute, membersOnly: h.membersOnly }))}
          dates={ownDays.filter((date) => date.day >= addDays(today, -7))}
          // As on the hours page: a host who comes back here later may have hours for members, and people waiting for an opening.
          forMembers={await mayKeepMemberHours(user.id)}
          startMembers={false}
          waiting={await waitNumbersOf(user.id, calendar.timeZone, now)}
          taken={keepWeek.taken}
          land={false}
          // Saved hours lead on, also when this screen was asked for by its address ("Back", or the Hosting page's link):
          // to "My page is ready:" where her hours were the last thing of step 2, else to the screen she has not done yet.
          then={toLive}
          booking={{ noticeMinutes: Math.max(calendar.noticeMinutes, SHORTEST_NOTICE_MINUTES), horizonWeeks: calendar.horizonWeeks }}
        />
        {/* With hours saved, the way on is a plain "Continue": nothing has to be changed to go on, and it leads where a
            save leads. (While she has changed something, the calendar's own "Continue", which saves it, is the only
            one: warm-ui.css.) */}
        {facts.hasHours && onward !== "hours" && onwardTo(toLive)}
      </>
    );
  } else {
    // "Verify who I am and set up payouts": the one button of plans/176, part 3, or the line about a check that is
    // under way or has no tries left.
    const needs = await acceptNeedsOf(user.id);
    card = (
      <>
        {/* The third step's own name: "Verify who I am" alone for a host who needs no payout account. */}
        {top(needsPayouts(facts) ? said.three.accept : idCheckTitle(language))}
        {status && <div className="mt-4">{status}</div>}
        {/* The button as wide as the card and its agreement line in the middle (warm-ui.css, `startAccept`). */}
        <div className={`mt-6 space-y-3 ${warm.startAccept}`} data-start-accept>
          {needs.idStand !== "passed" && needs.idStand !== "to_do" && <HostIdNeeded stand={needs.idStand} line="toUse" next="/start" />}
          <AcceptSetup needs={needs} from="start" owner={user.id} />
        </div>
        <Link href="/host" className={warm.startPlain} data-start-later>
          {said.screens.later}
        </Link>
      </>
    );
  }

  return (
    <SitePage bare className={screen === "hours" ? `${warm.auth} ${warm.startWide}` : warm.auth} beside={<StartSteps beside steps={steps} label={said.startTitle} />}>
      {profile && <ForgetStartDraft owner={user.id} />}
      {card}
    </SitePage>
  );
}
