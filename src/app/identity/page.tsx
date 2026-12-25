import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { shownValue } from "@/legal/accept";
import { LegalText } from "@/legal/legal-text";
import { parse } from "@/legal/parse";
import { currentVersion, linkFor, textOf, versionHref } from "@/legal/registry";
import { DOCUMENTS } from "@/legal/versions";
import { directionOf } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { readNotice } from "@/lib/notice";
import { returnPath } from "@/lib/safe-next";
import { identityState, IDENTITY_TRIES, refreshIdentity } from "@/lib/safety/identity";
import { idCheckTitle } from "@/lib/safety/identity-said";
import { agreeSaid, noTriesSaid, noticeTitleSaid, refusalWords, startButton, triesSaid } from "@/lib/safety/identity-words";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { startIdentity } from "./actions";
import { SitePage } from "@/components/site-page";

export async function generateMetadata(): Promise<Metadata> {
  return { title: idCheckTitle(await viewerLanguage()) };
}

/**
 * "Confirm who I am": the identity check. Needed to host, before a first free call, and by
 * hosts who only take people who have passed it; anyone may also do it by choice.
 */
export default async function IdentityPage(props: PageProps<"/identity">) {
  const query = await props.searchParams;
  // The page the person was on (a booking they had started), to go back to once the check is passed.
  const next = returnPath(query.next);
  const user = await requireUser(next ? `/identity?next=${encodeURIComponent(next)}` : undefined);
  // In the reader's language (plans/171, piece 3g). A host and a customer read the same page.
  const language = await viewerLanguage();
  const said = words(language, "id-check");
  // What the person agrees to: an area of its own (`ID_CHECK_TERMS`).
  const terms = words(language, "id-check-terms");
  // What a step had to say travels here in the address, already in the reader's language (./actions.ts, ./return/page.tsx).
  const notice = readNotice("/identity", query);
  let state = await identityState(user.id);
  if (!state.passed && (state.pending || state.triesLeft < IDENTITY_TRIES)) state = await refreshIdentity(user.id).catch(() => state);
  // A result of "under 18" pauses the account, and this page may be the one that just read it (`user.paused` was
  // read before). A paused person is shown why, not "Start the check".
  const [now] = await db.select({ pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, user.id));
  if (now?.pausedAt) redirect("/paused");
  // The Identity Check Notice in effect, shown in full above the button: pressing the button agrees to it (plans/46, decision 9).
  const notice1 = currentVersion("identity-check-notice", new Date());
  const noticeBlocks = parse(textOf("identity-check-notice", notice1.version) ?? "", linkFor).blocks;
  // The notice is a legal document: its name and its text stay English.
  const noticeName = DOCUMENTS["identity-check-notice"].title;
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
        <>
          <p className="mt-4 text-sm text-green-700">{said.passed}</p>
          {next && (
            <p className="mt-4 text-sm">
              <Link href={next} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
                {said.goOnWhere}
              </Link>
            </p>
          )}
        </>
      ) : (
        <>
          {refused && (
            <p role="status" className="mt-4 rounded border border-red-600 p-3 text-sm" data-id-refused={state.refused}>
              {refused}
            </p>
          )}
          <p className="mt-4 text-sm">{said.what}</p>
          {state.pending && <p className="mt-3 text-sm">{said.pendingReload}</p>}
          {state.triesLeft === 0 ? (
            <p className="mt-3 text-sm">{noTriesSaid(said, language)}</p>
          ) : (
            <form action={startIdentity} className="mt-4">
              {next && <input type="hidden" name="next" value={next} />}
              <input type="hidden" name="shown" value={shownValue([{ name: "identity-check-notice", version: notice1.version }])} />
              <section aria-label={noticeName} className="max-h-80 overflow-y-auto rounded border border-neutral-400 p-3" data-identity-notice={notice1.version}>
                <p className="text-sm font-bold">
                  {noticeTitleSaid(said, noticeName, notice1.draft, language)}{" "}
                  <Link href={versionHref("identity-check-notice", notice1.version)} target="_blank" className="font-normal underline underline-offset-2">
                    {said.noticeOpen}
                  </Link>
                </p>
                <LegalText blocks={noticeBlocks} />
              </section>
              <label className="mt-3 flex items-start gap-2 text-sm" data-identity-own>
                <input type="checkbox" name="own" required className="mt-1" />
                <span>{terms.own}</span>
              </label>
              <p className="mt-3 text-sm">
                {agreeSaid(terms, language)}
              </p>
              <button type="submit" className="mt-3 rounded bg-blue-600 px-4 py-2 font-medium text-white">
                {startButton(terms, state.pending)}
              </button>
              <span className="ms-3 text-sm opacity-70">
                {triesSaid(said, state.triesLeft, language)}
              </span>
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
