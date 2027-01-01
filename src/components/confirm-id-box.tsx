import Link from "next/link";
import { startIdentity } from "@/app/identity/actions";
import { holdsIdentityNotice, shownValue } from "@/legal/accept";
import { STRIPE_ID_HELP } from "@/lib/home/id-check-words";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { idAgreement } from "@/lib/profiles/accept-needs";
import type { IdBoxStand } from "@/lib/safety/identity-rules";
import { idCheckTitle } from "@/lib/safety/identity-said";
import { words } from "@/words/areas";
import { IdWaiting } from "./id-waiting";
import { Marked } from "./marked";
import { warm } from "./warm-ui";

/**
 * What stands in the place of the form for a request while the person must confirm their ID first
 * (plans/200-confirm-id-where-you-book.md, rule 5; the founder, 31 December 2026): under a chosen time on a host's
 * page, in the box of a call right now, and on the page of a kept time or of a member's booking. No title.
 *
 *  - "start": two sentences (the host's rule, and what to do), the button "Verify who I am", which opens Stripe's
 *    check at once, and the small line about the Identity Check Notice for someone who has not agreed to it yet.
 *    Pressing the button is the agreement, as on the page "Verify who I am" (plans/176, part 4).
 *  - "checking": Stripe is looking at their check. The two lines of the waiting screen; the box looks again by itself.
 *  - "see": there is something to read first (why the last check did not go through, the tries left). The button
 *    is a link to the page "Verify who I am", which says it.
 *
 * `reason`: "host", she only takes calls from people with a confirmed ID; "free", the call costs nothing, so the
 * first sentence is left out. `next`: the page and the place on it to come back to.
 */
export async function ConfirmIdBox({ userId, reason, hostName, next, stand }: { userId: string; reason: "free" | "host"; hostName: string; next: string; stand: IdBoxStand }) {
  const language = await viewerLanguage();
  const said = words(language, "id-check");
  if (stand === "checking") return <IdWaiting said={{ verifying: said.verifying, how: said.verifyingHow, long: said.verifyingLong }} />;
  const rule = reason === "host" ? say(words(language, "host-page").verifiedOnly, { name: hostName }, language) : null;
  const what = (
    <Marked
      sentence={said.what}
      marks={{
        stripe: (label) => (
          <a href={STRIPE_ID_HELP} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            {label}
          </a>
        ),
      }}
    />
  );
  if (stand === "see") {
    return (
      <div data-id-box="see">
        <p>{rule ?? what}</p>
        <p className="mt-4">
          <Link href={`/identity?next=${encodeURIComponent(next)}`} className={`${warm.button} ${warm.reserve} w-full justify-center`}>
            {idCheckTitle(language)}
          </Link>
        </p>
      </div>
    );
  }
  // The Identity Check Notice in effect. Someone who has agreed to it already reads no line about it.
  const agreement = idAgreement(language);
  const noticeAgreed = await holdsIdentityNotice(userId, new Date());
  return (
    <div data-id-box="start">
      <p>
        {rule} {what}
      </p>
      <form action={startIdentity} className="mt-4">
        <input type="hidden" name="next" value={next} />
        {/* Whose box this is: pressed from a tab left open after someone else signed in, it starts nothing. */}
        <input type="hidden" name="owner" value={userId} />
        {/* The form names the notice only where its line is drawn: a press agrees to nothing the box did not show. */}
        {!noticeAgreed && <input type="hidden" name="shown" value={shownValue([{ name: agreement.name, version: agreement.version }])} />}
        <button type="submit" className={`${warm.button} ${warm.reserve} w-full justify-center`}>
          {idCheckTitle(language)}
        </button>
        {!noticeAgreed && (
          <p className="mt-2 text-xs opacity-70" data-id-agree={agreement.version}>
            <Marked
              sentence={agreement.line}
              marks={{
                notice: (label) => (
                  <Link href={agreement.href} target="_blank" className="underline underline-offset-2">
                    {label}
                  </Link>
                ),
              }}
            />
          </p>
        )}
      </form>
    </div>
  );
}

/** The green line above the form for a request (`ID_CHECK_WORDS.confirmed`), for someone who has just come back from the check (rule 6). The caller shows it only to a person the server sees as passed. */
export async function IdConfirmedLine() {
  return (
    <p className="mb-2 text-sm text-green-700" role="status" data-id-confirmed>
      {words(await viewerLanguage(), "id-check").confirmed}
    </p>
  );
}
