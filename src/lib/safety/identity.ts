/**
 * The identity check: a photo of an ID and a matching selfie, on Stripe's own
 * pages (Stripe Identity). We keep the outcome, "18 or older" and the name on
 * the ID; never the date of birth, the ID number or any picture. The date of
 * birth is read from Stripe once, to work out the age, and is not kept (the
 * identity page says so). The result is always read from Stripe, never from
 * the browser. A result of "under 18" pauses the account (refreshIdentity).
 *
 * One ID, one account (plans/86-one-id-one-account.md): the ID's number is read
 * from Stripe in that same moment and turned into a scrambled mark (id-mark.ts).
 * Only the mark is kept. A check whose mark another account already has does
 * not pass (id-claims.ts). The number is never written anywhere, and nothing
 * Stripe answers is ever put into an error message or a log here.
 */
import { createHmac } from "node:crypto";
import { and, desc, eq, gt, inArray, isNull, ne, or, sql } from "drizzle-orm";
import Stripe from "stripe";
import { db, schema } from "@/db";
import { stripe } from "@/lib/payments/stripe";
import { Refusal } from "@/lib/home/refusal";
import { recordAdminAction } from "./audit";
import { claimIn, letGoIfUnshownIn, lookAgainAtRefused, tellHolderIn } from "./id-claims";
import { idMark, idMarkKeyConfigured, markSettings } from "./id-mark";
import { adultAt, hostIdStand, IDENTITY_TRIES, SAME_ID, SET_ASIDE, tooLateToRead, UNREADABLE, wantsMark, type HostIdStand } from "./identity-rules";
import { ID_CHECK_REFUSALS, type IdRefusal } from "./identity-words";
import { newIdMarks, newIdPassedIn } from "./new-id";

// The statuses are named in identity-rules.ts, which reads no database, so that id-claims.ts can use them too.
export { SAME_ID, SET_ASIDE, UNREADABLE };

/**
 * Reading the date of birth and the ID's number from a check needs a separate, restricted Stripe
 * key with the "sensitive verification results" permission. Without it the
 * check still runs, but "18 or older" cannot be read, so nobody passes.
 */
export function identityResultsKeyConfigured(): boolean {
  return Boolean(process.env.STRIPE_IDENTITY_KEY?.startsWith("rk_test_") || (process.env.STRIPE_IDENTITY_KEY?.startsWith("rk_live_") && process.env.ALLOW_LIVE_STRIPE === "yes"));
}
let resultsClient: Stripe | null = null;
/** The Stripe client for an identity check's sensitive results: the restricted key when there is one. The face check fetches the ID picture with it (face-services.ts). */
export function identityResults(): Stripe {
  if (!identityResultsKeyConfigured()) return stripe();
  resultsClient ??= new Stripe(process.env.STRIPE_IDENTITY_KEY!);
  return resultsClient;
}

/**
 * The ID check cannot be started or go on, for a reason the person can read.
 *
 * A refusal that can know its sentence (plans/171, part 3, piece 3a; part 2, rule 3): one made from an entry of a
 * words object in an area ending "-refusals" and the values of its blanks can be said in the reader's language by
 * whoever catches it (`refusalSaid`, `refuseWith`). Its sentences are the area "id-check-refusals"
 * (./identity-words.ts, piece 3g). One made from a finished text is shown as it is, in English.
 */
export class IdentityError<T extends string = string> extends Refusal<T> {}

export { hostIdStand, IDENTITY_TRIES };
export type { HostIdStand };

export type IdentityState = {
  passed: boolean;
  adult: boolean | null;
  verifiedName: string | null;
  triesLeft: number;
  pending: boolean;
  checkId: string | null;
  /** A check gave an age under 18, and the person has not passed one. Such a person's host page is never shown (plans/82). */
  underage: boolean;
  /**
   * The person has not passed, and their newest check was refused under plans/86: its ID is linked to another
   * account ("same_id"; "same_id_gone" when that account is closed or deleted, so nobody was emailed), or the ID's
   * number could not be read. Null otherwise. The ID pages say it; nothing else reads it.
   */
  refused: IdRefusal | null;
};

