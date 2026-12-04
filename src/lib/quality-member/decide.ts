/**
 * The rule by which the app answers a refund request about the connection by itself
 * (plans/77-bad-connection-refund.md, "What bad means" and "The rule, exactly").
 *
 * Tom is the host and Maria the customer. Counting only the time the two were in the call
 * together, and only by what the video service told the hidden member:
 *
 *   - Tom's connection was "poor" or "lost", while Maria's own was "good" or "excellent", for at
 *     least a quarter of that time,
 *   - and for never less than 2 minutes,
 *   - and both grades were known for at least nine tenths of that time.
 *
 * Plain functions: no database. Each number stands here once.
 */
import { stretchesOf, type RecordLine, type Stretch } from "./record";

/** A quarter of the time together. */
export const BAD_SHARE = 1 / 4;
/** And never less than 2 minutes. */
export const BAD_MIN_SECONDS = 120;
/** Both grades known for nine tenths of the time together: a record with big holes proves nothing. */
export const KNOWN_SHARE = 9 / 10;

/** What the record shows, in whole seconds. This is what both people are told, and it is saved with the request. */
export type ConnectionRecord = {
  /** How long the two were in the call together. */
  togetherSeconds: number;
  /** For how much of that the hidden member knew both grades at once. */
  knownSeconds: number;
  /** For how long the host's connection was "poor" or "lost" while the customer's was "good" or "excellent". */
  badSeconds: number;
  /** When that was, counted in seconds from the booked start of the call. In order; pieces that touch are one. */
  periods: Array<{ from: number; until: number }>;
  /** The grades the host's connection had in those periods, and the customer's. */
  hostGrades: Array<"poor" | "lost">;
  customerGrades: Array<"good" | "excellent">;
};

export type Verdict = {
  refund: boolean;
  /** "bad": the rule is met. Otherwise the first thing that was missing. */
  why: "bad" | "never_together" | "holes" | "not_enough";
  record: ConnectionRecord;
};

type Met = { from: number; until: number; a: Stretch["grade"]; b: Stretch["grade"] };

/** The moments at which a stretch of each list holds, with both grades. Each list is in order and does not overlap itself. */
function meet(a: Stretch[], b: Stretch[]): Met[] {
  const found: Met[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const from = Math.max(a[i].from, b[j].from);
    const until = Math.min(a[i].until, b[j].until);
    if (until > from) found.push({ from, until, a: a[i].grade, b: b[j].grade });
    if (a[i].until <= b[j].until) i++;
    else j++;
  }
  return found;
}

const isBad = (grade: string) => grade === "poor" || grade === "lost";

type Times = Array<{ start: number; end: number }>;

/**
 * One person's grades, connection by connection. A grade ends when the person leaves the call, and after
 * coming back nothing is known about them until the first grade of the new connection arrives: Tom's last
 * "poor" before he dropped out says nothing about the connection he came back on. What was seen between two
 * stays is left out: a "lost" that arrives just after he dropped is about the connection that had ended.
 * (Before the first stay everything counts: a person can be in the room before the booked start.)
 */
function gradesWhileThere(lines: RecordLine[], there: Times): Stretch[] {
  return there.flatMap((stay, index) => {
    const from = index === 0 ? -Infinity : stay.start * 1000;
    const mine = lines.filter((line) => line.seenAt.getTime() >= from && line.seenAt.getTime() <= stay.end * 1000);
    return stretchesOf(mine, { start: new Date(stay.start * 1000), end: new Date(stay.end * 1000) });
  });
}

/** The part of each stretch that lies inside one period. */
const inside = (stretches: Stretch[], from: number, until: number): Stretch[] =>
  stretches.map((one) => ({ ...one, from: Math.max(one.from, from), until: Math.min(one.until, until) })).filter((one) => one.until > one.from);

/**
 * `callStart`: the booked start of the call. `host`, `customer`: the periods each of them was in the call;
 * `together`: the periods both were. All in seconds since 1970, in order (what the attendance count gives).
 * `lines`: everything the hidden member saved for the call.
 */
export function connectionVerdict(input: { callStart: number; host: Times; customer: Times; together: Times; lines: RecordLine[] }): Verdict {
  const hostGraded = gradesWhileThere(
    input.lines.filter((line) => line.about === "host"),
    input.host,
  );
  const customerGraded = gradesWhileThere(
    input.lines.filter((line) => line.about === "customer"),
    input.customer,
  );
  const zeroMs = input.callStart * 1000;

  let togetherMs = 0;
  let knownMs = 0;
  let badMs = 0;
  const periods: Array<{ from: number; until: number }> = [];
  const hostGrades = new Set<"poor" | "lost">();
  const customerGrades = new Set<"good" | "excellent">();

  for (const period of input.together) {
    if (period.end <= period.start) continue;
    togetherMs += (period.end - period.start) * 1000;
    for (const moment of meet(inside(hostGraded, period.start * 1000, period.end * 1000), inside(customerGraded, period.start * 1000, period.end * 1000))) {
      knownMs += moment.until - moment.from;
      if (!isBad(moment.a) || isBad(moment.b)) continue;
      badMs += moment.until - moment.from;
      hostGrades.add(moment.a as "poor" | "lost");
      customerGrades.add(moment.b as "good" | "excellent");
      const last = periods[periods.length - 1];
      if (last && moment.from <= last.until) last.until = moment.until;
      else periods.push({ from: moment.from, until: moment.until });
    }
  }

  const seconds = (ms: number) => Math.round(ms / 1000);
  const record: ConnectionRecord = {
    togetherSeconds: seconds(togetherMs),
    knownSeconds: seconds(knownMs),
    badSeconds: seconds(badMs),
    periods: periods.map((one) => ({ from: Math.max(0, seconds(one.from - zeroMs)), until: Math.max(0, seconds(one.until - zeroMs)) })),
    hostGrades: (["poor", "lost"] as const).filter((grade) => hostGrades.has(grade)),
    customerGrades: (["good", "excellent"] as const).filter((grade) => customerGrades.has(grade)),
  };

  const why: Verdict["why"] =
    togetherMs <= 0
      ? "never_together"
      : knownMs < togetherMs * KNOWN_SHARE
        ? "holes"
        : badMs < Math.max(togetherMs * BAD_SHARE, BAD_MIN_SECONDS * 1000)
          ? "not_enough"
          : "bad";
  return { refund: why === "bad", why, record };
}
