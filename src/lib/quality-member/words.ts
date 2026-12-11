/**
 * What both people are told when the app answers a refund request by itself
 * (plans/77-bad-connection-refund.md, "What both people are told", decision 8): what was decided,
 * the reason, the evidence, where the evidence comes from, and how to have a person look at it.
 *
 * One set of sentences for the call's page on the website, for the phone apps (which are sent
 * them) and for the email copy. Plain words and plain logic: nothing here reads anything.
 */
import type { ConnectionRecord } from "./decide";
import { APP_NAME } from "@/lib/home/app-name";

/** What is saved with a request the app answered by itself: the record it decided by, and how the call ended. */
export type AutoAnswer = {
  record: ConnectionRecord;
  /** The booked length of the call, in seconds. */
  bookedSeconds: number;
  /** The call was ended with "End call now": by whom, and how many seconds after its booked start. */
  endedNow: { by: "host" | "customer"; afterSeconds: number } | null;
};

const isCount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

/** Reads what was saved. Null when there is nothing, or when it is not what this file writes. */
export function readAutoAnswer(text: string | null | undefined): AutoAnswer | null {
  if (!text) return null;
  try {
    const saved = JSON.parse(text) as Partial<AutoAnswer> | null;
    const record = saved?.record;
    if (!saved || !record || !isCount(saved.bookedSeconds)) return null;
    if (!isCount(record.togetherSeconds) || !isCount(record.knownSeconds) || !isCount(record.badSeconds)) return null;
    if (!Array.isArray(record.periods) || !record.periods.every((one) => isCount(one?.from) && isCount(one?.until))) return null;
    if (!Array.isArray(record.hostGrades) || !record.hostGrades.every((grade) => grade === "poor" || grade === "lost")) return null;
    if (!Array.isArray(record.customerGrades) || !record.customerGrades.every((grade) => grade === "good" || grade === "excellent")) return null;
    const ended = saved.endedNow;
    if (ended && !((ended.by === "host" || ended.by === "customer") && isCount(ended.afterSeconds))) return null;
    return { record, bookedSeconds: saved.bookedSeconds, endedNow: ended ?? null };
  } catch {
    return null;
  }
}

/**
 * A request the app answered by itself: answered as Connect, with no person named. Told from these lasting
 * marks, not from the saved record, which is removed after a year.
 */
export const answeredByItself = (request: { status: string; decidedAs: string | null; decidedBy: string | null } | null | undefined): boolean =>
  request?.status === "answered" && request.decidedAs === "admin" && request.decidedBy === null;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** A length of time in words: "45 seconds", "5 minutes", "2 minutes and 10 seconds". */
export function spanWords(totalSeconds: number): string {
  const whole = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  if (minutes === 0) return plural(seconds, "second");
  return seconds === 0 ? plural(minutes, "minute") : `${plural(minutes, "minute")} and ${plural(seconds, "second")}`;
}

const listed = (parts: string[]) => (parts.length <= 1 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`);

/** When the bad time was, counted from the booked start of the call, like "ended the call after 5 minutes": "from minute 2 to minute 4". */
export function whenWords(periods: ConnectionRecord["periods"]): string {
  const minute = (seconds: number) => Math.round(seconds / 60);
  const said = periods.map((one) =>
    minute(one.from) === minute(one.until) ? (minute(one.from) === 0 ? "right at the start" : `around minute ${minute(one.from)}`) : `from ${minute(one.from) === 0 ? "the start" : `minute ${minute(one.from)}`} to minute ${minute(one.until)}`,
  );
  // More than four pieces are not read out one by one.
  return said.length > 4 ? `${said.slice(0, 3).join(", ")} and at ${said.length - 3} other times` : listed(said);
}

export const AUTO_WORDS = {
  /** Over the notice, before the moment it was decided. */
  head: `${APP_NAME}'s app answered this by itself on `,
  source: "These grades were given by the video service itself during the call. They did not come from either person's phone or browser.",
  /** On the screen after "End call now", in place of the rule for a call somebody ended. */
  afterEnd: `${APP_NAME}'s app answered the refund request about this call by itself: this call is not charged. The reason is on the call's page.`,
  /** For the host's phones: a short line that names nobody and no amount. */
  hostNotice: `A refund request on one of your calls was decided by ${APP_NAME}'s app.`,
};