type Reader = Pick<typeof db, "select">;

/** Where this person stands. Only reads. Code inside a database step of its own passes that step as the reader. */
export async function identityState(userId: string, reader: Reader = db): Promise<IdentityState> {
  const checks = await reader.select().from(schema.identityChecks).where(eq(schema.identityChecks.userId, userId)).orderBy(desc(schema.identityChecks.createdAt));
  return stateFrom(checks, userId, reader);
}

/**
 * The same for the ID pages and for the step that starts a check. They differ for one person only: a host who is
 * asked to do the ID check AGAIN (plans/179-someone-else-took-my-call-without-staff.md, part 2: Stripe no longer has
 * the picture of her face, and a report "Someone else took my call" is open). For her the pages show the check
 * once more, with three tries of its own, counted from the moment it was asked for. Everything else of the app
 * keeps reading `identityState`: she passed, and stays a host with a confirmed ID.
 */
export async function idPageState(userId: string, reader: Reader = db): Promise<IdentityState> {
  const state = await identityState(userId, reader);
  // (Also when staff set her first check aside meanwhile: the new check keeps its own three tries.)
  const { askedAt } = await newIdMarks(reader, userId);
  if (!askedAt) return state;
  const since = await reader.select().from(schema.identityChecks).where(and(eq(schema.identityChecks.userId, userId), gt(schema.identityChecks.createdAt, askedAt))).orderBy(desc(schema.identityChecks.createdAt));
  return stateFrom(since, userId, reader);
}

async function stateFrom(checks: (typeof schema.identityChecks.$inferSelect)[], userId: string, reader: Reader): Promise<IdentityState> {
  const passed = checks.find((c) => c.status === "verified" && c.adult === true);
  // A check whose number could not be read is not the person's fault, and is not a used try (plans/86, decision 17).
  const used = checks.filter((c) => c.status !== "canceled" && c.status !== SET_ASIDE && c.status !== UNREADABLE).length;
  return {
    passed: Boolean(passed),
    underage: !passed && checks.some((c) => c.status === "verified" && c.adult === false),
    checkId: passed?.id ?? null,
    adult: passed?.adult ?? null,
    verifiedName: passed?.verifiedName ?? null,
    triesLeft: Math.max(0, IDENTITY_TRIES - used),
    // A check that passed at Stripe with the age still open (around the 18th birthday, `adultAt`) is not over
    // either: it is read again by itself, so the person is not told that it failed.
    pending: checks.some((c) => c.status === "started" || c.status === "processing" || (c.status === "verified" && c.adult === null)),
    refused: passed ? null : await refusalOf(checks[0], userId, reader),
  };
}

/** What the newest check says, when it was refused under plans/86. One more question, and only in that rare case. */
async function refusalOf(newest: { status: string; idMark: string | null } | undefined, userId: string, reader: Reader): Promise<IdRefusal | null> {
  if (newest?.status === UNREADABLE) return "unreadable";
  if (newest?.status !== SAME_ID) return null;
  if (!newest.idMark) return "same_id";
  const [holder] = await reader
    .select({ id: schema.user.id, closedAt: schema.user.closedAt })
    .from(schema.idClaims)
    .innerJoin(schema.user, eq(schema.user.id, schema.idClaims.userId))
    .where(eq(schema.idClaims.mark, newest.idMark));
  return holder && holder.id !== userId && holder.closedAt !== null ? "same_id_gone" : "same_id";
}

/**
 * Which of these people have passed, for the "ID confirmed" mark a host sees. The same test as
 * identityState's "passed": a verified check by an adult. One question for the whole list.
 */
