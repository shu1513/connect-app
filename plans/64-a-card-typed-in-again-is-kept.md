# Plan 64: a card typed in again is kept for the call

**Status:** built on 30 November 2026 by the builder, from the founder's wish of that day:
"build the proper fix, carefully, without overengineering". The check scripts passed on the
first build. After Astra's review three points were taken (see the end); the check scripts were
not run again after those (only the type check, the lint and the unit tests, which pass).

## For the founder

**What went wrong.** An example. Cory books a paid call with Hana and saves his card. When the
app tries to hold the $40 on that card, his bank wants Cory to approve it himself. So the call's
page asks him to type the card again and press "Hold $40.00 and confirm the call". He does, and
the money is held.

Until now that typed card was used once and not kept. In the last minutes of the call Cory
pressed "Add time" and was refused: "Time cannot be added to this call, because the card that
paid for it was not saved. The call ends as booked."

**What happens now.** The card Cory types in at that step is kept for this call, the same way
the card he saved when he asked for the call is kept. "Add time" works with it like on any other
call: the price of the extra minutes is held on that same card before Hana is asked.

If Cory's bank wants him to approve the extra amount too, that cannot be done in the middle of a
call. He is then told, as before: "Your card could not be used for the extra time (the bank said
no, or wants you to approve it, which cannot be done during a call). Nothing was added and
nothing is held." This part was already built and is unchanged.

**What stays as it was.**

- The typed card is removed from Stripe when the call is over (about 2 minutes after its end),
  or when the call is cancelled. This is the same rule, and the same clean-up, as for a saved
  card. The card Cory saved when he asked for the call is removed at that same moment.
- Nothing is charged differently. The amounts, the fee and the moment of charging are the same.
- The card's number never reaches Connect. It is typed into Stripe's form and stays with Stripe.
- No new screen.

**What Cory sees that is new.** Two lines at the step where he types the card:

1. One new point of ours, the last in the list above the card form, on the website and in the
   app:

   > The card you enter here is kept for this call only: if you ask for more time during the
   > call, the price of that time is held on it. The card is removed once the call is over.

2. A line of Stripe's own, inside Stripe's card form, which Stripe shows whenever a card is
   kept: "By providing your card information, you allow Connect to charge your card for future
   payments in accordance with their terms." The membership's card form already shows it.

And, for a moment only: if Cory opens the call's page while the app is still trying his saved
card, he reads "Your saved card is being tried first. If it cannot be held, you can enter a card
here in a moment." in place of the card form. The website's page asks again by itself every few
seconds; in the app he presses the button again. The form comes as soon as the try is over.

**The words Cory agreed to did not change.** The box he ticked when he asked for the call
already says that Connect may save his card for this booking only, that more time is held "on
the same card", and that "the card is removed once the call is over". The new point says the
same thing again about the card he types in later. It is noted for the lawyer
(`docs/for-the-lawyer.md`, section 36), because it is a new place where a card is kept.

