/**
 * The face check before a call (plans/62-stand-in-hosts.md, part 4): is one needed, start one,
 * finish one.
 *
 * Who is asked: only a host about whom a report "Someone else took my call" is open, before every
 * call she hosts, until staff close the report (decision 29). One pass counts for that one call,
 * also when her connection drops and she comes back. Nobody else is ever asked.
 *
 * What is written: one line for each check (who, which call, how it came out, when), and the
 * host's agreement to the Face Check Notice, like every other agreement. No picture, no
 * measurement of a face and no score is kept, here or in a log (decision 30).
 *
 * What a line does:
 *   passed   she may enter this call.
 *   failed   after a few of these she cannot enter this call; staff get one email, and nothing is
 *            paused (decision 31). The customer is then charged nothing, as when a host does not come.
 *   by_eye   no check by machine was made for this call, she may enter, and staff were asked to
 *            compare by eye: she is based in the EU, the EEA or the UK and did not agree (the
 *            founder's decision), or Stripe had no ID picture to compare with.
 *
 * While the face check is switched on but not set up (no Amazon keys), no host is kept out: she
 * enters, and staff are asked to compare by eye, once for each call.
 */
import { timingSafeEqual } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call } from "@/db/schema";
import { acceptFaceCheckNotice, AgreementError, holdsFaceCheckNotice } from "@/legal/accept";
import { markFor } from "@/lib/app-door/mark";
import { roomState } from "@/lib/calls";
import { errorSummary, queueEmail } from "@/lib/email";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { amazonAndStripe, faceCheckConfigured, passMarks, type FaceServices } from "./face-services";
import { type ByEyeReason, FACE_TRIES, FACE_WORDS, mayDeclineFaceCheck } from "./face-words";
import { STAND_IN } from "./stand-in-words";
import { switches } from "./switches";

/** Refused, in a sentence the host can read. */
export class FaceCheckError extends Error {}

type Reader = Pick<typeof db, "select">;
type Writer = Pick<typeof db, "select" | "insert">;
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
  /** One is needed, but it cannot be made: the Amazon keys are not set. She enters, and staff compare by eye. */
  | { kind: "not_set_up" }
  /** She failed for this call as often as is allowed. */
  | { kind: "no_tries" }
  | { kind: "needed"; triesLeft: number };

/** Where this host stands for this call. The caller knows that the call is hers to host. */
export async function faceCheckState(hostId: string, callId: string, reader: Reader = db): Promise<FaceState> {
  // (The question nearly everyone is done after: no such report is open.)
  if ((await openStandIns(hostId, reader)).length === 0) return { kind: "not_needed" };
  if ((await switches(reader)).faceCheckOff) return { kind: "not_needed" };
  const lines = await reader.select({ outcome: schema.faceChecks.outcome }).from(schema.faceChecks).where(and(eq(schema.faceChecks.userId, hostId), eq(schema.faceChecks.callId, callId)));
  if (lines.some((line) => line.outcome === "passed" || line.outcome === "by_eye")) return { kind: "done" };
  if (!faceCheckConfigured()) return { kind: "not_set_up" };
  const failed = lines.filter((line) => line.outcome === "failed").length;
  return failed >= FACE_TRIES ? { kind: "no_tries" } : { kind: "needed", triesLeft: FACE_TRIES - failed };
}

/**
 * Asked by the join check for a host, right before an entry pass is made (video/enter.ts): the sentence that
 * keeps her out of this call, or null when she may enter. Every way into a room goes through the join check,
 * so a direct request for an entry pass gets the same answer.
 */
export async function faceCheckAtEntry(hostId: string, call: Call): Promise<string | null> {
  const state = await faceCheckState(hostId, call.id);
  if (state.kind === "needed") return FACE_WORDS.needed;
  if (state.kind === "no_tries") return FACE_WORDS.noTries(SUPPORT_EMAIL);
  // Switched on but not set up: nobody is kept out for that. Staff are asked to compare by eye, once for each call.
  if (state.kind === "not_set_up") await askStaff(db, hostId, call, "by_eye", "not_set_up").catch((error) => console.error(`[face check] staff could not be asked to compare by eye for call ${call.id} (${errorSummary(error)})`));
  return null;
}

