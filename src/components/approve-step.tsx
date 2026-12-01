"use client";

import type { Stripe } from "@stripe/stripe-js";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * In place of the card form, when the saved card only waits for the cardholder's approval at the bank
 * (plans/65-approve-with-the-saved-card.md). Sent by the server with its words; of the card, only what Stripe
 * calls it and the sentence that names its brand and last 4 digits.
 */
export type Approve = { paymentMethodId: string; words: string; button: string; otherCard: string; notApproved: string };

/**
 * The saved card only waits for its bank's approval: the customer approves on the same payment with that same card.
 * Stripe shows the bank's own step over the page. No card is typed, and no card number is shown. One piece for a
 * call's hold (src/app/calls/[id]/pay-panel.tsx) and for a membership's month
 * (src/app/h/[handle]/membership/card-form.tsx, plans/66-approve-the-membership-month.md).
 *
 * `held`: whatever the browser thinks happened, the server asks Stripe for the truth. True when the payment no
 * longer waits for a card; the page is then drawn again from what the server knows.
 *
 * `onNotApproved`: an approval did not go through, with what the bank said. True while approving is still
 * offered; false when the caller shows something else from here on (the card form, with that reason above it).
 */
export function ApproveStep({ stripe, clientSecret, approve, busyWords, notConfirmed, held, onOtherCard, onNotApproved }: { stripe: Promise<Stripe | null>; clientSecret: string; approve: Approve; busyWords: string; notConfirmed: string; held: () => Promise<boolean>; onOtherCard: () => void; onNotApproved: (message: string) => Promise<boolean> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onApprove() {
    setBusy(true);
    setError(null);
    const loaded = await stripe.catch(() => null);
    // The payment the server made, confirmed with the card the server named. Stripe asks the bank and shows its step.
    const result = loaded ? await loaded.confirmCardPayment(clientSecret, { payment_method: approve.paymentMethodId }).catch(() => null) : null;
    if (!result || result.error) {
      // Stripe may have the money on hold all the same (an answer that got lost, a second press): the server is asked.
      if (await held()) return router.refresh();
      const message = result?.error?.message ?? approve.notApproved;
      // If the card was refused outright, the caller shows the card form from here on, and this part is gone.
      if (!(await onNotApproved(message))) return;
      setError(message);
      setBusy(false);
      return;
    }
    if (await held()) {
      router.refresh();
    } else {
      setError(notConfirmed);
      setBusy(false);
    }
  }

  return (
    <div className="mt-4">
      <p className="text-sm">{approve.words}</p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
      <button type="button" onClick={onApprove} disabled={busy} className="mt-4 w-full rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50">
        {busy ? busyWords : approve.button}
      </button>
      <button type="button" onClick={onOtherCard} disabled={busy} className="mt-3 w-full text-sm underline disabled:opacity-50">
        {approve.otherCard}
      </button>
    </div>
  );
}
