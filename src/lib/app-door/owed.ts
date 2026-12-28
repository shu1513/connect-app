/**
 * Money a host owes back, for the phone app (plans/45-phone-apps/16b-money-owed-back.md): the list
 * on her earnings screen, the screen of one take-back, and "I think this is wrong", all on the
 * website's own functions and in the website's own sentences (owed-words.ts), said in the asker's
 * language (plans/171-the-app-in-your-language/04-everything-else.md, piece 4h): the areas "owed" and
 * "owed-terms". Never the area "dispute-web": what a payment is called that the phone apps never
 * name is the website's alone, and this file does not read it.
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
import { owedSaidIn } from "@/lib/disputes/page-said";
import type { OwedPart } from "@/lib/disputes/said-parts";
import { debtForPage, DebtError, debtsOfHost, objectToDebt } from "@/lib/disputes/takeback";
import { canObject, OBJECTION, paidBackCents, toGiveBackCents } from "@/lib/disputes/takeback-rules";
import type { Language } from "@/lib/home/languages";
import type { Refusal } from "@/lib/home/refusal";
import { partsOf } from "@/lib/home/say";
import { debtMayReachApps } from "@/lib/notifications/phone-notices";
import { formatMoney } from "@/lib/payments/access";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { words } from "@/words/areas";
import { inWords, type Account } from "./account-time";
import { disputeLinksFor } from "./disputes";
import { shownName } from "./host-membership";
import { NAMED_KINDS } from "./earnings-shown";
import type { AppOwed, AppOwedList, AppPart } from "./types";

const debts = schema.hostDebts;
const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** A sentence with a marked stretch in it ("<mail>…</mail>"), as plain words: the app draws no link there. */
const plain = (sentence: string): string => partsOf(sentence).map((part) => (typeof part === "string" ? part : part.text)).join("");

/**
 * The list on the earnings screen: what the website's earnings box lists (everything still open,
 * and the latest ten that were taken or settled), of the kinds the app shows. Nothing when there
 * is nothing to list. Each day in it is written for her account's time zone (account-time.ts).
 */
