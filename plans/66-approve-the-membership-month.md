# Plan 66: approve a membership's month with the saved card

**Status:** built on 30 November 2026 by the builder, from the founder's wish of that day: the
same "Approve with your bank" button for a membership's monthly payment. The check scripts ran
with no failure on the first build. After Astra's review three points were taken (see the end);
the scripts were not run again after those (only the type checks, the lint and the unit tests,
which pass). Nothing was looked at in a browser or on a phone.

## For the founder

**What was annoying.** An example. Cory is a member of Hana's. Each month his saved card is
charged by itself. This month his bank does not refuse it: it only wants Cory to approve the
payment himself. Until now Cory pressed "Pay now" and then typed the whole card again, for a
card we already have.

**What happens now.** Cory presses "Pay now", as today. In place of the card form he reads:

> Your bank wants you to approve this hold yourself. Your saved card: Visa ending 3184.
>
> **Approve with your bank**
>
> Use a different card

He presses "Approve with your bank". His bank's own step comes up (a code by text message, or a
confirmation in his banking app). When he has approved, the month's amount is held on the saved
card and he is a member again, as after any payment.

"Use a different card" shows the card form as it was. A card typed there becomes the
membership's card from then on, as before.

If the bank's step is closed or fails, Cory reads why, and both choices stay. If the bank then
refuses the card outright, the card form is shown with the bank's reason above it.

**In the phone app** it is the same: Cory presses "Pay now: $60.00", and the screen shows the
sentence and the two buttons in place of the card sheet.

**When the card form still comes, as before.**

- The bank refused the saved card outright (no money, card blocked, card expired).
- The membership has no saved card (joining, and "Resume").
- Stripe no longer keeps the saved card.

**What stays as it was.** Which card the membership keeps, the 7 days to pay, the tries by
themselves on the following days, the 14 days, pauses and resumes: nothing of these was
touched. The amounts and the moment of charging are the same. Of the card, only the brand and
the last 4 digits are shown. **The words Cory agreed to did not change**, so nothing was added
for the lawyer.

**"Resume" is not part of this.** A paused membership has no saved card (plan 65 says why).

**To try it by hand.** Stripe's test card 4000 0027 6000 3184 asks for approval every time. A
member needs it as the saved card when a month renews: join with it (the bank's window comes
once then too), and let the next month come due. On the test system that means moving the
month's end in the test database, as the check scripts do. Then look at:

1. After "Pay now", the sentence names "Visa ending 3184", and no other part of the card.
2. "Approve with your bank" opens Stripe's test bank window. "Complete" there holds the money
   and the page goes back to the membership with "Your payment went through." "Fail" there
   shows a sentence, and both choices stay.
3. "Use a different card" shows the card form of before, and paying with it works.
4. Load the page again: the same sentence and the two choices are there again.
5. Start "Approve with your bank", leave the bank's step unfinished (close the tab), open the
   page again, press "Use a different card": the card form must come, not "Continue to your
   bank". Pay with another card. In Stripe's dashboard there must be one hold for the month, on
   the other card.
6. All of these on an iPhone and on an Android phone. On the phones also: closing the bank's
   step says "You closed your bank's approval before the hold was placed. Nothing is held.",
   and, on the iPhone, a bank that opens its own app or page brings Cory back to the
   membership's screen and not to the front page.
7. On a call's page, "Approve with your bank" still works as plan 65 left it (its button now
   comes from the same shared piece).

## What was changed

1. **The pay step** (`payNow` and `secretToPay` in `src/lib/membership/charge.ts`). They ask
   plan 65's rule (`onlyApprovalMissing`) about the membership's card in use, and hand out,
   beside the secret of before, the card to approve with (`cardToApprove`, now shared from
   `src/lib/payments/hold.ts`). As for a call, Stripe is asked before the payment is marked
   "keep this card", and the answer is noted on the payment in that same change. Because a
   month is tried again on later days, the note is also taken off when a later try was
   answered differently. Opening a page still changes nothing at Stripe.
2. **The words.** Plan 65's, unchanged. `approveOffer` in `src/lib/payments/steps.ts` puts the
   offer together once, for a call and for a month. `payCurrentMonth`
   (`src/lib/membership/member-steps.ts`) passes it to the app's address
   (`src/app/api/app/memberships/[id]/[step]/route.ts`, type `AppMembershipPay`).
3. **The website.** Plan 65's `ApproveStep` moved out of the call's panel into
   `src/components/approve-step.tsx`, and the call's panel and the membership now both use it.
   `MembershipPayStep` in `src/app/h/[handle]/membership/card-form.tsx` shows it, or the card
   form; `src/app/memberships/[id]/pay/page.tsx` uses that.
4. **The phone app** (`mobile/src/app/memberships/[id].tsx`). The same three ways as on a
   call's screen ("start", "approve", "other"), with plan 65's `approveOf` and `approveHold`
   and its return link. A copy of the app that is already installed ignores the new part and
   shows the card sheet, as today.

