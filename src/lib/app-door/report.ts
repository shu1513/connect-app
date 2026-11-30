/**
 * The report form for the phone app (plans/45-phone-apps/09-the-call.md, decision 9): the
 * website's form, in its words (src/lib/safety/report-words.ts), with its reasons and rules
 * (src/lib/safety/reports.ts). The app reports a person from a call, a request, a public page or
 * a message of a conversation (plans/45-phone-apps/17b-messages-between-two-people.md, decision 14);
 * it has no diary posts to report.
 */
import "server-only";
import { bookingFor } from "@/lib/booking/bookings";
import { endedScreenFor } from "@/lib/call-page/ended";
import { callStopState } from "@/lib/safety/report-form";
import { REPORT_TEXT_MAX, REPORT_WORDS } from "@/lib/safety/report-words";
import { REPORT_REASONS } from "@/lib/safety/reports";
import { mayBlockThrough } from "./booking";
import type { AppReportForm } from "./types";

/** Where the app can report from. */
export const APP_REPORT_PLACES = ["call", "booking", "profile", "message"] as const;
export type AppReportPlace = (typeof APP_REPORT_PLACES)[number];

/** The form. Like the website's page it shows itself for any place; whether the place is this person's to report from is decided when the report is sent. */
export async function reportFormFor(person: { id: string }, place: AppReportPlace, placeId: string): Promise<AppReportForm> {
  const stop = place === "call" ? await callStopState(person.id, placeId) : "no";
  // For the customer of a call that is charged: that a report does not change the charge (plans/57-a-report-is-not-about-money.md).
  const ended = stop !== "no" ? await endedScreenFor(person.id, placeId, new Date()) : null;
  const money = ended && ended !== "not_ended" && ended.report.money ? ` ${ended.report.money}` : "";
  return {
    title: REPORT_WORDS.title,
    stopped: stop === "stopped" ? `${REPORT_WORDS.stopped}${money}` : stop === "stopping" ? `${REPORT_WORDS.stopping}${money}` : null,
    words: REPORT_WORDS.aboutPerson,
    // The website's rules page speaks about things the apps do not have. The three places that have always led to it
    // keep the link; the form opened from a message, which is new, names no rules until the apps have a page of their own.
    rules: place === "message" ? null : { before: `${REPORT_WORDS.readThe} `, link: REPORT_WORDS.rules, after: "." },
    what: REPORT_WORDS.what,
    choose: REPORT_WORDS.choose,
    reasons: REPORT_REASONS.map((reason) => ({ key: reason.key, label: reason.label })),
    more: REPORT_WORDS.more,
    textMax: REPORT_TEXT_MAX,
    send: REPORT_WORDS.send,
    danger: REPORT_WORDS.danger,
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