export async function owedListFor(person: { id: string } & Account, language: Language): Promise<AppOwedList | null> {
  // The kinds are named to the database, so that the latest ten are picked among what the app shows.
  const list = await debtsOfHost(person.id, 10, NAMED_KINDS);
  if (list.length === 0) return null;
  // The way from an entry leads to the take-back's own screen, whatever it came from.
  const W = owedSaidIn(language);
  return { title: W.listTitle, entries: list.map((debt) => ({ id: debt.id, words: inWords(person, W.listEntry(debt, (cents) => formatMoney(cents, debt.currency))), read: W.read })) };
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
 * shown in the app: the caller says the same "not found" for all three. `language`: the asker's
 * (plans/171, piece 4h).
 */
export async function owedFor(person: { id: string; timeZone: string | null }, id: unknown, language: Language, now: Date = new Date()): Promise<AppOwed | null> {
  const debtId = await ownShown(person.id, id);
  if (!debtId) return null;
  // The customer's name goes through the apps' own check first: an email address that somebody saved as their name is never sent.
  const found = await debtForPage(debtId, "host", person, shownName);
  if (!found || found.debt.hostId !== person.id) return null;
  const { debt, cause } = found;
  const W = owedSaidIn(language);
  // The website's words for a call's payment name the call's time, written out for her account's time zone. Every
  // other time on this screen is written the same way: one zone on the screen.
  const forApp = (parts: readonly OwedPart[]): AppPart[] => inWords(person, parts);
  const open = debt.status === "told" || debt.status === "answered";
  const refusedNow = open && debt.dueAt !== null && debt.dueAt <= now && debt.refusedAt !== null;
  const lines: AppPart[][] = [];

  if (debt.refundId) {
    // After a refund: the host's side of the take-back's own page on the website, in its order.
    const refund = cause as Refund;
    const fellAway = refund.failedLateAt != null;
    const paid = paidBackCents(debt);
    if (fellAway) lines.push([{ bold: W.fellAwayHead }, ` ${W.fellAway(paid > 0 ? formatMoney(paid, debt.currency) : null)}`]);
    lines.push(forApp(W.refunded({ fellAway, customer: found.customer, refunded: formatMoney(refund.amountCents, debt.currency), what: found.thing })));
    // The reason itself was typed by a person at Connect and stays on the website and in the email.
    lines.push([W.whyRefundedElsewhere()]);
    lines.push(forApp(W.refundSum(debt, refund, fellAway, (cents) => formatMoney(cents, debt.currency))));
    if (debt.byHandCents > 0) lines.push([W.byHand(debt, fellAway, (cents) => formatMoney(cents, debt.currency))]);
    if (debt.overpaidCents > 0) lines.push([W.overpaid(formatMoney(debt.overpaidCents, debt.currency))]);
    const standing = forApp(W.standing(debt, fellAway, (cents) => formatMoney(cents, debt.currency)));
    if (standing.length > 0) lines.push(standing);
    if (debt.answer && debt.status === "answered") lines.push([W.ourAnswerElsewhere()]);
    if (refusedNow) lines.push([W.refused]);
    if (debt.handToldAt && open) lines.push([W.handHold]);
  } else {
    // After a lost bank dispute: the opening of the notice, then the host's side of this take-back's paragraphs on the dispute's page.
    const lost = (cause as Dispute).outcome === "lost";
    lines.push(forApp((lost ? W.lost : W.lostAtFirst)(found.customer, found.thing)));
    lines.push(forApp(W.disputeEntry(debt, (cents) => formatMoney(cents, debt.currency))));
    if (debt.overpaidCents > 0) lines.push([W.disputeOverpaid(formatMoney(debt.overpaidCents, debt.currency))]);
    if (debt.answer && debt.status === "answered") lines.push([W.ourAnswerElsewhere()]);
    if (open && !debt.dueAt && debt.noticeProblemToldAt) lines.push([W.notDelivered]);
    if (refusedNow) lines.push([W.refused]);
    // What she really paid back, whichever way: never the row's own number, which can be nothing.
    if (debt.leftoverToldAt && toGiveBackCents(debt) > 0) lines.push([W.leftover(formatMoney(toGiveBackCents(debt), debt.currency))]);
  }

  // The line with the support address, where each of the two pages shows it.
  const write = debt.refundId ? (debt.status === "waiting" || debt.status === "answered" ? W.writeTo(SUPPORT_EMAIL) : null) : debt.status === "answered" ? W.writeToStill(SUPPORT_EMAIL) : null;
  return {
    id: debt.id,
    title: W.title(debt.refundId !== null),
    lines,
    write: write ? plain(write) : null,
    // After a lost bank dispute: the way to that dispute's own screen, if it is hers and one the app shows (part 16c).
    dispute: debt.disputeId ? ((await disputeLinksFor(person.id, [debt.disputeId], language)).get(debt.disputeId) ?? null) : null,
    object: canObject(debt) ? { label: W.objectLabel, button: W.objectButton, min: OBJECTION.min, max: OBJECTION.max } : null,
  };
}

/**
 * What a press answered: the sentence for an objection that was taken, or why it was refused. Null: not found.
 * A refusal of the library's own is handed over as it was thrown: the door's address says it in the asker's language
 * (`refuseWith`, the area "owed-refusals").
 */
export type Objected = { said: string } | { refused: Refusal | string } | null;

/**
 * "I think this is wrong", pressed in the app: the website's button, on the same function. Whose
 * take-back it is comes from the sign-in alone. The website's function holds the row while it
 * checks owner and state once more, so two presses record one objection. Her text is saved as on
 * the website and is not sent back.
 */
export async function objectFor(userId: string, id: unknown, objection: unknown, language: Language): Promise<Objected> {
  // Before her text is looked at: is this hers, and one the app shows?
  const debtId = await ownShown(userId, id);
  if (!debtId) return null;
  try {
    await objectToDebt({ debtId, hostId: userId, objection: typeof objection === "string" ? objection : "" });
    return { said: owedSaidIn(language).objectionTaken };
  } catch (error) {
    // The library's own refusals are said as they are: too short, too long, already objected to, answered, no longer possible.
    if (error instanceof DebtError) return { refused: error };
    console.error("[take-backs] an objection from the app failed", error instanceof Error ? `${error.name}: ${error.message.slice(0, 300)}` : "something that is not an error");
    // "Something went wrong. Nothing was changed. Please try again." stands once, in the area "request-refusals".
    return { refused: words(language, "request-refusals").wentWrong };
  }
}
