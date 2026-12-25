import type { Metadata } from "next";
import { and, eq, isNull, or } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { SitePage } from "@/components/site-page";
import { db, schema } from "@/db";
import type { Part } from "@/lib/booking/book-words";
import { viewerLanguage } from "@/lib/language";
import { readNotice } from "@/lib/notice";
import { formatMoney } from "@/lib/payments/access";
import { earningsSentence, fourteenLines, generalSentences, happensNow } from "@/lib/profiles/delete-lines";
import { deleteSaidIn } from "@/lib/profiles/delete-said";
import { hasPassword, whatDeletingDoes } from "@/lib/profiles/deleting";
import { switches } from "@/lib/safety/switches";
import { getSignedIn } from "@/lib/session";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { words } from "@/words/areas";
import { deleteAccountAction } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "delete-account").title };
}
// Made on request, never while the site is built: the page reads the founder's switch before anything else, and a build has no database.
export const dynamic = "force-dynamic";

const HERE = "/account/delete";

/** A sentence given in parts, as the browser draws it: a moment is written in the viewer's own time zone. */
function Parts({ parts }: { parts: Part[] }) {
  return <>{parts.map((part, at) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={at} iso={part.time} /> : <strong key={at}>{part.bold}</strong>))}</>;
}

/**
 * "Delete my account" (plans/45-phone-apps/19-deleting-your-account.md), at a plain address of
 * its own: the page the app stores' listings link to. It works without the app.
 *
 * Signed out, it says in general words what deleting does, and how to get in. Signed in with a
 * confirmed email address, it shows what will happen to this very account, and the form. That
 * gate is the page's own, and wider than the rest of the site's: someone who has not accepted the
 * newest terms, someone who never finished "18 and terms", and a paused account can all delete.
 *
 * Every sentence is said in the reader's language (plans/171-the-app-in-your-language/04-everything-else.md,
 * piece 4i). Those it shares with the phone app come from one file (delete-words.ts). The three about projects,
 * contributions and tips are an area of their own, "delete-account-web-terms", which this page reads itself and
 * no file of the app's door reads. A refusal arrives in the web address already said in the reader's language
 * (./actions.ts).
 *
 * While the founder's switch is off the page is not there.
 */
export default async function DeleteAccountPage(props: PageProps<"/account/delete">) {
  if (!(await switches()).accountDeletion) notFound();
  const person = await getSignedIn();
  const page = "mx-auto w-full max-w-2xl px-4 py-10";
  const language = await viewerLanguage();
  const { said, member } = deleteSaidIn(language);

  if (!person || person.closed || !person.emailVerified) {
    return (
      <SitePage className={page}>
        <h1 className="text-2xl font-semibold">{said.title}</h1>
        <p className="mt-2">{said.lead}</p>
        <ul className="mt-4 list-disc space-y-2 ps-5 text-sm">
          {[...said.general, ...said.wiped].map((sentence) => (
            <li key={sentence}>{sentence}</li>
          ))}
        </ul>
        <p className="mt-6">
          <Link href={`/login?next=${encodeURIComponent(HERE)}`} className="underline underline-offset-2">
            {said.logIn}
          </Link>
        </p>
        <p className="mt-2 text-sm opacity-70">{said.cannotLogIn(SUPPORT_EMAIL)}</p>
      </SitePage>
    );
  }

  const problem = readNotice(HERE, await props.searchParams);
  const { contributions, projects } = schema;
  const [what, password, [supports], [project], [everHadProject]] = await Promise.all([
    whatDeletingDoes(person.id),
    hasPassword(person.id),
    // Website only: anything the person gives or is given that has not ended, and a host's project that is running.
    db.select({ id: contributions.id }).from(contributions).where(and(or(eq(contributions.hostId, person.id), eq(contributions.contributorId, person.id)), isNull(contributions.endedAt))).limit(1),
    db.select({ id: projects.id }).from(projects).where(and(eq(projects.hostId, person.id), isNull(projects.endedAt))).limit(1),
    // Website only, too: a host who ever had a project reads what becomes of it when her details are removed (part 19c).
    db.select({ id: projects.id }).from(projects).where(eq(projects.hostId, person.id)).limit(1),
  ]);
  const earnings = earningsSentence(what, said, formatMoney);
  // Website only: what names a contribution, a tip or a project (the area "delete-account-web-terms").
  const web = words(language, "delete-account-web-terms");
  const field = "mt-1 w-full rounded border border-neutral-400 bg-transparent px-3 py-2";

  return (
    <SitePage className={page}>
      <h1 className="text-2xl font-semibold">{said.title}</h1>
      <p className="mt-2">{said.lead}</p>

      <ul className="mt-4 list-disc space-y-2 ps-5 text-sm" data-happens-now>
        {happensNow(what, said).map((parts, at) => (
          <li key={at}>
            <Parts parts={parts} />
          </li>
        ))}
        {supports && <li>{web.supportsEnd}</li>}
        {project && <li>{web.projectDown}</li>}
      </ul>

      {fourteenLines(what, said, member).map((one, at) => (
        <p key={at} className="mt-4 rounded border border-neutral-400 p-3 text-sm" data-fourteen>
          <Parts parts={one.words} /> {one.then}
          {one.membershipId && (
            <>
              {" "}
              <Link href={`/memberships/${one.membershipId}`} className="underline underline-offset-2">
                {said.toMembership}
              </Link>
            </>
          )}
        </p>
      ))}

      {earnings && (
        <p className="mt-4 rounded border border-neutral-400 p-3 text-sm" data-earnings>
          {earnings}{" "}
          <Link href="/host" className="underline underline-offset-2">
            {said.toEarnings}
          </Link>
        </p>
      )}

      <ul className="mt-4 list-disc space-y-2 ps-5 text-sm opacity-80">
        {[...generalSentences(what, said), ...said.wiped].map((sentence) => (
          <li key={sentence}>{sentence}</li>
        ))}
        {everHadProject && <li>{web.projectRemoved}</li>}
      </ul>

      {problem && (
        <p role="alert" className="mt-6 text-sm text-red-600">
          {problem}
        </p>
      )}

      {password ? (
        // The form names no account: whose account is deleted is the login's to say, on the server.
        <form action={deleteAccountAction} className="mt-6 space-y-4">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="understood" required className="mt-1" />
            <span>{said.tick}</span>
          </label>
          <label className="block text-sm">
            {said.passwordLabel}
            <input dir="ltr" type="password" name="password" required autoComplete="current-password" className={field} />
          </label>
          {person.twoFactorEnabled && (
            <label className="block text-sm">
              {said.codeLabel}
              <input dir="ltr" name="code" required inputMode="numeric" autoComplete="one-time-code" className={field} />
            </label>
          )}
          <button type="submit" className="rounded bg-red-700 px-4 py-2 font-medium text-white">
            {said.button}
          </button>
        </form>
      ) : (
        <p className="mt-6 rounded border border-neutral-400 p-3 text-sm" data-no-password>
          {words(language, "delete-account-refusals").noPassword}
        </p>
      )}

      <p className="mt-6 text-sm">
        <Link href="/account" className="underline underline-offset-2">
          {said.back}
        </Link>
      </p>
    </SitePage>
  );
}