export async function verifiedAmong(userIds: string[]): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  const rows = await db
    .selectDistinct({ userId: schema.identityChecks.userId })
    .from(schema.identityChecks)
    .where(and(inArray(schema.identityChecks.userId, userIds), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true)));
  return new Set(rows.map((row) => row.userId));
}

/**
 * Starts a check at Stripe and returns the address of Stripe's page. Each person gets a few tries.
 *
 * `noticeVersion` is the version of the Identity Check Notice the person agreed to just before (plans/46,
 * decision 9). It is written on this check's own line, so every attempt has its evidence, and that line exists
 * before the person is sent to Stripe's pages, where the pictures are taken. Asking Stripe for a check collects
 * nothing.
 */
export async function startIdentityCheck(user: { id: string; email: string }, returnUrl: string, noticeVersion: string): Promise<string> {
  return (await startNumberedCheck(user, () => returnUrl, noticeVersion)).url;
}

/**
 * The same, for a step that must know afterwards WHICH check it started (the one button for the ID check and the
 * payout set-up, plans/176-two-steps-to-start.md, part 3): the check's own number is made first, so that the address
 * Stripe sends the person back to can carry it. The number is the id of the check's line here. Nobody else can know
 * it: it is made with the server's secret from the same label that keeps a press sent twice from starting two
 * checks, so the two presses also ask Stripe for one and the same address.
 */
export async function startNumberedCheck(user: { id: string; email: string }, returnUrlFor: (checkId: string) => string, noticeVersion: string): Promise<{ url: string; checkId: string }> {
  // (A host who is asked to do the check again may start one although she passed before: `idPageState`.)
  const state = await idPageState(user.id);
  if (state.passed) throw new IdentityError(ID_CHECK_REFUSALS.passedAlready);
  if (state.triesLeft === 0) throw new IdentityError(ID_CHECK_REFUSALS.noTriesLeft);
  // Numbered by every check ever started for this person, so a key is never used twice; and tied to the notice's
  // version, so two presses under different versions never share one check.
  // (NOT tied to where Stripe returns to. With the return address in the key, presses sent at the same moment from
  // several pages would each start a check of their own, past the few tries a person has. Under one key Stripe
  // gives them one check, or refuses the press that asks for another address.)
  const idempotencyKey = `identity:${user.id}:${noticeVersion}:${(await db.select({ n: sql<number>`count(*)::int` }).from(schema.identityChecks).where(eq(schema.identityChecks.userId, user.id)))[0].n + 1}`;
  const checkId = checkNumber(idempotencyKey);
  const session = await stripe().identity.verificationSessions.create(
    {
      type: "document",
      options: { document: { require_matching_selfie: true, require_live_capture: true } },
      metadata: { userId: user.id },
      return_url: returnUrlFor(checkId),
    },
    { idempotencyKey },
  );
  await db.insert(schema.identityChecks).values({ id: checkId, userId: user.id, stripeSessionId: session.id, status: session.status === "requires_input" ? "started" : session.status, noticeVersion }).onConflictDoNothing();
  if (!session.url) throw new IdentityError(ID_CHECK_REFUSALS.noStripePage);
  return { url: session.url, checkId };
}

/** A check's own number, in the form of the ids of its table: made from its label with the server's secret, so it cannot be guessed. */
function checkNumber(label: string): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set. Check .env.local.");
  const hex = createHmac("sha256", secret).update(`identity-check:${label}`).digest("hex");
  // (The two fixed digits make it a well-formed id of the random kind, like every other id of the table.)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** How long after it was started a check still leads on to the payout form (plans/176, part 3). */
export const PASS_ON_MINUTES = 60;

/**
 * Whether the person who comes back from Stripe's ID check with this number is led on to Stripe's payout form
 * (plans/176, part 3): the check with that number is theirs, was started less than an hour ago, and Stripe says of
 * it "verified" or "processing". A check that was only opened and left counts as neither, and so does one that
 * did not go through. Asked AFTER the result was read from Stripe (`refreshIdentity`). Whether she still needs a
 * payout account is the caller's question.
 */