/** One email to every admin, once for each call and kind: "not passed", or "please compare by eye". */
async function askStaff(writer: Writer, hostId: string, call: Pick<Call, "id" | "startsAt">, kind: "failed" | "by_eye", why: ByEyeReason = "declined"): Promise<void> {
  const [host] = await writer.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, hostId));
  const [profile] = await writer.select({ displayName: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  const name = profile ? `${profile.displayName} (@${profile.handle})` : (host?.name ?? "A host");
  const references = (await openStandIns(hostId, writer)).map((reference) => `R-${reference}`).join(", ") || "now closed";
  const start = `${call.startsAt.toISOString().slice(0, 16).replace("T", " ")} UTC`;
  const link = `${appUrl()}/admin/reports`;
  const admins = await writer.select({ email: schema.user.email, id: schema.user.id }).from(schema.admins).innerJoin(schema.user, eq(schema.user.id, schema.admins.userId));
  for (const admin of admins) {
    await queueEmail(writer, {
      to: admin.email,
      subject: kind === "failed" ? FACE_WORDS.staffFailedSubject(name) : FACE_WORDS.staffByEyeSubject(name),
      text: kind === "failed" ? FACE_WORDS.staffFailedText(name, start, references, link) : FACE_WORDS.staffByEyeText(name, start, why, references, link),
      key: `face-check:${kind}:${call.id}:${admin.id}`,
    });
  }
}

/**
 * The one email to a host when a report "Someone else took my call" about her opens (decision 33), written in
 * the report's own step. Only while a face check will really be asked of her: switched on, and set up.
 */
export async function tellHostOfFaceChecks(writer: Writer, hostId: string, reportId: string): Promise<void> {
  if ((await switches(writer)).faceCheckOff || !faceCheckConfigured()) return;
  const [host] = await writer.select({ name: schema.user.name, email: schema.user.email }).from(schema.user).where(eq(schema.user.id, hostId));
  if (host) await queueEmail(writer, { to: host.email, subject: FACE_WORDS.hostSubject, text: FACE_WORDS.hostText(host.name, appUrl(), SUPPORT_EMAIL), key: `face-check:told:${reportId}` });
}

/** Everything the check's page and its two addresses need to know about one call of this person, or null when it is not a call she hosts. */
export async function faceCheckFor(userId: string, callId: string, now: Date) {
  if (!UUID.test(callId)) return null;
  const [call] = await db.select().from(schema.calls).where(and(eq(schema.calls.id, callId), eq(schema.calls.hostId, userId)));
  if (!call) return null;
  const room = roomState(call, now);
  const over = Boolean(call.cancelledAt || call.safetyEndedAt) || room === "closed";
  const [profile] = await db.select({ country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
  return {
    call,
    state: over ? ({ kind: "not_needed" } as FaceState) : await faceCheckState(userId, call.id),
    /** A check is made only while the room is open, so a pass is never collected long before the call. */
    roomOpen: room === "open",
    agreed: await holdsFaceCheckNotice(userId, now),
    mayDecline: mayDeclineFaceCheck(profile?.country ?? ""),
  };
}

/** The sentence for a state in which no check can be started or finished. */
function whyNot(state: FaceState): string {
  return state.kind === "no_tries" ? FACE_WORDS.noTries(SUPPORT_EMAIL) : state.kind === "done" ? FACE_WORDS.done : FACE_WORDS.notNeeded;
}

/** A mark only this server can make, tying one of Amazon's sessions to the host and the call it was started for: nothing has to be stored for that. */
const proofOf = (userId: string, callId: string, sessionId: string) => markFor("face-check", userId, callId, sessionId);

/**
 * Starts a check: the host's agreement first (no agreement, no check), then a session at Amazon, which her
 * browser sends the video to. `agreed` and `shown`: the box, and the version of the notice the page showed;
 * asked only of a host who does not hold the notice in effect.
 */
export async function startFaceCheck(input: { userId: string; callId: string; agreed: boolean; shown: string | null; now: Date }, services: FaceServices = amazonAndStripe): Promise<{ sessionId: string; proof: string }> {
  const found = await faceCheckFor(input.userId, input.callId, input.now);
  if (!found) throw new FaceCheckError(FACE_WORDS.notNeeded);
  if (found.state.kind !== "needed") throw new FaceCheckError(whyNot(found.state));
  if (!found.roomOpen) throw new FaceCheckError(FACE_WORDS.notOpenYet);
  if (!found.agreed) {
    if (!input.agreed) throw new FaceCheckError(FACE_WORDS.agreeNeeded);
    await acceptFaceCheckNotice({ userId: input.userId, shown: input.shown, now: input.now }).catch((error) => {
      throw error instanceof AgreementError ? new FaceCheckError(error.message) : error;
    });
  }
  let sessionId: string;
  try {
    sessionId = await services.createSession();
  } catch (error) {
    console.error(`[face check] Amazon could not start a check for call ${found.call.id} (${errorSummary(error)})`);
    throw new FaceCheckError(FACE_WORDS.couldNot);
  }
  return { sessionId, proof: proofOf(input.userId, found.call.id, sessionId) };
}

export type FaceResult =
  /** `passed` and `by_eye`: she may enter. `failed`: with `triesLeft`. `not_finished`: the video never came in whole; nothing was counted. */
  { outcome: "passed" | "by_eye" } | { outcome: "failed"; triesLeft: number } | { outcome: "not_finished" };

/**
 * Finishes a check: asks Amazon how the session came out, fetches the ID picture from Stripe, has Amazon compare
 * the two, and writes the one line. The pictures are held in memory for the length of this function only.
 */
export async function finishFaceCheck(input: { userId: string; callId: string; sessionId: string; proof: string; now: Date }, services: FaceServices = amazonAndStripe): Promise<FaceResult> {
  const found = await faceCheckFor(input.userId, input.callId, input.now);
  if (!found) throw new FaceCheckError(FACE_WORDS.notNeeded);
  // Only a session this server started for this host and this call: a pass made for one call is of no use for another.
  const expected = Buffer.from(proofOf(input.userId, found.call.id, input.sessionId));
  const given = Buffer.from(input.proof);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new FaceCheckError(FACE_WORDS.notFinished);
  if (found.state.kind === "done") return { outcome: "passed" };
  if (found.state.kind !== "needed") throw new FaceCheckError(whyNot(found.state));
  if (!found.roomOpen) throw new FaceCheckError(FACE_WORDS.notOpenYet);
  if (!found.agreed) throw new FaceCheckError(FACE_WORDS.agreeNeeded);

  let outcome: "passed" | "failed" | "by_eye";
  try {
    const marks = passMarks();
    const live = await services.livenessResult(input.sessionId);
    if (!live.finished) return { outcome: "not_finished" };
    if (live.confidence < marks.liveness) outcome = "failed";
    else {
      if (!live.picture) throw new Error("Amazon gave no picture to compare.");
      // Her newest passed identity check: the picture of her face that Stripe keeps for it, fetched now.
      const [check] = await db
        .select({ stripeSessionId: schema.identityChecks.stripeSessionId })
        .from(schema.identityChecks)
        .where(and(eq(schema.identityChecks.userId, input.userId), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true)))
        .orderBy(desc(schema.identityChecks.createdAt))
        .limit(1);
      const idPicture = check ? await services.idPicture(check.stripeSessionId) : null;
      const alike = idPicture ? await services.similarity(live.picture, idPicture) : null;
      // Nothing to compare with: not her failure. She enters, and a person compares.
      outcome = alike === null ? "by_eye" : alike >= marks.match ? "passed" : "failed";
    }
  } catch (error) {
    // (Only the kind of error is written: never anything Amazon or Stripe sent.)
    console.error(`[face check] the check for call ${found.call.id} could not be made (${errorSummary(error)})`);
    throw new FaceCheckError(FACE_WORDS.couldNot);
  }
  return writeLine({ userId: input.userId, call: found.call, outcome, why: "no_id_picture" });
}

/**
 * "I do not agree: enter without the face check", for a host based where she may say no (the founder's decision:
 * the EU and the UK). She may enter this call, and staff are asked to compare by eye. Asked again at her next call.
 */
export async function enterWithoutFaceCheck(input: { userId: string; callId: string; now: Date }): Promise<void> {
  const found = await faceCheckFor(input.userId, input.callId, input.now);
  if (!found) throw new FaceCheckError(FACE_WORDS.notNeeded);
  if (found.state.kind === "done") return;
  if (found.state.kind !== "needed") throw new FaceCheckError(whyNot(found.state));
  if (!found.mayDecline) throw new FaceCheckError(FACE_WORDS.noElsewhere);
  if (!found.roomOpen) throw new FaceCheckError(FACE_WORDS.notOpenYet);
  await writeLine({ userId: input.userId, call: found.call, outcome: "by_eye", why: "declined" });
}

/** Writes the one line of a check, one at a time for each host and call, and emails staff where the plan says so: once after the last failed try, and once for "compare by eye". */
async function writeLine(input: { userId: string; call: Call; outcome: "passed" | "failed" | "by_eye"; why: ByEyeReason }): Promise<FaceResult> {
  const { userId, call, outcome } = input;
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`face-check:${userId}:${call.id}`}))`);
    // Asked again with the place held: another check of hers for this call may have finished a moment ago.
    const state = await faceCheckState(userId, call.id, tx);
    if (state.kind === "done") return { outcome: "passed" as const };
    if (state.kind !== "needed") throw new FaceCheckError(whyNot(state));
    await tx.insert(schema.faceChecks).values({ userId, callId: call.id, outcome });
    if (outcome === "by_eye") await askStaff(tx, userId, call, "by_eye", input.why);
    if (outcome !== "failed") return { outcome };
    const triesLeft = state.triesLeft - 1;
    if (triesLeft === 0) await askStaff(tx, userId, call, "failed");
    return { outcome, triesLeft };
  });
}
