/**
 * "This ID belongs to this account" (plans/86-one-id-one-account.md): the claims, apart from the
 * reading of a check at Stripe (identity.ts). Here: linking an ID to an account, a refused check
 * that passes later, what happens to a claim when its account is deleted, the daily look at the
 * claims that were kept, and staff's one button for a wrong match.
 *
 * A claim is only ever changed with the account's own line held (`heldPerson`), by the pass, by
 * the later pass, by the deletion and by staff alike. So a result that arrives from Stripe just
 * after a deletion finds the account deleted and writes nothing.
 */
import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { queueEmail } from "@/lib/email";
import { receiverLanguages } from "@/lib/receiver-language";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { recordAdminAction } from "./audit";
import { safetyEmailSaid } from "./email-said";
import { SAME_ID, SET_ASIDE } from "./identity-rules";
import { idHolderEmail } from "./identity-words";
import { paidCallOf } from "./paid-call";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Reader = Pick<typeof db, "select" | "execute">;

/** A claim of an account that was deleted while paused for safety is kept this long (the founder's decision of 5 December 2026). */
export const KEPT_PAUSED_YEARS = 5;
const keptUntil = (from: Date) => new Date(Date.UTC(from.getUTCFullYear() + KEPT_PAUSED_YEARS, from.getUTCMonth(), from.getUTCDate(), from.getUTCHours(), from.getUTCMinutes(), from.getUTCSeconds()));

/** The account's own line, held for the rest of the step. Every change of a claim starts with it. */
async function heldPerson(tx: Tx, userId: string) {
  const [person] = await tx
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt, deletedAt: schema.user.deletedByOwnerAt })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .for("update");
  return person;
}

export type Holder = { id: string; name: string; email: string; closed: boolean };

/**
 * Links this ID to this account, inside the caller's step (which holds the account's line).
 * "mine": the claim was made now, or is this account's already. Otherwise who holds it. The
 * database's unique line decides when two accounts come at the same moment: the second waits
 * for the first and then finds its line.
 */
export async function claimIn(tx: Tx, userId: string, mark: string): Promise<{ mine: true } | { mine: false; holder: Holder }> {
  // Twice at most: a claim that was let go between the refused insert and the look is simply tried for again.
  for (let round = 0; round < 3; round++) {
    const made = await tx.insert(schema.idClaims).values({ mark, userId }).onConflictDoNothing().returning({ mark: schema.idClaims.mark });
    if (made.length > 0) return { mine: true };
    const [held] = await tx
      .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, closedAt: schema.user.closedAt })
      .from(schema.idClaims)
      .innerJoin(schema.user, eq(schema.user.id, schema.idClaims.userId))
      .where(eq(schema.idClaims.mark, mark));
    if (held) return held.id === userId ? { mine: true } : { mine: false, holder: { id: held.id, name: held.name, email: held.email, closed: held.closedAt !== null } };
  }
  throw new Error("An ID's claim kept changing while it was looked at.");
}

/**
 * The email to the account that already has the ID (decision 7). It names nobody, and it is the
 * hint for someone who forgot which address they used: it lands in that inbox. Never to an
 * account that is closed or deleted: nobody can sign in there. One email for each refused check.
 *
 * Written in the HOLDER's language, not that of the person whose check was refused (plans/171, part 5): one small
 * read of it, through the caller's step.
 */
export async function tellHolderIn(tx: Tx, holder: Holder, refusedCheckId: string): Promise<void> {
  if (holder.closed) return;
  const said = safetyEmailSaid(await receiverLanguages(tx).ofId(holder.id));
  await queueEmail(tx, { to: holder.email, ...idHolderEmail(said, { name: holder.name, supportEmail: SUPPORT_EMAIL }), key: `id-used-elsewhere:${refusedCheckId}` });
}

/**
 * A refused check passes later by itself (decision 9): each "same ID" check of this person is
 * looked at again, and passes when its ID has become free (the other account was deleted with
 * nothing held against it, or staff moved the ID). No new photo and nothing asked of Stripe.
 * Only the person's own opening of the ID page calls this (through `refreshIdentity`).
 */
