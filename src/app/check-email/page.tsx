import type { Metadata } from "next";
import Link from "next/link";
import { ResendConfirmationForm } from "@/components/auth-forms";
import { bookingWayOf } from "@/components/booking-way";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { SitePage } from "@/components/site-page";
import { StartSteps } from "@/components/start-steps";
import { leadsToHosting } from "@/lib/profiles/become-words";
import { threeStepsSaid } from "@/lib/profiles/three-steps";
import { warm } from "@/components/warm-ui";
import { returnPath } from "@/lib/safe-next";
import { getSignedIn } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "sign-in").checkTitle };
}

export default async function CheckEmailPage(props: PageProps<"/check-email">) {
  // Kept so that "send it again" and "back to log in" still lead to the page the person was heading for.
  const next = returnPath((await props.searchParams).next) ?? "/";
  const language = await viewerLanguage();
  const said = words(language, "sign-in");
  const way = words(language, "on-the-way");
  const hostName = (await bookingWayOf(next))?.hostName ?? null;
  // The three large steps, for someone on her way to hosting. (Not for someone who is signed in with a confirmed email
  // and opens this page again: her account is made. A look-up that fails never keeps this page from being drawn.)
  const steps = leadsToHosting(next) && !(await getSignedIn().catch(() => null))?.emailVerified;
  return (
    // Someone who pressed "Start" on "Become a host" sees the three large steps here too: her account is not usable before she has pressed the link in the email (plans/180-three-large-steps.md).
    <SitePage bare className={warm.auth} beside={steps ? <StartSteps beside steps={threeStepsSaid(language, null)} label={words(language, "hosting").startTitle} /> : undefined}>
      <h1 className={warm.title}>{said.checkTitle}</h1>
      {/* The link signs the person in and leads on by itself (plans/147-sign-up-to-book.md): where to, is said here. */}
      <p className="mt-4 text-sm">{hostName ? say(way.checkEmailBooking, { host: hostName }, language) : way.checkEmail}</p>
      <p className="mt-2 text-sm opacity-70">{said.slowEmail}</p>

      <h2 className="mt-8 text-lg font-semibold">{said.notArrived}</h2>
      <ResendConfirmationForm next={next} words={said} />

      <p className="mt-8 text-sm">
        <Link href={next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
          {said.backToSignIn}
        </Link>
      </p>
    </SitePage>
  );
}
