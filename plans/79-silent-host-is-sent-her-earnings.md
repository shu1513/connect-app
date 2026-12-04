# A silent host is sent her earnings after 90 days (a change to plan 59)

**Status:** a plan only, nothing is built. Written 3 December 2026 by the builder from the
founder's decision of that day. It changes one rule of plan 59
(`plans/59-earnings-wait-for-the-host.md`) for one kind of host: a host who has given no sign of
life for 90 days. For every other host plan 59 stays as it is. Astra checked the plan once;
what was taken and what was not is at the end.

**Changed on 4 December 2026, after the plan was merged, at the founder's wish:** the money is
sent after 90 days of silence, not after 2 years and 5 months, and there are two reminders only
(after 30 and after 60 days). The founder's words: "I think sending the money 2 years and 5
months is too late. let's make it 90 days", and "30 days after inactive, we would send an email
reminder, then at 60 days, another reminder, then finally at 90 days, we just send the money. a
total of 2 reminders only". The plan below is rewritten for that. Astra did not read this
version; it checks the code of each part.

## For the founder: what this is

Since plan 59 a host's earnings wait at Connect until she presses "Collect earnings", with no
end date. The legal review of 3 December 2026 named that the largest money risk: in the United
States a state takes over money whose owner has been silent for some years (three in California
and Texas, five in New York and Delaware), and before that Connect would have to write to the
owner and report to the state.

You decided on 3 and 4 December 2026:

1. When a host has given no sign of life for **90 days** and has earnings waiting at Connect,
   the app sends that money to the host's bank by itself, through the host's Stripe payout
   account. (You first chose 2 years and 5 months, then said that is too late.)
2. If the send fails, the host gets an email at once: "we tried to send your $40, please check
   your bank details".
3. Whatever still cannot be sent goes on a yearly list for the accountant.

Your reason, in your words: "I don't want to ask for the host's address if it is not absolutely
necessary. so we can just do an automatic attempt of transfer money to the host from the last
active date." **So nothing in this plan asks a host for an address.**

You also asked for reminders: "in this case, we should remind the hosts early, not later from
the host's last active date about her money right?"

4. A host who has money waiting and has given no sign of life for **30 days** gets a reminder
   email: "You have $40 waiting. Sign in to collect it." After **60 days** he gets it once
   more. Two reminders, and no more.

Why it is built this way: money leaves Connect within three months, while the host's bank
details are still fresh. Connect never holds a host's money for years, which is what the legal
review worried about most.

An example. Tom is a host. Maria pays for a call with him in January 2027, and Tom's share of
it is $40. Tom signs in for the last time on 10 January 2027 and never presses "Collect
earnings".

- **The reminders come first.** On 9 February 2027 Tom gets the first email, and on 11 March
  2027 the second. If he signs in and collects after either, the story ends there.
- **Tom has a working payout account.** On 10 April 2027 the app sends his $40 to his Stripe
  payout account, and Stripe pays his bank. The usual 25-cent collection charge is taken, as
  for his own press, so $39.75 arrives (changed on 4 December 2026, see decision 8). Tom gets
  an email saying what was sent and what was kept.
- **Tom never set up a payout account** (or Stripe wants him to confirm his details). There is
  nowhere to send the money. On 10 April 2027 Tom gets an email: "We tried to send you your $40
  and could not, because you have no payout account. Sign in and set one up. The money stays
  yours." If Tom signs in, that is a sign of life: he is no longer silent, and his money waits
  for his own press again, as under plan 59. If he does nothing, the app tries again once a
  month without writing again, and his $40 stands on the list for the accountant.

One thing the shorter time changes. California asks the holder to write to the owner between
2 years and 2 years 6 months of silence, before money can go to the state. With 2 years and 5
months, the "we could not send it" email fell inside that window. With 90 days it does not. So
for the few hosts whose money still cannot be sent after two years, one more letter may be
owed then. That is for the lawyer and the accountant, and nothing is built for it now. (As
read from the California Code of Civil Procedure, section 1520.)

