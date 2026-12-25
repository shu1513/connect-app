import { describe, expect, it } from "vitest";
import { cutAtEarnings } from "@/lib/disputes/page-lines";
import { DISPUTE_TERMS } from "@/lib/disputes/page-words";
import { partsOf } from "@/lib/home/say";
import { disputeInApp, meansLine } from "./disputes-shown";

const about = (over: Partial<{ paymentId: string | null; monthId: string | null; contributionPaymentId: string | null }>) => ({ paymentId: null, monthId: null, contributionPaymentId: null, ...over });

describe("which bank disputes the app is shown", () => {
  it("one over a call's payment, and one over a membership's month", () => {
    expect(disputeInApp(about({ paymentId: "a-call's-payment" }))).toBe(true);
    expect(disputeInApp(about({ monthId: "a-month" }))).toBe(true);
  });

  it("never one over a contribution's payment, which is also what a tip is", () => {
    expect(disputeInApp(about({ contributionPaymentId: "a-tip's-payment" }))).toBe(false);
    // Whatever else the record should ever name beside it.
    expect(disputeInApp(about({ contributionPaymentId: "a-tip's-payment", paymentId: "a-call's-payment" }))).toBe(false);
    expect(disputeInApp(about({ contributionPaymentId: "a-tip's-payment", monthId: "a-month" }))).toBe(false);
  });

  it("nor a record that does not name exactly one thing", () => {
    expect(disputeInApp(about({}))).toBe(false);
    expect(disputeInApp(about({ paymentId: "a-call's-payment", monthId: "a-month" }))).toBe(false);
    expect(disputeInApp(about({ paymentId: "", monthId: "" }))).toBe(false);
  });
});

describe("a paragraph with the word that leads to her earnings, as the app is sent it", () => {
  const plain = (sentence: string) => partsOf(sentence).map((part) => (typeof part === "string" ? part : part.text)).join("");
  const sent = (sentence: string) => meansLine(plain(sentence), cutAtEarnings(sentence));

  it("in English, word for word as before: what stands before the link, the link, and what stands after it", () => {
    expect(sent(DISPUTE_TERMS.means.free)).toEqual({ words: "This dispute no longer holds the money for this payment back. Your ", earnings: { link: "earnings", after: " show when it can be collected." } });
    // A paragraph without the word goes whole.
    expect(meansLine("While this is open, the money for this payment cannot be collected.", null)).toEqual({ words: "While this is open, the money for this payment cannot be collected.", earnings: null });
    expect(sent("No link here.")).toEqual({ words: "No link here.", earnings: null });
  });

  it("a translation in another order: with words before the link as in English; one that BEGINS with the link goes whole, with the cut beside it", () => {
    expect(sent("Wann es geht, zeigen Ihre <earnings>Einnahmen</earnings>.")).toEqual({ words: "Wann es geht, zeigen Ihre ", earnings: { link: "Einnahmen", after: "." } });
    const first = sent("<earnings>Ihre Einnahmen</earnings> zeigen, wann es geht.");
    // `words` is never empty and `earnings` is null: a copy of the app from before draws the whole paragraph as plain words. A copy that knows `linkFirst` draws the link.
    expect(first).toEqual({ words: "Ihre Einnahmen zeigen, wann es geht.", earnings: null, linkFirst: { link: "Ihre Einnahmen", after: " zeigen, wann es geht." } });
    expect(sent("<earnings>Einnahmen</earnings>")).toEqual({ words: "Einnahmen", earnings: null, linkFirst: { link: "Einnahmen", after: "" } });
    // A link with no word in it is no link.
    expect(sent("Ihre <earnings></earnings>Einnahmen.")).toEqual({ words: "Ihre Einnahmen.", earnings: null });
  });
});
