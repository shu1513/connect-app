# Plan 118: The tip box offers 10%, 20% and 30% of the call's price

## For the founder: what this is

After a call, Cory sees a box "Thank Hana with a tip". Today it offers $2.00, $5.00, $10.00 and
a field for another amount, whatever the call cost. After this change the three amounts follow
the price of the call:

- Cory's call cost $120. The box offers **10% ($12.00)**, **20% ($24.00)**, **30% ($36.00)**
  and the field for another amount.
- Cory's call cost $20. Ten percent would be $2, which is under $5. The box offers plain
  **$5.00**, **$10.00**, **$20.00** and the field.
- Cory is a member and the call was part of his month, so his card was not charged for it. The
  box offers plain $5.00, $10.00, $20.00 and the field.

Nothing else about a tip changes: what he pays, the fee that comes out of it (plan 117), the
three days it is held, refunds.

## What the founder said (11 December 2026)

- "for the amount, I am thinking instead of $2, $5, $10, and then custom amount, we just do for
  the minimum, dollar amount of 10% of the call price or $5 whichever is the highest, (if it is
  10%, list it as 10%), next is 20%, next is 40%, then custom. what do you think?"
- The builder advised: show the dollars beside the percent; 10%, 15%, 20% in place of 40%
  (after a $300 call, 40% is a $120 button); plain $5, $10, $20 when 10% is under $5, because
  otherwise the first step ($5) can be higher than the second (20% of $20 is $4).
- The founder asked why not 10, 20, 40. The builder: 15 and 20 are too close to be a real
  choice, the founder's wider steps are better there; 10, 20, 30 keeps the wide steps without
  the very large top button.
- The founder: "10%, 20%, 30%" and "for the smaller calls, we can do $5/$10/$20 like you said".

## What is there today (read in the code)

- `TIP.suggestedCents = [200, 500, 1000]` in `src/lib/contributions/tip-rules.ts`; the box
  (`TipAsk` in `src/app/calls/[id]/results/tip.tsx`) draws one choice for each, the middle one
  chosen, and sends the chosen amount in dollars to the summary page (`/tips/new`).
- The summary page and the start of a tip take any amount from $2.00 to $100,000. They do not
  know or care which amounts the box offered. So nothing on the server's money side changes.
- `tipAfterCall` in `src/lib/contributions/tips.ts` decides whether the box is shown.
- A call's payments are rows of `payments` with the call's id: kind `card` for what the card
  pays (the call itself, and each added time), kind `member_call` for time out of a member's
  month. `charged_cents` is what was taken; `booked_cents` what was held.

## Decisions

**1. Three amounts: 10%, 20%, 30% of the call's price, each shown with its dollars** (the
founder). "10% ($12.00)". Worked out to the cent, half a cent upward.

**2. When 10% of the price is under $5.00: plain $5.00, $10.00, $20.00** (the founder, on the
builder's advice). That is every call that cost less than $50.00, and every call the card did
not pay for. No percent is shown then. The limit is asked of the price itself, before any
rounding: a call of $49.99 gets the plain amounts.

**3. "The call's price" is what Cory's card paid for this call** (the builder). The call
itself and every added time: for each payment of kind `card` of the call, what was taken, or,
while it is still only held, what the call's record says will be taken (the number the results
page already shows for it, not the hold: after a call that both left early, less than the hold
is taken). A payment that was never held or was closed without a charge counts as nothing. Money given back is not taken off: after a refund request there is
no tip box at all (plan 44). Time out of a member's month counts as nothing, since no card
payment was made for it.

**4. The middle amount is the chosen one when the box opens**, as today (the builder).

**5. The smallest tip stays $2.00, for the field "another amount"** (the builder). The founder
spoke of the lowest of the three amounts. Raising the smallest tip itself would also change
the Payment Terms ("from US $2"). Left as it is until the founder says otherwise; the field's
label keeps "(from $2)".

**6. Nothing changes on the summary page, in the emails, in the agreements or in the phone
apps** (tips are not in the apps).

## What gets built

- `tip-rules.ts`: `tipChoices(callCents)` gives the three amounts, each with its percent or
  none; `TIP.suggestedCents` becomes the plain three (`[500, 1000, 2000]`).
