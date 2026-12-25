import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { Marked } from "@/components/marked";
import { Sentence } from "@/components/sentence";
import { SitePage } from "@/components/site-page";
import { db, schema } from "@/db";
import type { Project, ProjectPost } from "@/db/schema";
import { suggestedOf } from "@/lib/contributions/rules";
import { contributorsOf, stateOf } from "@/lib/contributions/views";
import { readNotice } from "@/lib/notice";
import { formatMoney } from "@/lib/payments/access";
import { currentSplit } from "@/lib/payments/actions";
import { hiddenLine, noPostsLine, postFormSaid } from "@/lib/projects/lines";
import { postsOf } from "@/lib/projects/posts";
import { projectsOf, startProblem } from "@/lib/projects/projects";
import { firstLines, PROJECT } from "@/lib/projects/rules";
import { projectSaid, startProblemSaid, type ProjectSaid } from "@/lib/projects/said";
import { publicProfile } from "@/lib/profiles/profiles";
import { projectsOnFor } from "@/lib/safety/switches";
import { requireUser } from "@/lib/session";
import { changeProjectAction, endProjectAction, removePostAction, startProjectAction, writePostAction } from "./actions";
import { letGoAsHostAction, refundAsHostAction, saveSuggestedAction } from "./contribution-actions";
import { PostForm } from "./post-form";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "project").title };
}

const field = "mt-1 w-full rounded border border-neutral-400 bg-transparent px-3 py-2";
const smallButton = "rounded border border-neutral-500 px-3 py-1.5 text-sm";

/**
 * The host's own page for her project (plans/23, "How it works for a host"; plans/24): starting
 * one, its name and description, the diary's posts, and ending it. It reads only; every button
 * posts to an action, and the library decides again.
 *
 * Every form that changes the project carries the id of the project it was drawn for, so a form
 * left open in an old tab can never act on a project she started later.
 *
 * With `?project=<id>` it shows the posts of one of her earlier projects, to remove one: that is
 * the only thing left to do in a project that has ended.
 *
 * Every sentence in the reader's language (plans/171-the-app-in-your-language/04-everything-else.md, piece 4k):
 * the areas "project" and "project-terms", which only the website reads. What a step answered with travels in the
 * address, already said in her language by the step. A project's name, a post's text and a contributor's name are
 * shown as they were typed.
 */
