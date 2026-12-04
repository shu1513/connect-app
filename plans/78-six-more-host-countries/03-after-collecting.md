# Plan 78, part 3: after Tom has collected

Status: a short plan for part 3 of `plans/78-six-more-host-countries.md` ("The order of work",
places 5 and 6), cut into three small pieces. Written 4 December 2026. All three pieces are built
(see "Piece 3a as built", "Piece 3b as built" and "Piece 3c as built" at the end). No host from the six countries can apply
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

## Piece 3b as built (4 December 2026)

Tom is a host in Australia. Maria's bank disputes the payment for a call and decides for
Maria: the dispute is lost. The bank takes the money from Connect, not from Tom.

- **Lost after Tom collected.** Exactly as for a host in the United States, and as in piece
  3a: Tom gets the notice (the amount in US dollars and about what that is in Australian
  dollars), and 14 days after it arrived the amount is taken back out of his Stripe account,
  in Australian dollars.
- **Lost before Tom collected.** For a host in the United States the share would still be with
  Connect and would simply stay there. Tom's share is already in his own Stripe account. So
  the app takes it back out of that account at once, without the notice and the 14 days, and
  tells Tom in a message and an email: "You had not collected your share of this payment yet,
  so it was still in your Stripe account. It had not gone to your bank, and nothing is taken
  from your bank." The founders get an email too, with nothing to do.
- **It is written down as a take-back that is already taken.** So Tom sees it on his earnings
  page and on the dispute's page. If the bank decides the other way after all, the app puts
  the amount on the founder's list "Owed by hand", as it does for every host, and Connect
  pays Tom by bank transfer.
- **That share stays held back for good**, as a lost dispute's share does for every host.
- Only the card payment of a call for now. Memberships and tips come with parts 4 and 5.

### Only my choices

- That the "at once" taking is written down as a take-back row, so the pages and "Owed by
  hand" work without new screens.
- The words of the two new messages and of the two page sentences.
- The general message "the dispute is lost" still says the money "stays held back"; the new
  message right after it says that it was taken out of Tom's Stripe account.

### Astra's check

Astra read the code and made five points. Four are taken:

1. **Two disputes over parts of one payment.** The second one now counts from what the first
   one left, so together they take all of Tom's part and not less.
2. **A collection in the very moment of the taking** could have read the money that had just
   left Tom's account as "missing" and kept it back from his other earnings. Now a collection
   waits while a lost dispute's taking is not written down yet (the same rule as for a refund
   in piece 3a).
3. **A dispute that is lost, taken, and then won after all.** The share became collectible
   again although nothing of it was left in Tom's account, which could have stopped his next
   collection. Now such a share stays held back; Tom gets that money by hand.
4. **The pages said "you had collected your share"** about a part that was taken before
   collecting. They now say what happened.

Not taken: Stripe takes the money, the app fails before writing it down, and the bank
overturns its decision before the app's next look (about an hour). Three rare things would
have to meet; the money would show in Stripe's own records and a person would have to put it
right.

Astra found no change for today's hosts.

### After Astra: CodeRabbit was at its limit (pull request 246)

CodeRabbit said its limit was reached and to wait 27 minutes. As agreed for that case, I did
not wait and read the whole change again myself. One point was taken, and it came from the
automatic security check of the commit:

- **When nothing can be taken, that is now written down too.** Example: two disputes over
  parts of one of Tom's payments, and the first one already took all of his part. The second
  one found nothing to take and wrote nothing down. The app would then have looked at it again
  on every pass, for ever, and Tom's collections would have waited for it, for ever. Now it is
  written down as "nothing is owed", as it is for every other host.

My own read found nothing more to change.

### What was run

- The real check in Stripe's test mode, on a private database, for Australia, Japan, New
  Zealand, Hong Kong and Gibraltar (`scripts/host-way-call-check.ts`): 334 checks passed,
  run again after the point above.
  It makes two real disputes per country with Stripe's dispute test card, loses them at
  Stripe, and looks at Stripe's reversals and the balance of the host's account. One
  stand-in: for "lost after collecting" the script writes the share down as collected
  itself, because Stripe's dispute card does not make its money available at once.
- For today's hosts: `scripts/dispute-takeback-check.ts` (124 checks), `scripts/owed-check.ts`
  (158 checks) and `scripts/payments-check.ts` passed on the same private database.
- 1,859 unit tests, the type check and the lint pass.
- **Not looked at by eye:** the two messages and the dispute's page in a browser. A dispute
  over only a part of a payment cannot be made in Stripe's test mode; its sums are covered by
  unit tests only.

## Piece 3c as built (4 December 2026)

Tom is a host in Australia. He collects A$84.55, and the bank details he gave Stripe are
wrong. Stripe accepts the payment; his bank sends it back some days later. The money is in
Tom's Stripe account again, while the app's books say "sent".

- **The app looks by itself, once a day.** For every payment to such a host's bank, the helper
  asks Stripe once a day what became of it, until Stripe has shown it as paid for ten days.
  (The plan above says "Stripe tells the app". Asking once a day does the same without a
  second connection from Stripe to the app that would have to be set up and kept safe.)
- **A payment that came back is written on the collection, and Tom is told** in a message and
  an email: "Your bank sent the payment back, so the money is in your Stripe account again.
  Nothing is lost." It asks him to check his bank details at Stripe, and says that he does not
  need to press "Collect earnings" again.