A host who signs in and collects now and then will never notice any of this. He only gets a
reminder when he has left money waiting and stayed away for 30 days.

**What comes first.** The date of last activity, the Host Agreement's new words, the reminders
and the send are all needed in the first three months after the app goes live (parts 1 to 3).
The Host Agreement must carry the new words before the first call is booked, because it says
itself that a change "does not apply to calls already booked" (section 19.2). So part 1 should
be done before the app goes live. The yearly list (part 5) can wait: no money can be old
enough for a state before the app has been live for about three years.

## What is there today (read in the code on 3 December 2026)

- **Earnings wait.** A host's share of each payment stays at Connect (in Connect's own Stripe
  balance) until she presses "Collect earnings". Then `collectEarnings`
  (`src/lib/payments/collect.ts`) asks Stripe whether her payout account is ready, takes 25
  cents, and sends the rest to her Stripe payout account; Stripe then pays her bank.
- **The helper that sends by itself still exists, for one kind of host only.**
  `src/lib/payments/uncollected.ts` runs once a day (started in `worker/closer.ts`). Since plan
  59 it sends only for a host who deleted her own account: it writes its try down in the table
  `uncollected_tries`, runs the very same collection her own button runs, without the 25 cents,
  and tells her by email what was sent (`src/lib/payments/uncollected-words.ts`). The old
  12-month send for an open account went through this same file before plan 59 took it out.
- **A collection without the charge is refused for an open account** (`collect.ts`, the words
  "This account is open, so a collection for it takes the usual charge").
- **There is no "last active" date.** The person's row (`user` in `src/db/schema.ts`) has none.
  What exists are the sign-in records (`session`): one for each device, valid for 30 days from
  its last use, and moved forward at most once a day. `deleteOldLogins`
  (`src/lib/retention.ts`) deletes each one 12 months after it ran out. So about 13 months after
  Tom's last visit the app no longer knows when it was. The phone apps use the same sign-in
  records as the website (`src/lib/auth.ts`).
- **"Payout account ready" already means the bank can be paid.** `refreshPayoutsReady`
  (`src/lib/payments/hosts.ts`) asks Stripe two things: can the account receive Connect's
  transfer, and can it pay out to the host's bank. A host with no payout account, or one Stripe
  wants more details from, is "not ready", and a collection is refused before anything is sent.
- **The app does not hear when a bank sends money back.** `src/lib/payments/stripe-events.ts`
  listens to Stripe's messages about card payments, refunds, bank disputes and reversed
  transfers. It has nothing about a payout from a host's Stripe account to her bank, and the
  list of messages Connect asks Stripe for (`scripts/stripe-webhook-setup.ts`) has none about
  it either. Once a transfer has reached her Stripe account, the money is in her own Stripe
  balance, not at Connect. Whether Stripe itself writes to her when her bank refuses it was not
  checked.