export async function lookAgainAtRefused(userId: string): Promise<void> {
  const refused = await db
    .select({ id: schema.identityChecks.id })
    .from(schema.identityChecks)
    .where(and(eq(schema.identityChecks.userId, userId), eq(schema.identityChecks.status, SAME_ID), isNotNull(schema.identityChecks.idMark)))
    .orderBy(asc(schema.identityChecks.createdAt));
  if (refused.length === 0) return;
  // The profiles are loaded here and not at the top: they read the identity files.
  const { approveIfReadyIn } = await import("@/lib/profiles/profiles");
  for (const { id } of refused) {
    const passed = await db.transaction(async (tx) => {
      const person = await heldPerson(tx, userId);
      if (!person || person.deletedAt) return false;
      // Someone who has passed since, with another ID of theirs, needs nothing more: the look-again is only there to let a refused person pass.
      if (await hasPassedIn(tx, userId)) return null;
      const [check] = await tx
        .select({ mark: schema.identityChecks.idMark })
        .from(schema.identityChecks)
        .where(and(eq(schema.identityChecks.id, id), eq(schema.identityChecks.userId, userId), eq(schema.identityChecks.status, SAME_ID)))
        .for("update");
      if (!check?.mark || !(await claimIn(tx, userId, check.mark)).mine) return false;
      await tx.update(schema.identityChecks).set({ status: "verified", adult: true, checkedAt: new Date() }).where(eq(schema.identityChecks.id, id));
      await approveIfReadyIn(tx, userId);
      return true;
    });
    if (passed !== false) return;
  }
}

/** Whether this account has a passed check, asked inside a step that holds the account's line. */
async function hasPassedIn(tx: Tx, userId: string): Promise<boolean> {
  const [passed] = await tx
    .select({ id: schema.identityChecks.id })
    .from(schema.identityChecks)
    .where(and(eq(schema.identityChecks.userId, userId), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true)))
    .limit(1);
  return Boolean(passed);
}

/**
 * A report that counts toward the automatic pause is still open about this person: one that
 * nobody on the team has closed, from someone who had a really paid call with them (the rule of
 * plans/52, without its 90 days: this asks about a person who has left). One difference since
 * plans/144 (F7): a report about a post of a host no longer counts toward that pause, and still
 * holds here. This question was not changed with it.
 */
async function hasCountingReport(reader: Reader, userId: string): Promise<boolean> {
  const rows = await reader.execute<{ held: boolean }>(sql`
    select exists (
      select 1 from "reports" r
      where r.reported_id = ${userId} and r.status = 'open' and r.reporter_id <> r.reported_id
        and exists (
          select 1 from "calls" c
          where c.cancelled_at is null
            and ((c.host_id = r.reported_id and c.customer_id = r.reporter_id) or (c.host_id = r.reporter_id and c.customer_id = r.reported_id))
            and ${paidCallOf("c")}
        )
    ) as held`);
  return [...rows][0]?.held === true;
}

/**
 * As a customer, something of a call that is paid for afterwards (plans/85) is open: such a call
 * of theirs has not been closed yet, or a part of one still waits for its money. That is both of
 * the plan's reasons in one question: "a call now is not settled yet" and "owes for a call now"
 * (wider than `whyOwes` in payments/owing.ts on purpose: a person who deletes the account in the
 * middle of a call has used minutes that nobody has asked the bank for yet).
 */
async function hasUnsettledPayAfter(reader: Reader, userId: string): Promise<boolean> {
  const rows = await reader.execute<{ held: boolean }>(sql`
    select exists (
      select 1 from "calls" c
      where c.customer_id = ${userId} and c.pay_after
        and ((c.closed_at is null and c.cancelled_at is null)
          or exists (select 1 from "payments" p where p.call_id = c.id and p.pay_after and p.status = 'awaiting_payment'))
    ) as held`);
  return [...rows][0]?.held === true;
}

