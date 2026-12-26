/**
 * The face check before a call (plans/62-stand-in-hosts.md, part 4;
 * plans/179-someone-else-took-my-call-without-staff.md, part 2): is one needed, start one, finish one.
 *
 * Who is asked: only a host about whom a report "Someone else took my call" is open, ONCE, before
 * the next call she enters. A pass closes the report by itself, with the reason written on it, so
 * nothing asks her again. A pass counts for that call, also when her connection drops and she
 * comes back. Until she passes she is asked before each call. Nobody else is ever asked.
 *
 * When Stripe no longer has the picture of her face, no face check can be made: she is asked to do
 * the ID check again, which stands for it (./new-id.ts).
 *
 * What is written: one line for each check (who, which call, how it came out, when), and the
 * host's agreement to the Face Check Notice, like every other agreement. No picture, no
 * measurement of a face and no score is kept, here or in a log (decision 30).
 *
 * What a line does:
 *   passed   she may enter this call.
 *   failed   after a few of these she cannot enter this call; staff get one email, and nothing is
 *            paused (decision 31). The customer is charged nothing: a call that has not started is
 *            cancelled at no charge then and there, and one that has started is settled by who was
 *            in the room, as when a host does not come.
 *   by_eye   a host based in the EU or the UK said no (the founder's decision): no check by machine
 *            is made for this call, she may enter, and staff were asked to compare by eye.
 *
 * Nothing else lets her in. While the check cannot be made (it is switched on but not set up,
 * Amazon or Stripe does not answer, or Stripe will not hand out the picture of her face), she
 * stays out, no try is counted, and staff are told. Staff's switch is the way to let hosts in
 * during an outage.
 */
import { randomUUID, timingSafeEqual } from "node:crypto";
import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call } from "@/db/schema";
import { acceptFaceCheckNotice, AgreementError, holdsFaceCheckNotice } from "@/legal/accept";
import { markFor } from "@/lib/app-door/mark";
import { roomState } from "@/lib/calls";
import { errorSummary, queueEmail } from "@/lib/email";
import { Refusal } from "@/lib/home/refusal";
import { receiverLanguages } from "@/lib/receiver-language";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { safetyEmailSaid } from "./email-said";
import { amazonAndStripe, faceCheckConfigured, passMarks, type FaceServices } from "./face-services";
import { identityResultsKeyConfigured } from "./identity";
import { askForNewId, closeStandInsForPass, holdHostLine, newIdMarks } from "./new-id";
import { FACE_CHECK_REFUSALS, FACE_CHECK_TERMS } from "./face-sentences";
import { FACE_TRIES, FACE_WORDS, faceHostEmail, KEPT_OUT_BY_FACE_CHECK, mayDeclineFaceCheck, NO_CALL, type StaffNote } from "./face-words";
import { holdOf, liftHoldIn } from "./hold";
import { STAND_IN } from "./stand-in-words";
import { switches } from "./switches";

/**
 * Refused, in a sentence the host can read.
 *
 * A refusal that can know its sentence (plans/171-the-app-in-your-language/04-everything-else.md, piece 4a; part
 * 2, rule 3): one made from an entry of a words object in an area ending "-refusals" and the values of its blanks
 * is said in the reader's language by whoever catches it (`refusalSaid`, src/words/said.ts; `refuseWith` at the
 * phone apps' door). Every one is made that way (piece 4g): from the area "face-check-refusals", from the sentence
 * an agreement was refused with (the area "agreement-refusals"), or, for a request only someone who writes a page
 * could send, from the sentence under the box (the area "face-check-terms", which is shown in English there).
 */
export class FaceCheckError<T extends string = string> extends Refusal<T> {}

type Reader = Pick<typeof db, "select">;
type Writer = Pick<typeof db, "select" | "insert">;
type Changer = Pick<typeof db, "select" | "insert" | "update">;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** The numbers of the open reports "Someone else took my call" about this host. */
async function openStandIns(hostId: string, reader: Reader): Promise<number[]> {
  const rows = await reader
    .select({ reference: schema.reports.reference })
    .from(schema.reports)
    .where(and(eq(schema.reports.reportedId, hostId), eq(schema.reports.reason, STAND_IN), eq(schema.reports.context, "call"), eq(schema.reports.status, "open")));
  return rows.map((row) => row.reference);
}

