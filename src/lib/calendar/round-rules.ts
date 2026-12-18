/**
 * The plain rule of the helper's calendar round
 * (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md, "How the entries are written"): two lists
 * in, what to do out. For one person with a working connection, the round compares their booked calls with the
 * entries we wrote into their calendar.
 *
 *   - A coming call with no entry, whose invitation was not written for this person by email: the entry is made.
 *   - An entry whose coming call has another start now: the entry is moved.
 *   - An entry whose call was cancelled: the entry is removed.
 *   - An entry that was asked for but never confirmed (the answer got lost): asked for again.
 *
 * That is all. A call that has started or is over is left alone, and so is its entry: a call that is over stays in
 * the calendar. A call that travels by email stays with the email (rule 5: no call shows twice). An entry the
 * person deleted at Google themselves still has its row here, so it is never made a second time (rule 6).
 *
 * A plain file with no database and no clock of its own, so it can be tested alone.
 */

/** One booked call of the person, as it stands now. */
export type RoundCall = {
  callId: string;
  startsAt: Date;
  cancelled: boolean;
  /** An invitation for this very call was written for this person by email: the call stays with the email. */
  byEmail: boolean;
};

/**
 * One entry we wrote: for which call, and with which start. `sure`: the service said the entry is there. Not sure
 * means it was asked and the answer got lost: the entry may be there or not, with that start or an older one.
 */
export type RoundEntry = { callId: string; startsAt: Date; sure: boolean };

export type RoundStep = { callId: string; what: "write" | "move" | "remove" };

export function roundSteps(calls: RoundCall[], entries: RoundEntry[], now: Date): RoundStep[] {
  const written = new Map(entries.map((entry) => [entry.callId, entry]));
  const steps: RoundStep[] = [];
  for (const call of calls) {
    const entry = written.get(call.callId);
    if (call.cancelled) {
      if (entry) steps.push({ callId: call.callId, what: "remove" });
      continue;
    }
    // A call that has started, or is over: nothing is written for it and its entry is not touched.
    if (call.startsAt.getTime() <= now.getTime()) continue;
    if (!entry) {
      if (!call.byEmail) steps.push({ callId: call.callId, what: "write" });
    } else if (!entry.sure) {
      // Asked before, answer lost: written again. The service takes the same number only once, so no second entry.
      steps.push({ callId: call.callId, what: "write" });
    } else if (entry.startsAt.getTime() !== call.startsAt.getTime()) {
      steps.push({ callId: call.callId, what: "move" });
    }
  }
  return steps;
}
