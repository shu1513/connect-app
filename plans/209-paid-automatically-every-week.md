# Plan 209: hosts are paid automatically every week

1 January 2027. **Built so far: parts A, A2 and B** (the bank-time lines; a call with a refund request is ready once she has answered; the weekly payment itself, not switched on; see "What was built" at the end). This was the plan for the founder's yes. It changes plan 59 (earnings wait until
the host collects) and plan 79 (a silent host is sent her earnings after 90 days), and keeps the button of
plans 185 and 186.

How this plan was made (the founder's wish): the builder wrote a plan, Astra (GPT-6.3 Astra) wrote one of its
own without seeing the builder's, and this is the third plan, made from both. Astra then checked this third
plan against the code. What was taken each time, and what was not, is at the end.

## What the founder asked for

- "For payment, do we automatically pay the hosts? I think some kind of auto payment is helpful right? If
  so, is it like every 2 weeks or something - we should make it clear to the hosts."
- After reading how Uber, Lyft, DoorDash and Instacart pay: "it changes how payments are made (per week
  automatically now)", and "this is a very important module, it touches payments".
- "shouldn't we do the specific time like uber and lyft rather than just 'Count a week from Monday to
  Sunday'? ... UTC time?"
- The sentence "Stripe then pays your bank. A first payout typically takes 7 to 14 days." "should not be
  shown to hosts every time, nor her 50th collection": "should be dynamic, only first payment gets it", with
  wording like "except your very first payment typically completes within 7–14 days".
- Of "your first one can take longer": "I don't like how this 'can take longer' doesn't give a specific time
  phrase therefore no expectations are set."

## What the other apps do (their own help pages, read 1 January 2027)

- **Uber**: the week runs Monday 4:00 AM to the next Monday 3:59 AM, "local time". The weekly deposit is
  started on Tuesday (one Uber page says Wednesday evening) and is in the bank by Thursday or Friday. It is
  free. Cashing out sooner costs about $1.75, up to 6 times a day.
- **Lyft**: Monday 5:00 AM to the next Monday 4:59 AM, no time zone named. Sent every Tuesday, in the bank
  Wednesday to Friday. Free. Sooner: $1.75.
- **DoorDash**: Monday to Sunday, "ending Sunday at midnight local time". In the bank "by Wednesday night".
  Free. Sooner: $1.99, once a day. A bank holiday on a Monday makes it a day late.
- **Instacart**: "weekly between Wednesday and Friday for services you provided the prior week". Free.
  Sooner: "a small fee".
- **Shipt** (paid through Stripe, like us): the week ends "Sunday at 11:59 p.m. CT", one clock for everyone.

So the standard is: once a week, automatic, on for everyone, a fixed day and hour, mostly on the worker's
own clock; nobody uses UTC. The weekly payment is free there and only money sooner costs a fee.

## For the founder: the decisions only you can make

Each needs a yes or a no. My recommendation is "yes" to each.

**Where they stand (1 January 2027, late): all nine have the founder's answer.** Yes to 1, 3, 4, 7, 8
and 9 ("the rest I go with your recommendation of 'Yes'"), and to 5 and 6 after they were explained again
("Yes on the other 2 points"). **2 is changed by him:** "I want it like the others: the weekly payment is
free, and the 25 cents stay on the 'Collect earnings' button." He has also asked whether Tuesday at 4:00 AM
is the best time; see "The day and the hour, asked again" at the end.

1. **Every Tuesday at 4:00 AM in the host's own time zone**, what is ready at that moment is sent. (A
   payment that starts late, after the helper was down or on a daily retry, sends what is ready when it
   starts: see "When it cannot go on Tuesday".) Money
   from a call is ready 24 hours after the call, so this pays the calls that ended before Monday 4:00 AM:
   Uber's week, with our 24 hours included.
2. **The weekly payment is free. The payout fee (25 cents for a host in the United States) stays on a
   press on "Collect earnings"**, for a host who wants her money sooner. This is how Uber, Lyft, DoorDash
   and Instacart do it: weekly for free, sooner for a fee. What it costs us: Stripe charges us 0.25% plus
   25 cents for every payout to a bank, so a host who is paid every week costs us about $13 a year in the
   fixed part that her fee used to cover. (The first version of this plan kept the fee on the weekly
   payment, because the founder had said of the 25 cents "we shouldn't lose that money"; he chose
   otherwise on 1 January 2027.) **No limit on presses a day** (he asked): each press carries its fee, and
   a press cannot take money before it is ready.
3. **On for every host, with no switch**, and **"Collect earnings" stays** for a host who wants her money
   sooner. In every country: "I think all countries should have the same auto weekly pay" (the founder,
   1 January 2027, asked whether countries where a host cannot refund after she was paid should wait).
4. **Nothing is written to her when a weekly payment goes out**: no email, no message, no phone notice. She
   sees it under "Earnings" and in her bank.
5. **One message when a weekly payment cannot be sent because her payout account is not ready**: once, and
   not again until a payment has gone through. A message comes with its email, so this is one new email.
   Lyft does the same. Proposed words: "We could not send your weekly payment of $94.50: your payout account
   at Stripe is not ready. Nothing was taken. Please check your payout details under Earnings. We try again
   once a day."
6. **The send after 90 days of silence and its two reminder emails go.** The weekly payment reaches a silent
   host too, so they would only repeat the message of decision 5. The send after 75 days in a host's own
   Stripe account stays: it guards a time limit of Stripe's.
7. **The sentences below.** Your fee sentence stays as it is.
8. **A host can still give a refund after she was paid for a call**, by herself. This does not exist today
   (see "Refunds stay with the host", just below). It is `plans/210-a-hosts-refund-after-she-was-paid.md`:
   safe for hosts in the United States and Hungary, for 30 days after the call, not offered elsewhere. The
   weekly payment is switched on (part C) only when that is in.
9. **A call with a refund request is ready once she has answered.** Yours, 1 January 2027: "since the host
   already answered, shouldn't that end the case and the host gets paid on Tuesday?" Today such a call
   always waits 2 days after it ended, also when she answered after an hour. New: ready 24 hours after the
   call ended, or when she has answered, whichever is later (part A2).

## Refunds stay with the host

