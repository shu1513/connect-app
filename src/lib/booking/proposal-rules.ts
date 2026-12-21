/**
 * "Propose another time" with every time that works (plans/131-propose-all-free-times.md): the rules that are
 * plain logic. No database. One person offers stretches of time; the other chooses a start inside one.
 */
import { KEPT_LEAD_MINUTES, PROPOSAL_HOURS } from "./rules";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const PROPOSAL = {
  /** How long the other person has to choose (the founder: "24 hours"). */
  answerHours: PROPOSAL_HOURS,
  /** A booked call: the answer never comes later than this long before its start (the founder: "or 1 hour before the call"). */
  answerBeforeCallHours: 1,
  /** A booked call: a proposal can be sent until this long before its start (the founder: "2 hours for both is fine"). */
  lastBeforeCallHours: 2,
  /** How many extra stretches one proposal can hold. */
  stretchesAtMost: 30,
  /** A start can be chosen on every quarter of an hour. */
  stepMinutes: 15,
} as const;

/**
 * The invitation after a request that ended without a call (plans/155-away-pause-invitation-and-note.md).
 * `withinDays` (rule 14): how long after that request ended she can still invite the person; without a limit she
 * would slowly gather a list of strangers she can write to for ever. `openAtMost` (rule 20): how many invitations
 * she can have open at once; each is a promise to take whichever time the person picks. `listed`: how many people
 * the list shows, the newest first.
 */
export const INVITE = { withinDays: 30, openAtMost: 10, listed: 50 } as const;

export type Stretch = { startsAt: Date; endsAt: Date };

/** Until when the other person can choose: 24 hours from now, and for a booked call never later than 1 hour before its start. */
export function proposalAnswerBy(input: { now: Date; callStartsAt?: Date | null }): Date {
  const day = input.now.getTime() + PROPOSAL.answerHours * HOUR;
  return new Date(input.callStartsAt ? Math.min(day, input.callStartsAt.getTime() - PROPOSAL.answerBeforeCallHours * HOUR) : day);
}

/** Whether a proposal for a booked call can still be sent: until 2 hours before its start. */
export function mayProposeForCall(input: { now: Date; callStartsAt: Date }): boolean {
  return input.now.getTime() <= input.callStartsAt.getTime() - PROPOSAL.lastBeforeCallHours * HOUR;
}

/** The earliest start anyone can choose right now: the shortest notice there is, on a whole quarter of an hour. */
export function earliestProposedStart(now: Date): Date {
  const step = PROPOSAL.stepMinutes * MINUTE;
  return new Date(Math.ceil((now.getTime() + KEPT_LEAD_MINUTES * MINUTE) / step) * step);
}

/**
 * The stretches as they are stored: each cut to what can still be chosen (not before `earliest`, not after `latest`),
 * stretches that touch joined into one, and whatever is then too short for the call left out. In order of time.
 * A stretch begins on a whole quarter of an hour (moved later to the next one), since a call starts on one; its end
 * stays where she put it. A call can be 65 minutes long: a stretch from 10:00 to 11:05 holds exactly one, and
 * rounding its end to 11:00 would lose it.
 */
export function tidyStretches(stretches: Stretch[], input: { lengthMinutes: number; earliest: Date; latest: Date }): Stretch[] {
  const step = PROPOSAL.stepMinutes * MINUTE;
  const cut = stretches
    .filter((one) => !Number.isNaN(one.startsAt.getTime()) && !Number.isNaN(one.endsAt.getTime()))
    .map((one) => ({
      from: Math.ceil(Math.max(one.startsAt.getTime(), input.earliest.getTime()) / step) * step,
      to: Math.min(one.endsAt.getTime(), input.latest.getTime()),
    }))
    .filter((one) => one.to > one.from)
    .sort((a, b) => a.from - b.from);
  const joined: Array<{ from: number; to: number }> = [];
  for (const one of cut) {
    const last = joined[joined.length - 1];
    if (last && one.from <= last.to) last.to = Math.max(last.to, one.to);
    else joined.push({ ...one });
  }
  return joined.filter((one) => one.to - one.from >= input.lengthMinutes * MINUTE).map((one) => ({ startsAt: new Date(one.from), endsAt: new Date(one.to) }));
}

/** Whether a call of this length from this start lies wholly inside one of the stretches, on a quarter of an hour. */
export function insideStretches(startsAt: Date, lengthMinutes: number, stretches: Stretch[]): boolean {
  if (startsAt.getTime() % (PROPOSAL.stepMinutes * MINUTE) !== 0) return false;
  const end = startsAt.getTime() + lengthMinutes * MINUTE;
  return stretches.some((one) => one.startsAt.getTime() <= startsAt.getTime() && end <= one.endsAt.getTime());
}

/** Every start that can be chosen inside the stretches: each quarter of an hour from which the whole call fits, from `earliest` on. */
export function startsInside(stretches: Stretch[], lengthMinutes: number, earliest: Date): Date[] {
  const step = PROPOSAL.stepMinutes * MINUTE;
  const starts: Date[] = [];
  for (const one of stretches) {
    const first = Math.ceil(Math.max(one.startsAt.getTime(), earliest.getTime()) / step) * step;
    for (let at = first; at + lengthMinutes * MINUTE <= one.endsAt.getTime(); at += step) starts.push(new Date(at));
  }
  return starts;
}
