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

Two more things, added by the founder on the same day as a net for a mistyped amount:

- **The largest tip is $500**, after any call. Cory means $50.00 and types 5000: the page says
  "The largest tip is $500." Before, the limit was $100,000.
- **A tip of $100 or more asks once more.** Cory types 150 and presses "Continue to the card
  step". A box opens over the page: "You are sending Hana Host a gratitude of $150.00." with
  **Confirm** and **Cancel**. Only Confirm goes on to the card step.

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

**6. Nothing changes in the emails, in the agreements or in the phone apps** (tips are not in
the apps). The summary page gets the box of decision 8 and nothing else.

**7. The largest tip is $500.00, after any call** (the founder: "I think we can just set a
maximum of $500 flat."). How it came about: the founder asked for a limit against a mistyped
amount; the builder looked at Uber and Lyft (reported: twice the fare, never more than $100
and $50) and proposed "twice the call's price, or $100 if that is more"; the founder raised
that to $250, then $500, and then chose one plain number. The field's label names it: "(from
$2 to $500)". More is refused on the summary page and again when the tip starts: "The largest
tip is $500." A tip that exists already is not touched.

What follows for the three shares (the builder): a share that would be more than $500.00 is
left out. After a $2,000 call the box offers 10% ($200.00) and 20% ($400.00); after a $5,000
call 10% ($500.00) alone; after a dearer call one plain choice, $500.00. All three fit for
every call up to $1,666.67. The second amount is the chosen one when the box opens (the first
when only one is offered).

**8. A tip of $100.00 or more asks once more, in a box with "Confirm" and "Cancel"** (the founder:
"anything $100 or above we have a confirmation thing so the customer really knows before
sending it", and "something like 'sending {host name} a gratitude of $500' 'Ok, Cancel'").
On the summary page, "Continue to the card step" opens the box: "You are sending Hana Host a
gratitude of $150.00." Confirm sends the form; Cancel and the Escape key close the box and
nothing is sent. The words are the founder's: the box was first built with "a tip of" and
"OK" (the builder), and the founder then said: "change 'tip' to 'gratitude' in the box.
instead of OK and Cancel how about Confirm and Cancel". Only this one sentence says
"gratitude"; every other page says "tip". (Changed by the founder on 23 December 2026: the
screens that invite now say "thank-you", so this sentence reads "You are sending Hana Host a
thank-you of $150.00.", the box is headed "Send Hana a thank-you" with the button "Continue",
and a refused amount reads "The largest amount is $500."; see `docs/module-record.md`.) (Where this plan says "OK" further down, it tells of
the checks as they were run, before the button was renamed.) The builder's choices: the box is the page's own (the browser's dialog element, as the calendar's box
is), not the browser's "confirm" window, because some browsers inside other apps (Instagram,
TikTok) do not show that window; when the box opens the keyboard is on its sentence, not on a
button, so a key on its way to the page cannot answer it; the box is the page's only, so the
server does not ask for a proof that OK was pressed. The button of a tip with a box sends
nothing by itself (Astra's point): a press before the page's scripts have loaded is lost, not
a tip without the question. With scripts switched off, a tip of $100 or more cannot be sent.

## What gets built

- `tip-rules.ts`: `tipChoices(callCents)` gives the three amounts, each with its percent or
  none; `TIP.suggestedCents` becomes the plain three (`[500, 1000, 2000]`).
- `tip-rules.ts`: `cardPaidCents(receipts)` works the call's price out of what the results
  page has already read (decision 3); no new question to the database.
- `tip.tsx`: the box draws the three choices with "10% ($12.00)" or "$5.00".
- `tip-rules.ts`: `TIP.maxCents` (50,000) is the largest tip, read by `readTip`, by
  `tipChoices` and by the field's label; `TIP.sureFromCents` (10,000) and `sureWords` give the
  box's sentence.
- `src/app/tips/new/sure.tsx`: the button "Continue to the card step" with its box.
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
6. $500.00 is taken and $500.01 is refused, on the summary page and when the tip starts.
7. A tip of $100.00 has the box and one of $99.99 has none; the button opens the box and
   sends nothing; Cancel closes it; OK sends the form.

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

After the largest tip and the box for a large tip were added (decisions 7 and 8), the same
day:

- `scripts/tip-check.ts --payouts` again, same copy, Stripe's test mode: 153 of 153. New in
  it: $500.00 is taken and $500.01 refused, on the summary page and by the start of a tip; the
  field's label names the limit; the page of a $100.00 tip carries the box and that of a
  $99.99 tip does not.
- In a real browser (hidden Chrome) on the test website: a $24.00 tip has no box; for $150.00
  the button opens the box, with the keyboard on its sentence, and nothing is sent; Cancel
  closes it and the page stays; 5000 typed is refused with "The largest tip is $500."; for
  $100.00, OK sends the form and the card step opens ("$100.00 is first only held"). A picture
  of the box went to the founder.
- After Astra's point on the button was taken: the browser try again (the button is a plain
  one, the box opens, Cancel sends nothing, OK leads to the card step) and
  `scripts/tip-check.ts --payouts` again, 153 of 153.