**One limit.** A booking made under the oldest words ("the card is removed as soon as the money
is held") is treated as its customer was told: its typed card is not kept, and the new point is
not shown. Only test bookings carry those words.

## The other places with a "type the card again" step

I looked at them only to see whether they have the same gap. None has.

- **Paying a membership month by hand, and "Resume":** the card typed there was already kept for
  the months that follow (`payNow` in `src/lib/membership/charge.ts`).
- **A monthly contribution paid by hand:** already kept (`src/lib/contributions/start.ts`).
- **A contribution made once, and a tip:** the card is used once and deliberately not kept.
  Nothing later needs it.

## What was changed

1. **The step that hands out the card form** (`startHold` in `src/lib/payments/hold.ts`, used by
   the website and by the phone app's door). Before the form is handed out, Stripe is told to
   keep the card that pays this hold, for this customer, for later use without them being there
   (`keepTypedCard`). It is the mark a membership's payment already carries. Only for a call's
   own payment, and only when the booking's words say the card is kept until the call is over
   (`cardKeptForTheCall` in `src/lib/booking/rules.ts`).
2. **First the saved card's try, then the card form** (`byHandStepOf` in the same file). Stripe
   refuses a try in the background on a hold that carries that mark. So the order is fixed: no
   card form is handed out while the booking's saved card is still to be tried or is being
   tried (`CardTriedFirstError`, the sentence `CALL_WORDS.payCardTriedFirst`). The try itself
   is unchanged. The website's pay panel asks again by itself
   (`src/app/calls/[id]/pay-panel.tsx`); the app shows the sentence and the button stays.
3. **Writing the card down** (`applyHeld` in the same file, `keepTypedCardForCall` in
   `src/lib/membership/cards.ts`). When the hold is written down, the typed card is written on
   the booking (`bookings.stripe_payment_method_id`, the place a booking's saved card is
   written) and remembered as a booking's card for good (`booking_cards`), so a membership or a
   contribution can never take it. This happens even when the hold itself comes too late to
   count. The same is done when a hold is let go (`keptCardOf` and `applyReleased` in
   `src/lib/payments/actions.ts`, and the helper's own finish in `src/lib/payments/jobs.ts`):
   a card the bank approved a moment before a host cancelled is written down too. So a card
   Stripe keeps is always removed.
4. **Removing it** (`removeSavedCards` in `src/lib/booking/jobs.ts`). The clean-up now removes
   both cards a booking can have: the one saved when the call was asked for, and the typed one.
   When it runs is unchanged.
5. **"Add time"** (`savedCardOf` in `src/lib/extend/extend.ts`): no change in what it does. It
   already used the card that holds the call's money whenever Stripe keeps it for the customer.
   Only its notes were brought up to date.
6. **The new point** (`CARD_KEPT_RULE` and `payPoints` in `src/lib/call-page/words.ts`), decided
   once for the website and the app (`cardKept` in `src/lib/call-page/gather.ts`, handed on by
   `src/app/calls/[id]/page.tsx` and `src/lib/app-door/calls.ts`). The app draws the points the
   server sends, so a copy that is already installed shows it too.

No change to the database's shape. No change in the phone app's own files.

## How it is checked

- **Unit tests:** the new point is the last one when the card is kept, and is absent otherwise
  (`src/lib/call-page/words.test.ts`).
- **`scripts/extend-check.ts`, journey 9** (with Stripe's test mode), as the iPhone walk went:
  the card saved with the request cannot be held. While that try is still to come, no card form
  is handed out. After it, the customer pays by hand with another card. Stripe keeps both cards
  and the typed one is written on the booking. More time is asked for: its price is held on the
  typed card, not the first one, and the host says yes. During the call the helper leaves both
  cards alone. After the call both are removed from Stripe, and both stay remembered as a
  booking's. The second half of journey 9 (a booking under the oldest words still cannot add
  time) is unchanged.
- **`scripts/booking-check.ts`:** one journey made its hold through the pay step before the
  saved card was tried. It now also checks that no card form is handed out at that moment.
- **To try by hand:** Stripe's test card 4000 0027 6000 3184 always asks for approval. Book a
  paid call with it, approve the hold by hand on the call's page, and press "Add time" in the
  last 2 minutes. The request should now be refused with the "bank wants you to approve"
  sentence, not with "the card was not saved". With a card that needs no approval for later
  payments, typed in at the pay step, the time should be added.

## The builder's choices (unconfirmed)

- **The new point and its words.** You asked for no new screens; this is one sentence on an
  existing step. I added it because Stripe's own line appears there anyway, and a person should
  read in our words what is kept and for how long.
- **Both cards stay until the call is over.** The card saved at the request is not removed the
  moment a typed card replaces it. One clean-up, one moment, as the ticked box says.
- **"Add time" uses the card that holds the call's money**, which after a by-hand payment is
  the typed card, not the first one. That is what "on the same card" in the ticked box means.
- **The oldest words keep their rule** (see "One limit" above).
- **If Stripe cannot be told to keep the card, no card form is handed out.** The customer reads
  "Payment could not be started. Please try again." rather than paying with a card that would
  silently not be kept.

- **While a host cannot be paid, the customer cannot pay by hand either.** The app does not try
  a saved card while the host's payout account is not ready, and the card form now waits for
  that try. Before, the customer could pay by hand meanwhile. If the host does not sort it out,
  the booking is cancelled for free at the cut-off, as before.

## After Astra's review (30 November 2026)

All three points taken.

- **A card form opened before the saved card's try could lose the mark.** The first build let
  the try take the mark off and put it back afterwards; a form that was already open could
  confirm in between, and the card was then not kept. Now the order is fixed instead: no card
  form before the try is over (point 2 of "What was changed"). The taking off and putting back
  are gone, and the try's request to Stripe is what it was before this plan.
- **A host's cancellation could leave a typed card with Stripe for good.** When the bank had
  approved the hold and our record had not heard of it yet, the hold was let go without its
  card being written down. Letting a hold go now writes the card down too (point 3).
- **Journey 9 did not walk the real case.** It now starts with a saved card that cannot be
  held and uses two different cards, and the check of the clean-up no longer passes when the
  card's line is missing.

## What is left

- The check scripts were not run again after the review's fixes. `extend-check` and
  `booking-check` first.
- Not looked at on a phone.
