import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { shownValue } from "@/legal/accept";
import { holdsIdentityNotice } from "@/legal/accept";
import { idAgreement } from "@/lib/profiles/accept-needs";
import { STRIPE_ID_HELP } from "@/lib/home/id-check-words";
import { directionOf } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { readNotice } from "@/lib/notice";
import { pathBeforeCheck } from "@/lib/safe-next";
import { idPageState, IDENTITY_TRIES, refreshIdentity } from "@/lib/safety/identity";
import { withConfirmedMark } from "@/lib/safety/identity-rules";
import { idCheckTitle } from "@/lib/safety/identity-said";
import { noTriesSaid, refusalWords, triesSaid } from "@/lib/safety/identity-words";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { startIdentity } from "./actions";
import { Marked } from "@/components/marked";
import { SitePage } from "@/components/site-page";

export async function generateMetadata(): Promise<Metadata> {
  return { title: idCheckTitle(await viewerLanguage()) };
}

/**
 * "Verify who I am": the identity check. Needed to host, before a first free call, and by
 * hosts who only take people who have passed it; anyone may also do it by choice.
 *
 * A short page (plans/176-two-steps-to-start.md, part 4; the founder, 25 December 2026): its title, one sentence,
 * the button with one small line under it, and the tries left once one is used. The Identity Check Notice is a link in that line,
 * no longer shown in full, and no box is ticked: pressing the button is the agreement. A host reaches Stripe's
 * check straight from her Hosting page or from a request, and a customer from the box where they ask for a call
 * (plans/200-confirm-id-where-you-book.md). This page is what the Account page's link opens, and where a result
 * that is not a plain yes is said: why the last check did not go through, how many tries are left, an ID that is
 * refused. While Stripe is looking at a check the waiting screen stands in its place (./wait/page.tsx).
 */
export default async function IdentityPage(props: PageProps<"/identity">) {
  const query = await props.searchParams;
  // The page the person was on (a booking they had started), to go back to once the check is passed.
  const next = pathBeforeCheck(query.next);
  const user = await requireUser(next ? `/identity?next=${encodeURIComponent(next)}` : undefined);
  // In the reader's language (plans/171, piece 3g). A host and a customer read the same page.
  const language = await viewerLanguage();
  const said = words(language, "id-check");
  // What a step had to say travels here in the address, already in the reader's language (./actions.ts, ./return/page.tsx).
  const notice = readNotice("/identity", query);
  // (`idPageState`: for a host who is asked to do the check again, the page shows it once more: plans/179, part 2.)
  let state = await idPageState(user.id);
  // (`open`: a check of theirs can still change at Stripe, also one that was only just sent in, plans/200, rule 1.)
  if (!state.passed && (state.open || state.triesLeft < IDENTITY_TRIES)) state = await refreshIdentity(user.id).catch(() => state);
  // A result of "under 18" pauses the account, and this page may be the one that just read it (`user.paused` was
  // read before). A paused person is shown why, not "Start the check".
  const [now] = await db.select({ pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, user.id));
  if (now?.pausedAt) redirect("/paused");
  // While Stripe is looking at a check, the waiting screen is the page (plans/200, rules 7 and 8): no button ever
  // stands beside a check that is running.
  // (Not for someone who has passed: a second check of theirs that is still running changes nothing for them.)
  if (!state.passed && state.checking) redirect(`/identity/wait${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  // Someone who has passed and was on their way somewhere goes back there at once (decision 5): no "Continue where I was".
  if (state.passed && next) redirect(withConfirmedMark(next));
  // The Identity Check Notice in effect, linked in the small line under the button: pressing the button agrees to it (plans/46, decision 9).
  const agreement = idAgreement(language);
  // Someone who has agreed to it already reads no line: a host did with the Host Agreement, anyone else at an earlier press.
  const noticeAgreed = await holdsIdentityNotice(user.id, new Date());
  const refused = refusalWords(said, state.refused, language);

  // An arrow follows the reading: "back" points to the right in a language written from the right (plans/171-the-app-in-your-language/06-arabic-from-the-right.md, rule 3).
  const backArrow = directionOf(language) === "rtl" ? "→" : "←";

  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <p className="text-sm">
        <Link href={next ?? "/account"} className="inline-flex min-h-11 items-center underline underline-offset-2">
          {backArrow} {next ? said.backWhere : words(language, "frame").account}
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">{idCheckTitle(language)}</h1>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}
      {state.passed ? (
        <p className="mt-4 text-sm text-green-700">{said.passed}</p>
      ) : (
        <>
          {refused && (
            <p role="status" className="mt-4 rounded border border-red-600 p-3 text-sm" data-id-refused={state.refused}>
              {refused}
            </p>
          )}
          {/* The newest check Stripe ran did not go through: why, where Stripe says so and the person can do something
              about it (rule 3). Read from Stripe for this page, and kept nowhere. Not beside "no tries left". */}
          {state.failedId && !refused && state.triesLeft > 0 && (
            <p role="status" className="mt-4 rounded border border-red-600 p-3 text-sm" data-id-why={state.why ?? "none"}>
              {state.why ? said.why[state.why] : said.backNotThrough}
            </p>
          )}
          <p className="mt-4 text-sm" data-id-what>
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
          </p>
          {state.triesLeft === 0 ? (
            <p className="mt-3 text-sm">{noTriesSaid(said, language, state.ageRefused)}</p>
          ) : (
            <form action={startIdentity} className="mt-4">
              {next && <input type="hidden" name="next" value={next} />}
              {/* The form names the notice only where its line is drawn: a press agrees to nothing the page did not show. */}
              {!noticeAgreed && <input type="hidden" name="shown" value={shownValue([{ name: agreement.name, version: agreement.version }])} />}
              <input type="hidden" name="owner" value={user.id} />
              <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
                {idCheckTitle(language)}
              </button>
              {/* Only once a try is used: someone who comes for the first time reads no count. */}
              {state.triesLeft < IDENTITY_TRIES && (
                <span className="ms-3 text-sm opacity-70" data-id-tries={state.triesLeft}>
                  {triesSaid(said, state.triesLeft, language)}
                </span>
              )}
              {!noticeAgreed && (
                <p className="mt-1 text-xs opacity-70" data-id-agree={agreement.version}>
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
          )}
        </>
      )}
      <p className="mt-6 text-sm opacity-70">
        {said.small}
      </p>
    </SitePage>
  );
}
