/**
 * Reports, and what the founder does with them: close with a note, warn,
 * pause an account, lift a pause. (Suspending a host and closing an account
 * already exist and are used from the same page.)
 */
import { ACCOUNT_PAUSE, queueCanResumeEmail } from "@/lib/membership/emails";
import { cleanUpEndedMemberships, pauseMembershipsOf } from "@/lib/membership/state";
import { pauseContributionsOf, resumeContributionsOf } from "@/lib/contributions/account-pause";
import { letGoAll } from "@/lib/contributions/ending";
import { and, desc, eq, gt, isNotNull, isNull, lt, ne, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { errorSummary, queueEmail } from "@/lib/email";
import { lockCalendar, lockMonthsOfCall } from "@/lib/membership/locks";
import { receiverLanguages } from "@/lib/receiver-language";
import { RULES, SUPPORT_EMAIL } from "@/lib/terms";
import { endRequestsAndCallsOf } from "@/lib/profiles/closing";
import { photosOf } from "@/lib/profiles/photo";
import { approveIfReadyIn, lockedProfile, publicProfile } from "@/lib/profiles/profiles";
import { liftSuspectedByReport, lockPost, markSuspectedByReport } from "@/lib/projects/picture-steps";
import { picturesOf } from "@/lib/projects/pictures";
import { publicPost } from "@/lib/projects/posts";
import { linksOf } from "@/lib/projects/rules";
import { hasBlocked } from "@/lib/follows/follows";
import { recordAdminAction } from "./audit";
import { AUTO_PAUSE, type PauseCause } from "./auto-pause-rules";
import { block } from "./blocks";
import { safetyEmailSaid } from "./email-said";
import { idPictureGone, tellHostOfFaceChecks } from "./face-check";
import { FACE_WORDS, holdHostEmail } from "./face-words";
import { holdOf, liftHoldIn } from "./hold";
import { switches } from "./switches";
import type { FaceServices } from "./face-services";
import { askForNewId, clearNewIdMarks, holdHostLine, newIdMarks, tellStaffOfNewId } from "./new-id";
import { keepMessages, type KeptSummary, keptSummaries, MessageGoneError, reportableMessage } from "./kept-messages";
import { isRuleKey, pausedEmail, reportClosedEmail, warningEmail, type PauseWhy } from "./person-emails";
import { isAboutAPost, type ReportBlock, type ReportedBack, REPORT_TEXT_MAX } from "./report-words";
import { openPost } from "@/lib/posts/views";
import { hideAtThreeReports, holdTextPost, openTextPost } from "@/lib/posts/text";
import { TEXT_POST_PLACE } from "@/lib/posts/text-rules";
import { reallyPaidCall } from "./paid-call";
import { holdMoneyForStandIn, standInRefusal, standInReporters } from "./stand-in";
import { handStands, settleStandInMoney, tellReporter } from "./stand-in-money";
import { STAND_IN, STAND_IN_BY_EYE, STAND_IN_WORDS, type StandInMoney } from "./stand-in-words";
import { APP_NAME } from "@/lib/home/app-name";
import { Refusal } from "@/lib/home/refusal";
import { BOOKING_REFUSALS } from "@/lib/booking/refusal-words";
import { ENDED_REFUSALS } from "@/lib/call-page/ended-refusals";
import { PROJECT_REFUSALS } from "@/lib/projects/refusal-words";
import { REFUND_REFUSALS } from "@/lib/refunds/refusal-words";
import { REPORT_REFUSALS } from "./report-sentences";

/**
 * A report was not taken, or a step of the founder's was refused, in a sentence that can be read. Nothing was changed.
 *
 * A refusal that can know its sentence (plans/171-the-app-in-your-language/04-everything-else.md, piece 4a; part
 * 2, rule 3): one made from an entry of a words object in an area ending "-refusals" and the values of its blanks
 * is said in the reader's language by whoever catches it (`refusalSaid`, src/words/said.ts; `refuseWith` at the
 * phone apps' door). What a person's report is refused with is made that way (piece 4g): the area
 * "report-refusals", and four sentences other refusal areas already hold ("Call not found.", "Request not found.",
 * "Post not found.", "Choose a reason."). What the founder's own steps are refused with is a finished text, shown
 * as it is, in English: only she reads it.
 */
export class ReportError<T extends string = string> extends Refusal<T> {}

export const REPORT_REASONS = [
  { key: "impersonation", label: "Pretending to be someone else", urgent: false },
  { key: "sexual", label: "Nudity or sexual content", urgent: false },
  { key: "under18", label: "Someone under 18", urgent: true },
  { key: "threats", label: "Harassment or threats", urgent: true },
  { key: "offsite", label: `Asked to pay outside ${APP_NAME}`, urgent: false },
  // Only for the customer of a call he was in together with the host (plans/62-stand-in-hosts.md, part 1): everyone
  // else is not shown it (`reportReasonsFor`, report-form.ts), and the server refuses it. The one reason that holds money.
  { key: STAND_IN, label: "Someone else took my call", urgent: true },
  { key: "other", label: "Something else", urgent: false },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["key"];

// The labels are the founder's: her list of reports and her urgent email read them, in English. The person who
// reports reads each reason in their own language, by its key (`reasonSaid`, ./report-words.ts; the area "report").
// Only the key is saved.

/**
 * A reason as the founder's urgent email names it: its label in the table above, found by the reason's key, in
 * small letters. The founder reads English whatever language the reporter read the form in, so the email asks this
 * table by the key and never takes the words a form showed (plans/171, part 4, piece 4a).
 */
export const reasonForStaff = (key: ReportReason): string => REPORT_REASONS.find((one) => one.key === key)!.label.toLowerCase();

const TEXT_MAX = REPORT_TEXT_MAX;
const REPORTS_PER_DAY = 10;

/** What a report about a post says when the post cannot be seen (any more) by the person reporting it. The sentence stands once, among what a host's project is refused with. */
export const POST_NOT_FOUND = PROJECT_REFUSALS.postNotFound;

/** What a report from a request says when the request is not this person's to report from. The sentence stands once, among what asking for a call is refused with. */
export const REQUEST_NOT_FOUND = BOOKING_REFUSALS.requestNotFound;

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** Who a report from this place is about, checked on the server. The browser only says where the report was made. */
async function reportedPersonFor(reporterId: string, context: string, contextId: string): Promise<{ reportedId: string; snapshot: Record<string, unknown> }> {
  if (context === "call") {
    const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, contextId));
    if (!call || (call.hostId !== reporterId && call.customerId !== reporterId)) throw new ReportError(ENDED_REFUSALS.callNotFound);
    const [booking] = await db.select({ note: schema.bookings.note, id: schema.bookings.id }).from(schema.bookings).where(eq(schema.bookings.callId, call.id));
    const reportedId = call.hostId === reporterId ? call.customerId : call.hostId;
    return {
      reportedId,
      snapshot: {
        // `endedNowBy`: who ended it with "End call now" ("host" or "customer"). Null with `safetyEndedAt` set: the earlier button, whose money the founder decides.
        call: { id: call.id, startsAt: call.startsAt, endsAt: call.endsAt, safetyEndedAt: call.safetyEndedAt, safetyEndedBy: call.safetyEndedBy, endedNowBy: call.endedNowBy },
        booking: booking ? { id: booking.id, note: booking.note } : null,
        // The id of the photo the reported person had (plans/35). The photo itself is not copied: one they remove or replace afterwards is gone.
        photoId: (await photosOf([reportedId])).get(reportedId) ?? null,
      },
    };
  }
  if (context === "booking") {
    const [booking] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, contextId));
    if (!booking || (booking.hostId !== reporterId && booking.customerId !== reporterId)) throw new ReportError(REQUEST_NOT_FOUND);
    const reportedId = booking.hostId === reporterId ? booking.customerId : booking.hostId;
    // Her own words about this request (plans/155, rule 28): with a "no", and with times she proposed or an invitation.
    const proposed = await db.select({ note: schema.timeProposals.note, invitation: schema.timeProposals.invitation }).from(schema.timeProposals).where(and(eq(schema.timeProposals.bookingId, booking.id), isNotNull(schema.timeProposals.note)));
    return {
      reportedId,
      snapshot: {
        booking: { id: booking.id, startsAt: booking.startsAt, lengthMinutes: booking.lengthMinutes, note: booking.note, stage: booking.stage, hostNote: booking.hostNote, proposalNotes: proposed.map((one) => ({ note: one.note, invitation: one.invitation })) },
        // As for a call: the id of the photo the reported person had.
        photoId: (await photosOf([reportedId])).get(reportedId) ?? null,
      },
    };
  }
  if (context === "profile") {
    // Only a page anyone can see can be reported from its address; a hidden or waiting profile gives nothing away.
    const profile = await publicProfile(contextId);
    if (!profile) throw new ReportError(REPORT_REFUSALS.profileNotFound);
    // With the id of the photo that was showing (plans/29). The photo itself is not copied: one the host removes or replaces afterwards is gone.
    return { reportedId: profile.userId, snapshot: { photoId: (await photosOf([profile.userId])).get(profile.userId) ?? null } };
  }
  if (context === "post") {
    // A post of a host's diary. Only one the reporter can really see: removed and hidden posts, and
    // posts on a page that is not open, give nothing away. What it said is kept, since she can change it.
    const found = await publicPost(contextId);
    if (!found) throw new ReportError(POST_NOT_FOUND);
    return {
      reportedId: found.project.hostId,
      // With the ids of the pictures that were showing. The pictures themselves are not copied: one the host removes afterwards is gone.
      snapshot: {
        post: { id: found.post.id, projectId: found.project.id, projectName: found.project.name, text: found.post.text, links: linksOf(found.post.links), writtenAt: found.post.createdAt, pictures: ((await picturesOf([found.post.id])).get(found.post.id) ?? []).map((picture) => picture.id) },
      },
    };
  }
  if (context === "video") {
    // One of a host's videos shown as a post (plans/103-new-videos-as-posts.md). Only one that anyone can see right
    // now. Which video it was and what its title said are kept: the post's own line may be gone tomorrow.
    const found = await openPost(contextId, reporterId);
    if (!found) throw new ReportError(POST_NOT_FOUND);
    return {
      reportedId: found.hostId,
      snapshot: { video: { id: found.post.id, network: found.post.network, number: found.itemKey, address: found.post.address, title: found.post.words, publishedAt: found.post.publishedAt } },
    };
  }
  if (context === TEXT_POST_PLACE) {
    // A short text post a host wrote (plans/144-text-posts-by-hosts.md). Only one the reporter can really see right
    // now, so someone she blocked, or who blocked her, cannot report it. Its words are kept as they were: the post
    // itself may be deleted tomorrow.
    const found = await openTextPost(contextId, reporterId);
    if (!found) throw new ReportError(POST_NOT_FOUND);
    return { reportedId: found.hostId, snapshot: { textPost: { id: found.id, words: found.words, writtenAt: found.createdAt } } };
  }
  if (context === "message") {
    // A message of a conversation (plans/49-messaging.md, decision 22): only one of its two people, and only a
    // message of the other one that is still there. Here only who it is about is worked out; what is kept with
    // the report is read inside the report's own step, under the conversation's lock (`keepMessages`), and never
    // goes into this copy: the founder's list reads every open report whole.
    const found = await reportableMessage(db, reporterId, contextId);
    if (!found) throw new ReportError(REPORT_REFUSALS.messageGone);
    return { reportedId: found.writerId, snapshot: { message: { conversationId: found.conversationId, number: found.number } } };
  }
  throw new ReportError(REPORT_REFUSALS.notUnderstood);
}

