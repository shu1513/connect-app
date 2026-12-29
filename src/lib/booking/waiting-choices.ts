/**
 * What waits for a person's own choice (plans/142-what-waits-is-on-top.md, rule C): the times someone proposed to
 * them, and a time a host keeps for them. Each is the top row of a list that exists: "My requests" for the one who
 * asked, "Requests for me" and the requests page for a host. It only reads.
 *
 * A row is here only while the page it opens would offer something: the proposal's page asks that itself
 * (`proposalPage`), and a kept time is asked of the one rule for booking it (`keptTimeToBook`). So a block, a pause,
 * a closed account, or times that have all passed take the row away.
 */
import "server-only";
import { and, asc, eq, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { customerTakenThen, keptOpenAt, keptTimeToBook, offerFor, offerOf, type Offer } from "./bookings";
import { keptTimePath } from "./kept-times";
import { proposalOpenAt, proposalPage, proposalPath } from "./proposals";

/**
 * `startsAt`: only for a kept time, which is one time. `href`: the page that exists for choosing, or for booking the
 * kept time. `handle`: the host's page, for a kept time (the phone apps open its booking screen by it).
 *
 * What a proposal is about (plans/143-home-rows-say-what-they-are.md), exactly one of the two: `callId`, the booked
 * call it would move (its line is on that call, under "Upcoming calls"), or `askedAt`, the time of the request it
 * answers (its row names the time the host cannot do). A kept time has neither.
 */
export type WaitingChoice = { id: string; kind: "proposal" | "kept"; name: string; startsAt: string | null; href: string; handle: string | null; callId: string | null; askedAt: string | null; /** An invitation after a request that ended (plans/155): it stands in place of no time, so it names none. */ invited?: boolean };

/**
 * `atCardStep`: the kept times this person has a request at its card step for, which is in "My requests" already
 * ("Finish"). Neither that kept time nor the proposal it was chosen from is listed a second time.
 */
export async function choicesWaitingFor(personId: string, now: Date, atCardStep: ReadonlySet<string> = new Set(), /** False for the phone apps while their memberships are switched off: a hidden page opens for nobody there, so no row leads to one. */ hiddenPages = true): Promise<{ own: WaitingChoice[]; asHost: WaitingChoice[]; /** For each of the person's own rows, the host it is about: for her small picture beside her name. Never handed to a page. */ hostOf: Map<string, string> }> {
  const proposals = schema.timeProposals;
  const [proposed, kept] = await Promise.all([
    // The one who chooses is the one who did not propose: the customer for a host's proposal, the host for a customer's.
    db
      .select({ id: proposals.id, hostId: proposals.hostId, callId: proposals.callId, askedAt: schema.bookings.startsAt, invitation: proposals.invitation })
      .from(proposals)
      // The request a proposal answers, for the time that was asked for (plans/143, rule C3). A proposal to move a booked call has none.
      .leftJoin(schema.bookings, eq(schema.bookings.id, proposals.bookingId))
      .where(and(proposalOpenAt(now), or(and(eq(proposals.proposedBy, "host"), eq(proposals.customerId, personId)), and(eq(proposals.proposedBy, "customer"), eq(proposals.hostId, personId)))))
      .orderBy(asc(proposals.expiresAt)),
    db
      .select({ id: schema.keptTimes.id, hostId: schema.keptTimes.hostId, startsAt: schema.keptTimes.startsAt, lengthMinutes: schema.keptTimes.lengthMinutes, proposalId: schema.keptTimes.proposalId })
      .from(schema.keptTimes)
      .where(and(eq(schema.keptTimes.customerId, personId), keptOpenAt(now)))
      .orderBy(asc(schema.keptTimes.startsAt)),
  ]);
  const begun = new Set(kept.filter((one) => one.proposalId && atCardStep.has(one.id)).map((one) => one.proposalId));
  const own: WaitingChoice[] = [];
  const asHost: WaitingChoice[] = [];
  const hostOf = new Map<string, string>();
  /** The proposals that have a row here, or a request at the card step for a time chosen from them. */
  const stands = new Set(begun);
  for (const one of proposed) {
    if (begun.has(one.id)) continue;
    const page = await proposalPage(personId, one.id, now);
    if (page.kind !== "found" || page.role !== "chooser" || !page.canChoose || page.starts.length === 0) continue;
    (one.hostId === personId ? asHost : own).push({ id: one.id, kind: "proposal", name: page.otherName, startsAt: null, href: proposalPath(one.id), handle: null, callId: one.callId, askedAt: one.invitation ? null : (one.askedAt?.toISOString() ?? null), invited: one.invitation });
    if (one.hostId !== personId) hostOf.set(one.id, one.hostId);
    stands.add(one.id);
  }
  const offers = new Map<string, Offer | null>();
  for (const one of kept) {
    // A time chosen out of a proposal is that proposal's row above, or the request at its card step. With neither (she
    // chose it and never got through the card step, and nothing else is left to choose), it is a row of its own.
    if (atCardStep.has(one.id) || (one.proposalId && stands.has(one.proposalId))) continue;
    // (What she offers this person: a time she set aside for her member stays on his Home after she hides her page.)
    if (!offers.has(one.hostId)) offers.set(one.hostId, hiddenPages ? await offerFor(personId, one.hostId) : await offerOf(one.hostId));
    const offer = offers.get(one.hostId);
    if (!offer || !(await keptTimeToBook(db, { keptTimeId: one.id, customerId: personId, offer, now }))) continue;
    // The person has a request or a call of their own then: the booking page would say so and have no button (book-page.ts, `ownTaken`).
    if (await customerTakenThen(db, personId, one.startsAt, new Date(one.startsAt.getTime() + one.lengthMinutes * 60_000))) continue;
    own.push({ id: one.id, kind: "kept", name: offer.displayName, startsAt: one.startsAt.toISOString(), href: keptTimePath(offer.handle, one.id), handle: offer.handle, callId: null, askedAt: null });
    hostOf.set(one.id, one.hostId);
  }
  return { own, asHost, hostOf };
}
