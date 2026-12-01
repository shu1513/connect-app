# Plan 64: a card typed in again is kept for the call

**Status:** built on 30 November 2026, in one change, by the builder, from the founder's wish
of that day: "build the proper fix, carefully, without overengineering". Not yet tried against
Stripe: the check scripts and the test website were not run for this change (only the type
check, the lint and the unit tests of the website, and the type check of the app, which pass).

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
2. **The try with the saved card** (`confirmWithSavedCard`). Stripe refuses a try in the
   background while a hold carries that mark, so the try takes the mark off, as a membership's
   try does. If the try does not hold the money, the mark is put back at once
   (`placeHoldWithSavedCard`), so a card form that was already open keeps the card too.
3. **Writing the card down** (`applyHeld` and `keepCardForCall`, same file). When the hold is
   written down, the typed card is written on the booking (`bookings.stripe_payment_method_id`,
   the place a booking's saved card is written) and remembered as a booking's card for good
   (`booking_cards`), so a membership or a contribution can never take it. This happens even
   when the hold itself comes too late to count, so the card is always removed.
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
- **`scripts/extend-check.ts`, journey 9** (with Stripe's test mode; written, not yet run): a
  call paid by hand. The hold handed to the card form tells Stripe to keep the card. After the
  money is held, Stripe keeps the card for the customer and it is written on the booking. More
  time is asked for: its price is held on that same card and the host can say yes. During the
  call the helper leaves the card alone. After the call the card is removed from Stripe. The
  second half of journey 9 (a booking under the oldest words still cannot add time) is
  unchanged.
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

## What is left

- The check scripts were not run. `extend-check` should be run first. Other scripts pay test
  calls by hand too (`booking-check`, `payments-check`, `tip-check`, `membership-check` and
  more); their test cards are now kept and then removed by the helper, which should not change
  what they check, but it is not proven.
- One rare case is not covered: the try with the saved card ends without an answer from Stripe
  (a timeout), the helper later finds that it failed, and the customer pays in a card form that
  was opened before that try. The mark is then missing, the card is not kept, and "Add time" is
  refused with the old sentence. A form opened after the failed try is fine.
- Not looked at on a phone.