export async function leadsOnAfterCheck(userId: string, checkId: unknown, now: Date): Promise<boolean> {
  if (typeof checkId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(checkId)) return false;
  const [check] = await db.select({ userId: schema.identityChecks.userId, status: schema.identityChecks.status, adult: schema.identityChecks.adult, createdAt: schema.identityChecks.createdAt }).from(schema.identityChecks).where(eq(schema.identityChecks.id, checkId));
  if (!check || check.userId !== userId) return false;
  if (now.getTime() - check.createdAt.getTime() >= PASS_ON_MINUTES * 60_000) return false;
  // ("verified" with an age under 18 pauses the account: nobody is led on from that.)
  return check.status === "processing" || (check.status === "verified" && check.adult !== false);
}

/** What Stripe says about a check without any special permission: where it stands, and what kind of document it was. */
export type Looked = {
  status: string;
  /** The account the check was started for, as written on it at Stripe. */
  userId: string | null;
  /** Stripe says the last try on this check went wrong. */
  failed: boolean;
  /** When Stripe finished looking at the check. The 48 hours for reading its sensitive results count from here. */
  processedAt: Date | null;
  kind: string | null;
  country: string | null;
  /** The state or province in the address on the document. Part of a driving licence's mark (id-mark.ts). */
  region: string | null;
  firstName: string | null;
  lastName: string | null;
};
/** The sensitive part of a passed check: the date of birth and the ID's number. Used in the one step that reads them, and kept nowhere. */
export type Sensitive = { dob: { year: number | null; month: number | null; day: number | null } | null; number: string | null };
/** Stripe refused to hand out a check's sensitive results: the check is older than Stripe lets this key read, or the key lacks the permission. */
export class SensitiveRefused extends Error {}
/**
 * The two questions asked of Stripe. A check script passes its own answers in their place. `withNumber`: the
 * ID's number is asked for only for a check that gets a mark. A check started under an older notice, which did
 * not name the number, is asked for the date of birth alone, so its number never reaches this server.
 */
export type IdentityOutside = { look(sessionId: string): Promise<Looked>; sensitive(sessionId: string, withNumber: boolean): Promise<Sensitive> };

const atStripe: IdentityOutside = {
  async look(sessionId) {
    const session = await stripe().identity.verificationSessions.retrieve(sessionId, { expand: ["verified_outputs", "last_verification_report"] });
    const report = typeof session.last_verification_report === "object" ? session.last_verification_report : null;
    return {
      status: session.status,
      userId: session.metadata?.userId ?? null,
      failed: Boolean(session.last_error),
      processedAt: report ? new Date(report.created * 1000) : null,
      kind: report?.document?.type ?? null,
      country: report?.document?.issuing_country ?? null,
      region: report?.document?.address?.state ?? null,
      firstName: session.verified_outputs?.first_name ?? null,
      lastName: session.verified_outputs?.last_name ?? null,
    };
  },
  async sensitive(sessionId, withNumber) {
    try {
      const session = await identityResults().identity.verificationSessions.retrieve(sessionId, { expand: ["verified_outputs.dob", ...(withNumber ? ["last_verification_report.document.number"] : [])] });
      const report = withNumber && typeof session.last_verification_report === "object" ? session.last_verification_report : null;
      const dob = session.verified_outputs?.dob;
      return { dob: dob ? { year: dob.year, month: dob.month, day: dob.day } : null, number: report?.document?.number ?? null };
    } catch (error) {
      // Stripe's own message is not passed on: only that it refused.
      if (error instanceof Stripe.errors.StripePermissionError) throw new SensitiveRefused("Stripe refused to hand out this check's sensitive results.");
      throw error;
    }
  },
};

