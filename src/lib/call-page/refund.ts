/**
 * What a call's results say about a refund, read once for the website's page (/calls/[id]/results)
 * and for the phone app (plans/45-phone-apps/10b-refunds.md): the customer's way to ask while
 * they still can, where a request stands, the answer that is still possible for whoever decides,
 * the connection record for those who may open it, and what the call's host can still give back
 * of each payment. It only reads, and it starts from the page's own reading (results.ts).
 *
 * Who may open the connection record is decided here, on the server: the customer before asking,
 * when they choose "connection issue"; after a request, the customer and the host only if
 * that is the saved reason; the founder for any request. Nobody else, and nobody for a call
 * without a request.
 */
import "server-only";
import type { QualitySummary } from "@/lib/quality/summary";
import { MEMBER_PART } from "@/lib/membership/part-call";
import { partChargeLabel } from "@/lib/membership/part-words";
import { memberTimeSaid } from "@/lib/membership/time-said";
import { qualityMemberSwitch } from "@/lib/quality-member/switch";
import { askBy, loadSummary } from "@/lib/refunds/requests";
import { recordVisibleTo } from "@/lib/refunds/rules";
import { SUPPORT_EMAIL } from "@/lib/terms";
import type { Inside } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { ENGLISH_REFUND } from "@/lib/refunds/said";
import { refundSaid } from "./refund-said";
import { askWords, chargeLabel as chargeSaid, giveBackWords, recordWords, requestWords, type AskWords, type GiveBackWords, type Names, type RecordWords, type RequestWords } from "./refund-words";
import type { CallResults } from "./results";
import { paidCents } from "./results-words";

const parseSummary = (text: string | null): QualitySummary | null => {
  try {
    return text ? (JSON.parse(text) as QualitySummary) : null;
  } catch {
    return null;
  }
};

export type RefundReading = {
  names: Names;
  /** No request yet: the customer's way to ask, only while they can. With `asking` "connection": the record as it stands now, and the mark of exactly that record, which goes back with the request. */
  ask: { words: AskWords; record: { words: RecordWords; seen: string } | null } | null;
  /** A request exists: everything it says to this person. `record` is the one saved with it, for those who may open it; `recordGone` says that it is no longer kept. */
  request: { status: string; words: RequestWords; record: RecordWords | null; recordGone: string | null } | null;
  /** For each payment of the call: what its host can still give back, or that she has collected it. */
  giveBack: Map<string, GiveBackWords>;
};

/**
 * `founder`: a full admin login (the website only), whatever the person's role on the call.
 * `asking`: "connection" while a customer is looking at the record before asking.
 * `app`: for the phone app, which is never sent words a person at Connect typed.
 * `language`: the reader's, in which every sentence is said (plans/171, part 4, piece 4f); English without.
 */
