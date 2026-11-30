/**
 * Money a host owes back, for the phone app (plans/45-phone-apps/16b-money-owed-back.md): the list
 * on her earnings screen, the screen of one take-back, and "I think this is wrong", all on the
 * website's own functions and in the website's own sentences (owed-words.ts).
 *
 * Two things are decided here and nowhere else.
 *
 * Which take-backs reach the app: one test (`debtMayReachApps`) stands in front of the screen and
 * the objection, and the list asks the database for the same kinds of payment. A take-back that
 * does not pass looks exactly like one that does not exist.
 *
 * What of a take-back is handed on: each answer is built sentence by sentence. Never read into
 * one: the reason a person at Connect typed for a refund, the answer one typed to an objection,
 * the objection itself (also her own words: they can be about anything), the founder's notes,
 * what Stripe said when it refused, and any number of Stripe's or of a payment.
 */
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Dispute, Refund } from "@/db/schema";
import { whenFor } from "@/lib/booking/emails";
import {
  byHandWords,
  disputeEntryWords,
  disputeOverpaidWords,
  fellAwayWords,
  leftoverWords,
  listEntryWords,
  lostAtFirstWords,
  overpaidWords,
  OWED_WORDS as W,
  refundedWords,
  refundSumWords,
  standingWords,
  titleWords,
  type OwedPart,
} from "@/lib/disputes/owed-words";
import { debtForPage, DebtError, debtsOfHost, objectToDebt } from "@/lib/disputes/takeback";
import { canObject, OBJECTION, paidBackCents, toGiveBackCents } from "@/lib/disputes/takeback-rules";
import { lostWords } from "@/lib/disputes/takeback-words";
import { debtMayReachApps } from "@/lib/notifications/phone-notices";
import { formatMoney } from "@/lib/payments/access";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { disputeLinksFor } from "./disputes";
import { shownName } from "./host-membership";
import { NAMED_KINDS } from "./earnings-shown";
import type { AppOwed, AppOwedList, AppPart } from "./types";

const debts = schema.hostDebts;
const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const WRONG = "Something went wrong. Nothing was changed. Please try again.";

/** A moment that a sentence of the website has written out in words, for one reader. */
type Written = { words: string; at: Date } | null;

/**
 * A sentence in the app's parts. A moment travels as a moment, so that the phone writes it in its
 * own time. Where the website's sentence has the call's time written out in words (`written`),
 * those words are taken out and the moment itself stands in their place.
 */
function forApp(parts: readonly OwedPart[], written: Written = null): AppPart[] {
  return parts.flatMap((part): AppPart[] => {
    if (typeof part !== "string") return ["bold" in part ? part : { time: part.day.toISOString() }];
    const at = written ? part.indexOf(written.words) : -1;
    if (!written || at < 0) return [part];
    return [part.slice(0, at), { time: written.at.toISOString() }, part.slice(at + written.words.length)].filter((piece) => piece !== "");
  });
}

/**
 * The list on the earnings screen: what the website's earnings box lists (everything still open,
 * and the latest ten that were taken or settled), of the kinds the app shows. Nothing when there
 * is nothing to list.
 */
export async function owedListFor(userId: string): Promise<AppOwedList | null> {
  // The kinds are named to the database, so that the latest ten are picked among what the app shows.
  const list = await debtsOfHost(userId, 10, NAMED_KINDS);
  if (list.length === 0) return null;
  // The way from an entry leads to the take-back's own screen, whatever it came from.
  return { title: W.listTitle, entries: list.map((debt) => ({ id: debt.id, words: forApp(listEntryWords(debt, formatMoney)), read: W.read })) };
}

/**
 * Is this the signed-in person's own take-back, of a kind the app shows, and not one written as
 * "nothing owed"? Asked before anything is answered. Gives back the take-back's number, or null.
 */
async function ownShown(userId: string, id: unknown): Promise<string | null> {
  if (typeof id !== "string" || !IS_ID.test(id)) return null;
  const [row] = await db.select({ hostId: debts.hostId, status: debts.status, paymentId: debts.paymentId }).from(debts).where(eq(debts.id, id));
  return row && row.hostId === userId && row.status !== "nothing" && (await debtMayReachApps(db, row)) ? id : null;
}

/**
 * One take-back, for its screen. Null for one that does not exist, is somebody else's, or is not
 * shown in the app: the caller says the same "not found" for all three.
 */
