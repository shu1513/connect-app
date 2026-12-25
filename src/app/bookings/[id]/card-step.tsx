"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { usePageLanguage } from "@/components/page-language";
import { stripeLocaleOf } from "@/lib/payments/stripe-language";

/**
 * The customer saves a card for a paid request, in Stripe's own form.
 * Nothing is held or charged by this step. `button`: the words on its button, which say what
 * saving the card does (it sends the request; for a time the host kept, it books the call).
 */
export function CardStep({ bookingId, clientSecret, publishableKey, button, said }: { bookingId: string; clientSecret: string; publishableKey: string; button: string; /** Its three sentences in the reader's language (plans/171, piece 2i). */ said: CardStepSaid }) {
  // Stripe's form is told the page's language, as in the request box (plans/171, piece 2h); nothing for English, as before.
  const locale = stripeLocaleOf(usePageLanguage());
  const stripe = useMemo(() => loadStripe(publishableKey, locale ? { locale } : undefined), [publishableKey, locale]);
  return (
    <div className="mt-4 rounded bg-white p-4">
      <Elements stripe={stripe} options={{ clientSecret }}>
        <CardForm bookingId={bookingId} clientSecret={clientSecret} button={button} said={said} />
      </Elements>
    </div>
  );
}

type CardStepSaid = { notSaved: string; notConfirmed: string; saving: string };

function CardForm({ bookingId, clientSecret, button, said }: { bookingId: string; clientSecret: string; button: string; said: CardStepSaid }) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Whatever the browser thinks happened, the server asks Stripe for the truth.
  async function tellServer() {
    const response = await fetch(`/api/bookings/${bookingId}/card-saved`, { method: "POST" });
    const body = await response.json().catch(() => ({}));
    if (response.ok && body.stage !== "card") {
      router.refresh();
      return true;
    }
    return false;
  }

  // Coming back from the bank's own approval page: the card may already be saved.
  useEffect(() => {
    if (!stripe) return;
    let stop = false;
    stripe.retrieveSetupIntent(clientSecret).then(({ setupIntent }) => {
      if (!stop && setupIntent?.status === "succeeded") void tellServer();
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
    const result = await stripe.confirmSetup({ elements, confirmParams: { return_url: window.location.href }, redirect: "if_required" });
    if (result.error) {
      setError(result.error.message ?? said.notSaved);
      setBusy(false);
      return;
    }
    if (!(await tellServer())) {
      setError(said.notConfirmed);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      {/* Cards only. Stripe's "Link" extras cannot be held and charged later. */}
      <PaymentElement options={{ wallets: { link: "never" } }} />
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
      <button type="submit" disabled={!stripe || busy} className="mt-4 w-full rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50">
        {busy ? said.saving : button}
      </button>
    </form>
  );
}
