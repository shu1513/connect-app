import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { isNotNull } from "drizzle-orm";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { db, schema } from "@/db";
import { formatDuration } from "@/lib/format";
import { readNotice } from "@/lib/notice";
import { photoStates } from "@/lib/profiles/photo";
import { loadServerRecord } from "@/lib/quality-member/save";
import { spanWords } from "@/lib/quality-member/words";
import { unansweredRequests } from "@/lib/refunds/requests";
import { reportsWithPicture } from "@/lib/safety/report-picture";
import { reportedBackWords } from "@/lib/safety/report-words";
import { openReports, reportByNumber, REPORT_REASONS } from "@/lib/safety/reports";
import { KeptForCase } from "@/components/kept-for-case";
import { keptAmong, keptFor, keptRecords } from "@/lib/kept-for-case";
import { standInCard, standInCompare, standInRecord } from "@/lib/safety/stand-in";
import { newIdMarks } from "@/lib/safety/new-id";
import { byHandReports } from "@/lib/safety/stand-in-money";
import { STAND_IN, STAND_IN_WORDS, type StandInMoney } from "@/lib/safety/stand-in-words";
import { RULES } from "@/lib/terms";
import { requireAdmin } from "@/lib/session";
import { decideProfileAction, closeAccountAction } from "../people/actions";
import { closeReportAction, comparedByEyeAction, finishedByHandAction, hideVideoPostAction, liftPauseAction, pauseAction, warnAction } from "./actions";
import { isPostNetwork, postAddress } from "@/lib/posts/rules";
import { NETWORK_NAMES, postsStillKept } from "@/lib/posts/views";
import { textPostStates } from "@/lib/posts/text";
import { AdminFrame } from "../admin-frame";
import { KeptMessages } from "./kept-messages";
import { Restore, TakeDown } from "./text-post-row";
import { APP_NAME } from "@/lib/home/app-name";

export const metadata: Metadata = { title: "Reports" };

const CONTEXT_LABEL: Record<string, string> = { call: "a call", booking: "a request", profile: "a host's page", post: "a post of a host's diary", video: "a video shown as a post", textpost: "a host's text post", message: "a message" };

