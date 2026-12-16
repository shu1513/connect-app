import type { Metadata } from "next";
import { APP_ORIGIN } from "@/lib/auth-rules";
import { warm } from "@/components/warm-ui";
import { APP_NAME } from "@/lib/home/app-name";

export const metadata: Metadata = { title: `Back to ${APP_NAME}`, robots: { index: false, follow: false } };

/**
 * Where someone ends who signed in at TikTok from the phone app to use their TikTok picture as
 * their photo (plans/129-customers-connect-accounts.md, part 2). It opens in the phone's browser
 * sheet, where nobody, or somebody else, may be signed in to the website. So this page asks for no
 * sign-in and can do no harm: it reads nothing from its address, knows nobody, shows no result
 * and changes nothing. What became of the photo is read by the app, from the server, for the
 * person signed in to the app.
 *
 * It has no top bar on purpose: the bar would show whoever the browser knows, who need not be
 * the person in the app.
 */
export default function PhotoDonePage() {
  return (
    <div className={`${warm.root} ${warm.page}`}>
      <main className="mx-auto w-full max-w-xl px-4 py-12">
        <h1 className="text-2xl font-semibold">Thank you</h1>
        <p className="mt-4 text-sm">{`Return to the ${APP_NAME} app. You can close this page.`}</p>
        <p className="mt-6 text-sm">
          {/* A fixed link into the app's own photo screen. It carries nothing. */}
          <a href={`${APP_ORIGIN}photo`} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
            {`Return to the ${APP_NAME} app`}
          </a>
        </p>
      </main>
    </div>
  );
}