The founder, 1 January 2027, on reading a first version of this plan: "regarding refunds, I will to keep
that the hosts do the refunds ... the payment should wait for at least 24 hours for that call in case the
customer requests a refund, then the host would have 24 hours to respond, so it should not be paid the
Monday morning a few hours after the Sunday call ... hosts must be the ones to determine the refunds."

**What holds today, and the weekly payment does not touch it** (`rules.ts`, Host Agreement 7.2):

- Sam has a call with Hana on Sunday at 10 PM. He can ask for a refund once, until Monday 10 PM: 24 hours
  after the call started.
- If he does not ask, Hana's money for the call is ready 24 hours after it ended: Monday night. The
  earliest weekly payment that can hold it is Tuesday 4:00 AM. It is never paid on Monday morning.
- If he asks, Hana has 24 hours to answer: charge in full, charge less, or charge nothing. If she does not
  answer in that time, Sam's card is charged as usual (Host Agreement 8.2). But her money for that call
  **stays held until she has answered**, and today at least 2 days after the call (decision 9 takes the
  2 days away: once she has answered, it is ready like any other call). No payment, by her press or by
  itself, takes it while the request is open.
- The app never says no to a request by itself. Two others can answer one in her place, both as today:
  the app gives a full refund by itself when Sam's reason is the connection and "Call connection" clearly
  shows that Hana's connection was bad (your plan 77); and you can answer or close a request from the
  admin page.

So a refund a guest asks for is decided while the money is still with us, and by the host, apart from those
two cases. That is so today and stays so.

**The one gap.** A host can also give a refund of her own free will, without a request or after the 24
hours (Sam writes to her two weeks later, and she wants to be kind). She can do that only until the money
of that call has been sent to her. After that the website no longer offers her the refund, and the phone
apps say: "The host has already been paid for this call. A refund now has to go through support." That is
not new: it is so today for every host who presses "Collect earnings". But with a weekly payment it becomes
the normal state of every call that is about a week old.

**Why it was left like that** (plan 50, 26 November 2026): a host who has her money in her bank and then
"refunds" a friend would be refunding with our money. Taking her share back from Stripe first could not be
made safe.

**What decision 8 means.** The way plan 50 named for later: she gives the refund out of earnings of hers
that have not been sent yet, so that we never pay her part of it. (Our own fee goes back to the guest in
proportion and Stripe keeps its card fee, as with every refund today; and if a later call whose earnings
covered the refund is lost to a bank dispute and she never earns again, that part is ours, as it is today
for any call she was paid for.) Hana's share of Sam's call, $40, was paid to her
last Tuesday; this week she has $95 waiting; she refunds Sam, and her next payment is smaller by what her
share of that call loses. If she has less waiting than that, she cannot yet, and the screen says so.

**What the investigation found (plan 210, 1 January 2027).** Two investigations, the builder's and
Astra's. For a host paid through our account (the United States and Hungary) it is safe: her waiting money
is with us, and the amount is set aside before Stripe is asked. For every other host it is not shown to be
safe: her money is in her own Stripe account, and Stripe pays the guest back even when that account is
empty, which would leave the loss with us. By the founder's rule those hosts do not get it. For them a
refund of her own free will still ends when she is paid; a refund a guest asks for is not touched, in any
country. In the United States and Hungary it ends 30 days after the call. Once it has ended, the line
"Refund" is simply not shown.

## What a host sees (website and phone apps)

Hana lives in Los Angeles. She has a call on Friday and one on Sunday at 10 PM. Her share of the first
is $80 and of the second $40 (what is hers after our fee and the payment processing fee).

- Under "Earnings" on her Hosting page one line stands beside the button, also when nothing is ready:
  **"Your weekly payment starts automatically every Tuesday at 4:00 AM, your local time."** The same line
  is in the "Ready to collect" box on her Home page (that box is only there while she has money to
  collect) and in the phone apps. (The founder's choice, 1 January 2027, of the wording Astra proposed;
  the first version read "Paid automatically every Tuesday at 4:00 AM.")
- On Tuesday at 4:00 AM Los Angeles time, $120.00 goes to her Stripe payout account, with no fee. She
  pressed nothing.
- Her last payment under "Earnings" reads as today, with one line added:
  **"Creator Blvd started this one by itself: your weekly payment."** ("started", not "sent": a payment
  that was started can still be refused by Stripe, and the lines that say so today stay.)
- If she presses "Collect earnings" on Saturday, $79.75 goes out then ($80.00 less the 25-cent payout
  fee of a press), and Tuesday sends the $40 call, all $40.00.
- With less than $1.00 ready on Tuesday, nothing is sent. It joins the next payment. (Proposed by the
  builder: each payment costs us about 25 cents at Stripe. Where Stripe's own smallest payment to a bank
  in her country is higher, `smallestPayoutOf`, that one holds.) **But never for ever:** once the oldest
  part of it has been ready for 28 days, the next Tuesday sends it anyway, so a host who stops with 50
  cents is still paid, with no reminder needed (CodeRabbit: without this, taking out the 90-day send
  would leave such an amount with us for good). Read from the shares' own dates; nothing new is stored.
  Only an amount under Stripe's own smallest payment stays, as today: Stripe will not send it.
  **The two numbers, for every country** (the founder asked, 2 January 2027, and left it to the builder: "do
  what you think is the best"; settled): the 28 days are the same everywhere. The small amount is **the lowest price a call
  can have in her currency**, the number the app already keeps for each currency (`minPricePer15Cents`):
  $1.00, A$1.00, €1.00, £1.00, 25 Kč, 10 kr, 5 zł and so on, each worth about one US dollar. No new list
  of numbers, and no screen names it. Where Stripe's own smallest payment is higher, that one holds.
- A call that ends on Monday at 5:00 AM is ready on Tuesday at 5:00 AM, an hour late for that Tuesday. It
  is paid the Tuesday after, or sooner if she presses.

### How long until the money is in her bank (the line that changes with her)

Today every host in the United States reads, every time, "Stripe then pays your bank. A first payout
typically takes 7 to 14 days." New:

- Until the first payment to her payout account is 14 days old:
  **"Stripe then pays your bank. Your very first payment typically takes 7 to 14 days. After that, 1 to 4
  business days."**
- After that: **"Stripe then pays your bank, typically in 1 to 4 business days."**

Why 14 days and not "only the first time": with a payment every week, her second one comes 7 days after
the first, while Stripe's first wait may still be running.

Hosts outside the United States are paid from their own Stripe account (all but Hungary, since plan 189).
They read "A payment usually arrives within a few working days; your first one can take longer." today.
New:

- First: **"Stripe pays your bank from your own Stripe account, in your own money. Your very first payment
  typically takes 7 to 14 days. After that, 1 to 4 business days."**
- Later: **"Stripe pays your bank from your own Stripe account, in your own money, typically in 1 to 4
  business days."**

A host in Hungary (paid through our account in US dollars) reads "pays your bank on its own schedule"
today. She gets the same two endings.

The numbers are Stripe's own words (docs.stripe.com/payouts and its page on payouts to connected
accounts): a first payout "typically ... within 7–14 days"; a payout we ask for "typically take[s] 1–4
business days to arrive"; an ordinary payout reaches the bank "typically ... 1-2 business days after
submission".

