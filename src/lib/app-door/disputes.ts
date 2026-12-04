/**
 * A host's bank disputes, for the phone app (plans/45-phone-apps/16c-a-bank-disputes-page.md): the
 * screen of one dispute, the press of "Fight it" or "Give the money back", the short list on her
 * earnings screen, the line on her home screen, and the ways that lead to the screen. All on the
 * website's own functions and in the website's own sentences (page-words.ts).
 *
 * Three things are decided here and nowhere else.
 *
 * Whose view: the host's, and nothing of the founder's. The app never asks as a founder, so a
 * founder gets what any host gets: her own disputes.
 *
 * Which disputes reach the app: one plain test (`disputeInApp`) stands in front of everything,
 * the press included, before any refusal of the choice is passed on. A dispute that does not
 * pass, somebody else's and one that does not exist are the same "not found".
 *
 * What of a dispute is handed on: each answer is built field by field. Never read into one: what
 * was sent to the bank, the bank's deadline, the last error, the mark of a dispute about the card
 * network's rules, what it does to the customer's right to pay, and anybody's account number. The
 * customer's name goes through the apps' own check first, so an email address that somebody
 * saved as their name is never sent.
 *
 * Every time on a dispute's own screen is written here, for the time zone saved on her account
 * (plans/58-one-time-zone-on-a-screen.md). Only the home screen's line carries a moment for the
 * phone to write, like every other time on the home screen.
 */
import { and, asc, eq, gt, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Dispute } from "@/db/schema";
import { chooseAnswer, ChoiceError } from "@/lib/disputes/choose";
import { OWED_WORDS, type OwedPart } from "@/lib/disputes/owed-words";
import { takenAtOnce } from "@/lib/disputes/takeback-rules";
import { answerWords, chooseByWords, chosenWords, DISPUTE_WORDS as W, giveBackWords, homeWords, meansWords, openingWords, titleWords, whereWords } from "@/lib/disputes/page-words";
import { DISPUTE_ID, disputeForViewer, disputesOfHost } from "@/lib/disputes/pages";
import { aboutOwner, ownerOf } from "@/lib/disputes/record";
import { canChoose, planFor } from "@/lib/disputes/rules";
import { reasonWords } from "@/lib/disputes/status";
import { debtsOfDispute } from "@/lib/disputes/takeback";
import { debtMayReachApps } from "@/lib/notifications/phone-notices";
import { formatMoney } from "@/lib/payments/access";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { whenFor } from "@/lib/booking/emails";
import { inWords } from "./account-time";
import { disputeInApp } from "./disputes-shown";
import { shownName } from "./host-membership";
import type { AppDispute, AppDisputeLink, AppDisputeList, AppHome, AppPart } from "./types";

/** How many disputes that are over the list shows, beside all that are not. */
const ENDED_SHOWN = 5;

type Reader = { id: string; timeZone: string | null };

/**
 * For the home screen only: a moment travels as a moment, and the phone writes it in its own time, like every other
 * time on that screen. On a dispute's own screen every time is written here, for her account (account-time.ts).
 */
const asMoments = (parts: readonly OwedPart[]): AppPart[] => parts.map((part) => (typeof part === "string" || "bold" in part ? part : { time: part.day.toISOString() }));

/**
 * The opening sentence for a dispute the app shows, or null when the code cannot name the payment
 * it is about (such a dispute is not shown). The customer's name is put through the apps' own
 * check in both places of the sentence; where it does not pass, the sentence says "the customer".
 */
async function openingFor(reader: Reader, dispute: Dispute): Promise<string | null> {
  const about = await aboutOwner(db, ownerOf(dispute));
  if (!about) return null;
  const [customer] = await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, dispute.customerId));
  const name = shownName(customer?.name ?? null) ?? "the customer";
  // The call's time is written out for the time zone saved on her account, and names that zone, as in her email.
  return openingWords(dispute.stage === "question", name, about.what("host", reader, { host: "", customer: name }));
}

/**
 * Is this the signed-in person's own dispute, and one the app shows? Asked before anything is
 * answered and before a choice is looked at. Gives back the dispute with its opening sentence, or
 * null. Never asked as a founder.
 */
async function ownShown(reader: Reader, id: unknown): Promise<{ dispute: Dispute; about: string } | null> {
  if (typeof id !== "string" || !DISPUTE_ID.test(id)) return null;
  const dispute = await disputeForViewer(id, reader, false);
  if (!dispute || !disputeInApp(dispute)) return null;
  const about = await openingFor(reader, dispute);
  return about ? { dispute, about } : null;
}

/**
 * One dispute, for its screen: the host's side of the website's page, in its order. Null for one
 * that does not exist, is somebody else's, or is not shown in the app: the caller says the same
 * "not found" for all three.
 */
