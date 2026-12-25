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
 * Where Stripe sends someone who did the identity check from the phone app
 * (plans/45-phone-apps/06-asking-for-a-call.md, decision 6). It opens in the phone's browser
 * sheet, where nobody, or somebody else, may be signed in to the website. So this page asks for no
 * sign-in and can do no harm: it reads nothing from its address, knows nobody, shows no result
 * and changes nothing. The result is read by the app, from the server, for the person signed in
 * to the app.
 *
 * It has no top bar on purpose: the bar would show whoever the browser knows, who need not be
 * the person in the app.
 *
 * Its four sentences are said in the language of this browser, as every page's are (plans/171, piece 3g): the
 * one chosen in it, else the phone's own. Nothing of anyone is shown for that.
 */
export default function IdentityDonePage() {
  return <IdentityDone to="identity" />;
}
