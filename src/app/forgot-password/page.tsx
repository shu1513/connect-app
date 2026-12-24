import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth-forms";
import { SitePage } from "@/components/site-page";
import { safeNext } from "@/lib/safe-next";
import { warm } from "@/components/warm-ui";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "sign-in").forgotTab };
}

/** The page the person was on their way to is carried along (plans/108): through the emailed link, the new password and the sign-in after it. */
export default async function ForgotPasswordPage(props: PageProps<"/forgot-password">) {
  const next = safeNext((await props.searchParams).next);
  const said = words(await viewerLanguage(), "sign-in");
  return (
    <SitePage bare className={warm.auth}>
      <h1 className={warm.title}>{said.forgotTitle}</h1>
      <p className="mt-2 text-sm opacity-70">{said.forgotLead}</p>
      <ForgotPasswordForm next={next} words={said} />
      <p className="mt-6 text-sm">
        <Link href={next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
          {said.backToSignIn}
        </Link>
      </p>
    </SitePage>
  );
}