export type ReportOutcome = {
  reference: number;
  reportedId: string;
  block: ReportBlock;
  callsNotCancelled: number;
  /**
   * For a report "Someone else took my call": what the app decided about the call's money right away, or "later"
   * while the call's record is not final yet (the customer is then emailed it). Null for every other report.
   */
  standIn: StandInMoney | "later" | null;
};

/**
 * Files a report. Reporting a person (from a call, a request or their page) also blocks them for
 * the reporter. Reporting a post of a diary does not: it is about what was written, and a block
 * would end things between the two that the reporter did not ask to end (plans/23, choice G).
 * Urgent reports email every admin at once.
 *
 * A report about a host's text post is written and counted with the post's line held: the third
 * different person's report hides the post until the founder has looked (plans/144-text-posts-by-hosts.md, M5).
 *
 * No report touches money, whoever made it and whoever ended the call: a report is about safety
 * (plans/57-a-report-is-not-about-money.md). With one exception, made on purpose: "Someone else
 * took my call" (plans/62-stand-in-hosts.md, part 1). In the report's own step it marks the call's
 * money that is on hold for review, so nothing is charged until the app has decided it by the
 * call's record (plans/179, part 1: stand-in-money.ts); and a second such report about a host,
 * from a different customer, pauses her at once.
 */
/** How many reports this person made in the last 24 hours: the daily limit counts them. */
async function reportsToday(reader: Pick<typeof db, "select">, reporterId: string, now: Date): Promise<number> {
  const [{ today }] = await reader
    .select({ today: sql<number>`count(*)::int` })
    .from(schema.reports)
    .where(and(eq(schema.reports.reporterId, reporterId), gt(schema.reports.createdAt, new Date(now.getTime() - 24 * 3_600_000))));
  return today;
}