### Other places that say how a host is paid

- **/creators**, "When do I get the money?": "... Your weekly payment starts automatically every Tuesday
  at 4:00 AM, your local time, and you can collect sooner whenever money is ready. Stripe then pays your bank, typically in 1 to 4
  business days; your very first payment typically takes 7 to 14 days."
- **The fee sentence** (yours, 1 January): "In addition, a 25¢ payout fee is taken each time you collect,
  to cover Stripe's transfer to your bank." It stays word for word: with a free weekly payment, "each time
  you collect" is exactly the press. The same for its two sister sentences for other currencies.
- **Sentences that would become untrue** and are reworded in the same change: the lines behind "Fees and
  how I am paid" that say money is kept "until you collect" (`earnings-box-words.ts`), and the screen and
  email after a host changes her country, which say her earlier money is sent "when you press" (`country-words.ts`).
- **The agreements**, as new versions (see "The agreements and the lawyer").

## The rule

- **Who.** Every host with an open account, paused or not. Not an account its owner deleted and not one
  the founder closed: both have their own sends already, unchanged.
- **When.** Her weekly moment is Tuesday 4:00 AM in her account's time zone (`user.timeZone`); with none
  saved, New York time (the app's usual fallback, `zoneFor`). The helper looks every ten minutes. It starts
  a weekly payment for a host only when something she can collect was ready by her latest Tuesday 4:00 AM
  and no weekly payment was made for that Tuesday yet. So:
  - a Tuesday with nothing ready stays empty: a call that becomes ready on Wednesday waits for the next
    Tuesday, or for her press;
  - a helper that was down at 4:00 AM sends when it is back; after several missed weeks there is one send
    of what has gathered;
  - no send for a Tuesday before the day this rule starts.
- **What.** The collection her own press would make at that moment (`collectEarnings`): the same shares,
  every hold of today, and **no payout fee** (decision 2). What counts as "ready" is her press's rule: 24 hours after a
  call, and with a refund request not before she has answered (decision 9). **Once started, it takes what is ready at that moment, not
  only what was ready at 4:00 AM.** That is meant, and it holds for a late start too: a share that became
  ready at 4:05 AM goes with it, and so does Wednesday's call when the payment only goes on Thursday (the
  helper was down, or her payout account was not ready until then). The Tuesday moment decides only
  *whether* a payment is started. She gets that money sooner, and the collection stays exactly the one her
  press would make, with no second way to pick shares. One thing follows, and is accepted: for a host
  paid from her own Stripe account, a share sent on Thursday ends her own refund of that call then, a few
  days before the next Tuesday would have.