export async function gatherRefund(results: CallResults, now: Date, options: { founder: boolean; asking: string | null; app?: boolean; language?: Language }): Promise<RefundReading> {
  const { call, role, payment, request: view } = results;
  const said = refundSaid(options.language ?? ENGLISH);
  // A name that is missing: its stand-in, in the reader's words and in English. Each sentence it is put into takes the one of its own language.
  const names: Names = { host: results.nameOf.get(call.hostId) ?? { said: said.theHost, english: ENGLISH_REFUND.theHost }, customer: results.nameOf.get(call.customerId) ?? { said: said.theCustomer, english: ENGLISH_REFUND.theCustomer } };
  const giveBack = new Map(results.receipts.map((receipt) => [receipt.payment.id, giveBackWords({ payment: receipt.payment, role, customer: names.customer, monthFrozen: receipt.monthFrozen, monthCollected: receipt.monthCollected, said })]));
  // A free call has no money to ask about.
  if (results.payments.length === 0) return { names, ask: null, request: null, giveBack };

  // ---- No request yet: only the customer sees anything, and only while they can ask.
  if (!view) {
    if (role !== "customer") return { names, ask: null, request: null, giveBack };
    const until = await askBy(call, now);
    if (!until || now >= until) return { names, ask: null, request: null, giveBack };
    const mayLook = recordVisibleTo({ role, founder: options.founder, requestReason: null, canStillAsk: true });
    const record = options.asking === "connection" && mayLook ? await loadSummary(call) : null;
    return { names, ask: { words: askWords(names, until, (await qualityMemberSwitch()) === "on", said), record: record ? { words: recordWords(record.summary, names, said), seen: record.seen } : null }, request: null, giveBack };
  }

  // ---- A request exists.
  const { request } = view;
  // What each charge is for. On a call with member time and the rest by card (plans/169) neither is "the call
  // itself" and none was added during it: each is named by its minutes.
  const memberPart = results.payments.find((p) => p.kind === "member_call" && p.extensionId !== null && results.extensionOf.get(p.extensionId)?.kind === MEMBER_PART);
  // A label only ever stands inside a sentence (a legend, a question asked once more): it is handed over in the
  // reader's words and in English, and each sentence takes the one of its own language.
  // (The label of a part of a call with member time is a sentence of the area "member-time": plans/171, part 4, piece 4c.)
  const member = memberTimeSaid(options.language ?? ENGLISH);
  const chargeLabel = (p: (typeof results.payments)[number]): Inside => {
    const part = partChargeLabel(p, memberPart?.id ?? null, member);
    if (part !== null) return { said: part, english: partChargeLabel(p, memberPart?.id ?? null) ?? part };
    const added = p.extensionId ? (results.extensionOf.get(p.extensionId)?.minutes ?? 0) : null;
    return { said: chargeSaid(added, said), english: chargeSaid(added) };
  };
  const mayOpenRecord = recordVisibleTo({ role, founder: options.founder, requestReason: request.reason, canStillAsk: false });
  const saved = mayOpenRecord ? parseSummary(request.summary) : null;
  // Every amount is written in the money of its own payment (plans/182, part 10); a payment that is not among the call's is in the call's money.
  const currencyOf = (paymentId: string): string => results.payments.find((p) => p.id === paymentId)?.currency ?? call.currency;
  const words = requestWords({
    role,
    names,
    request,
    answers: view.answers.map((answer) => ({ ...answer, currency: currencyOf(answer.paymentId) })),
    answered: view.answered,
    nothingAtStake: view.nothingAtStake,
    beingDecided: view.beingDecided,
    answerBy: view.answerBy,
    charges: view.open.map((p) => ({
      paymentId: p.id,
      label: chargeLabel(p),
      recordCents: results.toBeCharged.get(p.id) ?? null,
      bookedCents: p.bookedCents,
      currency: p.currency,
    })),
    // After the money was taken: the payments she can still give back of, as their own forms would offer it.
    afterCharges: results.payments.flatMap((p) => {
      const form = giveBack.get(p.id)?.form;
      return form ? [{ paymentId: p.id, label: chargeLabel(p), paidCents: form.maxCents, member: form.fromMembership, currency: p.currency }] : [];
    }),
    // (A part that still waits for its payment, on a call paid for afterwards, can still be taken too.)
    givenBackAll: !results.payments.some((p) => p.status === "held" || p.status === "awaiting_payment" || (p.status === "charged" && paidCents(p) > 0)),
    callAt: call.startsAt,
    fromMembership: payment?.kind === "member_call",
    // (The call's own payment's month. On a call with member time and the rest by card, plans/169, the card's part
    // is answered and settled whatever the month does, so the sentence about a frozen month is not said there.)
    monthFrozen: Boolean(payment?.monthId && results.frozenMonths.has(payment.monthId)),
    deciding: role === "host" || options.founder,
    app: options.app,
    writeTo: SUPPORT_EMAIL,
    said,
  });
  return { names, ask: null, request: { status: request.status, words, record: saved ? recordWords(saved, names, said) : null, recordGone: mayOpenRecord && !saved ? said.refund.record.gone : null }, giveBack };
}
