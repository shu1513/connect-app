import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SitePage } from "@/components/site-page";
import { db, schema } from "@/db";
import { amountRow, strongAmount } from "@/lib/contributions/contribution-page";
import { contributionSaid, refusedSaid } from "@/lib/contributions/contribution-said";
import { ContributionError, kindNotOffered, readAmount } from "@/lib/contributions/rules";
import { whyNotContribute } from "@/lib/contributions/start";
import { agreementBoxSaid, CONTRIBUTION_WORDING_VERSION, summarySentences } from "@/lib/contributions/wording";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { readNotice } from "@/lib/notice";
import { isId } from "@/lib/projects/projects";
import { projectsOnFor } from "@/lib/safety/switches";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { startContributionAction } from "../actions";
import { Linked } from "../drawn";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "contribution").newTitle };
}

export const dynamic = "force-dynamic";

/**
 * The summary before paying (plans/23, "Contributing once", "Contributing monthly"): what the
 * person pays and every sentence they must have read, and for a monthly contribution the box they
 * tick. Opening or reloading this page writes nothing: it only makes the id of a request. The
 * contribution is written when the form is sent.
 *
 * The address names the project, the kind and the amount as the person picked or typed them on
 * the project's page.
 *
 * Every sentence is said in the reader's language (plans/171, part 4, piece 4k), from areas only the website
 * reads: "contribution", what the person agrees to ("contribution-terms"), and what a contribution is refused
 * with ("contribution-refusals").
 */
export default async function NewContributionPage(props: PageProps<"/contributions/new">) {
  const query = await props.searchParams;
  const text = (value: string | string[] | undefined) => (typeof value === "string" ? value.slice(0, 20) : "");
  const projectId = typeof query.project === "string" && isId(query.project) ? query.project.toLowerCase() : "";
  const kind = query.kind === "monthly" ? "monthly" : "once";
  // An amount typed into the box counts before one that was picked.
  const typed = text(query.other).trim() || text(query.amount).trim();
  const user = await requireUser(`/contributions/new?project=${projectId}&kind=${kind}&amount=${encodeURIComponent(typed)}`);
  const notice = readNotice("/contributions/new", query);

  const [found] = projectId
    ? await db
        .select({ project: schema.projects, hostName: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle })
        .from(schema.projects)
        .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.projects.hostId))
        .where(eq(schema.projects.id, projectId))
    : [];
  // While projects are not switched on for this host, nothing of her project is visible: the same "not found" (plans/69, decision 6).
  if (!found || !(await projectsOnFor(found.project.hostId))) notFound();
  const { project, hostName, handle } = found;
  const back = `/h/${handle}/project`;
  const language = await viewerLanguage();
  const said = contributionSaid(language);
  const own = said.own;
  const terms = { terms: said.terms, language };

  // Asked here so that a page that cannot lead anywhere says so at once; asked again, under its locks, when the form is sent.
  const cannot = (await whyNotContribute(db, { contributorId: user.id, project })) ?? kindNotOffered(project, kind);
  let amountCents: number | null = null;
  let amountProblem: string | null = null;
  try {
    amountCents = readAmount(typed);
  } catch (error) {
    if (!(error instanceof ContributionError)) throw error;
    amountProblem = typed ? refusalSaid(error, language) : own.pickAmount;
  }

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href={back} className="inline-flex min-h-11 items-center underline underline-offset-2">
          {say(own.backToProject, { project: project.name }, language)}
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">{say(own.contributeTo, { project: project.name }, language)}</h1>
      <p className="mt-1 text-sm opacity-70">{say(own.projectBy, { host: hostName }, language)}</p>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {cannot ? (
        <p className="mt-6 text-sm" data-cannot>
          {refusedSaid(cannot, language)}
        </p>
      ) : amountCents === null ? (
        <p className="mt-6 text-sm" data-amount-problem>
          <Linked
            parts={amountRow(amountProblem ?? own.pickAmount, "project", said)}
            links={{
              page: (text) => (
                <Link href={back} className="underline underline-offset-2">
                  {text}
                </Link>
              ),
            }}
          />
        </p>
      ) : (
        <section className="mt-6 text-sm" data-summary>
          <p className="text-base">
            <strong>{strongAmount({ kind, amountCents }, said)}</strong>
          </p>
          <ul className="mt-3 list-disc space-y-2 ps-5">
            {summarySentences({ kind, amountCents, hostName, projectName: project.name }, terms).map((sentence) => (
              <li key={sentence}>{sentence}</li>
            ))}
          </ul>
          <form action={startContributionAction} className="mt-5">
            <input type="hidden" name="project" value={project.id} />
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="amount" value={typed} />
            {/* Made when this page was drawn: the same press, sent twice, is one contribution. */}
            <input type="hidden" name="request" value={randomUUID()} />
            <input type="hidden" name="wording" value={CONTRIBUTION_WORDING_VERSION} />
            {kind === "monthly" && (
              <label className="flex items-start gap-2">
                <input type="checkbox" name="agreed" required className="mt-1" />
                <span>{agreementBoxSaid(amountCents, terms)}</span>
              </label>
            )}
            <button type="submit" className="mt-4 rounded bg-blue-600 px-4 py-2 font-medium text-white">
              {said.shared.toCardStep}
            </button>
            <p className="mt-2 opacity-70">{said.terms.cardNext}</p>
          </form>
        </section>
      )}
    </SitePage>
  );
}