export async function owedFor(person: { id: string; timeZone: string | null }, id: unknown, now: Date = new Date()): Promise<AppOwed | null> {
  const debtId = await ownShown(person.id, id);
  if (!debtId) return null;
  // The customer's name goes through the apps' own check first: an email address that somebody saved as their name is never sent.
  const found = await debtForPage(debtId, "host", person, shownName);
  if (!found || found.debt.hostId !== person.id) return null;
  const { debt, cause } = found;
  // The website's words for a call's payment name the call's time, written out for her account's time zone.
  const [call] = await db.select({ startsAt: schema.calls.startsAt }).from(schema.payments).innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId)).where(eq(schema.payments.id, debt.paymentId));
  const written: Written = call ? { words: whenFor(person, call.startsAt), at: call.startsAt } : null;
  const open = debt.status === "told" || debt.status === "answered";
  const refusedNow = open && debt.dueAt !== null && debt.dueAt <= now && debt.refusedAt !== null;
  const lines: AppPart[][] = [];

  if (debt.refundId) {
    // After a refund: the host's side of the take-back's own page on the website, in its order.
    const refund = cause as Refund;
    const fellAway = refund.failedLateAt != null;
    const paid = paidBackCents(debt);
    if (fellAway) lines.push([{ bold: W.fellAwayHead }, ` ${fellAwayWords(paid > 0 ? formatMoney(paid) : null)}`]);
    lines.push(forApp(refundedWords({ fellAway, customerName: found.customerName, refunded: formatMoney(refund.amountCents), what: found.what }), written));
    // The reason itself was typed by a person at Connect and stays on the website and in the email.
    lines.push([`${W.whyRefunded}${W.typedElsewhere}`]);
    lines.push(forApp(refundSumWords(debt, refund, fellAway, formatMoney)));
    if (debt.byHandCents > 0) lines.push([byHandWords(debt, fellAway, formatMoney)]);
    if (debt.overpaidCents > 0) lines.push([overpaidWords(formatMoney(debt.overpaidCents))]);
    const standing = forApp(standingWords(debt, fellAway, formatMoney));
    if (standing.length > 0) lines.push(standing);
    if (debt.answer && debt.status === "answered") lines.push([`${W.ourAnswer}${W.typedElsewhere}`]);
    if (refusedNow) lines.push([W.refused]);
    if (debt.handToldAt && open) lines.push([W.handHold]);
  } else {
    // After a lost bank dispute: the opening of the notice, then the host's side of this take-back's paragraphs on the dispute's page.
    const lost = (cause as Dispute).outcome === "lost";
    lines.push(forApp([(lost ? lostWords : lostAtFirstWords)(found.customerName, found.what)], written));
    lines.push(forApp(disputeEntryWords(debt, formatMoney)));
    if (debt.overpaidCents > 0) lines.push([disputeOverpaidWords(formatMoney(debt.overpaidCents))]);
    if (debt.answer && debt.status === "answered") lines.push([`${W.ourAnswer}${W.typedElsewhere}`]);
    if (open && !debt.dueAt && debt.noticeProblemToldAt) lines.push([W.notDelivered]);
    if (refusedNow) lines.push([W.refused]);
    // What she really paid back, whichever way: never the row's own number, which can be nothing.
    if (debt.leftoverToldAt && toGiveBackCents(debt) > 0) lines.push([leftoverWords(formatMoney(toGiveBackCents(debt)))]);
  }

  // The line with the support address, where each of the two pages shows it.
  const write = debt.refundId ? (debt.status === "waiting" || debt.status === "answered" ? W.writeTo : null) : debt.status === "answered" ? W.writeToStill : null;
  return {
    id: debt.id,
    title: titleWords(debt.refundId !== null),
    lines,
    write: write ? `${write} ${SUPPORT_EMAIL}.` : null,
    // After a lost bank dispute: the way to that dispute's own screen, if it is hers and one the app shows (part 16c).
    dispute: debt.disputeId ? ((await disputeLinksFor(person.id, [debt.disputeId])).get(debt.disputeId) ?? null) : null,
    object: canObject(debt) ? { label: W.objectLabel, button: W.objectButton, min: OBJECTION.min, max: OBJECTION.max } : null,
  };
}

/** What a press answered: the sentence for an objection that was taken, or why it was refused. Null: not found. */
export type Objected = { said: string } | { refused: string } | null;

/**
 * "I think this is wrong", pressed in the app: the website's button, on the same function. Whose
 * take-back it is comes from the sign-in alone. The website's function holds the row while it
 * checks owner and state once more, so two presses record one objection. Her text is saved as on
 * the website and is not sent back.
 */
export async function objectFor(userId: string, id: unknown, objection: unknown): Promise<Objected> {
  // Before her text is looked at: is this hers, and one the app shows?
  const debtId = await ownShown(userId, id);
  if (!debtId) return null;
  try {
    await objectToDebt({ debtId, hostId: userId, objection: typeof objection === "string" ? objection : "" });
    return { said: W.objectionTaken };
  } catch (error) {
    // The library's own refusals are said as they are: too short, too long, already objected to, answered, no longer possible.
    if (error instanceof DebtError) return { refused: error.message };
    console.error("[take-backs] an objection from the app failed", error instanceof Error ? `${error.name}: ${error.message.slice(0, 300)}` : "something that is not an error");
    return { refused: WRONG };
  }
}
