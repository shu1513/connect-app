# Plan 152: one payment for a call now

**Status:** a plan only. Nothing is built. The founder asked for the investigation on
20 December 2026 and added part 3 (a known customer and card) the same day; the founder has
not said "build it".

**Claude's recommendation after Astra's two answers (see the end):** build part 3 first; the
founder asks Stripe to switch on raising one hold; part 1 waits until there are real calls to
measure.

Asked for by the founder on 20 December 2026, after learning that a call now is paid in parts
and that each part costs the fixed card fee again: "investigate if we can charge the one total
at the end this way we skip the 30 cents keep being charged. I am thinking that we can still
keep the guards and still do the same holds, but at the end after the call is finished, we
total the sum of the minutes and we release the previous holds and make one hold of the entire
amount."

**The answer: yes, it can be done**, on the Stripe pricing Connect has today. The one change
this plan makes to the founder's idea is the order: the bank is asked for the total first, and
the earlier holds are let go only after the bank has said yes (see "The order").

## How it is today

Maya charges $20.00 per 15 minutes. Sam calls her now and they talk for 2 hours.

1. Nothing is held when Sam asks or when Maya accepts (plan 85).
2. At about minute 12½ Sam's bank is asked to hold $20.00, the price of the first 15 minutes.
   A yes gives the call one more hour.
3. At about minute 72½ his bank is asked to hold $80.00, the price of that hour. A yes gives
   another hour.
4. The call ends at 2 hours. The bank was never asked for the last 45 minutes, so it is asked
   after the call, for $60.00.
5. About a day after the call began each of the three is charged. Sam's statement shows three lines: $20.00,
   $80.00 and $60.00.