/**
 * Asks Stripe how this person's checks stand and records the answer. Then looks again at a check of theirs that
 * was refused as "same ID", in case its ID has become free (plans/86, decision 9). Only the ID pages of the
 * website and the phone app call this, for the person who is signed in; and the helper, for checks still waiting.
 *
 * `ownLook`: the person themselves opened their ID page. Only then is a refused check looked at again: the
 * helper passes false, so a freed ID goes to whoever opens their page, never to whoever the helper reads first.
 */
export async function refreshIdentity(userId: string, outside: IdentityOutside = atStripe, ownLook = true): Promise<IdentityState> {
  // An account its owner deleted is asked about no more (plans/45-phone-apps/19c): its checks are being removed at
  // Stripe and here, and a name read now would come back after it was removed. The mark never comes off.
  const [person] = await db.select({ deletedAt: schema.user.deletedByOwnerAt }).from(schema.user).where(eq(schema.user.id, userId));
  if (person?.deletedAt) return identityState(userId);
  const open = await db
    .select()
    .from(schema.identityChecks)
    .where(and(eq(schema.identityChecks.userId, userId)));
  for (const check of open) {
    // A passed check whose age could not be read yet (no restricted key at the time) is read again.
    // One that staff set aside is never read again: its result at Stripe is still "verified". Nor is one
    // with a final answer of plans/86: "same ID" is looked at again below, without Stripe.
    if ((check.status === "verified" && check.adult !== null) || check.status === "canceled" || check.status === SET_ASIDE || check.status === SAME_ID || check.status === UNREADABLE) continue;
    const seen = await outside.look(check.stripeSessionId);
    if (seen.userId !== userId) continue; // not this person's: never record it for them
    const checkedAt = new Date();
    if (seen.status !== "verified") {
      // A check Stripe has not passed. One that was recorded as failed stays failed until Stripe says otherwise.
      const status = seen.status === "canceled" ? "canceled" : seen.status === "processing" ? "processing" : seen.status === "requires_input" && seen.failed ? "failed" : check.status === "processing" ? "processing" : "started";
      await saveIdentityResult(db, check.id, { status, adult: null, verifiedName: null, checkedAt });
      continue;
    }
    const verifiedName = [seen.firstName, seen.lastName].filter(Boolean).join(" ") || null;
    const open1: IdentityResult = { status: "verified", adult: null, verifiedName, checkedAt };
    const marked = wantsMark(check.noticeVersion);
    if (!identityResultsKeyConfigured()) {
      console.error("[identity] a check passed at Stripe, but STRIPE_IDENTITY_KEY is not set, so the age could not be read. Nobody passes until it is.");
      await saveIdentityResult(db, check.id, open1);
      continue;
    }
    let secret: Sensitive;
    try {
      secret = await outside.sensitive(check.stripeSessionId, marked);
    } catch (error) {
      // Too late: Stripe hands these out for 48 hours only. The check gets its final answer "could not be read",
      // which is not a used try. A refusal for a fresh check is a key that is set up wrongly: a fault, tried again.
      if (!(error instanceof SensitiveRefused) || !tooLateToRead(seen.processedAt, Date.now())) throw error;
      await saveIdentityResult(db, check.id, { status: UNREADABLE, adult: null, verifiedName: null, checkedAt });
      continue;
    }
    const dob = secret.dob;
    // Around the 18th birthday itself the answer is left open (`adultAt`): nobody passes and nobody is paused
    // on it, and the helper reads the check again (refreshPendingIdentityChecks) until the day has begun everywhere.
    const adult = dob?.year && dob.month && dob.day ? adultAt({ year: dob.year, month: dob.month, day: dob.day }, Date.now()) : null;
    const result: IdentityResult = { ...open1, adult };
    // A real person under 18: the account is paused at once (pauseUnderage says how), and the result is written
    // in the same database step as the pause. So the two are there together or not at all: a pause that fails
    // leaves the check open for the next look, and a check never pauses anyone a second time.
    // Loaded here and not at the top: reports.ts reads the profiles, and those read this file.
    if (adult === false) await (await import("./reports")).pauseUnderage({ userId, checkId: check.id, save: (writer) => saveIdentityResult(writer, check.id, result) });
    else if (adult === null) await saveIdentityResult(db, check.id, result);
    else if (!marked) await saveAdultResult(userId, check.id, result);
    else if (!idMarkKeyConfigured()) {
      // Only an adult's pass waits for the secret: the age was read first, so an under-18 result still pauses.
      console.error("[identity] a check passed at Stripe, but ID_MARK_KEY is not set (32 characters or more), so its ID could not be marked. Nobody passes until it is.");
      await saveIdentityResult(db, check.id, open1);
    } else {
      const how = markSettings();
      const mark = idMark({ number: secret.number, kind: seen.kind, country: seen.country, region: seen.region }, process.env.ID_MARK_KEY!, { test: how.test, testAccount: how.mixAccount ? userId : null });
      // No number, kind or country to make a mark from: "could not be read", and not a used try.
      if (mark === null) await saveIdentityResult(db, check.id, { status: UNREADABLE, adult: null, verifiedName: null, checkedAt });
      else await saveAdultResult(userId, check.id, result, mark);
    }
  }
  if (ownLook) await lookAgainAtRefused(userId);
  return idPageState(userId);
}