- **A paused host may collect** (`src/app/host/actions.ts`: "pausing stops new requests and
  calls, it does not keep back money already earned").
- **A share under a bank dispute, an open refund request or a hold is kept back by the
  collection itself** (`heldBackNow` in `collect.ts`), share by share. The other shares go.
- **Money a host owes Connect** is in the table `host_debts`. It is taken back by asking Stripe
  to reverse part of a transfer already sent (plans 46 part 3 and 47); some debts are never
  taken by the app and are settled by the founder by hand. A collection today does not look at
  debts.
- **The agreements.**
  - Host Agreement, version 2026-12-03, section 7.1: "Your share is not sent by itself."
    Section 7.7: "While your account is open, we do not send them to you ourselves: they wait
    until you collect them. We may still send them to your payout account sooner where the law,
    Stripe or a bank requires it." And: "Each time you sign in, take a call or collect, you show
    that you know of the money that waits for you."
  - Terms of Service, version 2026-12-03 (still a draft), section 15.1, which every user
    accepts at sign-up: "You agree to hear from us electronically. We send agreements, receipts,
    notices and other information by email and on the Service, and you agree that this meets
    any legal requirement that such things be in writing". Section 15.3: "Reminders can be
    switched off on your account page or with the link in them."
  - Host Agreement 19.2: "A change does not apply to calls already booked or membership months
    already begun."
  - Privacy Policy, version 2026-12-03: sign-in records are "Deleted 12 months after the sign-in
    ran out". It names no date that is kept longer.

## What is decided

Each point says whose it is.

1. **The rule. (founder)** A host with an open account who has given no sign of life for 90
   days, and has earnings that are ready, is sent them by the app.
2. **No address is asked for. (founder)** Not at sign-up, not later, not in the email.
3. **A failed send is told by email at once. (founder)**
4. **What cannot be sent goes on a yearly list for the accountant. (founder)**
5. **Two reminders by email. (founder: after 30 days, after 60 days, "a total of 2 reminders
   only")** A host with an open account who has money ready to collect, and whose last sign of
   life is 30 days old, gets one email: "You have $40 waiting at Connect. Sign in to collect
   it." At 60 days he gets it once more. At 90 days the automatic send is tried. After that no
   reminder is sent, whether the send worked or not. The email asks for no address.
   - **A reminder is not a sign of life.** It does not move the last active date, and neither
     does opening it. Only what Tom does himself counts.
   - If Tom signs in and still does not collect, the count starts again from that visit:
     reminders 30 and 60 days later, the send after 90.
   - It is sent only when more than 25 cents is ready, because less cannot be collected by his
     own press. (builder)
   - It is a reminder like the others: it carries the usual link that stops reminders, and it
     is not sent to a host who switched off "reminder emails". The Terms of Service promise
     that (section 15.3). The automatic send and the "we could not send it" email come all
     the same. (builder)
   - Plan 59 left out "a reminder to a host who has not collected for a long time. Nobody asked
     for one." It is asked for now.
6. **"Last active" is one new date, kept only for people who host. (builder: the date; founder:
   "only people who host")** It is written for a person who has a host profile, and for nobody
   else. Maria, who only books calls, has no such date: she has no earnings waiting, so there
   is no need for it. If Maria becomes a host later, her date starts on that day. The date
   moves forward when the host signs in or uses a sign-in that is still valid (website or
   phone app), joins a call, or presses "Collect earnings". These are the signs of life the Host Agreement names. It is
   never deleted while the account exists. Nothing Connect does moves it: not an email from
   Connect (the reminder included), not this automatic send, not a customer's booking or a
   membership that renews. For hosts who exist on the day part 1 is built, the date starts at
   the latest sign-in record still stored, or else at the day the account was made.
7. **The time is counted from that one date, for all of her money. (builder)** If a share
   became hers after her last sign of life (expired member time, say), it is sent on the same
   day as the rest. That is sooner than any law asks, and it is her own money going to her own
   bank.
8. **This send takes the usual 25 cents. (founder, 4 December 2026)** The 25 cents is what
   Stripe takes from Connect for each payout to a host's bank. The founder: "it is a cost
   outside of us, so we shouldn't lose that money", and the agreements must say the charge
   clearly. So the send is the very same collection as her own press: 25 cents is kept, once,
   and it happens only when more than 25 cents is ready. Tom with $40 gets $39.75. Tom with 20
   cents ready gets nothing sent: his 20 cents stay his, wait at Connect, and stand on the
   founder's list. The Host Agreement says so in its short version and in sections 6.4 and 7.7
   (draft of 5 December 2026). (The builder had first built this send without the charge, because laws
   on unclaimed property can limit charges on money that has gone quiet. That question is now
   one for the lawyer, `docs/for-the-lawyer.md`, section 32a, point 7.)
   **A closed or deleted account pays the charge too. (founder, 4 December 2026, later the same
   day)** Asked whether the send for a deleted account and for an account the founder closed
   should also take the 25 cents, the founder said: "Yes, charge them too". Maya deletes her
   account with $29.36 ready: $29.11 is sent. A share of hers that becomes ready two days later
   is a send of its own and pays its own 25 cents. The same for your "final collection" on an
   account you closed. *One exception (builder):* when 25 cents or less is all that is ready in
   a closed or deleted account, it is sent whole. Nobody can sign in to such an account and no
   new call adds to it, so the money could wait for ever, and the wipe of a deleted account's
   details waits for every cent. This costs Connect Stripe's 25 cents in that rare
   case. The Host Agreement's draft of 6 December 2026 says all of this (short version, 6.4,
   7.7), and so do the page before deleting and the email after it. Still without the charge:
   plan 78's send for hosts in the six countries, after 75 days in their own Stripe account.
   *And no try for 25 cents or less (builder):* for a silent host with 25 cents or less ready
   no try is written down, so she does not lose 30 days when more becomes ready the next day.
9. **It is the same collection her own button makes. (builder)** The daily helper writes down a
   try and runs `collectEarnings` for her. So everything that keeps a share back today keeps it
   back here too, and nothing new decides about money. The helper asks one more thing at the
   last moment, with her records locked: is she still silent? If Tom signs in that morning,
   nothing is sent.
10. **After a send, Tom is told what was really sent. (builder)** By email, and by a message in
    the app in case he comes back. The words say why: "You have not used your account for 90
    days, so we sent your earnings to your payout account." If Stripe refused a part of
    it after all, the same email names what was not sent, as the helper's emails already do,
    and that part waits for the next monthly try.
11. **A failed try: one email, then a quiet try once a month. (builder)** The email goes at the
    first failed try. It names the amount and, where the app knows it, the reason in plain
    words (no payout account, or Stripe needs him to confirm his details), says the money stays
    his, and says what to do: sign in and look at the payout details. Where the app does not
    know the reason, it does not guess one. It asks for no address. After that the helper
    tries again every 30 days without writing again: you asked for two reminders only.
12. **The yearly list is a page of yours with a download. (builder)** It shows every host who
    still has earnings waiting at Connect although her 90 days are over, whether or not a send
    was tried, and every closed or deleted account with earnings still waiting. The oldest
    come first. For each: name, email, the country on the host
    profile, the last active date, the amount, why it could not be sent, when the email was
    sent and whether it was reported as delivered, and whether a Stripe payout account exists.
    The last point matters because Stripe holds an address for such a host, and you could read
    it there by hand if the accountant ever needs it. The app pays nothing to any state by
    itself. When the list is looked at each year, and what goes to which state, is the
    accountant's to say.

## The cases you asked about

- **A host who never set up a payout account.** There is nowhere to send the money. The try
  ends before anything moves, Tom gets the email of decision 11, the helper tries again each
  month, and his money stands on the yearly list until he sets up an account or the accountant
  says it must go to a state.
- **Stripe wants details confirmed.** The same: Stripe says "not ready", nothing is sent, the
  email, the monthly try, the list.
- **The bank sends it back.** Today the app cannot see this (see above). Part 4 adds it: when
  Stripe reports that a payout to Tom's bank failed, Tom gets the same kind of email. The money
  is then in Tom's own Stripe account, not at Connect. Whether Connect still has any duty for
  it then is a question for the lawyer.
- **A paused account.** The send goes ahead, exactly as Tom's own press would. A pause does not
  keep back money already earned.
- **A host who owes Connect money.** The send waits while a debt of his is open, which means
  not yet taken, called off or settled. He stands on the yearly list with that reason. (builder) May
  Connect keep the waiting money against the debt? That is for the lawyer.
- **An open bank dispute, an unanswered refund request, a hold.** That one share stays back, as
  today. Every other share is sent. When the share is free again, the next monthly try sends it.
- **An account you closed.** Not touched by this rule: your "final collection" button is for it,
  and it takes the usual 25 cents too (decision 8).
  If money is still there, it shows on the yearly list.
- **A host who deleted her account.** The app sends what she left at once (plan 45, part 19b),
  now less the usual 25 cents for each send (decision 8). What could not be sent shows on the
  yearly list.
- **A host abroad.** The same rule and the same number. Stripe converts the money.
- **Hosts in the six new countries (plan 78).** Their money would wait in their own Stripe
  account, not at Connect. Not part of this plan.

## The agreements

- **Notices by email: no new words are needed.** Terms of Service 15.1 already has every user
  agree to notices by email. The lawyer confirms that this is enough for California's letter.
- **Sending by itself: the Host Agreement needs a new version.** Sections 7.1 and 7.7 say today
  that an open account's earnings are never sent without a press, except "where the law, Stripe
  or a bank requires it". This send is Connect's own choice, made so that the law never has to
  step in, and the agreement should say so plainly. Merged versions are never edited, so part 1
  adds a new version of the Host Agreement, before the app goes live: section 19.2 keeps a
  change away from calls already booked, so the words must be there before the first booking.
  Proposed words for the lawyer:
  - 7.1, first sentence: "Your share is not sent by itself, except as section 7.7 says."
  - 7.7, in place of the two sentences quoted above: "While your account is open and you use
    it, we do not send them to you ourselves: they wait until you collect them. If you have
    given no sign of life for 90 days (you have not signed in, taken a call or collected), we
    send what is ready to your payout account ourselves, without the collection charge [since
    decision 8 changed: "less the collection charge of 25 cents (section 6.4)"]. Before
    that we remind you by email, unless you switched reminders off. If it cannot be sent, we
    tell you by email at the address on your account, and it stays owed to you. You agree that
    notices about money that waits for you may be sent by email. We may also send your earnings
    sooner where the law, Stripe or a bank requires it."
- **The Privacy Policy needs a new version too, for two lines. (builder)** It should say: "If
  you host, we keep the date you last used your account, because of your earnings", and that
  it is kept for as long as the account exists. And its list "Steps
  taken without a person" should name this send.
- **Payment Terms and Terms of Service: no change.**

## How it is built

**Part 1: the "last active" date and the agreements' new words. Before the app goes live.**
- `src/db/schema.ts` and one migration: a new date on `user`. It stays empty for a person
  without a host profile.
- `src/lib/auth.ts`: the date is written when a sign-in is made and when one is moved forward,
  if the person has a host profile. The builder reads the login library's guide for the exact
  place.
- The places where a host joins a call and presses "Collect earnings" write it too.
- Making a host profile writes it for the first time.
- The founder's page for a host shows it.
- Host Agreement: a new version with sections 7.1 and 7.7.
- Privacy Policy: a new version with the two lines.
- Tests: the date moves on each of the signs of life, and on nothing Connect does. It is still
  there after `deleteOldLogins` has removed the sign-in records. A person who only books calls
  never gets one.

**Part 2: the two reminders. Right after part 1.**
- The helper's daily round looks for hosts with an open account, more than 25 cents ready,
  "reminder emails" switched on, and a last active date 30 days old or older, and writes the
  email of decision 5.
- One small record beside the last active date: how many reminders were sent since the last
  sign of life (none, one or two). A new sign of life sets it back to none.
- The words go into `src/lib/payments/uncollected-words.ts`.
- Tests: Tom is reminded on day 30 and not on day 29, again on day 60 and not on day 59, and
  never a third time. A reminder does not move his last active date. A sign-in starts the
  count again. A host with nothing ready gets none, and neither does one who switched off
  "reminder emails".

**Part 3: the send and the email.**
- `src/lib/payments/uncollected.ts`: the daily round also takes a host with an open account
  whose last active date is 90 days old or older. The check "still silent" is
  asked at the last moment. A failed try for such a host waits 30 days, not one.
- `src/lib/payments/collect.ts`: first built so that a collection without the charge was
  allowed for this one case. Since decision 8 changed, this send takes the charge and that
  exception is gone again.
- No new column was needed in the end (built 4 December 2026): which kind of try it is, is
  worked out from the person each time, and the "could not send" email is written once per
  silence because its key carries the date the silence is counted from.
- `src/lib/payments/uncollected-words.ts`: the words for decisions 10 and 11. The sentence
  "Connect no longer does this: your earnings now wait until you collect them" is corrected.
- `scripts/payments-check.ts`, journey 29 (today it proves that nothing is sent after three
  years): rewritten. Tom with a ready payout account is sent what is ready after 90 days,
  less the 25 cents, and is told. Tom is sent nothing one day earlier. Tom who signed
  in last week is sent nothing. Tom without a payout account gets one email and no money moves.
  Tom with an open debt is not sent anything. A share under a bank dispute stays back and the
  rest goes. A paused Tom is sent his money.

**Part 4: the bank sends it back. (built 4 December 2026)**
- What happens: Tom's earnings are transferred to his Stripe payout account, and Stripe pays
  his bank by itself, on its own daily schedule. If his bank details are wrong, the bank sends
  that payment back. The money is then in Tom's Stripe account again, and Stripe pays his bank
  nothing more until the bank details are right. Connect's books do not change: his shares
  were sent, and they stay sent.
- What the app does: Stripe sends the app a message "payout failed" for Tom's account. The app
  asks Stripe whether that is so, and only then writes one line (`payout_returns`: Tom, the
  payment, the amount, the bank's reason as Stripe gives it) and tells Tom once, by a message
  and an email: the amount, the reason in plain words where the app knows it, that nothing is
  lost, and where to put his bank details right ("Getting paid" on his host page). A host who
  can no longer sign in is told by email only and sent to the support address. It asks for no
  address. This is for every host, not only a silent one: Tom who pressed "Collect" himself
  is told the same way.
- Your page "Earnings that still wait" has a second list, "Payments a bank sent back", for the
  last 12 months.
- The app does not pay the money again: Stripe does, on one of its next payout days, once the
  bank details are right. Hosts in plan 78's six countries are left out here: for them the
  app makes the payment to the bank itself and already watches it (plan 78, piece 3c).
- How it was tried (Stripe's test mode): the check script opens a test payout account without
  Stripe's own pages (as all the check scripts do), gives it Stripe's test bank number for
  "this account does not exist", puts $10 in it and asks Stripe for the payment to the bank
  itself. Stripe turned that payment to "failed". Stripe's own message about it was passed to
  the app on this computer by Stripe's command-line tool, and the app wrote the line. Looked
  at separately: an account opened the way the app opens one for a host is paid out by Stripe
  every day by itself.
- `scripts/stripe-webhook-setup.ts` now asks Stripe for this message too. Stripe signs
  messages about hosts' accounts with a secret of their own (`STRIPE_CONNECT_WEBHOOK_SECRET`).

**Part 5: the yearly list.**
- A page for the founder with the lines of decision 12 and a "Download" button.

Parts 1 to 3 are wanted in the first three months after the app goes live. Parts 4 and 5 can
follow. No part touches the phone apps' own code: the apps show what the server sends.

## Choices that are the builder's, not the founder's

Decisions 6 to 12 above, the two points marked "builder" under decision 5, and these:

- **An email from a host is not counted as a sign of life by the app.** The legal review says
  most states would count it, but the app cannot see your inbox. Leaving it out can only mean
  that a host's own money reaches her own bank sooner. If a host on the yearly list wrote to
  you, you tell the accountant.
- **The send waits while the host owes Connect money.**
- **The Privacy Policy gets a new version for two lines.**
- **Part 4 is tried in Stripe's test mode before it is built.**

## Not in this plan

- Paying money to a state, or marking in the books that it was paid. The first case cannot come
  before the app has been live for about three years. The accountant and the lawyer say first
  what is owed. One thing is fixed already: before any amount is ever paid to a state, the app
  must first stop counting that amount as money it would still send to the host. Otherwise the
  monthly try could pay the same $40 a second time. That is built before the first such
  payment, not now.
- A letter by post, or anything that needs an address.
- One more email, about two years in, to a host whose money still could not be sent. The law
  may ask for it before money goes to a state. The lawyer says whether, when and with what
  words; it is built then.
- A button of yours "this host wrote to us".
- Hosts in the six new countries (plan 78), and the tip fee.

## What is not built, and why (kept up to date: 4 December 2026)

Parts 1 to 5 are all built. What is left:

- **One step waits for the live site.** Stripe must be told the live site's web address for
  its messages about hosts' accounts ("payout failed"). It cannot be done before the live site
  exists. `scripts/stripe-webhook-setup.ts` does it for the test setup only (it refuses a live
  key on purpose). For the live site: two entries at Stripe for `/api/stripe/webhook`, the
  second one for "connected accounts" with the message "payout.failed", and its secret in
  `STRIPE_CONNECT_WEBHOOK_SECRET`. Until that is done, a payment a bank sent back is not
  noticed by the app; nothing else breaks.
- **Not tried, because Stripe's daily payout cannot be hurried in test mode:** that Stripe pays
  the money to the bank again by itself once the host has put her bank details right. Stripe's
  own documentation says a failed bank account takes no payments until its details are
  updated. The email's sentence "Stripe pays the money to your bank on one of its next payout
  days" rests on that.
- **Left out on purpose (no over-engineering):** a second email if the host does not put her
  bank details right; a download of the list "Payments a bank sent back"; marking a line as
  settled once a later payment went through; a failed payment to a debit card instead of a
  bank account (the app writes nothing and tells nobody, because its words speak of a bank
  account; hosts are paid to a bank account unless they themselves put a card in at Stripe).
- **The reminder switch's label.** The earnings reminders follow the switch "Email me
  reminders before my calls and about requests" on the account page. Its label does not name
  them. A choice for the founder.
- Everything under "Not in this plan" above.

## For the lawyer and the accountant

Every point is in `docs/for-the-lawyer.md`, section 32a. The main ones:

- **Lawyer:** Does the send end Connect's duty once the money is in the host's own Stripe
  account? For the few hosts whose money still cannot be sent: when must Connect write to them
  again before money goes to a state, does an email count when Connect has no postal address,
  and does it matter that Stripe has one? Are the new words of the Host Agreement right? Is it
  right that a reminder from Connect is no sign of life? What is owed when an email does not
  arrive?
- **Accountant:** On which day each year the list is looked at, which state gets what, from
  what amount, and how long the records must be kept.

## Astra's check (3 December 2026)

Astra (GPT 6.2, effort high) read this plan against the code, read-only, once. Its verdict was
"not ready", with eleven points. The builder decided what to take.

**Taken:**

- The Host Agreement's new words come before the app goes live (part 1), not with the send:
  section 19.2 keeps a change away from calls already booked.
- The yearly list shows everyone whose money still waits after the send was due, and closed
  accounts, whether or not a send was tried. Before, the plan said two different things.
- The monthly reminder goes on after a failed send. (Overtaken on 4 December 2026: the founder
  chose two reminders only, so there is none after the send.)
- The reminder follows the "reminder emails" switch and carries the link that stops it. The
  Terms of Service promise that (15.3). The builder had first chosen the opposite.
- The try for "the bank sends it back" must first ask Stripe for that message, or it would
  wrongly show "no". The sentence that Stripe writes to the host itself was not checked, and
  is gone.
- One sentence under "Not in this plan": an amount paid to a state must first stop counting as
  money the app would send.
- What Stripe refuses after a collection was accepted is named in the same email. An email
  gives a reason only where the app knows it.
- Small corrections: Tom's $40 is his share, not Maria's payment; the Terms are a draft; some
  debts are settled by hand.
- Three more questions for the lawyer and the accountant (section 32a, points 13 and 14).

**Not taken, and why:**

- "A phone left open keeps a silent host active." The app renews a sign-in only while it is
  open in front on a phone, and no phone stays that way for months. Being a day off does not
  matter here.
- "Remind a host with 20 cents too." He cannot collect 20 cents with his own press, so the
  email would tell him to do something he cannot do. The automatic send carries it later.
- "Drop the wait for a host who owes Connect money." Kept: it is one check, and without it
  Connect would send money to a silent person who owes it money. The lawyer is asked.
- "A ready account does not always mean the bank is paid" (Stripe's smallest payout). The plan
  already says "sent to your payout account", and the lawyer's first point covers money that
  stays in a host's Stripe balance.
- That the 25-cent charge is smaller for a very small amount. True, and it changes nothing
  here.

No second round was run: the points left are small, and each part is read against the code
again on the day it is built.