- Tests: the shares for every price up to $7,000.00, the ones left out, `sureWords`; all
  2,248 website tests (one, about a picture's size, timed out under load and passes alone, as
  before), lint and types.

**Not checked by anyone:** a call whose money is still only held when the box shows, and a
call with added time, were tried in the tests only, not in a browser; Safari and Firefox; the
box inside Instagram's or TikTok's own browser, and on a phone; the box of a call dearer than
$1,666.67 (fewer than three shares) in a browser, only in tests.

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

## Astra's check of the largest tip and the box (commit ef0076c1): "ready with changes", one point, taken

Read through the Codex helper. It found the amounts, the limit's words, the shares and the
chosen one, OK sending the form with all its fields, the keys (Enter, Escape) and the check
script right, and no place that still knows the old limit. Its one point: the button was a
sending button until the page's scripts had loaded, so a quick press on a slow phone could go
past the box. Taken in the smaller form: with a box it is a plain button. Its second half, a
separate sending button for browsers with scripts switched off, was not taken (the builder):
two buttons for a case nobody has.

## CodeRabbit's read of the pull request (#376): three small points, none taken

1. The money taken in the instant between two reads of the page (Astra's second point on the
   first commit): not taken, for the reason given there.
2. A hold that has run out before the helper closes it (Astra's first point): not taken, for
   the reason given there.
3. A tip of more than $500 started before this change, whose very first press is sent once
   more, is now refused instead of led to its card step. Not taken (the builder): the app has
   only run in Stripe's test mode, the local test database holds no such tip (the live one was
   not looked at), and such a tip would stay reachable from the call's page.

## The box's words changed after the merge (11 December 2026)

"gratitude" in place of "tip", and "Confirm" in place of "OK" (the founder; decision 8). Words
only. Checked by the tests, lint and types; the check script's expectation was changed with
it but not run again, and no new picture was taken (the test website had been taken down).

## Not built, and why

- **A limit that follows the call's price** ("twice the call's price, or $500 if that is
  more"). Built first and taken out again the same day: the founder chose the flat $500.
- **A proof on the server that OK was pressed.** See decision 8.

- **A "no tip" button.** Not asked for; not tipping is leaving the box alone, as today.
- **Whole-dollar amounts** (10% of $73.50 shown as $7.00). Not asked for; the exact cents are
  shown.
- **A larger smallest tip.** See decision 5.

## For the lawyer (in `docs/for-the-lawyer.md`)

- The largest tip ($500) and the box that asks before a tip of $100 or more: the Payment Terms
  name the smallest tip and no largest one. Should they?
- The box now suggests percentages of the call's price, with the middle one chosen when it
  opens. Is a chosen amount, or a percentage, a problem under rules against pressing a
  customer (the United Kingdom, the European Union, the Federal Trade Commission's rules on
  design that steers)?
