import { endedWords, REQUEST_WORDS, stageWords } from "./request-words";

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
 * Without one, a customer reads how the request stands: that it was sent while it waits, or how it ended, in the
 * words the request's own page said it with. None of these sentences holds a person's name. A member's month that is still being paid gets no message: its row on
 * the home page says it, with "Finish booking".
 */
export function onwardFrom(booking: Request, role: "host" | "customer", came: string | null): { path: string; notice: string | null } {
  if (booking.callId) return { path: `/calls/${booking.callId}`, notice: came };
  if (role === "host") return { path: "/host/requests", notice: came ?? (booking.stage === "waiting" ? null : stageWords(booking, role)) };
  if (came) return { path: "/", notice: came };
  if (booking.stage === "waiting") return { path: "/", notice: REQUEST_WORDS.sent };
  if (booking.stage === "paying") return { path: "/", notice: null };
  const ended = endedWords(booking, role);
  return { path: "/", notice: `${stageWords(booking, role)}${ended ? ` ${ended}` : ""}` };
}
