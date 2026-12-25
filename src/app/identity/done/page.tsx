import type { Metadata } from "next";
import { APP_ORIGIN } from "@/lib/auth-rules";
import { warm } from "@/components/warm-ui";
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
export default async function IdentityDonePage() {
  const language = await viewerLanguage();
  const said = words(language, "id-check").done;
  return (
    <div className={`${warm.root} ${warm.page}`}>
      <main className="mx-auto w-full max-w-xl px-4 py-12">
        <h1 className="text-2xl font-semibold">{said.title}</h1>
        <p className="mt-4 text-sm">{say(said.words, { app: APP_NAME }, language)}</p>
        <p className="mt-6 text-sm">
          {/* A fixed link into the app's own screen for the check. It carries nothing. */}
          <a href={`${APP_ORIGIN}identity`} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
            {say(said.button, { app: APP_NAME }, language)}
          </a>
        </p>
      </main>
    </div>
  );
}
