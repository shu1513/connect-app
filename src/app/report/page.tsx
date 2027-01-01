import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readNotice } from "@/lib/notice";
import { publicPost } from "@/lib/projects/posts";
import { openPost } from "@/lib/posts/views";
import { openTextPost } from "@/lib/posts/text";
import { endedScreenFor } from "@/lib/call-page/ended";
import { viewerLanguage } from "@/lib/language";
import { callStopState, reportReasonsFor } from "@/lib/safety/report-form";
import { PICTURE } from "@/lib/projects/rules";
import { aboutSaid, isAboutAPost, NO_PICTURE_REASONS, pictureSaid, REPORT_TEXT_MAX, rulesParts } from "@/lib/safety/report-words";
import { words } from "@/words/areas";
import { reportSaidIn } from "@/lib/safety/said";
import { requireUser } from "@/lib/session";
import { ReportForm } from "./report-form";
import { SitePage } from "@/components/site-page";

export async function generateMetadata(): Promise<Metadata> {
  return { title: reportSaidIn(await viewerLanguage()).shared.report };
}

/**
 * The report form. Reached from a host's page, a request, a call's page, the screen after "End call now", a post of a host's diary, one of her videos, a text post she wrote, or a message of a conversation.
 *
 * In the reader's language (plans/171-the-app-in-your-language/04-everything-else.md, piece 4g: the areas "report"
 * and "report-terms"; "Report" is the word under a host's video, the area "videos"). What the reader types is
 * saved as typed, and the reason as its key: the founder reads her own English label for it.
 */
export default async function ReportPage(props: PageProps<"/report">) {
  const user = await requireUser();
  const language = await viewerLanguage();
  const said = reportSaidIn(language);
  const { own } = said;
  // "Read the rules.": one sentence, cut at its link.
  const rules = rulesParts(said);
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
  const ended = context === "call" ? await endedScreenFor(user.id, contextId, new Date(), undefined, language) : null;
  const money = ended && ended !== "not_ended" ? ended.report.money : null;
  // The reasons depend on who asks and from where: "Someone else took my call" is only for the customer of a call he was in with the host.
  const reasons = await reportReasonsFor(user.id, context, contextId, new Date(), language);
  const pictures = pictureSaid(said);
  const photo = words(language, "photo-refusals");

  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <h1 className="text-2xl font-semibold">{said.shared.report}</h1>
      {stop !== "no" && (
        <p className="mt-2 text-sm">{stop === "stopped" ? own.stopped : own.stopping}</p>
      )}
      {money && <p className="mt-2 text-sm">{money}</p>}
      <p className="mt-2 text-sm opacity-70">
        {aboutSaid(said, context === "video" ? "video" : context === "post" || context === "textpost" ? "post" : "person")} {rules.before}
        <Link href="/rules" target="_blank" className="underline underline-offset-2">
          {rules.link}
        </Link>
        {rules.after}
      </p>
      {video && (
        <p dir="auto" className="mt-2 text-sm" data-report-video>
          {video.hostName}: {video.post.words}
        </p>
      )}
      {textPost && (
        // Her words as plain words, with their line breaks, never as a link.
        <p dir="auto" className="mt-2 text-sm break-words whitespace-pre-line" data-report-text-post>
          {textPost.hostName}: {textPost.words}
        </p>
      )}
      {notice && (
        <p role="alert" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}
      <ReportForm
        context={context}
        contextId={contextId}
        reasons={reasons.map((reason) => ({ key: reason.key, label: reason.label }))}
        textMax={REPORT_TEXT_MAX}
        // One picture, chosen here (plans/203-after-a-bad-call.md, part C). Never for a report about a post.
        picture={isAboutAPost(context) ? null : { noReasons: NO_PICTURE_REASONS, maxBytes: PICTURE.uploadMaxBytes, said: { add: pictures.title, change: pictures.change, wrongKind: photo.wrongKind, tooLarge: photo.tooLarge } }}
        said={{ what: own.what, choose: own.choose, more: own.more, send: own.send }}
      />
      <p className="mt-6 text-sm opacity-70">{own.danger}</p>
    </SitePage>
  );
}
