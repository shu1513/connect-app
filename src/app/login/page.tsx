import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { googleSignInConfigured } from "@/lib/auth";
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

function errorText(code: string): string {
  if (code === "account_not_linked") {
    return 'This email address already has an account that was never confirmed. Use "Forgot password" to make it yours, then sign in.';
  }
  if (code === "email_not_verified") {
    return "Google says the email address of that account has not been confirmed. Confirm it with Google first, or sign up with a password.";
  }
  return "Signing in with Google did not work. Please try again.";
}

export default async function LoginPage(props: PageProps<"/login">) {
  const person = await getSignedIn();
  // Only someone who can get further is sent on. Anyone else stays here, so they can never be bounced back and forth.
  const { notice, error, next: nextParam } = await props.searchParams;
  const next = safeNext(nextParam);
  if (person && !person.closed && person.emailVerified) redirect(next);
  const message = typeof error === "string" ? errorText(error) : typeof notice === "string" ? NOTICES[notice] : undefined;

  return (
    <SitePage bare className={warm.auth}>
      <h1 className={warm.title}>Sign in</h1>
      {message && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {message}
        </p>
      )}
      {/* Inside Instagram's or TikTok's own browser a note stands in the Google button's place (plans/73-google-in-app-browsers.md). */}
      <LoginForm google={googleSignInConfigured} inApp={inAppBrowser((await headers()).get("user-agent"))} next={next} />
    </SitePage>
  );
}
