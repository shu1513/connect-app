/**
 * "Next call with …" (plans/157-next-call-first.md): the rule that is plain logic. After a call, a customer whose
 * host can be booked first sees her calendar, and only her calendar, before the stars (the founder, 21 December
 * 2026: "after customer has a call with a host, this is the first thing that he sees"). This says whether that
 * screen is for this call at all; whether she has a time to book is asked after it (next-call.ts).
 */

/**
 * show  the screen is for this call
 * wait  not known yet: the call is over, and the video service has not said that both have left it. A second or
 *       two. Nothing is shown for that moment; the screen asks again (as the stars do, plans/125).
 * no    straight to the call's page
 */
export type NextCallStand = "show" | "wait" | "no";

export function nextCallStand(input: {
  role: "host" | "customer" | "admin";
  /** The host's page can be opened by everyone, she is taking calls, and neither has blocked the other: the rule of "Book another call". */
  bookAgain: boolean;
  cancelled: boolean;
  /** A booked call that one of the two ended with "End call now", its safety button. */
  safetyEnded: boolean;
  /** He already has a call booked with her that is still to come: there is nothing to offer him (the founder, 21 December 2026). */
  booked: boolean;
  /** The stars this customer gave already: he is past this step. */
  rated: boolean;
  /** Where the call stands for rating. The stars' own answer says whether the call took place: nobody is asked to book again after a call nobody came to. */
  rating: { state: "open" | "not_yet" | "too_late" | "never"; soon: boolean } | null;
}): NextCallStand {
  if (input.role !== "customer" || !input.bookAgain || input.cancelled || input.safetyEnded || input.booked || input.rated || !input.rating) return "no";
  if (input.rating.state === "open") return "show";
  return input.rating.state === "not_yet" && input.rating.soon ? "wait" : "no";
}
