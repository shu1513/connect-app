import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { bookingWayOf, ChosenTime } from "@/components/booking-way";
import { say } from "@/lib/home/say";
import type { SignInWords } from "@/lib/home/sign-in-words";
import { viewerLanguage } from "@/lib/language";
import { facebookSignInConfigured, googleSignInConfigured } from "@/lib/auth";
import { outsideSignInProblem } from "@/lib/facebook-sign-in";
import { inAppBrowser } from "@/lib/in-app-browser";
import { safeNext } from "@/lib/safe-next";
import { getSignedIn } from "@/lib/session";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { words } from "@/words/areas";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "sign-in").signInTitle };
}

/** Fixed messages only, by their names in the address. Text from the address bar is never shown as it is. */
const NOTICES: Record<string, keyof SignInWords> = {
  reset: "passwordChanged",
  link: "linkGoneSignIn",
  secured: "secondStepReady",
  // After a person deleted their own account (plans/45-phone-apps/19).
  deleted: "accountDeleted",
};

export default async function LoginPage(props: PageProps<"/login">) {
  const person = await getSignedIn();
  // Only someone who can get further is sent on. Anyone else stays here, so they can never be bounced back and forth.
  const { notice, error, via, next: nextParam } = await props.searchParams;
  const next = safeNext(nextParam);
  if (person && !person.closed && person.emailVerified) redirect(next);
  const language = await viewerLanguage();
  const said = words(language, "sign-in");
  const message = typeof error === "string" ? outsideSignInProblem(error, via, said, language, words(language, "facebook").off) : typeof notice === "string" && Object.hasOwn(NOTICES, notice) ? said[NOTICES[notice]] : undefined;

  // Someone who chose a time on a host's page is told whose call this is, and which time (plans/147-sign-up-to-book.md).
  const way = await bookingWayOf(next);

  return (
    <SitePage bare className={warm.auth}>
      <h1 className={warm.title}>{way ? say(words(language, "on-the-way").signIn, { host: way.hostName }, language) : said.signInTitle}</h1>
      <ChosenTime way={way} language={language} />
      {message && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {message}
        </p>
      )}
      {/* Inside Instagram's or TikTok's own browser there is no Google button, and a note under the form says why (plans/73-google-in-app-browsers.md, plans/147-sign-up-to-book.md). */}
      <LoginForm ways={{ google: googleSignInConfigured, facebook: facebookSignInConfigured }} inApp={inAppBrowser((await headers()).get("user-agent"))} next={next} words={said} />
    </SitePage>
  );
}