export type IdentityResult = { status: string; adult: boolean | null; verifiedName: string | null; checkedAt: Date };

/** The checks that have their final answer: nothing that arrives later may write over it. */
const stillOpen = (checkId: string) =>
  and(
    eq(schema.identityChecks.id, checkId),
    ne(schema.identityChecks.status, "canceled"),
    ne(schema.identityChecks.status, SET_ASIDE),
    ne(schema.identityChecks.status, SAME_ID),
    ne(schema.identityChecks.status, UNREADABLE),
    or(ne(schema.identityChecks.status, "verified"), isNull(schema.identityChecks.adult)),
  );

/**
 * Writes the result "a real person, 18 or older", and with it the claim on the ID (plans/86, decision 4), in one
 * database step that holds the account's own line:
 *   - an account its owner has deleted gets nothing: a result that arrives after the deletion is dropped;
 *   - only a check that is still open is written, so the same result read twice does this once;
 *   - `mark` is the ID's mark. When another account holds it, the check is written as "same ID" (not passed), and
 *     that account is emailed. Without a mark (a check from under an older notice, and the check scripts of other
 *     features) the result is written the old way.
 * A waiting host page is asked about in the same step (plans/62-stand-in-hosts.md, decision 24). Since plans/82 a
 * page no longer waits for this result, so that only matters for a page that was still waiting from before.
 * (The profiles are loaded here and not at the top: they read this file.)
 */
export async function saveAdultResult(userId: string, checkId: string, result: IdentityResult, mark: string | null = null): Promise<"passed" | "same_id" | "nothing"> {
  const { approveIfReadyIn } = await import("@/lib/profiles/profiles");
  return db.transaction(async (tx) => {
    const [person] = await tx.select({ deletedAt: schema.user.deletedByOwnerAt }).from(schema.user).where(eq(schema.user.id, userId)).for("update");
    if (!person || person.deletedAt) return "nothing";
    const [open] = await tx.select({ id: schema.identityChecks.id }).from(schema.identityChecks).where(and(stillOpen(checkId), eq(schema.identityChecks.userId, userId))).for("update");
    if (!open) return "nothing";
    const claim = mark === null ? { mine: true as const } : await claimIn(tx, userId, mark);
    if (!claim.mine) {
      await tx.update(schema.identityChecks).set({ ...result, status: SAME_ID, idMark: mark }).where(eq(schema.identityChecks.id, checkId));
      await tellHolderIn(tx, claim.holder, checkId);
      return "same_id";
    }
    await tx.update(schema.identityChecks).set({ ...result, idMark: mark }).where(eq(schema.identityChecks.id, checkId));
    await approveIfReadyIn(tx, userId);
    // A host who was asked to do the check again (plans/179, part 2): the same ID closes the report about her; another
    // ID waits for staff's eye.
    await newIdPassedIn(tx, userId, checkId, mark, result.checkedAt, (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, ""));
    return "passed";
  });
}