- **Two things the weekly send does not do that her press does** (both are the helper's rules of today):
  it does not send money we hold for her while she owes Creator Blvd money that is not yet taken, called
  off or settled (plan 79's check, kept: we do not send money by ourselves to someone who owes us); and it
  starts nothing while an earlier collection of hers has no answer from Stripe yet.
- **A Tuesday with nothing to send stays empty.** If nothing of hers could be collected at her Tuesday
  4:00 AM (nothing ready, everything held, less than $1.00, she owes money), that week is over: a hold
  that ends on Wednesday does not start a Wednesday payment.
- **One send a week.** A host with money in two places (after a move, or US dollars beside her own money)
  gets the place with the oldest money this Tuesday and the other one the next Tuesday, the order
  `collect-place.ts` already uses. Or she presses.
- **When it cannot go on Tuesday, it is tried again once a day** until it goes or the next Tuesday comes:
  her payout account is not ready, a bank's dispute message waits to be handled, Stripe does not answer.
  She fixes her payout details on Wednesday and is paid on Thursday without pressing. The message of
  decision 5 is written once, not each day.

## How it is built

Three parts, each its own pull request, so that no screen promises a Tuesday before the send exists.

**Part A: the bank-time lines.** True today, with or without a weekly payment.
- `earnings-box-words.ts`: `afterHome`, `afterOwnAccount`, `afterAbroad` each become two sentences (first,
  later). `earnings-lines.ts` (`after`), `src/app/host/page.tsx`, `src/lib/app-door/earnings.ts` choose
  between them.
- "First": no collection of hers to this payout account went through more than 14 days ago (read from the
  collections the books already keep, beside `lastCollectionThrough`). No new column.
- `become-words.ts`: the later time is added to the /creators answer.

**Part B: the weekly send, built and not yet started.**
- `src/lib/payments/weekly-moment.ts` (new, no database): a host's latest Tuesday 4:00 AM in her time zone
  before a given moment, the calendar date of that Tuesday, and the start day before which there is none.
  Daylight saving time is the zone's own matter: 4:00 AM stays 4:00 AM. Every line tested. While the start
  day is not set, nothing is sent.
- `src/lib/payments/uncollected.ts`: a fourth reason beside "deleted", "silent" and "waited": "weekly".
  `claimTry`, `runTry` and `mayCollect` are reused: the try is written under her lock, the collection runs
  under the try's own id, a try run again is the same collection. A weekly try is only written when a
  share she can collect was ready by the weekly moment, and a day after her last one at the earliest (the
  day between tries that exists today).
- `src/db/schema.ts` and one migration: one new column, `uncollected_tries.week_of`: the calendar date of
  the Tuesday a try belongs to (a date, not a moment, so a changed time zone cannot make a second week out
  of the same Tuesday); empty for the other kinds. A unique index on host and week for tries that made a
  collection: one weekly payment for one Tuesday, whatever else goes wrong.
- `worker/closer.ts`: a weekly pass every ten minutes, in its own loop, so it never waits behind the daily
  round.
- No payout fee on a weekly collection (decision 2): `collect.ts` writes its shares with a payout fee of
  zero for this reason alone; for a host paid from her own Stripe account the step that takes the fee out
  of that account is left out (`own-account-collect.ts`). A press, the 75-day send and the send to a
  deleted account keep the fee they have today.
- Telling: a weekly try that made its collection is marked as told at once and writes nothing
  (decision 4). It must be marked: an account's deletion waits for every try that is not yet told
  (`wiping.ts`). The "could not send" message of decision 5 gets words of its own (the ones that exist say
  "90 days", "25 cents" and "once a month") and a sender that also covers a host paid from her own Stripe
  account; keyed by her last collection that went through.
- A press says which place it showed. Today a confirmation ("Collect €40.00?") is tied to the money and
  the figures she saw, not to the account. With the helper sending by itself, a moved host who leaves the
  question open over 4:00 AM could confirm one place and be paid from the other. The press carries the
  place; if it is no longer the one the collection would take, she reads the new figures first
  (`collect.ts`, the `seen` a press already carries).
- Three points for the day this part is built (Astra's second look): "could be collected at her Tuesday
  4:00 AM" must count the holds of that moment, not only a share's ready date; a weekly try that was
  written and not run before her next Tuesday is ended without sending (today's recovery would run it at
  any age); and a collection that was accepted and then refused whole by Stripe counts as "could not go",
  not as that week's payment: **the step that records the refusal empties that try's `week_of`**, so the
  unique index lets the daily retry make that week's payment (CodeRabbit: a try is marked "collected"
  when its collection is accepted, before Stripe answers, `mayCollect`, so without this the refused try
  would keep the week). A collection with no answer yet, and one that went through, keep it.
- A real check script, `scripts/weekly-payment-check.ts`.

**Part C: switched on, and said everywhere.**
- The start day is set.
- Words: the line "Your weekly payment starts automatically every Tuesday at 4:00 AM, your local time."
  (earnings box, Home box, apps), "your
  weekly payment" beside a collection the weekly send made (read from the try's `week_of`; it must never
  be described as 90 days of silence), the fee sentences in `fee-terms.ts`, the /creators answers in
  `become-words.ts`, the fold's "until you collect" lines, `country-words.ts`.
- Phone apps: `src/lib/app-door/earnings.ts` sends the filled-in lines; `mobile/src/app/hosting/earnings.tsx`
  and `mobile/src/home/collect.tsx` draw them. New parts of the answer are optional for an older app.
- Plan 79 taken out (decision 6): the 90-day send and the round of the two reminders in `worker/closer.ts`;
  reminders already queued are dropped; a collection already accepted under the old rule is finished and
  told as before. Kept: `hostLastActiveAt` (other rules use it), the founder's page "Earnings that still
  wait", the 75-day send.
- New versions of the agreements, and `docs/for-the-lawyer.md` (section 161, written with this plan).
- Languages: the new sentences are English. In the other 23 languages a changed sentence shows in English
  until it is translated (`words.ts`), so the founder is asked to say "translate" when part C is in.

### Part A2: a call with a refund request is ready once she has answered (decision 9)

Sam's call with Hana ends on Sunday at 10:30 PM. He asks on Monday at 3 PM. She answers "charge in full" on
Monday at 6 PM. Today her money for that call is ready on Tuesday at 10:30 PM, so it misses Tuesday's
4:00 AM payment and waits a week. New: it is ready on Monday at 10:30 PM and goes out on Tuesday.

- `rules.ts`: `readyToCollectAt` loses the longer wait (`COLLECT_AFTER_REQUEST_MS`): 24 hours after the
  call's end, never before the charge is recorded. Nothing else changes: an open request still holds every
  charge of the call (`heldBack`, "request"), and so does an answer that is still being carried out
  ("answer_applying").
- `refunds/requests.ts`: asking no longer moves the ready date of money that was already taken to 2 days.
- `membership/calls.ts` and `membership/months.ts` use the same function and follow.
- Host Agreement 7.2 ("2 days after the call ends and not before you have answered the request") becomes
  "not before you have answered the request". No screen names the 2 days. Two screens say that a refund
  request makes the money later ("ready 24 hours after it ends, or later if the guest has not paid yet or
  asks for a refund": `earnings-box-words.ts`; the answer "When do I get the money?" on /creators,
  `become-words.ts`). That stays true until she has answered. New: "... or until you have answered a
  refund request" (the founder, 1 January 2027: "we go with your proposition").
- Dates already written under the old rule (CodeRabbit): asking writes the 2 days into a payment's
  `transferDueAt`, and a collection reads that stored date. The migration of this part sets it again, to
  24 hours after the call's end, for every payment not yet sent whose call has a request. Holds are
  untouched, so nothing goes out before she has answered.
- The checks that expect 2 days today are changed with it: `src/lib/payments/rules.test.ts`,
  `scripts/refunds-check.ts`, `scripts/member-calls-check.ts`.
- Astra's look (1 January 2027): "Plan 209's proposed rule is sound." It walked eight cases (an early
  answer, no answer, the automatic connection refund, the founder's answer, a call paid afterwards, a call
  paid partly with member time, a membership month in the host's name, a request in the guest's last
  minutes) and in none could money be collected too early.

## What can go wrong with money, and what holds

- **Two helpers at once, or she presses at 4:00 AM.** Her lock, the one open try, the unique week, and the
  last question inside the step that accepts the collection. Whoever comes second finds what is left.
- **She leaves "Collect $119.75?" open over 4:00 AM.** In US dollars her press takes what is ready when
  she confirms, as it always did; after the weekly send that is usually nothing, and nothing is sent. For
  another money, or another place, she reads the new figures first (part B).
- **The helper stops halfway.** Before the collection is accepted, `rerunUnfinishedTries` runs the saved
  try again. After it, `reconcileOperations` finishes its written-down transfers under their own Stripe
  keys, as for a press today. No fresh payment is ever started to settle an unknown answer.