export type FaceState =
  /** No report about her is open, or the face check is switched off. */
  | { kind: "not_needed" }
  /** This call has its pass, or its "staff compare by eye". */
  | { kind: "done" }
  /** She failed for this call as often as is allowed. */
  | { kind: "no_tries" }
  /** Stripe has no picture of her face any more: she does the ID check again first (plans/179, decision 8). */
  | { kind: "new_id" }
  /** Her new ID check showed another ID than her first: staff compare by eye first (./new-id.ts). */
  | { kind: "by_eye_waits" }
  /** Only for the check that lifts a hold: she said no, where she may, and staff compare by eye (plans/179, decision 18). */
  | { kind: "said_no" }
  | { kind: "needed"; triesLeft: number };

/** The states in which she is kept out of a call that has not got its pass. */
const keptOut = (state: FaceState): boolean => state.kind === "needed" || state.kind === "new_id" || state.kind === "by_eye_waits";

/**
 * Where a host stands for the check she starts from her own pages, the one that lifts a hold (plans/179, part 3,
 * decision 14). It belongs to no call: its lines carry none. Three tries in 24 hours, counted since the hold began.
 */
export async function holdCheckState(hostId: string, reader: Reader = db, now: Date = new Date()): Promise<FaceState> {
  const since = await holdOf(reader, hostId);
  if (!since) return { kind: "not_needed" };
  const lines = await reader
    .select({ outcome: schema.faceChecks.outcome, createdAt: schema.faceChecks.createdAt })
    .from(schema.faceChecks)
    .where(and(eq(schema.faceChecks.userId, hostId), isNull(schema.faceChecks.callId), gte(schema.faceChecks.createdAt, since)));
  if (lines.some((line) => line.outcome === "by_eye")) return { kind: "said_no" };
  const failed = lines.filter((line) => line.outcome === "failed" && line.createdAt.getTime() > now.getTime() - 24 * 3_600_000).length;
  if (failed >= FACE_TRIES) return { kind: "no_tries" };
  const marks = await newIdMarks(reader, hostId);
  if (marks.byEyeAt) return { kind: "by_eye_waits" };
  if (marks.askedAt) return { kind: "new_id" };
  return { kind: "needed", triesLeft: FACE_TRIES - failed };
}

/** Where this host stands for this call. The caller knows that the call is hers to host. */
export async function faceCheckState(hostId: string, callId: string, reader: Reader = db): Promise<FaceState> {
  const lines = await reader.select({ outcome: schema.faceChecks.outcome }).from(schema.faceChecks).where(and(eq(schema.faceChecks.userId, hostId), eq(schema.faceChecks.callId, callId)));
  const letIn = lines.some((line) => line.outcome === "passed" || line.outcome === "by_eye");
  const failed = lines.filter((line) => line.outcome === "failed").length;
  // The last failed try stands for THIS call, whatever happened to the report since (decision 7): a pass at the door
  // of her next call closes the report and does not open this call to her again. Staff's switch still lets her in.
  if (!letIn && failed >= FACE_TRIES) return (await switches(reader)).faceCheckOff ? { kind: "not_needed" } : { kind: "no_tries" };
  // (The question nearly everyone is done after: no such report is open.)
  if ((await openStandIns(hostId, reader)).length === 0) return { kind: "not_needed" };
  if ((await switches(reader)).faceCheckOff) return { kind: "not_needed" };
  if (letIn) return { kind: "done" };
  const marks = await newIdMarks(reader, hostId);
  if (marks.byEyeAt) return { kind: "by_eye_waits" };
  if (marks.askedAt) return { kind: "new_id" };
  return { kind: "needed", triesLeft: FACE_TRIES - failed };
}

/**
 * Asked by the join check for a host, right before an entry pass is made (video/enter.ts): the sentence that
 * keeps her out of this call, or null when she may enter. Every way into a room goes through the join check,
 * so a direct request for an entry pass gets the same answer.
 *
 * `sentence`: in English, for logs and the check script. `refusal`: the same as a refusal that knows its sentence
 * (the area "face-check-refusals"), which the door of a call says in the reader's language.
 * `canCheck`: a check can still be done for this call, so the call's screen shows the way to it (for a host who
 * must do the ID check again, the check's page leads there). Not after the last failed try, and not while staff
 * compare by eye: a button there would lead nowhere.
 */
