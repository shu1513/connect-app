import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { LEGAL_LINKS } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { db, schema } from "@/db";
import { BECOME, BECOME_PATH, BECOME_SIGN_IN, BECOME_STORY, becomeButton, becomeExample, networkNames, type BecomeViewer } from "@/lib/profiles/become-words";
import { BECOME_SHOTS, type BecomeShot } from "@/lib/profiles/become-shots";
import { hostCountries } from "@/lib/profiles/countries";
import { hostPageAddress, siteAddress } from "@/lib/profiles/host-page";
import { instagramSignInOn } from "@/lib/profiles/instagram";
import { PREVIEW_SIZE } from "@/lib/profiles/preview-words";
import { tiktokSignInOn } from "@/lib/profiles/tiktok";
import { youtubeSignInOn } from "@/lib/profiles/youtube";
import { sixCountriesOpen } from "@/lib/safety/switches";
import { getSignedIn } from "@/lib/session";

/** The card a chat app makes from this page's address (plans/108, "When the link is pasted into a message"). */
export function generateMetadata(): Metadata {
  // Full addresses on the site's public address: a bare path would be sent out with "localhost" in front.
  const address = `${siteAddress()}${BECOME_PATH}`;
  const picture = `${address}/preview`;
  return {
    title: BECOME.title,
    description: BECOME.cardLine,
    openGraph: { title: BECOME.cardTitle, description: BECOME.cardLine, url: address, siteName: "Connect", type: "website", images: [{ url: picture, ...PREVIEW_SIZE, alt: `${BECOME.cardPicture}. Connect.` }] },
    twitter: { card: "summary_large_image", title: BECOME.cardTitle, description: BECOME.cardLine, images: [picture] },
  };
}

const DARK = "bg-[#1c1917] text-white hover:bg-[#44403c]";

/** A real screen of Connect, cut to the part that matters, in a phone-shaped frame. The files are made by scripts/become-a-host-pictures.ts. */
function Shot({ shot }: { shot: BecomeShot }) {
  return (
    <figure className="mx-auto w-full max-w-[340px]">
      <div className="overflow-hidden rounded-[26px] border-[6px] border-[#1c1917] bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small saved picture; nothing to resize on the way */}
        <img src={`/become-a-host/${shot.file}`} width={shot.width} height={shot.height} alt={shot.alt} loading="lazy" decoding="async" className="block h-auto w-full" />
      </div>
      <figcaption className="mt-2 text-center text-xs text-[#78716c]">{BECOME.exampleScreen}</figcaption>
    </figure>
  );
}

/** The call, drawn: two video boxes with a letter each. No photo of a person, real or invented (plans/108, "The pictures"). */
function CallDrawing() {
  const { host, follower } = BECOME_STORY;
  return (
    <figure className="mx-auto w-full max-w-[340px]">
      <div
        role="img"
        aria-label={`A video call between ${host} and ${follower}. ${follower} fills the screen, ${host} is in a small box in the corner, above them is the clock "${BECOME.drawnTimeLeft}", and under them is the button "End call now".`}
        className="overflow-hidden rounded-[26px] border-[6px] border-[#1c1917] bg-[#292524]"
      >
        <div aria-hidden="true" className="relative flex aspect-[3/4] flex-col items-center justify-center">
          <div className="flex size-24 items-center justify-center rounded-full bg-[#fdba74] text-4xl font-bold text-[#7c2d12]">{follower[0]}</div>
          <p className="mt-3 text-sm text-white/80">{follower}</p>
          <span className="absolute top-3 left-3 rounded-full bg-black/40 px-3 py-1 text-xs text-white/90">{BECOME.drawnTimeLeft}</span>
          <div className="absolute top-3 right-3 flex h-24 w-[72px] flex-col items-center justify-center rounded-xl bg-[#44403c]">
            <div className="flex size-10 items-center justify-center rounded-full bg-[#c2410c] text-lg font-bold text-white">{host[0]}</div>
            <p className="mt-1 text-[11px] text-white/80">You</p>
          </div>
          <div className="absolute inset-x-0 bottom-4 flex justify-center">
            <span className="rounded-full bg-[#dc2626] px-5 py-2 text-sm font-semibold text-white">End call now</span>
          </div>
        </div>
      </div>
      <figcaption className="mt-2 text-center text-xs text-[#78716c]">{BECOME.drawing}</figcaption>
    </figure>
  );
}

