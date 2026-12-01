# Plan 65: approve with the saved card, without typing it again

**Status:** built on 30 November 2026 by the builder, from the founder's wish of that day: "Not
having to type the whole card again when paying by hand or resuming a membership." Built for a
call's hold, on the website and in the phone app. Not built for memberships (see "Memberships"
below). After Astra's review all its points were taken (see the end). The type check, the lint
and the unit tests pass. The check scripts were run once on the first build (`extend-check`
failed three lines, which the review explained); they were **not run again** after the fixes,
and nothing was looked at in a browser or on a phone.

## For the founder

**What was annoying.** An example. Cory books a paid call with Hana and saves his card. When the
app tries to hold the $40 on that card, his bank does not refuse it: it only wants Cory to
approve the hold himself. Until now the call's page then showed the whole card form, and Cory
typed the card number, the date and the code again, for a card we already have.

**What happens now.** In that case the call's page shows, in place of the card form:

> Your bank wants you to approve this hold yourself. Your saved card: Visa ending 3184.
>
> **Approve with your bank**
>
> Use a different card

Cory presses "Approve with your bank". His bank's own step comes up (a code by text message, or
a confirmation in his banking app). When he has approved, the $40 is held on the saved card and
the page moves on to the countdown, as after any hold.

"Use a different card" shows the card form as it was, and everything about it is as plan 64
left it: the card typed there is kept for this call and removed when the call is over.

If the bank's step is closed or fails, Cory reads why, and both choices stay: he can approve
again or use a different card.

**In the phone app** it is the same, with one difference. Cory first presses "Hold $40.00 and
confirm the call", as today. Only then does the app know that his saved card just needs
approving, and it shows the sentence and the two buttons in place of the card sheet.

**When the card form still comes, as before.**

- The bank refused the saved card outright (no money, card blocked, card expired).
- The booking has no saved card.
- Stripe no longer keeps the saved card.

**What stays as it was.**

- Nothing is offered while the app is still trying the saved card in the background. Cory reads
  "Your saved card is being tried first…" for a moment, as plan 64 built it.
- The saved card is kept until the call is over and then removed. No new card is kept anywhere.
- The amounts, the fee and the moment of charging are the same.
- Of the card, only the brand and the last 4 digits are shown. Stripe gives us these two. The
  number never reaches Connect.
- **The words Cory agreed to did not change**, so nothing was added for the lawyer.

**To try it by hand.** Use Stripe's test card 4000 0027 6000 3184, whose bank asks for approval
every time. (The card 4000 0025 0000 3155 will not show this step: it asks for approval only
when it is saved, and is then held in the background without a question.) Book a paid call with
it and let the host accept. Then open the call's page and look at:

1. The sentence names "Visa ending 3184", and no other part of the card.
2. "Approve with your bank" opens Stripe's test bank window. "Complete" there holds the money
   and the page moves on. "Fail" there shows a sentence, and both choices stay.
3. "Use a different card" shows the card form of before.
4. Load the page again: the same sentence and the two choices are there again.
5. Start "Approve with your bank", leave the bank's step unfinished, then "Use a different
   card" and pay with another card. In Stripe's dashboard there must be one hold for the call,
   on the other card.
6. All of these on an iPhone and on an Android phone, after pressing "Hold $40.00 and confirm
   the call". On the phones also: what the bank's step looks like, that closing it brings Cory
   back to the call's page with "You closed your bank's approval before the hold was placed.
   Nothing is held.", and, on the iPhone, that a bank which opens its own app or page brings
   him back to the call's page and not to the front page.

## Memberships

I looked at them, as asked. They are not the same small change, so nothing was built there.

- **"Pay now" for a month whose bank wants approval.** The same idea would work: the membership
  still has its saved card at that moment. But it is a second build of its own, in the
  membership's own pay step, its two pages, its card form, the app's membership screen and two
  check scripts. A monthly contribution paid by hand is a third place of the same kind. The rule
  that decides "only the bank's approval is missing" was written so that both can use it later
  (`onlyApprovalMissing`).
