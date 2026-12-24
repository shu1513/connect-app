import type { Metadata } from "next";
import Link from "next/link";
import { ResendConfirmationForm } from "@/components/auth-forms";
import { bookingWayOf } from "@/components/booking-way";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { returnPath } from "@/lib/safe-next";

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
  return (
    <SitePage bare className={warm.auth}>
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
