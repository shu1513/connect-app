/**
 * The short words staff read on a person's page and in the search box (plans/178-admin-for-a-support-team.md,
 * part 1). English only, like every admin page. No database.
 */
import type { PersonLine } from "./people";
import type { PersonList } from "./search-rules";

/** "Host" or "Customer", and where the account stands: "Customer · Paused". */
export function standingWords(line: Pick<PersonLine, "handle" | "paused" | "closed">): string {
  return [line.handle ? "Host" : "Customer", line.closed ? "Closed" : line.paused ? "Paused" : null].filter(Boolean).join(" · ");
}

export const LIST_TITLES: Record<PersonList, string> = {
  calls: "Calls",
  requests: "Requests",
  memberships: "Memberships",
  support: "Tips and contributions",
  reports: "Reports",
  emails: "Emails",
  history: "History",
};

export const CALL_STATE_WORDS: Record<string, string> = { cancelled: "cancelled", booked: "booked", ended: "ended" };

/** Where a request stands. Staff's words: a customer is never told "declined" (plans/141). */
export const STAGE_WORDS: Record<string, string> = {
  card: "at the card step",
  // (A member's booking with membership time, between its start and its call being written.)
  paying: "member booking not finished",
  waiting: "waiting for the host",
  accepted: "accepted",
  declined: "the host said no",
  passed_over: "another request was taken",
  ran_out: "ran out",
  taken_back: "taken back by the customer",
  cancelled: "cancelled",
};

export const MEMBERSHIP_WORDS: Record<string, string> = {
  invited: "invited",
  joining: "at the card step",
  active: "active",
  unpaid: "payment failed",
  paused: "paused",
  ended: "ended",
};

export const SUPPORT_KIND_WORDS: Record<string, string> = { tip: "tip", once: "contribution", monthly: "monthly contribution" };
export const SUPPORT_STATE_WORDS: Record<string, string> = { card_step: "at the card step", running: "running", ended: "ended" };

/** How an email stands: "sent", "waiting", "failed", or "bounced" (sent, and reported later as not arrived). */
export function emailStateWords(status: string, bounced = false): string {
  return bounced ? "bounced" : status === "sent" ? "sent" : status === "failed" ? "failed" : "waiting";
}

export const PROFILE_WORDS: Record<string, string> = { pending: "Not live yet", approved: "Live", declined: "Declined", suspended: "Suspended" };

export const SEARCH_WORDS_SAID = {
  label: "Search people",
  hint: "Name, email, @handle, R-1042",
  button: "Search",
  searching: "Searching…",
  short: "Type two letters or more.",
  none: "Nobody found.",
  noReport: "No report has that number.",
  noId: "Nothing has that id.",
  more: "More than 20 match: type more of the name.",
} as const;
