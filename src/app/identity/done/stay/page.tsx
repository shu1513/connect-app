import type { Metadata } from "next";
import { IdentityDone } from "@/components/identity-done";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";

export async function generateMetadata(): Promise<Metadata> {
  const language = await viewerLanguage();
  return { title: say(words(language, "id-check").done.tab, { app: APP_NAME }, language), robots: { index: false, follow: false } };
}

/**
 * Where Stripe sends someone who started the identity check with the phone app's one button for the ID check and
 * the payout set-up together (plans/176-two-steps-to-start.md, part 3). The same page as /identity/done, for anyone and
 * about nobody; only its fixed link differs: it opens no screen of the app, so the app stays on the screen the
 * button was pressed on and can open Stripe's payout form next.
 */
export default function IdentityDoneStayPage() {
  return <IdentityDone to="stay" />;
}
