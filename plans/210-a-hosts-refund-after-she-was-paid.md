# Plan 210: a host gives a refund after she was paid

**Status:** a plan only. Nothing is built. Written 1 January 2027, for decision 8 of
`plans/209-paid-automatically-every-week.md` ("Refunds stay with the host"). It changes how money moves, so
it goes through the plan flow first. Two plans were written independently, one by the builder and one by
Astra (GPT-6.3 Astra, effort high), each after its own reading of the code and of Stripe's pages. This is
the third, made from both; the last section says what came from where.

## What the founder said (1 January 2027)

- "regarding refunds, I will to keep that the hosts do the refunds ... hosts must be the ones to determine
  the refunds."
- Shown this: "Hana gives that late refund herself, out of her earnings that have not been sent yet. She was
  paid $40 for Sam's call last Tuesday and has $95 waiting this week. She refunds Sam, and her next payment
  is $40 smaller. We never pay for it. If she has less waiting than the refund, the screen says she cannot
  yet." he said: "i like this".
- "it shouldn't go through me, if the host doesn't have the funds to pay that refund, then she should earn
  enough to pay for it."
- "you then should really investigate deeply and throughly, involve astra also to make sure that you can
  build it safely."
- On hosts outside the United States: "investigate deeply and throughly. if it truly doesn't work in other
  countries. then we don't give hosts the options to do it in those countries."
- Later the same day, on what a host sees when she can no longer refund: "wouldn't it be easier to not even
  show the refund button after that window?"
- "I think there should be a window where the host from USA and Hungary also shouldn't be able to refund
  any longer. what do you and astra think the window should be? 14 days? 30 days?" The builder and Astra
  both answered 30 days; the founder: "also the 30 days thing or whatever else that we have decided"."

## The answer

**Safe for hosts in the United States and Hungary. Not shown to be safe anywhere else, so not offered
there.** Both investigations agree on the first half. On the second they did not: the builder's first
draft offered it everywhere, and Astra's plan showed why that draft was not safe. Astra's view is taken.

**Why it is safe for Hana, in the United States.** Her earnings that have not been sent are still with
Creator Blvd. Sam paid $42.38 for a call; Hana's share was $40.00 and went to her bank last Tuesday. She
has $95.00 ready now. She refunds Sam in full.

- $40.00 of her $95.00 is set aside first, in our books. Only then is Stripe asked.
- Sam gets his $42.38 back from Creator Blvd's balance at Stripe.
- Her next weekly payment is $55.00. The $40.00 never left us, so nothing has to come back
  from her bank or from Stripe.
- With $39.99 ready, nothing happens: no request goes to Stripe.

**Why it is not offered to Tom, in Australia** (and in every country but those two). Tom's money sits in
his own Stripe account from the moment the guest pays. Stripe has a request that pays the guest back and
takes the host's part out of his account in one step, and the app uses it today for refunds before he is
paid. But:

