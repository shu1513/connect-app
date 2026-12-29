/**
 * Saving the founder's projects switch, and what that does to contributions in the same step
 * (plans/23, "What ends a monthly contribution"; plans/25, "The switch" and choice 13).
 *
 * The switch ends nothing. For every host it does not cover after this save:
 *   - every payment of hers that is not taken is given up (a hold in place, a card that failed
 *     and waits for its next try, a bank's confirmation that is waited for, a hold just asked
 *     for), so that switching off and on again quickly cannot bring an old payment back;
 *   - her running monthly contributions are marked with this moment. They stay.
 * For every host it covers again, each marked monthly contribution records as skipped every
 * month whose day fell between its mark and now, and the mark is cleared: a month that passed
 * meanwhile is never charged afterwards, and only such a month.
 *
 * Saving the switch and writing a new payment down wait for each other (one small lock, taken
 * before any other), so a payment that is being written at that very moment cannot slip past.
 * The helper's first job is the net behind this step.
 */
import { and, eq, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { recordAdminAction } from "@/lib/safety/audit";
import { setSwitches, switches, type Switches } from "@/lib/safety/switches";
import { HOST_WAY_COUNTRIES } from "@/lib/payments/pay-way";
import { giveUpInStep, letGo } from "./charge";
import type { Contribution } from "@/db/schema";
import type { Tx } from "@/lib/payments/operations";
import { lockContribution, lockForPayment, lockPair, lockSwitchForSaving } from "./locks";
import { addSkipped } from "./skipped";
import { monthsBetween } from "./rules";

const pays = schema.contributionPayments;

const coveredBy = (current: Pick<Switches, "projects" | "projectsHosts">, hostId: string): boolean => current.projects === "everyone" || (current.projects === "named" && current.projectsHosts.includes(hostId));

/** The pairs of these rows, each once, in the one order pairs are locked in everywhere. */
function pairsOf(rows: Array<{ contributorId: string; hostId: string }>): Array<{ contributorId: string; hostId: string }> {
  const seen = new Map<string, { contributorId: string; hostId: string }>();
  for (const row of rows) seen.set(`${row.contributorId}:${row.hostId}`, { contributorId: row.contributorId, hostId: row.hostId });
  return [...seen.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, pair]) => pair);
}

/**
 * A monthly contribution, locked, whose host is covered again: the months whose day passed since its mark are
 * skipped, and only those, and the mark is cleared. (A month that fell due before the mark is not touched here:
 * the helper's own rule for a late month decides about it.) Nothing for one that carries no mark.
 */
async function coveredAgain(tx: Tx, contribution: Contribution, now: Date): Promise<void> {
  if (!contribution.switchOffAt) return;
  const passed = contribution.firstHoldAt ? monthsBetween(contribution.firstHoldAt, contribution.lastWrittenMonth, contribution.switchOffAt, now) : [];
  await addSkipped(tx, contribution, passed, now);
  await tx.update(schema.contributions).set({ switchOffAt: null, updatedAt: now }).where(eq(schema.contributions.id, contribution.id));
}

/**
 * A host comes back into one of the 33 countries by a move (profiles/move.ts; plans/83, part 3, piece 3c). While
 * she was based in one of the six, projects counted as off for her, and the step that switched her there marked
 * her monthly contributions (stopFor, below; the helper is the net behind it). In the step that switches her back, this
 * does for her what saving the switch does for a host it covers again: the months missed are skipped and the
 * contributions go on. Nothing while the founder's switch does not cover her: the marks stay until it does.
 *
 * The caller holds the switch's lock for saving, taken before any other lock (so no month is being written in this
 * instant), and has written her new country in this same step.
 */
export async function startAgainFor(tx: Tx, hostId: string, now: Date): Promise<void> {
  if (!coveredBy(await switches(tx), hostId)) return;
  const marked = await tx
    .select({ id: schema.contributions.id, contributorId: schema.contributions.contributorId, hostId: schema.contributions.hostId })
    .from(schema.contributions)
    .where(and(eq(schema.contributions.hostId, hostId), eq(schema.contributions.kind, "monthly"), ne(schema.contributions.status, "ended"), isNotNull(schema.contributions.switchOffAt)));
  for (const pair of pairsOf(marked)) await lockPair(tx, pair.contributorId, pair.hostId);
  for (const { id } of [...marked].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const contribution = await lockContribution(tx, id);
    if (contribution.kind === "monthly" && contribution.status === "running") await coveredAgain(tx, contribution, now);
  }
}

