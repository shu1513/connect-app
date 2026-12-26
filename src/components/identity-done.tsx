import { APP_ORIGIN } from "@/lib/auth-rules";
import { warm } from "@/components/warm-ui";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";

/**
 * The page Stripe sends someone to who did the identity check from the phone app: the one body of its two fixed
 * addresses (src/app/identity/done/page.tsx, which says why it asks for no sign-in and shows nobody, and
 * src/app/identity/done/stay/page.tsx). The two differ only in the fixed link into the app, which carries nothing:
 * `identity` opens the app's own screen for the check; `stay` opens no screen, so the app stays where the button
 * was pressed and goes on from there (plans/176-two-steps-to-start.md, part 3).
 */
export async function IdentityDone({ to }: { to: "identity" | "stay" }) {
  const language = await viewerLanguage();
  const said = words(language, "id-check").done;
  return (
    <div className={`${warm.root} ${warm.page}`}>
      <main className="mx-auto w-full max-w-xl px-4 py-12">
        <h1 className="text-2xl font-semibold">{said.title}</h1>
        <p className="mt-4 text-sm">{say(said.words, { app: APP_NAME }, language)}</p>
        <p className="mt-6 text-sm">
          {/* A fixed link into the app. It carries nothing. */}
          <a href={`${APP_ORIGIN}${to}`} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
            {say(said.button, { app: APP_NAME }, language)}
          </a>
        </p>
      </main>
    </div>
  );
}