- **Stripe does not refuse when the money is not there.** It pays the guest anyway, Tom's account goes
  below zero, and in the end Creator Blvd carries it. This was seen twice in Stripe's test area: plan 78
  on 3 December 2026, in six countries, and plan 182 on 27 December 2026 ("A$20 was refunded after Tom had
  collected. His empty Stripe account became A$18.82 negative"). Plan 47 had seen the same kind of request
  accepted on 20 November while the account's money was still "pending". Stripe's own page says such a
  request is refused when the account is short, which is why the tries below are still worth making.
- So the only guard would be the app's own look at his balance just before. That look is not a guarantee:
  the balance also holds money that is not free (calls whose guest may still ask for a refund, a payment
  to his bank that was accepted and not yet made), and the app cannot hold Stripe's balance still between
  the look and the refund.
- If such a refund fails later, the money comes back to Creator Blvd, and Creator Blvd cannot send money
  to these hosts through Stripe. It would have to be paid by hand.

The way back in is named under "How it is checked": tries in Stripe's test area. If they show a request
that Stripe itself refuses when the account is short, a second piece can offer it there.

**What "we never pay for it" means exactly.** Creator Blvd never pays the host's part of a refund she
gives. Two costs stay as they are with every refund today: our own fee goes back to the guest in the same
proportion, and Stripe keeps the card fee of the first payment (about $1.53 on $42.38), which we carry.

## The rule

1. A guest's 24 hours to ask and a host's 24 hours to answer stay as they are.
2. A host can refund a call paid by card **after she was paid for it, until 30 days after the call
   ended**, when that payment was made through Creator Blvd's account (the United States, Hungary). Sam's
   call ended on 3 March at 10:30 PM: Hana can refund it until 2 April at 10:30 PM. The 30 days are for
   a refund of her own free will only: a guest's refund request that she has not answered stays hers to
   answer, with a refund too, however old it is. The 30 days are the
   founder's; that they count from the call's end is the builder's and Astra's. It follows the payment, not where she
   lives today: a host who moved keeps it for her older payments.
3. **She needs what her share of that call loses**, in earnings that are ready and not already set aside.
   The whole of it, also when the earlier payment carried the 25-cent payout fee (otherwise Creator Blvd
   would pay 25 cents of every such refund). If she has less, the refund is refused and the line says how
   much she needs and how much she has. She can refund less, or earn it first. Nothing goes through the
   founder.
4. **Set aside first, then Stripe.** The amount is set aside in the same step that writes the refund down,
   with her account locked the way a collection locks it. It stays set aside while Stripe's answer is not
   known, and is let go only when Stripe has clearly said no. **While Stripe's answer to such a refund is
   not known, no collection of hers is made**, by her press or by the weekly payment (the weekly payment
   tries again the next day). So nothing is ever taken for a refund that then does not happen.
5. **Her next payments take it first**, whether she presses "Collect earnings" or the weekly payment runs.
   A payment can take a part: with $40.00 set aside and $25.00 ready, all $25.00 goes there, nothing is
   sent, no payout fee is taken, and $15.00 waits for the payment after. With $95.00 ready, the weekly payment
   sends $55.00 (a press on "Collect earnings" sends $54.75: it carries the 25-cent fee). The refund itself costs no payout fee.
6. **Money set aside cannot be spent twice.** A refund she gives of her own free will on a call she was
   not paid for yet is refused when it would leave her less ready than is set aside, or, when she is short
   already, when it would make her shorter. (Hana refunds Sam out of Amy's call, then refunds Amy too: the
   second is refused, or lowered.) **Her answer to a guest's refund request is never refused by this:** a
   call with an open request is held and never counted as ready, so answering it takes nothing away.
7. "Ready" here means what a collection would take at that moment, in the same place and money.

## What the host sees

No new page and no new button. The folded line "Refund" on the call's page stays after she was paid,
until the 30 days are over. Today it disappears on the website when she is paid, and the apps say "The host
has already been paid for this call. A refund now has to go through support."

She opens it, types the amount, presses "Refund". In the same place, never in the middle of the screen:

> **Refund Sam $42.38?**
> $40.00 will come from your earnings. Your current earnings will have $55.00 left.
> **Yes, refund** · **Cancel**

(The founder, 1 January 2027, on the first wording "$40.00 comes from your earnings. $55.00 is left.":
"something like 'Refund Sam $42.38? $40.00 will come from your earnings. So your current earning will have
$55.00 is left.' ... so it is clear." The words above are his, with the grammar set right; he has not yet
seen them in this form.)

- With too little: **"You need $40.00 in earnings that are ready. You have $30.00."**
- After it: her ready earnings read $55.00, and the line beside "Collect earnings" says what she will be
  sent, $54.75, so she never reads a number she will not get. On the payment that follows, under Earnings:
  **"$40.00 went to a refund you gave."**
- For a call she was not paid for yet, the hint loses its first sentence ("You can refund until your share
  is sent to you."), which is no longer true.
- **When she can no longer refund, the line "Refund" is simply not shown**, on the website and in both
  apps, and the server refuses it too: after the 30 days for Hana; once she was paid for Tom, in every
  other country. No sentence takes its place. The words "has to go through support" go.
- The guest gets the refund email that exists. No new email to anyone.

The same in the phone apps. An app too old to show the question gets no late-refund form, and the server
refuses a confirmation without the two amounts.

## How it is built

**Part A: the tries in Stripe's test area**, before anything else (see "How it is checked").

**Part B: the books** (`src/db/schema.ts`).

- One small table, one row for each such refund: the refund, the host, the place and money of her earnings
  (`collect-place.ts`), the amount, and whether it is set aside, taken or let go. One row at most for a
  refund. And under it, one line for each collection that took a part of it, with how much: a refund can
  be paid for by several collections.
- One field on `refunds` that marks it "by the host, from her earnings", apart from a refund by Creator
  Blvd after collection. `writeRefundDebt` (`disputes/takeback.ts`) leaves these alone: no row in
  `host_debts`, no notice, no 14 days, no reversal at Stripe. She asked for it herself.

**Part C: the refund** (`refunds/give-back.ts`, `payments/actions.ts`).

- One step, in the order of locks a collection uses (`collect.ts`: the host's row first; today's
  `refundPlan` takes the payment first, which would risk two steps waiting on each other for ever). In it:
  is the payment one of hers, paid through our account, charged, not disputed, with no other refund of it
  under way, no more than 30 days after the call's end; what her share loses (`pricing.ts`,
  `splitAfterRefunds`, from the totals, so a cent of rounding is never taken beyond what she saw); what is ready (the judgement `collect.ts` makes) less what
  is set aside; the row written; the refund's money action written (`operations.ts`).
- Only then is Stripe asked, with the request that exists for a refund by Creator Blvd after collection.
- The confirmation carries the two amounts she saw. If either has changed, she is asked again.
- One such refund of a payment at a time.

**Part D: every other money step knows about it.**

- `collect.ts`: a collection takes what is set aside first, carried by its shares the way the payout fee
  is (one new field beside `payoutFeeCents`, one new kind of line in the books). What counts as taken is
  what really was: if Stripe refuses the transfer of a $70 share that carried $40, that share is ready
  again and the $40 is still set aside. A share that went whole to a refund has no transfer to wait for,
  so it is finished in the books at once.
- **The part a share carried counts as sent to her.** Amy's $25 share went whole to Sam's refund, so
  Stripe transferred nothing for Amy's call. If Amy's bank later disputes her payment and wins, today's
  code would find nothing sent and ask nothing back (`disputes/takeback.ts`, `sharesWithoutRow`: only a
  share with a transfer above zero), although Hana had the use of that $25. So wherever the books ask what
  a host was sent for a call (a lost dispute, a refund by Creator Blvd after collection), the carried part
  is added. What she then owes follows the take-back that exists, with its notice and 14 days. It cannot
  all be taken from Amy's own transfer; the transfer of the call she refunded (Sam's) was left whole and
  has room, though not always: if Sam's $40.00 share carried the payout fee, $39.75 was transferred; and
  if Sam's share had itself gone whole to an earlier refund, there is no transfer at all. So the other
  way of getting it back (out of her next payments, with the same notice) must be able to carry all of
  it. The exact
  steps are settled with Astra on the day this part is built. `collect-preview.ts`, the
  sending to a deleted or silent host (`uncollected.ts`) and the weekly payment of plan 209 read the same
  number. The weekly payment does not "wait while she owes money" for this: it is what pays it.
- A refund by the host of a payment not yet sent, of any kind (a card call, member time, a thank-you, a
  contribution): the check of rule 6.
- `disputes/takeback.ts`: these refunds are left out of the search for refunds that still need a take-back
  (`refundsWithoutRow`), or a deleted account would wait for ever; they stay in the count of what a
  share already lost (`reductionsOn`).
