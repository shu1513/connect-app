/**
 * Were the host and the customer in the room at the same moment, however short?
 * (plans/62-stand-in-hosts.md, part 1, decision 2.) Asked when a customer reports "Someone else
 * took my call": only someone who was really in the call with the host can say that.
 *
 * It is not the counting rule (calc.ts), on purpose. The counting rule never guesses where an
 * unfinished connection ends, because money hangs on it. Here a connection that has no
 * "disconnected" yet counts as lasting until now: a customer often reports seconds after the
 * call, before the room's last messages are in, and must not be turned away for that. So this can
 * say yes for two people who never met, when a "disconnected" arrives late. That is accepted: the
 * staff's card shows the time together as the finished record gives it.
 *
 * Nothing is cut to the booked time either: the two may have met in the minutes before the start.
 * Plain data in, plain data out. Times are in one unit of the caller's choice (milliseconds).
 */
import { calculateAttendance, JOINED, LEFT, total, type AttendanceInput } from "./calc";

export type TogetherEvent = { type: string; identity: string | null; sessionId: string | null; time: number };

export function wereTogether(people: { hostId: string; customerId: string }, events: TogetherEvent[], now: number): boolean {
  // One period for each connection: from its first "connected" to its first "disconnected", or to now.
  const connections = new Map<string, { identity: string; start: number | null; end: number | null }>();
  for (const event of events) {
    if ((event.type !== JOINED && event.type !== LEFT) || !event.sessionId) continue;
    if (event.identity !== people.hostId && event.identity !== people.customerId) continue;
    const one = connections.get(event.sessionId) ?? { identity: event.identity, start: null, end: null };
    if (one.identity !== event.identity) continue;
    if (event.type === JOINED) one.start = one.start === null ? event.time : Math.min(one.start, event.time);
    else one.end = one.end === null ? event.time : Math.min(one.end, event.time);
    connections.set(event.sessionId, one);
  }
  const periods = [...connections.values()].flatMap((one) => (one.start === null ? [] : [{ identity: one.identity, start: one.start, end: one.end ?? now }]));
  const hosts = periods.filter((period) => period.identity === people.hostId);
  const customers = periods.filter((period) => period.identity === people.customerId);
  return hosts.some((host) => customers.some((customer) => Math.max(host.start, customer.start) < Math.min(host.end, customer.end)));
}

/**
 * How long the two were in the room together, in whole seconds, over the whole time the room was open: from its
 * opening, some minutes before the booked start, to its closing. (plans/179, part 1: the money of a call reported
 * with "Someone else took my call" hangs on it.) It is the same question as `wereTogether`, asked of the finished
 * record: by the counting rule itself, which never guesses where an unfinished connection ends. Only the window
 * differs from the charge's own count, which is cut to the booked time: a customer who met the host for four
 * minutes before the start was with her for four minutes.
 */
export function secondsTogetherInRoom(room: { hostId: string; customerId: string; opens: number; closes: number }, events: AttendanceInput[], final: boolean): number {
  return total(calculateAttendance({ hostId: room.hostId, customerId: room.customerId, start: room.opens, end: room.closes }, events, { final }).togetherIntervals);
}