- **"Resume".** There is no saved card to approve with. When a membership is paused, its card is
  taken out of use and removed from Stripe once nothing needs it, and the member is told so:
  "you tick the box, enter a card, and a new month starts". Not typing a card on "Resume" would
  mean keeping the card of a paused membership. That is a new rule about how long a card is
  kept, with new words for the member and a point for the lawyer. It needs your decision first.

## What was changed

1. **The rule** (`onlyApprovalMissing` and `cardShown` in `src/lib/payments/rules.ts`, plain
   logic with its own tests). It reads what Stripe says of the hold. The saved card is offered
   for approval when Stripe's newest answer was "the cardholder must approve", when an approval
   with it was begun and not finished, or when such an approval was closed or failed. Only for
   the booking's own saved card, and only while Stripe still keeps it. A newer answer always
   decides: once the bank refuses the card outright, the offer ends.
2. **The pay step** (`startHold` and `cardToApprove` in `src/lib/payments/hold.ts`). After the
   check that the background try is over, Stripe is asked how the hold stands. This is done
   before the hold is marked "keep this card", because Stripe forgets its answer to the last
   try when a hold is changed. So the answer is noted on the hold in that same change, and is
   still known when the page is loaded again or the app asks a second time. The step then
   hands out, beside the secret of before, the card to approve with: its name at Stripe, its
   brand and its last 4 digits. Every step that writes a hold down is untouched.
3. **The words** (`cardName`, `approveWords` and five sentences in `src/lib/call-page/words.ts`),
   put together once for the website and the app in `startPaymentFor`
   (`src/lib/payments/steps.ts`). The website's address
   (`src/app/api/calls/[id]/payment/start/route.ts`) and the app's
   (`src/app/api/app/calls/[id]/[step]/route.ts`, type `AppApprove` in
   `src/lib/app-door/types.ts`) pass them on.
4. **The website** (`src/app/calls/[id]/pay-panel.tsx`). A new part, `ApproveStep`: the sentence,
   the button, and the link to the card form. The button confirms the same hold with the saved
   card through Stripe's own code in the browser, which shows the bank's step. Afterwards the
   server asks Stripe whether the money is held, as it does after the card form.
5. **The phone app** (`mobile/src/lib/card.ts`: `approveHold`; `mobile/src/lib/call-rules.ts`:
   `approveOf`; `mobile/src/app/calls/[id].tsx`). The same with Stripe's kit for phones. Each
   press asks the server anew. A copy of the app that is already installed ignores the new part
   and shows the card sheet, as today. On an iPhone the kit is given the app's own link name
   ("connect"), so that a bank which opens its own app or page has a way back; that link is
   handed to the kit and opens no screen (`mobile/src/app/+native-intent.ts`).
6. **One card on two bookings** (`bookingMayRemoveCard` and `keepTypedCardForCall` in
   `src/lib/membership/cards.ts`). Stripe lets a customer pay with any card it keeps for them,
   so with the saved card of another of their bookings too. The clean-up after a call now
   leaves a card alone while another booking still names it; that booking's own clean-up
   removes it. And a card whose removal has begun is not written on another booking.

No change to the database. No new shared file.

## How it is checked

- **Unit tests** (website 1,569, app 343, all passing): the rule, case by case
  (`src/lib/payments/rules.test.ts`); the card's name and the sentences
  (`src/lib/call-page/words.test.ts`); what the app accepts as an offer
  (`mobile/src/lib/call-rules.test.ts`), and which link is the way back from a bank.