- A refund that Stripe reports as failed later (`stripe-events.ts`, `undoFailedRefund`): see "What can go
  wrong".
- `profiles/wiping.ts`, the earnings pages and the statement count what is left after the set-aside, and
  say where it went, once.

**Part E: the screens**, website and both phone apps (`src/lib/call-page/refund-words.ts`,
`src/lib/home/refund-words.ts`, `src/lib/refunds/refusal-words.ts`, `src/lib/app-door/refund.ts`,
`mobile/src/results/refund-box.tsx`). Languages follow when the founder says "translate".

## What can go wrong

- **Stripe says no at once:** the set-aside is let go in the step that records the no.
- **Stripe's answer is lost:** the set-aside stays; the helper asks Stripe what became of the refund, as
  it does for every refund today (`jobs.ts`, `refund-tries.ts`). Until it knows, no collection of hers is
  accepted (rule 4; checked under her lock in the step that accepts a collection, beside the check for a
  collection without its answer). CodeRabbit: otherwise a collection could take the $40.00, Stripe could
  then say no, and letting the set-aside go would not give her the $40.00 back. This way there is nothing
  to give back. Stripe answers a refund at once almost always, so the wait is minutes, and rare.
- **The refund fails days later** (the guest's card no longer exists). The money comes back to Creator
  Blvd, and the guest is still owed it (Host Agreement 8.5). Today's code would then undo the refund in
  the books and give Hana her $40.00 share back (`undoFailedRefund`). For these refunds it must not: the
  refund stands in the books, Sam goes on the list "Owed by hand" for his $42.38, Hana's $40.00 stays
  used, and no second refund of it can be started. Her $40.00 goes back to her only if it turns out that
  Sam is not owed after all. This one rare case is not automatic today either. Two things to keep apart
  when it is built: the books hold both what Sam is owed ($42.38) and what Stripe really refunded (then
  nothing), because settling a later bank dispute compares Stripe's refunded total with the app's
  (`disputes/takeback.ts`); and when the refund failed *because of* a bank dispute, nothing is owed to Sam
  by hand while the bank decides.
- **Two presses, or a press while a collection runs:** her lock. Whoever is first wins; the other sees
  the smaller number.
- **A bank dispute, or a refund by Creator Blvd, on a call whose share already went to a set-aside**
  (after her next payment took it): see part D, "counts as sent to her".
- **A bank dispute, or a refund by Creator Blvd, on a call whose earnings backed the set-aside**, before
  her next payment. She then has less ready than is set aside. Her next payments fill it first. If she
  never earns again, Creator Blvd carries it, exactly as it does today when a call is disputed after she
  was paid for it. A host cannot start this herself (rule 6).
- **A bank dispute on the refunded call itself.** Stripe lets a guest's bank dispute the whole payment
  even after a part of it was refunded, and a refund that is still on its way can fail because of the
  dispute. The rule of today stays: a guest is never paid twice (`refund-tries.ts`), and the refund she
  gave counts in what her share already lost, so nothing is taken from her twice.
- **She deletes her account:** what is set aside is taken by the sending of what is left to her.

## What is not built, and why

- **Hosts paid from their own Stripe account** (every country but the United States and Hungary). Not
  shown to be safe; see "The answer". The founder's rule: then they do not get it.
- **Time of a member's call, thank-yous, project contributions.** Each ends in its own way (plan 50,
  parts 1 and 2). A second piece.
