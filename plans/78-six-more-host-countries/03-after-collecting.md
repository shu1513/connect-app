# Plan 78, part 3: after Tom has collected

Status: a short plan for part 3 of `plans/78-six-more-host-countries.md` ("The order of work",
places 5 and 6), cut into three small pieces. Written 4 December 2026. Piece 3a is built (see
"Piece 3a as built" at the end); 3b and 3c are not. No host from the six countries can apply
before part 6, so there is no real money here.

## For the founder

Tom is a host in Australia. Maria paid him 20 dollars for a call. Stripe turned Tom's part
into Australian dollars and put it into Tom's own Stripe account; later Tom pressed "Collect
earnings" and the money went to his bank. Part 2 built all of that. This part is about what
happens when money has to come back **after** that.

Nothing here is a new rule. For today's hosts every one of these cases is built already
(plans 46, 47 and 50). This part makes the same steps work for Tom, whose money is counted in
Australian dollars and sits in his own Stripe account.

## The three pieces

### 3a. Connect refunds Maria after Tom has collected

Today, for a host in the United States: only a person at Connect can refund after the host
collected. Connect pays Maria, tells the host in writing what the host owes, waits 14 days for
an objection, and then takes the amount back out of the host's Stripe account.

For Tom, the same steps, the same notice, the same 14 days:

- Connect pays Maria the refund alone. Nothing is taken from Tom that day.
- Tom gets the same notice. It names the amount in US dollars and, in brackets, about what
  that is in his own money.
- After the 14 days the app takes the amount back out of Tom's Stripe account, in his own
  money. How much: the same part of what went to his bank for that call as the part of his
  share that the refund took. A whole refund takes back exactly what his bank got for that
  call.
- If Tom's Stripe account holds less than that, Stripe lets it go below zero (tried in all six
  countries, in the main plan). Tom's next earnings fill the hole first.
- The fee stays where it is. Connect paid the whole refund and takes back only Tom's part, so
  nothing of the fee has to move.

### 3b. Maria's bank disputes the payment

Today: the bank takes the money from Connect. The host chooses within 24 hours to give in or
to fight. If the dispute is lost after the host collected, the app takes the host's part back
with the same notice and 14 days as in 3a.

For Tom the same, with one difference Stripe forces. If the dispute is lost while Tom has
**not** collected that call yet, his part is still in his own Stripe account (for a host in
the United States it would still be at Connect). So the app takes it back from there at once,
without the 14 days: the 14 days are for money that already went to his bank.

### 3c. Tom's bank sends a payment back

If Tom's bank details are wrong, Stripe accepts the payment to his bank and the bank returns it
some days later. The money is then back in Tom's Stripe account, and the app still says
"sent". For today's hosts Stripe tries again by itself. For Tom the app has to:

- Stripe tells the app that the payment failed. The app writes that on the collection and
  tells Tom: the payment to your bank came back, please check your bank details at Stripe.
- Once a day the app tries the payment again, for the same amount, until it goes through.
  Tom's earnings page shows that collection as "came back from your bank" meanwhile.

## Whose choice each point is

- **The founder's (from the main plan and plans 46, 47, 50):** the same steps and the same
  notice for these hosts; the 14 days; a lost dispute before collecting is taken back at once;
  Connect carries a moved exchange rate on a late refund.
- **Only mine:** the cut into three pieces; that the amount in Tom's money is worked out as
  "the same part of what his bank got"; that a returned payment is tried again once a day.
- **Forced by Stripe:** everything about such a payment is counted in Tom's money; Connect
  cannot send its own money to these hosts through Stripe.

## Left out of this part

