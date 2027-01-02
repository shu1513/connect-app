/**
 * Giving back all or part of one payment of a call: the one step behind the website's refund form
 * (on a call's results page) and the phone app's address (plans/45-phone-apps/10b-refunds.md).
 *
 * In this order: the payment must be one of that very call's, and the person its host (or, on
 * the website, the founder with a full admin login); an amount must have been typed; then the
 * money function itself, which holds every limit: `giveTimeBack` for a call paid from a
 * membership, `refundPayment` for one paid by card. After a card refund the answer is read from
 * what was written down, never from what the call said or threw.
 *
 * Nothing here is given back "as Connect after collection": that is the founder's own refund
 * page, and nothing else sets it.
 *
 * What it answers with is said in the language it is handed (plans/171, part 4, piece 4f): its own sentences
 * (the areas "refund" and "refund-refusals"), and a refusal of the money function that knows its sentence. What
 * came of a card refund (`refundAnswer`) is said from those two areas as well; the founder's refund page reads the
 * same sentences in English.
 */
import { giveTimeBack } from "@/lib/membership/give-back";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { moneyText } from "@/lib/home/money";
import { paymentToRefund } from "@/lib/payments/access";
import { refundPayment } from "@/lib/payments/actions";
import { refundAnswer, refundOutcome } from "@/lib/payments/founder-refund";
import { notSpentTwiceFor } from "@/lib/payments/not-spent-twice";
import { MoneyError, OutcomeUnknownError } from "@/lib/payments/operations";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { MESSAGE_MAX } from "./requests";
import { commaAsPoint } from "./rules";

export type GaveBack = {
  /**
   * What came of it.
   * "not_allowed": this person is not the one who decides for this call. "not_found": the payment is not one of
   * this call's. "refused": nothing was given back, and `words` says why (a limit, or Stripe's own "no").
   * "not_known": it was asked for, and what came of it cannot be told yet. "said": `words` says what the record
   * says: given back, or on its way.
   */
  is: "not_allowed" | "not_found" | "refused" | "not_known" | "said";
  words: string;
  /** In which role it was decided, once that is known. */
  decidedAs: "host" | "admin" | null;
  /** For the founder's record of what an admin did: the amount, and where it stands. Null when nothing was begun. */
  recorded: string | null;
};

/** The question to ask once more before anything is given back: the amount as it was read, the money of its payment, and whether it is a member's time. */
export type GiveBackQuestion = { is: "ask"; cents: number; currency: string; member: boolean };

type Input = {
  callId: string;
  paymentId: string;
  userId: string;
  /** A full admin login (second step included). The phone app never has one. */
  adminLogin: boolean;
  /** The amount as it was typed, in dollars and cents of the payment's own money. */
  amount: unknown;
  /** The message to the customer that goes with it. They see it beside the refund and in the email about it. */
  reason: string;
  /** Made when the form was shown. Sending the same form twice cannot give back twice. */
  requestId: string;
  /**
   * Set only by the step that carries out her answer to a guest's refund request (call-page/answer-after.ts), which
   * has checked that request: her answer is never refused because earnings are set aside (plans/210, rule 6).
   */
  answersRequest?: boolean;
  /** For the check scripts only: the moment "ready" is judged at for that rule. */
  now?: Date;
  /** The language of whoever pressed: `words` is said in it. English without. */
  language?: Language;
};