- `tip-rules.ts`: `cardPaidCents(receipts)` works the call's price out of what the results
  page has already read (decision 3); no new question to the database.
- `tip.tsx`: the box draws the three choices with "10% ($12.00)" or "$5.00".
- Tests for `tipChoices`; `scripts/tip-check.ts`: the box after a call that cost nothing ($5,
  $10, $20) and after a call whose card payment was $120 (10% ($12.00), 20% ($24.00), 30%
  ($36.00)), and that pressing "Give a tip" with the middle one leads to a summary of $24.00.

## What it must prove

1. A call of $120.00 offers $12.00, $24.00, $36.00, each with its percent.
2. A call of $50.00 offers 10% ($5.00), 20% ($10.00), 30% ($15.00); a call of $49.99 offers
   plain $5.00, $10.00, $20.00.
3. A call the card did not pay for offers the plain three.
4. Added time counts: a $40 call with $20 of added time offers 10% ($6.00).
5. The chosen amount reaches the summary page to the cent.

## How it is checked

- The website's tests, lint and types.
- `scripts/tip-check.ts` against Stripe's test mode on a private copy of the test database.
- A picture of the box after a $120 call and after a cheap call, for the founder.
- The plan is read by Astra before building; the code after; then CodeRabbit.

## How it was checked (11 December 2026)

- `scripts/tip-check.ts --payouts` on a private copy of the test database, against Stripe's
  test mode: 150 of 150. New in it: after a call the card paid $120.00 for, the box shows
  10% ($12.00), 20% ($24.00), 30% ($36.00); "Give a tip" with the chosen middle one leads to a
  summary of $24.00; after a call the card did not pay for, plain $5, $10, $20.
- Tests for `tipChoices` (every price up to $700.00, the edge at $49.99 and $50.00, rounding)
  and `cardPaidCents`; the website's tests, lint and types.
- Both boxes photographed in a real browser and sent to the founder.

**Not checked by anyone:** a call whose money is still only held when the box shows, and a
call with added time, were tried in the tests only, not in a browser; Safari and Firefox.

## Astra's check of the plan (11 December 2026): "ready with changes", three points

Read through the Codex helper. It found that the summary page, the action and the start of a
tip need no change, and that `TipAsk` is the only reader of the offered amounts. Its points:

1. While a payment is only held, the hold can be more than what will be taken, and a hold for
   added time that was not accepted would count. Taken: the results page's own number for a
   held payment is used (decision 3).
2. Ask the $50.00 limit of the price before rounding. Taken (decision 2).
3. The tip check script: new plain amounts, follow the chosen radio without naming an amount,
   remove the made-up payment before its call. Taken.

## Astra's check of the code (11 December 2026): "ready with changes", two points, neither taken

Read through the Codex helper at commit 973f6d7a. It found the amounts, the rounding, the
form, the keys and the check script's made-up payment and its clean-up right, and went through
each kind of call (booked, added time, paid after, a member's, left early): the price is what
decision 3 says. Its two points are both about a moment in time, and both only change which
three amounts are suggested, never what anyone pays:

1. A hold that has run out, in the minutes before the helper closes it, still counts. The box
   could suggest shares of a price that will not be charged.
2. If the money is taken in the instant between two reads of the same page, the box could
   show the plain amounts once.

Not taken (the builder): the receipt on the same page shows the same number in that moment,
so the box agrees with the page; the next load is right; and the customer picks or types the
amount in any case. Changing how the results page reads a call's money for this is more than
the box is worth.

## Not built, and why

- **A "no tip" button.** Not asked for; not tipping is leaving the box alone, as today.
- **Whole-dollar amounts** (10% of $73.50 shown as $7.00). Not asked for; the exact cents are
  shown.
- **A larger smallest tip.** See decision 5.

## For the lawyer (in `docs/for-the-lawyer.md`)

- The box now suggests percentages of the call's price, with the middle one chosen when it
  opens. Is a chosen amount, or a percentage, a problem under rules against pressing a
  customer (the United Kingdom, the European Union, the Federal Trade Commission's rules on
  design that steers)?
