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
 * Where Stripe sends a host who set up their payout account from the phone app
 * (plans/45-phone-apps/14b-outside-pages.md, decision 1): whether they finished, left, or the
 * link ran out. It opens in the phone's browser sheet, where nobody, or somebody else, may be
 * signed in to the website. So this page asks for no sign-in and can do no harm: it reads nothing
 * from its address, knows nobody, shows no result and changes nothing. Where the account stands
 * is read by the app, from the server, for the person signed in to the app.
 *
 * It has no top bar on purpose: the bar would show whoever the browser knows, who need not be
 * the person in the app. (The website's own return page, for a host who started on the website,
 * is `/host/payouts-return`.)
 *
 * Its sentences are said in the language of this browser, as every page's are (plans/171, piece 3h): the one
 * chosen in it, else the phone's own. Nothing of anyone is shown for that. The tab's name, "Thank you" and the
 * button are the words of the page after the identity check (the area "id-check"): a sentence stands once.
 */
export default async function PayoutsDonePage() {
  const language = await viewerLanguage();
  const done = words(language, "id-check").done;
  return (
    <div className={`${warm.root} ${warm.page}`}>
      <main className="mx-auto w-full max-w-xl px-4 py-12">
        <h1 className="text-2xl font-semibold">{done.title}</h1>
        <p className="mt-4 text-sm">{say(words(language, "payouts").back, { app: APP_NAME }, language)}</p>
        <p className="mt-6 text-sm">
          {/* A fixed link into the app's own screen for the payout account. It carries nothing. */}
          <a href={`${APP_ORIGIN}hosting/payouts`} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
            {say(done.button, { app: APP_NAME }, language)}
          </a>
        </p>
      </main>
    </div>
  );
}
