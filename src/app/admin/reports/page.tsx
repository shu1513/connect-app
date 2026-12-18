import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { desc, eq, inArray, isNotNull } from "drizzle-orm";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { db, schema } from "@/db";
import { formatDuration } from "@/lib/format";
import { formatMoney } from "@/lib/payments/access";
import { readNotice } from "@/lib/notice";
import { photoStates } from "@/lib/profiles/photo";
import { loadServerRecord } from "@/lib/quality-member/save";
import { spanWords } from "@/lib/quality-member/words";
import { unansweredRequests } from "@/lib/refunds/requests";
import { AUTO_PAUSE } from "@/lib/safety/auto-pause-rules";
import { REPORT_PICTURE_MONTHS, reportsWithPicture } from "@/lib/safety/report-picture";
import { reportedBackWords } from "@/lib/safety/report-words";
import { openReports, reportByNumber, REPORT_REASONS } from "@/lib/safety/reports";
import { KeptForCase } from "@/components/kept-for-case";
import { keptAmong, keptFor, keptRecords } from "@/lib/kept-for-case";
import { standInCard, standInCompare, standInRecord } from "@/lib/safety/stand-in";
import { STAND_IN, STAND_IN_WORDS } from "@/lib/safety/stand-in-words";
import { switches } from "@/lib/safety/switches";
import { RULES } from "@/lib/terms";
import { requireAdmin } from "@/lib/session";
import { decideProfileAction, closeAccountAction } from "../people/actions";
import { faceCheckConfigured } from "@/lib/safety/face-services";
import { FACE_TRIES } from "@/lib/safety/face-words";
import { accountDeletionAction, appSwitchesAction, closeReportAction, faceCheckSwitchAction, hideVideoPostAction, removeIntroVideoAction, postsSwitchAction, letPostAgainAction, letTextPostGoAction, showTextPostAgainAction, takeDownTextPostAction, textPostsSwitchAction, liftPauseAction, membershipsSwitchAction, pageVisitsAction, pauseAction, sixCountriesSwitchAction, standInDecisionAction, switchesAction, warnAction } from "./actions";
import { SIX_HOST_COUNTRIES } from "@/lib/profiles/countries";
import { failingSources } from "@/lib/posts/jobs";
import { isPostNetwork, POST_NETWORKS, postAddress, POSTS } from "@/lib/posts/rules";
import { allPosts, NETWORK_NAMES, postsStillKept } from "@/lib/posts/views";
import { allTextPosts, hostsStoppedPosting, textPostStates, textPostsWaiting } from "@/lib/posts/text";
import { TEXT_POSTS } from "@/lib/posts/text-rules";
import { allIntroVideos } from "@/lib/intro/intro";
import { INTRO_WORDS } from "@/lib/intro/words";
import { SitePage } from "@/components/site-page";
import { KeptMessages } from "./kept-messages";
import { APP_NAME } from "@/lib/home/app-name";

export const metadata: Metadata = { title: "Reports and safety" };

const CONTEXT_LABEL: Record<string, string> = { call: "a call", booking: "a request", profile: "a host's page", post: "a post of a host's diary", video: "a video shown as a post", textpost: "a host's text post", message: "a message" };

