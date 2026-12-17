import { mayActWith } from "@/lib/safety/may-act";

/**
 * Whether a request's details are withheld from the one of its two people who is reading it
 * (plans/45-phone-apps/09a-what-is-built-put-right.md, decision 6): the two may no longer act (an
 * account closed or paused, or a block between them), and the step that ends such a request may
 * not have run yet. The reader then gets "This request is no longer available." and nothing about
 * the other person: no name, no step, and for the host no note.
 *
 * One exception, as on the website: a person whose own account is paused keeps what is theirs.
 * They still read their requests as before, can take one back or decline one, and a host can go
 * on with her note. **Only while that pause of their own is the one thing in the way:** if the
 * other person's account is paused or closed as well, or there is a block between the two, the
 * reader's own pause gives them nothing of the other person. And not at the card step: entering
 * a card is refused to a paused person, so nothing is left to do with such a request, and its
 * page says the one sentence.
 *
 * The one decision for reading the request and for saving the host's note on it, in the phone apps
 * (src/lib/app-door/booking.ts). The website asks it too (plans/143-home-rows-say-what-they-are.md,
 * rule C1): such a request has no "Open" on the home page, and its page does not show it. So the
 * rule is here, where both can read it without one pulling in the other.
 */
export async function detailsWithheld(person: { id: string; paused: boolean }, booking: { hostId: string; customerId: string; stage: string }): Promise<boolean> {
  const otherId = person.id === booking.hostId ? booking.customerId : booking.hostId;
  const ownPauseAside = person.paused && booking.stage !== "card";
  return !(await mayActWith(person.id, [otherId], undefined, { ownPauseAside })).has(otherId);
}