- **A refund paid now and earned later.** The founder: she earns it first.
- **A refund that goes out by itself once she has earned enough.** She decides at the moment she presses.
- **Collecting in order to refund.** No payment to her bank and no payout fee are needed for a refund.
- **A list of which earning paid for which refund** (Astra's plan). See the last section.

## The agreements that change

The founder, 1 January 2027: "the legal agreements should probably change too because of all these
changes, so should we make a note of that?" New versions, made from those of 31 December 2026, in the same
change that builds part C to E. No email about a changed agreement (plan 91).

- **Host Agreement 8.2.** Today: "you can still give a refund from your earnings page until you have
  collected that money. After you have collected it, only Connect can refund the customer". New: for a
  **call paid by card** through our account she can give it until 30 days after the call ended, out of
  earnings not yet sent; for a payment made in her own name, and for everything that is not a call paid
  by card (time of a member's call, a thank-you, a contribution), until she was paid for it, as today.
  And the short version. (CodeRabbit: "a payment made through our account" alone would have promised
  more than is built.)
- **6.4 and 6.5.** The refund takes the whole loss of her share, also when the earlier payment carried the
  payout fee, and costs no payout fee itself.
- **7.2, 7.4 and 7.7.** Earnings can be set aside for a refund she gave, and her next payment is what is
  left after that.
- **8.5.** A refund the guest's bank sends back stays owed to the guest, and her earnings stay used for it.
- **9.2 to 9.4a.** Her own refund is not a take-back: no notice, no 14 days. A later lost dispute on a call
  whose earnings paid for it is a take-back, with both.
- **Section 21** (payments made in her own name): she can refund until she was paid; nothing after.
- **Payment Terms 9.4 to 9.6** (what a guest reads): 9.4 says a host can still choose to give money back
  after it was taken; it gets the two limits (30 days; until the host was paid).

## For the lawyer

`docs/for-the-lawyer.md`, section 162.

## How it is checked

**Tries in Stripe's test area, before building.**

- *Hana (United States), and once with a Hungarian test host.* Sam's call is charged and her share sent
  and paid out. Two newer charges, shares $25 and $70. Sam is refunded $42.38 with no reversal. Then only
  $55 of the newer shares is transferred, less the payout fee. To see: Sam has his money, the old transfer
  is untouched, our balance is down by our fee and Stripe's card fee and nothing more. And the same while
  our own balance is too low, to see what Stripe does with the refund then.
- *A refund that fails later*, with Stripe's test cards for that: pending then done, done then failed, the
  same notice twice.
- *Tom (Australia, and one euro country), only to decide whether a second piece is possible.* After his
  money has left for the bank: a refund that takes his part back with the account empty; one cent short;
  exactly enough; enough only as "pending"; enough at the look and then less. **One refund accepted with
  the account below zero, even for a moment, and the answer for these countries stays no.** Stripe is also
  asked in writing why its page says such a refund is refused while the tries show it is accepted.

**Then:** Astra reads this plan, and the code of each part when it is built. A real check script,
`scripts/refund-from-earnings-check.ts` ($95 ready and $40 used; exactly $40; $39.99; a part refund with
its cent of rounding; a payment that carried the payout fee; two presses; a press and the weekly payment
at Tuesday 4:00 AM; a refund of the call whose earnings were used; a no from Stripe, a lost answer, a late
failure; a host who moved; an Australian host whose request reaches the server without the screen). The scripts
that watch today's rules are run again (`owed-check`, `payments-check`, `host-way-call-check`,
`dispute-takeback-check`). A real try in the browser and on both phones.

## For the founder to decide

Already yours: hosts decide refunds; she earns it first; 30 days; no "Refund" line once it is over; no
country where it is not safe; and the weekly payment in every country ("I think all countries should have
the same auto weekly pay", 1 January 2027). So in the other countries a host's own refund ends when she is
paid, about a week after the call; refunds a guest asks for are not touched, in any country. Still open:

1. **United States and Hungary now; every other country without it.** The tries at Stripe decide whether
   a second piece can add them.
2. **The amount:** the whole loss of her share, also when the earlier payment carried the payout fee.
3. **The sentences** under "What the host sees".

## The two plans this one was made from

**Taken from Astra's plan:** that the builder's draft was not safe outside the United States and Hungary,
and why (above); set aside **before** Stripe is asked, and kept through an unknown answer; not a row of
`host_debts`; the whole loss of her share and not the take-back's cap; the second case (refunding the
call whose earnings were just used); the order of locks; the question with both amounts, and the server refusing an old app; the refund that fails later stays owed to
the guest; that "we never pay" has two honest limits; the tries at Stripe; the agreement sections.

**Taken from the builder's plan:** the set-aside is **one amount for the host**, taken by her next payment
the way the payout fee is. Astra's plan keeps a list of which earning paid for which refund, and then has
to teach the dispute code, the refund code and the deletion code about earnings that are partly used. With
one amount none of those payments changes until a collection takes it: a dispute or refund on one of them
before that simply leaves her less ready, and rule 5 fills it. After the collection, the share that
carried it must count as sent by that much (part D); Astra's list needs the same addition. Also the builder's: any ready earnings count,
not only card calls; and the short screen lines.

**Not taken from the builder's plan:** offering it to hosts with their own Stripe account on the strength
of a look at the balance; the amount capped at what was sent; writing the set-aside only when Stripe
confirms.

## Astra's check of this plan (GPT-6.3 Astra, 1 January 2027)

A first run was stopped by the provider's filter after it had named one gap (a share that went to a refund
has no transfer, so a later lost dispute on it would ask nothing back: now "counts as sent to her" in part
D). The second run finished: "Keep the one amount per host, place and currency. It can balance without a
list of which earning paid which refund." It walked a collection accepted before the refund, two places, and
a ready share that is held again, and found the totals right. Five points to add, all taken:

1. A collection can take only a part, or its transfer can be refused: what each collection really took is
   written down (part B, rule 5, part D).
2. A refund that fails days later needs its own bookkeeping; today's would hand her share back ("What can
   go wrong").
3. The refunded call's transfer does not always have room for all of it (part D).
4. Rule 6 could have refused her answer to a guest's request: it now refuses only a refund that leaves her
   shorter, and never an answer.
5. A bank dispute can meet a refund on the same payment ("What can go wrong").

And smaller ones: "card money has arrived at Stripe" is not something the code knows today and not needed
for the books, so rule 7 lost it; the exact order of locks (the person, her host settings, months,
contributions, calls, payments) is for the day it is built; two earlier tries showed an account below zero,
not three; she is sent $54.75, not $55.00.

On the 30 days Astra was asked separately and answered 30 days from the end of the call: with 14 she would
have about one week after her payment to earn the money, with 30 about three. It also found that the limit
removes nothing from the build; it makes the rare cases rarer.

**A last short look** (the same day, after these were written in): three more, all taken. A refund that
failed and a bank dispute on the same payment need the two totals kept apart; the refunded call's transfer
can have no room at all; and an unanswered request can be older than 30 days, so her answer to it is not
under the 30 days.

## CodeRabbit's review (2 January 2027, pull request 836)

Two points, both taken: no collection while Stripe's answer to such a refund is not known (rule 4), and
the new Host Agreement 8.2 speaks of a call paid by card only.

## The tries at Stripe (2 January 2027), before any code

All in Stripe's test area, with a throwaway script that is not in the repository. None failed. The founder
was told the results before the first line of code.

- **Hana (a United States test host), and the same with a Hungarian test account.** Sam paid $42.38; her
  $40.00 share was sent. Two newer payments with shares of $25.00 and $70.00. The refund of $42.38 with no
  take-back from her account was accepted at once. Her old transfer afterwards: $40.00, nothing taken
  back. Then only $54.75 was sent for the newer shares ($95.00 less $40.00 less the $0.25 payout fee). Our
  own balance lost our fee on Sam's call, and Stripe kept its card fee of Sam's payment ($1.53). Nothing
  more.
- **The same while our own balance was too low.** Stripe did not refuse: the refund was accepted and our
  available balance went below zero. (Stripe's pages say a real refund can stay "pending" until there is
  money; the test area did not do that.)
- **A refund that is late.** With Stripe's test cards: "pending" and two minutes later "succeeded"; and
  "succeeded" and two minutes later "failed", with the money back in our balance. The same notice does
  arrive twice.
