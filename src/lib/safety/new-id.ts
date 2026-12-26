/**
 * "Someone else took my call", what a host's own check does (plans/179-someone-else-took-my-call-without-staff.md,
 * part 2): a face check she passes at the door of a call closes the report by itself, with the reason written on
 * it; and when Stripe no longer has the picture of her face, a new ID check is asked of her and stands for the
 * face check.
 *
 * A new ID check counts by itself only when it shows the SAME ID as an earlier passed check of hers (the same
 * mark, plans/86-one-id-one-account.md). With another ID, or with an earlier check from before IDs were marked,
 * the app cannot tell her from somebody else with their own ID: staff compare by eye, and until they have, no
 * face check is made with the new picture and, while such a report is open, she cannot enter her calls. That holds
 * for EVERY further check of a host that passes, asked for or not: one that was begun while it was asked for and
 * finished after the report closed is no different.
 *
 * A pass says nothing about the earlier call (decision 9): it never changes that call's money, and the report
 * still counts toward the second report (`passed_check` on the report says how it closed).
 *
 * Nothing here reads the identity or the face-check code, so both can read this file.
 */
import { and, desc, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { queueEmail } from "@/lib/email";
import { liftHoldIn } from "./hold";
import { passedFaceNote, passedIdNote, STAND_IN } from "./stand-in-words";

type Reader = Pick<typeof db, "select">;
type Writer = Pick<typeof db, "select" | "insert" | "update">;

const openStandIn = (hostId: string) => and(eq(schema.reports.reportedId, hostId), eq(schema.reports.reason, STAND_IN), eq(schema.reports.context, "call"), eq(schema.reports.status, "open"));

async function nameOf(reader: Reader, hostId: string): Promise<string> {
  const [profile] = await reader.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  if (profile) return profile.displayName;
  const [person] = await reader.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, hostId));
  return person?.name ?? "The host";
}

/** The two marks on a host's profile: a new ID check is asked of her; her new ID waits for staff's eye. */
export async function newIdMarks(reader: Reader, hostId: string): Promise<{ askedAt: Date | null; byEyeAt: Date | null }> {
  const [profile] = await reader.select({ askedAt: schema.hostProfiles.newIdAskedAt, byEyeAt: schema.hostProfiles.newIdByEyeAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  return { askedAt: profile?.askedAt ?? null, byEyeAt: profile?.byEyeAt ?? null };
}

/**
 * Holds the host's profile line for the rest of a database step. Every step that decides something about her
 * reports of this kind takes it FIRST, before it touches a report (a face check's result, an ID check's result,
 * staff's "I compared: it is her", a report the call's record disproved): so two of them never run through each
 * other, and never wait for each other in a ring.
 */
export async function holdHostLine(tx: Writer, hostId: string): Promise<void> {
  await tx.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId)).for("update");
}

/**
 * Stripe has no picture of her face any more: a new ID check is asked of her, from this moment. Asked once: a second
 * finding moves nothing. Only while such a report is open: an answer from Stripe that comes in after the last one
 * closed asks nothing of her. Called inside a database step, so her profile's line is held while this is decided
 * (`holdHostLine`): the steps that close a report come wholly before this or wholly after.
 *
 * `checked`: the identity check whose picture Stripe was asked about (null: she had none). Stripe was asked outside
 * this step, and that takes a moment: if a newer check of hers passed meanwhile, the finding is about an old
 * picture and nothing is asked.
 */
export async function askForNewId(tx: Writer, hostId: string, now: Date, checked: string | null): Promise<void> {
  const [profile] = await tx.select({ askedAt: schema.hostProfiles.newIdAskedAt, byEyeAt: schema.hostProfiles.newIdByEyeAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId)).for("update");
  if (!profile || profile.askedAt || profile.byEyeAt) return;
  const [newest] = await tx
    .select({ id: schema.identityChecks.id })
    .from(schema.identityChecks)
    .where(and(eq(schema.identityChecks.userId, hostId), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true)))
    .orderBy(desc(schema.identityChecks.createdAt))
    .limit(1);
  if ((newest?.id ?? null) !== checked) return;
  const [open] = await tx.select({ id: schema.reports.id }).from(schema.reports).where(openStandIn(hostId)).limit(1);
  if (!open) return;
  await tx.update(schema.hostProfiles).set({ newIdAskedAt: now }).where(eq(schema.hostProfiles.userId, hostId));
}

/**
 * Closes every open report "Someone else took my call" about this host, with the reason written on it and the
 * check that did it. Nobody is emailed: the customer's one email is the one about the money. With no such
 * report open any more, a new ID check is no longer asked of her either. Returns how many were closed.
 */
export async function closeStandInsForPass(tx: Writer, hostId: string, check: "face" | "id", now: Date): Promise<number> {
  const name = await nameOf(tx, hostId);
  const closed = await tx
    .update(schema.reports)
    .set({ status: "closed", adminNote: check === "face" ? passedFaceNote(name, now) : passedIdNote(name, now), closedAt: now, passedCheck: check })
    .where(openStandIn(hostId))
    .returning({ id: schema.reports.id });
  await tx.update(schema.hostProfiles).set({ newIdAskedAt: null }).where(eq(schema.hostProfiles.userId, hostId));
  return closed.length;
}

