/**
 * What the door for the phone apps refuses the start of a connection check with
 * (src/app/api/app/connection-test/route.ts), as sentences of an area: "connection-refusals"
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4j). The door says them in the asker's
 * language.
 *
 * An area of its own: only areas so named are looked in for a refusal's sentence, and the phone apps do not carry
 * it. The app shows neither today: whatever is refused, the person reads "not measured". They are the door's
 * answer all the same, and a later copy of the app may show them.
 *
 * Sentences only. Imports nothing.
 */
export const CONNECTION_REFUSALS = {
  /** The founder's "stop joining" switch is on. `{app}`: the app's name. */
  paused: "Calls are paused across {app} right now, so the connection cannot be checked.",
  /** The limit, too soon after the last one, or the video service was too slow to make the room. */
  notNow: "A connection check cannot be started right now. Please try again in a little while.",
} as const;
export type ConnectionRefusals = typeof CONNECTION_REFUSALS;
