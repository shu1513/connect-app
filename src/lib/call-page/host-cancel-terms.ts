/**
 * What a HOST is told before she cancels a member's call: what cancelling means for her pay
 * (plans/130-host-warned-before-cancelling-a-members-call.md;
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3k; the area "host-cancel-terms").
 *
 * She reads it in the box that asks first, and agrees to it by pressing "Cancel the call". So it is an area of its
 * own whose name ends in "-terms": a round of translating can leave it out until a lawyer has read it. Only the
 * server says it; the phone apps are sent the finished sentence.
 *
 * The time is the member's again, and whatever of it he has left at the month's end can go back to his card
 * instead of to her. "Up to" and "has time left", because his other time is used first: he can book again and
 * still have this amount left over. "Can", because time he booked with this money and then cancelled himself in
 * time is his again as plain time.
 *
 * Each sentence stands twice: with the member's name, and whole without it ("the member", "The member"). No code
 * puts a stand-in into the place of a name here: "Sam's card" and "the member's card" are not made the same way
 * in every language.
 *
 * Sentences only. Imports nothing. The function that picks and fills one is `hostCancelMemberWords`
 * (./words.ts).
 */
export const HOST_CANCEL_TERMS = {
  /** He can still book from that month. `day`: the month's last day, in her own time zone, "Wednesday, January 14". */
  timeBack: "{name} gets this time back. If {name} has time left when the month ends on {day}, up to {amount} can go back to {name}'s card, and you are not paid for that part.",
  timeBackMember: "The member gets this time back. If the member has time left when the month ends on {day}, up to {amount} can go back to the member's card, and you are not paid for that part.",
  /** He can no longer book from that month: the money goes to his card at once. */
  toCard: "{amount} goes back to {name}'s card, and you are not paid for it.",
  toCardMember: "{amount} goes back to the member's card, and you are not paid for it.",
} as const;

export type HostCancelTerms = typeof HOST_CANCEL_TERMS;