export async function faceCheckAtEntry(hostId: string, call: Call): Promise<{ sentence: string; refusal: FaceCheckError; canCheck: boolean } | null> {
  const state = await faceCheckState(hostId, call.id);
  const kept = (refusal: FaceCheckError, canCheck: boolean) => ({ sentence: refusal.message, refusal, canCheck });
  if (state.kind === "no_tries") return kept(noTries(), false);
  if (state.kind === "by_eye_waits") return kept(byEyeWaits(), false);
  if (state.kind === "new_id") return kept(new FaceCheckError(FACE_CHECK_REFUSALS.newIdNeeded), true);
  if (state.kind !== "needed") return null;
  // Switched on but not set up: she is kept out all the same (a missing setting must never open the door), and
  // staff are told, once for each call, so that they set it up or switch the check off.
  if (!faceCheckConfigured()) await tellStaffNotSetUp(hostId, call);
  return kept(new FaceCheckError(FACE_CHECK_REFUSALS.needed), true);
}

/** Staff are told that a host is kept out because the check is not set up: once for each call, and never in the way of what the host is answered. */
const tellStaffNotSetUp = (hostId: string, call: Pick<Call, "id" | "startsAt"> | null) =>
  tellStaff(db, hostId, call, "not_set_up").catch((error) => console.error(`[face check] staff could not be told that the check is not set up, for ${call ? `call ${call.id}` : `the hold of ${hostId}`} (${errorSummary(error)})`));

/**
 * One email to every admin, once for each call and kind. `call` null: the check that lifts a hold, which belongs
 * to no call; then once a day for each host and kind, and never about failed tries (she can try again tomorrow).
 */
async function tellStaff(writer: Writer, hostId: string, call: Pick<Call, "id" | "startsAt"> | null, kind: StaffNote): Promise<void> {
  if (!call && kind === "failed") return;
  const [host] = await writer.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, hostId));
  const [profile] = await writer.select({ displayName: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  const name = profile ? `${profile.displayName} (@${profile.handle})` : (host?.name ?? "A host");
  const references = (await openStandIns(hostId, writer)).map((reference) => `R-${reference}`).join(", ") || "now closed";
  const link = `${appUrl()}/admin/reports`;
  const admins = await writer.select({ email: schema.user.email, id: schema.user.id }).from(schema.admins).innerJoin(schema.user, eq(schema.user.id, schema.admins.userId)).where(eq(schema.admins.role, "master"));
  for (const admin of admins) {
    if (call) {
      const start = `${call.startsAt.toISOString().slice(0, 16).replace("T", " ")} UTC`;
      await queueEmail(writer, { to: admin.email, subject: FACE_WORDS.staffSubject(kind, name), text: FACE_WORDS.staffText(kind, name, start, references, link), key: `face-check:${kind}:${call.id}:${admin.id}` });
    } else if (kind !== "failed") {
      await queueEmail(writer, { to: admin.email, subject: FACE_WORDS.holdCheckStaffSubject(kind, name), text: FACE_WORDS.holdCheckStaffText(kind, name, references, link), key: `face-check:hold:${kind}:${hostId}:${new Date().toISOString().slice(0, 10)}:${admin.id}` });
    }
  }
}

/**
 * Asked right before a report "Someone else took my call" is saved (plans/179, part 2, "when it is found out"):
 * whether Stripe clearly no longer has the picture of this host's face. Then the report's own step asks her for a
 * new ID check, and her one email says so. Answers the identity check whose picture is gone (the report's step
 * asks nothing if a newer one has passed by then), or null. Any doubt is "no": a look that cannot be made (no key, Stripe does not
 * answer, the key may not read it) is left to the door of her next call, which finds it out as before.
 */
export async function idPictureGone(hostId: string, services: Pick<FaceServices, "idPictureLost"> = amazonAndStripe): Promise<string | null> {
  try {
    if ((await switches(db)).faceCheckOff) return null;
    // (The check script hands in its own Stripe; the real one needs its key.)
    if (services === amazonAndStripe && !identityResultsKeyConfigured()) return null;
    const [check] = await db
      .select({ id: schema.identityChecks.id, stripeSessionId: schema.identityChecks.stripeSessionId })
      .from(schema.identityChecks)
      .where(and(eq(schema.identityChecks.userId, hostId), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true)))
      .orderBy(desc(schema.identityChecks.createdAt))
      .limit(1);
    // (Only the check's record at Stripe is read here: the picture itself is not fetched for a report.)
    return check && (await services.idPictureLost(check.stripeSessionId)) ? check.id : null;
  } catch (error) {
    console.error(`[face check] whether Stripe still has the ID picture of ${hostId} could not be looked up (${errorSummary(error)}); the door of the next call finds it out`);
    return null;
  }
}

