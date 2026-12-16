"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { makeRequest, type RequestAsked } from "@/app/h/[handle]/book/actions";
import { warm } from "@/components/warm-ui";
import type { CardShown } from "@/lib/booking/saved-card-rules";

type Words = {
  /** The line over the box for a message to the host, or null where no message is asked for (a time out of a proposal: plans/131). */
  note: string | null;
  noteMax: number;
  button: string;
  idLine: string | null;
  card: { title: string; savedLine: string; change: string; useNew: string; expired: string; full: string; yourCards: string };
  termsTitle: string;
  /** What stands under "Card terms" for a card typed now, and for each saved card by its id. */
  termsNew: string;
  termsFor: Record<string, string>;
};
type Props = {
  /** The time, and what the box showed of the host's price and rules: sent back with the request. */
  asked: Omit<RequestAsked, "note" | "requestKey" | "savedCardId">;
  paid: boolean;
  cards: CardShown[];
  /** The list is full: no new card is typed. */
  full: boolean;
  publishableKey: string | null;
  words: Words;
};

const NEW = "new";
const UNSURE = "Something went wrong, and we could not tell whether your request was sent. Please look at your home page for it before you try again.";

// Stripe's own script is loaded once, and only for someone who types a card.
let stripeOnce: Promise<Stripe | null> | null = null;
const stripeFor = (key: string) => (stripeOnce ??= loadStripe(key));

/**
 * The form of the request box (request-box.tsx): the message, the card, and the one button. One press makes the
 * request and sends it: with a saved card or for a free call in one step; with a card typed now, the card is
 * saved at Stripe in between (the bank may ask the person to approve it), and the server then asks Stripe itself
 * whether it was. Nothing the browser says about a card is trusted.
 */
export function RequestForm({ asked, paid, cards, full, publishableKey, words }: Props) {
  const usable = cards.filter((card) => !card.expired);
  const [choice, setChoice] = useState<string>(() => (paid ? (usable.find((card) => card.first)?.id ?? usable[0]?.id ?? NEW) : NEW));
  const [listOpen, setListOpen] = useState(false);
  const [note, setNote] = useState("");
  // One key for this form, whatever is pressed how often: a second press finds the request the first one made.
  // After a plain "no" (nothing was made) the next press is a new try with a new key.
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  // Another card is another try: a request that was begun with a card typed now is not gone on with for a saved one.
  const choose = (next: string) => {
    setChoice(next);
    setRequestKey(crypto.randomUUID());
  };
  // Another note is another try too: a request begun with the note as it was (its card refused, say) is not gone
  // on with, or the host would read the old note. The server finds a request by its key and takes nothing new.
  const write = (next: string) => {
    setNote(next);
    setRequestKey(crypto.randomUUID());
  };
  const typed = paid && choice === NEW;
  const chosen = cards.find((card) => card.id === choice) ?? null;

  const send = (savedCardId: string | null) =>
    makeRequest({ ...asked, note, requestKey, savedCardId }).then(
      (answer) => {
        if (!answer.ok && !answer.unsure) setRequestKey(crypto.randomUUID());
        return answer;
      },
      () => ({ ok: false as const, message: UNSURE, unsure: true }),
    );

  const fields = (
    <>
      {words.note !== null && (
        <label className="mt-3 block">
          {words.note}
          <textarea name="note" rows={2} maxLength={words.noteMax} value={note} onChange={(event) => write(event.target.value)} className={`${warm.input} mt-1`} />
        </label>
      )}
      {paid && (
        <fieldset className="mt-4" data-card>
          <legend className="font-medium">{words.card.title}</legend>
          {chosen && !listOpen ? (
            // A saved card: one line, nothing to type.
            <p className="flex min-h-11 flex-wrap items-center gap-x-2" data-card-chosen>
              <span>{chosen.label}</span>
              <span aria-hidden>·</span>
              <button type="button" className="min-h-11 underline underline-offset-2" onClick={() => setListOpen(true)} data-card-change>
                {words.card.change}
              </button>
            </p>
          ) : (
            cards.length > 0 && (
              <div data-card-list>
                {cards.map((card) => (
                  <label key={card.id} className={`flex min-h-11 items-center gap-2${card.expired ? " opacity-60" : ""}`}>
                    <input type="radio" name="card" checked={choice === card.id} disabled={card.expired} onChange={() => choose(card.id)} />
                    <span>
                      {card.label}
                      {card.expired ? ` (${words.card.expired})` : ""}
                    </span>
                  </label>
                ))}
                {full ? (
                  <p className="text-sm opacity-70">
                    {words.card.full}{" "}
                    <Link href="/account/cards" className="underline underline-offset-2">
                      {words.card.yourCards}
                    </Link>
                  </p>
                ) : (
                  <label className="flex min-h-11 items-center gap-2">
                    <input type="radio" name="card" checked={choice === NEW} onChange={() => choose(NEW)} data-card-new />
                    <span>{words.card.useNew}</span>
                  </label>
                )}
              </div>
            )
          )}
        </fieldset>
      )}
    </>
  );
  // What pressing the button allows, one press away and right above it. A fold of the browser's own: it opens without scripts.
  const after = (
    <>
      {paid && (
        <details className="mt-3" data-card-terms>
          <summary className="cursor-pointer underline underline-offset-2">{words.termsTitle}</summary>
          <p className="mt-2 text-sm opacity-70">{typed ? words.termsNew : (words.termsFor[choice] ?? words.termsNew)}</p>
        </details>
      )}
      {words.idLine && <p className="mt-3 text-sm opacity-70">{words.idLine}</p>}
    </>
  );

  if (typed && publishableKey) {
    return (
      // Cards only, and no request exists yet: Stripe's field is drawn for "a card to be saved", and the request's own card step is made at the press.
      <Elements stripe={stripeFor(publishableKey)} options={{ mode: "setup", currency: "usd", allowedPaymentMethodTypes: ["card"] }}>
        <WithTypedCard send={send} fields={fields} after={after} button={words.button} savedLine={words.card.savedLine} />
      </Elements>
    );
  }
  return <WithNothingTyped send={() => send(paid ? choice : null)} fields={fields} after={after} button={words.button} />;
}

