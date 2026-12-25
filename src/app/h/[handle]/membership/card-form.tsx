"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ApproveStep, type Approve } from "@/components/approve-step";

type Props = {
  membershipId: string;
  monthId: string;
  clientSecret: string;
  publishableKey: string;
  button: string;
  /** "Use a different card" was pressed: the form is for a card typed in, also while an approval with the saved card was left unfinished. */
  otherCard?: boolean;
  /** The form's sentences in the reader's language, handed in by the page (./card-said.ts): this is drawn in the browser. */
  said: CardFormSaid;
};

/** What the card form says by itself: while it waits, when nothing could be confirmed, what a bank or a card answered where Stripe gives no sentence of its own, and the bank's own step. */
export type CardFormSaid = { oneMoment: string; notConfirmed: string; bankDidNotApprove: string; cardNotUsed: string; bankWantsApproval: string; toMyBank: string };
/** What the small button says that asks the server again. */
export type PaymentCheckSaid = { checking: string; checkAgain: string };

/**
 * Whatever the browser thinks happened, the server asks Stripe for the truth and the page is drawn
 * again from what the server then knows. Returns the month's state as the server recorded it.
 */
async function askServer(membershipId: string, monthId: string): Promise<{ status?: string; ended?: boolean; needsAction?: boolean } | null> {
  try {
    const response = await fetch(`/api/memberships/${membershipId}/sync`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ month: monthId }) });
    return response.ok ? await response.json().catch(() => null) : null;
  } catch {
    // The connection dropped. Nothing is known, and nothing is claimed: the callers say so and stay usable.
    return null;
  }
}

/**
 * The card form for a membership month: for joining, for resuming, and for "Pay now" after a
 * failed payment. Stripe's own form, on the month's one payment. That the amount is only held and
 * that the card is kept was set on the server when the payment was made; nothing here sets it.
 */
export function MembershipCardForm(props: Props) {
  const stripe = useMemo(() => loadStripe(props.publishableKey), [props.publishableKey]);
  return (
    <div className="mt-4 rounded bg-white p-4">
      <Elements stripe={stripe} options={{ clientSecret: props.clientSecret }}>
        <CardForm {...props} />
      </Elements>
    </div>
  );
}

/**
 * "Pay now" for a month that did not go through (plans/66-approve-the-membership-month.md). When the server says
 * that the membership's saved card only waits for its owner's approval at the bank (`approve`), that card is
 * approved with one button and no card is typed; "Use a different card" shows the card form, as before. Without
 * `approve` it is the card form.
 */
export function MembershipPayStep({ approve, ...props }: Props & { approve: Approve | null }) {
  const stripe = useMemo(() => loadStripe(props.publishableKey), [props.publishableKey]);
  const router = useRouter();
  const [otherCard, setOtherCard] = useState(false);
  /** What the bank said to an approval that did not go through: shown above the card form when the server then no longer offers approving (the card was refused outright). */
  const [refused, setRefused] = useState<string | null>(null);

  if (approve && !otherCard) {
    return (
      <ApproveStep
        stripe={stripe}
        clientSecret={props.clientSecret}
        approve={approve}
        busyWords={props.said.oneMoment}
        notConfirmed={props.said.notConfirmed}
        held={async () => {
          const after = await askServer(props.membershipId, props.monthId);
          return Boolean(after && (after.status !== "to_pay" || after.ended));
        }}
        onOtherCard={() => setOtherCard(true)}
        onNotApproved={async (message) => {
          // The server has asked Stripe by now. The page is drawn again from what it knows: with this step if
          // approving is still offered, with the card form if the bank refused the card.
          setRefused(message);
          router.refresh();
          return true;
        }}
      />
    );
  }
  return (
    <>
      {!approve && refused && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {refused}
        </p>
      )}
      <MembershipCardForm {...props} otherCard={otherCard} />
    </>
  );
}

function CardForm({ membershipId, monthId, clientSecret, button, otherCard, said }: Props) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bankStep, setBankStep] = useState(false);

  /** Asks the server, then shows the page as the server now knows it. True when the payment is no longer waiting for a card. */
  async function tellServer(): Promise<boolean> {
    const after = await askServer(membershipId, monthId);
    router.refresh();
    return Boolean(after && (after.status !== "to_pay" || after.ended));
  }

  // Coming back from the bank's own approval page, or a reload: the payment may already have moved on.
  useEffect(() => {
    if (!stripe) return;
    let stop = false;
    stripe.retrievePaymentIntent(clientSecret).then(({ paymentIntent }) => {
      if (stop || !paymentIntent) return;
      // (An approval with the saved card that was left unfinished is not taken up again by someone who asked for the card form.)
      if (paymentIntent.status === "requires_action") setBankStep(!otherCard);
      else if (paymentIntent.status !== "requires_payment_method" && paymentIntent.status !== "requires_confirmation") void tellServer();
      else if (new URLSearchParams(window.location.search).get("redirect_status") === "failed") setError(said.bankDidNotApprove);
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
    const result = await stripe.confirmPayment({ elements, confirmParams: { return_url: window.location.href.split("?")[0] }, redirect: "if_required" });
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

  /** The bank wants the member's approval: finished on the same payment, never a new one. */
  async function finishBankStep() {
    if (!stripe) return;
    setBusy(true);
    setError(null);
    const result = await stripe.handleNextAction({ clientSecret });
    if (result.error) setError(result.error.message ?? said.bankDidNotApprove);
    setBankStep(false);
    await tellServer();
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit}>
      {bankStep ? (
        <>
          <p className="text-sm">{said.bankWantsApproval}</p>
          <button type="button" onClick={finishBankStep} disabled={!stripe || busy} className="mt-4 w-full rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50">
            {busy ? said.oneMoment : said.toMyBank}
          </button>
        </>
      ) : (
        <>
          {/* Cards only. Stripe's "Link" extras cannot be held and charged later. */}
          <PaymentElement options={{ wallets: { link: "never" } }} />
          <button type="submit" disabled={!stripe || busy} className="mt-4 w-full rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50">
            {busy ? said.oneMoment : button}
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
 * of yet is found this way.
 */
export function PaymentCheck({ membershipId, monthId, said }: { membershipId: string; monthId: string; said: PaymentCheckSaid }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function check() {
    setBusy(true);
    await askServer(membershipId, monthId);
    router.refresh();
    setBusy(false);
  }
  useEffect(() => {
    // Once, when the page is opened: asked quietly, and the page is drawn again from what the server then knows.
    void askServer(membershipId, monthId).then(() => router.refresh());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [membershipId, monthId]);
  return (
    <button type="button" onClick={check} disabled={busy} className="mt-3 rounded border border-neutral-500 px-3 py-1.5 text-sm disabled:opacity-50">
      {busy ? said.checking : said.checkAgain}
    </button>
  );
}