/**
 * A host is switched into one of the six countries by a move (profiles/move.ts; plans/83, part 3, piece 3c), where
 * projects are not offered. In the step that switches her, this does for her what saving the switch does for a
 * host it stops covering: every payment of a contribution to her that is not taken is given up (not a tip: tips
 * follow their own switch), and each running monthly contribution is marked with this moment, so that a month
 * whose day comes while she is based there is skipped and never charged afterwards, and a card that failed just
 * before does not end the contribution a week later. Returns the payments to let go once the caller's step is
 * saved (the helper is the net behind that). The caller holds the switch's own lock, taken before every other.
 */
export async function stopFor(tx: Tx, hostId: string, now: Date): Promise<string[]> {
  const open = await tx
    .select({ id: pays.id, contributorId: schema.contributions.contributorId, hostId: schema.contributions.hostId })
    .from(pays)
    .innerJoin(schema.contributions, eq(schema.contributions.id, pays.contributionId))
    .where(and(eq(schema.contributions.hostId, hostId), inArray(pays.status, ["to_pay", "held"]), isNull(pays.endedHow), ne(schema.contributions.kind, "tip")));
  const unmarked = await tx
    .select({ id: schema.contributions.id, contributorId: schema.contributions.contributorId, hostId: schema.contributions.hostId })
    .from(schema.contributions)
    .where(and(eq(schema.contributions.hostId, hostId), eq(schema.contributions.kind, "monthly"), ne(schema.contributions.status, "ended"), isNull(schema.contributions.switchOffAt)));
  for (const pair of pairsOf([...open, ...unmarked])) await lockPair(tx, pair.contributorId, pair.hostId);
  const letGoOf: string[] = [];
  for (const { id } of [...open].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (await giveUpInStep(tx, await lockForPayment(tx, id), "switch", now)) letGoOf.push(id);
  }
  for (const { id } of [...unmarked].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const contribution = await lockContribution(tx, id);
    if (contribution.kind === "monthly" && contribution.status === "running" && !contribution.switchOffAt) await tx.update(schema.contributions).set({ switchOffAt: now, updatedAt: now }).where(eq(schema.contributions.id, id));
  }
  return letGoOf;
}

/**
 * Saves the projects switch for the founder, with its line in the record of the founder's
 * actions, and applies it to contributions, all in one step. Then lets go of what was given up
 * (the helper repeats that until it is done).
 */