export async function createReport(input: { reporterId: string; context: string; contextId: string; reason: string; text: string; now: Date; /** Only the check scripts: a pretended Stripe for the look at the host's ID picture. */ faceServices?: Pick<FaceServices, "idPictureLost"> }): Promise<ReportOutcome> {
  const reason = REPORT_REASONS.find((r) => r.key === input.reason);
  if (!reason) throw new ReportError(REFUND_REFUSALS.chooseReason);
  const text = input.text.replace(/\s+/g, " ").trim();
  if (text.length > TEXT_MAX) throw new ReportError(REPORT_REFUSALS.tooLong, { max: TEXT_MAX });
  const standIn = reason.key === STAND_IN;
  if (standIn && input.context !== "call") throw new ReportError(REPORT_REFUSALS.standInNotForYou);
  // A report about a text post names it by the post's own number as the database spells it: it is counted by it.
  const textPostId = input.context === TEXT_POST_PLACE ? input.contextId.toLowerCase() : null;
  const { reportedId, snapshot } = await reportedPersonFor(input.reporterId, input.context, input.contextId);
  if (reportedId === input.reporterId) throw new ReportError(REPORT_REFUSALS.self);
  const [profile] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, reportedId));
  const full = { ...snapshot, profile: profile ? { displayName: profile.displayName, handle: profile.handle, about: profile.about } : null };
  // "Someone else took my call": looked up once, before the report's own step (it asks Stripe), whether Stripe still
  // has the picture of the host's face. If it clearly has not, she is asked for a new ID check in that step, and her
  // one email says so (plans/179, part 2).
  // Only for a report that is going to be taken: who may make it and the daily limit are asked here first, and again
  // in the report's step with the call held. A report that is refused never makes the app ask Stripe about a host.
  let goneCheck: string | null = null;
  if (standIn) {
    const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, input.contextId));
    const taken = call && !(await standInRefusal(db, input.reporterId, call, input.now)) && (await reportsToday(db, input.reporterId, input.now)) < REPORTS_PER_DAY;
    if (taken) goneCheck = await idPictureGone(reportedId, input.faceServices);
  }

  const report = await db.transaction(async (tx) => {
    // One reporter at a time, so many reports sent at the same moment cannot slip past the daily limit together.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`reports:${input.reporterId}`}))`);
    // "Someone else took my call": the call's months and its row are held from here on, as the step that takes the
    // money holds them, so the report comes before the money is taken or after it, never in the middle. Who may
    // make it is decided here, with those held: only the call's customer, once, who was in the room with the host.
    let callId: string | null = null;
    if (standIn) {
      await lockMonthsOfCall(tx, input.contextId);
      const [call] = await tx.select().from(schema.calls).where(eq(schema.calls.id, input.contextId)).for("update");
      const refusal = call ? await standInRefusal(tx, input.reporterId, call, input.now) : new Refusal(REPORT_REFUSALS.standInNotForYou);
      // (The same sentence of the area "report-refusals", with the report's number where it names one.)
      if (refusal) throw new ReportError(refusal.sentence, refusal.values);
      callId = call.id;
    }
    const today = await reportsToday(tx, input.reporterId, input.now);
    if (today >= REPORTS_PER_DAY) throw new ReportError(REPORT_REFUSALS.tooMany, { supportEmail: SUPPORT_EMAIL });
    // Such a report and the post's pictures are changed under the post's lock, taken before the report is written (picture-steps.ts).
    const marksPictures = input.context === "post" && reason.key === "under18";
    if (marksPictures) await lockPost(tx, input.contextId);
    // A text post's line is held from before its report is written until the report is counted, so three reports
    // sent at the same moment are counted one after the other. A post that stopped being shown in this very moment
    // (deleted, taken down, hidden by three others): no report.
    if (textPostId && !(await holdTextPost(tx, textPostId, reportedId))) throw new ReportError(POST_NOT_FOUND);
    const [row] = await tx
      .insert(schema.reports)
      // (Such a report names its call by the call's own id, however the id was spelled when it was sent: it is found again by it.)
      .values({ reporterId: input.reporterId, reportedId, context: input.context, contextId: callId ?? textPostId ?? input.contextId, reason: reason.key, text, urgent: reason.urgent, snapshot: JSON.stringify(full) })
      .returning();
    // The third different person's report hides a text post until the founder has looked.
    if (textPostId) await hideAtThreeReports(tx, textPostId, input.now);
    // The money of that call waits: what is on hold is marked for review, with a sentence that names this report.
    if (callId) await holdMoneyForStandIn(tx, callId, row.reference);
    // And the host is told, in general words, that a face check is asked before her next call (part 4, decision 33;
    // plans/179, decision 11), or the ID check again where Stripe has no picture of her face any more.
    // (Nothing is asked if a newer ID check of hers passed while Stripe was asked: ./new-id.ts.)
    if (callId && goneCheck) await askForNewId(tx, reportedId, input.now, goneCheck);
    // (Her email says what the door of her next call will say: whether a new ID check is asked of her now.)
    const marks = callId ? await newIdMarks(tx, reportedId) : null;
    // (Not while she is on hold: she has been told, and the box on her pages says what to do. Fewer emails, plans/140.)
    if (callId && !(await holdOf(tx, reportedId))) await tellHostOfFaceChecks(tx, reportedId, row.id, marks?.askedAt != null);
    // Her new ID still waits for staff's eye (./new-id.ts): she cannot enter her calls until staff have compared, so
    // staff are told with this report.
    if (callId && marks?.byEyeAt) await tellStaffOfNewId(tx, reportedId, `report:${row.id}`, appUrl());
    // "Someone under 18" about a post: its pictures are kept away from the everyday checkers while the report is open.
    if (marksPictures) await markSuspectedByReport(tx, input.contextId, input.now);
    // A report made from a message: the stretch of the conversation that is kept with it, in this same step. If
    // the message has gone in the meantime, the whole step is undone and no report is written.
    if (input.context === "message") {
      await keepMessages(tx, row.id, input.reporterId, input.contextId).catch((error) => {
        throw error instanceof MessageGoneError ? new ReportError(REPORT_REFUSALS.messageGone) : error;
      });
    }
    if (reason.urgent) {
      for (const admin of await adminsIn(tx)) {
        await queueEmail(tx, {
          to: admin.email,
          subject: `Urgent report R-${row.reference}`,
          text: `An urgent report (${reasonForStaff(reason.key)}) was just made. Please look at it now:\n\n${appUrl()}/admin/reports`,
          key: `report:${row.id}:${admin.id}`,
        });
      }
    }
    return row;
  });
  if (isAboutAPost(input.context)) return { reference: report.reference, reportedId, block: "none", callsNotCancelled: 0, standIn: null };
  // The money of the reported call is decided at once where its record is final already; the thank-you then says
  // it, so no email does. Otherwise the helper decides it on a later round and the customer is emailed. The report
  // is saved whatever becomes of this try. It is done AFTER the block below: the block ends a membership and cancels
  // a call that has not started, and the money step must see both (time given back goes where it can still be
  // used, and a cancelled call costs what cancelling costs).
  const money = async (): Promise<ReportOutcome["standIn"]> =>
    standIn
      ? settleStandInMoney(report.id, input.now, { tell: false }).catch((error) => {
          console.error(`[safety] deciding the money of report R-${report.reference} right away ran into an error (${errorSummary(error)}); the helper tries again`);
          return "later" as const;
        })
      : null;
  // A second customer with such a report pauses the host at once (decision 8). The report is saved whatever
  // becomes of this: staff were emailed in its own step, and the next such report counts again.
  if (standIn) await holdForStandIns(reportedId, report.id, input.now).catch((error) => console.error(`[safety] counting the reports that someone else took a call, after R-${report.reference}, ran into an error (${errorSummary(error)})`));
  // The report is saved. The block that follows can stumble by itself, and the reporter is then told what is
  // true, with the report's number, in place of "something went wrong" (which made people report twice).
  // Blocking saves the block first and cleans up afterwards, so after an error the block may well be there.
  try {
    // (A report's block cancels the calls still to come for free, whoever booked them: the report is saved by now,
    // and that is what `cancelsAsOwn` goes by, plans/143.)
    const { callsNotCancelled } = await block({ blockerId: input.reporterId, blockedId: reportedId, now: input.now });
    return { reference: report.reference, reportedId, block: "done", callsNotCancelled, standIn: await money() };
  } catch (error) {
    console.error(`[safety] the block after report R-${report.reference} ran into an error (${errorSummary(error)})`);
    const stands = await hasBlocked(input.reporterId, reportedId).catch(() => null);
    // A block that stands after an error was saved before the step got to the calls still to come: whether those
    // were cancelled is not known, and is not called done.
    return { reference: report.reference, reportedId, block: stands === null ? "unknown" : stands ? "done_unsure" : "not_done", callsNotCancelled: 0, standIn: await money() };
  }
}