- **Tom (Australia, and Belgium for the euro).** A refund that takes his part back out of his own account
  was accepted in all five cases (account empty; one cent short; exactly enough; enough only as
  "pending"; enough at the look and then paid to his bank), and his account went below zero. So the answer
  for these countries stays no, as the plan says.
- **Not done:** the question to Stripe in writing (why its page says such a refund is refused). That is a
  message from the founder's Stripe account.

## What was built

The founder, 2 January 2027: "you can break parts into smaller parts if you need to". Plan 210 is built in
pieces, each its own pull request.

### Piece 1 (2 January 2027): the books, the refund's step, and collections that know about it. On no screen yet.

Nothing a host or a guest can see or do has changed: no screen and no phone app calls the new step, so
no amount can be set aside until the later pieces are merged.

- **The books** (migration `0182_set_aside_for_refund.sql`). `earnings_set_asides`: one row for a refund
  (its id is the refund's), with the host, the place and money of her earnings, the amount, and whether
  it is set aside or let go. `set_aside_takes`: one line for each share of a collection that carried a
  part of it. A line counts by what became of its share: on its way while the share's money action is
  started, taken when it succeeded, nothing when Stripe refused the transfer. So "what was taken is what
  really was" needs no second writing. `refunds.from_earnings` marks the refund.
  `payments.refund_carried_cents` and `collection_items.refund_carried_cents` say what a share carried,
  beside the payout fee; the ledger has a new kind of line, `refund_carried`.
- **The refund** (`src/lib/payments/refund-from-earnings.ts`; `refundPlan` in `actions.ts`).
  `fromEarningsQuestion` works out the two amounts of the question ("$40.00 will come from your earnings.
  Your current earnings will have $55.00 left."); `refundFromEarnings` is the confirmation and carries the
  two amounts she saw. One step, in a collection's order of locks (her person's row, her collection row,
  then the payment): the payment is hers, paid through our account, charged, sent, not disputed, with no
  other refund of it on its way, no more than 30 days after the call's end; what her share loses; what is
  ready, judged as a collection judges it, less what is set aside; the row and the refund's money action
  written. Only then is Stripe asked. If either amount has changed, she is asked again. A no from Stripe
  lets the set-aside go in the step that records the no.
- **Collections** (`collect.ts`, `pricing.ts` `carriedBy`). A collection takes what is set aside first,
  carried by its shares, the share with the smallest id first; the payout fee and what is sent are counted
  on what is left. A share that went whole to a refund is finished in the books at once. No collection of
  hers is accepted while the answer to such a refund is not known (rule 4). The sends the app starts by
  itself (the weekly payment, a deleted account, a silent host) may make a collection that sends nothing
  and only pays the set-aside down; her own press never does (see the choices below).
  `collect-preview.ts`, the weekly payment's look and its "could not send" message, and the reminder that
  earnings wait all count what is set aside off.
- **The take-back** (`disputes/takeback.ts`): these refunds are left out of `refundsWithoutRow` and
  `writeRefundDebt`, and stay in `reductionsOn`. A refund that was still on its way and that Stripe then
  refuses lets its set-aside go.
- **The sentence** "You need {need} in earnings that are ready. You have {have}." is in
  `refunds/refusal-words.ts`, with the founder's words.

**Choices that are the builder's, for the founder to know:**

1. **The 30 days count from the call's real end**: the end it was booked to have (with time added during
   it), or the moment one of the two ended it for both, when that came first. Not from the moment the
   call's room was cleared away, which can be hours later.
2. **Her own press on "Collect earnings" never makes a collection that sends nothing.** When all that is
   ready is set aside, her box shows nothing to collect. The weekly payment (or the send to a deleted
   account) then takes it.
3. **Sentences the server answers with when the screen is passed by** are ones that exist: "A refund for
   this call is on its way…", "This is no longer as the screen showed it…", and, for a collection while
   a refund's answer is not known, "Your last collection is still being finished. Please try again later."
   No new sentence was written.
4. **While a bank's dispute message waits to be handled, or a collection of hers has a transfer without
   its answer, she cannot give such a refund** (minutes; she reads the sentences a collection reads then).
   Otherwise a share could be counted as ready in the instant it is sent.

**Checked.** `scripts/refund-from-earnings-check.ts`, in Stripe's test area on a private database: $95
ready and $40 used; exactly $40 and $39.99; two part refunds with their cent of rounding; two presses at
once and the same request twice; a press and the weekly payment at once; a no from Stripe and a step that
stopped before Stripe; who cannot (an Australian host whose request reaches the server, 30 days, another
host's call, a call not yet paid for, a disputed payment, a waiting dispute message, a collection without
its answer); a transfer Stripe refuses takes nothing; and a last add-up of every cent. Unit tests,
`payments-check`, `weekly-payment-check`, `dispute-takeback-check`, `owed-check`, `refunds-check`,
`earnings-reminder-check` and `host-way-call-check` were run again.

**Astra read the code three times.** First read: 13 points, all taken (among them: a refused transfer could free
its set-aside after a second collection had read it as paid; a share counted as ready in the instant it
was sent; a refund on its way that fails kept its set-aside; the 30 days counted from the room's
clean-up; a fee-only share charged 25 cents when nothing was sent). Second read: the 13 were closed but
for one, and 8 new points. Taken:

- The earnings that pay for a refund are now locked and judged by the very step a collection uses
  (`lockReadyShares` in `collect.ts`, taken out of `acceptCollection` for both): a refund of one of those
  earnings that finishes at that moment, or the $1,000 rule's count, either is seen or waits.
- The confirmation must carry the id its screen made, so a press sent twice is one refund.
- A weekly collection whose only success was a share that sent nothing (it went whole to the refund) while
  Stripe refused its transfer is not that week's payment: the week is tried again.
- A share that went whole to a refund does not lend its age to a small rest: 50 cents that became ready
  yesterday still wait.
