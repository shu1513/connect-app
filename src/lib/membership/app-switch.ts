/**
 * Membership payments a phone app has begun, and what turning the apps' switch to a stricter
 * position does about them (plans/45-phone-apps/13-memberships.md, decision 1).
 *
 * Turning the switch does not reach a card sheet that is already open on someone's phone: Stripe
 * would still take that payment. So a month whose payment is handed to an app's card sheet is
 * marked (`appStartedAt`), and a turn to a stricter position happens in this order:
 *
 *   1. the new position is saved. From that moment every membership address of the app that
 *      would take, start or bring back a payment refuses (each asks the switch per request), and
 *      no further month can be marked: the mark is written in a step that reads the switch while
 *      holding its row, so a payment an app begins either is seen by step 2 or was refused;
 *   2. for every payment an app had begun and not finished: first Stripe is asked how it stands,
 *      and what was already sent is recorded as it is (a hold that is in place counts: that
 *      person paid before the turn). Then a first month's card step (a joining or a resuming)
 *      that is still open is ended: its payment is cancelled at Stripe, nothing is charged, and
 *      the person is where they were before they pressed "Join" or "Resume";
 *   3. only when nothing of step 2 is left does the new position count as in force. Until then
 *      the founder is told how many payments are left, and saving the switch again goes on.
 *
 * NOT ended in step 2, on purpose: a month of a running membership whose monthly payment did not
 * go through and that its member began to pay again in an app. A month has one payment at Stripe
 * for good; cancelling it would give the month up and pause that member's membership (and they
 * would come back at the host's terms of that day), for no fault of theirs. Such a payment is
 * counted and said to the founder; it ends by itself when it is paid or when its 7 days are over.
 */
import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { MembershipMonth } from "@/db/schema";
import { isStricter, mayInApp } from "@/lib/app-door/rules";
import { setSwitches, switches, type AppMembershipsSwitch, type Switches } from "@/lib/safety/switches";
import { abandonIfStillToPay, syncMonth } from "./charge";

const months = schema.membershipMonths;

/** Memberships in the apps as the switches stand, with the website's own memberships switch ruling first (app-door/start.ts says the same to the app). */
export const appPosition = (all: Pick<Switches, "memberships" | "appMemberships">): AppMembershipsSwitch => (all.memberships === "off" ? "off" : all.appMemberships);

/**
 * Marks a month's payment as handed to a phone app's card sheet, in one step with a look at the
 * apps' switch under its row's lock. False, and nothing marked, when the apps may not take a
 * membership payment (any more): the caller then hands out no payment.
 */
export async function markBegunInApp(monthId: string, now: Date = new Date()): Promise<boolean> {
  return db.transaction(async (tx) => {
    // The switch's row is held while the mark is written: a turn of the switch waits for this step, and then finds the mark.
    await tx.select({ id: schema.siteSwitches.id }).from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1)).for("share");
    if (!mayInApp(appPosition(await switches(tx)), "pay")) return false;
    await tx.update(months).set({ appStartedAt: now }).where(and(eq(months.id, monthId), eq(months.status, "to_pay"), isNull(months.endedHow)));
    return true;
  });
}

export type AppSwitchTurn = {
  /** The turn was to a stricter position: step 2 was run. */
  stricter: boolean;
  /** Card steps an app had begun that were ended: nothing was charged. Also a month that was found given up or cancelled (by the helper, a moment before or after the look at Stripe). */
  ended: number;
  /** Payments an app had begun that turned out to have gone through already (held, or taken): recorded as they stand at Stripe. */
  settled: number;
  /** Payments an app had begun that are still open: a month of a running membership (not ended, see above), one that could not be looked at just now, or one beyond what a single turn looks at. */
  left: number;
};

/** How many payments an app had begun one turn of the switch looks at. What is beyond that is counted as left, and the next saving goes on. */
const BATCH = 500;

/**
 * Whether a month's payment went through, for the founder's counts. Of a month's states (charge.ts,
 * and the list above the table in db/schema.ts) those are "held" (the hold is in place) and the
 * three that only money that was taken leads to: "running", "closed" and "finished". Never
 * "to_pay", never "given_up", and never a month that has its reason for ending (`endedHow`): that
 * one was given up or cancelled, whoever did it, and is counted with the ended.
 */
const wentThrough = (month: Pick<MembershipMonth, "status" | "endedHow">): boolean => !month.endedHow && ["held", "running", "closed", "finished"].includes(month.status);

/**
 * Saves the apps' memberships switch, in the order above. `inForce` of the answer's reading:
 * `left === 0`. Safe to run again: saving the same position once more goes on with step 2.
 */
export async function turnAppMemberships(position: AppMembershipsSwitch, now: Date = new Date()): Promise<AppSwitchTurn> {
  // Step 1. The position before, and the new one, in one step under the row's lock (the saving takes it).
  const before = await db.transaction(async (tx) => {
    const was = (await switches(tx)).appMemberships;
    await setSwitches({ appMemberships: position }, tx);
    return was;
  });
  const turn: AppSwitchTurn = { stricter: isStricter(before, position), ended: 0, settled: 0, left: 0 };
  // Step 2 also runs when the same strict position is saved again: that is how a turn that was left unfinished goes on.
  if (mayInApp(position, "pay")) return turn;

  // A payment an app had begun and that is still open: marked, still to be paid, and not given up.
  const stillOpen = and(isNotNull(months.appStartedAt), eq(months.status, "to_pay"), isNull(months.endedHow));
  const begun = await db.select({ id: months.id }).from(months).where(stillOpen).limit(BATCH);
  for (const { id } of begun) {
    try {
      // What was already sent is recorded first, as Stripe shows it.
      const month = await syncMonth(id, now);
      if (month.status !== "to_pay" || month.endedHow) {
        // No longer open. "Already sent" only if the payment went through; a month that was given up or cancelled
        // (by the helper in the moment before Stripe was asked, or by what Stripe showed) is counted with the ended.
        if (wentThrough(month)) turn.settled++;
        else turn.ended++;
      } else if (month.cardStepExpiresAt) {
        // A first month's card step: ended, as when its time runs out. Nothing is charged. Only if it is still to
        // be paid when its own lock is held: a hold that was recorded since Stripe was asked just above (by a
        // message from Stripe, or by the member's own app asking) stands, and that person paid before the turn.
        if (await abandonIfStillToPay(id, "app_switch", now)) {
          turn.ended++;
        } else {
          // Left alone, so it was no longer to be paid: held by then, or given up by the helper in that moment.
          // Read again, and counted as what it is.
          const [after] = await db.select({ status: months.status, endedHow: months.endedHow }).from(months).where(eq(months.id, id));
          if (after && wentThrough(after)) turn.settled++;
          else turn.ended++;
        }
      } else {
        turn.left++;
      }
    } catch (error) {
      console.error(`[membership] could not look at month ${id}, whose payment a phone app had begun, while the apps' switch was turned (${error instanceof Error ? error.message : "unknown error"})`);
      turn.left++;
    }
  }
  if (begun.length === BATCH) {
    // The batch was full, so there may be more than it held. What is still open now is counted as our record has
    // it: the batch's own that were left, and every one this turn did not get to. Saving the switch again goes on.
    const [open] = await db.select({ n: sql<number>`count(*)::int` }).from(months).where(stillOpen);
    turn.left = open.n;
  }
  return turn;
}