- **`scripts/extend-check.ts`, new journey 9b** (Stripe's test mode): a booking whose saved
  card needs approval. Nothing is held. Nothing is handed out before the background try is
  over. Then the step hands out the booking's own card with "visa" and "3184", on the same hold
  and with its secret. Stripe has then forgotten its answer and the hold carries the note; asked
  a second time, the website and the app are still handed the sentence, the button and the
  link, and no other part of the card. The approval is begun as the browser begins it: Stripe
  waits for the bank, nothing is held, and the offer is made again. Then a different card is
  typed in and the money is held on it. Last, that card is written on a second booking of the
  same customer: it stays at Stripe when the first call is over, and is removed when the second
  is.
- **`scripts/extend-check.ts`, journey 9, and `scripts/booking-check.ts`, journey 7:** a saved
  card the bank refused is not offered for approval.
- **What a script cannot do:** click the bank's own step, or use the card form as a customer
  does (the script changes the card with the server's own key). So the bank approving, and a
  different card after an unfinished approval, must be looked at by eye, with the list above.
- `scripts/app-calls-check.ts` was not changed: its check that an ordinary pay step has exactly
  three parts still holds. It has no booking with a saved card, so the app's address is checked
  through the one function behind it (journey 9b), not over the wire.

## The builder's choices (unconfirmed)

- **The server decides, not the browser**, and only for the booking's own saved card.
- **A closed or failed approval can be tried again.** The card was not refused, so the offer
  stays, also after the page is loaded again.
- **The words:** "Your bank wants you to approve this hold yourself. Your saved card: Visa
  ending 3184.", "Approve with your bank", "Use a different card", "Your bank did not approve
  the hold. Please try again, or use a different card.", and for the app "You closed your
  bank's approval before the hold was placed. Nothing is held."
- **A brand we have no name for is called "Card"**: "Card ending 1001".
- **The card's name at Stripe travels to the browser and the app.** Stripe needs it to know
  which card to ask the bank about. It is not the card's number and is of no use without the
  hold's secret, which travelled already.
- **In the app, the offer comes after the first press.** Reading a call's page in the app never
  asks Stripe anything, and I kept that.
- **In the app, the way that confirms with the saved card** (`confirmPayment` of Stripe's kit).
  The app used only the card sheet so far, and the sheet cannot do this.
- **The points above the step are unchanged**, also the one about "the card you enter here": it
  is still true for a different card.
- **Memberships were left alone**, as said above.

## After Astra's review (30 November 2026)

All points taken. The check run agreed with the first one: three lines of `extend-check` failed.

- **The offer was lost at once.** The pay step marked the hold "keep this card" and only then
  read Stripe's answer, which Stripe had forgotten by then. So Cory still landed on the card
  form. Now the answer is read first and noted on the hold (point 2 of "What was changed").
  "The cardholder must approve" is also understood when Stripe gives it as the bank's reason
  beside "declined".
- **No way back from a bank's own app on an iPhone.** Now set (point 5).
- **One card on two bookings** could be removed while the other booking still needed it. Now it
  is not (point 6).
- **After a refusal, the website went on offering approval.** If the bank's step ends with the
  card refused outright, the page now asks the server again and shows the card form, with the
  bank's reason above it.
- **The check changes cards with the server's key**, not as a customer does. Added to the list
  to look at by eye (number 5).

## The check script itself (30 November 2026)

The second run of `extend-check` stopped at journey 8, before the new journeys: the shared test
host still had calls from the run before, open at nearly the same pretend times, and a host
cannot be "available now" during a call of hers (plan 61's rule, which is left as it is). The
script now moves its own times, 5 minutes at a time, until none of her open calls is in the
way, and marks its own calls closed when it ends. The other four scripts and `membership-check`
passed.

## After CodeRabbit's review (30 November 2026)

- **The app kept "Approve with your bank" after the bank refused the card outright.** After an
  approval that fails, the app now asks the server again, as the website does.
- **The website could say "not approved" when the money was held after all.** It now moves on.
- **The check script's free-time window** was 80 seconds too short for one journey. Now 35
  minutes.
- **A card of another booking, removed a moment before a request is sent.** A request whose
  card was just removed by another booking's clean-up now ends at its card step with "that
  card is no longer saved, so it cannot be used for this request; please ask again and enter
  your card". This is my choice (to end the request, not to try another way), and it can only
  happen to someone who uses one booking's saved card for another booking by hand.
- **Not built:** letting the clean-up look into other bookings' unfinished card steps at
  Stripe. The point above already keeps a booking from naming a card that is gone, and reading
  Stripe for every other booking while a card is locked would be new machinery for a rare case.

## What is left

- Run `extend-check` again (journeys 9 and 9b have not run with the fixes yet).
- Look at it in a browser and on both phones (the list above).
- Your decision on memberships: "Pay now" (a build of its own), and "Resume" (a new rule).