Each of the three is a payment of its own at Stripe, so the fixed card fee (30 cents in the
United States) is paid three times. The host carries it: Connect's fee on every payment is a
percentage plus that fixed amount (`splitCharge` in `src/lib/payments/pricing.ts`), and her
"Available now" screen tells her so ("the fixed card fee is taken from your share for every
payment", `payAfterHostFee` in `src/lib/booking/now-words.ts`). For Maya the 2-hour call costs
60 cents more than one payment would. At a low price it weighs more: at $1.00 per 15 minutes
the same call is $8.00, and 90 cents of fixed fees in place of 30.

One more thing today's way does: a part that comes to less than 50 cents is not charged at
all (Stripe's smallest charge). At $1.00 per 15 minutes, 7 minutes after the first quarter
hour are free.

## What Stripe says, and what the try showed

Read on 20 December 2026:

- Stripe's price is "per successful transaction" (stripe.com/pricing). A hold that is let go
  is not one: Stripe's own article says an authorization can be voided with no money moved
  and no fees (stripe.com/resources/more/payment-capture-strategies-timing-risks-and-what-businesses-need-to-know).
- Stripe has a feature that raises one hold step by step ("incremental authorization",
  docs.stripe.com/payments/incremental-authorization). Until the charge each raise shows at
  the customer's bank as a further pending amount ($20, then $80 more), so the same money is
  never held twice; after the charge there is one line. It would fit this exactly. Stripe
  offers it to accounts on its "IC+" pricing (a price list for larger businesses, where the
  card networks' costs are passed on one by one); an account on the standard price list has
  to ask Stripe's support for it. Some cards do not support it at all.
- After a hold is let go, "some banks update available balances instantly, while others take
  a bit longer" (stripe.com/resources/more/authorization-holds-explained).

Tried in Stripe's test mode on Connect's own test account the same day (a throwaway script,
not kept):

- A hold of $20.00 that is cancelled: no fee.
- Three payments of $20.00, $80.00 and $60.00: fees of $5.54 together.
- One payment of $160.00: a fee of $4.94. The difference is the 60 cents.
- Raising one hold: refused, "This account is not eligible for the requested card features."

## How it will be

The call itself does not change. The bank is asked at the same moments, for the same
amounts, and a "no" ends the call as today. What changes is what happens after the call.

Sam and Maya talk for 2 hours, as above. A few minutes after the call, when its record is
final (the moment the last part is asked for today):

1. What each part costs by the call's record is added up, by the rules that hold today (the
   time both were in it, at Maya's price). Here $160.00. So the price of a call never depends
   on which way it is paid.
2. Sam's bank is asked once, on the same saved card, to hold $160.00.
3. **The bank says yes:** the two earlier holds ($20.00 and $80.00) are let go at once. The
   $160.00 is charged a day after the call began, as every call is. Sam's statement shows one line.
   The fixed card fee is taken once.
4. **The bank says no:** nothing changes for Sam or Maya. The earlier holds are still there
   and the call is paid in parts, exactly as today.

The total is tried once. It is only tried when it can save something: at least two parts of
the call have money owed on them, and the host's country has a fixed card fee at all (Japan
has none). A call of 10 minutes is one payment already.

### The order: ask first, let go after

The founder's words were "release the previous holds and make one hold of the entire amount".
This plan asks for the total first and lets the earlier holds go only after the bank's yes.
The reason is the guard. The holds taken during the call are the only promise that Maya is
paid. If they were let go first and the bank then said no to the total, Maya would have
nothing, and Sam would owe $160.00 in place of $60.00. Asked this way round, the new step can
never leave anyone worse off than today.

The price of this order: for a moment Sam's card needs room for both the earlier holds and
the total ($100.00 and $160.00). If it has no room, the bank says no and the call is paid in
parts, as today.

### What Sam sees at his bank

Today: three lines. With this plan: one charge of $160.00. The two earlier holds show as
"pending" until his bank takes them away. Stripe tells the bank at once; some banks update
within minutes, others take a few days. On a debit card that money cannot be spent until the
bank has done so. This is the one real cost of the plan, and it is why raising one hold (see
"What is not built") would be the better way if Stripe allows it for Connect one day.

### Who gets the 30 cents

The host. The fixed card fee is taken from her share once for the call, in place of once for
every part. Connect's own income does not change: it passes that amount on to Stripe either
way.

### When the total is not tried

Then the call is paid in parts, as today:

- Only one part has money owed on it.
- The bank said no to a part during the call, or Sam owes a part for another reason.
- A part waits for staff (a report that someone else took the call, plan 62).
- A refund has been asked for this call, answered or not.
- Something about one of its payments is still unanswered at Stripe.
- No saved card is left to ask.

### One rule above all

Sam is never charged twice for the same minute. Today's helper guards each payment by
itself; nothing in it stops two different payments from being charged for the same minutes.
So part 1 must add that guard, and it is most of the work (Astra's points 1 to 4):

- Which way the call is paid, "one total" or "in parts", is written on the call once, under
  the call's lock. The step that charges a payment reads it and refuses a payment of the
  other kind, whoever asks: the helper, a second helper, or the founder's own button.
- The parts are only charged after the total is known to be cancelled at Stripe. A lost
  answer is found out on the same total, never by starting a second one.
- Once a part has been let go for the total, the helper finishes that after a crash; it
  never turns back.
- A refused total is never a debt. Sam can only owe a part, as today.
- From the moment the bank is asked for the total until the parts are let go, no refund
  answer is taken for the call; after that an answer is about the total.

## A known customer and card (part 3)

Added on 20 December 2026. The founder: "for a known customer and credit card, maybe we don't
have to do this every single time." Claude proposed the rule below; the founder: "Add it to
plan 152".

**What the first check is for.** The bank is always asked for the part that is about to end,
never for the part ahead. So the check at about minute 12½ is a test of whether the card works
at all. After it a whole hour runs before the bank is asked again. Maya can therefore already
lose up to one hour of her price today, and her "Available now" screen says so ("the most you
can lose is about an hour", `payAfterHost` in `src/lib/booking/now-words.ts`).

**The rule.** For a known customer and card the first check is left out. The call's first
part is 75 minutes in place of 15, so the bank is first asked at about minute 72½, for the
price of those 75 minutes. After that every hour, as today.

Sam has called twice before and paid with the same card. He calls Maya now:

- **They talk 40 minutes.** His bank is not asked during the call. After the call it is asked
  once, for the 40 minutes ($53.33), and that is charged a day after the call began; until
  then his bank may show it as pending. One payment, one fixed fee.
- **They talk 2 hours.** His bank is asked at about minute 72½ to hold $100.00 (75 minutes).
  The last 45 minutes are asked for after the call. The total of part 1 then makes one
  payment of it.

Most calls are shorter than 72 minutes, so for a known customer most calls have no hold
during the call and are one payment. It needs nothing from Stripe.

**What it costs Maya** (Astra's point 2). Two numbers, and her screen must be true about
both:

- A card that cannot pay at all. Today the first check finds it out near minute 12 and she
  loses at most 15 minutes. For a known customer she can lose 75. This is the real price of
  part 3, and it is why "known" has to mean something.
- A card that fails at a later check. Today at most 60 minutes, with part 3 at most 75 for
  the first check and 60 after it.

Neither is a promise of the most she can ever lose: a hold is the bank's yes, not money in
hand.

**Which card is "known".** It is the card that is known, not the customer (the founder,
20 December 2026: "it should be credit card based rather than customer based"). All of
these, looked at at the moment the host accepts:

- **The card has paid for calls before.** Only calls paid with this very card count; what
  the same customer paid with another card does not. The app already keeps a mark of the
  card for every call now (Stripe's fingerprint, `bookings.cardFingerprint`), so nothing
  new is stored. A call counts when it was charged in full: nothing refunded, nothing
  lowered, nothing paid late by hand, nothing waiting for staff.
- **What the card paid adds up to at least the price of these 75 minutes.** One earlier call
  is enough if it alone comes to that much; several smaller ones are enough if they do
  together (the founder: "if one call with the credit already meets or exceeds the 75
  minutes amount, that would make sense to qualify that credit card too"). So there is no
  least number of calls: the amount is the rule. Without it, two calls of 50 cents would
  open a first part of up to $12,500 at the highest price a host can have (Astra's point 1).
  Counted by what was charged (`chargedCents`), not by what was held.
- **Calls with any host count,** so a card that has paid other hosts is trusted with a new
  one too (the founder repeated this rule of Claude's when answering, without objection).
- Neither the card nor the customer has ever owed a payment, also not one that was paid
  afterwards (Astra's point 3: once paid, today's checks no longer see it).
- No call of the card or of the customer is still waiting to be charged. So a second call
  on the same day is checked at minute 12½ again, and nobody can line up several unchecked
  calls.
- No payment of the card or of the customer was ever disputed at a bank, however the
  dispute ended.
- He agreed to the card words that tell of this (see the parts). A request made under the
  older words keeps the check at minute 12½.

Everyone else gets the check at minute 12½, as today.

Sam, who always calls for about 20 minutes at $20.00 per 15 minutes ($26.67 a call): after
four such calls his card has paid $106.68 and is known for a host at that price. Ana, whose
first call was 2 hours ($160.00): her card is known from her second call on, once the first
has been charged.

**Astra's stricter rule, not taken:** count only earlier calls with this same host. It also
closes the case of a customer who "pays" a friend who is a host in order to look known to
others. Left out because it costs him the fees on real money, he gains one unpaid call and
is then stopped on every account, and it would keep the gain from a card that is new to
this host but has paid many others.

**What is not done: leaving out the hourly checks too.** A card that paid last month can be
refused today (its limit is reached, it was cancelled, a debit account is empty). With no
check at all a 6-hour call would be wholly at the host's risk, and by the founder's decision
of 5 December 2026 the host carries that loss.

## What stays exactly as it is

- Everything during the call (for a customer who is not known, see part 3): when the bank is
  asked, for how much, the 2-minute countdown after a "no", the longest call.
- What is paid: only the time both were in the call.
- When the money is taken (about a day after the call), the customer's time to ask for a
  refund, and the host's answer.
- What happens when a payment does not go through: Sam owes it and cannot ask for a new call
  until it is paid.
- Booked calls, time added to a booked call, members' calls, tips.

## Whose decision each point is

**The founder's (20 December 2026):**

- One total for a call now, so that the fixed card fee is paid once.
- The guards stay: the same holds during the call.
- For a known customer and card the bank need not be asked every time (part 3). The rule of
  part 3 was Claude's proposal; the founder said "Add it to plan 152".
- It is the card that is known, not the customer.
- One earlier call is enough when it alone comes to the price of the 75 minutes. (Claude had
  written "at least two calls"; that number is gone.)
- Calls with any host count (Claude's rule; the founder repeated it without objection).

**The builder's (Claude's), each open to the founder:**

- **Part 3 leaves out only the first check,** not the hourly ones, and the first part is 75
  minutes.
- **The marks against** in the list of part 3 (ever owed, still waiting to be charged, ever
  disputed) are looked at for the card and for the customer both. The founder said "card
  based"; Claude kept the customer in these three, so that someone who did not pay with one
  card is not trusted with another.
- **Any card a call now accepts counts,** a debit card too. The founder wrote "credit card"
  each time; Claude read that as "the card", not as "not a debit card". Told to the founder,
  not answered.
- **The host is not asked** whether she wants this for her calls. Her screen and the Host
  Agreement say what the most she can lose is.
- **The order** (ask for the total first, let the earlier holds go after the yes). It is the
  other way round from the founder's sentence; the reason is above.
- **When:** a few minutes after the call, when the record is final, so that the earlier holds
  are let go as soon as possible. Not a day later.
- **One try only.** A "no" for the total is not asked again; the parts stand.
- **The amount** is what the parts cost today, added up (Astra's point 8; Claude first wrote
  "the whole call by the second", which would have made a cheap call cost a few cents more
  when the bank says yes). If the record changes after the bank was asked, never more than
  the total is charged, and less when the record gives less (Astra's point 6).
- **The saving goes to the host,** because she carries the fixed fee today.
- **The cases where the total is not tried,** listed above.
- **Nothing new on any screen.** No sentence on a page tells Sam about the earlier holds
  (the founder's rule of no explaining text on screens). The card words he agrees to say
  that his bank is asked during the call and that his card is charged after it; they do not
  say that the total is a further hold beside the earlier ones (Astra's point 10), so part 2
  adds that to the card words and to the Payment terms.

## What is not built, and why

- **Raising one hold** (Stripe's "incremental authorization"). It is the cleanest way: one
  hold that grows, and the same money is never held twice. Connect's Stripe
  account is not allowed to use it (tried, see above). It needs Stripe to switch it on: on the
  standard price list by asking Stripe's support, which only the founder can do, and it is
  best asked for the real account once there is one (today's account is for development).
  Some cards do not support it, so a call would still need a second way; this plan is that
  second way and is not wasted.
- **Letting the holds go first,** as the founder first put it. Not built because of the
  guard; see "The order".
- **No holds during the call, only one charge after it.** It would be the simplest and would
  save the same fee, but it takes the guards away, and the founder wants them kept.
- **Anything for booked calls.** A booked call is one payment already. Time added to a booked
  call is a payment of its own and stays one: nobody asked for that to change.

## The parts

**Part 1: the helper's new step.** In the step that settles finished calls
(`settleFinishedCalls` in `src/lib/payments/jobs.ts`, before `settleUnheldPayAfter` in
`src/lib/payments/pay-after.ts` asks for the last part): for a call that is paid for
afterwards, try the total as described. The total is a payment row of its own for the whole
call (from the call's start to its end), held with `placeHoldWithSavedCard` and taken by
`src/lib/payments/take.ts` like any held payment; the parts are closed with `releasePayment`
and a note. The row carries a mark of its own (Astra's point 5): the database allows one
payment without an extension per call (`payments_own_call_uq`), so that rule is split in two,
one for the call's first part and one for the total, and `ownPaymentOf`, `ownPaymentOn` and
`latestStretch` keep finding only the parts. The total copies the first part's terms: seller
account, country, currency and every fee (Astra's point 7). Everything that lists or adds up
a call's payments reads one set, the total or the parts, never both (Astra's point 9:
`ordinaryPayments`, `commonExpiry`, `home/payment-line.ts`, `home/earned.ts`,
`call-page/results.ts`, `contributions/tip-rules.ts`, and the phone apps' answers in
`app-door`). A refund answer, and the automatic refund for a bad connection, are about that
same set (Astra's point 3: `refunds/requests.ts`, `quality-member/auto-answer.ts`).
`scripts/pay-after-check.ts` gets the new cases: a yes, a no, an answer that is not known, two
helpers at once, a helper that stops between the yes and the letting go, a call with one
part, a part that is owed, a refund asked first. A real try in Stripe's test mode shows the
fee once.

**Part 2: the words.** The host's sentence about the fixed fee (`payAfterHostFee`), the
Payment terms (section 4a.5, "The call is paid for in parts") and the Host Agreement (section
4.12) say what is true after part 1. The pages that list a call's payments (the call's page,
the home page, what she earned, a refund request, the papers for a bank dispute) are read
through with a call paid in one total, on the website and in the phone apps, and changed only
where they read wrongly.

**Part 3: a known customer and card.** 15 or 75 minutes is chosen in one place: where the
host accepts (`src/lib/booking/bookings.ts`, near line 1438), with the card's mark checked and
both calendars locked; the call's length, its price and both people's taken time are worked
out there already. The request itself and the customer's time kept while he waits (lines 901
and 636) stay at 15 (Astra's point 6). The rest of the call's machinery works on parts of any
length and does not change: Astra found nothing to change in `checkOne`, `giveNextStretch`,
`payAfterLive`, `settleUnheldPayAfter`, `take.ts` or `owed.ts`, nor in the rules about a next
booked call. "Known" is one question to the database, asked in that same step.

Words (Astra's point 5), each true for both kinds of customer afterwards: the host's
`payAfterHost` and `payAfterHostFee`; the customer's `payAfterPoints`,
`payAfterCardTermsMore` and `payAfterCardTickWords`, with both versions of the card words in
`src/lib/booking/rules.ts` (also the "this call only" one); Payment terms 2.2, 2.2a and 4a.5;
Host Agreement 6.2 and 8.7 (4.12 only points to 8.7).

Screens (Astra's point 7): a running call would read "75 minutes" in the lists and calendars
on the website and in the apps (`src/lib/home/list-calls.ts`), and a 40-minute call's receipt
"Payment for the first 75 minutes" (`src/lib/call-page/results-words.ts`). A running call now
reads "No fixed length" and the receipt "First part". This also settles the open point of
plan 85 that such a call reads "15 minutes" in the lists today.

Checks: `scripts/pay-after-check.ts`, `now-rules.test.ts`, `now-words.test.ts`,
`results-words.test.ts` and the app checks get both kinds of customer: hanging up early, a
first part cut short by a booked call, a refusal, and no longer being known after it.

Part 3 does not need part 1 and can be built first.

### How part 3 was built and checked (20 December 2026)

Built on the founder's "yes, with the build flow, carefully". Branch `module/152-3-known-card`.

**The rule.** `src/lib/booking/known-card-rules.ts` holds the rule itself (`knownFrom`,
plain logic with its own test), and `src/lib/booking/known-card.ts` reads what it needs
(`cardIsKnown`): every payment of a call now of this card or of this customer, and whether
either was ever disputed. Nothing is stored about a card being known; it is read each time.
The new length is `PAY_AFTER.knownFirstMinutes` (75). It is chosen in one place, in
`acceptInStep`, and only for a request whose own card words said so (`knownCardSaid`).
Nothing else in the call's machinery changed.

**The words.** The card words have a new version, "2026-12-pay-after-d" (and "-d-once"): a
request sent under the version before keeps the first 15 minutes, whatever its card. The
host's two sentences on her "Available now" screen, the customer's point about his bank, and
both card wordings name both cases. New drafts of 20 December 2026: Payment Terms (2.2 and
4a.5, with the whole rule) and Host Agreement (6.2 and 8.7: what one failed check can leave
unpaid is an hour and a quarter). Section 2.2a needed no change: it is about saved cards.

**The screens.** A call now that is still running reads "No fixed length" in the lists, in
the calendar's spoken line and in the "next call" box, on the website and in the phone apps
(`noLength` on a listed call; an app from before it keeps showing minutes). A receipt's
title is "Payment for the first part of the call" and "… the next part of the call",
without minutes.

**Checked.** The website's tests (2,644, with main of that evening) and the phone apps' (531), types and lint; the
Android bundle builds. `scripts/pay-after-check.ts` has a new part 13, played against
Stripe's test mode on a private database: a card that has paid nothing gets 15 minutes; it
is not known while its first call still waits to be charged; once $100.00 is charged it is
known, with another host and on another person's account, and not at a higher price; a
22-minute call is one payment of $29.33, asked for after the call, and the bank is not asked
near minute 12; an 80-minute call is two payments ($100.00 and $6.67) where it was three; a
booked call cuts the first part; a request under the older words keeps 15 minutes; a
dispute, also a won one, ends it; a bank's no near minute 73 leaves the whole 75 minutes
($100.00) owed; and a card that once owed is not known again after it is paid. When two
hosts accept in the same second, on two accounts with one card, one call gets 75 minutes and
the other 15 (with the guard taken out for one run, both got 75 and the check failed, as it
should). All 223 checks of that script pass.

**Not checked, and why.** Nobody watched a real 75-minute call on a screen: the times in the
check are made up, and the screens' words are covered by their tests. What the lists say of
a call once it is over is not played in the check either (the lists read the real clock).
The agreements are drafts, as all of them are.

**Choices that are Claude's, not the founder's.**

- A debit card counts like a credit card (the founder wrote "credit card"; told, not answered).
- Marks against are looked at for the card and for the customer, and a bank's "no" during a
  call counts like an amount owed. A dispute counts for the customer and for everyone else
  who paid for a call now with the card.
- A call counts only if nothing of it was refunded, lowered, held back for staff or charged
  by staff after a review.
- Only what was charged in US dollars counts (every call is charged in US dollars today).
- "Still waiting to be charged" means any earlier call now of the card or the customer that
  is not yet charged or closed. So a second call within a day of the first is tested near
  minute 12 again.
- The host is not asked and cannot switch this off (the lawyer's question 5).
- The receipt's title lost its minutes for every call now, not only for a known card.

**What Astra found in the code (GPT-6.3 Astra, 20 December 2026), and what was done.** It
found nothing wrong in the holds, the charging, the longest call, the calendars or the card
words' versions. Ten points:

1. Two accounts with one card, accepted in the same second, both got 75 minutes (the
   automatic security review said the same). Taken: an acceptance with a card waits for
   another acceptance with that card.
2. A dispute about a booked call, a membership or a contribution that someone else paid
   with the same card is not seen. Taken as far as the records allow: the rule now looks at
   every payment of anyone who ever paid for a call now with the card. A person who used the
   card only for other things is still not seen, because the card's mark is kept for calls
   now only. Left so, and said in the Payment Terms as it is.
3. A call whose charge a person at Connect set after a review counted. Taken: it does not.
4. A dispute whose record was not written yet was missed. Taken: the payment's own mark
   counts too.
5. A refund whose answer from Stripe was lost leaves the call counting for a short while.
   Not taken: the card did pay, and the helper sets the refund right by itself.
6. The question to the database read too much. Taken: three short questions, and an index
   on the card's mark (migration 0138).
7. The words made any earlier payment sound enough. Taken: host and customer now read "a
   known card", with the amount for the host and section 4a.5 for the customer.
8. The Host Agreement said the unpaid part "is those 75 minutes". Taken: "up to".
9. The results page of a running call read "75 minutes". Taken: "A call now, started … No
   fixed length." Plan 153 gave that page a new top line the same day (the call's time with
   its end), on the website and in the apps: for a call now that still runs it is the start
   and "No fixed length" too (`callNowRuns`, `whenWords`).
10. Three checks in part 13 could not fail. Taken: all three were made real.

**What CodeRabbit found (pull request 522), and what was done.** Three points, all minor:

1. The wait for the card came after the clock was read, so a wait could carry an acceptance
   past the time to answer. Taken: the card is now waited for in `accept`, before the clock.
2. A dispute that is open on a payment, but whose own record is not written yet, was only
   seen on a payment for a call now. Taken: the mark on a payment for any call of the
   customer, or of anyone else who paid for a call now with the card, counts. (A check for
   it is in part 13: 223 checks now.) The marks on a membership month and on a contribution
   are not read: their records are written in the same way, and the helper writes a missing
   one within minutes.
3. While a new version of the website is being put online, the old and the new one run side
   by side for a minute or two. A request sent through the new one, whose card step is
   finished by the old one, does not get its card saved to the account, though the customer
   asked for it. Not taken: nothing is charged wrongly, the customer types the card once
   more, and the cure (putting the change online in two steps) is more than that is worth
   before there are real customers.

**Not built, and why.**

- Nothing on any screen tells a customer that his card is known: the founder wants no
  explaining text, and nothing changes for him but the moment his bank is asked.
- The founder sees no list of known cards. It can be read from the payments when wanted.
- The time kept for a customer while his request waits stays 15 minutes (Astra's point 6):
  the 75 minutes are fixed when the host accepts, and cut there if something is booked.
- Other check scripts that use Stripe's ordinary Visa test card could meet a "known" card if
  a test database ever held $100.00 of clean charges on it with nothing waiting. Their runs
  remove their own requests, so it has not happened; if one ever reads "75 minutes", this
  is why.

## What can go wrong

- **A known customer's card is refused after a call with no check** (part 3). He owes the
  whole call, up to 75 minutes, and cannot ask for a new call until it is paid; the host
  waits for her money, as she does today for a part the bank refused. He is never "known"
  again, also after he has paid.
- **The total is refused only because the earlier holds take up the room on the card.** Then
  the call is paid in parts, as today. Nothing is lost but the saving.
- **Stripe's answer about the total is late.** Nothing is let go and nothing is taken until
  it is known. The helper finds out, as it does for every hold.
- **Sam asks about two "pending" amounts.** They are holds that were let go; his bank drops
  them. Support needs one sentence for this.
- **The record changes after the bank was asked for the total.** Never more than the total
  is charged, so the host can get a little less than the record's last word; the parts are
  not opened again for it.
- **The earlier holds run out before the total is tried.** They last 5 to 7 days and the
  total is tried within minutes, so this cannot happen in practice; if the helper stood still
  that long, today's rules for a hold that ran out apply.

## For the lawyer

Section 99 of `docs/for-the-lawyer.md`.

## What Astra found in the plan (GPT-6.3 Astra, 20 December 2026)

Astra read parts 1 and 2 (commit `4a5e31d9`, before part 3 was added) against the code. Its
verdict: "The idea works, but I would change the plan before building it. Asking for the
total before releasing the earlier holds is the right order." Ten points, all right about the
code, all taken:

1. Two helpers at once could charge the total and the parts. Taken: the choice is written on
   the call and the charging step enforces it.
2. A lost answer from Stripe could become a double charge. Taken: the same total is followed
   up; the parts only after it is cancelled for certain.
3. A refund answer could be passed over, or set off both charges. Taken: no total once a
   refund was asked; answers are about one set of payments.
4. A refused total could be written down as a debt for the whole call. Taken: a total is
   never owed.
5. A second payment without an extension cannot be stored today. Taken: a mark of its own.
6. The record can change after the total was asked. Taken: the total is the ceiling.
7. The total must carry the host's own payment terms; no total where the fixed fee is
   nothing (Japan). Taken.
8. The 50-cent sentence contradicted the "two parts" rule. Taken: the amount is the parts
   added up, and that sentence is gone.
9. Lists could show both sets of payments. Taken.
10. Three statements were wrong: money is taken a day after the call's START (and 3
    minutes); the card words do not yet tell of the further hold; one payment can be
    disputed more than once, and a raised hold shows as several pending amounts. Corrected.

## What Astra found in part 3 (GPT-6.3 Astra, 20 December 2026)

Astra read part 3 (commit `542b4c37`) against the code. Its verdict: "Part 3 is feasible with
the existing database and payment machinery. The 75-minute stretch works. The eligibility rule
and the description of the financial risk need tightening before building it." And: "Build
part 3 first". Seven points, all right about the code:

1. Two cheap calls would buy an expensive first part. Taken as the amount rule. Its "same
   host only" is not taken and stands in part 3 as open to the founder.
2. "From 60 to 75 minutes" hid the larger change: a card that cannot pay at all costs her 75
   minutes in place of 15. Taken: both numbers are said.
3. A customer who failed and then paid would be "known" again. Taken: never again.
4. "Nothing pending" after a 40-minute call was wrong: the one payment may show as pending
   for a day. Corrected.
5. The card words and the agreement sections were not all named. Taken: the full list, and
   a request under the older words keeps minute 12½.
6. Only one of the three places in `bookings.ts` is the acceptance. Taken.
7. Lists and receipts would read "75 minutes". Taken: "No fixed length" and "First part".

## What Astra thought by itself (GPT-6.3 Astra, 20 December 2026)

Asked by the founder ("also see what astra thinks independently"). Astra was given the
problem, the founder's words and the Stripe facts, and was told not to read this plan.

- **Its recommendation:** "keep the existing system for now. Ask Stripe for incremental
  authorization. If they enable it and the tests pass, build that."
- **Letting the holds go first:** rejected, for the reason in "The order".
- **Asking for the total first:** "Viable today", but "$260 could be pending for a $160
  call. I dislike that trade."
- **Is it worth it:** "Probably not yet." A host in the United States saves 30 cents on a
  40-minute call, 60 cents on a 2-hour call and at most $1.80 on a 6-hour call. It would
  measure real call lengths first.
- **Longer parts for everyone** (2 hours in place of 1): simple, but it doubles what the host
  can lose. It would keep the hourly check.
- **Storage:** no extra payment row that every reader must learn to pass over; with a
  raised hold the call's first payment simply grows.
- **To try first with a raised hold:** whether Stripe gives it on today's prices, a saved
  card in Europe, a declined raise, payments in the host's name, and that a raise does not
  make the first hold last longer.

Astra was not asked about part 3, which the founder added afterwards.

## Claude's recommendation

Astra is right about part 1: the saving is small, it is the host's, and the guard against a
double charge is real work in the money code. Part 3 gets most of the gain a far cheaper
way: for a returning customer most calls have no hold during the call and are one payment,
with a change of one number when the host accepts. Astra, having read part 3: "Build part 3
first".

1. Build part 3.
2. The founder asks Stripe's support to switch on raising one hold, best for the real
   account. If Stripe says yes, that replaces part 1 and gets a plan of its own.
3. Part 1 stays a plan. It is looked at again when there are real calls to measure, or if
   Stripe says no.
