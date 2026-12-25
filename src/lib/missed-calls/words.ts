/**
 * What a host is written, and what the founder reads, when she is paused for missed calls
 * (plans/99-host-misses-calls.md): her emails and the Admin page's lines. Plain words and plain logic: nothing
 * here reads anything.
 *
 * The box on her home page and her Hosting page, and what "Take calls again" answers, are the areas "calls-pause"
 * and "calls-pause-refusals" (./pause-words.ts; plans/171, part 3, piece 3r), said in her language.
 * `MISSED_CALLS_WORDS` below keeps their English under the names they had, for the emails, the founder's pages
 * and the check scripts; no screen of hers reads it any more.
 */
import { AWAY, AWAY_DAYS, type PauseLift } from "./rules";
import { APP_NAME } from "@/lib/home/app-name";
import { ENGLISH } from "@/lib/home/languages";
import { awayRanOutSaid, CALLS_PAUSE_REFUSALS, CALLS_PAUSE_WORDS, onlyAppSaid, takingAgainSaid } from "./pause-words";

export { pauseBox, type MissedCall, type PauseBox } from "./pause-words";

export const MISSED_CALLS_WORDS = {
  title: CALLS_PAUSE_WORDS.title,
  button: CALLS_PAUSE_WORDS.button,
  /** After the press. Only members whose membership was paused meanwhile are written to (plans/155, rule 6a), and they are named only when there are some. */
  takingAgain: (membersTold: boolean) => takingAgainSaid(CALLS_PAUSE_WORDS, membersTold),
  /** After an admin's press. A pause for being away (`away`, plans/155) leaves her count of missed calls as it was, so nothing is said about it. */
  adminLifted: (membersTold: boolean, away = false) => `She can take calls again.${membersTold ? " Her paused members have been told." : ""}${away ? "" : " Her count of missed calls starts from zero."}`,
  /** An admin's press on a host who is taking calls already (she lifted it herself a moment ago, say). */
  adminNothing: "She is already taking calls. Nothing was changed.",
  /** A press that is refused: only Connect can lift this pause. */
  onlyConnect: (supportEmail: string) => onlyAppSaid(CALLS_PAUSE_REFUSALS, supportEmail, ENGLISH),
  accountPaused: CALLS_PAUSE_REFUSALS.accountPaused,

  /** On the Admin page's list of people. */
  adminLine: (lift: string | null, reason: string | null = null) =>
    reason === AWAY
      ? `Not taking calls: away for ${AWAY_DAYS} days while requests ran out. She can lift this herself.`
      : lift === "admin"
        ? "Not taking calls: missed her next call after starting again. Only an admin can lift this."
        : "Not taking calls: missed two booked calls in a row. She can lift this herself.",

  /** The box of a host who was away (plans/155): how many requests ran out meanwhile. One sentence, and the button. */
  awayRanOut: (ranOut: number) => awayRanOutSaid(CALLS_PAUSE_WORDS, ranOut, ENGLISH),
  adminButton: "Let her take calls again",
} as const;

// plans/171, part 5. The emails below stay English: an email is moved with the emails.
/** The same sentence for an email: each call with its time already written out for her. */
const listedPlain = (missed: { name: string; when: string }[]): string => missed.map((call, index) => `${index === 0 ? "" : index === missed.length - 1 ? ", and " : ", "}with ${call.name} on ${call.when}`).join("");

/** The email to the host at the moment of the pause. */
export function pauseEmail(input: { name: string; lift: PauseLift; missed: { name: string; when: string }[]; supportEmail: string; homeUrl: string }): { subject: string; text: string } {
  const { name, lift, missed, supportEmail, homeUrl } = input;
  const calls = missed.length > 0 ? `: ${listedPlain(missed)}` : "";
  const follows =
    `So your hosting on ${APP_NAME} is paused: nobody can book you or ask you for a call, the calls you had coming were cancelled at no charge, and your members cannot use their time. Membership time a member has not used by the end of their month goes back to them. Everything else about your account is as before.`;
  if (lift === "host") {
    return {
      subject: `You are not taking calls on ${APP_NAME} at the moment`,
      text: `Hi ${name},\n\nYou were not there for two booked calls in a row${calls}.\n\n${follows}\n\nYou can start again yourself: sign in and press "${MISSED_CALLS_WORDS.button}" on your home page.\n\nIf you are then not there for your next booked call, your hosting is paused again, and only ${APP_NAME} can start it again.\n\n${homeUrl}\n`,
    };
  }
  return {
    subject: `Your hosting on ${APP_NAME} is paused again`,
    text: `Hi ${name},\n\nAfter you started taking calls again, you were not there for your next booked call${calls}.\n\n${follows}\n\n${MISSED_CALLS_WORDS.onlyConnect(supportEmail)}\n`,
  };
}

/**
 * The one email to a host who is paused for being away (plans/155, rule 10). No reminder follows it. It says
 * what the pause does and what it leaves alone: her booked calls stay booked.
 */
export function awayEmail(input: { name: string; ranOut: number; homeUrl: string }): { subject: string; text: string } {
  return {
    subject: `You are not taking calls on ${APP_NAME} at the moment`,
    text:
      `Hi ${input.name},\n\nYou have not opened ${APP_NAME} for ${AWAY_DAYS} days, and ${input.ranOut > 1 ? `${input.ranOut} requests for a call` : "a request for a call"} ran out without an answer.\n\n` +
      `So your hosting is paused: nobody can ask you for a call or book you, and your members cannot book new calls. Membership time a member has not used by the end of their month goes back to them. The calls you have booked stay booked, and everything else about your account is as before.\n\n` +
      `You can start again yourself at any time: sign in and press "${MISSED_CALLS_WORDS.button}" on your home page.\n\n${input.homeUrl}\n`,
  };
}

/** The founder's email when a host is paused the second time: the only moment this rule needs a person. */
export function founderEmail(input: { name: string; email: string; handle: string; missed: { name: string; when: string }[]; adminUrl: string }): { subject: string; text: string } {
  const calls = input.missed.length > 0 ? ` (${listedPlain(input.missed)})` : "";
  return {
    subject: "A host missed her next call after starting again",
    text: `${input.name} (${input.email}, page ${input.handle}) was paused for two missed calls in a row, started taking calls again herself, and was not there for her next booked call${calls}.\n\nThe app has paused her hosting again. Her coming calls are cancelled at no charge, nobody can book her, and her members' unused time goes back to them at the end of their month. Only an admin can let her take calls again:\n\n${input.adminUrl}\n\nNothing has to be done unless she writes in.\n`,
  };
}
