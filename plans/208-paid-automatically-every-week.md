# Plan 208: hosts are paid automatically every week

1 January 2027. Not built. This is the plan for the founder's yes. It changes plan 59 (earnings wait until
the host collects) and plan 79 (a silent host is sent her earnings after 90 days), and keeps the button of
plans 185 and 186.

How this plan was made (the founder's wish): the builder wrote a plan, Astra (GPT-6.3 Astra) wrote one of its
own without seeing the builder's, and this is the third plan, made from both. What was taken from Astra's
plan and what was not is at the end.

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

1. **Every Tuesday at 4:00 AM in the host's own time zone**, everything that is ready at that moment is
   sent. Money from a call is ready 24 hours after the call, so this pays every call that ended before
   Monday 4:00 AM: Uber's week, with our 24 hours included.
2. **The weekly payment takes the usual payout fee** (25 cents for a host in the United States), like a
   press on "Collect earnings". The four companies pay weekly for free, but they keep a large part of every
   fare, and Stripe charges us for every payment to a bank. You said of the 25 cents: "we shouldn't lose
   that money". What it means for a host: one who collects once a month pays $3 a year today; paid weekly
   she pays up to $13 a year.
3. **On for every host, with no switch**, and **"Collect earnings" stays** for a host who wants her money
   sooner.
4. **Nothing is written to her when a weekly payment goes out**: no email, no message, no phone notice. She
   sees it under "Earnings" and in her bank.
5. **One message when a weekly payment cannot be sent because her payout account is not ready**: once, and
   not again until a payment has gone through. A message comes with its email, so this is one new email.
   Lyft does the same.
6. **The send after 90 days of silence and its two reminder emails go.** The weekly payment reaches a silent
   host too, so they would only repeat the message of decision 5. The send after 75 days in a host's own
   Stripe account stays: it guards a time limit of Stripe's.
7. **The sentences below**, and the new ending of your fee sentence.

**One thing to know before you decide.** Today a host can give a customer a refund herself until she has
collected the money of that call; after that only Creator Blvd can. With a weekly payment that moment comes
by itself, a week after the call at the latest. A refund request that waits for her answer still keeps that
call's money back.

## What a host sees (website and phone apps)

Hana lives in Los Angeles. She has a call on Friday ($80) and one on Sunday at 10 PM ($40).

- Under "Earnings" on her Hosting page one line stands beside the button, also when nothing is ready:
  **"Paid automatically every Tuesday."** The same line is in the "Ready to collect" box on her Home page
  (that box is only there while she has money to collect) and in the phone apps.
- Behind "Fees and how I am paid" (the fold that is there today), one line gives the hour:
  **"Everything ready by Tuesday 4:00 AM (Pacific Time) is sent that day."** The zone is hers, named as the
  app names time zones everywhere.
- On Tuesday at 4:00 AM Los Angeles time, $119.75 goes to her Stripe payout account: $120.00 less the
  25-cent payout fee. She pressed nothing.
- Her last payment under "Earnings" reads as today, with one line added:
  **"Creator Blvd sent this one by itself: your weekly payment."**
- If she presses "Collect earnings" on Saturday, $79.75 goes out then, and Tuesday sends the $40 call
  ($39.75).
- With 25 cents or less ready on Tuesday, nothing is sent. It joins the next payment.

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

- **/creators**, "When do I get the money?": "... You are paid automatically every Tuesday at 4:00 AM your
  time, and you can collect sooner whenever money is ready. Stripe then pays your bank, typically in 1 to 4
  business days; your very first payment typically takes 7 to 14 days."
- **The fee sentence** (yours, 1 January): "In addition, a 25¢ payout fee is taken each time you collect,
  to cover Stripe's transfer to your bank." A weekly payment is not a press. Proposed: "In addition, a 25¢
  payout fee is taken from each payment to you, to cover Stripe's transfer to your bank." The two sister
  sentences for other currencies ("0.25% plus A$0.25") get the same ending. Yours to choose.
- **The agreements**, as new versions (see "The agreements and the lawyer").

## The rule

- **Who.** Every host with an open account, paused or not. Not an account its owner deleted and not one
  the founder closed: both have their own sends already, unchanged.
- **When.** Her weekly moment is Tuesday 4:00 AM in her account's time zone (`user.timeZone`); with none
  saved, New York time (the app's usual fallback, `zoneFor`), and the fold line then says "New York time".
  The helper looks every ten minutes and sends for every host whose latest weekly moment has passed and
  who has no weekly send for that moment yet. A helper that was down at 4:00 AM sends when it is back. After
  several missed weeks there is one send of what has gathered. No send for a Tuesday before the day this
  rule starts.
- **What.** The collection her own press would make at that moment (`collectEarnings`): the same shares,
  the same payout fee, the same refusals (payout account not ready, 25 cents or less, a collection of hers
  still without Stripe's answer). What counts as "ready" does not change: 24 hours after a call, 2 days with
  a refund request, and every hold of today.
- **One thing the weekly send does not do that her press does:** it does not send money we hold for her
  while she owes Creator Blvd money that is not yet taken, called off or settled. This is plan 79's check,
  kept: we do not send money by ourselves to someone who owes us. Her own button is unchanged.
- **One send a week.** A host with money in two places (after a move, or US dollars beside her own money)
  gets the place with the oldest money this Tuesday and the other one the next Tuesday, the order
  `collect-place.ts` already uses. Or she presses.
- **A short interruption does not use up her Tuesday.** While a bank's dispute message waits to be handled,
  or a collection of hers has no answer yet, no weekly try is written, and the next look ten minutes later
  tries again. A clear refusal (her payout account is not ready) ends that week's try; next Tuesday tries
  again.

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
- `src/lib/payments/weekly-moment.ts` (new, no database): the latest Tuesday 4:00 AM in a time zone before
  a given moment, and the start day before which there is none. Daylight saving time is the zone's own
  matter: 4:00 AM stays 4:00 AM. Every line tested. While the start day is not set, nothing is sent.
- `src/lib/payments/uncollected.ts`: a fourth reason beside "deleted", "silent" and "waited": "weekly".
  `claimTry`, `runTry` and `mayCollect` are reused: the try is written under her lock, the collection runs
  under the try's own id, a try run again is the same collection.
- `src/db/schema.ts` and one migration: one new column, `uncollected_tries.week_of` (the weekly moment a
  try belongs to; empty for the other kinds), with a unique index on host and week. Two helpers at once
  write one try.
- `worker/closer.ts`: a weekly pass every ten minutes, in its own loop, so it never waits behind the daily
  round.
- `tellOfTry` writes nothing for a weekly try (decision 4). A weekly try refused because her payout account
  is not ready writes the "could not send" message that exists (`couldNotSendWords`), keyed by her last
  collection that went through, so it is written once until a payment goes through (decision 5).
- A real check script, `scripts/weekly-payment-check.ts`.

**Part C: switched on, and said everywhere.**
- The start day is set.
- Words: the line "Paid automatically every Tuesday." (earnings box, Home box, apps), the fold line with
  the hour and her zone, "your weekly payment" beside a collection the weekly send made (read from the
  try's `week_of`; it must never be described as 90 days of silence), the fee sentences in `fee-terms.ts`,
  the /creators answers in `become-words.ts`.
- Phone apps: `src/lib/app-door/earnings.ts` sends the filled-in lines; `mobile/src/app/hosting/earnings.tsx`
  and `mobile/src/home/collect.tsx` draw them. New parts of the answer are optional for an older app.
- Plan 79 taken out (decision 6): the 90-day send and the round of the two reminders in `worker/closer.ts`;
  reminders already queued are dropped; a collection already accepted under the old rule is finished and
  told as before. Kept: `hostLastActiveAt` (other rules use it), the founder's page "Earnings that still
  wait", the 75-day send.
- New versions of the agreements, and `docs/for-the-lawyer.md` (section 160, written with this plan).
- Languages: English only. The other 23 keep their old lines until the founder says "translate".

## What can go wrong with money, and what holds

- **Two helpers at once, or she presses at 4:00 AM.** Her lock, the one open try, the unique week, and the
  last question inside the step that accepts the collection. Whoever comes second finds what is left.
- **The helper stops halfway.** Before the collection is accepted, `rerunUnfinishedTries` runs the saved
  try again. After it, `reconcileOperations` finishes its written-down transfers under their own Stripe
  keys, as for a press today. No fresh payment is ever started to settle an unknown answer.
- **Her payout account is missing or not ready.** Nothing is sent and nothing goes to another account. The
  earnings box says why, as today; she gets the one message of decision 5.
- **A dispute, a refund request, a hold.** That share stays back (`heldBackNow`, unchanged). The rest goes.
- **The bank sends a payout back.** Plan 79's part 4, unchanged: she is told, Stripe pays again once her
  bank details are right, and no second fee is taken.
- **75 days and Tuesday meet.** A 75-day send that took a share leaves nothing of it for Tuesday, and the
  other way round: one share is in one collection.
- **Money leaves sooner.** A refund by the host is only possible until the money is sent (see above), and
  after a bank dispute more hosts will owe money back than when their money sat with us (plans 47 and 50
  handle that as today).
- **The clocks change, or she changes her time zone.** The moment is worked out in her zone each time. A
  new zone moves her next moment; the unique week still allows one send for one week.
- **A bank holiday.** Stripe pays on the next business day. We promise the day we send, not the day her
  bank shows it.

## The agreements and the lawyer

New versions, made from those of 31 December 2026, in part C:

- **Host Agreement:** 6.4 (the payout fee is taken from the weekly payment too, and no longer "after 90
  days without a sign of life"), 7.2 and 7.7 (we send what is ready once a week, on Tuesday at 4:00 AM in
  the time zone of your account; you can collect sooner; what happens when it cannot be sent), and the
  short version. The other sections that name the 90 days or "until you collect" are brought into line.
- **Terms of Service 9.3a** and **Privacy Policy 2.2, 3 and the part on earnings not collected** name the
  90-day send and its reminders: corrected.
- No email about the changed agreement; it is accepted when she next opens the app (plan 91). There are no
  real hosts yet. Before launch, the Host Agreement's own rule on changed fees (30 days' notice, sections
  6.7 and 19.2) has to be looked at for hosts who joined under the old text.

The lawyer's points are in `docs/for-the-lawyer.md`, section 160.

## What is not built, and why (kept up to date)

- **A free weekly payment, and a switch to turn it off**: decisions 2 and 3.
- **An instant payment to a debit card** (what Uber's $1.75 buys): not asked for.
- **A message each week**: decision 4.
- **The real day her bank is paid**: the app does not read a US host's bank payouts today, so the line says
  Stripe's "typically" and never a date.
- **Whether Stripe counts its first wait for a US host from our first transfer to her account**: Stripe's
  pages do not say; they say to go by the dates Stripe shows for each account. The line keeps "typically".
- **Both places of a moved host on the same Tuesday**: one send a week; the other place follows a week later.
- **A weekly statement**: plan 207, decision 4. Each payment is marked as hers or automatic instead.

## How it is checked

- Tests for `weekly-moment.ts`: just before, at and just after 4:00 AM in Los Angeles, New York, London,
  Tokyo and Auckland; both changes of the clocks; an empty or wrong time zone; a changed zone after a send;
  a helper back on Wednesday; two missed Tuesdays; a Tuesday before the start day. And for every new
  sentence.
- `scripts/weekly-payment-check.ts --payouts`, on a `_check` database with Stripe's test area and pretended
  days: a Tuesday send; no second send that week; a press on Saturday, then a smaller Tuesday; 25 and 26
  cents; payout account not ready (one message, not two, over three Tuesdays); a host who owes money; a
  dispute message waiting, then gone; two helpers and a press together; a stop after the try was written
  and after the collection was accepted; a host in Sydney (own account, own money) and one in Los Angeles
  at their own 4:00 AM; a moved host over two Tuesdays; the 75-day send beside it. Every share goes once,
  and the amounts add up to the cent.
- The older scripts that read these lines or the 90-day send are changed and run again:
  `home-collect-check.ts`, `app-earnings-check.ts`, `payments-check.ts`, `host-way-call-check.ts`,
  `app-delete-check.ts`.
- In a browser and on the phones: a host before her first payment, after it, and after day 14; Home,
  Earnings, the fold, /creators.
- What no check can show: the day a real bank credits a real host.

## The two plans this one was made from

**Taken from Astra's plan** (each checked against the code first):

1. The refund consequence: after a collection only Creator Blvd can give a refund (`COLLECTED_WORDS` in
   `rules.ts`), so a weekly payment ends the host's own chance within a week. Told to the founder above.
2. Who is paid which way: since plan 189 only the United States and Hungary are paid through our account;
   every other host from her own Stripe account. The builder's plan had the bank-time lines the wrong way
   round in weight.
3. The weekly send waits while she owes money (plan 79's one check).
4. Plan 79's 90-day send and two reminders go (decision 6), with the Terms of Service and the Privacy
   Policy corrected. The builder's plan kept them as a safety net; together with decision 5 that would have
   been up to four emails about the same problem.
5. The line "Paid automatically every Tuesday." stands also when nothing is ready, and the hour is in the
   fold.
6. No send for a Tuesday before the rule started, and a short interruption does not use up a Tuesday.
7. Three lawyer points (existing hosts and notice, the refund chance ending, when our duty to pay is met).

**Not taken from Astra's plan, and why:**

- A 4:00 AM limit inside the collection itself, so that a helper running at 6:00 AM leaves a share ready
  at 5:00 AM for next week. Nobody is harmed when it is sent a week early, and it would put a new condition
  into the step that moves money.
- Both places of a moved host on the same Tuesday, with a place written on each try. Three new columns
  where one does; the case is rare and passes by itself.
- A dated line "My next automatic payment: Tuesday, January 5 at 4 AM" and three lines above the button.
  More to read; one line says it.
- A bank-time line for a US host with no time in it ("each business day ... see the expected deposit date
  at Stripe"). The founder wants a time.
- The first-payment line only with the very first result. With weekly payments the second one falls inside
  Stripe's first wait.
- New lines under "Earnings" for a failed try. The earnings box already says why she cannot collect.
