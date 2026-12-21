/**
 * What a host reads when she is paused for missed calls (plans/99-host-misses-calls.md): the box on
 * her home page and her Hosting page, on the website and in the phone apps, and her emails. Plain
 * words and plain logic: nothing here reads anything.
 *
 * The box names the calls she missed. A moment is given as a part of its own, so the website writes
 * it in the browser's time zone and a phone in its own (as the member's pages do, member-words.ts).
 */
import type { Part } from "@/lib/booking/book-words";
import { AWAY, AWAY_DAYS, type PauseLift } from "./rules";
import { APP_NAME } from "@/lib/home/app-name";

/** A call she was not there for: who waited, and when it was to start. */
export type MissedCall = { name: string; startsAt: Date };

export type PauseBox = { title: string; paragraphs: Part[][]; button: string | null };

const time = (at: Date): Part => ({ time: at.toISOString() });

/** "with Dan on <moment>, and with Cory on <moment>", in parts. */
function listed(missed: MissedCall[]): Part[] {
  return missed.flatMap((call, index) => [index === 0 ? "" : index === missed.length - 1 ? ", and " : ", ", `with ${call.name} on `, time(call.startsAt)]).filter((part) => part !== "");
}

const WHAT_IT_MEANS = "So nobody can book you, the calls you had coming were cancelled, and your members cannot use their time.";
/** The same where members are not named: the phone apps while memberships are switched off for them. */
const WHAT_IT_MEANS_NO_MEMBERS = "So nobody can book you, and the calls you had coming were cancelled.";

export const MISSED_CALLS_WORDS = {
  title: "You are not taking calls at the moment.",
  button: "Take calls again",
  /** After the press. Only members whose membership was paused meanwhile are written to (plans/155, rule 6a), and they are named only when there are some. */
  takingAgain: (membersTold: boolean) => (membersTold ? "You are taking calls again. Your paused members have been told." : "You are taking calls again."),
  /** After an admin's press. A pause for being away (`away`, plans/155) leaves her count of missed calls as it was, so nothing is said about it. */
  adminLifted: (membersTold: boolean, away = false) => `She can take calls again.${membersTold ? " Her paused members have been told." : ""}${away ? "" : " Her count of missed calls starts from zero."}`,
  /** An admin's press on a host who is taking calls already (she lifted it herself a moment ago, say). */
  adminNothing: "She is already taking calls. Nothing was changed.",
  /** A press that is refused: only Connect can lift this pause. */
  onlyConnect: (supportEmail: string) => `Only ${APP_NAME} can start your hosting again. Write to ${supportEmail}.`,
  accountPaused: "Your account is paused, so you cannot start taking calls again at the moment.",

  /** On the Admin page's list of people. */
  adminLine: (lift: string | null, reason: string | null = null) =>
    reason === AWAY
      ? `Not taking calls: away for ${AWAY_DAYS} days while requests ran out. She can lift this herself.`
      : lift === "admin"
        ? "Not taking calls: missed her next call after starting again. Only an admin can lift this."
        : "Not taking calls: missed two booked calls in a row. She can lift this herself.",

  /** The box of a host who was away (plans/155): how many requests ran out meanwhile. One sentence, and the button. */
  awayRanOut: (ranOut: number) => (ranOut > 1 ? `${ranOut} requests ran out while you were away.` : "A request ran out while you were away."),
  adminButton: "Let her take calls again",
} as const;

/** The box of a host who is paused, as the founder worded it (7 December 2026): why, what follows a next miss, and the way back. */
export function pauseBox(input: { lift: PauseLift; missed: MissedCall[]; supportEmail: string; membersNamed?: boolean; /** She was away (plans/155): how many requests ran out. */ away?: { ranOut: number } | null }): PauseBox {
  const { lift, missed, supportEmail } = input;
  // A host who was away reads one sentence and the button: her calls stand, and she can always start again.
  if (input.away) return { title: MISSED_CALLS_WORDS.title, paragraphs: [[MISSED_CALLS_WORDS.awayRanOut(input.away.ranOut)]], button: MISSED_CALLS_WORDS.button };
  const WHAT = input.membersNamed === false ? WHAT_IT_MEANS_NO_MEMBERS : WHAT_IT_MEANS;
  if (lift === "host") {
    const why: Part[] = missed.length > 0 ? ["You were not there for two booked calls in a row: ", ...listed(missed), ". ", WHAT] : ["You were not there for two booked calls in a row. ", WHAT];
    return {
      title: MISSED_CALLS_WORDS.title,
      paragraphs: [why, [`You can start again now. If you are then not there for your next booked call, your hosting is paused again, and only ${APP_NAME} can start it again.`]],
      button: MISSED_CALLS_WORDS.button,
    };
  }
  const why: Part[] =
    missed.length > 0
      ? ["After you started taking calls again, you were not there for your next booked call: ", ...listed(missed), ". ", WHAT]
      : ["After you started taking calls again, you were not there for your next booked call. ", WHAT];
  return { title: MISSED_CALLS_WORDS.title, paragraphs: [why, [MISSED_CALLS_WORDS.onlyConnect(supportEmail)]], button: null };
}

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
      `So your hosting is paused: nobody can ask you for a call or book you, and your members cannot use their time. Membership time a member has not used by the end of their month goes back to them. The calls you have booked stay booked, and everything else about your account is as before.\n\n` +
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