- A silent host's send is tried for the refund's sake only when everything ready goes to it.
- The weekly look reads her earnings with the step's own connection.
- And one the builder found on the way: her page was drawn before she gave the refund, and she presses
  "Collect" on it. In US dollars a press takes what is ready without comparing figures; now, when
  something of it goes to a refund, the figures must be the ones she read, or she reads the new ones first.

Third read, of those fixes: the collection's own step is what it was, lock for lock; two points. Taken: a
confirmation that names another host's payment is refused before any lock is taken (two hosts naming each
other's payments at the same moment could each have waited for the other). Not taken: see the third point
below.

**CodeRabbit's review (2 January 2027, pull request 840): two small points, both taken.** The same
confirmation sent again after it went through is answered "done" before anything is asked that only a new
refund must pass; and the module record says "$55.00 is left" rather than "her next payment is $55.00" (a
press sends $54.75).

**Three of Astra's points not taken in this piece, and why.**

- *A collection that sends nothing still asks for a payout account that is ready.* Hana has $40.00 ready,
  $40.00 set aside and a payout account Stripe has paused: the weekly payment does not take the $40.00
  until the account works again. Nothing is lost: the amount stays set aside and her share stays hers and
  reserved. It matters for a deleted account, which belongs to the piece that handles deletion.
- *A page or an email can read her earnings and what is set aside a moment apart* (a collection accepted
  exactly between the two reads). The page is a look and the press judges again; the two emails (the
  reminder, "could not send") already had this moment before this plan, for a collection accepted just
  after they read her earnings. Not worth a second kind of database step.
- *A phone app from before plan 182 sends no figures with its press*, so the new "figures must be the ones
  she read" cannot hold for it: on a screen drawn before she gave the refund it reads "$69.75" and sends
  $29.75. Refusing a press without figures would lock such an app out of collecting for as long as
  anything is set aside. What is sent is what is hers; the screen is right again when it is opened again;
  and both apps get the new screens in this plan's last piece.

**Not in this piece, and why** (all in the pieces that follow, before any screen shows the refund):

- "The part a share carried counts as sent to her" in a lost dispute or a refund by Creator Blvd, and how
  that part is got back (settled with Astra on 2 January 2027: never from the refunded call's transfer;
  one take-back with its notice and 14 days, paid out of her next payments).