export async function saveProjectsSwitch(input: { adminId: string; values: Pick<Partial<Switches>, "projects" | "projectsHosts">; detail: string; now?: Date }): Promise<void> {
  // The moment of the change. Read inside the step, once every lock is held (see below), not when the press arrived.
  let at = input.now ?? new Date();
  const toLetGo = await db.transaction(async (tx) => {
    // Before any other lock.
    await lockSwitchForSaving(tx);
    await setSwitches(input.values, tx);
    await recordAdminAction({ adminId: input.adminId, action: "projects switch set", detail: input.detail }, tx);
    const current = await switches(tx);
    // A host based in a country where she is paid in her own name (since plans/189: every country but the United
    // States and Hungary; before, the six) is not covered, whatever the switch says (projectsOnFor): her
    // contributions were marked when she moved there (stopFor), and stay marked until she moves back (startAgainFor).
    // (A move between the two kinds of country waits for this step's lock, so nobody changes sides meanwhile.)
    const inTheSix = new Set(
      (await tx.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(inArray(schema.hostProfiles.country, [...HOST_WAY_COUNTRIES]))).map((row) => row.userId),
    );
    const covered = (hostId: string) => coveredBy(current, hostId) && !inTheSix.has(hostId);

    // Every payment that is not taken, and every monthly contribution whose mark may have to change. One that is
    // still at its card step is looked at too: its first hold may be accepted while this step waits for its lock.
    const openPayments = await tx
      .select({ id: pays.id, contributorId: schema.contributions.contributorId, hostId: schema.contributions.hostId })
      .from(pays)
      .innerJoin(schema.contributions, eq(schema.contributions.id, pays.contributionId))
      // (Not a tip: tips follow their own switch, plans/44.)
      .where(and(inArray(pays.status, ["to_pay", "held"]), isNull(pays.endedHow), ne(schema.contributions.kind, "tip")));
    const giveUp = openPayments.filter((row) => !covered(row.hostId));
    const monthly = await tx
      .select({ id: schema.contributions.id, contributorId: schema.contributions.contributorId, hostId: schema.contributions.hostId, switchOffAt: schema.contributions.switchOffAt })
      .from(schema.contributions)
      .where(and(eq(schema.contributions.kind, "monthly"), ne(schema.contributions.status, "ended")));
    const touch = monthly.filter((row) => Boolean(row.switchOffAt) === covered(row.hostId));

    for (const pair of pairsOf([...giveUp, ...touch])) await lockPair(tx, pair.contributorId, pair.hostId);
    // Every lock is held now. This is the moment the switch changes for these contributions: no month's payment
    // can be written between here and the end of this step, because writing one waits for the switch's own lock.
    // (Only the check scripts hand a moment in, to pretend it is another day.)
    const now = input.now ?? new Date();
    at = now;

    const letGoOf: string[] = [];
    for (const { id } of [...giveUp].sort((a, b) => (a.id < b.id ? -1 : 1))) {
      if (await giveUpInStep(tx, await lockForPayment(tx, id), "switch", now)) letGoOf.push(id);
    }
    // Each contribution is read again under its lock, and judged as it stands now.
    for (const { id } of [...touch].sort((a, b) => (a.id < b.id ? -1 : 1))) {
      const contribution = await lockContribution(tx, id);
      if (contribution.kind !== "monthly" || contribution.status !== "running") continue;
      if (!covered(contribution.hostId)) {
        if (!contribution.switchOffAt) await tx.update(schema.contributions).set({ switchOffAt: now, updatedAt: now }).where(eq(schema.contributions.id, id));
        continue;
      }
      await coveredAgain(tx, contribution, now);
    }
    return letGoOf;
  });
  for (const id of toLetGo) {
    await letGo(id, at).catch((error) => console.error(`[contributions] could not let go of payment ${id} after the switch was saved; the helper will retry`, error));
  }
}

/**
 * Saves the founder's tips switch (plans/44, decision 12), with its line in the record of the
 * founder's actions, under the same lock that writing a new payment waits for. Switched off, every
 * tip payment that is not taken is given up in this same step: a hold in place, and a card step
 * that is still open. Then their holds are let go (the helper repeats that until it is done, and
 * its own search is the net behind this step). A card form that was already open in a browser can
 * still reach Stripe for the moment this takes: a hold that lands then is let go like the others.
 * Switching on again brings nothing back: what was given up stays given up.
 */
export async function saveTipsSwitch(input: { adminId: string; off: boolean; now?: Date }): Promise<void> {
  let at = input.now ?? new Date();
  const toLetGo = await db.transaction(async (tx) => {
    // Before any other lock.
    await lockSwitchForSaving(tx);
    await setSwitches({ tipsOff: input.off }, tx);
    await recordAdminAction({ adminId: input.adminId, action: "tips switch set", detail: input.off ? "off" : "on" }, tx);
    if (!input.off) return [];
    const openTips = await tx
      .select({ id: pays.id, contributorId: schema.contributions.contributorId, hostId: schema.contributions.hostId })
      .from(pays)
      .innerJoin(schema.contributions, eq(schema.contributions.id, pays.contributionId))
      .where(and(inArray(pays.status, ["to_pay", "held"]), isNull(pays.endedHow), eq(schema.contributions.kind, "tip")));
    for (const pair of pairsOf(openTips)) await lockPair(tx, pair.contributorId, pair.hostId);
    // Every lock is held now: no tip can be started between here and the end of this step.
    const now = input.now ?? new Date();
    at = now;
    const letGoOf: string[] = [];
    for (const { id } of [...openTips].sort((a, b) => (a.id < b.id ? -1 : 1))) {
      if (await giveUpInStep(tx, await lockForPayment(tx, id), "switch", now)) letGoOf.push(id);
    }
    return letGoOf;
  });
  for (const id of toLetGo) {
    await letGo(id, at).catch((error) => console.error(`[contributions] could not let go of tip payment ${id} after the tips switch was saved; the helper will retry`, error));
  }
}