/** Why a deleted account's ID is kept. */
export type Held = "paused" | "owes" | "report";

/**
 * "Is anything held against this account?" (decision 11), the one question asked at the deletion
 * and once a day afterwards. Paused for safety comes first: it has its own length. The others
 * hold for as long as they are true.
 */
export async function heldAgainst(reader: Reader, userId: string, person: { pausedAt: Date | null }): Promise<Held | null> {
  if (person.pausedAt) return "paused";
  if (await hasUnsettledPayAfter(reader, userId)) return "owes";
  return (await hasCountingReport(reader, userId)) ? "report" : null;
}

/**
 * In the deletion's own database step (closing.ts, an account its owner deletes): the claim is
 * let go at once, or kept when something is held against the account (decisions 10 and 11). The
 * marks on the account's own check lines are emptied either way: they have done their job, and a
 * kept claim stands by itself.
 */
export async function settleClaimsAtDeletion(tx: Tx, userId: string, person: { pausedAt: Date | null }, now: Date): Promise<void> {
  await tx.update(schema.identityChecks).set({ idMark: null }).where(and(eq(schema.identityChecks.userId, userId), isNotNull(schema.identityChecks.idMark)));
  const [any] = await tx.select({ mark: schema.idClaims.mark }).from(schema.idClaims).where(eq(schema.idClaims.userId, userId)).limit(1);
  if (!any) return;
  const held = await heldAgainst(tx, userId, person);
  if (held === null) await tx.delete(schema.idClaims).where(eq(schema.idClaims.userId, userId));
  else await tx.update(schema.idClaims).set({ keptReason: held, keptAt: now, keptUntil: held === "paused" ? keptUntil(now) : null }).where(eq(schema.idClaims.userId, userId));
}

/**
 * The helper's daily look at the claims that were kept after a deletion: one kept for a pause
 * goes when its 5 years are over; one kept for money or for a report goes once nothing is held
 * against the account any more, unless the account was paused meanwhile, in which case it is
 * kept as a paused account's is, counted from the day it was first kept. `only`: for check scripts, these accounts alone.
 */
export async function letGoKeptClaims(now: Date, only?: string[]): Promise<void> {
  const kept = await db
    .selectDistinct({ userId: schema.idClaims.userId })
    .from(schema.idClaims)
    .where(and(isNotNull(schema.idClaims.keptReason), only ? inArray(schema.idClaims.userId, only) : undefined));
  for (const { userId } of kept) {
    await db
      .transaction(async (tx) => {
        const person = await heldPerson(tx, userId);
        if (!person) return;
        const claims = await tx.select().from(schema.idClaims).where(and(eq(schema.idClaims.userId, userId), isNotNull(schema.idClaims.keptReason)));
        for (const claim of claims) {
          if (claim.keptReason === "paused") {
            if (claim.keptUntil && claim.keptUntil <= now) await tx.delete(schema.idClaims).where(eq(schema.idClaims.mark, claim.mark));
            continue;
          }
          const held = await heldAgainst(tx, userId, person);
          if (held === null) await tx.delete(schema.idClaims).where(eq(schema.idClaims.mark, claim.mark));
          else if (held === "paused") await tx.update(schema.idClaims).set({ keptReason: "paused", keptUntil: keptUntil(claim.keptAt ?? now) }).where(eq(schema.idClaims.mark, claim.mark));
          else if (held !== claim.keptReason) await tx.update(schema.idClaims).set({ keptReason: held }).where(eq(schema.idClaims.mark, claim.mark));
        }
      })
      // Never the error itself: a database error can carry the statement's values.
      .catch((error) => console.error(`[id claims] the daily look at the kept claims of ${userId} failed (${error instanceof Error ? error.name : "unknown error"}); will retry`));
  }
}

/**
 * When staff set one passed check aside (plans/62, "The ID check was done by someone else"): the
 * claim goes with it, unless another passed check of the same account still shows the same ID.
 * Inside the caller's step.
 */
