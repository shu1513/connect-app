import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { APP_REPORT_PLACES, appMayReportFrom, reportFormFor, type AppReportPlace } from "@/lib/app-door/report";
import type { AppReportSent } from "@/lib/app-door/types";
import { isUuid } from "@/lib/booking/rules";
import { errorSummary } from "@/lib/email";
import { messagePlace } from "@/lib/safety/kept-messages";
import { hostProfileSaidIn } from "@/lib/profiles/host-profile-said";
import { idChoiceShownFor } from "@/lib/safety/id-offer";
import { reportedOf, sendReportFor } from "@/lib/safety/report-form";
import { takesPicture } from "@/lib/safety/report-picture";
import { ReportError } from "@/lib/safety/reports";
import { blockSaidIn, reportSaidIn } from "@/lib/safety/said";
import { words } from "@/words/areas";

const isPlace = (value: unknown): value is AppReportPlace => typeof value === "string" && (APP_REPORT_PLACES as readonly string[]).includes(value);
/** What names the place: an id as the database makes them for a call or a request; for a host's page her handle (short, and nothing but letters, digits, "-" and "_"); for a message its conversation's id and its number ("<id>/<number>"). */
const isPlaceId = (place: AppReportPlace, value: unknown): value is string =>
  typeof value === "string" && (place === "profile" ? /^[A-Za-z0-9_-]{1,80}$/.test(value) : place === "message" ? messagePlace(value) !== null : isUuid(value));

/**
 * The report form, from the phone app (plans/45-phone-apps/09-the-call.md, decision 9), on the
 * very functions the website's form uses:
 *
 *   GET  /api/app/report?call=<id> | ?booking=<id> | ?profile=<handle> | ?message=<conversation>/<number> | ?video=<id>   the form
 *   POST /api/app/report   { place, id, reason, text }                   send the report
 *
 * For anyone signed in, a paused person too (as on the website). Who the report is about is
 * worked out on the server from the place; the app never names a person. Reporting a person
 * also blocks them, as the form says. A report from a request is taken only once that request
 * was really sent, or became a call. A report from a message is taken only from one of the
 * conversation's two people, about a message of the other one that is still there; it keeps its
 * copy of the messages around it, as on the website.
 *
 * These addresses are not under the apps' switch for messages: a report that someone was
 * writing when the switch moved still goes through
 * (plans/45-phone-apps/17b-messages-between-two-people.md, decision 3).
 *
 * The form, the thank-you and every refusal are in the asker's language (plans/171, part 4, piece 4g). What is
 * saved is the reason's key and the text as it was typed, whatever language the form was read in.
 */
/**
 * The door lets someone with terms still to accept through at a safety address, because a new version can take
 * effect in the middle of a call (plans/91). Here that holds for a report about a call only, which is what follows
 * "End call now". A report about a profile, a request or a message waits until the terms are accepted, as before.
 */
const termsFirst = (person: { welcomed: boolean }, place: AppReportPlace) => !person.welcomed && place !== "call";

export async function GET(request: Request) {
  // Also for a copy of the app that has become too old meanwhile: reporting follows "End call now", which such a copy can still press.
  const asked = await appRequest(request, "member", { safety: true });
  if (asked instanceof Response) return asked;
  const query = new URL(request.url).searchParams;
  const places = APP_REPORT_PLACES.filter((place) => query.has(place));
  // Exactly one place, and a thing that can be one.
  if (places.length !== 1 || !isPlaceId(places[0], query.get(places[0]))) return refuse("not_found", undefined, undefined, asked.language);
  if (termsFirst(asked.person!, places[0])) return refuse("welcome_needed", undefined, undefined, asked.language);
  return answer(await reportFormFor(asked.person!, places[0], query.get(places[0])!, asked.language));
}

export async function POST(request: Request) {
  // Also for a copy of the app that has become too old meanwhile: reporting follows "End call now", which such a copy can still press.
  const asked = await appRequest(request, "member", { safety: true });
  if (asked instanceof Response) return asked;
  const sent: unknown = await request.json().catch(() => null);
  const given = (sent !== null && typeof sent === "object" ? sent : {}) as { place?: unknown; id?: unknown; reason?: unknown; text?: unknown };
  if (!isPlace(given.place) || !isPlaceId(given.place, given.id) || typeof given.reason !== "string" || (given.text !== undefined && typeof given.text !== "string")) return refuse("not_valid", undefined, undefined, asked.language);
  if (termsFirst(asked.person!, given.place)) return refuse("welcome_needed", undefined, undefined, asked.language);
  try {
    // A request that never reached the host (it stopped at its card step) is no place to report from: answered
    // exactly as a request that does not exist, or is not this person's, and before the form's own checks, so the
    // three cannot be told apart. The same test as the "Report" link on the request's page.
    if (!(await appMayReportFrom(asked.person!, given.place, given.id))) return refuse("not_valid", words(asked.language, "booking-refusals").requestNotFound, undefined, asked.language);
    const { notice, receipt, reference } = await sendReportFor(asked.person!.id, { context: given.place, contextId: given.id, reason: given.reason, text: typeof given.text === "string" ? given.text : "" }, new Date(), asked.language);
    // Where the website would show its receipt (the block that follows a report did not go through cleanly), the
    // app gets the same: the report's number, and the words of the button that blocks the person it was about.
    // And the button "Add a picture on the website", which opens the report's own page in the phone's browser
    // (plans/62-stand-in-hosts.md, part 2, decision 17). Not for the two reasons that take no picture.
    const said = reportSaidIn(asked.language);
    // A picture chosen on the app's form is sent right after the report, to the report's own address (plans/203, part C).
    const picture = takesPicture({ context: given.place, reason: given.reason })
      ? { button: said.own.picture.onWebsite, href: `/report/saved/${reference}`, upload: `/api/app/report/saved/${reference}/picture`, lost: words(asked.language, "report-refusals").pictureNotAdded }
      : null;
    // A host's ID choice, when this report made it two of the people of her last calls (plans/203, part B). The
    // report stands whether or not this can be read.
    const reported = await reportedOf(asked.person!.id, reference).catch(() => null);
    // (Not for a paused person: the Hosting address that saves it is for an account that is not paused.)
    const choice = reported && !asked.person!.paused && (await idChoiceShownFor(asked.person!.id, reported).catch(() => false)) ? hostProfileSaidIn(asked.language) : null;
    // ("Block this person" is a block's word: the area "block".)
    const body: AppReportSent = { notice, receipt: receipt ? { reference, words: said.terms.receiptBlock, button: blockSaidIn(asked.language).own.labelNobody } : null, picture, idChoice: choice ? { title: choice.said.verifiedTitle, label: choice.said.verifiedLabel, save: choice.smallSave } : null };
    return answer(body);
  } catch (error) {
    // Not taken, in the form's own sentence ("Choose a reason.", "Call not found.", the day's limit).
    if (error instanceof ReportError) return refuseWith("not_valid", error, asked.language);
    // Anything else: the report may or may not have been written down (the block that follows it can fail by
    // itself), so it is not said that it was not.
    // Never the error itself: a database error carries the statement's values, which here are what the reporter wrote.
    console.error(`[safety] a report from the app failed (${errorSummary(error)})`);
    return new Response(null, { status: 503, headers: { "cache-control": "private, no-store" } });
  }
}
