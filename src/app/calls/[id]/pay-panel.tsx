"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApproveStep, type Approve } from "@/components/approve-step";
import { LocalTime } from "@/components/local-time";
import { usePageLanguage } from "@/components/page-language";
import { stripeLocaleOf } from "@/lib/payments/stripe-language";

/** A piece of a sentence: plain words, words to stress, or a moment, shown in the reader's own time (src/lib/booking/book-words.ts). */
type Part = string | { bold: string } | { time: string };

/**
 * The words are handed in by the page, in the reader's language: this file runs in the browser, and the sentences
 * are kept in one place for the website and the phone app (src/lib/home/call-words.ts, src/lib/call-page/words.ts).
 */
type Props = {
  callId: string;
  title: string;
  /** What it costs, that it is only held, what is paid for, and the cancelling rule. */
  points: Part[][];
  /** "Hold $13.33 and confirm the call" */
  button: string;
  busyWords: string;
  notHeld: string;
  notConfirmed: string;
  notStarted: string;
  /** While the card form is asked for, and when the server cannot be reached. */
  loading: string;
  unreachable: string;
};

/** Whatever the browser thinks happened, the server asks Stripe for the truth. True when the money is held. */
async function heldSaysServer(callId: string): Promise<boolean> {
  try {
    const response = await fetch(`/api/calls/${callId}/payment/sync`, { method: "POST" });
    const body = await response.json().catch(() => ({}));
    return response.ok && body.status === "held";
  } catch {
    return false;
  }
}

/**
 * The customer's confirm-and-pay step. The card is entered in Stripe's own form; or, when the saved card only
 * needs its bank's approval, that card is approved with one button and no card is typed.
 */
export function PayPanel(props: Props) {
  const [setup, setSetup] = useState<{ stripe: Promise<Stripe | null>; clientSecret: string; approve: Approve | null } | null>(null);
  /** "Use a different card" was pressed: the card form, as before. */
  const [otherCard, setOtherCard] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The saved card is being tried first: the server's sentence, while this panel asks again by itself. */
  const [waiting, setWaiting] = useState<string | null>(null);
  const router = useRouter();
  // Stripe's form is told the page's language, as in the request box (plans/171, piece 2h); nothing for English, as before.
  const locale = stripeLocaleOf(usePageLanguage());

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        for (;;) {
          const response = await fetch(`/api/calls/${props.callId}/payment/start`, { method: "POST" });
          const body = await response.json();
          if (cancelled) return;
          if (!body.wait) {
            setWaiting(null);
            if (!response.ok) return setError(body.error ?? props.notStarted);
            if (body.alreadyHeld) return router.refresh();
            return setSetup({ stripe: loadStripe(body.publishableKey, locale ? { locale } : undefined), clientSecret: body.clientSecret, approve: body.approve ?? null });
          }
          // No card form before the saved card's own try is over (plans/64). Asked again in a few seconds.
          setWaiting(body.error ?? null);
          await new Promise((resolve) => setTimeout(resolve, 3000));
          if (cancelled) return;
        }
      } catch {
        if (!cancelled) setError(props.unreachable);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [props.callId, props.notStarted, props.unreachable, router]);

  /**
   * An approval did not go through. The server is asked anew what it offers: a card its bank refused outright is
   * no longer offered for approval, and the card form is shown with the reason above it. True while approving
   * is still offered (the bank's step was closed, say).
   */
  async function afterNotApproved(message: string): Promise<boolean> {
    try {
      const response = await fetch(`/api/calls/${props.callId}/payment/start`, { method: "POST" });
      const body = await response.json();
      // The money is held after all (the bank approved, and the answer got lost): the page moves on.
      if (response.ok && body.alreadyHeld) {
        router.refresh();
        return false;
      }
      if (!response.ok || body.wait || !body.clientSecret || body.approve) return true;
      setError(message);
      setSetup((before) => (before ? { ...before, clientSecret: body.clientSecret, approve: null } : before));
      return false;
    } catch {
      return true;
    }
  }

  return (
    <section className="mt-6 max-w-xl rounded border border-neutral-400 p-4">
      <h2 className="text-lg font-semibold">{props.title}</h2>
      <ul className="mt-2 list-disc space-y-1 ps-5 text-sm">
        {props.points.map((point, index) => (
          <li key={index}>{point.map((part, at) => (typeof part === "string" ? part : "bold" in part ? <strong key={at}>{part.bold}</strong> : <LocalTime key={at} iso={part.time} />))}</li>
        ))}
      </ul>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}

      {setup?.approve && !otherCard ? (
        <ApproveStep held={() => heldSaysServer(props.callId)} stripe={setup.stripe} clientSecret={setup.clientSecret} approve={setup.approve} busyWords={props.busyWords} notConfirmed={props.notConfirmed} onOtherCard={() => setOtherCard(true)} onNotApproved={afterNotApproved} />
      ) : setup ? (
        <div className="mt-4 rounded bg-white p-4">
          <Elements stripe={setup.stripe} options={{ clientSecret: setup.clientSecret }}>
            <PayForm callId={props.callId} button={props.button} busyWords={props.busyWords} notHeld={props.notHeld} notConfirmed={props.notConfirmed} />
          </Elements>
        </div>
      ) : (
        !error && <p className="mt-4 text-sm opacity-70">{waiting ?? props.loading}</p>
      )}
    </section>
  );
}

function PayForm({ callId, button, busyWords, notHeld, notConfirmed }: { callId: string; button: string; busyWords: string; notHeld: string; notConfirmed: string }) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setError(null);

    const result = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: window.location.href },
      redirect: "if_required",
    });
    if (result.error) {
      setError(result.error.message ?? notHeld);
      setBusy(false);
      return;
    }

    // Whatever the browser thinks happened, the server asks Stripe for the truth.
    if (await heldSaysServer(callId)) {
      router.refresh();
    } else {
      setError(notConfirmed);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      {/* Cards only. Stripe's "Link" extras (pay by bank, Klarna) cannot be held and charged later. */}
      <PaymentElement options={{ wallets: { link: "never" } }} />
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={!stripe || busy}
        className="mt-4 w-full rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50"
      >
        {busy ? busyWords : button}
      </button>
    </form>
  );
}