export type AutoNoticeInput = {
  role: "host" | "customer";
  names: { host: string; customer: string };
  saved: AutoAnswer;
  /** The call was booked with a membership: what is not used is membership time, not a charge on a card. */
  membership: boolean;
  /** Where a person writes to have somebody at Connect look at the decision. */
  writeTo: string;
};

/** The whole notice for one person, sentence by sentence. */
export function autoNotice(input: AutoNoticeInput): string[] {
  const { names, saved } = input;
  const { record } = saved;
  const host = listed(record.hostGrades).replace(" and ", " or ") || "poor";
  const customer = listed(record.customerGrades).replace(" and ", " or ") || "good";
  const when = whenWords(record.periods);
  const booked = Math.round(saved.bookedSeconds / 60);
  const evidence = (whose: string, others: string) =>
    `The record: you were in the call together for ${spanWords(record.togetherSeconds)}. For ${spanWords(record.badSeconds)} of that${when ? `, ${when},` : ""} ${whose} connection was ${host} while ${others} was ${customer}.`;

  if (input.role === "customer") {
    // Only when she ended it herself: the rest of a call the host ended was never hers to pay.
    const early =
      saved.endedNow?.by !== "customer"
        ? []
        : [`You ended the call before the booked ${booked} minutes were over. ${input.membership ? "No membership time is used for the rest either." : `Because of ${names.host}'s connection you are not charged for the rest either.`}`];
    return [
      `${input.membership ? "No membership time is used for this call." : "You will not be charged for this call."} ${APP_NAME}'s app decided this by itself, from the video service's record.`,
      `Reason: ${names.host}'s connection was bad for a large part of the call.`,
      evidence(`${names.host}'s`, "yours"),
      ...early,
      AUTO_WORDS.source,
      `If you think something about this is wrong, write to ${input.writeTo}. A person at ${APP_NAME} will look at it.`,
    ];
  }
  const early = !saved.endedNow ? [] : [`${saved.endedNow.by === "customer" ? names.customer : "You"} ended the call after ${spanWords(saved.endedNow.afterSeconds)}. It was booked for ${booked} minutes.`];
  return [
    `${names.customer} asked for a refund because of the connection, and ${APP_NAME}'s app has decided by itself, from the video service's record, that this call is not charged.`,
    "Reason: your connection was bad for a large part of the call.",
    evidence("your", `${names.customer}'s`),
    ...early,
    AUTO_WORDS.source,
    `If you think this is wrong, write to ${input.writeTo} within 14 days and tell us why. A person at ${APP_NAME} will look at the record and answer you.`,
    'You can test your connection before your next call on the page "Test your connection".',
  ];
}

/** The same facts in one line, with nobody addressed: for the founder's list. */
export function autoFacts(saved: AutoAnswer): string {
  const { record } = saved;
  const when = whenWords(record.periods);
  return `Together for ${spanWords(record.togetherSeconds)}; both grades known for ${spanWords(record.knownSeconds)}; the host's connection ${listed(record.hostGrades).replace(" and ", " or ") || "poor"} for ${spanWords(record.badSeconds)}${when ? ` (${when})` : ""} while the customer's was ${listed(record.customerGrades).replace(" and ", " or ") || "good"}.${
    saved.endedNow ? ` Ended with "End call now" by the ${saved.endedNow.by} after ${spanWords(saved.endedNow.afterSeconds)} of ${spanWords(saved.bookedSeconds)}.` : ""
  }`;
}
