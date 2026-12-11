/**
 * The founder's list of earnings that still wait (plans/79-silent-host-is-sent-her-earnings.md, decision 12): what a
 * line holds, the words for why the money is still here, and the list as a file. Nothing here reads the database
 * (see waiting-earnings.ts for that).
 */

import { APP_NAME } from "@/lib/home/app-name";

export type WaitingLine = {
  hostId: string;
  name: string;
  email: string;
  /** The country on the host profile, as two capital letters. Null when there is no profile. */
  country: string | null;
  /** Why this person is on the list. */
  account: "silent" | "closed" | "deleted";
  lastActiveAt: Date | null;
  /** Everything of hers that was charged and not sent. */
  waitingCents: number;
  /** The part of it that nothing holds back today. */
  readyCents: number;
  /** The day the oldest of her waiting shares was charged to its customer. */
  oldestAt: Date | null;
  /** Why it is still here, in plain words. */
  why: string;
  /** The "we could not send it" email: when it was sent, and what the sending service reported about it. Null when none was written. */
  notice: { sentAt: Date | null; report: "delivered" | "bounced" | "no report yet" } | null;
  /** Whether a Stripe payout account exists for her. Stripe holds an address for such a host. */
  hasPayoutAccount: boolean;
};

export const ACCOUNT_WORDS: Record<WaitingLine["account"], string> = {
  silent: "open, no sign of life for 90 days",
  closed: "closed by the founder",
  deleted: "deleted by its owner",
};

/** Why a host's money is still at Connect, from what the app knows. It never guesses a reason it has no record of. */
export function whyStillHere(facts: { account: WaitingLine["account"]; owes: boolean; lastTry: { outcome: string | null; reason: string | null } | null }): string {
  if (facts.account === "closed") return "The account was closed by the founder. The app sends nothing by itself for it: the founder's final collection is for it.";
  if (facts.account === "silent" && facts.owes) return `The host owes ${APP_NAME} money that is not yet taken, called off or settled. The send waits until then.`;
  if (!facts.lastTry) return "No try is on record.";
  if (facts.lastTry.outcome === null) return "A try was started and has no outcome on record yet.";
  if (facts.lastTry.outcome === "nothing") return `The last try sent nothing: ${facts.lastTry.reason || "no reason was written down"}`;
  // ("Collected" means a collection was accepted. What it really sent is on the collection's own lines.)
  return "The last try made a collection. What is still here was not part of it, or Stripe did not take it.";
}

const dollars = (cents: number) => (cents / 100).toFixed(2);
const day = (at: Date | null) => (at ? at.toISOString().slice(0, 10) : "");
/** One cell of the file. Quoted, and a cell that a spreadsheet would read as a formula gets a leading apostrophe. */
const cell = (value: string) => `"${(/^[=+\-@\t\r\n＝＋－＠]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;

/** The list as a file for a spreadsheet. Days are in UTC, amounts in US dollars. */
export function waitingEarningsCsv(lines: WaitingLine[], now: Date): string {
  const head = ["Name", "Email", "Country", "Account", "Last sign of life", "Waiting (USD)", "Ready now (USD)", "Oldest charge", "Why it is still here", "Could-not-send email sent", "Email report", "Stripe payout account"];
  return [
    cell(`${APP_NAME}: earnings that still wait for their host, as of ${day(now)} (UTC). US dollars. This list moves no money.`),
    head.map(cell).join(","),
    ...lines.map((line) =>
      [
        line.name,
        line.email,
        line.country ?? "",
        ACCOUNT_WORDS[line.account],
        day(line.lastActiveAt),
        dollars(line.waitingCents),
        dollars(line.readyCents),
        day(line.oldestAt),
        line.why,
        line.notice ? day(line.notice.sentAt) || "no send date on record" : "none",
        line.notice ? line.notice.report : "",
        line.hasPayoutAccount ? "yes" : "no",
      ]
        .map(cell)
        .join(","),
    ),
    "",
  ].join("\r\n");
}
