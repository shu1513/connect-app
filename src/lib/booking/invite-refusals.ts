/**
 * What the server refuses with when a host proposes times on a request, or invites a person, and the reason is
 * her list of requests' own (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3o; the area
 * "invite-refusals"): her calendar's time zone changed under the form, the person can no longer be invited, she
 * has as many invitations open as she can have, and the hours she painted to invite a member would leave her
 * members too little time.
 *
 * An area of its own, said by the server only: only areas whose names end in "-refusals" are looked in for a
 * refusal's sentence, and the phone apps do not carry them. Each is thrown as a `CalendarError` that knows its
 * sentence (./proposals.ts, ./kept-times.ts, src/lib/membership/add-time-invite.ts).
 *
 * Not here, because each stands once: what proposing is refused with for the times themselves (the area
 * "proposal-refusals"), her note that is too long (the area "host-request-refusals"), the ID check (the area
 * "id-check-refusals"). What a kept time's own sentences refuse a proposal with ("This request is no longer
 * waiting for an answer. …") moves with a kept time (piece 3n).
 *
 * Sentences only. Imports nothing.
 */
export const INVITE_REFUSALS = {
  /** The form showed another time zone than her calendar has now (she changed it meanwhile): the typed time would be read as another hour. */
  zoneChanged: "Your calendar's time zone has changed since this page was opened. Nothing was proposed. Check the time and propose it again.",
  /** His request is no longer one she can invite him for: too old, answered since, blocked, or not hers. */
  notInvitable: "This person can no longer be invited.",
  /** `most`: how many invitations a host can have open at a time. */
  tooMany: "You can have {most, plural, one {# invitation} other {# invitations}} open at a time. Wait for an answer, or take one back.",
  /** "Save and invite": what she changed would leave her members too little time, so nothing was saved (the step for her members is on her hours page). */
  tooLittle: "That would leave too little time for your members. Nothing was saved.",
} as const;

export type InviteRefusals = typeof INVITE_REFUSALS;