export async function letGoIfUnshownIn(tx: Tx, userId: string, mark: string | null): Promise<void> {
  if (!mark) return;
  const [still] = await tx
    .select({ id: schema.identityChecks.id })
    .from(schema.identityChecks)
    .where(and(eq(schema.identityChecks.userId, userId), eq(schema.identityChecks.idMark, mark), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true)))
    .limit(1);
  if (!still) await tx.delete(schema.idClaims).where(and(eq(schema.idClaims.mark, mark), eq(schema.idClaims.userId, userId)));
}

export type RefusedForStaff = {
  checkId: string;
  refusedAt: Date;
  person: { id: string; name: string; email: string };
  /** Who holds the ID now. Null: nobody any more, so the check passes the next time its owner opens the ID page. */
  holder: { id: string; name: string; email: string; deleted: boolean; closed: boolean; paused: boolean; kept: string | null } | null;
};

/** For staff's People page: every check refused as "same ID" whose owner still has no pass, with the account that holds the ID. */
export async function refusedForStaff(): Promise<RefusedForStaff[]> {
  const rows = await db.execute<{
    check_id: string; refused_at: Date | string; user_id: string; name: string; email: string;
    holder_id: string | null; holder_name: string | null; holder_email: string | null; holder_deleted: boolean | null; holder_closed: boolean | null; holder_paused: boolean | null; kept: string | null;
  }>(sql`
    select c.id as check_id, coalesce(c.checked_at, c.created_at) as refused_at, u.id as user_id, u.name, u.email,
           h.id as holder_id, h.name as holder_name, h.email as holder_email,
           (h.deleted_by_owner_at is not null) as holder_deleted, (h.closed_at is not null) as holder_closed, (h.paused_at is not null) as holder_paused, k.kept_reason as kept
    from "identity_checks" c
    join "user" u on u.id = c.user_id
    left join "id_claims" k on k.mark = c.id_mark
    left join "user" h on h.id = k.user_id
    where c.status = ${SAME_ID} and c.id_mark is not null and u.deleted_by_owner_at is null
      and not exists (select 1 from "identity_checks" p where p.user_id = c.user_id and p.status = 'verified' and p.adult = true)
    order by coalesce(c.checked_at, c.created_at) desc`);
  return [...rows].map((row) => ({
    checkId: row.check_id,
    refusedAt: new Date(row.refused_at),
    person: { id: row.user_id, name: row.name, email: row.email },
    holder: row.holder_id && row.holder_id !== row.user_id ? { id: row.holder_id, name: row.holder_name ?? "", email: row.holder_email ?? "", deleted: row.holder_deleted === true, closed: row.holder_closed === true, paused: row.holder_paused === true, kept: row.kept } : null,
  }));
}

/**
 * Staff's button "This ID belongs to this person: move it to them" (decision 13), for the rare
 * wrong match: someone else passed the check with this person's ID, or a number was misread.
 * It works on the claim itself, so the holder may be a host, a customer or a deleted account.
 * In one step: every passed check of the holder that shows this ID is set aside, the claim
 * becomes the refused person's, and their refused check passes. It suspends nothing: for a host
 * who used someone else's ID, staff press plan 62's button on her line first.
 *
 * `holderId` is the account the page showed as the holder when staff pressed (null: it showed nobody). If the ID
 * has changed hands since, nothing is done: a page left open must never set aside the pass of someone staff
 * never looked at.
 *
 * Returns what happened, in words for staff. No name and no address in them: the page puts them into its own address.
 */
