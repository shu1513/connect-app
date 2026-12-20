# Plan 152: one payment for a call now

**Status:** a plan only. Nothing is built. The founder asked for the investigation on
20 December 2026 and added part 3 (a known customer and card) the same day; the founder has
not said "build it".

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
5. About a day later each of the three is charged. Sam's statement shows three lines: $20.00,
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
- Stripe has a feature that raises one hold step by step and ends in one line on the
  customer's statement ("incremental authorization",
  docs.stripe.com/payments/incremental-authorization). It would fit this exactly. Stripe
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

1. The whole call is added up by its record: the time both were in it, by the second, at
   Maya's price. Here $160.00.
2. Sam's bank is asked once, on the same saved card, to hold $160.00.
3. **The bank says yes:** the two earlier holds ($20.00 and $80.00) are let go at once. The
   $160.00 is charged about a day later, as every call is. Sam's statement shows one line.
   The fixed card fee is taken once.
4. **The bank says no:** nothing changes for Sam or Maya. The earlier holds are still there
   and the call is paid in parts, exactly as today.

The total is tried once. It is only tried when it can save something: at least two parts of
the call have money owed on them. A call of 10 minutes is one payment already.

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
- A request for a refund for this call has already been answered.
- No saved card is left to ask.

### One rule above all

Sam is never charged twice for the same minute. The total is charged only after every part
has been let go, and a part is charged only after the total has been closed. When Stripe's
answer about the total is not known yet, neither happens until the helper has found out.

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

- **They talk 40 minutes.** His bank is not asked during the call. After the call his card is
  charged once, for 40 minutes. No hold, nothing "pending", one fixed fee.
- **They talk 2 hours.** His bank is asked at about minute 72½ to hold $100.00 (75 minutes).
  The last 45 minutes are asked for after the call. The total of part 1 then makes one
  payment of it.

Most calls are shorter than 72 minutes, so for a known customer most calls have no hold at
all. This is the cleanest outcome there is, and it needs nothing from Stripe.

**What it costs Maya.** The most she can lose grows from 60 minutes of her price to 75.

**Who is "known".** All of these, looked at when the host accepts:

- The same customer with the same card. The app already keeps a mark of the card for every
  call now (Stripe's fingerprint, `bookings.cardFingerprint`), so nothing new is stored.
- At least two earlier calls of his were paid in full with that card.
- He owes nothing, and no payment of his was ever disputed at his bank.

Everyone else gets the check at minute 12½, as today.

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

**The builder's (Claude's), each open to the founder:**

- **Part 3 leaves out only the first check,** not the hourly ones, and the first part is 75
  minutes.
- **Who is "known":** two earlier calls paid in full with the same card, nothing owed, no
  bank dispute. The number two is a first idea.
- **Any card a call now accepts counts,** a debit card too. The founder said "credit card";
  Claude read that as "the card", not as "not a debit card". To be confirmed.
- **The host is not asked** whether she wants this for her calls. Her screen and the Host
  Agreement say what the most she can lose is.

- **The order** (ask for the total first, let the earlier holds go after the yes). It is the
  other way round from the founder's sentence; the reason is above.
- **When:** a few minutes after the call, when the record is final, so that the earlier holds
  are let go as soon as possible. Not a day later.
- **One try only.** A "no" for the total is not asked again; the parts stand.
- **The amount** is the whole call by its record, never more than the parts' prices added
  up. The 50-cent rule then counts for the whole call, so the last few minutes of a cheap
  call are no longer free.
- **The saving goes to the host,** because she carries the fixed fee today.
- **The cases where the total is not tried,** listed above.
- **Nothing new on any screen.** No sentence tells Sam about the earlier holds
  (the founder's rule of no explaining text on screens); the card words he has agreed to already say that his
  bank is asked during the call and that his card is charged after it.

## What is not built, and why

- **Raising one hold** (Stripe's "incremental authorization"). It is the cleanest way: one
  hold that grows, one line at Sam's bank, no second "pending" amount. Connect's Stripe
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
and a note. How the row is told apart from the call's own payment (`ownPaymentOf` must keep
finding the first part) is settled while building: a mark on the payment is the likely way.
`scripts/pay-after-check.ts` gets the new cases: a yes, a no, an answer that is not known, a
call with one part, a part that is owed, a refund request answered first. A real try in
Stripe's test mode shows the fee once.

**Part 2: the words.** The host's sentence about the fixed fee (`payAfterHostFee`), the
Payment terms (section 4a.5, "The call is paid for in parts") and the Host Agreement (section
4.12) say what is true after part 1. The pages that list a call's payments (the call's page,
the home page, what she earned, a refund request, the papers for a bank dispute) are read
through with a call paid in one total, on the website and in the phone apps, and changed only
where they read wrongly.

**Part 3: a known customer and card.** When the host accepts (`src/lib/booking/bookings.ts`,
the two places that use `PAY_AFTER.firstMinutes`), the first part is 75 minutes for a known
customer and card and 15 for everyone else; the rest of the call's machinery works on parts of
any length and does not change. "Known" is one question to the database, asked in that same
step. The words that name "the first 15 minutes" (the host's `payAfterHost` and
`payAfterHostFee`, the customer's card words, Payment terms 4a.5, Host Agreement 4.12) are
changed so that they are true for both kinds of customer; the host's "about an hour" becomes
an hour and a quarter. `scripts/pay-after-check.ts` gets a known customer's call. Part 3 does
not need part 1 and can be built first.

## What can go wrong

- **A known customer's card is refused after a call with no check** (part 3). He owes the
  whole call, up to 75 minutes, and cannot ask for a new call until it is paid; the host
  waits for her money, as she does today for a part the bank refused. From then on he is no
  longer "known".

- **The total is refused only because the earlier holds take up the room on the card.** Then
  the call is paid in parts, as today. Nothing is lost but the saving.
- **Stripe's answer about the total is late.** Nothing is let go and nothing is taken until
  it is known. The helper finds out, as it does for every hold.
- **Sam asks about two "pending" amounts.** They are holds that were let go; his bank drops
  them. Support needs one sentence for this.
- **A bank dispute.** One payment can be disputed once (one dispute fee), where three
  payments could be disputed three times. This gets better, not worse.
- **The earlier holds run out before the total is tried.** They last 5 to 7 days and the
  total is tried within minutes, so this cannot happen in practice; if the helper stood still
  that long, today's rules for a hold that ran out apply.

## For the lawyer

Section 99 of `docs/for-the-lawyer.md`.
