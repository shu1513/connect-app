import type { Metadata } from "next";
import { APP_ORIGIN } from "@/lib/auth-rules";
import { PAYOUT_WORDS } from "@/lib/payments/payout-words";
import { warm } from "@/components/warm-ui";
import { APP_NAME } from "@/lib/home/app-name";

export const metadata: Metadata = { title: `Back to ${APP_NAME}`, robots: { index: false, follow: false } };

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
 */
export default function PayoutsDonePage() {
  return (
    <div className={`${warm.root} ${warm.page}`}>
      <main className="mx-auto w-full max-w-xl px-4 py-12">
        <h1 className="text-2xl font-semibold">{PAYOUT_WORDS.backTitle}</h1>
        <p className="mt-4 text-sm">{PAYOUT_WORDS.back}</p>
        <p className="mt-6 text-sm">
          {/* A fixed link into the app's own screen for the payout account. It carries nothing. */}
          <a href={`${APP_ORIGIN}hosting/payouts`} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
            {PAYOUT_WORDS.backButton}
          </a>
        </p>
      </main>
    </div>
  );
}
