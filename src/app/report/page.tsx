import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readNotice } from "@/lib/notice";
import { publicPost } from "@/lib/projects/posts";
import { openPost } from "@/lib/posts/views";
import { openTextPost } from "@/lib/posts/text";
import { POST_WORDS } from "@/lib/posts/words";
import { endedScreenFor } from "@/lib/call-page/ended";
import { callStopState, reportReasonsFor } from "@/lib/safety/report-form";
import { REPORT_TEXT_MAX, REPORT_WORDS } from "@/lib/safety/report-words";
import { requireUser } from "@/lib/session";
import { sendReport } from "./actions";
import { SitePage } from "@/components/site-page";

export const metadata: Metadata = { title: "Report" };

/** The report form. Reached from a host's page, a request, a call's page, the screen after "End call now", a post of a host's diary, one of her videos, a text post she wrote, or a message of a conversation. */
export default async function ReportPage(props: PageProps<"/report">) {
  const user = await requireUser();
  const query = await props.searchParams;
  const context = (["call", "booking", "profile", "post", "video", "textpost", "message"] as const).find((c) => typeof query[c] === "string");
  if (!context) notFound();
  const contextId = String(query[context]);
  // A post that cannot be seen cannot be reported: removed, hidden, or with projects switched off for its host (plans/69, decision 6).
  if (context === "post" && !(await publicPost(contextId))) notFound();
  // The same for one of a host's videos shown as a post (plans/103-new-videos-as-posts.md).
  const video = context === "video" ? await openPost(contextId, user.id) : null;
  if (context === "video" && !video) notFound();
  // And for a text post she wrote (plans/144-text-posts-by-hosts.md): only one this person can see right now.
  const textPost = context === "textpost" ? await openTextPost(contextId, user.id) : null;
  // (She herself has no form for her own post: sending it would be refused.)
  if (context === "textpost" && (!textPost || textPost.hostId === user.id)) notFound();
  const notice = readNotice("/report", query);
  // Said only when true: the call really was ended with the button. And "has been ended for both" only once the
  // room is written down as closed; until then, "is being ended" (as in the phone app).
  const stop = context === "call" ? await callStopState(user.id, contextId) : "no";
  // For the customer of a call that is charged: that a report does not change the charge (plans/57-a-report-is-not-about-money.md),
  // with the one exception, where he may report that someone else took the call (plans/62-stand-in-hosts.md).
  const ended = context === "call" ? await endedScreenFor(user.id, contextId, new Date()) : null;
  const money = ended && ended !== "not_ended" ? ended.report.money : null;
  // The reasons depend on who asks and from where: "Someone else took my call" is only for the customer of a call he was in with the host.
  const reasons = await reportReasonsFor(user.id, context, contextId, new Date());
  const field = "mt-1 w-full rounded border border-neutral-400 bg-transparent px-3 py-2";

  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <h1 className="text-2xl font-semibold">{REPORT_WORDS.title}</h1>
      {stop !== "no" && (
        <p className="mt-2 text-sm">{stop === "stopped" ? REPORT_WORDS.stopped : REPORT_WORDS.stopping}</p>
      )}
      {money && <p className="mt-2 text-sm">{money}</p>}
      <p className="mt-2 text-sm opacity-70">
        {context === "video" ? POST_WORDS.aboutVideo : context === "post" || context === "textpost" ? REPORT_WORDS.aboutPost : REPORT_WORDS.aboutPerson} {REPORT_WORDS.readThe}{" "}
        <Link href="/rules" target="_blank" className="underline underline-offset-2">
          {REPORT_WORDS.rules}
        </Link>
        .
      </p>
      {video && (
        <p className="mt-2 text-sm" data-report-video>
          {video.hostName}: {video.post.words}
        </p>
      )}
      {textPost && (
        // Her words as plain words, with their line breaks, never as a link.
        <p className="mt-2 text-sm break-words whitespace-pre-line" data-report-text-post>
          {textPost.hostName}: {textPost.words}
        </p>
      )}
      {notice && (
        <p role="alert" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}
      <form action={sendReport} className="mt-6 space-y-4 text-sm">
        <input type="hidden" name="context" value={context} />
        <input type="hidden" name="contextId" value={contextId} />
        <label className="block">
          {REPORT_WORDS.what}
          <select name="reason" required className={field} defaultValue="">
            <option value="" disabled>
              {REPORT_WORDS.choose}
            </option>
            {reasons.map((reason) => (
              <option key={reason.key} value={reason.key}>
                {reason.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          {REPORT_WORDS.more}
          <textarea name="text" rows={5} maxLength={REPORT_TEXT_MAX} className={field} />
        </label>
        <button type="submit" className="w-full rounded bg-blue-600 px-4 py-2 font-medium text-white">
          {REPORT_WORDS.send}
        </button>
      </form>
      <p className="mt-6 text-sm opacity-70">{REPORT_WORDS.danger}</p>
    </SitePage>
  );
}
