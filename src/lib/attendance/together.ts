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
import { JOINED, LEFT } from "./calc";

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
