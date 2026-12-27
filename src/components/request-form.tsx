"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { makeRequest, type RequestAsked } from "@/app/h/[handle]/book/actions";
import { makeNowRequest, type NowAsked } from "@/app/h/[handle]/now/actions";
import { markAskedHere } from "@/lib/call-page/straight-in";
import { usePageLanguage } from "@/components/page-language";
import { warm } from "@/components/warm-ui";
import type { CardShown } from "@/lib/booking/saved-card-rules";
import type { Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { stripeLocaleOf } from "@/lib/payments/stripe-language";

type Words = {
  /** The line over the box for a message to the host, or null where no message is asked for (a time out of a proposal: plans/131). */
  note: string | null;
  noteMax: number;
  button: string;
  idLine: string | null;
  /** `expired`: a whole sentence with a blank for the card's name, "{card} (expired)". */
  card: { title: string; savedLine: string; change: string; useNew: string; expired: string; full: string; yourCards: string };
  /** What the form says while it sends, and when a press did not go through, in the reader's language (`formWords` in book-words.ts). */
  form: { sending: string; unsure: string; wentWrong: string; checkCard: string; cardNotSaved: string; cardNotConfirmed: string; bankNotConfirmed: string };
  termsTitle: string;
  /** What stands under "Card terms" for a card typed now, and for each saved card by its id. */
  termsNew: string;
  termsFor: Record<string, string>;
};
type Props = {
  /** The time, and what the box showed of the host's price and rules: sent back with the request. Null for a call now. */
  asked: Omit<RequestAsked, "note" | "requestKey" | "savedCardId"> | null;
  /**
   * A call now, in place of a time (plans/151-call-now-starts-at-accept.md, part 5): what the box under "Available
   * now" showed. A refusal that ends the request at its card (a prepaid card, say) is then said here, in the box,
   * and the person stays where they are.
   */
  now?: Omit<NowAsked, "requestKey" | "savedCardId">;
  /** Saved cards that cannot be chosen here, and the words beside them (a prepaid card cannot pay for a call now). */
  notHere?: { ids: string[]; words: string };
  paid: boolean;
  cards: CardShown[];
  /** The list is full: no new card is typed. */
  full: boolean;
  publishableKey: string | null;
  words: Words;
  /**
   * "Full details": one fold right above the button, with the points that are not in view and, inside it, the card
   * terms under their own small title (the founder, 21 December 2026). Without it (a call now) "Card terms" is a
   * fold of its own, as before.
   */
  details?: { title: string; points: ReactNode };
  /**
   * Where to go once the request has reached the host, in place of the request's own page ("Next call with …"
   * after a call leads on to the stars: plans/157-next-call-first.md). Written by the server, never read from the
   * address. A request that still waits for its card, or has ended, goes to its own page as ever.
   */
  sentTo?: string;
};

const NEW = "new";

// Stripe's own script is loaded once, and only for someone who types a card. It is told the page's language
// (plans/171, piece 2h), so its card field and the bank's check speak it; for English it is told nothing, as before.
// (Once for each language: a person can change theirs without the page being loaded anew.)
const stripeOnce = new Map<string, Promise<Stripe | null>>();
function stripeFor(key: string, language: Language): Promise<Stripe | null> {
  const locale = stripeLocaleOf(language);
  const kept = stripeOnce.get(`${locale ?? ""} ${key}`);
  if (kept) return kept;
  const loading = loadStripe(key, locale ? { locale } : undefined);
  stripeOnce.set(`${locale ?? ""} ${key}`, loading);
  return loading;
}

/**
 * The form of the request box (request-box.tsx): the message, the card, and the one button. One press makes the
 * request and sends it: with a saved card or for a free call in one step; with a card typed now, the card is
 * saved at Stripe in between (the bank may ask the person to approve it), and the server then asks Stripe itself
 * whether it was. Nothing the browser says about a card is trusted.
 */
export function RequestForm({ asked, now, notHere, paid, cards, full, publishableKey, words, sentTo, details }: Props) {
  const router = useRouter();
  const language = usePageLanguage();
  const usable = cards.filter((card) => !card.expired && !notHere?.ids.includes(card.id));
  // Every place for a card is taken, and none of the cards can be used here: nothing can be sent until one is removed.
  const stuck = paid && full && usable.length === 0;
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
  const typed = paid && choice === NEW && !stuck;
  const chosen = cards.find((card) => card.id === choice) ?? null;
  // The page after sending: the request's own, or `sentTo` once the server has said that the request reached the host.
  const pageAfter: PageAfter = (bookingId, reachedHost) => (sentTo && reachedHost ? sentTo : `/bookings/${bookingId}`);

  const send = (savedCardId: string | null): Promise<Answer> => {
    return (now ? makeNowRequest({ ...now, requestKey, savedCardId }) : makeRequest({ ...asked!, note, requestKey, savedCardId })).then(
      (answer) => {
        // (A call now: this is the tab he asked in, the one that turns into this call when she accepts. plans/151, part 2.)
        if (now && answer.ok) markAskedHere(answer.bookingId);
        if (!answer.ok && !answer.unsure) setRequestKey(crypto.randomUUID());
        return answer;
      },
      () => ({ ok: false as const, message: words.form.unsure, unsure: true }),
    );
  };
  // Asks the server how the request stands once Stripe has the card (the server asks Stripe itself). For a call
  // now, a request that ended at its card is said in the box, and the next press is a new try.
  const finish = async (bookingId: string): Promise<{ to: string } | { error: string }> => {
    const response = await fetch(`/api/bookings/${bookingId}/card-saved`, { method: "POST" }).catch(() => null);
    const body = response ? await response.json().catch(() => ({})) : {};
    const page = pageAfter(bookingId, body.stage === "waiting" || body.stage === "accepted");
    if (response?.ok && body.stage !== "card") {
      if (!now || typeof body.ended !== "string") return { to: page };
      setRequestKey(crypto.randomUUID());
      // The card that was typed may have joined the person's cards all the same (a prepaid card does): the box
      // reads them again, so the next try shows the list as it now is, and whether a place is still free.
      router.refresh();
      return { error: body.ended };
    }
    return { error: typeof body.error === "string" ? body.error : words.form.cardNotConfirmed };
  };

  const fields = (
    <>
      {words.note !== null && (
        <label className="mt-3 block">
          {words.note}
          <textarea name="note" rows={2} maxLength={words.noteMax} value={note} onChange={(event) => write(event.target.value)} dir="auto" className={`${warm.input} mt-1`} />
        </label>
      )}
      {paid && (
        <fieldset className="mt-4" data-card>
          <legend className="font-medium">{words.card.title}</legend>
          {chosen && !listOpen && !stuck ? (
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
                {cards.map((card) => {
                  const off = card.expired || Boolean(notHere?.ids.includes(card.id));
                  return (
                    <label key={card.id} className={`flex min-h-11 items-center gap-2${off ? " opacity-60" : ""}`}>
                      <input type="radio" name="card" checked={choice === card.id} disabled={off} onChange={() => choose(card.id)} />
                      <span>
                        {/* (What stands in brackets after a card a call now cannot use is the box's of "Call now": plans/171, piece 2j.) */}
                        {card.expired ? say(words.card.expired, { card: card.label }, language) : off ? `${card.label} (${notHere!.words})` : card.label}
                      </span>
                    </label>
                  );
                })}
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
  const terms = typed ? words.termsNew : (words.termsFor[choice] ?? words.termsNew);
  const after = (
    <>
      {details && (details.points || paid) ? (
        <details className="mt-1" data-full-details>
          <summary className="cursor-pointer py-3 underline underline-offset-2">{details.title}</summary>
          {details.points}
          {paid && (
            <div className="mt-3" data-card-terms>
              <p className="font-medium">{words.termsTitle}</p>
              <p className="mt-1 text-sm opacity-70">{terms}</p>
            </div>
          )}
        </details>
      ) : (
        paid && (
          <details className="mt-3" data-card-terms>
            <summary className="cursor-pointer underline underline-offset-2">{words.termsTitle}</summary>
            <p className="mt-2 text-sm opacity-70">{terms}</p>
          </details>
        )
      )}
      {words.idLine && <p className="mt-3 text-sm opacity-70">{words.idLine}</p>}
    </>
  );

  if (typed && publishableKey) {
    return (
      // Cards only, and no request exists yet: Stripe's field is drawn for "a card to be saved", and the request's own card step is made at the press.
      <Elements stripe={stripeFor(publishableKey, language)} options={{ mode: "setup", currency: asked?.seenCurrency ?? now?.seenCurrency ?? "usd", allowedPaymentMethodTypes: ["card"] }}>
        <WithTypedCard send={send} finish={finish} pageAfter={pageAfter} fields={fields} after={after} button={words.button} savedLine={words.card.savedLine} form={words.form} />
      </Elements>
    );
  }
  // (Another card is another form: a refusal said about the card before does not stay under the one chosen now.)
  return <WithNothingTyped key={choice} send={() => send(paid ? choice : null)} finish={finish} pageAfter={pageAfter} again={() => setRequestKey(crypto.randomUUID())} publishableKey={publishableKey} fields={fields} after={after} button={words.button} off={stuck} form={words.form} />;
}

type Answer = Awaited<ReturnType<typeof makeNowRequest>>;
type Finish = (bookingId: string) => Promise<{ to: string } | { error: string }>;
type PageAfter = (bookingId: string, reachedHost: boolean) => string;
/** Whether the server said that the request reached the host (a booked request's answer carries it; a call now's does not). */
const reached = (answer: object) => "sent" in answer && answer.sent === true;

function Send({ busy, error, button, off, sending }: { busy: boolean; error: string | null; button: string; off?: boolean; sending: string }) {
  return (
    <>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy || off} className={`${warm.button} mt-4 w-full disabled:opacity-50`} data-request-send>
        {busy ? sending : button}
      </button>
    </>
  );
}

/**
 * A saved card, or a free call: one step. For a call now the bank is asked about the saved card at that press
 * (plans/151, part 5), and may want the person to approve it: its own window then opens here, by Stripe's script.
 */
function WithNothingTyped({ send, finish, pageAfter, again, publishableKey, fields, after, button, off, form }: { send: () => Promise<Answer>; finish: Finish; pageAfter: PageAfter; again: () => void; publishableKey: string | null; fields: React.ReactNode; after: React.ReactNode; button: string; off: boolean; form: Words["form"] }) {
  const router = useRouter();
  const language = usePageLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const stop = (message: string) => {
      setError(message);
      setBusy(false);
    };
    try {
      const answer = await send();
      if (!answer.ok) return stop(answer.message);
      // (A request that still waits for a card, which this press did not expect, shows its card field on its own page.)
      if (!answer.ok || !answer.approve || !answer.clientSecret || !publishableKey) return router.push(pageAfter(answer.bookingId, reached(answer)));
      const stripe = await stripeFor(publishableKey, language);
      const approved = await stripe?.handleNextAction({ clientSecret: answer.clientSecret });
      // Not approved: that check is over at the bank. The next press is a new try (it takes the place of this one),
      // with this card again or with another.
      if (!stripe || approved?.error) {
        again();
        return stop(approved?.error?.message ?? form.bankNotConfirmed);
      }
      const done = await finish(answer.bookingId);
      if ("error" in done) return stop(done.error);
      router.push(done.to);
    } catch {
      stop(form.wentWrong);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      {fields}
      {after}
      <Send busy={busy} error={error} button={button} off={off} sending={form.sending} />
    </form>
  );
}

/** A card typed now: checked by Stripe's field, then the request is made, then the card is saved for it. */
function WithTypedCard({ send, finish, pageAfter, fields, after, button, savedLine, form }: { send: (savedCardId: null) => Promise<Answer>; finish: Finish; pageAfter: PageAfter; fields: React.ReactNode; after: React.ReactNode; button: string; savedLine: string; form: Words["form"] }) {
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
      if (typedWell.error) return stop(typedWell.error.message ?? form.checkCard);
      const answer = await send(null);
      if (!answer.ok) return stop(answer.message);
      const page = `/bookings/${answer.bookingId}`;
      // No card is asked for after all (the request was sent already, or has ended): its page says how it stands.
      if (!answer.clientSecret) return router.push(pageAfter(answer.bookingId, reached(answer)));
      // A second press after a card was saved (the answer got lost, say) saves nothing twice.
      const before = await stripe.retrieveSetupIntent(answer.clientSecret);
      if (before.setupIntent?.status !== "succeeded") {
        const saved = await stripe.confirmSetup({ elements, clientSecret: answer.clientSecret, confirmParams: { return_url: `${window.location.origin}${page}` }, redirect: "if_required" });
        if (saved.error) return stop(saved.error.message ?? form.cardNotSaved);
      }
      // Whatever the browser thinks happened, the server asks Stripe for the truth, and only then sends the request.
      const done = await finish(answer.bookingId);
      if ("error" in done) return stop(done.error);
      router.push(done.to);
    } catch {
      // Stripe could not be reached, say: the button comes back, and a second press finds what the first one made.
      stop(form.wentWrong);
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
      <Send busy={busy} error={error} button={button} off={!stripe} sending={form.sending} />
    </form>
  );
}