/**
 * The hold at the second report "Someone else took my call" (plans/179, part 3, decisions 12, 13 and 16): counted
 * right after such a report is saved, and counted again inside the hold's own step. Nothing the host has is
 * touched (./hold.ts). She is told in general words, never who or how many; staff get one email with nothing to
 * decide. Not while the face check is switched off: then nobody could lift it.
 */
async function holdForStandIns(hostId: string, reportId: string, now: Date): Promise<void> {
  if ((await standInReporters(hostId)) < AUTO_PAUSE.standInReporters) return;
  const placed = await db.transaction(async (tx) => {
    // Under her calendar's lock, as the pause for missed calls is made: a booking, or a switch-on of "Available
    // now", comes wholly before the hold or sees it.
    await lockCalendar(tx, hostId);
    const [profile] = await tx.select({ onHoldAt: schema.hostProfiles.onHoldAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId)).for("update");
    if (!profile || profile.onHoldAt || (await switches(tx)).faceCheckOff) return false;
    if ((await standInReporters(hostId, tx)) < AUTO_PAUSE.standInReporters) return false;
    // Only while such a report is open. If her pass at the door of a call closed them all between the report and
    // this step, she has shown herself after both reports: no hold (and none she could not end).
    const [open] = await tx.select({ id: schema.reports.id }).from(schema.reports).where(and(eq(schema.reports.reportedId, hostId), eq(schema.reports.reason, STAND_IN), eq(schema.reports.status, "open"))).limit(1);
    if (!open) return false;
    const [host] = await tx.select({ name: schema.user.name, email: schema.user.email, language: schema.user.language, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, hostId));
    if (!host || host.closedAt) return false;
    await tx.update(schema.hostProfiles).set({ onHoldAt: now, updatedAt: now }).where(eq(schema.hostProfiles.userId, hostId));
    // "Available now" goes off in this same step, while her calendar's lock is held (the fields that
    // `setAvailableNow` empties, booking/now.ts): a switch-off after the step could end a period she began after
    // the hold was lifted (CodeRabbit's point).
    await tx
      .update(schema.hostCalendars)
      .set({ availableUntil: null, availableSeenAt: null, availablePeriod: null, availablePlace: null, announceAt: null, againAfterCall: null, updatedAt: now })
      .where(eq(schema.hostCalendars.userId, hostId));
    const key = `hold:${hostId}:${now.getTime()}`;
    const said = safetyEmailSaid(await receiverLanguages(tx).of(host));
    await queueEmail(tx, { to: host.email, ...holdHostEmail(said, { name: host.name, appUrl: appUrl(), supportEmail: SUPPORT_EMAIL }), key });
    // One email for her, not two: the hold's email takes the place of the one this report wrote a moment ago
    // ("A face check before your next call"), if that has not gone out yet.
    await tx.delete(schema.emailOutbox).where(and(eq(schema.emailOutbox.dedupeKey, `face-check:told:${reportId}`), isNull(schema.emailOutbox.sentAt)));
    for (const admin of await adminsIn(tx)) await queueEmail(tx, { to: admin.email, subject: FACE_WORDS.holdStaffSubject(host.name), text: FACE_WORDS.holdStaffText(host, `${appUrl()}/admin/reports`), key: `${key}:${admin.id}` });
    return true;
  });
  if (!placed) return;
  // A "Call now" request that is ringing ends as it does when she switches herself off (if this fails, the
  // helper's next pass does it). Her other waiting requests stay; she cannot accept them until the hold is lifted.
  // (Loaded here and not at the top: the booking code reads this file.)
  const { endInstantRequestsOfAbsentHosts } = await import("@/lib/booking/bookings");
  await endInstantRequestsOfAbsentHosts(now, hostId).catch((error) => console.error(`[safety] the requests left over for host ${hostId} could not be ended at the hold; the helper will (${errorSummary(error)})`));
}

/**
 * One report by its short number, open or closed, with the two names. For staff, who are quoted "R-1042" by the
 * reporter, a lawyer or the police long after the report left the list of open ones (plans/81, rule 2).
 */
export async function reportByNumber(reference: number) {
  if (!Number.isSafeInteger(reference) || reference < 1) return null;
  const [row] = await db
    .select({ report: schema.reports, reporterName: schema.user.name })
    .from(schema.reports)
    .innerJoin(schema.user, eq(schema.user.id, schema.reports.reporterId))
    .where(eq(schema.reports.reference, reference));
  if (!row) return null;
  const [reported] = await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, row.report.reportedId));
  return { report: row.report, reporterName: row.reporterName, reportedName: reported?.name ?? "the person reported" };
}

/** Everything the founder needs to judge a report. */
export async function openReports() {
  const rows = await db
    .select({ report: schema.reports, reporterName: schema.user.name })
    .from(schema.reports)
    .innerJoin(schema.user, eq(schema.user.id, schema.reports.reporterId))
    .where(eq(schema.reports.status, "open"))
    .orderBy(desc(schema.reports.urgent), desc(schema.reports.createdAt));
  // That messages are kept with a report, and how many: never their words (kept-messages.ts).
  const kept = await keptSummaries(rows.filter(({ report }) => report.context === "message").map(({ report }) => report.id));
  const out: Array<{ report: (typeof rows)[number]["report"]; reporterName: string; reported: { name: string; email: string; pausedAt: Date | null; closedAt: Date | null } | null; profile: typeof schema.hostProfiles.$inferSelect | null; earlierReports: number; /** Really paid calls only (paid-call.ts). */ callsTogether: number; reportedBack: ReportedBack; actions: (typeof schema.adminActions.$inferSelect)[]; kept: KeptSummary | null }> = [];
  for (const { report, reporterName } of rows) {
    const [reported] = await db.select({ name: schema.user.name, email: schema.user.email, pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, report.reportedId));
    const [profile] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, report.reportedId));
    const [{ earlier }] = await db.select({ earlier: sql<number>`count(*)::int` }).from(schema.reports).where(and(eq(schema.reports.reportedId, report.reportedId), sql`${schema.reports.id} <> ${report.id}`));
    // Only calls that were really paid for, by plan 52's rule (plans/62-stand-in-hosts.md, decision 28c): not a cancelled
    // call, and not one nobody paid for. A call for which nothing has been charged yet, as the reported call mostly is, is not in it.
    const [{ together }] = await db
      .select({ together: sql<number>`count(*)::int` })
      .from(sql`"calls" c`)
      .where(sql`((c.host_id = ${report.reporterId} and c.customer_id = ${report.reportedId}) or (c.host_id = ${report.reportedId} and c.customer_id = ${report.reporterId})) and ${reallyPaidCall("c")}`);
    // Reports the other way round, open or closed: the person this report is about has also reported its reporter
    // (plans/51, decision 26). Read for the founder only; nothing follows from it by itself.
    const back = await db
      .select({ context: schema.reports.context, contextId: schema.reports.contextId })
      .from(schema.reports)
      .where(and(eq(schema.reports.reporterId, report.reportedId), eq(schema.reports.reportedId, report.reporterId)));
    // "The same": made from the same call, or the same request. (An id is kept as it was sent, so its spelling is not compared.)
    const place = report.context === "call" ? "call" : report.context === "booking" ? "request" : null;
    const sameAsThis = place !== null && back.some((other) => other.context === report.context && other.contextId.toLowerCase() === report.contextId.toLowerCase());
    const reportedBack: ReportedBack = { count: back.length, same: sameAsThis ? place : null };
    const actions = await db.select().from(schema.adminActions).where(eq(schema.adminActions.targetUserId, report.reportedId)).orderBy(desc(schema.adminActions.createdAt)).limit(10);
    out.push({ report, reporterName, reported: reported ?? null, profile: profile ?? null, earlierReports: earlier, callsTogether: together, reportedBack, actions, kept: kept.get(report.id) ?? null });
  }
  return out;
}

