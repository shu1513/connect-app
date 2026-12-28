"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type StripeElementsOptions } from "@stripe/stripe-js";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { CardFormSaid, PaymentCheckSaid } from "@/lib/contributions/contribution-page";

/** `said`: what the form says by itself, in the reader's language, handed over by the page (plans/171, part 4, piece 4k). What Stripe answers with is Stripe's own. */
type Props = {
  contributionId: string;
  paymentId: string;
  clientSecret: string;
  publishableKey: string;
  button: string;
  said: CardFormSaid;
  /**
   * A tip whose payment processing fee follows the card that pays it (plans/182-a-hosts-own-currency.md, decision
   * 12): the amount and the money of the payment. The form then takes two presses: "Continue" reads the card and
   * shows what the host receives with it, and only the second press holds the money. `seller`: the Stripe account
   * the payment names as its seller (a tip made in the host's name), which Stripe wants named here too, or null.
   */
  byCard?: { amountCents: number; currency: string; seller: string | null };
};

/** Asks the server what the host receives with the card Stripe made this token of. Null when it cannot be told now. */
async function askFee(contributionId: string, paymentId: string, token: string): Promise<string | null> {
  try {
    const response = await fetch(`/api/contributions/${contributionId}/card-fee`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ payment: paymentId, token }) });
    const answer = response.ok ? ((await response.json().catch(() => null)) as { line?: unknown } | null) : null;
    return typeof answer?.line === "string" ? answer.line : null;
  } catch {
    return null;
  }
}

/**
 * Whatever the browser thinks happened, the server asks Stripe for the truth and the page is drawn
 * again from what the server then knows. Returns the payment's state as the server recorded it.
 */
async function askServer(contributionId: string, paymentId: string): Promise<{ status?: string; ended?: boolean; needsAction?: boolean } | null> {
  try {
    const response = await fetch(`/api/contributions/${contributionId}/sync`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ payment: paymentId }) });
    return response.ok ? await response.json().catch(() => null) : null;
  } catch {
    // The connection dropped. Nothing is known, and nothing is claimed: the callers say so and stay usable.
    return null;
  }
}

/**
 * The card form for a contribution's payment: at the card step, and for "Pay now" after a monthly
 * payment that did not go through. Stripe's own form, as memberships use it, on the payment's one
 * PaymentIntent. That the amount is only held, and whether the card is kept, was set on the server
 * when the payment was made; nothing here sets it.
 *
 * With `byCard` the form is drawn from the amount and the money, not from the payment itself, which is how Stripe
 * lets a page read the card before the payment is confirmed ("two-step confirmation"); the payment that is
 * confirmed at the second press is still the one PaymentIntent the server made.
 */
export function ContributionCardForm(props: Props) {
  const stripe = useMemo(() => loadStripe(props.publishableKey), [props.publishableKey]);
  const { byCard, clientSecret } = props;
  const options = useMemo((): StripeElementsOptions => (byCard ? { mode: "payment", amount: byCard.amountCents, currency: byCard.currency, captureMethod: "manual", allowedPaymentMethodTypes: ["card"], ...(byCard.seller ? { onBehalfOf: byCard.seller } : {}) } : { clientSecret }), [byCard?.amountCents, byCard?.currency, byCard?.seller, clientSecret]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mt-4 rounded bg-white p-4">
      <Elements stripe={stripe} options={options}>
        <CardForm {...props} />
      </Elements>
    </div>
  );
}

