import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { LanguageLink } from "@/components/language-link";
import { anyLanguageOpen, LEGAL_LINKS } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { afterSaid, BECOME_CARD, BECOME_PATH, BECOME_SIGN_IN, BECOME_STORY, becomeAnswers, becomeAnswersByCountry, becomeButton, countriesLine, whoCreator, type BecomeViewer } from "@/lib/profiles/become-words";
import { BECOME_CALL_PICTURE, BECOME_SHOTS, type BecomeShot } from "@/lib/profiles/become-shots";
import { ownCurrencyOf } from "@/lib/payments/pay-way";
import { HOME_COUNTRY, hostCountries, hostCountryName } from "@/lib/profiles/countries";
import { guessHostCountry, networkCountry } from "@/lib/profiles/country-guess";
import { siteAddress } from "@/lib/profiles/host-page";
import { instagramSignInOn } from "@/lib/profiles/instagram";
import { PREVIEW_SIZE } from "@/lib/profiles/preview-words";
import { tiktokSignInOn } from "@/lib/profiles/tiktok";
import { youtubeSignInOn } from "@/lib/profiles/youtube";
import { ownCurrencyOn, sixCountriesOpen } from "@/lib/safety/switches";
import { getSignedIn } from "@/lib/session";
import { APP_NAME } from "@/lib/home/app-name";
import { dayOf } from "@/lib/home/rules";
import { say } from "@/lib/home/say";
import { ENGLISH } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { ByCountry } from "./by-country";
import { RequestDates, WeekDates } from "./picture-dates";

/**
 * The card a chat app makes from this page's address (plans/108, "When the link is pasted into a message"). The
 * card and the line a search engine reads stay English: they name no language (`BECOME_CARD`). Only the name on
 * the browser's tab follows the reader, and it is the front page's own word for this page (plans/171, piece 3b).
 */
import { nextStartScreen } from "@/lib/profiles/start-screens";
import { startStandOf } from "@/lib/profiles/start-stand";
export async function generateMetadata(): Promise<Metadata> {
  // Full addresses on the site's public address: a bare path would be sent out with "localhost" in front.
  const address = `${siteAddress()}${BECOME_PATH}`;
  const picture = `${address}/preview`;
  return {
    title: words(await viewerLanguage(), "front").becomeHost,
    description: BECOME_CARD.line,
    openGraph: { title: BECOME_CARD.title, description: BECOME_CARD.line, url: address, siteName: APP_NAME, type: "website", images: [{ url: picture, ...PREVIEW_SIZE, alt: `${BECOME_CARD.picture}. ${APP_NAME}.` }] },
    twitter: { card: "summary_large_image", title: BECOME_CARD.title, description: BECOME_CARD.line, images: [picture] },
  };
}

/** The page's one button is green (the founder, 26 December 2026; it was black): the green of "Accept" in the app. White on it reads at 5 to 1. */
const GREEN = "bg-[#15803d] text-white hover:bg-[#166534]";

/**
 * A real screen of Connect, cut to the part that matters, in a phone-shaped frame. The files are made by scripts/become-a-host-pictures.ts.
 *
 * The picture is a screen in English, and what is read aloud for it (`shot.alt`) says what that picture shows, with
 * its hours, amounts and buttons as they are drawn there: it stays English with the picture. No line stands under
 * a picture (the founder, 25 December 2026).
 *
 * `children`: what the page writes over the picture: its days, which follow the reader's today (picture-dates.tsx).
 */
function Shot({ shot, children }: { shot: BecomeShot; children?: ReactNode }) {
  return (
    <figure className="mx-auto w-full max-w-[340px]">
      <div className="relative overflow-hidden rounded-[26px] border-[6px] border-[#1c1917] bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small saved picture; nothing to resize on the way */}
        <img src={`${BECOME_PATH}/${shot.file}`} width={shot.width} height={shot.height} alt={shot.alt} loading="lazy" decoding="async" className="block h-auto w-full" />
        {children}
      </div>
    </figure>
  );
}