/**
 * Closes a report with staff's note and tells the reporter.
 *
 * The email is written in the REPORTER's language, not staff's (plans/171, part 5). A report "Someone else took
 * my call" sends none here: its reporter's one email is the one about the call's money (stand-in-money.ts), and
 * staff close it only with `comparedByEye`.
 */
export async function closeReport(input: { reportId: string; adminId: string; note: string; byEye?: true; /** With `byEye`: the moment of the host's new ID check that staff's page showed as waiting ("" for none). */ seenNewId?: string; /** With `byEye`: the newest report of this kind about the host that staff's page showed. Those up to it are closed too. */ seenAt?: string }): Promise<void> {
  await db.transaction(async (tx) => {
    // A report for "someone under 18" about a post: the post's lock first, so that two such reports closed at the
    // same moment, or one closed while another is made, cannot both go by what was true before.
    const [found] = await tx.select({ context: schema.reports.context, contextId: schema.reports.contextId, reason: schema.reports.reason }).from(schema.reports).where(eq(schema.reports.id, input.reportId));
    const marksPictures = found?.context === "post" && found.reason === "under18";
    if (found && marksPictures) await lockPost(tx, found.contextId);
    // The account the report is about is held while its report is closed, the way a pause by the app holds it
    // (plans/52, decision 8a): such a pause counts the open reports with that row held, so a report is closed
    // either before that count or after the pause, never in between.
    const [about] = await tx.select({ reportedId: schema.reports.reportedId }).from(schema.reports).where(eq(schema.reports.id, input.reportId));
    if (about) await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, about.reportedId)).for("no key update");
    // "Someone else took my call": the host's profile line before the report, the one order of every step that
    // decides such a report (./new-id.ts).
    if (about && found?.reason === STAND_IN) await holdHostLine(tx, about.reportedId);
    const [report] = await tx
      .update(schema.reports)
      .set({ status: "closed", adminNote: input.note, closedBy: input.adminId, closedAt: new Date() })
      .where(and(eq(schema.reports.id, input.reportId), eq(schema.reports.status, "open")))
      .returning();
    if (!report) throw new ReportError("That report is already closed.");
    // "Someone else took my call" is never closed with a note of staff's own: the app closes it, or staff's one
    // button for a host who was compared by eye does (plans/179, decision 10). Thrown inside the step: nothing is closed.
    if (report.reason === STAND_IN && !input.byEye) throw new ReportError('This report is closed with "I compared: it is her", not with a note.');
    if (marksPictures) await liftSuspectedByReport(tx, report.contextId, new Date());
    // "I compared: it is her": a new ID check that waited for staff's eye (./new-id.ts) has been looked at with it.
    // In the same step as the closing, the marks come off: from now on its picture is the one a face check compares with.
    // The press counts for the new ID check staff's page showed: one that passed since has not been compared.
    if (report.reason === STAND_IN) {
      const [page] = await tx.select({ byEyeAt: schema.hostProfiles.newIdByEyeAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, report.reportedId)).for("update");
      if ((page?.byEyeAt?.toISOString() ?? "") !== (input.seenNewId ?? "")) throw new ReportError("The host has done another ID check since this page was opened. Compare again, then press.");
      await clearNewIdMarks(tx, report.reportedId);
      // Staff compared by eye, "it is her": that lifts a hold too (plans/179, decision 18).
      await liftHoldIn(tx, report.reportedId, new Date());
      // And it answers the other open reports of this kind about her that staff's page showed, not only the one
      // whose button was pressed: the door of her next call asks nothing more. A report that came in after the
      // page was drawn stays open: nobody has looked at it (the automatic security check's point). Each closing
      // is written into staff's record. Never one this member of staff made themselves: that one stays open for
      // somebody else (plans/178, part 3, "nobody acts on themselves").
      // (The page's moment is in whole milliseconds and the database keeps finer ones: up to the end of that millisecond.)
      const seenAt = input.seenAt ? new Date(input.seenAt) : null;
      if (seenAt && !Number.isNaN(seenAt.getTime())) {
        const others = await tx
          .update(schema.reports)
          .set({ status: "closed", adminNote: input.note, closedBy: input.adminId, closedAt: new Date() })
          .where(and(eq(schema.reports.reportedId, report.reportedId), eq(schema.reports.reason, STAND_IN), eq(schema.reports.status, "open"), ne(schema.reports.reporterId, input.adminId), lt(schema.reports.createdAt, new Date(seenAt.getTime() + 1))))
          .returning({ id: schema.reports.id });
        for (const other of others) await recordAdminAction({ adminId: input.adminId, action: "report closed", targetUserId: report.reportedId, targetId: other.id, detail: input.note }, tx);
      }
    }
    const [reporter] = report.reason === STAND_IN ? [] : await tx.select().from(schema.user).where(eq(schema.user.id, report.reporterId));
    if (reporter) {
      const said = safetyEmailSaid(await receiverLanguages(tx).of(reporter));
      await queueEmail(tx, { to: reporter.email, ...reportClosedEmail(said, { name: reporter.name, reference: report.reference }), key: `report-closed:${report.id}` });
    }
    await recordAdminAction({ adminId: input.adminId, action: "report closed", targetUserId: report.reportedId, targetId: report.id, detail: input.note }, tx);
  });
}

/**
 * Staff's one button on a report "Someone else took my call" (plans/179-someone-else-took-my-call-without-staff.md,
 * decision 10): "I compared: it is her", for a host who said no to the face check and was compared by eye. It
 * closes the report with that reason. The money is not staff's: the app decides it by the call's record
 * (stand-in-money.ts), whether the report is open or closed.
 */
export async function comparedByEye(input: { reportId: string; adminId: string; seenNewId?: string; /** When staff's page was drawn: the other open reports of this kind from before it are closed with this one. */ seenAt?: string }): Promise<void> {
  const [report] = /^[0-9a-f-]{36}$/i.test(input.reportId) ? await db.select().from(schema.reports).where(eq(schema.reports.id, input.reportId)) : [];
  if (!report || report.reason !== STAND_IN) throw new ReportError("Report not found.");
  await closeReport({ ...input, note: STAND_IN_BY_EYE, byEye: true });
}