function CardForm({ contributionId, paymentId, clientSecret, button, said, byCard }: Props) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bankStep, setBankStep] = useState(false);
  // With `byCard`: what the host receives with the card as Stripe read it at the last press, as the line below says it.
  const [read, setRead] = useState<string | null>(null);

  /** Asks the server, then shows the page as the server now knows it. True when the payment is no longer waiting for a card. */
  async function tellServer(): Promise<boolean> {
    const after = await askServer(contributionId, paymentId);
    router.refresh();
    return Boolean(after && (after.status !== "to_pay" || after.ended));
  }

  // Coming back from the bank's own approval page, or a reload: the payment may already have moved on.
  useEffect(() => {
    if (!stripe) return;
    let stop = false;
    stripe.retrievePaymentIntent(clientSecret).then(({ paymentIntent }) => {
      if (stop || !paymentIntent) return;
      if (paymentIntent.status === "requires_action") setBankStep(true);
      else if (paymentIntent.status !== "requires_payment_method" && paymentIntent.status !== "requires_confirmation") void tellServer();
      else if (new URLSearchParams(window.location.search).get("redirect_status") === "failed") setError(said.bankNotApproved);
    });
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stripe, clientSecret]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setError(null);
    const return_url = window.location.href.split("?")[0];
    let result;
    if (byCard) {
      // Every press reads the card as it stands in the form at that moment, and asks what the host receives with it.
      // Nothing is held by that.
      const checked = await elements.submit();
      const made = checked.error ? null : await stripe.createConfirmationToken({ elements, params: { return_url } });
      const problem = checked.error ?? made?.error;
      if (problem || !made?.confirmationToken) {
        setError(problem?.message ?? said.cardNotUsed);
        setBusy(false);
        return;
      }
      const line = await askFee(contributionId, paymentId, made.confirmationToken.id);
      if (!line) {
        setError(said.feeNotKnown);
        setBusy(false);
        return;
      }
      // The first press, or a card that gives the host another amount than the line said: the line is shown, and
      // only a press after that holds the money. So nothing is ever held before its amount for the host was read.
      // (It does not lean on the form telling us that the card was changed, which it does not always do.)
      if (read !== line) {
        setRead(line);
        setBusy(false);
        return;
      }
      // The very card that was just read, on the payment the server made.
      result = await stripe.confirmPayment({ clientSecret, confirmParams: { confirmation_token: made.confirmationToken.id, return_url }, redirect: "if_required" });
    } else {
      result = await stripe.confirmPayment({ elements, confirmParams: { return_url }, redirect: "if_required" });
    }
    if (result.error) {
      setError(result.error.message ?? said.cardNotUsed);
      setBusy(false);
      return;
    }
    if (!(await tellServer())) {
      setError(said.notConfirmed);
      setBusy(false);
    }
  }

  /** The bank wants the contributor's approval: finished on the same payment, never a new one. */
  async function finishBankStep() {
    if (!stripe) return;
    setBusy(true);
    setError(null);
    const result = await stripe.handleNextAction({ clientSecret });
    if (result.error) setError(result.error.message ?? said.bankNotApproved);
    setBankStep(false);
    await tellServer();
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit}>
      {bankStep ? (
        <>
          <p className="text-sm">{said.bankWants}</p>
          <button type="button" onClick={finishBankStep} disabled={!stripe || busy} className="mt-4 w-full rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50">
            {busy ? said.oneMoment : said.toBank}
          </button>
        </>
      ) : (
        <>
          {/* Cards only. Stripe's "Link" extras cannot be held and charged later. */}
          {/* (A card that is changed after it was read: the line goes where the form says so, and the next press reads the card again either way.) */}
          <PaymentElement options={{ wallets: { link: "never" } }} onChange={() => (read ? setRead(null) : undefined)} />
          {read && (
            <p className="mt-4 text-sm" data-tip-on-card>
              {read}
            </p>
          )}
          <button type="submit" disabled={!stripe || busy} className="mt-4 w-full rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50">
            {busy ? said.oneMoment : byCard && !read ? said.seeFee : button}
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
    </form>
  );
}

/**
 * For a page that has no card form to show (the payment is not waiting for a card): asks the
 * server once what became of the payment, and offers to ask again. A hold the app has not heard
 * of yet, and a cancellation that is not confirmed yet, are found this way.
 */
export function PaymentCheck({ contributionId, paymentId, said }: { contributionId: string; paymentId: string; said: PaymentCheckSaid }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function check() {
    setBusy(true);
    await askServer(contributionId, paymentId);
    router.refresh();
    setBusy(false);
  }
  useEffect(() => {
    // Once, when the page is opened: asked quietly, and the page is drawn again from what the server then knows.
    void askServer(contributionId, paymentId).then(() => router.refresh());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contributionId, paymentId]);
  return (
    <button type="button" onClick={check} disabled={busy} className="mt-3 rounded border border-neutral-500 px-3 py-1.5 text-sm disabled:opacity-50">
      {busy ? said.checking : said.checkAgain}
    </button>
  );
}