export async function moveIdClaim(input: { refusedCheckId: string; adminId: string; holderId: string | null }): Promise<string> {
  if (!/^[0-9a-f-]{36}$/i.test(input.refusedCheckId)) return "That check was not found. Nothing was changed.";
  const { approveIfReadyIn } = await import("@/lib/profiles/profiles");
  const [seen] = await db
    .select({ userId: schema.identityChecks.userId, mark: schema.identityChecks.idMark, holderId: schema.idClaims.userId })
    .from(schema.identityChecks)
    .leftJoin(schema.idClaims, eq(schema.idClaims.mark, schema.identityChecks.idMark))
    .where(and(eq(schema.identityChecks.id, input.refusedCheckId), eq(schema.identityChecks.status, SAME_ID)));
  if (!seen?.mark) return "That check is no longer refused for its ID. Nothing was changed. Reload the page.";
  const mark = seen.mark;
  return db.transaction(async (tx) => {
    // Both accounts' lines, always in the same order, so two such steps can never wait for each other.
    const people = new Map<string, Awaited<ReturnType<typeof heldPerson>>>();
    for (const id of [...new Set([seen.userId, ...(seen.holderId ? [seen.holderId] : [])])].sort()) people.set(id, await heldPerson(tx, id));
    const person = people.get(seen.userId);
    if (!person || person.deletedAt) return "The refused person's account is deleted. Nothing was changed.";
    const [check] = await tx
      .select({ id: schema.identityChecks.id })
      .from(schema.identityChecks)
      .where(and(eq(schema.identityChecks.id, input.refusedCheckId), eq(schema.identityChecks.status, SAME_ID), eq(schema.identityChecks.idMark, mark)))
      .for("update");
    const [claim] = await tx.select().from(schema.idClaims).where(eq(schema.idClaims.mark, mark)).for("update");
    // The holder must be the one whose line is held here, and the one staff saw on the page: if the claim changed hands meanwhile, staff look again.
    const holderNow = claim && claim.userId !== seen.userId ? claim.userId : null;
    if (!check || (claim?.userId ?? null) !== (seen.holderId ?? null) || holderNow !== input.holderId) return "This changed while you were looking at it. Nothing was changed. Reload the page and look again.";
    if (await hasPassedIn(tx, seen.userId)) return "This person has passed the check since. Nothing was changed. Reload the page.";
    let aside = 0;
    if (claim && claim.userId !== seen.userId) {
      aside = (
        await tx
          .update(schema.identityChecks)
          .set({ status: SET_ASIDE })
          .where(and(eq(schema.identityChecks.userId, claim.userId), eq(schema.identityChecks.idMark, mark), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true)))
          .returning({ id: schema.identityChecks.id })
      ).length;
      await tx.update(schema.idClaims).set({ userId: seen.userId, createdAt: new Date(), keptReason: null, keptAt: null, keptUntil: null }).where(eq(schema.idClaims.mark, mark));
    } else if (!claim) {
      await tx.insert(schema.idClaims).values({ mark, userId: seen.userId });
    }
    await tx.update(schema.identityChecks).set({ status: "verified", adult: true, checkedAt: new Date() }).where(eq(schema.identityChecks.id, input.refusedCheckId));
    await approveIfReadyIn(tx, seen.userId);
    await recordAdminAction(
      { adminId: input.adminId, action: "id moved to its owner", targetUserId: seen.userId, targetId: input.refusedCheckId, detail: claim && claim.userId !== seen.userId ? `Staff found that this ID belongs to this person. It was taken from account ${claim.userId}; ${aside} passed check(s) there were set aside.` : "Nobody held this ID any more; the refused check was passed." },
      tx,
    );
    return claim && claim.userId !== seen.userId
      ? `The ID now belongs to the refused person, and their check has passed. On the other account ${aside === 1 ? "one passed check was" : `${aside} passed checks were`} set aside; nothing there was suspended.`
      : "Nobody held this ID any more. The refused check has passed.";
  });
}

/** For this file's users that only need the constant (the People page says "5 years"). */
export const KEPT_WORDS = { paused: `kept for ${KEPT_PAUSED_YEARS} years after the deletion, because the account was paused`, owes: "kept while a call that is paid for afterwards is not settled or still owed", report: "kept while a report from a paying customer is open" } as const satisfies Record<Held, string>;