/**
 * After a report of this kind closed some other way (the record shows the two never met; staff compared by eye):
 * with none open any more, a new ID check is no longer asked of the host. A new ID that waits for staff's eye
 * keeps waiting: nobody has compared it yet. The caller holds her profile's line (`holdHostLine`), so two reports
 * closed at the same moment cannot each take the other for still open.
 */
export async function dropNewIdAskIfSettled(tx: Writer, hostId: string): Promise<void> {
  const [open] = await tx.select({ id: schema.reports.id }).from(schema.reports).where(openStandIn(hostId)).limit(1);
  if (!open) await tx.update(schema.hostProfiles).set({ newIdAskedAt: null }).where(eq(schema.hostProfiles.userId, hostId));
}

/** Staff compared by eye, "it is her": both marks come off, and from then on her newest ID picture is the one a face check compares with. */
export async function clearNewIdMarks(tx: Writer, hostId: string): Promise<void> {
  await tx.update(schema.hostProfiles).set({ newIdAskedAt: null, newIdByEyeAt: null }).where(eq(schema.hostProfiles.userId, hostId));
}

/** The email to staff when a host's new ID check shows another ID. English for good: only staff read it. */
export const NEW_ID_STAFF = {
  subject: (hostName: string) => `Please compare by eye: ${hostName} did the ID check again with another ID`,
  text: (hostName: string, link: string) =>
    `A report "Someone else took my call" about ${hostName} is open, and ${hostName} has passed the ID check again with another ID than the first one (a renewed passport, another document, or a first check from before IDs were marked). The app cannot tell whether it is the same person. The host cannot enter calls until you have compared by eye: the new ID picture at Stripe, the host's public accounts, and the reporter's picture if there is one. Then press "I compared: it is her" on the report:\n${link}`,
};

/** One email to every master (a support person gets none of the app's alerts: plans/178, part 3), once for each `what` (the check that passed, or the report that opened while it waits). */
export async function tellStaffOfNewId(tx: Writer, hostId: string, what: string, appUrl: string): Promise<void> {
  const name = await nameOf(tx, hostId);
  const admins = await tx.select({ id: schema.user.id, email: schema.user.email }).from(schema.admins).innerJoin(schema.user, eq(schema.user.id, schema.admins.userId)).where(eq(schema.admins.role, "master"));
  for (const admin of admins) {
    await queueEmail(tx, { to: admin.email, subject: NEW_ID_STAFF.subject(name), text: NEW_ID_STAFF.text(name, `${appUrl}/admin/reports`), key: `new-id-by-eye:${what}:${admin.id}` });
  }
}

/**
 * Called in the step that writes "passed" for an ID check (identity.ts), with that step's own database step.
 * Only for a host, and only for a check that is not her first:
 *   - the same ID as an earlier passed check of hers: where a new check was asked of her and this check was begun
 *     after that, the reports close with their reason ("same"), or, for a host on hold, the hold is lifted and
 *     the reports stay; a check she began before she was asked is no new proof, and where none was asked nothing
 *     follows;
 *   - another ID, or no earlier mark to compare with: the new picture waits for staff's eye ("by_eye"), whether the
 *     check was asked for or not. Every admin is emailed once if such a report is open now; if none is, staff are
 *     told when one opens (reports.ts).
 * Null for an ordinary first check, and for anybody who is not a host.
 */
export async function newIdPassedIn(tx: Writer, userId: string, checkId: string, mark: string | null, now: Date, appUrl: string): Promise<"same" | "by_eye" | null> {
  const [profile] = await tx.select({ askedAt: schema.hostProfiles.newIdAskedAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)).for("update");
  if (!profile) return null;
  const earlier = await tx
    .select({ mark: schema.identityChecks.idMark })
    .from(schema.identityChecks)
    .where(and(eq(schema.identityChecks.userId, userId), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true), ne(schema.identityChecks.id, checkId)));
  // Her first check, and nothing was asked of her: an ordinary pass.
  if (earlier.length === 0 && !profile.askedAt) return null;
  if (mark !== null && earlier.some((check) => check.mark === mark)) {
    const [own] = await tx.select({ createdAt: schema.identityChecks.createdAt }).from(schema.identityChecks).where(eq(schema.identityChecks.id, checkId));
    if (!profile.askedAt || !own || own.createdAt <= profile.askedAt) return null;
    // On hold (plans/179, part 3; Astra's point 11): the new check stands for the check from her own pages. It
    // lifts the hold and closes nothing: the door of her next call asks for the one face check, with the new picture.
    // (The moment of the lift is this one, not the moment the check was read at Stripe: a report made in between
    // is from before the lift.)
    if (await liftHoldIn(tx, userId, new Date())) {
      await tx.update(schema.hostProfiles).set({ newIdAskedAt: null }).where(eq(schema.hostProfiles.userId, userId));
      return "same";
    }
    await closeStandInsForPass(tx, userId, "id", now);
    return "same";
  }
  await tx.update(schema.hostProfiles).set({ newIdAskedAt: null, newIdByEyeAt: now }).where(eq(schema.hostProfiles.userId, userId));
  const [open] = await tx.select({ id: schema.reports.id }).from(schema.reports).where(openStandIn(userId)).limit(1);
  if (open) await tellStaffOfNewId(tx, userId, `check:${checkId}`, appUrl);
  return "by_eye";
}
