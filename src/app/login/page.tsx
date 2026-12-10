import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { facebookSignInConfigured, googleSignInConfigured } from "@/lib/auth";
import { outsideSignInProblem } from "@/lib/facebook-sign-in";
import { inAppBrowser } from "@/lib/in-app-browser";
import { safeNext } from "@/lib/safe-next";
import { getSignedIn } from "@/lib/session";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { DELETE_WORDS } from "@/lib/profiles/delete-words";

export const metadata: Metadata = { title: "Sign in" };

/** Fixed messages only. Text from the address bar is never shown as it is. */
const NOTICES: Record<string, string> = {
  reset: "Your password was changed. Sign in with the new one.",
  link: "That link has expired or was already used. Sign in to get a new one.",
  secured: "Your second step is set up. Sign in with your password and a code from your app.",
  // After a person deleted their own account (plans/45-phone-apps/19).
  deleted: DELETE_WORDS.done,
};

export default async function LoginPage(props: PageProps<"/login">) {
  const person = await getSignedIn();
  // Only someone who can get further is sent on. Anyone else stays here, so they can never be bounced back and forth.
  const { notice, error, via, next: nextParam } = await props.searchParams;
  const next = safeNext(nextParam);
  if (person && !person.closed && person.emailVerified) redirect(next);
  const message = typeof error === "string" ? outsideSignInProblem(error, via) : typeof notice === "string" ? NOTICES[notice] : undefined;

  return (
    <SitePage bare className={warm.auth}>
      <h1 className={warm.title}>Sign in</h1>
      {message && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {message}
        </p>
      )}
      {/* Inside Instagram's or TikTok's own browser a note stands in the Google button's place (plans/73-google-in-app-browsers.md). */}
      <LoginForm ways={{ google: googleSignInConfigured, facebook: facebookSignInConfigured }} inApp={inAppBrowser((await headers()).get("user-agent"))} next={next} />
    </SitePage>
  );
}