export default async function AdminReportsPage(props: PageProps<"/admin/reports">) {
  const admin = await requireAdmin();
  // What only a master may do is not drawn for a support person (plans/178-admin-for-a-support-team.md, part 3).
  const master = admin.role === "master";
  const notice = readNotice("/admin/reports", await props.searchParams);
  const [reports, byHand, paused] = await Promise.all([
    openReports(),
    byHandReports(),
    db.select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, reason: schema.user.pausedReason, since: schema.user.pausedAt }).from(schema.user).where(isNotNull(schema.user.pausedAt)),
  ]);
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
  // Where the reported text posts stand now: "Take this post down" is on the report while the post can be taken down, "Restore" once it is.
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
  // A host's new ID check that showed another ID than her first waits for staff's eye (plans/179, part 2): the card
  // says so, and the button carries which check staff looked at.
  const newIds = new Map(await Promise.all(reports.filter(({ report }) => report.reason === STAND_IN).map(async ({ report }) => [report.id, (await newIdMarks(db, report.reportedId)).byEyeAt] as const)));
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
    <AdminFrame>
      <h1 className="text-2xl font-semibold">Reports</h1>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      <h2 id="refund-requests" className="mt-8 scroll-mt-4 text-lg font-semibold">
        Refund requests waiting for an answer ({requests.length})
      </h2>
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
                Reason: {request.reason === "connection" ? "connection issue" : "something else"}
                {request.note ? `. "${request.note}"` : "."}
              </p>
              {serverRecords.get(request.id)?.any ? (
                <p className="mt-1" data-server-record>
                  Our server&apos;s own record, from the video service: the host&apos;s connection was poor or lost, while the customer&apos;s was good or excellent,
                  for {spanWords(serverRecords.get(request.id)!.hostBadCustomerFineSeconds)}. Both grades were known for {spanWords(serverRecords.get(request.id)!.bothKnownSeconds)} of the
                  call&apos;s {spanWords(serverRecords.get(request.id)!.callSeconds)}. The whole record is under Payments, Connection record.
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

      {byHand.length > 0 && (
        <>
          {/* Reports whose money the app could not finish (plans/179, part 1), open or closed: staff's email links here. */}
          <h2 id="money-by-hand" className="mt-8 scroll-mt-4 text-lg font-semibold">{STAND_IN_WORDS.byHandHeading} ({byHand.length})</h2>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {byHand.map((row) => (
              <li key={row.id} id={`money-R-${row.reference}`} className="flex scroll-mt-4 flex-wrap items-center gap-3 rounded border border-neutral-400 p-3" data-stand-in-by-hand={row.reference}>
                <span>
                  R-{row.reference}: {row.hostName}
                </span>
                {master && (
                <form action={finishedByHandAction}>
                  <input type="hidden" name="reportId" value={row.id} />
                  {/* Staff say which it is; the step checks it against the call's payments (reports.ts). */}
                  <input type="hidden" name="stands" value={row.taken ? "charged" : "not_charged"} />
                  <button type="submit" className="rounded border border-neutral-400 px-2 py-1">
                    {row.taken ? STAND_IN_WORDS.buttonStands : STAND_IN_WORDS.buttonFinished}
                  </button>
                </form>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 id="open-reports" className="mt-8 scroll-mt-4 text-lg font-semibold">Open reports ({reports.length})</h2>
      {reports.length === 0 ? (
        <p className="mt-3 text-sm opacity-70">Nothing is open.</p>
      ) : (
        <ul className="mt-3 space-y-6">
          {reports.map(({ report, reporterName, reported, profile, earlierReports, callsTogether, reportedBack, actions, kept }) => {
            const snapshot = JSON.parse(report.snapshot) as {
              booking?: { id?: string; note?: string; hostNote?: string | null; proposalNotes?: Array<{ note: string; invitation: boolean }> } | null;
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
                {snapshot.booking?.hostNote && <p className="mt-1 opacity-70">The host&apos;s note with her &ldquo;no&rdquo; said: &ldquo;{snapshot.booking.hostNote}&rdquo;</p>}
                {snapshot.booking?.proposalNotes?.map((one, index) => (
                  <p key={index} className="mt-1 opacity-70">
                    The host&apos;s note with {one.invitation ? "her invitation" : "the times she proposed"} said: &ldquo;{one.note}&rdquo;
                  </p>
                ))}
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
                    {/* Her words as they were when the post was reported. Plain words, never a link. */}
                    <p className="break-words whitespace-pre-line">{snapshot.textPost.words}</p>
                    {/* The buttons are here, on the report: the lists further down hold only the newest posts. */}
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                      {!textPostsNow.has(snapshot.textPost.id) ? (
                        <span className="opacity-70">{`This post is not on ${APP_NAME} any more.`}</span>
                      ) : textPostsNow.get(snapshot.textPost.id) === "taken_down" ? (
                        <>
                          <span className="opacity-70">This post is taken down.</span>
                          <Restore postId={snapshot.textPost.id} />
                        </>
                      ) : (
                        <TakeDown postId={snapshot.textPost.id} words={snapshot.textPost.words} label="Take this post down" />
                      )}
                    </div>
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
                          People
                        </Link>
                        .
                      </>
                    ) : photosNow.get(snapshot.photoId) === "locked" ? (
                      <>
                        That photo was removed and reported, and is kept. It is listed on{" "}
                        <Link href="/admin/people#photos" className="underline underline-offset-2">
                          People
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
                    In the call together: {formatDuration(standIn.togetherSeconds)}
                    {!standIn.final ? " so far (the call's record is not final yet)" : !standIn.addsUp ? " (the call's record does not add up)" : ""}.{" "}
                    {/* The app decides the charge by the call's record (plans/179, part 1): nothing here is staff's to decide. */}
                    <span data-stand-in-money>{report.moneyOutcome ? STAND_IN_WORDS.money[report.moneyOutcome as StandInMoney] : "The charge is not decided yet."}</span>
                  </p>
                )}
                {newIds.get(report.id) && (
                  <p className="mt-1 font-medium" data-new-id-waits>
                    The host did the ID check again: compare by eye.
                  </p>
                )}
                {withPicture.has(report.id) && (
                  <div className="mt-2" data-report-picture>
                    <p className="opacity-70">The reporter&apos;s picture</p>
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
                    <Link href={`/admin/requests/${snapshot.booking.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                      See the request
                    </Link>
                  </p>
                )}
                {actions.length > 0 && (
                  <p className="mt-1 opacity-70">
                    Earlier actions on this person:{" "}
                    {actions.map((a, index) => (
                      <span key={a.id}>
                        {index > 0 && "; "}
                        {a.action} (<LocalTime iso={a.createdAt.toISOString()} dateOnly />)
                      </span>
                    ))}
                  </p>
                )}

                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <form action={warnAction} className="min-w-0 rounded border border-neutral-500 p-3">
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
                  <form action={pauseAction} className="min-w-0 rounded border border-neutral-500 p-3">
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
                    <form action={decideProfileAction} className="min-w-0 space-y-1">
                      <input type="hidden" name="userId" value={report.reportedId} />
                      <input type="hidden" name="decision" value="suspended" />
                <label className="block text-sm">
                  To suspend: the rule
                  <select name="ruleKey" defaultValue="" className="mt-1 block max-w-full rounded border border-neutral-400 bg-transparent px-2 py-1">
                    <option value="">Choose a rule</option>
                    {ruleOptions}
                  </select>
                </label>
                <label className="block text-sm">
                  What happened, in a sentence (the person is told this)
                  <input name="reasonNote" maxLength={500} className="mt-1 block w-72 max-w-full rounded border border-neutral-400 bg-transparent px-2 py-1" />
                </label>
                      <button type="submit" className={button}>
                        Suspend their host profile
                      </button>
                    </form>
                  )}
                  {reported && !reported.closedAt && (
                    <form action={closeAccountAction} className="min-w-0 space-y-1">
                      {/* The same reminder as beside the People page's button (the Host Agreement, 17.5). */}
                      <p className="text-sm opacity-80">UK or Europe host: 30 days&apos; notice first (Host Agreement 17.5)</p>
                      <input type="hidden" name="email" value={reported.email} />
                <label className="block text-sm">
                  To close: the rule
                  <select name="ruleKey" defaultValue="" className="mt-1 block max-w-full rounded border border-neutral-400 bg-transparent px-2 py-1">
                    <option value="">Choose a rule</option>
                    <option value="own_request">At the person&apos;s own request (no rule)</option>
                    {ruleOptions}
                  </select>
                </label>
                <label className="block text-sm">
                  What happened, in a sentence (the person is told this)
                  <input name="reasonNote" maxLength={500} className="mt-1 block w-72 max-w-full rounded border border-neutral-400 bg-transparent px-2 py-1" />
                </label>
                      <button type="submit" className={`${button} border-red-600 text-red-600`}>
                        Close their account
                      </button>
                    </form>
                  )}
                </div>
                {report.reason === STAND_IN ? (
                  // The app closes this report by itself. Staff's one button is for a host who was compared by eye (plans/179, decision 10).
                  <form action={comparedByEyeAction} className="mt-3" data-stand-in-decision>
                    <input type="hidden" name="reportId" value={report.id} />
                    <input type="hidden" name="seenNewId" value={newIds.get(report.id)?.toISOString() ?? ""} />
                    {/* The newest report of this kind about this host on this page: the press answers those up to it, and none that came in since. */}
                    <input type="hidden" name="seenAt" value={new Date(Math.max(...reports.filter((one) => one.report.reportedId === report.reportedId && one.report.reason === STAND_IN).map((one) => one.report.createdAt.getTime()))).toISOString()} />
                    <button type="submit" className={button}>
                      {STAND_IN_WORDS.buttonByEye}
                    </button>
                  </form>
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

    </AdminFrame>
  );
}
