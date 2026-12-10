import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth-forms";
import { SitePage } from "@/components/site-page";
import { safeNext } from "@/lib/safe-next";
import { warm } from "@/components/warm-ui";

export const metadata: Metadata = { title: "Forgot password" };

/** The page the person was on their way to is carried along (plans/108): through the emailed link, the new password and the sign-in after it. */
export default async function ForgotPasswordPage(props: PageProps<"/forgot-password">) {
  const next = safeNext((await props.searchParams).next);
  return (
    <SitePage bare className={warm.auth}>
      <h1 className={warm.title}>Forgot your password?</h1>
      <p className="mt-2 text-sm opacity-70">Enter your email address and we will send you a link to choose a new one.</p>
      <ForgotPasswordForm next={next} />
      <p className="mt-6 text-sm">
        <Link href={next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
          Back to sign in
        </Link>
      </p>
    </SitePage>
  );
}