/**
 * Writes what Stripe said about one check, unless the check has its final answer already (passed with a known
 * age, cancelled, set aside by staff, or one of the two answers of plans/86): a slower look at Stripe never
 * writes over that. True when this call wrote it.
 */
export async function saveIdentityResult(writer: Pick<typeof db, "update">, checkId: string, result: IdentityResult): Promise<boolean> {
  const written = await writer.update(schema.identityChecks).set(result).where(stillOpen(checkId)).returning({ id: schema.identityChecks.id });
  return written.length > 0;
}

/**
 * "The ID check was done by someone else" (plans/62-stand-in-hosts.md, decision 22): staff set this person's
 * passed check aside. From then on they have not passed, the check does not count as a used try, and they can
 * take the check again. Written in the admins' record in the same step. Suspending the page is the caller's step.
 * The claim on the check's ID goes in the same step, unless another passed check of this account still shows the
 * same ID (plans/86, decision 13).
 *
 * `checkId` is the passed check staff were looking at: only that one is set aside. Returns how many were (none
 * when it is no longer this person's passed check: a page left open must never set aside a check that the
 * person customers see has passed since).
 */
export async function setIdentityAside(input: { userId: string; adminId: string; checkId: string }): Promise<number> {
  if (!/^[0-9a-f-]{36}$/i.test(input.checkId)) return 0;
  return db.transaction(async (tx) => {
    // The account's line first, as every step that changes a claim holds it.
    await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, input.userId)).for("update");
    const aside = await tx
      .update(schema.identityChecks)
      .set({ status: SET_ASIDE })
      .where(and(eq(schema.identityChecks.id, input.checkId), eq(schema.identityChecks.userId, input.userId), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true)))
      .returning({ id: schema.identityChecks.id, idMark: schema.identityChecks.idMark });
    if (aside.length > 0) {
      await letGoIfUnshownIn(tx, input.userId, aside[0].idMark);
      await recordAdminAction({ adminId: input.adminId, action: "identity check set aside", targetUserId: input.userId, targetId: aside[0].id, detail: "Staff found that someone else did this identity check." }, tx);
    }
    return aside.length;
  });
}

/** For the helper: finish checks that Stripe was still thinking about. */
export async function refreshPendingIdentityChecks(): Promise<void> {
  // Checks Stripe was still thinking about, and ones started in the last two days whose result never came back.
  const pending = await db
    .select({ userId: schema.identityChecks.userId })
    .from(schema.identityChecks)
    .innerJoin(schema.user, eq(schema.user.id, schema.identityChecks.userId))
    .where(
      and(
        // Never an account its owner deleted: see refreshIdentity.
        isNull(schema.user.deletedByOwnerAt),
        or(
          eq(schema.identityChecks.status, "processing"),
          and(eq(schema.identityChecks.status, "started"), gt(schema.identityChecks.createdAt, new Date(Date.now() - 2 * 24 * 3_600_000))),
          and(eq(schema.identityChecks.status, "verified"), isNull(schema.identityChecks.adult)),
        ),
      ),
    )
    .groupBy(schema.identityChecks.userId)
    .orderBy(sql`min(${schema.identityChecks.checkedAt}) nulls first`)
    .limit(20);
  // Never the error itself: what Stripe answered must not reach a log (plans/86).
  for (const { userId } of pending) await refreshIdentity(userId, atStripe, false).catch((error) => console.error(`[identity] could not refresh checks of ${userId} (${error instanceof Error ? error.name : "unknown error"})`));
}