export async function giveMoneyBack(input: Input & { onlyAsk: true }): Promise<GaveBack | GiveBackQuestion>;
export async function giveMoneyBack(input: Input): Promise<GaveBack>;
export async function giveMoneyBack(input: Input & { onlyAsk?: boolean }): Promise<GaveBack | GiveBackQuestion> {
  const { callId, paymentId, requestId } = input;
  const language = input.language ?? ENGLISH;
  const said = words(language, "refund");
  const refusals = words(language, "refund-refusals");
  const dollars = Number(commaAsPoint(input.amount));
  const reason = input.reason.replace(/\s+/g, " ").trim().slice(0, MESSAGE_MAX) || null;
  // The host of this very call, or the founder, and only for a payment that belongs to this call.
  const found = await paymentToRefund({ callId, paymentId, userId: input.userId, adminLogin: input.adminLogin });
  if (found === "not_allowed") return { is: "not_allowed", words: refusals.onlyHostRefunds, decidedAs: null, recorded: null };
  if (found === "not_found") return { is: "not_found", words: refusals.paymentNotFound, decidedAs: null, recorded: null };
  const { decidedAs } = found;
  if (!Number.isFinite(dollars) || dollars <= 0) return { is: "refused", words: refusals.enterAmount, decidedAs, recorded: null };
  const amountCents = Math.round(dollars * 100);
  const member = found.payment.kind === "member_call";
  // Every amount here is in the money of the payment (plans/182, part 10).
  const { currency } = found.payment;
  // The phone app asks once more first, with the amount as it was read here. Nothing is given back by that.
  if (input.onlyAsk) return { is: "ask", cents: amountCents, currency, member };
  // What the admin record says about it: the amount the form named, until the refund's own line says otherwise.
  // (US dollars to the letter as before; another money as it is written everywhere, "A$12.50".)
  const named = currency === "usd" ? `$${dollars.toFixed(2)}` : moneyText(amountCents, currency);
  // A refund she gives of her own free will: money set aside for a refund she gave after she was paid cannot be
  // spent twice (plans/210, rule 6; not-spent-twice.ts).
  const notSpentTwice = decidedAs === "host" && !input.answersRequest ? await notSpentTwiceFor(input.userId, input.now) : undefined;

  if (member) {
    // Paid from a membership: the time goes back into the membership, or its money to the member's card. Nothing is refunded at Stripe by this step.
    try {
      const to = await giveTimeBack({ paymentId, amountCents, decidedBy: input.userId, decidedAs, reason, requestId, notSpentTwice });
      return { is: "said", words: to === "free" ? said.timeBackFree : said.timeBackCard, decidedAs, recorded: named };
    } catch (error) {
      // The money function's own refusal: in the reader's language where it knows its sentence, as it is where it does not.
      if (error instanceof MoneyError) return { is: "refused", words: refusalSaid(error, language), decidedAs, recorded: null };
      throw error;
    }
  }

  // Whatever the call says or throws, the answer is read from what was written down: a refund that was begun has
  // its line. "Nothing was changed, try again" is only ever said when there is no line at all.
  let refused: string | null = null;
  let unclear = false;
  try {
    await refundPayment({ paymentId, amountCents, decidedBy: input.userId, decidedAs, reason, requestId, notSpentTwice });
  } catch (error) {
    if (error instanceof MoneyError) refused = refusalSaid(error, language);
    else {
      unclear = true;
      if (!(error instanceof OutcomeUnknownError)) console.error("[payments] a refund failed", error);
    }
  }
  const read = await refundOutcome(requestId).then(
    (outcome) => ({ outcome }),
    (error) => {
      console.error("[payments] what came of a refund could not be read", error);
      return null;
    },
  );
  const outcome = read?.outcome ?? null;
  if (!read) return { is: "not_known", words: said.refundNotKnown, decidedAs, recorded: named };
  if (outcome && outcome.paymentId !== paymentId) return { is: "refused", words: refusals.formStale, decidedAs, recorded: named };
  // No line, and the call ended in something that was not a plain refusal: then it is not known either.
  if (!outcome && unclear) return { is: "not_known", words: said.refundNotKnown, decidedAs, recorded: named };
  return {
    // No line: nothing was begun. A line that failed: Stripe said no. A line without Stripe's number: the app asked and has no answer yet.
    is: !outcome || outcome.status === "failed" ? "refused" : outcome.status === "in_progress" && !outcome.stripeRefundId ? "not_known" : "said",
    // What the record says, in a host's language. The founder reads the same sentences in English (src/lib/payments/founder-refund.ts).
    words: refundAnswer(outcome, decidedAs === "admin" ? "founder" : "host", refused, { refund: said, refusals, language }),
    decidedAs,
    // For the admin record: the amount that was written down, and where it stands.
    recorded: outcome ? `${currency === "usd" ? `$${(outcome.amountCents / 100).toFixed(2)}` : moneyText(outcome.amountCents, currency)} (${outcome.status === "done" ? "given back" : outcome.status === "in_progress" ? "on its way" : "refused by Stripe"})` : named,
  };
}
