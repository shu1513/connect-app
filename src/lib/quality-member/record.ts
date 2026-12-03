/**
 * The server's own record of a call's connection quality (plans/77-bad-connection-refund.md):
 * about how long each person's connection was at each grade, going only by what the video
 * service told the hidden member, and for how long the host's was bad while the customer's was
 * fine.
 *
 * Plain functions: no database. Counted the way the phones' notes are counted
 * (src/lib/quality/summary.ts): a grade holds until the next line about that person, and never
 * longer than a confirmation and a half. A gap is "unknown", never filled in.
 */
import { CARRY_MS, type GradeTimes } from "@/lib/quality/summary";
import { MEMBER_GRADES, type MemberGrade } from "./rules";

export type RecordLine = { about: string; grade: string; memberSession: string; seq: number; seenAt: Date };

/** A stretch of time at one grade, in milliseconds. */
export type Stretch = { from: number; until: number; grade: MemberGrade };

/** The stretches of one person, in order, inside the call's time. */
export function stretchesOf(lines: RecordLine[], window: { start: Date; end: Date }): Stretch[] {
  const start = window.start.getTime();
  const end = window.end.getTime();
  // Each line counts once, however often it arrived, in the order the hidden member saw them.
  const once = new Map<string, RecordLine>();
  for (const line of lines) once.set(`${line.memberSession}:${line.seq}`, line);
  const ordered = [...once.values()].sort((a, b) => a.seenAt.getTime() - b.seenAt.getTime() || a.seq - b.seq);

  const stretches: Stretch[] = [];
  ordered.forEach((line, index) => {
    const at = line.seenAt.getTime();
    const from = Math.max(at, start);
    const next = ordered[index + 1]?.seenAt.getTime() ?? Infinity;
    const until = Math.min(next, at + CARRY_MS, end);
    if (until > from && (MEMBER_GRADES as readonly string[]).includes(line.grade)) stretches.push({ from, until, grade: line.grade as MemberGrade });
  });
  return stretches;
}

/** For how long two sets of stretches hold at the same moment, in milliseconds. Each set is in order and does not overlap itself. */
function overlap(a: Stretch[], b: Stretch[]): number {
  let total = 0;
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const from = Math.max(a[i].from, b[j].from);
    const until = Math.min(a[i].until, b[j].until);
    if (until > from) total += until - from;
    if (a[i].until <= b[j].until) i++;
    else j++;
  }
  return total;
}

const seconds = (ms: number) => Math.round(ms / 1000);

function timesOf(stretches: Stretch[], callSeconds: number): GradeTimes {
  const ms = { excellent: 0, good: 0, poor: 0, lost: 0 };
  for (const stretch of stretches) ms[stretch.grade] += stretch.until - stretch.from;
  const reported = Math.min(seconds(ms.excellent + ms.good + ms.poor + ms.lost), callSeconds);
  return { excellent: seconds(ms.excellent), good: seconds(ms.good), poor: seconds(ms.poor), lost: seconds(ms.lost), reported, unknown: Math.max(0, callSeconds - reported) };
}

export type ServerRecord = {
  /** The length of the call's time, in seconds. */
  callSeconds: number;
  /** False when the hidden member saved nothing for this call. */
  any: boolean;
  host: GradeTimes;
  customer: GradeTimes;
  /** Seconds for which the hidden member knew both people's grades at once. */
  bothKnownSeconds: number;
  /** Seconds for which the host's connection was "poor" or "lost" while the customer's was "good" or "excellent". */
  hostBadCustomerFineSeconds: number;
};

/** The whole record of one call. Depends only on what was saved. */
export function serverRecord(input: { start: Date; end: Date; lines: RecordLine[] }): ServerRecord {
  const window = { start: input.start, end: input.end };
  const callSeconds = Math.max(0, seconds(input.end.getTime() - input.start.getTime()));
  const host = stretchesOf(input.lines.filter((line) => line.about === "host"), window);
  const customer = stretchesOf(input.lines.filter((line) => line.about === "customer"), window);
  const bad = (stretch: Stretch) => stretch.grade === "poor" || stretch.grade === "lost";
  return {
    callSeconds,
    any: input.lines.length > 0,
    host: timesOf(host, callSeconds),
    customer: timesOf(customer, callSeconds),
    bothKnownSeconds: seconds(overlap(host, customer)),
    hostBadCustomerFineSeconds: seconds(overlap(host.filter(bad), customer.filter((stretch) => !bad(stretch)))),
  };
}