- **From the next day on the app pays it again, once a day, until a payment goes through.**
  Tom's earnings page says meanwhile: "Your bank sent the A$84.55 back … We try the payment
  again by ourselves, about once a day." If the next payment comes back too, Tom is told again.
- **Nothing else in the books changes.** The shares stay "sent": they were sent, and they are
  sent again. The 25-cent charge is not taken twice.
- Today's hosts are not touched: Stripe tries again by itself for them.

### Only my choices

- Asking once a day instead of being told by Stripe.
- The ten days a payment is watched after Stripe first shows it as paid, and the one day
  between two tries.
- The founders are not told about a payment that came back; only Tom is.
- A hold or a pause on Tom's account does not stop the second try: the collection was accepted
  and paid before, and the second try only finishes it.
- The words of the message and of the sentence on the earnings page.

### Astra's check

Astra read the code and made six points. All six are taken, the fifth in part:

1. **The same payment could have been made twice** if one run of the helper stood still over
   midnight and a second run took over. Now every try has one label at Stripe, and Stripe
   itself refuses to make the same try twice.
2. **Money taken back while the payment was on its way back.** Example: Tom's A$100 comes
   back; before the next try, A$40 is taken back out of his account for a refund. Then only
   A$60 is left, and a second try for A$100 would have failed every day, for ever. Now the app
   pays the A$60 that is still there and writes the A$40 down as "covered money that had been
   taken back", exactly as a collection does it. Tom's earnings page says so.
3. **A host who deleted the account** got no notice. Now such a host gets the email (while the
   address is still kept), asking them to write to us so we can help with the bank details.
4. **The ten days** were counted from the day Stripe expected the money to arrive. A payment
   that Stripe shows as paid late would not have been watched at all. Now the ten days start
   at the first look that finds it paid.
5. **Two runs of the helper at the same moment** could have tried again at once, without
   giving Tom the day to put his bank details right. Now the second run sees that the first one
   has just looked. Not taken: a second payment that Stripe accepts, the app fails to write
   down, and that comes back before the app's next look. Its notice to Tom could be lost; the
   money is safe and the next try is made as usual.
6. **A payment that a person cancels at Stripe** was treated like one the bank sent back, and
   paid again. Now the app leaves such a payment alone and writes a line in its log. (The
   automatic security check of the commit made the same point; its other point is number 2
   here.)

Astra found no change for today's hosts.

### CodeRabbit's review (pull request 247)

CodeRabbit made seven points. Four are taken, and one of them is a correction of this record:

1. **Two readings that are not of the same moment.** To see how much of the returned money is
   still there, the app asks Stripe what is in Tom's account and reads its own books. If a new
   payment for Tom was written down between the two, the app would have thought the returned
   money was gone and written it off. Now the books are read before and after Stripe is asked;
   if they changed in between, nothing is judged and the app asks again on its next round. The
   same is now done when Tom presses "Collect earnings".
2. **Another collection of Tom's that is being paid at that very moment.** Its money may have
   left the account while its shares still count as not collected, which would again make the
   returned money look gone. Now the second try waits until that collection is finished.
3. **One more look on the tenth day.** Looks are a day apart, so the last one fell on about
   the ninth day. Now there is one on the tenth day or just after it.
4. **A payment cancelled by a person** was asked about again every day, for ever. Now it is
   written down once and not asked about again.
5. **The sentence "until Tom earns more"** in "Left out" was wrong: new earnings are paid out by
   their own collections. Corrected below.

Not taken:

- After an error that is not a clear "no" from Stripe (an outage, say), the app tries again on
  its next round and not a day later. That is wanted: the try carries the same label, so
  Stripe never makes it twice, and trying again soon is how a lost answer is found.
- The daily looks run in the same round as the app's other money work and could slow it.
  That is one short question to Stripe for each payment of these hosts, once a day.

### Left out

- A payment that a person at Connect cancels in Stripe's dashboard is left to that person.
  Nobody should do that for these hosts.
- A host who never puts the bank details right: the app tries once a day for ever. The money
  stays in the host's own Stripe account.
- If so much was taken back that the rest is below Stripe's smallest payment (one pound in
  Gibraltar, one Singapore dollar in Singapore; the other four countries have no floor to speak
  of), Stripe refuses the try every day. New earnings do not change that: they are paid out by
  their own collections. That rest, less than a pound or a Singapore dollar, stays in Tom's
  Stripe account.

### What was run

- The real check in Stripe's test mode, on a private database (`scripts/host-way-call-check.ts`):
  341 checks passed for Australia, Japan, New Zealand, Hong Kong and Gibraltar, run again
  after Astra's points and again after CodeRabbit's. The new part
  runs for Australia, with Stripe's own test bank number for "this account does not exist":
  the payment comes back and Tom is told; an hour later nothing is tried; a day later the same
  amount is paid again and comes back again, and Tom is told again; A$5.00 is taken out of the
  account meanwhile; with the bank details put right the rest is paid, once, and the A$5.00 is
  written down as kept. One stand-in: the A$5.00 is taken by a reversal the script makes
  itself, in place of a take-back after a refund.
- For today's hosts: `scripts/payments-check.ts` passed on the same private database.
- 1,859 unit tests, the type check and the lint pass.
- **Not looked at by eye:** the message and the sentence on the earnings page in a browser.
- **Not tried at all:** a payment that Stripe first shows as paid and that comes back days
  later (Stripe's test bank fails within seconds), and the email to a host who deleted the
  account (its words are covered by a unit test only).
