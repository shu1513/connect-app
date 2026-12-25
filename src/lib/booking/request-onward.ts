import { endedWords, ENGLISH_REQUEST, stageWords, type RequestSaid } from "./request-words";

type Request = Parameters<typeof stageWords>[0] & { callId: string | null };

/**
 * Where a person who opens a request's old address is sent (plans/141-requests-on-the-home-page.md), and the message
 * they read there. Never asked for the customer of a request at its card step: that address is still their card step.
 *
 *  - A request that became a call: both people to the call's page.
 *  - The host otherwise: to her list of requests. A request that waits is on it. One that has ended is not, so she
 *    is told how it ended (a host who opens an old email would otherwise find a list that says nothing of it).
 *  - The customer otherwise: to the home page, where their requests are.
 *
 * `came`: a message that came with the visit (the step that sent the person here made it); it goes along as it is.
 * Without one, a customer reads how the request stands: that it was sent while it waits (and, for a later time, that
 * an email comes when the host accepts: none goes for a call asked for right now), or how it ended, in the
 * words the request's own page said it with. None of these sentences holds a person's name. A member's month that is still being paid gets no message: its row on
 * the home page says it, with "Finish booking".
 *
 * `said`: the customer's words in their language (plans/171, piece 2i), so that the message is written in it before
 * it travels: the home page need not know the request's sentences. A host is told in English until part 3 of the plan.
 */
export function onwardFrom(booking: Request, role: "host" | "customer", came: string | null, said: RequestSaid = ENGLISH_REQUEST): { path: string; notice: string | null } {
  if (booking.callId) return { path: `/calls/${booking.callId}`, notice: came };
  // plans/171, part 3: a host's screen, moved later.
  if (role === "host") return { path: "/host/requests", notice: came ?? (booking.stage === "waiting" ? null : stageWords(booking, role)) };
  if (came) return { path: "/", notice: came };
  if (booking.stage === "waiting") return { path: "/", notice: booking.source === "now" ? said.book.sent : said.book.sentLater };
  if (booking.stage === "paying") return { path: "/", notice: null };
  const ended = endedWords(booking, role, said);
  return { path: "/", notice: `${stageWords(booking, role, said)}${ended ? ` ${ended}` : ""}` };
}

/** The address "Open" on the home page leads to (plans/143-home-rows-say-what-they-are.md, rule C1): the request's page, told that it was opened. */
export function openRequestPath(bookingId: string): string {
  return `/bookings/${bookingId}?open=1`;
}

/**
 * Whether the request's page shows the request itself (plans/143, rule C1): only to its customer, only while it
 * waits for the host's answer, and only when "Open" on the home page led there (`open`: what the address says after
 * "open="). Right after a request is sent, and after the card step, the same address comes without it and leads on
 * (`onwardFrom`). Never a call asked for right now: its row has no "Open", and its address leads to the countdown.
 */
export function openedFromHome(booking: { stage: string; source: string }, role: "host" | "customer", open: unknown): boolean {
  return role === "customer" && booking.stage === "waiting" && booking.source !== "now" && open === "1";
}