/**
 * "I finished the money" and "The charge stands" (plans/179, part 1): staff's word that the money of a reported
 * call, which the app could not finish by itself ("by hand"), is finished now. Until then the host cannot collect
 * a charge of that call (payments/collect.ts).
 *
 * Staff SAY which it is, and the app only checks it against the call's payments: "not_charged" is taken only once
 * nothing of the call is taken any more (staff gave it back on their refund page), and "charged" only while money
 * is taken. So a refund that failed is never turned into "charged", with the host's share set free, by a press on
 * a button that says something else. Money staff gave back outside the app leaves the report "by hand", and the
 * host's share held: by the rule that call earned nothing.
 */
export async function finishedByHand(input: { reportId: string; adminId: string; stands: "charged" | "not_charged" }): Promise<void> {
  const [report] = /^[0-9a-f-]{36}$/i.test(input.reportId) ? await db.select().from(schema.reports).where(eq(schema.reports.id, input.reportId)) : [];
  if (!report || report.reason !== STAND_IN || report.context !== "call") throw new ReportError("Report not found.");
  if (report.moneyOutcome !== "by_hand") throw new ReportError("This report's money is not waiting for you.");
  // (A refund staff made a minute ago may still be on its way: what stands is only known once it is through.)
  const { moving, taken } = await handStands(report.contextId);
  if (moving) throw new ReportError("A charge or a refund of this call is still on its way. Try again when it is through.");
  if (input.stands === "not_charged" && taken) throw new ReportError("Money of this call is still taken. Give it back on the refund page first.");
  if (input.stands === "charged" && !taken) throw new ReportError("Nothing of this call is taken any more.");
  await db.transaction(async (tx) => {
    const stands: StandInMoney = input.stands;
    const [written] = await tx.update(schema.reports).set({ moneyOutcome: stands }).where(and(eq(schema.reports.id, report.id), eq(schema.reports.moneyOutcome, "by_hand"))).returning({ id: schema.reports.id });
    if (!written) throw new ReportError("This report's money is not waiting for you.");
    await recordAdminAction({ adminId: input.adminId, action: "report money finished by hand", targetUserId: report.reportedId, targetId: report.id, detail: STAND_IN_WORDS.money[stands] }, tx);
    // The customer was told "we will email you": this is that email, unless a refund's own email said it already.
    await tellReporter(tx, report, stands);
  });
}

/** A reminder of the rules, by email: in the language of the person it is for, with the admin's own note as typed. */
export async function warn(input: { adminId: string; userId: string; ruleKey: string; note: string; requestId: string }): Promise<void> {
  const rule = RULES.find((r) => r.key === input.ruleKey);
  if (!rule || !isRuleKey(rule.key)) throw new ReportError("Choose a rule.");
  const ruleKey = rule.key;
  const [person] = await db.select().from(schema.user).where(eq(schema.user.id, input.userId));
  if (!person) throw new ReportError("Person not found.");
  await db.transaction(async (tx) => {
    const said = safetyEmailSaid(await receiverLanguages(tx).of(person));
    await queueEmail(tx, { to: person.email, ...warningEmail(said, { name: person.name, rule: ruleKey, note: input.note, rulesUrl: `${appUrl()}/rules`, supportEmail: SUPPORT_EMAIL }), key: `warning:${input.userId}:${input.requestId}` });
    await recordAdminAction({ adminId: input.adminId, action: "warning sent", targetUserId: input.userId, targetId: input.requestId, detail: `${rule.title}. ${input.note}` }, tx);
  });
}

/**
 * Pauses an account: it may log in and look, but not book, host or join calls. The person is told which rule and where to appeal.
 * Like closing an account, it ends the person's waiting requests, cancels their calls that have not started at no charge
 * (so nobody waits for, or pays for, a call the paused person may not join), and puts them out of a call in progress.
 *
 * Returns how many of their calls could not be ended (-1 when their requests or calls could not be dealt with at all),
 * so the founder can be told to check them.
 */
