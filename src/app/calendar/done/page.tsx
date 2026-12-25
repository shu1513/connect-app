import type { Metadata } from "next";
import { APP_ORIGIN } from "@/lib/auth-rules";
import { warm } from "@/components/warm-ui";
import { APP_NAME } from "@/lib/home/app-name";

export const metadata: Metadata = { title: `Back to ${APP_NAME}`, robots: { index: false, follow: false } };

/**
 * Where someone ends who went to Google from the phone app to connect their Google Calendar
 * (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md; decision 7 of the plan's overview). It
 * opens in the phone's browser sheet, where nobody, or somebody else, may be signed in to the website. So, like
 * the page a photo's sign-in ends on (src/app/photo/done), it asks for no sign-in and can do no harm: it reads
 * nothing from its address, knows nobody, shows no result and changes nothing. What became of the try is read by
 * the app, from the server, for the person signed in to the app.
 *
 * It has no top bar on purpose: the bar would show whoever the browser knows, who need not be the person in the app.
 */
export default function CalendarDonePage() {
  return (
    <div className={`${warm.root} ${warm.page}`}>
      {/* This page says its few sentences in English only, so it says so and is laid out from the left in every language
          (plans/171-the-app-in-your-language/06-arabic-from-the-right.md, rule 2). */}
      <main dir="ltr" lang="en" className="mx-auto w-full max-w-xl px-4 py-12">
        <h1 className="text-2xl font-semibold">Thank you</h1>
        <p className="mt-4 text-sm">{`Return to the ${APP_NAME} app. You can close this page.`}</p>
        <p className="mt-6 text-sm">
          {/* A fixed link into the app's own Account screen. It carries nothing. */}
          <a href={`${APP_ORIGIN}account`} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
            {`Return to the ${APP_NAME} app`}
          </a>
        </p>
      </main>
    </div>
  );
}
