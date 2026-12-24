import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/auth-forms";
import { bookingWayOf, ChosenTime } from "@/components/booking-way";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { facebookSignInConfigured, googleSignInConfigured } from "@/lib/auth";
import { inAppBrowser } from "@/lib/in-app-browser";
import { viewerLanguage } from "@/lib/language";
import { leadsToHosting } from "@/lib/profiles/become-words";
import { returnPath } from "@/lib/safe-next";
import { getSignedIn } from "@/lib/session";
import { signUpStep } from "@/lib/welcome";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { words } from "@/words/areas";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "sign-in").signUpTitle };
}

export default async function SignUpPage(props: PageProps<"/signup">) {
  const person = await getSignedIn();
  // The page the person was on their way to, if any: only a path on this site, and short enough to carry.
  const next = returnPath((await props.searchParams).next) ?? "/";
  // Only someone who can get further is sent on. Anyone else stays here, so they can never be bounced back and forth.
  if (person && !person.closed && person.emailVerified) redirect(next);
  // The tick and the documents the form's button accepts, in the versions in effect at this moment (plans/112-sign-up-on-one-page.md).
  const step = { agreements: signUpStep(new Date()).agreements.map(({ name, title, version, href }) => ({ name, title, version, href })) };
  const language = await viewerLanguage();
  const said = words(language, "sign-in");
  // Someone who chose a time on a host's page is told whose call this is, and which time (plans/147-sign-up-to-book.md).
  const way = await bookingWayOf(next);
  return (
    <SitePage bare className={warm.auth}>
      <h1 className={warm.title}>{way ? say(words(language, "on-the-way").signUp, { host: way.hostName }, language) : said.signUpTitle}</h1>
      <ChosenTime way={way} language={language} />
      {/* A creator who came from "Become a host" is told what comes after this form (plans/108). */}
      {leadsToHosting(next) && (
        <p className="mt-2 text-sm opacity-70" data-on-the-way-to-hosting>
          {say(said.hostingNext, { app: APP_NAME }, language)}
        </p>
      )}
      {/* Inside Instagram's or TikTok's own browser there is no Google button, and a note under the form says why (plans/73-google-in-app-browsers.md, plans/147-sign-up-to-book.md). */}
      <SignUpForm ways={{ google: googleSignInConfigured, facebook: facebookSignInConfigured }} inApp={inAppBrowser((await headers()).get("user-agent"))} next={next} step={step} words={said} />
    </SitePage>
  );
}