/**
 * The one email to a host when a report "Someone else took my call" about her opens (decision 33), written in
 * the report's own step: she is asked once, before her next call. Not while the face check is switched off.
 * `newId`: Stripe has no picture of her face any more, so the email asks for the ID check again instead.
 */
export async function tellHostOfFaceChecks(writer: Writer, hostId: string, reportId: string, newId = false): Promise<void> {
  if ((await switches(writer)).faceCheckOff) return;
  const [host] = await writer.select({ name: schema.user.name, email: schema.user.email, language: schema.user.language }).from(schema.user).where(eq(schema.user.id, hostId));
  if (!host) return;
  // Written in HER language, not the reporter's (plans/171, part 5): asked through the report's own step.
  const said = safetyEmailSaid(await receiverLanguages(writer).of(host));
  await queueEmail(writer, { to: host.email, ...faceHostEmail(said, { name: host.name, appUrl: appUrl(), supportEmail: SUPPORT_EMAIL, newId }), key: `face-check:told:${reportId}` });
}

/** Everything the check's page and its two addresses need to know about one call of this person, or null when it is not a call she hosts. */
export async function faceCheckFor(userId: string, callId: string, now: Date): Promise<{ call: Call | null; state: FaceState; roomOpen: boolean; agreed: boolean; mayDecline: boolean } | null> {
  // No call: the check a host on hold starts from her own pages (plans/179, part 3). It can be made at any time.
  if (callId === NO_CALL) {
    const [profile] = await db.select({ country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
    if (!profile) return null;
    return { call: null, state: await holdCheckState(userId, db, now), roomOpen: true, agreed: await holdsFaceCheckNotice(userId, now), mayDecline: mayDeclineFaceCheck(profile.country ?? "") };
  }
  if (!UUID.test(callId)) return null;
  const [call] = await db.select().from(schema.calls).where(and(eq(schema.calls.id, callId), eq(schema.calls.hostId, userId)));
  if (!call) return null;
  const room = roomState(call, now);
  const over = Boolean(call.cancelledAt || call.safetyEndedAt) || room === "closed";
  let state = await faceCheckState(userId, call.id);
  // Her pass for this call closed the report, so nothing is asked any more: the page still says "Done".
  if (state.kind === "not_needed") {
    const [passed] = await db.select({ id: schema.faceChecks.id }).from(schema.faceChecks).where(and(eq(schema.faceChecks.userId, userId), eq(schema.faceChecks.callId, call.id), eq(schema.faceChecks.outcome, "passed"))).limit(1);
    if (passed) state = { kind: "done" };
  }
  const [profile] = await db.select({ country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
  return {
    call,
    // A call that is over needs no check any more. What was decided for it stays said: "done", or "no tries left"
    // (the call that was cancelled because of them).
    state: over && keptOut(state) ? ({ kind: "not_needed" } as FaceState) : state,
    /** A check is made only while the room is open, so a pass is never collected long before the call. */
    roomOpen: room === "open",
    agreed: await holdsFaceCheckNotice(userId, now),
    mayDecline: mayDeclineFaceCheck(profile?.country ?? ""),
  };
}

/** After the last failed try: the refusal with the number of tries and the support address. */
const noTries = () => new FaceCheckError(FACE_CHECK_REFUSALS.noTries, { tries: FACE_TRIES, supportEmail: SUPPORT_EMAIL });

/** While staff compare her new ID by eye: the refusal with the support address. */
const byEyeWaits = () => new FaceCheckError(FACE_CHECK_REFUSALS.byEyeWaits, { supportEmail: SUPPORT_EMAIL });

/** The refusal for a state in which no check can be started or finished. `hold`: for the check that lifts a hold, which names no call. */
function whyNot(state: FaceState, hold = false): FaceCheckError {
  if (state.kind === "no_tries") return hold ? new FaceCheckError(FACE_CHECK_REFUSALS.holdNoTries, { tries: FACE_TRIES, supportEmail: SUPPORT_EMAIL }) : noTries();
  // (While a person compares by eye, for either reason, the check from her own pages says the same sentence.)
  if (state.kind === "said_no" || (hold && state.kind === "by_eye_waits")) return new FaceCheckError(FACE_CHECK_REFUSALS.holdSaidNo, { supportEmail: SUPPORT_EMAIL });
  if (state.kind === "by_eye_waits") return byEyeWaits();
  if (state.kind === "new_id") return new FaceCheckError(hold ? FACE_CHECK_REFUSALS.holdNewIdNeeded : FACE_CHECK_REFUSALS.newIdNeeded);
  if (state.kind === "done") return new FaceCheckError(FACE_CHECK_REFUSALS.done);
  return new FaceCheckError(hold ? FACE_CHECK_REFUSALS.holdNotNeeded : FACE_CHECK_REFUSALS.notNeeded);
}

/**
 * A mark only this server can make, tying one try to the host and the call it was started for, and to Amazon's
 * number for it: nothing has to be stored for that. `attempt` is the try's own number, made here; it becomes
 * the id of the try's line, so a try is counted once however often its result is asked for.
 */
const proofOf = (userId: string, callId: string, sessionId: string, attempt: string) => markFor("face-check", userId, callId, sessionId, attempt);

/**
 * Starts a check: the host's agreement first (no agreement, no check), then a session at Amazon, which her
 * browser sends the video to. `agreed` and `shown`: the box, and the version of the notice the page showed;
 * asked only of a host who does not hold the notice in effect.
 */
export async function startFaceCheck(input: { userId: string; callId: string; agreed: boolean; shown: string | null; now: Date }, services: FaceServices = amazonAndStripe): Promise<{ sessionId: string; attempt: string; proof: string }> {
  const found = await faceCheckFor(input.userId, input.callId, input.now);
  if (!found) throw new FaceCheckError(FACE_CHECK_REFUSALS.notNeeded);
  if (found.state.kind !== "needed") throw whyNot(found.state, !found.call);
  if (!found.roomOpen) throw new FaceCheckError(FACE_CHECK_REFUSALS.notOpenYet);
  // Not set up: no check can be made, so no agreement to one is taken either. Trying again does not help, and she
  // is told so; staff are told here too (she may have come to the page without pressing "Join" first).
  if (!faceCheckConfigured()) {
    await tellStaffNotSetUp(input.userId, found.call);
    throw new FaceCheckError(found.call ? FACE_CHECK_REFUSALS.notSetUp : FACE_CHECK_REFUSALS.holdNotSetUp, { supportEmail: SUPPORT_EMAIL });
  }
  if (!found.agreed) {
    if (!input.agreed) throw new FaceCheckError(FACE_CHECK_REFUSALS.agreeNeeded);
    await acceptFaceCheckNotice({ userId: input.userId, shown: input.shown, now: input.now }).catch((error) => {
      throw error instanceof AgreementError ? new FaceCheckError(error.sentence, error.values) : error;
    });
  }
  let sessionId: string;
  try {
    sessionId = await services.createSession();
  } catch (error) {
    console.error(`[face check] Amazon could not start a check for ${found.call ? `call ${found.call.id}` : `the hold of ${input.userId}`} (${errorSummary(error)})`);
    throw new FaceCheckError(FACE_CHECK_REFUSALS.couldNot);
  }
  const attempt = randomUUID();
  return { sessionId, attempt, proof: proofOf(input.userId, found.call?.id ?? NO_CALL, sessionId, attempt) };
}

export type FaceResult =
  /** `passed` and `by_eye`: she may enter. `failed`: with `triesLeft`. `not_finished`: the video never came in whole; nothing was counted. */
  { outcome: "passed" | "by_eye" } | { outcome: "failed"; triesLeft: number } | { outcome: "not_finished" };

/**
 * Finishes a check: asks Amazon how the session came out, fetches the ID picture from Stripe, has Amazon compare
 * the two, and writes the one line. The pictures are held in memory for the length of this function only.
 * Asked a second time for the same try, it answers what was written the first time and counts nothing again.
 */
export async function finishFaceCheck(input: { userId: string; callId: string; sessionId: string; attempt: string; proof: string; now: Date }, services: FaceServices = amazonAndStripe): Promise<FaceResult> {
  const found = await faceCheckFor(input.userId, input.callId, input.now);
  if (!found) throw new FaceCheckError(FACE_CHECK_REFUSALS.notNeeded);
  // Only a try this server started for this host and this call: a pass made for one call is of no use for another.
  const expected = Buffer.from(proofOf(input.userId, found.call?.id ?? NO_CALL, input.sessionId, input.attempt));
  const given = Buffer.from(input.proof);
  if (!UUID.test(input.attempt) || given.length !== expected.length || !timingSafeEqual(given, expected)) throw new FaceCheckError(FACE_CHECK_REFUSALS.notFinished);
  const before = await resultOf(input.attempt, input.userId, found.call?.id ?? NO_CALL);
  if (before) return before;
  if (found.state.kind === "done") return { outcome: "passed" };
  if (found.state.kind !== "needed") throw whyNot(found.state, !found.call);
  if (!found.roomOpen) throw new FaceCheckError(FACE_CHECK_REFUSALS.notOpenYet);
  if (!found.agreed) throw new FaceCheckError(FACE_CHECK_REFUSALS.agreeNeeded);
  // Asked again here, as at the start: no picture is fetched or compared while the check does not count as set up
  // (a setting taken away since this try began, or a server that does not have it).
  if (!faceCheckConfigured()) throw new FaceCheckError(found.call ? FACE_CHECK_REFUSALS.notSetUp : FACE_CHECK_REFUSALS.holdNotSetUp, { supportEmail: SUPPORT_EMAIL });

  let outcome: "passed" | "failed" | "no_id_picture" | "id_picture_gone";
  /** The identity check whose picture was compared with: a pass counts only while it is still her newest passed one. */
  let comparedWith: string | null = null;
  try {
    const marks = passMarks();
    const live = await services.livenessResult(input.sessionId);
    if (!live.finished) return { outcome: "not_finished" };
    if (live.confidence < marks.liveness) outcome = "failed";
    else {
      if (!live.picture) throw new Error("Amazon gave no picture to compare.");
      // Her newest passed identity check: the picture of her face that Stripe keeps for it, fetched now.
      const [check] = await db
        .select({ id: schema.identityChecks.id, stripeSessionId: schema.identityChecks.stripeSessionId })
        .from(schema.identityChecks)
        .where(and(eq(schema.identityChecks.userId, input.userId), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true)))
        .orderBy(desc(schema.identityChecks.createdAt))
        .limit(1);
      comparedWith = check?.id ?? null;
      // (No passed check at all, because staff set hers aside: there is no picture either.)
      const idPicture = check ? await services.idPicture(check.stripeSessionId) : "gone";
      if (idPicture === "gone") outcome = "id_picture_gone";
      else {
        const alike = idPicture ? await services.similarity(live.picture, idPicture) : null;
        outcome = alike === null ? "no_id_picture" : alike >= marks.match ? "passed" : "failed";
      }
    }
  } catch (error) {
    // (Only the kind of error is written: never anything Amazon or Stripe sent.)
    console.error(`[face check] the check for ${found.call ? `call ${found.call.id}` : `the hold of ${input.userId}`} could not be made (${errorSummary(error)})`);
    throw new FaceCheckError(FACE_CHECK_REFUSALS.couldNot);
  }
  // Stripe no longer has the picture of her face: she is asked to do the ID check again, which stands for this
  // check (plans/179, decision 8). Not a failed try, and nothing for staff to decide.
  if (outcome === "id_picture_gone") {
    await db.transaction((tx) => askForNewId(tx, input.userId, input.now, comparedWith));
    throw new FaceCheckError(found.call ? FACE_CHECK_REFUSALS.newIdNeeded : FACE_CHECK_REFUSALS.holdNewIdNeeded);
  }
  // Stripe will not hand the picture out, or Amazon cannot read it: nothing can be compared by machine. That is
  // not a failed try, and it does not let her in either: staff are told, and she stays out until they have looked.
  if (outcome === "no_id_picture") {
    await tellStaff(db, input.userId, found.call, "no_id_picture");
    throw new FaceCheckError(found.call ? FACE_CHECK_REFUSALS.noIdPicture : FACE_CHECK_REFUSALS.holdNoIdPicture, { supportEmail: SUPPORT_EMAIL });
  }
  const { result, lastTryFailed } = await writeLine({ id: input.attempt, userId: input.userId, call: found.call, outcome, comparedWith });
  // Only the request that wrote the last failed line cancels: a try whose result is asked for again changes nothing.
  if (lastTryFailed && found.call) await cancelIfNotStarted(found.call.id);
  return result;
}

/**
 * "I do not agree: enter without the face check", for a host based where she may say no (the founder's decision:
 * the EU and the UK). She may enter this call, and staff are asked to compare by eye. Asked again at her next call.
 */
export async function enterWithoutFaceCheck(input: { userId: string; callId: string; now: Date }): Promise<void> {
  const found = await faceCheckFor(input.userId, input.callId, input.now);
  if (!found) throw new FaceCheckError(FACE_CHECK_REFUSALS.notNeeded);
  if (found.state.kind === "done" || found.state.kind === "said_no") return;
  if (found.state.kind !== "needed") throw whyNot(found.state, !found.call);
  // (Only a request written by hand gets here: the page offers the button only where she may say no.)
  if (!found.mayDecline) throw new FaceCheckError(found.call ? FACE_CHECK_TERMS.noElsewhere : FACE_CHECK_TERMS.noHoldElsewhere);
  if (!found.roomOpen) throw new FaceCheckError(FACE_CHECK_REFUSALS.notOpenYet);
  await writeLine({ id: randomUUID(), userId: input.userId, call: found.call, outcome: "by_eye" });
}

/**
 * For a try that has its line already: how things stand for this call now, read from the call's lines alone. Null
 * when the try has no line yet. A try that failed answers "passed" once another line lets her in, and otherwise
 * "failed" with the tries that are left. Asking never changes anything.
 */
async function resultOf(attempt: string, userId: string, callId: string, reader: Reader = db): Promise<FaceResult | null> {
  // The check that lifts a hold has no call: its try is found by its own number, and the tries left are today's.
  if (callId === NO_CALL) {
    if (!UUID.test(attempt)) return null;
    const [own] = await reader.select({ outcome: schema.faceChecks.outcome }).from(schema.faceChecks).where(and(eq(schema.faceChecks.id, attempt.toLowerCase()), eq(schema.faceChecks.userId, userId), isNull(schema.faceChecks.callId)));
    if (!own) return null;
    if (own.outcome !== "failed") return { outcome: own.outcome === "by_eye" ? "by_eye" : "passed" };
    const state = await holdCheckState(userId, reader);
    // The hold was lifted since (another try of hers passed): said as it is for a call, not as "no tries left".
    if (state.kind === "not_needed") return { outcome: "passed" };
    return { outcome: "failed", triesLeft: state.kind === "needed" ? state.triesLeft : 0 };
  }
  const lines = await reader.select({ id: schema.faceChecks.id, outcome: schema.faceChecks.outcome }).from(schema.faceChecks).where(and(eq(schema.faceChecks.userId, userId), eq(schema.faceChecks.callId, callId)));
  const own = lines.find((line) => line.id === attempt.toLowerCase());
  if (!own) return null;
  const letsIn = own.outcome !== "failed" ? own : lines.find((line) => line.outcome !== "failed");
  if (letsIn) return { outcome: letsIn.outcome === "by_eye" ? "by_eye" : "passed" };
  return { outcome: "failed", triesLeft: Math.max(0, FACE_TRIES - lines.length) };
}

/**
 * Writes the one line of a try, one at a time for each host and call, and emails staff where the plan says so: once
 * after the last failed try, and once when a host says no. `call` null: the check that lifts a hold.
 */
async function writeLine(input: { id: string; userId: string; call: Call | null; outcome: "passed" | "failed" | "by_eye"; /** For "passed": the identity check whose picture was compared with. */ comparedWith?: string | null }): Promise<{ result: FaceResult; /** This very write was the last failed try she had for a call. */ lastTryFailed: boolean }> {
  const { userId, call, outcome } = input;
  const only = (result: FaceResult) => ({ result, lastTryFailed: false });
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`face-check:${userId}:${call?.id ?? "hold"}`}))`);
    // Asked again with the place held: the same try may have been written a moment ago (its result asked for
    // twice), or another check of hers for this call may have finished.
    const written = await resultOf(input.id, userId, call?.id ?? NO_CALL, tx);
    if (written) return only(written);
    // Her profile's line is held from here on (./new-id.ts): an ID check of hers that passes at this moment, or a
    // report that closes, comes wholly before what is read below or wholly after this result is written.
    await holdHostLine(tx as Changer, userId);
    const state = call ? await faceCheckState(userId, call.id, tx) : await holdCheckState(userId, tx);
    if (state.kind === "done") return only({ outcome: "passed" });
    if (state.kind !== "needed") throw whyNot(state, !call);
    // A pass counts only if the picture it was compared with is still that of her newest passed identity check:
    // staff may have set that check aside while Amazon compared, or a new one may have come in. Nothing is written,
    // and she tries again.
    if (outcome === "passed") {
      const [newest] = await tx
        .select({ id: schema.identityChecks.id })
        .from(schema.identityChecks)
        .where(and(eq(schema.identityChecks.userId, userId), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true)))
        .orderBy(desc(schema.identityChecks.createdAt))
        .limit(1);
      if (!newest || newest.id !== input.comparedWith) throw new FaceCheckError(FACE_CHECK_REFUSALS.couldNot);
    }
    await tx.insert(schema.faceChecks).values({ id: input.id, userId, callId: call?.id ?? null, outcome });
    if (outcome === "by_eye") await tellStaff(tx, userId, call, "declined");
    if (outcome === "passed") {
      const now = new Date();
      // At the door of a call, a pass closes the report by itself, with the reason written on it (plans/179,
      // decision 6): she is not asked again. The check from her own pages closes nothing: the door of her next call
      // still asks for the one check (decision 15). Either pass lifts a hold.
      if (call) await closeStandInsForPass(tx as Changer, userId, "face", now);
      await liftHoldIn(tx as Changer, userId, now);
    }
    if (outcome !== "failed") return only({ outcome });
    const triesLeft = state.triesLeft - 1;
    if (triesLeft === 0) await tellStaff(tx, userId, call, "failed");
    return { result: { outcome, triesLeft }, lastTryFailed: triesLeft === 0 && call !== null };
  });
}

/**
 * After the last failed try: a call that has not started is cancelled by Connect, at no charge, with the step that
 * cancels a paused host's calls. So its customer cannot be charged for it by any way (cancelling late himself, or
 * "End call now" before the start), is told at once, and does not wait for a host who cannot come. A call that
 * has started is left to its record: a host who was never in it is paid nothing, and its customer is charged nothing.
 * (The money code is loaded here and not at the top: it reads the reports, and those read this file.)
 */
async function cancelIfNotStarted(callId: string): Promise<void> {
  try {
    const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
    const now = new Date();
    if (!call || call.cancelledAt || call.safetyEndedAt || call.startsAt <= now) return;
    const { cancelCall } = await import("@/lib/payments/cancel");
    const { ownPaymentOf } = await import("@/lib/payments/own");
    await cancelCall({ call, payment: await ownPaymentOf(call.id), by: "admin", now, reason: KEPT_OUT_BY_FACE_CHECK });
  } catch (error) {
    // She cannot enter either way, and staff were told of the failed check in its own step.
    console.error(`[face check] call ${callId} could not be cancelled after the last failed try (${errorSummary(error)})`);
  }
}
