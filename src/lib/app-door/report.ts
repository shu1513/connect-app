/**
 * The report form for the phone app (plans/45-phone-apps/09-the-call.md, decision 9): the
 * website's form, in its words (src/lib/safety/report-words.ts), with its reasons and rules
 * (src/lib/safety/reports.ts). The app reports a person from a call, a request, a public page or
 * a message of a conversation (plans/45-phone-apps/17b-messages-between-two-people.md, decision 14),
 * a host's video shown as a post (plans/103-new-videos-as-posts.md, part 3), or a host's short text post
 * (plans/144-text-posts-by-hosts.md, part 4); it has no diary posts to report.
 *
 * Every sentence is in the asker's language (plans/171-the-app-in-your-language/04-everything-else.md, piece 4g):
 * the areas "report" and "report-terms", with "Report" from the area "videos".
 */
import "server-only";
import { bookingFor } from "@/lib/booking/bookings";
import { endedScreenFor } from "@/lib/call-page/ended";
import { callStopState, reportReasonsFor } from "@/lib/safety/report-form";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { PICTURE } from "@/lib/projects/rules";
import { aboutSaid, isAboutAPost, NO_PICTURE_REASONS, pictureSaid, REPORT_TEXT_MAX, rulesParts } from "@/lib/safety/report-words";
import { words } from "@/words/areas";
import { reportSaidIn } from "@/lib/safety/said";
import { mayBlockThrough } from "./booking";
import type { AppReportForm } from "./types";

/** Where the app can report from. */
export const APP_REPORT_PLACES = ["call", "booking", "profile", "message", "video", "textpost"] as const;
export type AppReportPlace = (typeof APP_REPORT_PLACES)[number];

/** The form. Like the website's page it shows itself for any place; whether the place is this person's to report from is decided when the report is sent. */
export async function reportFormFor(person: { id: string }, place: AppReportPlace, placeId: string, language: Language = ENGLISH): Promise<AppReportForm> {
  const report = reportSaidIn(language);
  const { own } = report;
  const stop = place === "call" ? await callStopState(person.id, placeId) : "no";
  // For the customer of a call that is charged: that a report does not change the charge (plans/57-a-report-is-not-about-money.md),
  // with the one exception, where he may report that someone else took the call (plans/62-stand-in-hosts.md).
  // (Asked as the apps ask it, so that the website's own question before a block, which names a contribution, is
  // not even made here. Only the sentence about the money is read from it.)
  const ended = place === "call" ? await endedScreenFor(person.id, placeId, new Date(), { memberships: false }, language) : null;
  const said = ended && ended !== "not_ended" ? ended.report.money : null;
  // (A whole sentence of its own after the first, in the same language.)
  const money = said ? ` ${said}` : "";
  return {
    title: report.shared.report,
    // (A call that ran to its end has only the sentence about the money, when there is one.)
    stopped: stop === "stopped" ? `${own.stopped}${money}` : stop === "stopping" ? `${own.stopping}${money}` : said,
    // A report about a video is about the video: it blocks nobody, and the form does not say it would (plans/103).
    // So is a report about a host's text post (plans/144-text-posts-by-hosts.md, part 4).
    words: aboutSaid(report, place === "video" ? "video" : place === "textpost" ? "post" : "person"),
    // The website's rules page speaks about things the apps do not have. The three places that have always led to it
    // keep the link; the form opened from a message, which is new, names no rules until the apps have a page of their own.
    // ("Read the rules." is one sentence, cut at its link: a language puts the link where it belongs.)
    rules: place === "message" || place === "video" || place === "textpost" ? null : rulesParts(report),
    what: own.what,
    choose: own.choose,
    // The reasons depend on who asks and from where: "Someone else took my call" is only for the customer of a call he was in with the host.
    reasons: await reportReasonsFor(person.id, place, placeId, new Date(), language),
    more: own.more,
    textMax: REPORT_TEXT_MAX,
    send: own.send,
    danger: own.danger,
    // One picture, chosen on the form, as on the website's (plans/203-after-a-bad-call.md, part C). Never for a report about a post.
    picture: isAboutAPost(place) ? null : { add: pictureSaid(report).title, change: pictureSaid(report).change, wrongKind: words(language, "photo-refusals").wrongKind, tooLarge: words(language, "photo-refusals").tooLarge, maxBytes: PICTURE.uploadMaxBytes, noReasons: [...NO_PICTURE_REASONS] },
  };
}

/**
 * Whether the app takes a report from this place. From a request only if it is this person's and
 * was really sent, or became a call: the test by which the request's page offers "Report" and
 * "Block" (`mayBlockThrough`). A report also blocks, and a request that stopped at its card step
 * never reached the host: neither of the two has anything of the other's through it.
 *
 * A request that does not exist, one that is somebody else's and one that was never sent are all
 * refused here, before anything else about the report is looked at, so that the three get the
 * very same answer and cannot be told apart.
 */
export async function appMayReportFrom(person: { id: string }, place: AppReportPlace, placeId: string): Promise<boolean> {
  if (place !== "booking") return true;
  const found = await bookingFor(placeId, person.id);
  return found !== null && mayBlockThrough(found.booking);
}