- A refund that fails days later (today's `undoFailedRefund` would still undo it).
- Rule 6 for a refund of a payment not yet sent.
- Her account's deletion, the earnings pages and the statement.
- The screens on the website and both phone apps, and the new agreements.

### Piece 2a (2 January 2027): money set aside cannot be spent twice; a refund that fails days later. On no screen yet.

Still nothing a host or a guest can see: no screen calls the refund from earnings, so nothing is ever set
aside and both rules below never bite until the last piece.

- **Rule 6** (`src/lib/payments/not-spent-twice.ts`). A refund a host gives of her own free will on a
  payment she was not paid for yet is refused when what her share of it loses is more than what is ready
  and not set aside. Hana has $40.00 set aside for Sam and only Amy's $40.00 ready: refunding Amy is
  refused. With $70.00 more ready it goes through. A payment that is not counted as ready just now (held by
  a refund request, not due yet, in her own Stripe account) takes nothing away and can always be given
  back. While money is moving on the payment itself (an earlier refund of it on its way) she is asked to
  look again in a minute. Her collection row is held first, before the payment, as a collection holds it. Wired into every
  way a host gives money back before she was paid: a card call (`refundPayment`), member time
  (`giveTimeBack`), thank-yous and project contributions (`refundContribution`). **Her answer to a guest's
  refund request is never refused by it**, also for the second payment of a call with two payments: the
  step that carries her answer out says so itself, after it has checked the request.
- **The refusal she reads** is the founder's sentence for too little, with the two numbers of this case:
  "You need $40.00 in earnings that are ready. You have $0.00." (what Amy's refund takes from her share,
  and what is ready and not set aside). The plan gave no sentence of its own for this case; **the builder
  reused this one, and the founder is told.**
- **A refund out of her earnings that fails days later** (`undoFailedRefund` in `disputes/takeback.ts`).
  It is not undone. The refund stays in the books as done, marked as failed late; the payment still counts
  as refunded, so no second refund of that money can be started; her $40.00 stays used; Sam goes on the
  list "Owed by hand" for his $42.38, once, however often Stripe's message comes; and the founders get an
  email that says exactly this (a new wording for them: the one that exists says "the app has undone its
  record", which would be wrong here). When Stripe says it failed because of a bank dispute, nothing is
  owed to Sam by hand while the bank decides.
- **Two totals kept apart.** The books say Sam was refunded $42.38; Stripe then says nothing was. Wherever
  the app's total of refunds is held against Stripe's (`refundTotalsApart`, `writeDebt`, `writeRefundDebt`),
  and in the proof written for a bank (`disputes/evidence.ts`), such a refund is taken off first
  (`cameBackCents` in `set-aside.ts`).

- **On the call's page**, Sam and Hana read the line that exists for a refund that failed: "Refund of
  $42.38 by the host: did not go through". (The row "Refunded $42.38" above it stays: that is the books.
  What else the two should read there belongs to the screens, the last piece.)

**Astra read the code twice (2 January 2027).**

*First read, six points.*

1. *Two refunds one after the other got past the rule*: a first refund of $1.00 on its way made Amy's call
   "not ready", so a second one of the rest was not looked at. Taken: while money is moving on the payment
   (or on another payment of the same contributor) and something is set aside, her own refund is answered
   with the sentence that exists for that, "A refund for this call is on its way. Look again in a minute."
   (for a contribution: "Please open the page again. Nothing was refunded.").
2. *Another refund of hers that finishes in the same moment could be counted although its money had just
   gone.* Taken: her earnings are looked at twice, and a payment counts only if it is ready both times, at
   the smaller amount.
3. *Her answer to a request with two payments*: after the first payment is refunded the second is "ready"
   for an instant, and a refund after she was paid, confirmed in another window in that instant, could be
   backed by it. **Not taken**: it needs two presses of hers in the same second, and what comes of it is
   the case the plan accepts (she has less ready than is set aside; her next payments fill it first).
4. *One cent*: when an earlier refund of the same payment failed late, the amounts of her refund from
   earnings were worked out again, and could differ by a cent from what was set aside. Taken: they stay.
5. *An old deadlock*, not of this plan: giving member time back and closing an account took a person's row
   and a membership in opposite orders. Taken: the two people's rows come first there now.
6. *A refund that came back still read as sent.* Taken for the call's page (above). The founders' pages
   ("All of it has been refunded", the answer after a refund form) are left for the last piece, with the
   screens: no refund from earnings exists until then.

*Second read, seven points.* Four were about the fixes and are taken: the first fix of point 2 read her
earnings over a second database connection, which could have made the whole app wait when ten hosts did
this at once (now the two looks above, on the step's own connection); two contributions of one person
refunded one right after the other (point 1's answer now covers it); a refund refused with the wrong
sentence when the payment was not ready anyway (it now reads "look again in a minute"); and the refunds
after a refund from earnings were a cent too high when reworked (point 4). The member's row in the old
deadlock (point 5) is taken too. **Two not taken:** *a share that carried part of a refund counts as sent
when an ordinary refund of it fails late* is the next piece, as planned (nothing carries anything until a
screen exists); and *a cent between what was set aside and what is written as her loss, when an earlier
refund of the same payment fails in the seconds her own refund is on its way* moves no money.

**CodeRabbit's review (2 January 2027, pull request 841): five small points, all taken.** Nothing is read
of her earnings when nothing is set aside; a call that is held for another reason than a refund on its way
(a call reported with "Someone else took my call") follows the "not ready" rule and is not answered with
"look again in a minute"; in giving member time back, the people's rows are held before her collection row;
the check script proves one email for each founder; and the lawyer's note names the bank-dispute exception.

**Checked (2 January 2027), on a private database with Stripe's test area.** Unit tests (366 files, 5276
tests), types and lint clean. `scripts/refund-from-earnings-check.ts --payouts`: 91 checks pass (parts 10
and 11 are this piece: Hana refused for Amy's refund, also for a small part, also while an earlier refund
of Amy's call is on its way; let through with $70.00 more ready; a call that is not ready yet can be
refunded; a refund that fails late stands, Sam is owed by hand once although Stripe's message came twice,
her next press still sends $54.75; failed because of a bank dispute, nothing is owed by hand). The older
scripts of what this touches pass whole: `refunds-check` (117), `tip-check --payouts` with the website
(156), `dispute-takeback-check` (124), `owed-check` (158), `payments-check --payouts` (172),
`disputes-check` (72). Two scripts have checks that fail on main already and are not of this plan:
`contribution-check` (two checks that read the source do not know the address plan 182 added, 328 others
pass) and `member-calls-check` (journey 16, 381 others pass).

**Not built in this piece, and why.**

- *Her $40.00 going back to her when it turns out Sam is not owed after all.* The plan: "This one rare
  case is not automatic today either." The founders' email says it is theirs to do by hand.
- *A hand payment that starts by itself once a bank dispute is decided against the guest.* Today's late
  failure of an ordinary refund does not do that either; the founders are told that the dispute decides.
- *Member time and contributions are not played by the new script* (they need a membership and a project;
  the scripts that own those, `member-calls-check`, `tip-check`, `contribution-check`, were run again with
  the rule in place, and the rule itself is played with card calls).

### Piece 2b (2 January 2027): the part a share carried counts as sent to her. On no screen yet.

Amy's $40.00 share went whole to Sam's refund, so Stripe transferred nothing for Amy's call. Now Amy's bank
wins a dispute, or Creator Blvd refunds Amy. Before this piece the app found "nothing sent" and asked
nothing back. Now Hana owes the $40.00 back, with the same notice and the same 14 days as every take-back,
and her next payments pay it.

**Built (part D, "the part a share carried counts as sent to her").**

- *What she was sent for a call* is, everywhere the books ask it, what was transferred plus what the share
  carried for a refund she gave (`benefitCents` in `payments/pricing.ts`): a lost bank dispute and a refund
  by Creator Blvd after collection (`disputes/takeback.ts`: `sharesWithoutRow`, `writeDebt`,
  `writeRefundDebt`, `reworkRefundsLeft`, a refund that fails late), the founders' refund form
  (`payments/founder-refund.ts`) and the founders' projects page.
- *How it is got back.* The take-back is written for all of it, with its notice and its 14 days. On its
  day the app takes from the call's own transfer what that transfer has room for, as today. What it has no
  room for, up to what the share carried, comes out of her next payments instead. That part is kept back
  only once the take-back is done at Stripe: it is then set aside under the take-back's own number, and her
  collections take it first, exactly as they take a refund she gave (piece 1). Example: Amy's $70.00 share
  carried $40.00, so $29.75 was transferred (25 cents payout fee). She owes $69.75. On the day, $29.75 is
  taken out of Amy's transfer at Stripe and $40.00 is kept back; her next press sends $54.75 of a $95.00
  call. Nothing is taken from Sam's transfer: the plan says the way "out of her next payments" must be
  able to carry all of it, so it is the only second way.
- *If Stripe refuses the $29.75* (her Stripe balance is empty), the take-back is back at its notice for
  the whole $69.75 and nothing is kept back from her earnings; it is tried again the next day, as today.
  So while a take-back is open (she can still object, the founders can still call it off or settle it),
  nothing of it is ever kept back.
- *When nothing was transferred at all* (the share went whole to the refund), nothing is asked of Stripe:
  on the day the take-back is marked done at Stripe and all of it is kept back from her next payments.
  The same last checks are made as before a taking at Stripe (its day has come, its notice is still
  confirmed as delivered, the dispute is still lost or the refund still stands).
- *What her payments paid* is written on the take-back and into the books once, by the helper's pass
  (`earned_cents`; a books line "host_takeback" with no Stripe number).
- *When it turns out she did not owe it* (the bank decides for Hana after all, the refund to Amy fails
  late): nothing more is kept back, and what her payments had paid is treated as every amount taken that
  was not owed: it goes on the founders' list "Owed by hand" for her. A payment that was on its way in
  that moment and goes through afterwards is added to that list when it arrives. The part of the share it
  had used is free again for a later take-back. When an earlier refund of the same call fails late and a
  later refund's take-back becomes smaller, what is still to come for it is lowered with it.
- *A collection that sends nothing needs no payout account.* When everything that is ready goes to what is
  set aside, the helper's send (the weekly payment, the send to a deleted or silent host) goes through also
  for a host whose Stripe account is not ready: no transfer is asked of Stripe.
- *Database:* migration 0183. `host_debts` gets `to_earn_cents` and `earned_cents`, and its transfer
  number may be empty; `earnings_set_asides` gets `debt_id`.
- *Pages that exist today* (her list of what she owes back and the page of one take-back, website and
  phone apps): the amounts are right for such a take-back (all that was owed; not "Paid in full" while a
  part is still to come). No sentence was added; where a part is still to come the existing sentence
  "$40.00 is being taken back now." is shown. See the questions below.

**Questions for the founder (words; nothing here is on a screen a host can reach before the last piece).**

1. The take-back's notice email says how much "was sent" to her for the call. For a share that carried a
   refund, that figure now includes the $40.00 that went to Sam's refund and never reached her bank. Does
   the notice need its own sentence for that?
2. When a part comes out of her next payments, the notice still says Creator Blvd "will ask Stripe to take
   $69.75 back from your Stripe balance". Should it say that part of it comes out of her next payments?
3. On the day, a part that is kept back from her next payments gets no email of its own (an email is never
   added without asking). Her list shows "$40.00 is being taken back now.", and once her payments have
   paid it, "$40.00 was taken back from your Stripe balance." (the only sentences there are; the second
   is not exact, since it came out of her payments). Which sentences should stand there?
4. On her earnings pages a payment that was kept back for a take-back will need a sentence, as "$40.00
   went to a refund you gave." is for a refund. That belongs to the last piece.

**Astra read the code twice (2 January 2027). First read: seven points, all taken, most of them by one
simpler rule.** The
first version kept the part back from her earnings on the take-back's day, before Stripe had answered.
Astra showed what that allowed: an objection after Stripe's refusal did not stop her payments from paying
it; a payment on its way when the take-back ended was lost from the count; the new set-aside was written
without holding her collection row, so a collection judged in the same moment could miss it. Now nothing
is kept back before the take-back is done at Stripe, it is written under her own row and her collection
row, and a payment that arrives after the cause fell away goes on "Owed by hand". Also taken: a take-back
whose cause fell away no longer uses up the carried part of the share; the cent in a later refund's
take-back; the figure "sent" for a dispute in another currency; and the amounts on her list and on the
dispute's page (a take-back that went whole to her next payments was shown as nothing).

*Second read, seven smaller points about the rework, all taken.* The part that comes out of her next
payments is now moved off the amount in the very step that starts the taking at Stripe (not a step before
it, where a crash could have left it moved on an open take-back). A refund that fails late holds the
take-back's row before it lets anything go. What her payments paid is written down before a later
refund's take-back is worked out again, and a payment that goes through when less (or nothing) is owed
any more goes on "Owed by hand" for her, however late it is confirmed. A rest of nothing lets the
set-aside go. An objection that had arrived by email in time and is entered after the day stops the
keeping back and puts what her payments paid on "Owed by hand", as it does for a taking at Stripe. A
take-back that is being taken shows the whole amount. No third read was run.

**Checked (2 January 2027), on a private database with Stripe's test area.** Unit tests (366 files, 5277
tests), types and lint clean. `scripts/refund-from-earnings-check.ts --payouts`: 108 checks pass (part 12
is this piece: Amy's $70.00 share that carried $40.00, she owes $69.75; nothing is kept back during the 14
days; a refusal by Stripe puts the take-back back whole; on the day $29.75 is taken at Stripe and $40.00
comes out of her next press; it is written down once; an objection that had arrived in time puts both
parts on "Owed by hand"; a share that went whole to the refund, where nothing is asked of Stripe, her
weekly payment takes $25.00 and sends nothing, and the refund to Amy then fails late: nothing more is
kept back and her $25.00 is on "Owed by hand"). The older scripts of what this touches pass whole:
`owed-check` (158), `dispute-takeback-check` (124), `payments-check --payouts` (172),
`weekly-payment-check --payouts` (63), `disputes-check` (72), `refunds-check` (117).

**Not built in this piece, and why.**

- *Taking the carried part from the transfer of the call she refunded (Sam's).* It does not always have
  room (the plan says so), and her next payments can carry all of it. One way is simpler than two.
- *A host who never earns again.* What is kept back then stays open, and Creator Blvd carries it, as the
  plan accepts for every set-aside. It does not keep a deleted account open. The founders' page of what
  hosts owe shows the take-back; no new list was made for it.
- *Calling off the rest after the take-back's day.* The founders can call a take-back off, or record that
  it was settled outside the app, only until it is taken at Stripe, as today. Once a part is being kept
  back from her next payments there is no button to stop it. Before launch: say if one is wanted.
- *A weekly payment in the same second.* Between the moment a take-back is done at Stripe and the moment
  its rest is kept back (the same pass of the helper, a moment later) a weekly payment could still send
  everything. Nothing is lost: the rest is then taken from the payment after it.
- *The screens and the agreements*: the last piece.