- **Money Connect owes Tom** (a person at Connect overturns an automatic refund, a dispute is
  won after Tom's part was taken back): Connect cannot send it through Stripe. It goes onto the
  founder's list "Owed by hand", which exists, and is paid by bank transfer.
- **A reversal made by hand in Stripe's dashboard** for such a host is not noticed by the app.
  For today's hosts it is. A person at Connect should not make one for these hosts.
- **What Stripe does with an account that stays below zero** (whether it takes the money from
  Tom's bank, and after how long the loss is Connect's): a question to Stripe, in the main
  plan's list.
- Tips (part 4) and memberships (part 5).

## Piece 3a as built (4 December 2026)

Tom is a host in Australia. Maria paid him for a call, Tom pressed "Collect earnings" and the
money went to his bank. Then a person at Connect refunds Maria.

- **That day:** Connect pays Maria the whole refund from its own money. Nothing moves in Tom's
  Stripe account. Before this piece the app refused such a refund for these hosts.
- **The notice:** Tom gets the same notice as a host in the United States. The amount is in US
  dollars, and in brackets about what that is in Australian dollars.
- **After 14 days:** the app takes Tom's part back out of his Stripe account, in Australian
  dollars. For a whole refund this is exactly what Tom got for that call. For a part refund
  it is the same part of it. ("What Tom got" is what went to his bank for the call, and also
  any part of it that stayed in his Stripe account to cover an earlier take-back, see the
  next point: that part paid a debt of his, so it counts as his.)
- **What is missing is filled first.** After a take-back Tom's Stripe account can hold less than
  his next earnings say, or stand below zero. Example: 40 Australian dollars were taken back;
  Tom then earns 100. When he presses "Collect", 60 go to his bank and 40 stay in his Stripe
  account to cover what was taken. His earnings page says so in one sentence. Without this rule
  Stripe would have refused every later collection, because the account held too little.
  The app does not keep its own count of what is missing: at each collection it compares
  Stripe's balance with the earnings its books say are in the account.
- **The fee** stays where it is: Connect paid the whole refund and takes back only Tom's part.

One more thing came with this piece. CodeRabbit said about pull request 243 that a helper whose
time ran out could still write after another helper had taken over. Now a helper asks the
database before every step that changes anything whether the collection is still its own, and
the record of the payment to the bank is written only by the helper whose turn it still is.

### Only my choices

- "What is missing is filled first", and that it is worked out from Stripe's balance each time.
- The estimate Tom sees **before** pressing "Collect" does not yet know about missing money. He
  sees the smaller payment and the sentence afterwards.
- A reversal made by hand in Stripe's dashboard is not looked for on these hosts' transfers.

### Astra's check

Astra read the code and found six points. Five are taken, as four small changes:

1. **A short gap between Stripe and the books was read as "money taken back".** Example: Maria
   gets 30 dollars back for a call Tom has not collected yet. For a few moments Stripe has
   already taken the money out of Tom's account while the books still count it. A collection
   in that moment would have kept 30 dollars back from Tom's other earnings, for good. Now a
   collection waits ("please try again in a few minutes") while a refund, or a new payment, is
   not yet written down. (Two of Astra's points.)
2. **An earlier collection that is not finished.** If the payment to Tom's bank left Stripe but
   the app has not written it down yet, the next collection would have read that money as
   missing too. Now the next collection waits until the earlier one is finished.
3. **A helper that stood still** could have written "nothing was paid" over a payment the next
   helper made. Fixed as described above.
4. **The sentence on the earnings page** gave the dollars of the whole collection beside the
   smaller amount that went to the bank. Now: "A$56.54 paid to your bank … A further A$28.01
   of these earnings covered money that had been taken back … Together that is $55.91."

Not taken: after several very small part refunds of one call, rounding can leave a last cent
owed with nothing left to take it from. That take-back then stays open and the founder is told
after 30 days, like any take-back Stripe refuses. It needs an admin to refund the same call
four times in cent amounts; not worth more code.

Astra found no change for today's hosts.

### CodeRabbit's review (pull request 245)

CodeRabbit read the change in full and made seven points. Five are taken:

1. **A collection that was accepted must not be ended because the books are behind for a
   moment.** If a refund starts between Tom's press and the payment, the app now stops and the
   helper finishes the collection a little later. Before, Tom would have got nothing and
   would have had to wait 24 hours to press again.
2. **A helper that goes on after the charge was taken** now looks at the account the same way
   as the first helper did, and stops on any "not yet".
3. **The record of a payment found again at Stripe** is written only by the helper whose turn
   it is, like the other record.
4. **When everything stayed in the account** to cover a take-back, the earnings page no longer
   says "A$0.00 paid to your bank". It says "Nothing went to your bank this time: …".
5. **"Together that is $55.91"** is said only once every share of the collection has its
   answer, so the dollars are never a part-sum.

One point was a question about this record: when part of a call's earnings stayed in Tom's
account to cover an earlier take-back, and that call is refunded later, does Tom owe back
only what reached his bank? No: he owes all of it, because the part that stayed paid a debt
of his. The record above now says so.

Not taken: "a payment written down between the look at Stripe and the look at the books can
make the account look short". The rule from Astra's check covers it: while a new payment is
not yet fully written down, the collection waits.

### What was run

- The real check in Stripe's test mode, on a private database, for Australia, Japan, New
  Zealand, Hong Kong and Gibraltar (`scripts/host-way-call-check.ts`): 314 checks passed,
  run again after Astra's points and again after CodeRabbit's.
- For today's hosts, to show that nothing changed for them: `scripts/payments-check.ts`,
  `scripts/owed-check.ts` (158 checks) and `scripts/dispute-takeback-check.ts` (124 checks)
  passed on the same private database.
- 1,856 unit tests, the type check and the lint pass.
- **Not looked at by eye:** the notice and the new sentence on the earnings page in a browser.

### A note on pull request 244 (piece 2e)

CodeRabbit was at its limit for pull request 244 (it said to wait 31 minutes). As agreed for
that case, the change was merged after Astra's check and my own read of the whole diff; my read
found nothing more to change.