export async function pauseAccount(input: { adminId: string; userId: string; ruleKey: string; note: string; requestId: string }): Promise<{ callsNotEnded: number }> {
  const rule = RULES.find((r) => r.key === input.ruleKey);
  if (!rule || !isRuleKey(rule.key)) throw new ReportError("Choose a rule.");
  const [person] = await db.select().from(schema.user).where(eq(schema.user.id, input.userId));
  if (!person) throw new ReportError("Person not found.");
  const [admin] = await db.select().from(schema.admins).where(eq(schema.admins.userId, input.userId));
  if (admin) throw new ReportError("An admin account cannot be paused here.");
  const reason = `${rule.title}.${input.note ? ` ${input.note}` : ""}`;
  if (person.pausedAt) throw new ReportError("This account is already paused.");
  // What is saved stays English (`reason`); the email names the rule by its key and says it in the person's language.
  const paused = await pause({ person, reason, because: { kind: "rule", rule: rule.key, note: input.note }, emailKey: `paused:${input.userId}:${input.requestId}`, adminId: input.adminId });
  if (typeof paused === "string") throw new ReportError("This account is already paused.");
  return paused;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * The pause itself, the same whoever decides it: the founder (pauseAccount) or the app, when an identity check
 * gives an age under 18 (pauseUnderage). "already_paused" when the account was paused already: it is not paused
 * a second time. "not_first" when `first` said no: then nothing at all is done.
 */
async function pause(input: {
  /** Done first, in the same database step as the pause. If it answers false, nothing is paused or written. */
  first?: (tx: Tx) => Promise<boolean>;
  /** `language`: the person's kept language, read with the rest of their row: their email is written in it. */
  person: { id: string; name: string; email: string; language: string | null };
  /** What the paused page and the founder's list show: saved in English. */
  reason: string;
  /** Why, by a name: the person's email says it in their language (`pausedEmail`, ./person-emails.ts). */
  because: PauseWhy;
  emailKey: string;
  /** False when the person is not to be written to: a closed account, which was told when it was closed and cannot "still log in". */
  tellPerson?: boolean;
  /** The admin who decided it, for the admins' record. Null when the app paused the account by itself. */
  adminId: string | null;
  /** When the app paused the account by itself: what the founder is told, in the same step. `alreadyText` when the account was paused already. */
  tellFounder?: { subject: string; /** A function is asked only once the account is paused, in that same step (so it can say what `first` found). */ text: string | (() => string); alreadyText: string; key: string };
}): Promise<{ callsNotEnded: number } | "already_paused" | "not_first"> {
  const { person, reason } = input;
  let endedMemberships: string[] = [];
  let givenUpPayments: string[] = [];
  const done = await db.transaction(async (tx) => {
    if (input.first && !(await input.first(tx))) return "not_first" as const;
    // The moment of the pause: written on the account, and on each monthly contribution that waits for it.
    const pausedAt = new Date();
    const [row] = await tx
      .update(schema.user)
      .set({ pausedAt, pausedReason: reason, updatedAt: new Date() })
      .where(and(eq(schema.user.id, person.id), isNull(schema.user.pausedAt)))
      .returning({ id: schema.user.id });
    // Paused already: what `first` wrote stays written, the founder is told, and nothing else is done.
    if (!row) {
      if (input.tellFounder) {
        for (const admin of await adminsIn(tx)) await queueEmail(tx, { to: admin.email, subject: input.tellFounder.subject, text: input.tellFounder.alreadyText, key: `${input.tellFounder.key}:${admin.id}` });
      }
      return "already_paused" as const;
    }
    // Their memberships, as a host and as a member, are paused in this same step (plans/53): not ended, so that
    // lifting the pause lets each member resume. (An invitation nobody accepted yet ends, as it always did.)
    endedMemberships = await pauseMembershipsOf(tx, person.id, new Date());
    // Their monthly contributions, as a host and as a contributor, wait in the same way (plans/54); a single
    // payment that was not taken yet ends. What was only held is let go below.
    givenUpPayments = await pauseContributionsOf(tx, person.id, pausedAt, new Date());
    if (input.tellPerson !== false) {
      // In the paused person's language, whoever paused them (an admin, or the app by itself): plans/171, part 5.
      const said = safetyEmailSaid(await receiverLanguages(tx).of(person));
      await queueEmail(tx, { to: person.email, ...pausedEmail(said, { name: person.name, why: input.because, supportEmail: SUPPORT_EMAIL }), key: input.emailKey });
    }
    if (input.adminId) await recordAdminAction({ adminId: input.adminId, action: "account paused", targetUserId: person.id, detail: reason }, tx);
    if (input.tellFounder) {
      const text = typeof input.tellFounder.text === "function" ? input.tellFounder.text() : input.tellFounder.text;
      for (const admin of await adminsIn(tx)) await queueEmail(tx, { to: admin.email, subject: input.tellFounder.subject, text, key: `${input.tellFounder.key}:${admin.id}` });
    }
    return "paused" as const;
  });
  if (done !== "paused") return done;
  // The pause is saved. Everything that was made up to this moment is ended below, and nothing made after it:
  // from here on nothing new can be made for a paused account, so what comes later can only come after a lift.
  // (Taken now, after the step, and not before it: the step may have waited, and a request made during that wait
  // must not slip through.)
  const madeBy = new Date();
  // The account is paused from here on, whatever happens next. First what keeps people safe (requests and
  // calls), then the money of the memberships that were paused with it. If the server stops before this is done,
  // the helper does it: the requests and calls with finishPausesAndClosures, the money with its usual rounds.
  //
  // Looked at once more first: if a person has lifted the pause in this very moment (and the account is not
  // closed), nothing of theirs is ended any more. What they ask for from then on is theirs to keep (plans/53,
  // decision 10). The memberships' month is settled all the same: they were paused, and stay so until resumed.
  const [still] = await db.select({ pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, person.id));
  // And only what was there when the account was paused is ended: a request or a call made after a lift is left
  // alone also if the lift falls between this look and the ending itself.
  const now = new Date();
  const callsNotEnded = still?.pausedAt || still?.closedAt ? await endRequestsAndCallsOf(person.id, now, now, madeBy) : 0;
  await cleanUpEndedMemberships(endedMemberships, new Date());
  await letGoAll(givenUpPayments, new Date());
  return { callsNotEnded };
}

/** The admins and their addresses, read inside a database step. */
/** Who the app's own alerts go to: the masters, never a support person (plans/178-admin-for-a-support-team.md, part 3). */
function adminsIn(reader: Pick<typeof db, "select">) {
  return reader.select({ email: schema.user.email, id: schema.user.id }).from(schema.admins).innerJoin(schema.user, eq(schema.user.id, schema.admins.userId)).where(eq(schema.admins.role, "master"));
}

/**
 * An identity check came back "a real person, under 18" (the legal review of 20 November 2026). The app pauses
 * the account by itself, at once, exactly as the founder's pause does: the two ticked boxes at sign-up no longer
 * count against what an ID says. The person is told why and where to write; the founder is told by email, sees
 * the account under "Paused accounts" with this reason, and lifts the pause there if the check was wrong.
 *
 * It is not written in the admins' record, which needs an admin: no admin did this. The check's own line
 * (verified, not an adult, and when) is the record. An admin's own account is never paused, as with the
 * founder's pause. A closed account is paused too, so that opening it again does not give it back the use of
 * the app.
 *
 * The check's result is written by `save`, in the same database step as the pause: both are there, or neither.
 * `save` answers false when the result was written before, and then nothing is done: one check pauses at most
 * once, so a pause the founder lifted is never made again by the same check.
 */
export async function pauseUnderage(input: {
  userId: string;
  checkId: string;
  /** Writes the check's result. Called exactly once: in the pause's own database step, or alone when nobody is paused. False when the result was written already. */
  save: (writer: Pick<typeof db, "update">) => Promise<boolean>;
}): Promise<void> {
  const [person] = await db.select().from(schema.user).where(eq(schema.user.id, input.userId));
  const [admin] = await db.select().from(schema.admins).where(eq(schema.admins.userId, input.userId));
  if (!person || admin) {
    await input.save(db);
    if (admin) console.error(`[identity] the check of an admin account (${input.userId}) gave an age under 18. Admin accounts are not paused by the app; please look at it.`);
    return;
  }
  const rule = RULES.find((r) => r.key === "under18")!;
  const key = `paused:${input.userId}:underage:${input.checkId}`;
  const paused = await pause({
    // Since plans/82 a page can be live before the identity check, and a paused account's page is still shown. So
    // the page of someone the check found to be under 18 is taken down here, in the same step as the result: back
    // to "pending", which nobody can open. (Lifting the pause asks again whether it may go live.)
    first: async (tx) => {
      // The same locks, in the same order, as the step that makes a page live (`approveIfReadyIn`): whichever of
      // the two comes second sees what the first did, so a page cannot go live beside this result.
      await lockedProfile(tx, input.userId);
      if (!(await input.save(tx))) return false;
      await tx.update(schema.hostProfiles).set({ status: "pending", updatedAt: new Date() }).where(and(eq(schema.hostProfiles.userId, input.userId), eq(schema.hostProfiles.status, "approved")));
      return true;
    },
    person,
    reason: `${rule.title}. An identity check gave an age under 18.`,
    because: { kind: "underage" },
    emailKey: key,
    tellPerson: !person.closedAt,
    adminId: null,
    tellFounder: {
      subject: "An identity check gave an age under 18",
      text: `The identity check of ${person.name} (${person.email}) gave an age under 18. The app has paused the account by itself, and is now ending their waiting requests and cancelling their calls that have not started, at no charge. If a call could not be ended, a second email says so.\n\nPlease look at the account, and at any calls this person has already had. If the check was wrong, you can lift the pause on the same page:\n\n${appUrl()}/admin/reports`,
      alreadyText: `The identity check of ${person.name} (${person.email}) gave an age under 18. The account was paused already, for another reason: that pause stays as it is. If they had a host page, it is no longer shown. Please look at it before lifting that pause:\n\n${appUrl()}/admin/reports`,
      key: `${key}:founder`,
    },
  });
  // "not_first": another look at Stripe wrote this result, and did what follows from it. "already_paused": the
  // account was paused for another reason; that pause stays as it is, and the founder was told in the same step.
  if (typeof paused === "string") return;
  if (paused.callsNotEnded === 0) return;
  // The founder's own pause shows this number on the page. Here nobody is looking, so it is sent.
  console.error(`[identity] account ${input.userId} was paused for an age under 18, but ${paused.callsNotEnded === -1 ? "its requests and calls" : `${paused.callsNotEnded} of its calls`} could not be ended.`);
  for (const one of await adminsIn(db)) {
    await queueEmail(db, {
      to: one.email,
      subject: "A paused account still has calls",
      text: `The account of ${person.name} (${person.email}) was paused because an identity check gave an age under 18, but ${paused.callsNotEnded === -1 ? "its requests and calls" : `${paused.callsNotEnded} of its calls`} could not be ended. Please look at them now:\n\n${appUrl()}/admin/people/${input.userId}`,
      key: `${key}:calls:${one.id}`,
    });
  }
}

/**
 * The app pauses an account by itself because its reports or its ratings reached a line (plans/52). Exactly the
 * founder's pause, made by nobody: the person is told why in general words and where to write, and the founder
 * is told that it happened. Whether a line is reached is worked out by the caller (auto-pause.ts); this only
 * pauses.
 *
 * Never an admin's account, and not a closed one (if it is opened again, the next round looks at it). "paused"
 * only when this call paused it: an account that is paused already is left exactly as it is.
 * `key` must be the same for the same cause within one fresh start, so that nothing is sent twice.
 *
 * `expectedFrom` is the fresh start (`auto_pause_from`) the caller counted with. It is read again in the pause's
 * own database step, with the account's row held: if a person lifted a pause in between, what was counted is
 * out of date and nothing is done (the next round counts afresh). Lifting a pause writes the same row, so the
 * two can only happen one after the other.
 */
export async function pauseByItself(input: {
  userId: string;
  expectedFrom: Date | null;
  /** What the caller counted, counted again inside the pause's own step (with that step as the reader). False: nothing is done. */
  stillTrue?: (tx: Tx) => Promise<boolean>;
  reason: string;
  /** The cause's name (`AUTO_PAUSE_WORDS.….because`, ./auto-pause-rules.ts): the person's email says it in their language. */
  because: PauseCause;
  founder: { subject: string; text: string | (() => string); alreadyText: string };
  key: string;
}): Promise<"paused" | "not_paused"> {
  const [person] = await db.select().from(schema.user).where(eq(schema.user.id, input.userId));
  const [admin] = await db.select().from(schema.admins).where(eq(schema.admins.userId, input.userId));
  if (!person || admin || person.closedAt || person.pausedAt) return "not_paused";
  const paused = await pause({
    first: async (tx) => {
      // Held as the pause's own change of this row holds it, and no harder: a call or a request that names this
      // person can still be written meanwhile (a member's booking holds the membership first and then writes a
      // call; holding the row harder here, with the membership taken after it, could leave the two waiting on each other).
      const [row] = await tx.select({ from: schema.user.autoPauseFrom, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, input.userId)).for("no key update");
      const [isAdmin] = await tx.select({ id: schema.admins.userId }).from(schema.admins).where(eq(schema.admins.userId, input.userId));
      if (!row || isAdmin || row.closedAt !== null || (row.from?.getTime() ?? null) !== (input.expectedFrom?.getTime() ?? null)) return false;
      return input.stillTrue ? input.stillTrue(tx) : true;
    },
    person,
    reason: input.reason,
    because: input.because,
    emailKey: input.key,
    adminId: null,
    tellFounder: { subject: input.founder.subject, text: input.founder.text, alreadyText: input.founder.alreadyText, key: `${input.key}:founder` },
  });
  if (typeof paused === "string") return "not_paused";
  if (paused.callsNotEnded !== 0) {
    // The founder's own pause shows this number on the page. Here nobody is looking, so it is sent.
    console.error(`[auto-pause] account ${input.userId} was paused automatically, but ${paused.callsNotEnded === -1 ? "its requests and calls" : `${paused.callsNotEnded} of its calls`} could not be ended.`);
    for (const one of await adminsIn(db)) {
      await queueEmail(db, {
        to: one.email,
        subject: "A paused account still has calls",
        text: `The account of ${person.name} (${person.email}) was paused automatically, but ${paused.callsNotEnded === -1 ? "its requests and calls" : `${paused.callsNotEnded} of its calls`} could not be ended. Please look at them now:\n\n${appUrl()}/admin/people/${input.userId}`,
        key: `${input.key}:calls:${one.id}`,
      });
    }
  }
  return "paused";
}

/** Where the founder lifts a pause: said in the emails about a pause the app made by itself. */
export function pausedListUrl(): string {
  return `${appUrl()}/admin/reports`;
}

/**
 * Lifts a pause. `since`: the moment of the pause the admin was looking at; given, only that very pause is
 * lifted (a page left open cannot lift a later pause of the same account). False when nothing was lifted.
 */
export async function liftPause(input: { adminId: string; userId: string; since?: Date }): Promise<boolean> {
  return db.transaction(async (tx) => {
    // A person has looked at the account: what was reported and rated before this moment no longer counts toward
    // a pause the app makes by itself (plans/52, decision 8), and a new warning comes before a pause for ratings.
    // Without this, the next round would pause it again. Only an account that IS paused: a second press of the
    // button must not move the fresh start forward and so throw away what was reported since the real lift.
    const lifted = await tx
      .update(schema.user)
      .set({ pausedAt: null, pausedReason: null, autoPauseFrom: new Date(), ratingWarnedAt: null, customerRatingWarnedAt: null, updatedAt: new Date() })
      .where(and(eq(schema.user.id, input.userId), isNotNull(schema.user.pausedAt), input.since ? eq(schema.user.pausedAt, input.since) : undefined))
      .returning({ id: schema.user.id });
    if (lifted.length === 0) return false;
    await recordAdminAction({ adminId: input.adminId, action: "pause lifted", targetUserId: input.userId }, tx);
    // Memberships that were paused with this account can be resumed again (plans/53): each member is told, where
    // the other of the two accounts is in use as well. Resuming stays the member's own step.
    const at = new Date();
    const waiting = await tx
      .select()
      .from(schema.memberships)
      .where(and(eq(schema.memberships.status, "paused"), eq(schema.memberships.pausedReason, ACCOUNT_PAUSE), or(eq(schema.memberships.hostId, input.userId), eq(schema.memberships.customerId, input.userId))));
    for (const membership of waiting) {
      const otherId = membership.hostId === input.userId ? membership.customerId : membership.hostId;
      const [other] = await tx.select({ pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, otherId));
      if (other && !other.pausedAt && !other.closedAt) await queueCanResumeEmail(tx, membership, at);
    }
    // Monthly contributions that waited for this account carry on by themselves (plans/54): the months that
    // passed are skipped, and each contributor is told.
    // (It reads the moment of the lift itself, once it holds its locks.)
    await resumeContributionsOf(tx, input.userId);
    // A host page that only waited for this pause to end goes live now (plans/62-stand-in-hosts.md, decision 24):
    // her identity result or her confirmed account can have arrived while she was paused, and without this her
    // page would stay waiting for good.
    await approveIfReadyIn(tx, input.userId);
    return true;
  });
}