- **Her payout account is missing or not ready.** Nothing is sent and nothing goes to another account. The
  earnings box says why, as today; she gets the one message of decision 5; the helper tries once a day.
- **A dispute, a refund request, a hold.** That share stays back (`heldBackNow`, unchanged). The rest goes.
- **The bank sends a payout back.** Plan 79's part 4, unchanged: she is told, Stripe pays again once her
  bank details are right, and no second fee is taken.
- **75 days and Tuesday meet.** A 75-day send that took a share leaves nothing of it for Tuesday, and the
  other way round: one share is in one collection.
- **Money leaves sooner.** A refund on the host's own idea is only possible until the money is sent (see
  "Refunds stay with the host" and decision 8), and after a bank dispute more hosts will owe money back than when their money sat with us (plans 47 and 50
  handle that as today).
- **The clocks change, or she changes her time zone.** The moment is worked out in her zone each time. The
  week is the Tuesday's date, so one Tuesday is one week in any zone.
- **A bank holiday.** Stripe pays on the next business day. We promise the day we send, not the day her
  bank shows it.

## The agreements and the lawyer

New versions, made from those of 31 December 2026, in part C:

- **Host Agreement:** 6.4 (the payout fee is taken when you collect with the button, not from the weekly
  payment; the words "after 90 days without a sign of life" go), 7.2 and 7.7 (we send what is ready once a week, on Tuesday at 4:00 AM in
  the time zone of your account; you can collect sooner; what happens when it cannot be sent), 21.8b (the
  payout fee of a host paid in her own money: today it names only the 75-day send as automatic, and
  section 21 goes before the general rules), 8.2 if decision 8 is built ("After you have collected it,
  only Connect can refund the customer"), and the short version. The other sections that name the 90
  days or "until you collect" are brought into line.
- **Terms of Service 9.3a** and **Privacy Policy 2.2, 3 and the part on earnings not collected** name the
  90-day send and its reminders: corrected.
- **Host Agreement 7.2 again, for decision 9:** "2 days after the call ends and not before you have
  answered the request" becomes "not before you have answered the request".
- **For decision 8** (a host's refund after she was paid) the sections are listed in plan 210, "The
  agreements that change".
- No email about the changed agreement; it is accepted when she next opens the app (plan 91). There are no
  real hosts yet. Before launch, the Host Agreement's own rule on changed fees (30 days' notice, sections
  6.7 and 19.2) has to be looked at for hosts who joined under the old text.

The lawyer's points are in `docs/for-the-lawyer.md`, section 161 (and 162 for plan 210).

## What is not built, and why (kept up to date)

- **A free weekly payment, and a switch to turn it off**: decisions 2 and 3.
- **An instant payment to a debit card** (what Uber's $1.75 buys): not asked for.
- **A limit on presses of "Collect earnings" a day** (the founder asked, 1 January 2027): not needed while
  each press carries its fee. He took the 24 hours between collections away himself (plan 185).
- **A message each week**: decision 4.
- **The real day her bank is paid**: the app does not read a US host's bank payouts today, so the line says
  Stripe's "typically" and never a date.
- **Whether Stripe counts its first wait for a US host from our first transfer to her account**: Stripe's
  pages do not say; they say to go by the dates Stripe shows for each account. The line keeps "typically".
- **Both places of a moved host on the same Tuesday**: one send a week; the other place follows a week later.
- **A weekly statement**: plan 207, decision 4. Each payment is marked as hers or automatic instead.
- **A host's own refund after she was paid**: decision 8. A plan of its own; part C waits for it.

## How it is checked

- Tests for `weekly-moment.ts`: just before, at and just after 4:00 AM in Los Angeles, New York, London,
  Tokyo and Auckland; both changes of the clocks; an empty or wrong time zone; a changed zone after a send;
  a helper back on Wednesday; two missed Tuesdays; a Tuesday before the start day. And for every new
  sentence.
- `scripts/weekly-payment-check.ts --payouts`, on a `_check` database with Stripe's test area and pretended
  days: a Tuesday send; no second send that week; an empty Tuesday and a call ready on Wednesday (nothing
  until the next Tuesday); a press on Saturday, then a smaller Tuesday; 25 and 26 cents; payout account not
  ready, then ready on Thursday (one message, one payment); a host who owes money; a dispute message
  waiting, then gone; a time zone changed after Tuesday's send; a question left open over 4:00 AM; two
  helpers and a press together; a stop after the try was written and after the collection was accepted; a
  deleted account is not held up by a weekly try; a host in Sydney (own account, own money) and one in Los
  Angeles at their own 4:00 AM; a moved host over two Tuesdays; the 75-day send beside it. Every share goes
  once, and the amounts add up to the cent.
- The older scripts and tests that read these lines or the 90-day send are changed and run again:
  `home-collect-check.ts`, `app-earnings-check.ts`, `payments-check.ts`, `host-way-call-check.ts`,
  `app-delete-check.ts`, `creators-by-country-check.ts`, `tip-check.ts`, `earnings-reminder-check.ts`,
  and `src/legal/registry.test.ts`.
- In a browser and on the phones: a host before her first payment, after it, and after day 14; Home,
  Earnings, the fold, /creators.
- What no check can show: the day a real bank credits a real host.

## The two plans this one was made from

**Taken from Astra's plan** (each checked against the code first):

1. The refund consequence: after a collection only Creator Blvd can give a refund (`COLLECTED_WORDS` in
   `rules.ts`), so a weekly payment ends the host's own chance within about a week. Told to the founder above.
2. Who is paid which way: since plan 189 only the United States and Hungary are paid through our account;
   every other host from her own Stripe account. The builder's plan had the bank-time lines the wrong way
   round in weight.
3. The weekly send waits while she owes money (plan 79's one check).
4. Plan 79's 90-day send and two reminders go (decision 6), with the Terms of Service and the Privacy
   Policy corrected. The builder's plan kept them as a safety net; together with decision 5 that would have
   been up to four emails about the same problem.
5. The line about Tuesday stands also when nothing is ready.
6. No send for a Tuesday before the rule started, and a short interruption does not use up a Tuesday.
7. Three lawyer points (existing hosts and notice, the refund chance ending, when our duty to pay is met).

**Not taken from Astra's plan, and why:**

- A 4:00 AM limit inside the collection itself, so that a helper running at 6:00 AM leaves a share ready
  at 5:00 AM for next week. Nobody is harmed when it goes a week early, and it would put a new condition
  into the step that moves money. (The 4:00 AM moment does decide whether a payment is started at all: see
  Astra's check, point 1.)
- Both places of a moved host on the same Tuesday, with a place written on each try. Three new columns
  where one does; the case is rare and passes by itself.
- A dated line "My next automatic payment: Tuesday, January 5 at 4 AM" and three lines above the button.
  More to read; one line says it.
- A bank-time line for a US host with no time in it ("each business day ... see the expected deposit date
  at Stripe"). The founder wants a time.
- The first-payment line only with the very first result. With weekly payments the second one falls inside
  Stripe's first wait.
- New lines under "Earnings" for a failed try. The earnings box already says why she cannot collect.

## Astra's check of this plan (GPT-6.3 Astra, 1 January 2027)

It found no way for the same share to be sent twice, and twelve points. All were checked in the code and
taken, in this form:

1. **An empty Tuesday could become a Wednesday payment.** The plan looked for "the latest Tuesday with no
   send"; with nothing ready on Tuesday, Wednesday's first ready call would have been paid at once, with a
   fee, and again the next Tuesday. Now a payment is only started when something was ready by the Tuesday
   moment.
2. **A changed time zone could make two weeks of one Tuesday.** The week is now the Tuesday's date.
3. **A question left open could pay another account.** The press now carries the place it showed (part B).
4. The "could not send" words that exist are false for a weekly payment: words and sender of their own.
5. A weekly try that is never "told" would hold up an account's deletion: it is marked as told at once.
6. A passing refusal after the try was written used up the week: now tried again once a day.
7. "sent this one by itself" can be untrue for a payment Stripe refused: "started".
8. The fold line promised "everything ready ... is sent that day" (untrue with two places or a debt), and
   other sentences still said "until you collect": one line with the hour, and those sentences reworded.
9. Host Agreement 21.8b was missing from the list.
10. Three check scripts and the legal registry test were missing from the list.
11. Two descriptions of today's code were not exact (what stops a helper's send and not a press; a changed
    sentence shows in English in the other languages until translated).
12. The examples: a call ending Monday 5:00 AM waits almost eight days; a year can have 53 Tuesdays.

## Astra's second look (GPT-6.3 Astra, 1 January 2027, after the refund section was added)

"The weekly payment rule is broadly sound": no way to send a share twice or to take two weekly fees for one
Tuesday. Nine points, fewer than the first time, and five of them about the new refund section. All taken:

1. The host does not always decide a request: the automatic connection refund and the founder's own answer
   are now named. The app never refuses a request by itself.
2. Both 24 hours are named: the guest's to ask, the host's to answer; and that her money stays held after
   her 24 hours too.
3. Decision 8 has a real obstacle for a host paid from her own Stripe account: said plainly, and nothing
   is promised.
4. The examples mixed up the guest's price and the host's share: they now say "her share".
5. The lawyer's question and Host Agreement 8.2 described the rule decision 8 would replace: both named.
6. to 8. Three points for the day part B is built (holds at the Tuesday moment, an old try, a collection
   Stripe refused whole): written into part B, and "A Tuesday with nothing to send stays empty" into the rule.
9. What a host reads after she was paid: the website removes the refund form, the apps say the sentence.

## The day and the hour, asked again (1 January 2027)

The founder: "is 'Tuesday at 4:00 AM' the best time? what do you and astra think?" Both answered
separately, and both say: keep it.

- **Tuesday is the earliest day that pays the whole weekend.** With the 24 hours after a call, a Monday
  morning payment would leave almost all of Sunday's calls for the week after. Wednesday adds one more day
  of calls and gives up a banking day.
- **Most bank holidays in the United States fall on a Monday.**
- **The bank before the weekend.** Stripe's 1 to 4 business days from a Tuesday are Wednesday, Thursday,
  Friday or Monday; from a Wednesday they are Thursday, Friday, Monday or Tuesday.
- **4:00 AM** counts a late Sunday night as Sunday, is the hour with the fewest calls, and is clear of the
  hour a clock change skips or repeats. Midnight cuts off a host still working; 6:00 AM gains nothing; one
  hour for the whole world would give every host a different cut-off and a sentence that is harder to say.

**One thing Astra added that the founder should know.** A host paid from her own Stripe account (every
country but the United States and Hungary) also waits until Stripe has made the money available in that
account, which takes Stripe some days (`rules.ts`, "at_stripe"). So for her, some of the weekend's calls
can miss Tuesday and go out the Tuesday after, whatever day is chosen.

**A wording Astra proposed, and the founder took:** "Your weekly payment starts automatically every
Tuesday at 4:00 AM, your local time." ("starts", because the bank comes later.) It replaces "Paid
automatically every Tuesday at 4:00 AM." everywhere in this plan.

## CodeRabbit's review (2 January 2027, pull request 836)

Five points on this plan, all real, all taken: an amount under $1.00 is sent on the first Tuesday after it is 28 days old (five weeks at most);
a payment that starts late takes what is ready when it starts, said outright in decision 1 and in the
rule; a collection Stripe refuses whole frees its week; dates stored under the 2-day rule are set again;
and the lawyer's section 161 now names the $1.00 and the one place a week.

## What was built (kept up to date)

**Part A, the bank-time lines (1 January 2027).** As planned. `earnings-box-words.ts`: `afterHome`,
`afterOwnAccount` and `afterAbroad` are each two sentences, `first` and `later`. "First" is decided by
`firstPaymentStill` (`collect.ts`): no collection of hers to this payout account went through more than 14
days ago (`stillFirstPayment`, `rules.ts`); the account is the one written down with each share's transfer, so
a host who moved starts again with her new account. No new column. The website's fold and earnings box and the
apps' door all ask the same function; the phone apps needed no change (they draw the sentences they are sent).
/creators: all three answers end with Stripe's two times.

- **The one sentence the plan did not write out:** a host in Hungary "gets the same two endings". Built as:
  "... Stripe turns them into your own money and pays your bank. Your very first payment typically takes 7 to
  14 days. After that, 1 to 4 business days. Your Stripe dashboard shows what arrived and when it is paid." and
  "... and pays your bank, typically in 1 to 4 business days; your Stripe dashboard shows what arrived and when
  it is paid." The half-sentence about her Stripe dashboard was kept. The founder is told.
- **Not built in this part, on purpose:** nothing about Tuesday (part C), and no picture was retaken.
- **Checked:** unit tests for every sentence and for the 14 days; on a private database, with Stripe's test
  area, `app-earnings-check --payouts` (a real first payment: the first sentence right after it and 13 days
  after it, the second 15 days after it; a collection Stripe refused whole is no first payment),
  `creators-by-country-check`, `own-currency-check` (its four lines about agreement versions of December
  fail on main already and are not this change); in a browser, the Hosting page before a first payment, 3
  days after it and 15 days after it. Not checked: the screens on a phone (the apps were not changed).

**Part A2, a call with a refund request is ready once she has answered (2 January 2027).** As planned.
`readyToCollectAt` (`rules.ts`) no longer asks whether there is a request: 24 hours after the call's end, never
before the charge is recorded. `COLLECT_AFTER_REQUEST_MS` is gone. Asking no longer moves the date of money
that was already taken (`refunds/requests.ts`). `payments/actions.ts`, `membership/calls.ts` and
`membership/months.ts` follow. Migration `0180_ready_after_request.sql` sets the stored date again for every
share not yet sent whose call has a request, only ever to an earlier moment. The two screen sentences say
"... or until you have answered a refund request".

- **Not built in this part, on purpose:** the new Host Agreement 7.2. It comes with part C, with the other
  agreement changes (the founder's order of the parts). Until then the agreement in force names 2 days and the
  app pays sooner; `docs/for-the-lawyer.md`, section 161, says so.
- **Not changed:** a membership month paid in the host's own name has one payment for the whole month, whose
  date is the latest of its calls' dates. A month already written under the old rule keeps its date (a day
  later at most, and only when a call with a request ended in the month's last day). There are no real hosts.
- **Checked:** unit tests (Sam's Sunday call: ready Monday 10:30 PM, before Tuesday 4:00 AM). The migration
  tried for real on a private database: five payments written as the old rule left them; after it, the one
  with an answered request read 24 hours, one answered 30 hours after the call read 30 hours, and a payment
  with no request, one already sent and one charged after the 2 days were untouched. `refunds-check` and
  `member-calls-check` with Stripe's test area, changed where they expected 2 days.

**Part B: the weekly payment, built and not switched on (2 January 2027).** `WEEKLY_START_DAY`
(`src/lib/payments/weekly-moment.ts`) is empty, and while it is, the helper's look does nothing.

- `weekly-moment.ts` (no database): her latest Tuesday 4:00 AM, the Tuesday's calendar date, the start day,
  and when a week is over. Tested just before, at and after 4:00 AM in Los Angeles, New York, London, Tokyo
  and Auckland, over both changes of the clocks, with no or a wrong time zone, after a changed zone, after
  missed Tuesdays, and before the start day.
- `uncollected.ts`: `collectWeekly` (the look), `claimWeeklyTry`, and a weekly try's own run. `mayCollect`,
  the try's id as the collection's id, and the recovery of a try that stopped are the ones every send of the
  helper uses. `collect.ts`: a collection marked `weekly` takes no payout fee, lets a small amount wait
  (`weeklyAmounts` in `pricing.ts`: under the lowest call price of her money; once its oldest part has
  been ready for 28 days, the next Tuesday sends it, so 28 days and up to a week more), and leaves
  what Creator Blvd holds alone while she owes money (`owesConnect`). For a host paid from her own Stripe
  account nothing had to be left out by hand: with no share carrying a fee, the step that takes the fee out
  of her account has nothing to take.
- `worker/closer.ts`: the look every ten minutes, in a loop of its own.
- The message of decision 5 has words of its own (`weeklyCouldNotSendWords`), is keyed by her last collection
  that went through, and covers a host paid from her own Stripe account. **Its subject is the builder's**
  ("We could not send your weekly payment"); the plan gave only the text. The founder is told.
- **Two columns, not one** (`uncollected_tries`, migration 0181). `week_of`, as planned. And `week_ended`,
  which the plan did not foresee and Astra's three points needed: "empty" (at the first look of that week
  nothing could be collected for her Tuesday, so the week is over and a hold that ends on Wednesday starts
  nothing) and "refused" (Stripe refused the whole collection, so it is not that week's payment). The plan
  said the refusal "empties that try's `week_of`"; the date is kept and the try is marked "refused" instead,
  with the same effect on the unique index, so that part C can still read from the try that a refused
  collection was a weekly one. The mark is set at the next look at her, under her lock, not in each of the
  five places where a share can be refused.
- **Which refusals are tried again the next day, and which end the week** (the plan named three; the code
  needed all of them sorted): tried again: payout account not ready, a dispute message waiting, an earlier
  collection without its answer or still being finished, a payment or refund still being written down,
  Stripe has not made the money available, her earnings kept changing under the look. Everything else
  (nothing ready, too little, below the bank's smallest payment, a deleted or closed account) ends the week.
- **A week is written down as empty only when a share of hers had its date by that Tuesday.** A host whose
  first call became ready on Wednesday gets no row at all: nothing can change for that Tuesday later. And an
  empty week is a note, not a try: it does not make the next send wait a day.
- **She changed her time zone westwards after a send** (paid in Tokyo, then Los Angeles, where it is still
  Monday): a weekly payment for that Tuesday *or a later one* stops a new one, so she is not paid for "last
  week" on top.
- **A press says which place it showed.** `seenOf` (now in `collect-place.ts`, which needs no database) adds
  a short mark of the place to the figures a press carries back; the mark is made from the place's name and
  is never the account's number. The Hosting page, the box on Home and the apps' door send it; the phone
  apps needed no change, because they send back what they were given. If the place the collection would take
  is another one, the press is refused with the sentence that exists ("What is ready has changed since this
  page was opened. Please look at the new amounts and press again."), in US dollars too. A page or an app
  from before names no place and is taken as before.
- **Astra's read of the code (2 January 2027): seven points on the code, five on the check scripts.** Taken:
  an open "Collect $54.75?" on Home is asked anew when the place under it changes (the page reads itself
  again every few seconds, and would otherwise have swapped the place under an open question); a weekly try
  that finds nothing because her own press took every share a moment before, and that press has no answer
  from Stripe yet, does not end the week; the day between two tries counts weekly tries only (a host whose
  old share in an own account is stuck gets a 75-day try every day, and those would have kept her weekly
  payment away); a place that holds too little for a weekly payment is left out when her other place holds
  enough (a few cents in the account a host left would have stood in front of the $100.00 we hold for her);
  the Earnings page passes over a place that Stripe's balance says cannot be paid now, as a press does (the
  page showed it, the press took her other place, and with the place in the press that would have been
  refused each time; between two moneys this loop existed before); a weekly try that cannot be run because
  Stripe does not answer is run again for an hour, not for a day, and then waits for the next day's look.
  The scripts: the stop "after the collection was accepted" is now played with the helper's own last
  question; the changed time zone is looked at again after more than a day; the older sends beside the
  weekly payment are really due when they are asked; every message to her is counted; `own-currency-check`
  expects the place in what the app's button carries.
- **Astra's second look, at those fixes: three more points, all taken.** A press of hers that Stripe refuses
  in the instant between the weekly try finding nothing and the try being ended no longer ends the week
  (any other collection of hers accepted around the try keeps the week open, answered or not); the Earnings
  page now takes the same look at her own account's balance as a press for payments priced in US dollars
  too; and an account she left whose balance Stripe does not give is passed over by the page as a press
  passes it over. The instant in the first point cannot be played by a script; the other checks were run
  again and passed.
- **One point of Astra's not taken, and why.** If the helper is down over her Tuesday 4:00 AM, its first
  look afterwards judges "could something be collected for that Tuesday" by the holds of that look, not of
  Tuesday 4:00 AM: a share whose refund request she answered on Tuesday evening is then paid on Wednesday.
  Judging by Tuesday's holds would need a history of every hold (requests, disputes, debts, Stripe's days).
  The look comes every ten minutes and is not set to the minute of 4:00 AM, so on an ordinary Tuesday the
  two moments differ by up to ten minutes (a hold that ends at 4:05 is seen as ended by a look at 4:10),
  and by more only after an outage; what is paid is her own money that is ready; and she is paid some days
  earlier than the rule says, never twice. (CodeRabbit: the ten minutes belong here too.)
- **CodeRabbit's review of this part (2 January 2027, pull request 839): nine points, all taken.** The one
  that mattered: the Earnings page left out a place whose amount is under the bank's smallest payment by
  the plain amount, while a press asks Stripe for the balance of that account first (money missing there
  after a take-back is filled first, and then nothing goes to the bank at all). In that rare state the page
  showed another place than a press took, and since a press now names its place, every press was refused.
  The page no longer judges that by itself; it asks Stripe as a press does (`placeToCollect` in
  `collect.ts`). The others: the "could not send" message names the amount in the money of an own Stripe
  account (A$15.00, not $10.00); the weekly check script starts on a Tuesday with no change of the clocks
  in the ten weeks after it; `own-currency-check` compares the whole mark of a press and presses with it;
  and five sentences in this plan, the lawyer's file and the module record say exactly what is so (a page
  or app from before names no place; 28 days and up to a week more; the ten minutes between two looks;
  which part of `own-currency-check` was run). Run again afterwards, all passed: unit tests,
  `weekly-payment-check` (63), `own-currency-check` (312), `host-way-call-check` (272),
  `app-earnings-check` (74), `home-collect-check` (20), `payments-check` (172).
- **Not played by a script:** the place with too little beside a place with enough (it needs a host with two
  places and a payout account that is not ready). Read in the code by the builder and by Astra.
- **Not built in this part, on purpose:** the start day, every screen line, "your weekly payment" beside a
  collection, the agreements, taking out plan 79 (all part C).
- **Where the plan's checks were made:** a host paid from her own Stripe account and a host who moved are
  played in `scripts/host-way-call-check.ts`, which has such accounts, not in the new script (its hosts are
  in the United States).
- **Checked:** unit tests (the weekly moment; `weeklyAmounts` in every money; the message). On a private
  database with Stripe's test area, `scripts/weekly-payment-check.ts --payouts`, all checks passed: not
  switched on; a Tuesday send, whole and with no fee, nothing written to her; no second send that week; a
  call ready on Wednesday; a press on Saturday and a smaller Tuesday; a question left open over 4:00 AM; an
  empty Tuesday with a hold that ends on Wednesday; 99 cents, $1.00, and 50 cents that waits 28 days (the
  plan's "25 and 26 cents" were from before the weekly payment was free); payout account not ready and ready
  on Thursday (one message, one payment, and told again only after a payment went through); a try not run
  before the next Tuesday; a dispute message waiting; a collection Stripe refused whole; a host who owes
  money; two helpers and a press at once; a stop after the try was written and after the collection was
  accepted; a deleted account is not held up; a time zone changed after the send; New York and Los Angeles
  at their own 4:00 AM; a paused host; a closed account; every share once, to the cent.
  `scripts/host-way-call-check.ts` (Australia and Japan, 270 checks, all passed) now also plays: a press that
  showed her other place is refused and the press of the page as drawn collects; a moved host with money in
  her own Stripe account and money we hold: the first Tuesday pays her bank from her own account, whole, with
  no fee taken out of that account, the older sends start nothing an hour later, nothing more goes that week,
  and the next Tuesday sends what we hold to her Hungarian account, whole. Run again and passed:
  `payments-check --payouts`, `earnings-reminder-check`, `app-earnings-check --payouts`,
  `home-collect-check --payouts`, `tip-check --payouts`, `app-delete-check --payouts`, `own-currency-check`.
  After Astra's points were fixed, the weekly script (now 63 checks), `host-way-call-check` (272 checks),
  `own-currency-check`, `app-earnings-check` and `home-collect-check` were run once more: all passed.
  (`own-currency-check` was run without its part that reads the running website, `--app=`. That part has
  four lines about the agreement versions of December which fail on main already, see part A; they are
  not this change and were not run here.)