/** Maya's link as plain letters: it stays sharp on a small phone, and it cannot be pressed, so nobody shares it as her own. */
function ExampleLink() {
  const link = hostPageAddress(BECOME_STORY.handle).replace(/^https?:\/\//, "");
  return (
    <div className="mx-auto mt-3 w-full max-w-[340px] rounded-2xl border border-[#e7e5e4] bg-white p-4 text-left" data-example-link>
      <p className="text-xs font-semibold tracking-wide text-[#78716c] uppercase">{BECOME.exampleLink}</p>
      <p className="mt-1 text-[17px] font-semibold break-all text-[#9a3412]">{link}</p>
      <p className="mt-3 flex flex-wrap gap-1.5 text-xs text-[#57534e]">
        {BECOME.shareTo.map((name) => (
          <span key={name} className="rounded-full border border-[#e7e5e4] px-2.5 py-1">
            {name}
          </span>
        ))}
      </p>
    </div>
  );
}

export default async function BecomeAHostPage() {
  const person = await getSignedIn();
  // Who is looking. Someone whose address is not confirmed yet is a visitor here: the button takes them through sign-up or sign-in.
  let viewer: BecomeViewer = "visitor";
  if (person && !person.closed && person.emailVerified) {
    const [profile] = await db.select({ status: schema.hostProfiles.status }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, person.id));
    // A declined or suspended profile is changed by staff only: she is sent to Hosting, which says so, and is not told to continue.
    viewer = !profile ? "member" : profile.status === "approved" ? "live" : profile.status === "pending" ? "started" : "stopped";
  }
  const networks = { instagram: instagramSignInOn(), tiktok: tiktokSignInOn(), youtube: youtubeSignInOn() };
  // While no network can be connected, no new host's page can go live: the page says so before anyone gives an email address.
  const canConnect = networks.instagram || networks.tiktok || networks.youtube;
  const names = networkNames(networks);
  const button = becomeButton(viewer, canConnect);
  const notYet = !canConnect && viewer !== "live" && viewer !== "stopped";
  // What happens after the button: only for someone who has not begun a host profile.
  const after = viewer === "visitor" ? BECOME.after(names) : viewer === "member" ? BECOME.afterMember(names) : null;
  const example = becomeExample();
  const countries = hostCountries(await sixCountriesOpen());
  const focus = warm.focus;
  const big = `inline-flex min-h-12 items-center justify-center rounded-full px-7 py-3 text-[17px] font-semibold ${DARK} ${focus}`;
  const footerLink = `inline-flex min-h-11 min-w-11 items-center justify-center underline underline-offset-2 hover:text-[#9a3412] ${focus}`;
  const pictures = [
    [<Shot key="page" shot={BECOME_SHOTS.page} />, <ExampleLink key="link" />],
    [<Shot key="week" shot={BECOME_SHOTS.week} />, <Shot key="request" shot={BECOME_SHOTS.request} />],
    [<CallDrawing key="call" />],
    [<Shot key="earnings" shot={BECOME_SHOTS.earnings} />],
  ];

  return (
    <div className={warm.root} data-become-a-host={viewer}>
      {/* The bar stays at the top: a heading jumped to, or a link reached with the Tab key, must stop below it, not under it. */}
      <style>{"html { scroll-padding-top: 76px; }"}</style>
      {/* The bar stays in view while the page scrolls, so a button is always within reach (plans/108, "The button that stays in view"). No script. */}
      <header data-site-header="become" className="sticky top-0 z-10 border-b border-[#e7e5e4] bg-[#fffbf7]/95 backdrop-blur">
        {/* The narrowest phones (320 wide) get smaller letters and less air, so that the three things fit on one line. */}
        <div className="mx-auto flex max-w-[1040px] items-center justify-between gap-2 px-3 py-2 min-[360px]:gap-3 min-[360px]:px-4 sm:px-6 sm:py-3">
          <Link href="/" className={`inline-flex min-h-11 items-center text-[19px] font-extrabold min-[360px]:text-[22px] ${focus}`}>
            Connect
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1.5 text-[13px] min-[360px]:gap-3 min-[360px]:text-[15px] sm:gap-5">
            {viewer === "visitor" && (
              <Link href={BECOME_SIGN_IN} className={`inline-flex min-h-11 min-w-11 items-center justify-center whitespace-nowrap text-[#44403c] hover:underline ${focus}`}>
                {BECOME.signIn}
              </Link>
            )}
            <Link href={button.href} data-become-button="bar" className={`inline-flex min-h-11 items-center rounded-full px-3 py-2.5 font-semibold whitespace-nowrap min-[360px]:px-3.5 sm:px-[18px] ${DARK} ${focus}`}>
              {button.label}
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1040px] px-5 pb-12 sm:px-6">
        <section className="mx-auto max-w-[680px] pt-10 text-center sm:pt-16">
          <h1 className="text-[32px] leading-[1.12] font-extrabold tracking-[-0.02em] sm:text-[48px]">{BECOME.heading}</h1>
          <p className="mx-auto mt-5 max-w-[560px] text-[18px] leading-[1.6] text-[#57534e]">{BECOME.intro}</p>
          <p className="mt-7">
            <Link href={button.href} data-become-button="top" className={big}>
              {button.label}
            </Link>
          </p>
          <p className="mt-3 text-sm text-[#57534e]">{BECOME.free}</p>
          {notYet && (
            <p className="mx-auto mt-3 max-w-[420px] rounded-xl border border-[#fed7aa] bg-[#fff7ed] px-4 py-2.5 text-sm text-[#7c2d12]" data-not-yet>
              {viewer === "started" ? BECOME.notYetStarted : BECOME.notYet}
            </p>
          )}
        </section>

        <section className="mt-14 sm:mt-20" aria-labelledby="how-it-works">
          <h2 id="how-it-works" className="text-center text-[26px] font-extrabold sm:text-[32px]">
            {BECOME.how}
          </h2>
          <ol className="mt-8 space-y-12 sm:space-y-16">
            {BECOME.steps.map((step, index) => (
              <li key={step.title} className="grid items-center gap-6 sm:grid-cols-2 sm:gap-10">
                <div className={`text-center sm:text-left ${index % 2 === 1 ? "sm:order-2" : ""}`}>
                  <p className="mx-auto flex size-9 items-center justify-center rounded-full bg-[#ffedd5] text-base font-bold text-[#9a3412] sm:mx-0">{index + 1}</p>
                  <h3 className="mt-3 text-[22px] font-bold">{step.title}</h3>
                  <p className="mt-2 text-[17px] leading-[1.6] text-[#57534e]">{step.text}</p>
                </div>
                <div className="space-y-4">{pictures[index]}</div>
              </li>
            ))}
          </ol>

          <div className="mx-auto mt-10 max-w-[560px] rounded-2xl border border-[#fed7aa] bg-[#fff7ed] p-5 sm:p-6" data-money-example>
            <h3 className="text-sm font-semibold tracking-wide text-[#9a3412] uppercase">{BECOME.exampleTitle}</h3>
            <p className="mt-2 text-[19px] leading-[1.5] font-semibold">
              A follower books a one-hour call with you and pays {example.paid}. You get {example.host}.
            </p>
            <p className="mt-2 text-[15px] leading-[1.6] text-[#44403c]">{example.fees}</p>
            <p className="mt-2 text-sm leading-[1.6] text-[#57534e]">{example.frame}</p>
            <p className="mt-2 text-sm leading-[1.6] text-[#57534e]">{example.promise}</p>
          </div>
        </section>

        <section className="mt-14 sm:mt-20" aria-labelledby="come-back">
          <h2 id="come-back" className="text-center text-[26px] font-extrabold sm:text-[32px]">
            {BECOME.back}
          </h2>
          <div className="mt-8 grid items-start gap-8 sm:grid-cols-2 sm:gap-10">
            {[
              { words: BECOME.regulars, shot: BECOME_SHOTS.regular },
              { words: BECOME.members, shot: BECOME_SHOTS.membership },
            ].map(({ words, shot }) => (
              <div key={words.title} className="space-y-4">
                <p className="text-center text-[17px] leading-[1.6] text-[#57534e] sm:text-left">
                  <strong className="text-[#1c1917]">{words.title}</strong> {words.text}
                </p>
                <Shot shot={shot} />
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto mt-14 max-w-[680px] sm:mt-20" aria-labelledby="good-to-know">
          <h2 id="good-to-know" className="text-center text-[26px] font-extrabold sm:text-[32px]">
            {BECOME.know}
          </h2>
          <dl className="mt-6 divide-y divide-[#e7e5e4]">
            {BECOME.answers.map((one) => (
              <div key={one.q} className="py-4">
                <dt className="text-[17px] font-bold">{one.q}</dt>
                <dd className="mt-1 text-[16px] leading-[1.6] text-[#57534e]">{one.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mx-auto mt-14 max-w-[680px] sm:mt-20" aria-labelledby="who-can-host">
          <h2 id="who-can-host" className="text-center text-[26px] font-extrabold sm:text-[32px]">
            {BECOME.who}
          </h2>
          <ul className="mt-6 list-disc space-y-2 pl-6 text-[17px] leading-[1.6] text-[#44403c]">
            <li>{BECOME.whoCreator(names)}</li>
            {canConnect && networks.instagram && <li className="list-none text-sm text-[#57534e]">{BECOME.instagramKind}</li>}
            <li>{BECOME.whoAdult}</li>
            <li>
              {BECOME.whoCountry}
              {/* The same list the sign-up form offers today, each country by its name (plans/108). Opens in place, with no script. */}
              <details className="mt-1 text-[15px]" data-countries>
                <summary className={`inline-flex min-h-11 cursor-pointer items-center font-semibold text-[#9a3412] underline underline-offset-2 ${focus}`}>{BECOME.seeCountries}</summary>
                <p className="mt-1 text-[#57534e]">{countries.map((country) => country.name).join(", ")}.</p>
              </details>
            </li>
            <li>{BECOME.whoId}</li>
            <li>{BECOME.whoBank}</li>
          </ul>
        </section>

        <section className="mx-auto mt-14 max-w-[680px] text-center sm:mt-20" aria-labelledby="ready">
          <h2 id="ready" className="text-[26px] font-extrabold sm:text-[32px]">
            {BECOME.ready}
          </h2>
          <p className="mt-6">
            <Link href={button.href} data-become-button="end" className={big}>
              {button.label}
            </Link>
          </p>
          {notYet ? (
            <p className="mx-auto mt-4 max-w-[420px] rounded-xl border border-[#fed7aa] bg-[#fff7ed] px-4 py-2.5 text-sm text-[#7c2d12]" data-not-yet>
              {viewer === "started" ? BECOME.notYetStarted : BECOME.notYet}
            </p>
          ) : (
            after && <p className="mx-auto mt-4 max-w-[520px] text-[15px] leading-[1.6] text-[#57534e]">{after}</p>
          )}
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1040px] flex-wrap justify-center gap-x-5 px-6 pt-6 pb-12 text-sm text-[#57534e]">
        {LEGAL_LINKS.map((link) => (
          <Link key={link.href} href={link.href} className={footerLink}>
            {link.words}
          </Link>
        ))}
      </footer>
    </div>
  );
}