export async function disputeFor(person: Reader, id: unknown, now: Date = new Date()): Promise<AppDispute | null> {
  const found = await ownShown(person, id);
  if (!found) return null;
  const { dispute, about } = found;
  const amount = formatMoney(dispute.amountCents);
  const chosen = chosenWords(dispute);
  const sent = answerWords(dispute);
  // Money taken back from her for this dispute: each one that the take-back's own screen would open (part 16b).
  const takeBacks = [];
  for (const debt of await debtsOfDispute(dispute.id)) if (debt.hostId === person.id && (await debtMayReachApps(db, debt))) takeBacks.push(debt);
  return {
    id: dispute.id,
    title: titleWords(dispute.stage === "question"),
    about,
    facts: [
      { label: W.amount, words: [amount] },
      { label: W.reason, words: [reasonWords(dispute.reason)] },
      // For her account's time zone, like the call's time in the opening sentence: one zone on the screen.
      { label: W.opened, words: [whenFor(person, dispute.openedAt)] },
      { label: W.where, words: [whereWords(dispute)] },
    ],
    // Only while the server would take a choice at this very moment. The app never decides that by its own clock.
    choose: canChoose(dispute, now)
      ? {
          title: W.chooseHead,
          words: inWords(person, chooseByWords(dispute.askUntil!)),
          options: [
            { choice: "fight", label: W.fight, words: W.fightWords },
            { choice: "give_back", label: W.giveBack, words: giveBackWords(amount) },
          ],
          no: W.no,
        }
      : null,
    answered: [...(chosen ? [[chosen]] : []), ...(sent ? [inWords(person, sent)] : [])],
    means: meansWords(dispute, planFor(dispute), amount).map((line) => (line.kind === "free" ? { words: line.before, earnings: { link: line.earnings, after: line.after } } : { words: line.words, earnings: null })),
    write: `${W.writeTo} ${SUPPORT_EMAIL}.`,
    // Whenever there is one, also after the bank has changed its decision. The amount is what was first owed, as on the website's page.
    takeBacks:
      takeBacks.length > 0
        ? { title: W.takeBacksHead, words: takeBacks.every(takenAtOnce) ? W.takeBacksWordsAtOnce : W.takeBacksWords, entries: takeBacks.map((debt) => ({ id: debt.id, amount: formatMoney(debt.amountCents + debt.byHandCents), read: OWED_WORDS.read })) }
        : null,
  };
}

/** What a press answered: the sentence for a choice that was saved, or why it was refused. Null: not found. */
export type Chosen = { said: string } | { refused: string } | null;

/**
 * "Fight it" or "Give the money back", pressed in the app: the website's button, on the same
 * function. Whose dispute it is comes from the sign-in alone, and whether the app shows it is
 * asked first, so "already chosen" or "the time is over" can never be learnt about a dispute the
 * app does not show. The website's function then holds the row, checks the host once more, reads
 * the clock there, and keeps the first choice.
 */
export async function chooseFor(person: Reader, id: unknown, choice: unknown): Promise<Chosen> {
  const found = await ownShown(person, id);
  if (!found) return null;
  try {
    await chooseAnswer({ disputeId: found.dispute.id, by: person.id, choice: typeof choice === "string" ? choice : "" });
    return { said: choice === "give_back" ? W.savedGiveBack : W.savedFight };
  } catch (error) {
    // The library's own refusals are said as they are: neither of the two, already chosen, nothing to choose any more.
    if (error instanceof ChoiceError) return { refused: error.message };
    console.error("[disputes] a host's choice from the app failed", error instanceof Error ? `${error.name}: ${error.message.slice(0, 300)}` : "something that is not an error");
    return { refused: W.wrong };
  }
}

/**
 * The short list on the earnings screen: her disputes that have not ended, then the latest five
 * that have. The disputes the app does not show are left out by the database itself, before the
 * five are picked. Nothing when there is nothing to list.
 */
export async function disputeListFor(person: Reader): Promise<AppDisputeList | null> {
  const entries: AppDisputeList["entries"] = [];
  for (const dispute of await disputesOfHost(person.id, ENDED_SHOWN, true)) {
    const about = disputeInApp(dispute) ? await openingFor(person, dispute) : null;
    if (about) entries.push({ id: dispute.id, about, amount: formatMoney(dispute.amountCents), where: whereWords(dispute) });
  }
  return entries.length > 0 ? { title: W.listTitle, entries } : null;
}

/**
 * The line on the home screen: there only while she may choose, at this moment, about a dispute
 * the app shows. With two such disputes it is the one whose time ends first.
 */
export async function waitingDisputeFor(userId: string, now: Date): Promise<AppHome["dispute"]> {
  const d = schema.disputes;
  const waiting = await db
    .select()
    .from(d)
    .where(and(eq(d.hostId, userId), isNull(d.outcome), isNull(d.choice), gt(d.askUntil, now), isNull(d.contributionPaymentId)))
    .orderBy(asc(d.askUntil));
  for (const dispute of waiting) {
    // The same rule the screen's buttons follow, and a payment the code can name: the line never leads to "not found".
    if (canChoose(dispute, now) && disputeInApp(dispute) && (await aboutOwner(db, ownerOf(dispute)))) return { id: dispute.id, words: asMoments(homeWords(dispute.askUntil!)) };
  }
  return null;
}

/**
 * Of these disputes, the ways the app may be sent: one for each that is the signed-in person's
 * own and that the app shows, and none for any other. For a held-back line on the earnings screen
 * and for a take-back's screen.
 */
export async function disputeLinksFor(userId: string, ids: readonly string[]): Promise<Map<string, AppDisputeLink>> {
  const links = new Map<string, AppDisputeLink>();
  if (ids.length === 0) return links;
  const d = schema.disputes;
  const rows = await db.select({ id: d.id, hostId: d.hostId, paymentId: d.paymentId, monthId: d.monthId, contributionPaymentId: d.contributionPaymentId }).from(d).where(inArray(d.id, [...ids]));
  for (const row of rows) if (row.hostId === userId && disputeInApp(row)) links.set(row.id, { id: row.id, read: OWED_WORDS.readDispute });
  return links;
}