type Answer = Awaited<ReturnType<typeof makeRequest>>;

function Send({ busy, error, button, off }: { busy: boolean; error: string | null; button: string; off?: boolean }) {
  return (
    <>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy || off} className={`${warm.button} mt-4 w-full disabled:opacity-50`} data-request-send>
        {busy ? "One moment…" : button}
      </button>
    </>
  );
}

/** A saved card, or a free call: one step. */
function WithNothingTyped({ send, fields, after, button }: { send: () => Promise<Answer>; fields: React.ReactNode; after: React.ReactNode; button: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const answer = await send();
    if (!answer.ok) {
      setError(answer.message);
      setBusy(false);
      return;
    }
    // (A request that still waits for a card, which this press did not expect, shows its card field on its own page.)
    router.push(`/bookings/${answer.bookingId}`);
  }

  return (
    <form onSubmit={onSubmit}>
      {fields}
      {after}
      <Send busy={busy} error={error} button={button} />
    </form>
  );
}

/** A card typed now: checked by Stripe's field, then the request is made, then the card is saved for it. */
function WithTypedCard({ send, fields, after, button, savedLine }: { send: (savedCardId: null) => Promise<Answer>; fields: React.ReactNode; after: React.ReactNode; button: string; savedLine: string }) {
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
    const stop = (message: string) => {
      setError(message);
      setBusy(false);
    };
    try {
      // First the card as typed: a missing digit is said by Stripe's field itself, before anything is made.
      const typedWell = await elements.submit();
      if (typedWell.error) return stop(typedWell.error.message ?? "Please check your card details.");
      const answer = await send(null);
      if (!answer.ok) return stop(answer.message);
      const page = `/bookings/${answer.bookingId}`;
      // No card is asked for after all (the request was sent already, or has ended): its page says how it stands.
      if (!answer.clientSecret) return router.push(page);
      // A second press after a card was saved (the answer got lost, say) saves nothing twice.
      const before = await stripe.retrieveSetupIntent(answer.clientSecret);
      if (before.setupIntent?.status !== "succeeded") {
        const saved = await stripe.confirmSetup({ elements, clientSecret: answer.clientSecret, confirmParams: { return_url: `${window.location.origin}${page}` }, redirect: "if_required" });
        if (saved.error) return stop(saved.error.message ?? "Your card could not be saved. Please try another card.");
      }
      // Whatever the browser thinks happened, the server asks Stripe for the truth, and only then sends the request.
      const response = await fetch(`/api/bookings/${answer.bookingId}/card-saved`, { method: "POST" }).catch(() => null);
      const body = response ? await response.json().catch(() => ({})) : {};
      if (response?.ok && body.stage !== "card") return router.push(page);
      stop(typeof body.error === "string" ? body.error : "Your card could not be confirmed yet. Please try again in a moment.");
    } catch {
      // Stripe could not be reached, say: the button comes back, and a second press finds what the first one made.
      stop("Something went wrong on the way. Please try again.");
    }
  }

  return (
    <form onSubmit={onSubmit}>
      {fields}
      <div className="mt-2" data-card-field>
        {/* Cards only. Stripe's "Link" extras cannot be held and charged later. The card's fields stand open, all on this
            screen (number, expiry, security code, postal code): with one way to pay there is nothing to choose first. */}
        <PaymentElement options={{ layout: { type: "tabs", defaultCollapsed: false }, wallets: { link: "never" } }} />
      </div>
      <p className="mt-2 text-sm opacity-70" data-card-saved-line>
        {savedLine}
      </p>
      {after}
      <Send busy={busy} error={error} button={button} off={!stripe} />
    </form>
  );
}