export default async function AdminReportsPage(props: PageProps<"/admin/reports">) {
  await requireAdmin();
  const notice = readNotice("/admin/reports", await props.searchParams);
  // The answer to a press in the section "Hosts' text posts" is shown in that section, and the page comes back to it.
  const textPostsNotice = readNotice("/admin/reports#text-posts", await props.searchParams);
  const [reports, current, paused, recent] = await Promise.all([
    openReports(),
    switches(),
    db.select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, reason: schema.user.pausedReason, since: schema.user.pausedAt }).from(schema.user).where(isNotNull(schema.user.pausedAt)),
    db
      .select({ action: schema.adminActions, adminName: schema.user.name })
      .from(schema.adminActions)
      .innerJoin(schema.user, eq(schema.user.id, schema.adminActions.adminId))
      .orderBy(desc(schema.adminActions.createdAt))
      .limit(50),
  ]);
  // Hosts' videos as posts (plans/103-new-videos-as-posts.md): the newest kept, and the sources that cannot be read.
  const [videoPosts, videosFailing, introVideos] = await Promise.all([allPosts(50), failingSources(new Date()), allIntroVideos(500)]);
  // Hosts' text posts (plans/144-text-posts-by-hosts.md): the newest, read here because nobody reads a post before it shows.
  // First the ones that wait for the founder, then the newest, then the hosts whose posting is stopped.
  const [textPostsWaitingNow, textPosts, hostsStopped] = await Promise.all([textPostsWaiting(), allTextPosts(), hostsStoppedPosting()]);
  // The hosts the founder has named for memberships, shown by their handle.
  const namedHosts = current.membershipsHosts.length
    ? await db.select({ handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, current.membershipsHosts))
    : [];
  // Read on its own, oldest first: a request whose host has gone silent must not sink out of sight.
  // Which reported videos are still on Connect: only those have "Hide this video" on their report.
  const videosKept = await postsStillKept(
    reports.flatMap(({ report }) => {
      try {
        const id = (JSON.parse(report.snapshot) as { video?: { id?: unknown } }).video?.id;
        return typeof id === "string" ? [id] : [];
      } catch {
        return [];
      }
    }),
  );
  // Where the reported text posts stand now: "Take this post down" is on the report while the post can be taken down.
  const textPostsNow = await textPostStates(
    reports.flatMap(({ report }) => {
      try {
        const id = (JSON.parse(report.snapshot) as { textPost?: { id?: unknown } }).textPost?.id;
        return typeof id === "string" ? [id] : [];
      } catch {
        return [];
      }
    }),
  );
  // What has become of the photos that were showing when a page was reported (plans/29).
  const photosNow = await photoStates(
    reports.flatMap(({ report }) => {
      try {
        const id = (JSON.parse(report.snapshot) as { photoId?: unknown }).photoId;
        return typeof id === "string" ? [id] : [];
      } catch {
        return [];
      }
    }),
  );
  // "Someone else took my call" (plans/62-stand-in-hosts.md, part 1, decision 11): the time the two were in the call
  // together and where the call's money stands, worked out now, when the card is opened.
  const opened = new Date();
  const standIns = new Map(await Promise.all(reports.filter(({ report }) => report.reason === STAND_IN).map(async ({ report }) => [report.id, await standInCard(report.contextId, opened)] as const)));
  // Part 2, decision 20: the three things to compare. The picture the reporter added (any report about a person may
  // have one), the host's confirmed accounts, and a link to her identity check in Stripe's own dashboard.
  const withPicture = await reportsWithPicture(reports.map(({ report }) => report.id));
  const compares = new Map(await Promise.all(reports.filter(({ report }) => report.reason === STAND_IN).map(async ({ report }) => [report.id, await standInCompare(report.reportedId, opened)] as const)));
  // Part 3, decision 28b: two plain facts for the person who decides, on this card only. No line belongs to either
  // number, and nothing is sorted, coloured, held or paused by them.
  const records = new Map(await Promise.all(reports.filter(({ report }) => report.reason === STAND_IN).map(async ({ report }) => [report.id, await standInRecord(report, opened)] as const)));
  const requests = await unansweredRequests();
  // "There is a case, keep this" (plans/81, rule 2): the marks on the open reports, every record that is kept,
  // and the one report staff asked for by its number, which may be closed.
  const marks = await keptAmong("report", reports.map(({ report }) => report.id));
  const keptForCase = await keptRecords();
  const asked = (await props.searchParams).find;
  const askedNumber = typeof asked === "string" ? (asked.trim().match(/^(?:R-?)?(\d{1,15})$/i)?.[1] ?? null) : null;
  const found = askedNumber ? await reportByNumber(Number(askedNumber)) : null;
  const foundKept = found ? await keptFor("report", found.report.id) : null;
  const foundPicture = found ? (await reportsWithPicture([found.report.id])).has(found.report.id) : false;
  // Our server's own record of the connection (plans/77-bad-connection-refund.md), for a request about the connection, where there is one.
  const serverRecords = new Map(await Promise.all(requests.filter(({ request }) => request.reason === "connection").map(async ({ request, call }) => [request.id, await loadServerRecord(call)] as const)));
  const people = requests.length > 0 ? await db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user) : [];
  const nameOf = new Map(people.map((person) => [person.id, person.name]));
  const field = "mt-1 rounded border border-neutral-400 bg-transparent px-2 py-1";
  const button = "rounded border border-neutral-500 px-3 py-1.5";
  const ruleOptions = RULES.map((rule) => (
    <option key={rule.key} value={rule.key}>
      {rule.title}
    </option>
  ));

  return (
    <SitePage className="mx-auto w-full max-w-4xl px-4 py-10">
      <p className="text-sm">
        <Link href="/admin" className="underline underline-offset-2">
          ← Admin
        </Link>
        <Link href="/admin/people" className="ml-4 underline underline-offset-2">
          Hosts and accounts
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">Admin: reports and safety</h1>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      <h2 className="mt-8 text-lg font-semibold">Refund requests waiting for an answer ({requests.length})</h2>
      <p className="mt-1 text-sm opacity-70">
        The host decides. A host cannot collect the money for a call until they have answered its request. Open a call to see the connection
        record, to answer in the host&apos;s place before the money is taken, to refund, or to close the request.
      </p>
      {requests.length === 0 ? (
        <p className="mt-3 text-sm opacity-70">No request is waiting.</p>
      ) : (
        <ul className="mt-3 space-y-3" data-refund-requests>
          {requests.map(({ request, call, view }) => (
            <li key={request.id} className="rounded border border-neutral-400 p-3 text-sm">
              <p className="font-medium">
                {nameOf.get(call.customerId)} asked {nameOf.get(call.hostId)} (host), <LocalTime iso={request.askedAt.toISOString()} />
              </p>
              <p className="mt-1">
                Reason: {request.reason === "connection" ? "the connection was bad" : "something else"}
                {request.note ? `. "${request.note}"` : "."}
              </p>
              {serverRecords.get(request.id)?.any ? (
                <p className="mt-1" data-server-record>
                  Our server&apos;s own record, from the video service: the host&apos;s connection was poor or lost, while the customer&apos;s was good or excellent,
                  for {spanWords(serverRecords.get(request.id)!.hostBadCustomerFineSeconds)}. Both grades were known for {spanWords(serverRecords.get(request.id)!.bothKnownSeconds)} of the
                  call&apos;s {spanWords(serverRecords.get(request.id)!.callSeconds)}. The whole record is under Admin, Connection record.
                </p>
              ) : null}
              <p className="mt-1">
                {view.answerBy ? (
                  <>
                    The money is still on hold. The host&apos;s answer costs nothing until <LocalTime iso={view.answerBy.toISOString()} />.
                  </>
                ) : view.beingDecided ? (
                  // On hold, but not for the host to answer: under your review (see Admin), or just being taken.
                  "The money is still on hold and its charge is being decided: the call's record is under review, or the money is just being taken. Nothing can be answered until that is done."
                ) : (
                  "The money has been taken. The answer is now a refund or a no."
                )}
              </p>
              <p className="mt-1 opacity-70">Room name, for the video service&apos;s dashboard: {call.roomName}</p>
              <p className="mt-1">
                <Link href={`/calls/${call.id}/results#refund`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                  Open the call
                </Link>
              </p>
            </li>
          ))}
        </ul>
      )}

      <h2 id="find-a-report" className="mt-8 scroll-mt-4 text-lg font-semibold">
        Find a report by its number
      </h2>
      <p className="mt-1 text-sm opacity-70">Also a closed one, for example when the reporter, a lawyer or the police quote &quot;R-1042&quot;. This is where a closed report is kept for a case.</p>
      <form method="get" action="/admin/reports" className="mt-2 flex flex-wrap items-end gap-2 text-sm">
        <label>
          The report&apos;s number
          <input name="find" defaultValue={typeof asked === "string" ? asked : ""} required placeholder="R-1042" className={`${field} block`} />
        </label>
        <button type="submit" className={button}>
          Find
        </button>
      </form>
      {typeof asked === "string" && !found && (
        <p className="mt-3 text-sm" data-found-report="none">
          No report has that number.
        </p>
      )}
      {found && (
        <div className="mt-3 rounded border border-neutral-400 p-4 text-sm" data-found-report={found.report.reference}>
          <p className="font-medium">
            R-{found.report.reference}: {REPORT_REASONS.find((reason) => reason.key === found.report.reason)?.label ?? found.report.reason}, from {CONTEXT_LABEL[found.report.context] ?? found.report.context}
          </p>
          <p className="mt-1">
            {found.reporterName} reported {found.reportedName} on <LocalTime iso={found.report.createdAt.toISOString()} dateOnly />.
          </p>
          {found.report.text && <p className="mt-1 whitespace-pre-wrap">&quot;{found.report.text}&quot;</p>}
          {found.report.status === "open" ? (
            <p className="mt-1">
              It is open:{" "}
              <a href={`#R-${found.report.reference}`} className="underline underline-offset-2">
                see it below
              </a>
              .
            </p>
          ) : (
            <p className="mt-1">
              Closed{found.report.closedAt ? <> on <LocalTime iso={found.report.closedAt.toISOString()} dateOnly /></> : null}.{found.report.adminNote ? ` Staff's note: ${found.report.adminNote}` : ""}
            </p>
          )}
          <p className="mt-1">
            {foundPicture ? (
              <a href={`/api/report/${found.report.reference}/picture`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                The picture the reporter added
              </a>
            ) : (
              "It has no picture."
            )}
          </p>
          <KeptForCase kind="report" id={found.report.id} kept={foundKept} />
        </div>
      )}

      {keptForCase.length > 0 && (
        <>
          <h2 id="kept-for-a-case" className="mt-8 scroll-mt-4 text-lg font-semibold">
            Kept for a case ({keptForCase.length})
          </h2>
          <p className="mt-1 text-sm opacity-70">These are not deleted until someone presses &quot;The case is over&quot; on them. Look at the old ones now and then: a mark never switches itself off.</p>
          <ul className="mt-2 space-y-1 text-sm">
            {keptForCase.map((one) => (
              <li key={`${one.kind}-${one.id}`} data-kept-record={one.kind}>
                {one.kind === "report" ? (
                  <Link href={`/admin/reports?find=${one.reference}#find-a-report`} className="underline underline-offset-2">
                    Report R-{one.reference}
                  </Link>
                ) : (
                  <Link href={`/calls/${one.callId}/results#refund`} className="underline underline-offset-2">
                    The refund request of a call
                  </Link>
                )}
                : since <LocalTime iso={one.since.toISOString()} dateOnly /> by {one.byName}.{one.reason ? ` Reason: ${one.reason}` : ""}
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="mt-8 text-lg font-semibold">Open reports ({reports.length})</h2>
      {reports.length === 0 ? (
        <p className="mt-3 text-sm opacity-70">Nothing is open.</p>
      ) : (
        <ul className="mt-3 space-y-6">
          {reports.map(({ report, reporterName, reported, profile, earlierReports, callsTogether, reportedBack, actions, kept }) => {
            const snapshot = JSON.parse(report.snapshot) as {
              booking?: { id?: string; note?: string } | null;
              call?: { id?: string; safetyEndedAt?: string | null; endedNowBy?: string | null } | null;
              profile?: { displayName: string; handle: string; about: string } | null;
              post?: { id: string; projectName: string; text: string; links: string[]; pictures?: string[] } | null;
              /** One of a host's videos shown as a post (plans/103-new-videos-as-posts.md): which video, and its title when it was reported. */
              video?: { id: string; network: string; number: string; title: string } | null;
              /** A short text post a host wrote (plans/144-text-posts-by-hosts.md): which post, and its words when it was reported. */
              textPost?: { id: string; words: string } | null;
              /** The photo the reported person had: on their page when the page was reported (plans/29), or theirs when they were reported from a call or a request (plans/35). */
              photoId?: string | null;
            };
            // The two have reported each other: said, so the reader knows the story has two sides (plans/51, decision 26).
            const bothWays = reportedBackWords(reportedBack, { reporter: reporterName, reported: reported?.name ?? "the person reported" });
            const standIn = report.reason === STAND_IN ? (standIns.get(report.id) ?? null) : null;
            const compare = report.reason === STAND_IN ? (compares.get(report.id) ?? null) : null;
            const record = report.reason === STAND_IN ? (records.get(report.id) ?? null) : null;
            return (
              <li key={report.id} id={`R-${report.reference}`} className={`rounded border p-4 text-sm ${report.urgent ? "border-red-600" : "border-neutral-400"}`}>
                <p className="font-medium">
                  {report.urgent && <span className="mr-2 rounded bg-red-600 px-2 py-0.5 text-xs text-white">URGENT</span>}
                  R-{report.reference}: {REPORT_REASONS.find((r) => r.key === report.reason)?.label ?? report.reason}, made from {CONTEXT_LABEL[report.context] ?? report.context},{" "}
                  <LocalTime iso={report.createdAt.toISOString()} />
                </p>
                <p className="mt-1">
                  <strong>About:</strong> {reported?.name ?? "unknown"} ({reported?.email}){profile ? `, host @${profile.handle} ("${profile.displayName}")` : ""}
                  {reported?.pausedAt ? " — paused" : ""}
                  {reported?.closedAt ? " — account closed" : ""}
                </p>
                <p className="mt-1">
                  {/* Only calls that were really paid for are counted (plans/62-stand-in-hosts.md, decision 28c). */}
                  <strong>From:</strong> {reporterName}. <span data-paid-calls-together>They have had {callsTogether} paid {callsTogether === 1 ? "call" : "calls"} together.</span>{" "}
                  {/* Every other report about this person, made before this one or after it. */}
                  <span data-other-reports>
                    {earlierReports} other {earlierReports === 1 ? "report" : "reports"} about this person.
                  </span>
                </p>
                {record && (
                  <p className="mt-1" data-stand-in-record>
                    {STAND_IN_WORDS.recordPaidBy(reported?.name ?? "This host", record.paidBy)} {STAND_IN_WORDS.recordEarlier(record.earlierReports, record.earlierHosts)}
                  </p>
                )}
                {bothWays && (
                  <p className="mt-1 font-medium" data-reported-back>
                    {bothWays}
                  </p>
                )}
                {report.text && <p className="mt-2 whitespace-pre-line rounded bg-neutral-800/40 p-2">&ldquo;{report.text}&rdquo;</p>}
                {/* Only THAT messages are kept, and how many. Their words come through the button, whose press is written down first. */}
                {kept && <KeptMessages reportId={report.id} keptCount={kept.keptCount} olderLeftOut={kept.olderLeftOut} reporterName={reporterName} reportedName={reported?.name ?? "the person reported"} />}
                {snapshot.booking?.note && <p className="mt-1 opacity-70">The request&apos;s note said: &ldquo;{snapshot.booking.note}&rdquo;</p>}
                {snapshot.video && (
                  <p className="mt-1 opacity-70" data-report-video>
                    The video: &ldquo;{snapshot.video.title}&rdquo;
                    {/* The address is built here from the video's number, never read from what was kept. */}
                    {isPostNetwork(snapshot.video.network) && postAddress(snapshot.video.network, snapshot.video.number) && (
                      <>
                        {" "}
                        (
                        <a href={postAddress(snapshot.video.network, snapshot.video.number) ?? undefined} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-2">
                          open it at {NETWORK_NAMES[snapshot.video.network]}
                        </a>
                        )
                      </>
                    )}
                    .
                  </p>
                )}
                {/* The button is here, on the report: the list further down holds only the newest videos. */}
                {snapshot.video && !videosKept.has(snapshot.video.id) && <p className="mt-1 opacity-70">{`This video is not on ${APP_NAME} any more.`}</p>}
                {snapshot.video && videosKept.has(snapshot.video.id) && (
                  <form action={hideVideoPostAction} className="mt-1" data-report-video-hide>
                    <input type="hidden" name="postId" value={snapshot.video.id} />
                    <button type="submit" className={button}>
                      {`Hide this video on ${APP_NAME}`}
                    </button>{" "}
                    <span className="opacity-70">It is taken down for everyone and never taken again. The host is not told. The report stays open.</span>
                  </form>
                )}
                {snapshot.textPost && (
                  <div className="mt-2 rounded border border-neutral-400 p-2" data-reported-text-post>
                    <p className="opacity-70">The text post as it was when it was reported. Reporting a post does not block its host, and never counts toward the pause of her account.</p>
                    {/* Plain words, never a link. */}
                    <p className="mt-1 break-words whitespace-pre-line">{snapshot.textPost.words}</p>
                    {/* The button is here, on the report: the list further down holds only the newest posts. */}
                    {!textPostsNow.has(snapshot.textPost.id) ? (
                      <p className="mt-1 opacity-70">{`This post is not on ${APP_NAME} any more.`}</p>
                    ) : textPostsNow.get(snapshot.textPost.id) === "taken_down" ? (
                      <p className="mt-1 opacity-70">This post is taken down.</p>
                    ) : (
                      <form action={takeDownTextPostAction} className="mt-1 flex flex-wrap items-end gap-x-3 gap-y-1" data-report-text-post-take-down>
                        <input type="hidden" name="postId" value={snapshot.textPost.id} />
                        <label>
                          Which rule (she reads this)
                          <input name="note" required maxLength={TEXT_POSTS.noteMax} className={`${field} block w-72 max-w-full`} />
                        </label>
                        <button type="submit" className={button}>
                          Take this post down
                        </button>
                        <span className="opacity-70">
                          {textPostsNow.get(snapshot.textPost.id) === "waiting"
                            ? "Three reports have hidden it until you decide. The report stays open."
                            : textPostsNow.get(snapshot.textPost.id) === "withdrawn"
                              ? "She has deleted it; it is kept until you decide. The report stays open."
                              : "The report stays open."}
                        </span>
                      </form>
                    )}
                  </div>
                )}
                {snapshot.profile && (
                  <p className="mt-1 opacity-70">
                    Their page at the time: &ldquo;{snapshot.profile.displayName}&rdquo; (@{snapshot.profile.handle}){snapshot.profile.about ? `: "${snapshot.profile.about}"` : ""}
                  </p>
                )}
                {snapshot.photoId && (
                  <p className="mt-1 opacity-70" data-reported-photo>
                    {report.context === "profile" ? "Their page showed a photo when it was reported." : "They had a photo when they were reported."}{" "}
                    {photosNow.get(snapshot.photoId) === "current" ? (
                      <>
                        It is still their photo. It is listed, with &quot;Remove&quot; and &quot;Remove and report&quot;, on{" "}
                        <Link href="/admin/people#photos" className="underline underline-offset-2">
                          the page for hosts and accounts
                        </Link>
                        .
                      </>
                    ) : photosNow.get(snapshot.photoId) === "locked" ? (
                      <>
                        That photo was removed and reported, and is kept. It is listed on{" "}
                        <Link href="/admin/people#photos" className="underline underline-offset-2">
                          the page for hosts and accounts
                        </Link>
                        .
                      </>
                    ) : (
                      "That photo has been removed or replaced since, and is gone. A photo they have now is a different one."
                    )}
                  </p>
                )}
                {snapshot.post && (
                  <div className="mt-2 rounded border border-neutral-400 p-2" data-reported-post>
                    <p className="opacity-70">The post as it was when it was reported, in &ldquo;{snapshot.post.projectName}&rdquo;. Reporting a post does not block its host.</p>
                    <p className="mt-1 whitespace-pre-line">{snapshot.post.text}</p>
                    {snapshot.post.links.length > 0 && <p className="mt-1 break-all opacity-70">Links: {snapshot.post.links.join(", ")}</p>}
                    <p className="mt-1">
                      <Link href={`/admin/projects?post=${snapshot.post.id}`} className="underline underline-offset-2">
                        See the post as it is now, with its pictures, and decide
                      </Link>
                      {snapshot.post.pictures && snapshot.post.pictures.length > 0 && (
                        <span className="opacity-70">
                          {" "}
                          It showed {snapshot.post.pictures.length} {snapshot.post.pictures.length === 1 ? "picture" : "pictures"} when it was reported. A picture its host removes afterwards is not
                          kept.
                        </span>
                      )}
                    </p>
                  </div>
                )}
                {snapshot.call?.id && (
                  <p className="mt-1">
                    <Link href={`/calls/${snapshot.call.id}/results`} className="underline underline-offset-2">
                      See the call&apos;s record (who joined, when, for how long)
                    </Link>
                    {!snapshot.call.safetyEndedAt
                      ? ""
                      : snapshot.call.endedNowBy
                        ? // (Not "its money settles by itself" where the money waits for this report's decision.)
                          `. The ${snapshot.call.endedNowBy === "host" ? "host" : "customer"} ended it with "End call now"${report.reason === STAND_IN ? "." : "; its money settles by itself."}`
                        : ". It was ended with \"End call and report\"; its charge is on your review list."}
                  </p>
                )}
                {standIn && (
                  <p className="mt-1 font-medium" data-stand-in>
                    In the call together, in its booked time: {formatDuration(standIn.togetherSeconds)}
                    {!standIn.final ? " so far (the call's record is not final yet)" : !standIn.addsUp ? " (the call's record does not add up: read it)" : ""}.{" "}
                    {standIn.decideBy ? (
                      <>
                        The customer&apos;s money waits for your decision until <LocalTime iso={standIn.decideBy.toISOString()} />. After that it is let go and nothing{" "}
                        {standIn.takenCents > 0 ? "more " : ""}is charged.
                      </>
                    ) : standIn.letGoOn ? (
                      <>
                        The money was let go on <LocalTime iso={standIn.letGoOn.toISOString()} />. Your decision now only closes the report.
                      </>
                    ) : standIn.takenCents > 0 || standIn.notAsked ? null : (
                      "No money waits for this call."
                    )}
                    {standIn.notAsked && " This call is paid for after the call, and part of it is not charged yet: the customer's bank is not asked for it, and nothing is owed, until you decide."}
                    {/* Said whatever else is true: money that was taken has no cut-off, also when another hold of the call still waits. */}
                    {standIn.takenCents > 0 && ` ${formatMoney(standIn.takenCents)} was already taken. It stays taken until you decide: "${STAND_IN_WORDS.buttonConfirmed}" gives all of it back.`}{" "}
                    A report of the host about this customer changes nothing here.
                  </p>
                )}
                {withPicture.has(report.id) && (
                  <div className="mt-2" data-report-picture>
                    <p className="opacity-70">
                      The reporter added this picture. Only staff see it. It is deleted {REPORT_PICTURE_MONTHS} months after the report is closed, unless it is still needed for an open case, and is
                      never matched with a face by a machine.
                    </p>
                    <a href={`/api/report/${report.reference}/picture`} target="_blank" rel="noopener noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element -- the framework's picture component would make and keep copies of its own */}
                      <img src={`/api/report/${report.reference}/picture`} alt="The picture the reporter added" className="mt-1 max-h-80 max-w-full rounded border border-neutral-400" />
                    </a>
                  </div>
                )}
                {compare && (
                  <div className="mt-2" data-stand-in-compare>
                    <p className="font-medium">To compare: {withPicture.has(report.id) ? "the reporter's picture above" : "the reporter's picture, if one is added (none yet)"}, the host&apos;s public accounts, and the picture of the host&apos;s identity check at Stripe.</p>
                    <p className="mt-1">
                      Confirmed accounts:{" "}
                      {compare.accounts.length === 0
                        ? "none."
                        : compare.accounts.map((account, index) => (
                            <span key={account.url}>
                              {index > 0 && ", "}
                              <a href={account.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                                {account.label}
                              </a>
                            </span>
                          ))}
                    </p>
                    <p className="mt-1">
                      {!compare.idCheckUrl ? (
                        "This host has no passed identity check."
                      ) : compare.agreed ? (
                        <>
                          The host has agreed to the Identity Check Notice that allows this look.{" "}
                          <a href={compare.idCheckUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2" data-id-check-link>
                            Open this host&apos;s ID check in Stripe
                          </a>
                        </>
                      ) : (
                        "The host has not agreed to the new Identity Check Notice yet (the box on the Hosting page): do not open the picture of the identity check at Stripe."
                      )}
                    </p>
                    <p className="mt-1 opacity-70">
                      If the page is run by someone else:{" "}
                      <Link href="/admin/people#stand-in" className="underline underline-offset-2">
                        take an account off the profile, or set the identity check aside
                      </Link>
                      .
                    </p>
                  </div>
                )}
                {snapshot.booking?.id && !snapshot.call?.id && (
                  <p className="mt-1">
                    <Link href={`/bookings/${snapshot.booking.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                      See the request
                    </Link>
                  </p>
                )}
                {actions.length > 0 && (
                  <p className="mt-1 opacity-70">
                    Earlier actions on this person: {actions.map((a) => `${a.action} (${a.createdAt.toISOString().slice(0, 10)})`).join("; ")}
                  </p>
                )}

                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <form action={warnAction} className="rounded border border-neutral-500 p-3">
                    <input type="hidden" name="userId" value={report.reportedId} />
                    <input type="hidden" name="requestId" value={randomUUID()} />
                    <p className="font-medium">Send a warning</p>
                    <select name="rule" required className={`${field} block w-full`}>
                      {ruleOptions}
                    </select>
                    <input name="note" placeholder="A sentence for them (optional)" className={`${field} block w-full`} />
                    <button type="submit" className={`${button} mt-2`}>
                      Send warning
                    </button>
                  </form>
                  <form action={pauseAction} className="rounded border border-neutral-500 p-3">
                    <input type="hidden" name="userId" value={report.reportedId} />
                    <input type="hidden" name="requestId" value={randomUUID()} />
                    <p className="font-medium">Pause the account</p>
                    <select name="rule" required className={`${field} block w-full`}>
                      {ruleOptions}
                    </select>
                    <input name="note" placeholder="A sentence for them (optional)" className={`${field} block w-full`} />
                    <button type="submit" className={`${button} mt-2`}>
                      Pause
                    </button>
                  </form>
                  {profile && profile.status === "approved" && (
                    <form action={decideProfileAction} className="space-y-1">
                      <input type="hidden" name="userId" value={report.reportedId} />
                      <input type="hidden" name="decision" value="suspended" />
                <label className="block text-sm">
                  To suspend: the rule
                  <select name="ruleKey" defaultValue="" className="mt-1 block rounded border border-neutral-400 bg-transparent px-2 py-1">
                    <option value="">Choose a rule</option>
                    {ruleOptions}
                  </select>
                </label>
                <label className="block text-sm">
                  What happened, in a sentence (the person is told this)
                  <input name="reasonNote" maxLength={500} className="mt-1 block w-72 rounded border border-neutral-400 bg-transparent px-2 py-1" />
                </label>
                      <button type="submit" className={button}>
                        Suspend their host profile
                      </button>
                    </form>
                  )}
                  {reported && !reported.closedAt && (
                    <form action={closeAccountAction} className="space-y-1">
                      {/* The same reminder as beside the People page's button (the Host Agreement, 17.5). */}
                      <p className="text-sm opacity-70">
                        The person is emailed the reason. A host in the United Kingdom or Europe is owed 30 days&apos; written notice before a page is closed for good,
                        unless the law requires it sooner, the host broke the agreement repeatedly, or the reason is illegal or harmful content, fraud or a risk to
                        someone&apos;s safety. Suspend first when none of those applies.
                      </p>
                      <input type="hidden" name="email" value={reported.email} />
                <label className="block text-sm">
                  To close: the rule
                  <select name="ruleKey" defaultValue="" className="mt-1 block rounded border border-neutral-400 bg-transparent px-2 py-1">
                    <option value="">Choose a rule</option>
                    <option value="own_request">At the person&apos;s own request (no rule)</option>
                    {ruleOptions}
                  </select>
                </label>
                <label className="block text-sm">
                  What happened, in a sentence (the person is told this)
                  <input name="reasonNote" maxLength={500} className="mt-1 block w-72 rounded border border-neutral-400 bg-transparent px-2 py-1" />
                </label>
                      <button type="submit" className={`${button} border-red-600 text-red-600`}>
                        Close their account
                      </button>
                    </form>
                  )}
                </div>
                {report.reason === STAND_IN ? (
                  // One of two decisions closes this report, so its money is never left hanging: there is no plain "Close".
                  <div className="mt-3" data-stand-in-decision>
                    <p className="opacity-70">
                      Your decision closes the report, and the customer is emailed what you found. &quot;{STAND_IN_WORDS.buttonConfirmed}&quot;: the customer is not charged, the host is
                      paid nothing, and money already taken is given back in full. &quot;{STAND_IN_WORDS.buttonNotConfirmed}&quot;: the call is charged as usual. Pausing or suspending the
                      host stays your own step, above.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <form action={standInDecisionAction}>
                        <input type="hidden" name="reportId" value={report.id} />
                        <input type="hidden" name="found" value="someone_else" />
                        <button type="submit" className="rounded bg-blue-600 px-3 py-1.5 font-medium text-white">
                          {STAND_IN_WORDS.buttonConfirmed}
                        </button>
                      </form>
                      <form action={standInDecisionAction}>
                        <input type="hidden" name="reportId" value={report.id} />
                        <input type="hidden" name="found" value="the_host" />
                        <button type="submit" className={button}>
                          {STAND_IN_WORDS.buttonNotConfirmed}
                        </button>
                      </form>
                    </div>
                  </div>
                ) : (
                  <form action={closeReportAction} className="mt-3 flex flex-wrap items-end gap-2">
                    <input type="hidden" name="reportId" value={report.id} />
                    <label className="flex-1">
                      Your note (kept with the report)
                      <input name="note" required className={`${field} block w-full`} />
                    </label>
                    <button type="submit" className="rounded bg-blue-600 px-3 py-1.5 font-medium text-white">
                      Close this report
                    </button>
                  </form>
                )}
                <KeptForCase kind="report" id={report.id} kept={marks.get(report.id) ?? null} />
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="mt-10 text-lg font-semibold">Paused accounts ({paused.length})</h2>
      <p className="mt-1 text-sm opacity-70">
        An account is paused by the app itself when {AUTO_PAUSE.reporters} different people who had a paid call with it report it within {AUTO_PAUSE.withinDays} days (and they are at
        least 1 in {AUTO_PAUSE.oneIn} of the people it had paid calls with in that time; a report about a post or a video of a host does not count), or when its average rating from paid calls is {AUTO_PAUSE.lowAverage.toFixed(1)} or lower from{" "}
        {AUTO_PAUSE.minRaters} or more people, at least {AUTO_PAUSE.warnDays} days after a warning email, or at once when {AUTO_PAUSE.standInReporters} different customers report that
        someone else took their call with a host, each a call with a price. A pause, by hand or by the app, pauses the account&apos;s memberships: each
        member is paid back the time they had not used, and can resume once the pause is lifted. Its monthly contributions wait too, and carry on by themselves after the lift. Lifting a pause is a fresh start: reports and ratings from before no longer count toward
        a pause by the app.
      </p>
      {paused.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm">
          {paused.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3">
              <span>
                {p.name}, {p.email}: {p.reason} (since <LocalTime iso={p.since!.toISOString()} />)
              </span>
              <form action={liftPauseAction}>
                <input type="hidden" name="userId" value={p.id} />
                <input type="hidden" name="since" value={p.since!.toISOString()} />
                <button type="submit" className="underline underline-offset-2">
                  Lift the pause
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-lg font-semibold">Stop switches</h2>
      <form action={switchesAction} className="mt-2 space-y-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="requestsOff" defaultChecked={current.requestsOff} /> No new requests for calls
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="joiningOff" defaultChecked={current.joiningOff} /> Nobody can join a call
        </label>
        {/* Says that this form has the box below: a form from before it existed leaves the switch for messages alone. */}
        <input type="hidden" name="hasConversationsOff" value="1" />
        <label className="flex items-center gap-2">
          <input type="checkbox" name="conversationsOff" defaultChecked={current.conversationsOff} /> No messages between hosts and customers (they can still read
          their conversations, and report from them)
        </label>
        <button type="submit" className={button}>
          Save switches
        </button>
      </form>

      <h2 className="mt-10 text-lg font-semibold">Memberships</h2>
      <p className="mt-1 text-sm opacity-70">
        Off: nobody can invite, join, resume or get a new month. Months that have already started go on, and money that is
        owed is still paid back. A host who is not named is treated as if this were off.
      </p>
      <form action={membershipsSwitchAction} className="mt-2 space-y-2 text-sm">
        <label className="block">
          Memberships are
          <select name="memberships" defaultValue={current.memberships} className={`${field} ml-2`}>
            <option value="off">off</option>
            <option value="named">on for the hosts named below</option>
            <option value="everyone">on for everyone</option>
          </select>
        </label>
        <label className="block">
          Named hosts, by their handle, with commas between
          <input name="hosts" defaultValue={namedHosts.map((host) => host.handle).join(", ")} className={`${field} block w-full max-w-md`} />
        </label>
        <button type="submit" className={button}>
          Save memberships switch
        </button>
      </form>

      <h2 className="mt-10 text-lg font-semibold">The phone apps</h2>
      <p className="mt-1 text-sm opacity-70">
        These are for the iPhone and Android apps only; the website does not read them. A thing switched off here is also
        refused by the server, so an old copy of the app cannot reach it. The switches above still rule first: memberships
        that are off for everyone are off in the apps too.
      </p>
      <form action={appSwitchesAction} className="mt-2 space-y-2 text-sm">
        <label className="block">
          Memberships in the apps are
          <select name="appMemberships" defaultValue={current.appMemberships} className={`${field} ml-2`}>
            <option value="on">on</option>
            <option value="use_only">on, but nothing is bought in the app</option>
            <option value="off">off</option>
          </select>
        </label>
        <p className="opacity-70">
          In the middle position members can spend time they have already paid for, and nothing in the app can take a
          monthly payment. A member can always see and cancel their own membership, in every position.
        </p>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="appTips" defaultChecked={current.appTips} /> Tips in the apps (they also need tips to
          be on for the website; keep this off until Apple&apos;s rule about a tip after a call is clear)
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="appAvailableNow" defaultChecked={current.appAvailableNow} /> &quot;Available now&quot; in the
          apps
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="appConversations" defaultChecked={current.appConversations} /> Messages between a host
          and a customer in the apps (off: the apps have no Messages; reports still go through, and the website is untouched)
        </label>
        <label className="block">
          The oldest version of the app still allowed, such as 1.2.0 (empty: every version)
          <input name="appOldestVersion" defaultValue={current.appOldestVersion} className={`${field} block w-40`} />
        </label>
        <button type="submit" className={button}>
          Save the phone apps&apos; switches
        </button>
      </form>

      <h2 className="mt-10 text-lg font-semibold">Deleting an account</h2>
      <p className="mt-1 text-sm opacity-70">
        On: a person can delete their own account, for good, on the website (at /account/delete) and in the apps. Off: nobody sees
        &quot;Delete my account&quot;, and the server refuses a press. Keep this off until settling money and the wiping are built too (plan 45,
        parts 19b and 19c). Your own &quot;Close an account&quot; is not touched by it.
      </p>
      <form action={accountDeletionAction} className="mt-2 space-y-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="accountDeletion" defaultChecked={current.accountDeletion} /> People can delete their own account
        </label>
        <button type="submit" className={button}>
          Save
        </button>
      </form>

      <h2 className="mt-10 text-lg font-semibold">Visits to host pages</h2>
      <p className="mt-1 text-sm opacity-70">
        On: a visit to a host&apos;s page is counted (one browser once a day, without a cookie), and each host reads &quot;Last 7 days: 42 visits to your
        page · 3 call requests&quot; on her home page. Off: nothing is counted, no signal is sent, and no host sees the line; the totals counted so far are
        kept. Keep this off for real visitors until the lawyer has answered (docs/for-the-lawyer.md, section 39).
        {current.pageVisitsOnAt && ` On since ${current.pageVisitsOnAt.toISOString().slice(0, 16).replace("T", " ")} UTC.`}
      </p>
      <form action={pageVisitsAction} className="mt-2 space-y-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="pageVisits" defaultChecked={current.pageVisitsOnAt !== null} /> Count visits to host pages
        </label>
        <button type="submit" className={button}>
          Save
        </button>
      </form>

      <h2 className="mt-10 text-lg font-semibold">Face check before a call</h2>
      <p className="mt-1 text-sm opacity-70">
        On: a host with an open report &quot;Someone else took my call&quot; must pass a face check before entering each call, until the report is closed. After{" "}
        {FACE_TRIES} failed tries she cannot enter that call, its customer is not charged, and you get an email; nothing is paused. Off: no host is asked, and nobody is
        kept out. Switch it off only in an emergency (for example when the check wrongly keeps hosts out).{" "}
        {faceCheckConfigured()
          ? "It is set up."
          : "It is NOT set up yet (an Amazon setting or the restricted Stripe key is missing): until it is, a host with such a report cannot enter her calls (a host in the EU or the UK can still say no and enter), and you get an email for each such call. Set it up, or switch the check off here."}
      </p>
      <form action={faceCheckSwitchAction} className="mt-2 space-y-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="faceCheck" defaultChecked={!current.faceCheckOff} /> The face check is on
        </label>
        <button type="submit" className={button}>
          Save
        </button>
      </form>

      <h2 className="mt-10 text-lg font-semibold">Hosts in six more countries</h2>
      <p className="mt-1 text-sm opacity-70">
        On: people can apply as hosts from {SIX_HOST_COUNTRIES.map((country) => country.name).join(", ")}. Their customers&apos; cards are charged in the host&apos;s own name, and
        their fee is their own country&apos;s (it is shown on the sign-up form as soon as the country is picked). Off: these countries are not on the sign-up list, and no
        host can change her country to one. A host who is there already goes on as before: her calls, her members and her earnings are not touched.
      </p>
      <form action={sixCountriesSwitchAction} className="mt-2 space-y-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="sixCountries" defaultChecked={!current.sixCountriesOff} /> People can apply from the six countries
        </label>
        <button type="submit" className={button}>
          Save
        </button>
      </form>

      <h2 id="video-posts" className="mt-10 scroll-mt-4 text-lg font-semibold">Hosts&apos; videos as posts</h2>
      <p className="mt-1 text-sm opacity-70">
        {`Ticked: a host's new public videos on that network appear on her ${APP_NAME} page by themselves, played in the network's own player. Not ticked: that network is not read, and none of its videos is shown anywhere. A host can switch it off for herself on her Hosting page. ${APP_NAME} reads only the channel's public list of newest videos (no key is needed): whatever she publishes for everyone is shown, with no check of the video itself, except that a title with a word the message filter refuses is held back. A video she deletes or makes private leaves ${APP_NAME} a few hours later, once ${APP_NAME} has read her list twice without it.`}
      </p>
      <form action={postsSwitchAction} className="mt-2 space-y-2 text-sm">
        {POST_NETWORKS.map((network) => (
          <label key={network} className="flex items-center gap-2">
            <input type="checkbox" name={`posts-${network}`} defaultChecked={current.postsNetworks.includes(network)} /> {NETWORK_NAMES[network]}
          </label>
        ))}
        <button type="submit" className={button}>
          Save
        </button>
      </form>
      {videosFailing.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm" data-videos-failing>
          {videosFailing.map((failing) => (
            <li key={`${failing.userId}:${failing.network}`}>
              Could not be read for {POSTS.failingDays} days or longer: {NETWORK_NAMES[failing.network as keyof typeof NETWORK_NAMES] ?? failing.network} @{failing.nameKey}, since{" "}
              <LocalTime iso={failing.failingSince.toISOString()} dateOnly />.
            </li>
          ))}
        </ul>
      )}
      {videoPosts.length > 0 && (
        <>
          <p className="mt-4 text-sm opacity-70">
            The newest {videoPosts.length} videos kept. &quot;Hide&quot; takes one down for everyone, and it is never taken again. The host is not told.
          </p>
          <ul className="mt-2 space-y-2 text-sm" data-admin-video-posts>
            {videoPosts.map((post) => (
              <li key={post.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="min-w-0 break-words">
                  @{post.handle}:{" "}
                  <a href={post.address} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-2">
                    {post.words || "(no title)"}
                  </a>{" "}
                  ({post.networkName}, <LocalTime iso={post.publishedAt.toISOString()} dateOnly />
                  {post.state === "hidden" ? ", hidden by her" : post.state === "held" ? ", held back by a rule" : ""})
                </span>
                <form action={hideVideoPostAction}>
                  <input type="hidden" name="postId" value={post.id} />
                  <button type="submit" className={button}>
                    Hide
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Hosts' short text posts (plans/144-text-posts-by-hosts.md): the switch, the posts that wait, the newest posts, and the hosts who cannot post. */}
      <h2 id="text-posts" className="mt-10 scroll-mt-4 text-lg font-semibold">Hosts&apos; text posts</h2>
      {textPostsNotice && (
        <p role="status" className="mt-2 rounded border border-neutral-400 p-3 text-sm" data-text-posts-notice>
          {textPostsNotice}
        </p>
      )}
      <p className="mt-1 text-sm opacity-70">
        {`Ticked: a host who has passed the ID check can write short posts on her own page (up to ${TEXT_POSTS.wordsMax} characters, plain words, ${TEXT_POSTS.most} in ${TEXT_POSTS.withinHours} hours), and everyone who can see her page reads them. Not ticked: nobody can write one, and no text post is shown anywhere; nothing is deleted. Nobody at ${APP_NAME} reads a post before it shows: a post with a web address or a word the message filter refuses is not posted, and everything else is read here. "Take down" hides a post from everyone but her; she reads your words under it. "Show again" undoes it.`}
      </p>
      <p className="mt-1 text-sm opacity-70">
        {`When ${TEXT_POSTS.hideAtReporters} different people have reported a post, it is hidden by itself and waits here for you (only accounts at least ${TEXT_POSTS.reporterDays} days old, not paused and not closed, count). A post you show again is not hidden by reports a second time. A post she deletes while it is reported is gone for everyone, and waits here too. The second of her posts that you take down stops her posting until you let her again; nothing else of hers changes.`}
      </p>
      <form action={textPostsSwitchAction} className="mt-2 space-y-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="textPosts" defaultChecked={current.textPosts} /> Hosts can write text posts
        </label>
        <button type="submit" className={button}>
          Save
        </button>
      </form>
      {textPostsWaitingNow.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-semibold">Waiting for you ({textPostsWaitingNow.length})</h3>
          <ul className="mt-2 space-y-4 text-sm" data-admin-text-posts-waiting>
            {textPostsWaitingNow.map((post) => (
              <li key={post.id} className="rounded border border-neutral-400 p-3" data-admin-text-post={post.state}>
                <p>
                  @{post.handle} ({post.hostName}), <LocalTime iso={post.createdAt.toISOString()} />.{" "}
                  {post.state === "withdrawn" ? "She deleted it while it was reported: nobody sees it." : `Hidden by ${TEXT_POSTS.hideAtReporters} reports: only she sees it, greyed.`} Open reports about it: {post.reports}.
                </p>
                {/* Plain words, never a link. */}
                <p className="mt-1 rounded border border-neutral-400 p-2 break-words whitespace-pre-line">{post.words}</p>
                <div className="mt-1 flex flex-wrap items-end gap-x-3 gap-y-1">
                  <form action={post.state === "withdrawn" ? letTextPostGoAction : showTextPostAgainAction}>
                    <input type="hidden" name="postId" value={post.id} />
                    <button type="submit" className={button}>
                      {post.state === "withdrawn" ? "Let it go" : "Show again"}
                    </button>
                  </form>
                  <form action={takeDownTextPostAction} className="flex flex-wrap items-end gap-x-3 gap-y-1">
                    <input type="hidden" name="postId" value={post.id} />
                    <label>
                      Which rule (she reads this)
                      <input name="note" required maxLength={TEXT_POSTS.noteMax} className={`${field} block w-72 max-w-full`} />
                    </label>
                    <button type="submit" className={button}>
                      Take down
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {textPosts.length > 0 && (
        <>
          <p className="mt-4 text-sm opacity-70">The newest {textPosts.length} text posts.</p>
          <ul className="mt-2 space-y-4 text-sm" data-admin-text-posts>
            {textPosts.map((post) => (
              <li key={post.id} data-admin-text-post={post.state}>
                <p>
                  @{post.handle} ({post.hostName}), <LocalTime iso={post.createdAt.toISOString()} />
                  {post.state === "taken_down" ? `, taken down: ${post.note ?? ""}` : post.state === "cleared" ? ", shown again by you" : ""}
                  {post.reports > 0 ? `, open reports: ${post.reports}` : ""}
                </p>
                {/* Plain words, never a link. */}
                <p className="mt-1 rounded border border-neutral-400 p-2 break-words whitespace-pre-line">{post.words}</p>
                {post.state === "taken_down" ? (
                  <form action={showTextPostAgainAction} className="mt-1">
                    <input type="hidden" name="postId" value={post.id} />
                    <button type="submit" className={button}>
                      Show again
                    </button>
                  </form>
                ) : (
                  <form action={takeDownTextPostAction} className="mt-1 flex flex-wrap items-end gap-x-3 gap-y-1">
                    <input type="hidden" name="postId" value={post.id} />
                    <label>
                      Which rule (she reads this)
                      <input name="note" required maxLength={TEXT_POSTS.noteMax} className={`${field} block w-72 max-w-full`} />
                    </label>
                    <button type="submit" className={button}>
                      Take down
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {hostsStopped.length > 0 && (
        <>
          <p className="mt-4 text-sm opacity-70">Hosts who cannot post, because {TEXT_POSTS.strikes} of their posts were taken down.</p>
          <ul className="mt-2 space-y-2 text-sm" data-admin-text-posts-stopped>
            {hostsStopped.map((host) => (
              <li key={host.userId} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="min-w-0 break-words">
                  @{host.handle} ({host.hostName}), since <LocalTime iso={host.stoppedAt.toISOString()} />
                </span>
                <form action={letPostAgainAction}>
                  <input type="hidden" name="hostUserId" value={host.userId} />
                  <button type="submit" className={button}>
                    Let her post again
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Hosts' intro videos (plans/136-host-intro-video.md, rule 10): nobody at Connect looks at one before it shows, so staff can take one off. */}
      <h2 id="intro-videos" className="mt-10 scroll-mt-4 text-lg font-semibold">{INTRO_WORDS.staffTitle}</h2>
      <p className="mt-1 text-sm opacity-70">{INTRO_WORDS.staffAbout}</p>
      {introVideos.length === 0 ? (
        <p className="mt-2 text-sm">None.</p>
      ) : (
        <ul className="mt-2 space-y-2 text-sm" data-admin-intro-videos>
          {introVideos.map((video) => (
            <li key={video.hostUserId} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="min-w-0 break-words">
                @{video.handle} ({video.displayName}):{" "}
                <a href={postAddress("youtube", video.videoKey) ?? undefined} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-2">
                  the video at YouTube
                </a>
                {video.setAt && (
                  <>
                    , saved <LocalTime iso={video.setAt.toISOString()} dateOnly />
                  </>
                )}
              </span>
              <form action={removeIntroVideoAction}>
                <input type="hidden" name="hostUserId" value={video.hostUserId} />
                <input type="hidden" name="videoKey" value={video.videoKey} />
                <button type="submit" className={button}>
                  {INTRO_WORDS.remove}
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-lg font-semibold">Recent admin actions</h2>
      <ul className="mt-2 space-y-1 text-sm">
        {recent.map(({ action, adminName }) => (
          <li key={action.id}>
            <LocalTime iso={action.createdAt.toISOString()} />: {adminName}: {action.action}
            {action.detail ? ` (${action.detail})` : ""}
          </li>
        ))}
      </ul>
    </SitePage>
  );
}