export default async function HostProjectPage(props: PageProps<"/host/project">) {
  const user = await requireUser("/host/project");
  // While projects are not switched on for her, nothing of a project is visible, also to herself (plans/69, choice U).
  if (!(await projectsOnFor(user.id))) notFound();
  const query = await props.searchParams;
  const notice = readNotice("/host/project", query);
  const page = typeof query.page === "string" && /^[1-9]\d{0,3}$/.test(query.page) ? Number(query.page) : 1;

  const all = await projectsOf(user.id);
  const running = all.find((project) => project.status === "running") ?? null;
  const past = all.filter((project) => project.status === "ended");
  // One of her own earlier projects, if the address names one. Anything else in the address is ignored.
  const earlier = typeof query.project === "string" ? (past.find((project) => project.id === query.project) ?? null) : null;
  const [profile] = await db.select({ handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, user.id));
  // Whether anyone else can read the diary is the same question as whether her page is open.
  const open = profile ? Boolean(await publicProfile(profile.handle)) : false;
  const cannotStart = running ? null : await startProblem(user.id);
  const shown = earlier ?? running;
  const { posts, older } = shown ? await postsOf(shown.id, { page, forHost: true }) : { posts: [], older: false };
  const pageLink = (n: number) => {
    const parts = [...(earlier ? [`project=${earlier.id}`] : []), ...(n > 1 ? [`page=${n}`] : [])];
    return parts.length > 0 ? `/host/project?${parts.join("&")}` : "/host/project";
  };
  const mine = await projectSaid();
  const { language, project: said, terms } = mine;
  // Each from the area that wrote it first: "← Hosting" (the yearly statement's), "Save" (the account page's).
  const toHosting = words(language, "statement").back;
  const save = words(language, "account").save;
  const about = say(said.about, { max: PROJECT.descriptionMax }, language);

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href={earlier ? "/host/project" : "/host"} className="inline-flex min-h-11 items-center underline underline-offset-2">
          {earlier ? said.back : toHosting}
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">{said.title}</h1>
      <p className="mt-2 text-sm opacity-70">
        {said.intro}
      </p>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {earlier ? (
        <section className="mt-8" data-earlier>
          <h2 className="text-lg font-semibold">{earlier.name}</h2>
          <p className="mt-1 text-sm">
            {earlier.endedAt ? <Sentence parts={sentenceParts(said.earlierEndedOn, {}, { when: earlier.endedAt.toISOString() }, language)} /> : said.earlierEnded}
          </p>
          <PostList posts={posts} page={page} earlierId={earlier.id} canChange={false} mine={mine} />
          <Paging page={page} older={older} link={pageLink} mine={mine} />
          <ContributionsPart hostId={user.id} project={earlier} earlierId={earlier.id} canChange={false} mine={mine} />
        </section>
      ) : (
        <>
          {!running ? (
            <section className="mt-8" data-start>
              <h2 className="text-lg font-semibold">{said.start}</h2>
              {cannotStart ? (
                <p className="mt-2 text-sm">{startProblemSaid(cannotStart, language)}</p>
              ) : (
                <form action={startProjectAction} className="mt-3 max-w-md space-y-3">
                  <label className="block text-sm">
                    {said.name}
                    <input dir="auto" name="name" type="text" required minLength={PROJECT.nameMin} maxLength={PROJECT.nameMax} className={field} />
                  </label>
                  <label className="block text-sm">
                    {about}
                    <textarea dir="auto" name="description" rows={4} maxLength={PROJECT.descriptionMax} className={field} />
                  </label>
                  <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
                    {said.startButton}
                  </button>
                </form>
              )}
            </section>
          ) : (
            <>
              <section className="mt-8" data-project>
                <h2 className="text-lg font-semibold">{running.name}</h2>
                <p className="mt-1 text-sm">
                  <Sentence parts={sentenceParts(said.started, {}, { when: running.startedAt.toISOString() }, language)} />{" "}
                  {open && profile ? (
                    <Marked
                      sentence={said.diaryAt}
                      marks={{
                        // The address is written by the page: it reads the same in every language.
                        address: () => (
                          <Link href={`/h/${profile.handle}/project`} className="underline underline-offset-2">
                            /h/{profile.handle}/project
                          </Link>
                        ),
                      }}
                    />
                  ) : (
                    said.notPublic
                  )}
                </p>
                <form action={changeProjectAction} className="mt-3 max-w-md space-y-3">
                  <input type="hidden" name="projectId" value={running.id} />
                  <label className="block text-sm">
                    {said.name}
                    <input dir="auto" name="name" type="text" defaultValue={running.name} required minLength={PROJECT.nameMin} maxLength={PROJECT.nameMax} className={field} />
                  </label>
                  <label className="block text-sm">
                    {about}
                    <textarea dir="auto" name="description" rows={4} maxLength={PROJECT.descriptionMax} defaultValue={running.description} className={field} />
                  </label>
                  <button type="submit" className={smallButton}>
                    {save}
                  </button>
                </form>
              </section>

              <section id="write" className="mt-10 scroll-mt-4">
                <h2 className="text-lg font-semibold">{said.write}</h2>
                <PostForm action={writePostAction} hidden={{ name: "projectId", value: running.id }} text="" links={[]} button={said.addToDiary} said={postFormSaid(said, language)} rows={6} textMax={PROJECT.postTextMax} linksMax={PROJECT.linksMax} linkMax={PROJECT.linkMax} />
              </section>

              <section className="mt-10" data-posts>
                <h2 className="text-lg font-semibold">{said.myPosts}</h2>
                <PostList posts={posts} page={page} earlierId={null} canChange mine={mine} />
                <Paging page={page} older={older} link={pageLink} mine={mine} />
              </section>

              <ContributionsPart hostId={user.id} project={running} earlierId={null} canChange mine={mine} />

              <section className="mt-10">
                <h2 className="text-lg font-semibold">{said.end}</h2>
                <p className="mt-2 text-sm opacity-70">
                  {terms.endMeans}
                </p>
                <form action={endProjectAction} className="mt-3 space-y-2 text-sm">
                  <input type="hidden" name="projectId" value={running.id} />
                  <label className="flex items-start gap-2">
                    <input type="checkbox" name="sure" required className="mt-1" />
                    <span>{say(terms.endYes, { name: running.name }, language)}</span>
                  </label>
                  <button type="submit" className={smallButton}>
                    {said.end}
                  </button>
                </form>
              </section>
            </>
          )}

          {past.length > 0 && (
            <section className="mt-10" data-past>
              <h2 className="text-lg font-semibold">{said.earlierTitle}</h2>
              <ul className="mt-2 space-y-1 text-sm">
                {past.map((project) => (
                  <li key={project.id}>
                    {/* A project that ended has the moment it ended; should one not, its name stands alone, as it always did. */}
                    {project.endedAt ? <Sentence parts={sentenceParts(said.earlierRow, { name: project.name }, { when: project.endedAt.toISOString() }, language)} /> : <>{project.name}.</>}{" "}
                    <Link href={`/host/project?project=${project.id}`} className="underline underline-offset-2">
                      {said.itsPosts}
                    </Link>
                    {open && profile && (
                      <>
                        {" · "}
                        <Link href={`/h/${profile.handle}/project/${project.id}`} className="underline underline-offset-2">
                          {said.itsDiary}
                        </Link>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </SitePage>
  );
}

const amountBox = "w-24 rounded border border-neutral-400 bg-transparent px-2 py-1.5";

/**
 * The contributions to one of her projects (plans/23, "Her contributors", "Refunding"): the
 * amounts she suggests, who contributes, each payment with where it stands, "Let it go" while a
 * payment is only held, and "Refund" once its money was taken and until her share has been sent.
 * For a project that has ended only the list is left, with its buttons: money that was taken
 * stays with the project, and she can still give it back.
 *
 * What states a rule about the money stands in the area "project-terms"; the words a payment shares with a tip
 * ("Let it go", "Refund", "… was taken on …", "My share: …", "… was sent to you") are the tip's, which only the
 * website says too (plans/171, piece 4k: a sentence stands once).
 */
async function ContributionsPart({ hostId, project, earlierId, canChange, mine }: { hostId: string; project: Project; earlierId: string | null; canChange: boolean; mine: ProjectSaid }) {
  const { contributors, paidCents, shareCents, readyCents } = await contributorsOf(hostId, project.id, new Date());
  const { language, terms } = mine;
  const said = mine.project.contributions;
  const tip = words(language, "tip");
  /** A sentence with a moment in it, and with a name in bold where it has one. */
  const timed = (sentence: string, values: Record<string, string | number>, at: Date) => <Sentence parts={sentenceParts(sentence, values, { when: at.toISOString() }, language)} />;
  const boxes = (kept: string) => {
    const amounts = suggestedOf(kept).map((cents) => (cents / 100).toFixed(2));
    return [0, 1, 2].map((index) => amounts[index] ?? "");
  };
  const earlier = earlierId ? <input type="hidden" name="earlier" value={earlierId} /> : null;
  return (
    <section className="mt-10" data-contributions>
      <h2 className="text-lg font-semibold">{said.title}</h2>
      {!earlierId && (
        <>
          <p className="mt-2 text-sm opacity-70">
            {terms.collecting}
          </p>
          {canChange && (
            <form action={saveSuggestedAction} className="mt-3 space-y-3 text-sm" data-amounts>
              <input type="hidden" name="projectId" value={project.id} />
              <fieldset>
                <legend>{said.onceLegend}</legend>
                <div className="mt-1 flex gap-2">
                  {boxes(project.suggestedOnce).map((value, index) => (
                    <input dir="ltr" key={index} name="once" type="text" inputMode="decimal" maxLength={12} defaultValue={value} aria-label={say(said.amountOnce, { place: index + 1 }, language)} className={amountBox} />
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>{said.monthlyLegend}</legend>
                <div className="mt-1 flex gap-2">
                  {boxes(project.suggestedMonthly).map((value, index) => (
                    <input dir="ltr" key={index} name="monthly" type="text" inputMode="decimal" maxLength={12} defaultValue={value} aria-label={say(said.amountMonthly, { place: index + 1 }, language)} className={amountBox} />
                  ))}
                </div>
              </fieldset>
              <button type="submit" className={smallButton}>
                {said.saveAmounts}
              </button>
            </form>
          )}
        </>
      )}

      <p className="mt-4 text-sm" data-totals>
        {say(said.totals, { paid: formatMoney(paidCents), share: formatMoney(shareCents) }, language)}{" "}
        {readyCents > 0 ? (
          <Marked
            sentence={say(said.ready, { amount: formatMoney(readyCents) }, language)}
            marks={{
              link: (text) => (
                <Link href="/host" className="underline underline-offset-2">
                  {text}
                </Link>
              ),
            }}
          />
        ) : (
          terms.notReady
        )}
      </p>

      {contributors.length === 0 ? (
        <p className="mt-2 text-sm opacity-70">{said.nobody}</p>
      ) : (
        <ul className="mt-3 space-y-3" data-contributors>
          {contributors.map(({ contribution, name, payments }) => (
            <li key={contribution.id} className="rounded border border-neutral-400 p-3 text-sm">
              <p>
                {timed(contribution.kind === "monthly" ? said.rowMonthly : said.rowOnce, { name, amount: formatMoney(contribution.amountCents) }, contribution.createdAt)}
                {/* A contributor's own page says this sentence first (the area "contribution", the website's alone too): it stands once. */}
                {contribution.kind === "monthly" && contribution.status === "ended" ? ` ${words(language, "contribution").endedMonthly}` : ""}
                {contribution.kind === "monthly" && contribution.status === "running" && contribution.accountPausedAt ? ` ${terms.monthlyPaused}` : ""}
              </p>
              <ul className="mt-2 space-y-2">
                {[...payments].reverse().map((row) => {
                  const { payment, share } = row;
                  const state = stateOf(payment);
                  const sent = share?.transferStatus === "sent";
                  return (
                    <li key={payment.id} className="border-t border-neutral-300 pt-2" data-payment={state}>
                      {contribution.kind === "monthly" && <span className="opacity-70">{say(said.month, { number: payment.number }, language)} </span>}
                      {state === "held" && payment.takeAt && (
                        <>
                          {timed(terms.held, { amount: formatMoney(payment.amountCents) }, payment.takeAt)}
                          <form action={letGoAsHostAction} className="mt-1">
                            {earlier}
                            <input type="hidden" name="payment" value={payment.id} />
                            <button type="submit" className={smallButton}>
                              {tip.letGo}
                            </button>
                          </form>
                        </>
                      )}
                      {(state === "to_pay" || state === "failed" || state === "confirm") && said.notPaid}
                      {state === "cancelling" && said.beingLetGo}
                      {state === "cancelled" && said.letGo}
                      {state === "problem" && say(said.looking, { app: APP_NAME }, language)}
                      {state === "taken" && payment.takenAt && (
                        <>
                          {timed(tip.taken, { amount: formatMoney(payment.takenCents ?? payment.amountCents) }, payment.takenAt)}
                          {share && (
                            <>
                              {" "}
                              {say(tip.hostShare, { amount: formatMoney(currentSplit(share).hostShareCents) }, language)}
                              {/* What was really sent is said by itself: a refund after the sending makes the share smaller than that. */}
                              {sent && (
                                <>
                                  {" "}
                                  {(share.payoutFeeCents ?? 0) > 0
                                    ? say(tip.sentAfter, { amount: formatMoney(share.transferCents ?? 0), charge: formatMoney(share.payoutFeeCents ?? 0) }, language)
                                    : say(tip.sent, { amount: formatMoney(share.transferCents ?? 0) }, language)}
                                </>
                              )}
                            </>
                          )}
                          {payment.refundedCents > 0 && <> {say(said.paidBack, { amount: formatMoney(payment.refundedCents) }, language)}</>}
                          {row.refundUnderWayCents > 0 && <> {say(said.onItsWayBack, { amount: formatMoney(row.refundUnderWayCents) }, language)}</>}
                          {payment.dispute === "open" || payment.dispute === "lost" ? (
                            <> {terms.disputed}</>
                          ) : sent ? (
                            <> {say(terms.shareSent, { app: APP_NAME }, language)}</>
                          ) : (
                            row.refundableCents > 0 && (
                              <form action={refundAsHostAction} className="mt-1 flex flex-wrap items-end gap-2">
                                {earlier}
                                <input type="hidden" name="payment" value={payment.id} />
                                {/* Made when this page was drawn: the same press, sent twice, is one refund. */}
                                <input type="hidden" name="request" value={randomUUID()} />
                                <label>
                                  {/* The gap stands on the words: the field is from the left in every language, so its own "start" is always its left. */}
                                  <span className="me-2">{tip.giveBack}</span>
                                  <input dir="ltr" name="amount" type="text" inputMode="decimal" maxLength={12} defaultValue={(row.refundableCents / 100).toFixed(2)} className={amountBox} />
                                </label>
                                <button type="submit" className={smallButton}>
                                  {tip.refund}
                                </button>
                              </form>
                            )
                          )}
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The posts of a project as its host sees them: also the ones Connect has hidden, each with what she can still do. */
function PostList({ posts, page, earlierId, canChange, mine }: { posts: ProjectPost[]; page: number; earlierId: string | null; canChange: boolean; mine: ProjectSaid }) {
  const { language, project: said } = mine;
  // "Remove" is the word of "My cards" (a sentence stands once).
  const remove = words(language, "cards").remove;
  if (posts.length === 0) return <p className="mt-2 text-sm opacity-70">{noPostsLine(page, earlierId !== null, said)}</p>;
  return (
    <ul className="mt-3 space-y-3">
      {posts.map((post) => (
        <li key={post.id} className="rounded border border-neutral-400 p-3 text-sm">
          <p className="opacity-70">
            <LocalTime iso={post.createdAt.toISOString()} />
          </p>
          <p dir="auto" className="mt-1">{firstLines(post.text, 200)}</p>
          {post.hiddenAt && (
            <p className="mt-1 text-amber-700">
              {hiddenLine(post.hiddenNote, said, language)}
            </p>
          )}
          <div className="mt-2 flex items-center gap-4">
            {/* Always there: a single picture can be removed also when the post itself can no longer be changed. */}
            <Link href={`/host/project/posts/${post.id}`} className="underline underline-offset-2">
              {canChange && !post.hiddenAt ? said.changeOrPictures : said.itsPictures}
            </Link>
            <form action={removePostAction}>
              <input type="hidden" name="postId" value={post.id} />
              {earlierId && <input type="hidden" name="earlier" value={earlierId} />}
              <button type="submit" className="underline underline-offset-2">
                {remove}
              </button>
            </form>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Paging({ page, older, link, mine }: { page: number; older: boolean; link: (n: number) => string; mine: ProjectSaid }) {
  if (page === 1 && !older) return null;
  return (
    <p className="mt-3 flex gap-4 text-sm">
      {page > 1 && (
        <Link href={link(page - 1) as "/host/project"} className="underline underline-offset-2">
          {mine.project.newer}
        </Link>
      )}
      {older && (
        <Link href={link(page + 1) as "/host/project"} className="underline underline-offset-2">
          {mine.project.older}
        </Link>
      )}
    </p>
  );
}