No change to the database. No new file in the folders the phone bundler reads.

## How it is checked

- **Unit tests** (website 1,583, app 346, all passing; one slow picture test timed out once
  while other work ran on the computer and passed when run alone). New: the app takes a
  month's pay step with the offer (`mobile/src/lib/membership-rules.test.ts`). The rule itself
  has plan 65's tests.
- **`scripts/membership-check.ts`**, the journey "A bank that wants the member's own approval":
  Stripe left the payment waiting with that answer; nothing is handed out before "Pay now";
  then the membership's own card is offered, with "visa" and "3184" and nothing more, on the
  same payment; Stripe has forgotten its answer and the payment carries the note; the page is
  handed the same offer and a stranger nothing; the words; the approval begun as a browser
  begins it (Stripe waits for the bank, nothing is held, no new failed try is counted) and
  offered again; then a different card pays, as before. In the journey of a refused card: no
  offer, and no note.
- **`scripts/app-membership-check.ts`**, new part 11, over the wire: the app's "Pay now" is
  answered with the offer, which the app's own checks take; no other part of the card travels;
  a stranger gets "not found"; after an approval begun and left, the offer comes again; the
  card sheet then pays the same payment. One more line in part 9: someone joining gets no offer.
- **`scripts/membership-journey-check.ts`**, part 9: a refused card's page does not offer
  approval.
- **What a script cannot do:** click the bank's own step. That the money is then held on the
  saved card, and the list above, must be looked at by eye.
- The Android bundle builds (`npx expo export --platform android`).

## The builder's choices (unconfirmed)

- **The offer comes after "Pay now"**, on the website too. Opening the page never changes a
  payment at Stripe, and I kept that rule.
- **Plan 65's words as they are**, also "this hold" (a month's amount is held first, and the
  page says so below). So two sentences near each other both start "Your bank wants you to
  approve".
- **Beside "Pay now", the small line "The next step asks for your card." is left out** when the
  bank only wants approval, since the next step may then ask for no card.
- **"Use a different card" always shows the card form**, also when an approval with the saved
  card was left unfinished. (The card form by itself would show "Continue to your bank" for
  such a payment; it still does for a typed card whose bank step was left unfinished.)
- **No waiting step.** A call's page waits while the saved card is being tried. A month's
  "Pay now" never waited for the tries, and still does not.
- **The joining page was left alone**: there is no saved card yet.

## After Astra's review (30 November 2026)

Before these fixes the check scripts ran with no failure (`membership-check`,
`app-membership-check`, `membership-journey-check`, `extend-check`, `app-booking-check`,
`tip-check --payouts`). All three points were taken. The scripts were **not run again** after
them; the type checks, the lint and the unit tests pass.

- **"Refused" in the email, and then a button to approve.** Stripe has two ways of saying "the
  cardholder must approve". The button understood both; the month's own mark understood one.
  With the other, Cory was written "Your bank refused it" and read "The next step asks for your
  card", and then saw "Approve with your bank". Now both go by one reading of the bank's reply
  (`saysApprovalMissing` in `src/lib/payments/rules.ts`, with a unit test for that exact
  answer, and a check in `membership-check` that hands that answer to the step which writes a
  failed try down).
- **In the app, an old offer could stay on the screen.** Cory presses "Use a different card",
  that card is refused in the sheet, and he closes the sheet. The screen still showed "Approve
  with your bank", and a press could say "your bank did not approve" although the bank was
  never asked. Now the app asks the server anew after every step that did not finish.
- **The app check trusted the database for which payment to confirm.** It now compares the
  secret the app was handed with the secret of the month's own payment at Stripe, and stops if
  they differ.

## After CodeRabbit's review (30 November 2026)

Both points taken; each is a few lines. The check scripts were not run again after them.

- **"Refused" in the email after a "Pay now" pressed in the same moment as a try.** If Cory
  presses "Pay now" in the instant after a try by itself was answered and before it is written
  down, Stripe forgets its answer and only our note on the payment remembers "approve". The
  step that writes the failed try down now reads that note too, for the membership's own card.
  A newer refusal still decides. `membership-check` plays both.
- **The last look at the month comes after the card's name is read.** Reading "Visa ending
  3184" from Stripe takes a moment. The look that keeps the secret of a month whose time has
  run out from being handed out now comes after that reading, as it came last before this plan.

## What is left

- Run `membership-check` again (changed after CodeRabbit's review), with `app-membership-check`
  and `membership-journey-check`, since the pay step itself was touched.
- Look at it in a browser and on both phones (the list above).
- A call's screen in the app has the same small gap as the second point above (plan 65's
  code): after a different card is refused in the sheet, its offer is not asked for anew. Not
  touched here.
- A monthly contribution paid by hand is the third place of this kind. Not asked for, not built.