/**
 * The call, as a picture the founder supplied (12 December 2026; plans/108, "The founder's picture of a call"): two
 * people in a video call, one filling the screen, one in the corner. It is not a screen of
 * Connect. Before it, the call was drawn with two letters.
 */
function CallPicture({ alt }: { /** What is read aloud for the picture, in the reader's language. */ alt: string }) {
  const { file, width, height } = BECOME_CALL_PICTURE;
  return (
    <figure className="mx-auto w-full max-w-[340px]">
      <div className="overflow-hidden rounded-[26px] border-[6px] border-[#1c1917] bg-[#292524]">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small saved picture; nothing to resize on the way */}
        <img
          src={`${BECOME_PATH}/${file}`}
          width={width}
          height={height}
          alt={alt}
          loading="lazy"
          decoding="async"
          className="block h-auto w-full"
        />
      </div>
    </figure>
  );
}

export default async function BecomeAHostPage() {
  const person = await getSignedIn();
  // Who is looking. Someone whose address is not confirmed yet is a visitor here: the button takes them through sign-up or sign-in.
  let viewer: BecomeViewer = "visitor";
  // A host's own country, once she has a profile: the page then speaks of that one, wherever she happens to be.
  let hasProfile = false;
  let hostCountry: string | null = null;
  // Whether her saved price is in her country's own money. A host in Germany who moved there from the United States
  // keeps a US-dollar price, and reads her fee in US dollars. Nothing for someone with no profile.
  let hostOwnMoney: boolean | null = null;
  if (person && !person.closed && person.emailVerified) {
    // How far she has come, as the screens of `/start` read it (plans/181), from what was last known (Stripe is not asked for this page).
    const { profile, facts } = await startStandOf(person);
    // A declined or suspended profile is changed by staff only: she is sent to Hosting, which says so, and is not told to continue.
    // A page can be live with no hours and no payouts yet: she has not finished, and the button leads her on.
    viewer = !profile ? "member" : profile.status === "approved" ? (nextStartScreen(facts) === "hosting" ? "live" : "started") : profile.status === "pending" ? "started" : "stopped";
    // (Only a country we have a name for. A host in a country taken off our lists reads the United States, and the browser does not guess for her.)
    hasProfile = Boolean(profile);
    hostCountry = profile && hostCountryName(profile.country) !== profile.country ? profile.country : null;
    hostOwnMoney = profile ? profile.priceCurrency === ownCurrencyOf(profile.country) : null;
  }
  // The page in the language of whoever reads it, signed in or not (plans/171, piece 3b), as the front page asks it.
  const language = await viewerLanguage();
  const said = words(language, "become");
  const frame = words(language, "frame");
  const networks = { instagram: instagramSignInOn(), tiktok: tiktokSignInOn(), youtube: youtubeSignInOn() };
  const canConnect = networks.instagram || networks.tiktok || networks.youtube;
  const button = becomeButton(viewer, said);
  // What happens after the button: only for someone who has not begun a host profile, and only while a network can be connected.
  const after = afterSaid(said, viewer, networks, language);
  const sixOpen = await sixCountriesOpen();
  const countries = hostCountries(sixOpen);
  // Three things on the page are not the same in every country: what it costs, when the money comes, and whose name
  // stands first among the countries (the founder, 28 December 2026). For a host they are her country's. For anyone
  // else the browser picks by the time zone of the device (by-country.tsx), from the sentences for every country on
  // the list; what is written here is the United States, for when no country is known.
  // (In the money of the country where its hosts price in it, while the founder's switch for that is open: plans/189.)
  const ownMoney = await ownCurrencyOn();
  const answers = becomeAnswers(said, language, hostCountry ?? HOME_COUNTRY, hostOwnMoney ?? ownMoney);
  const elsewhere = hasProfile ? [] : countries.filter((country) => country.code !== HOME_COUNTRY);
  const byCountry = becomeAnswersByCountry(said, language, elsewhere, ownMoney);
  const list = words(language, "host-card").list;
  const rows = Object.fromEntries(elsewhere.map((country) => [country.code, countriesLine(said, list, countries, language, country.code)]));
  const guess = hasProfile ? "" : (guessHostCountry({ timeZone: person?.timeZone ?? null, network: networkCountry(await headers()), sixOpen }) ?? "");
  const languageChoice = language !== ENGLISH || (await anyLanguageOpen());
  const focus = warm.focus;
  const big = `inline-flex min-h-12 items-center justify-center rounded-full px-7 py-3 text-[17px] font-semibold ${GREEN} ${focus}`;
  const footerLink = `inline-flex min-h-11 min-w-11 items-center justify-center underline underline-offset-2 hover:text-[#9a3412] ${focus}`;
  // The pictures' days begin on the reader's own today, in their own time zone. The server can only guess both: a signed-in person's time zone, otherwise Maya's. The browser then puts its own in.
  const zone = person?.timeZone ?? "America/New_York";
  const today = dayOf(new Date(), zone);
  // The zone's short name ("EST") is written here, once: the browser may write the same zone another way.
  const zoneName = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "short" }).formatToParts(new Date()).find((part) => part.type === "timeZoneName")?.value ?? "";
  // One picture beside each step, in the steps' order. Two pictures in one step made the words beside them stand under a tall empty space.
  const pictures = [
    <Shot key="week" shot={BECOME_SHOTS.week}>
      <WeekDates today={today} />
    </Shot>,
    <Shot key="request" shot={BECOME_SHOTS.request}>
      <RequestDates today={today} zoneName={zoneName} />
    </Shot>,
    <CallPicture key="call" alt={say(said.callPicture, { host: BECOME_STORY.host, follower: BECOME_STORY.follower }, language)} />,
    <Shot key="earnings" shot={BECOME_SHOTS.earnings} />,
  ];

  return (
    <div className={warm.root} data-become-a-host={viewer}>
      {/* The bar stays at the top: a heading jumped to, or a link reached with the Tab key, must stop below it, not under it. */}
      <style>{"html { scroll-padding-top: 76px; }"}</style>
      {/* The bar stays in view while the page scrolls, so a button is always within reach (plans/108, "The button that stays in view"). No script. */}
      <header data-site-header="become" className="sticky top-0 z-10 border-b border-[#e7e5e4] bg-[#fffbf7]/95 backdrop-blur">
        {/* The narrowest phones (320 wide) get smaller letters and less air, so that the three things fit on one line. The name gets smaller with the screen (plans/109). */}
        <div className="mx-auto flex max-w-[1040px] items-center justify-between gap-2 px-3 py-2 min-[360px]:gap-3 min-[360px]:px-4 sm:px-6 sm:py-3">
          <Link href="/" className={`inline-flex min-h-11 items-center text-[length:clamp(15px,4.8vw,22px)] font-extrabold whitespace-nowrap ${focus}`}>
            {APP_NAME}
          </Link>
          <nav aria-label={frame.mainNav} className="flex items-center gap-1.5 text-[13px] min-[360px]:gap-3 min-[360px]:text-[15px] sm:gap-5">
            {viewer === "visitor" && (
              <Link href={BECOME_SIGN_IN} className={`inline-flex min-h-11 min-w-11 items-center justify-center whitespace-nowrap text-[#44403c] hover:underline ${focus}`}>
                {words(language, "sign-in").signIn}
              </Link>
            )}
            <Link href={button.href} data-become-button="bar" className={`inline-flex min-h-11 items-center rounded-full px-3 py-2.5 font-semibold whitespace-nowrap min-[360px]:px-3.5 sm:px-[18px] ${GREEN} ${focus}`}>
              {button.label}
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1040px] px-5 pb-12 sm:px-6">
        <section className="mx-auto max-w-[680px] pt-10 text-center sm:pt-16">
          <h1 className="text-[32px] leading-[1.12] font-extrabold tracking-[-0.02em] sm:text-[48px]">{said.heading}</h1>
          <p className="mx-auto mt-5 max-w-[560px] text-[18px] leading-[1.6] text-[#57534e]">{say(said.intro, { app: APP_NAME }, language)}</p>
          <p className="mt-7">
            <Link href={button.href} data-become-button="top" className={big}>
              {button.label}
            </Link>
          </p>
        </section>

        <section className="mt-14 sm:mt-20" aria-labelledby="how-it-works">
          <h2 id="how-it-works" className="text-center text-[26px] font-extrabold sm:text-[32px]">
            {said.how}
          </h2>
          <ol className="mt-8 space-y-12 sm:space-y-16">
            {said.steps.map((step, index) => (
              <li key={step.title} className="grid items-center gap-6 sm:grid-cols-2 sm:gap-10">
                <div className={`text-center sm:text-start ${index % 2 === 1 ? "sm:order-2" : ""}`}>
                  <p className="mx-auto flex size-9 items-center justify-center rounded-full bg-[#ffedd5] text-base font-bold text-[#9a3412] sm:mx-0">{index + 1}</p>
                  <h3 className="mt-3 text-[22px] font-bold">{step.title}</h3>
                  <p className="mt-2 text-[17px] leading-[1.6] text-[#57534e]">{step.text}</p>
                </div>
                <div>{pictures[index]}</div>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto mt-14 max-w-[680px] sm:mt-20" aria-labelledby="who-can-host">
          <h2 id="who-can-host" className="text-center text-[26px] font-extrabold sm:text-[32px]">
            {said.who}
          </h2>
          <ul className="mt-6 list-disc space-y-2 ps-6 text-[17px] leading-[1.6] text-[#44403c]">
            <li>{whoCreator(said, networks, language)}</li>
            {canConnect && networks.instagram && <li className="list-none text-sm text-[#57534e]">{said.instagramKind}</li>}
            <li>{said.whoAdult}</li>
            <li>
              {said.whoCountry}
              {/* The same countries the sign-up form offers today, each by its name, in plain view with the United States first (the founder, 11 December 2026). */}
              <p className="mt-1 text-[15px] text-[#57534e]" data-countries>
                <ByCountry fallback={countriesLine(said, list, countries, language, hostCountry ?? HOME_COUNTRY)} byCountry={rows} guess={guess} />
              </p>
            </li>
            <li>{said.whoId}</li>
            <li>{said.whoBank}</li>
          </ul>
        </section>

        <section className="mx-auto mt-14 max-w-[680px] text-center sm:mt-20" aria-labelledby="ready">
          <h2 id="ready" className="text-[26px] font-extrabold sm:text-[32px]">
            {said.ready}
          </h2>
          <p className="mt-6">
            <Link href={button.href} data-become-button="end" className={big}>
              {button.label}
            </Link>
          </p>
          {after && <p className="mx-auto mt-4 max-w-[520px] text-[15px] leading-[1.6] text-[#57534e]">{after}</p>}
        </section>

        {/* The questions stand last, each one closed until it is pressed (the founder, 9 December 2026). They open in place, with no script. */}
        <section className="mx-auto mt-14 max-w-[680px] sm:mt-20" aria-labelledby="questions">
          <h2 id="questions" className="text-center text-[26px] font-extrabold sm:text-[32px]">
            {said.know}
          </h2>
          <div className="mt-6 divide-y divide-[#e7e5e4] border-y border-[#e7e5e4]">
            {answers.map((one) => (
              <details key={one.q} className="group" data-question>
                <summary className={`flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-[17px] font-bold [&::-webkit-details-marker]:hidden ${focus}`}>
                  {one.q}
                  <span aria-hidden="true" className="text-xl font-normal text-[#78716c] transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="pb-4 text-[16px] leading-[1.6] text-[#57534e]">{one.by ? <ByCountry fallback={one.a} byCountry={byCountry[one.by]} guess={guess} /> : one.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1040px] flex-wrap justify-center gap-x-5 px-6 pt-6 pb-12 text-sm text-[#57534e]">
        {LEGAL_LINKS.map((link) => (
          <Link key={link.href} href={link.href} className={footerLink}>
            {frame[link.key]}
          </Link>
        ))}
        {/* The way to another language, as in the front page's foot: only while a language is open, or the reader already reads one. */}
        {languageChoice && (
          <Suspense fallback={null}>
            <LanguageLink label={frame.language} className={footerLink} />
          </Suspense>
        )}
      </footer>
    </div>
  );
}
