/**
 * When a host is shown her choice "Only people who have confirmed their ID." right where she is
 * (plans/203-after-a-bad-call.md, part B). The founder, 1 January 2027: "then do 2 out of 5" (her last 5 calls).
 *
 * One block solves one person. Two people within a few calls is "this keeps happening", and that is what the
 * choice is an answer to. Someone who had confirmed their ID does not count: the switch would not have kept
 * them away.
 */

/** How many of her last calls are looked at, and how many different people among them make it. */
export const ID_OFFER = { calls: 5, people: 2 } as const;

/**
 * Whether the choice is offered now, about the person she has just blocked or reported.
 *
 * `lastCustomers`: the customers of the calls she hosted, the newest first; only the first `ID_OFFER.calls` are
 * looked at, so a host with fewer calls is judged by the ones she has. `marked`: the people she has blocked or
 * reported. `confirmed`: the people who have confirmed their ID. A person counts once, however many of the calls
 * were theirs.
 */
export function idChoiceOffered(input: { lastCustomers: readonly string[]; marked: ReadonlySet<string>; confirmed: ReadonlySet<string>; about: string }): boolean {
  const counted = new Set(input.lastCustomers.slice(0, ID_OFFER.calls).filter((customer) => input.marked.has(customer) && !input.confirmed.has(customer)));
  return counted.has(input.about) && counted.size >= ID_OFFER.people;
}
