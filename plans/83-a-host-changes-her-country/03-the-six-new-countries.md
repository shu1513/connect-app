# Plan 83, part 3: a host moves into or out of the six new countries

**Status:** a plan, second version, with the founder's go-ahead of 4 December 2026 ("everything keeps running"). Nothing of it is built yet. Written 4 December 2026 by
the builder (Fable) from the code on `main` after pull request 267: plan 78 is fully built,
and the six countries (Australia, Singapore, New Zealand, Japan, Hong Kong, Gibraltar) are on
the sign-up list. The main plan is `plans/83-a-host-changes-her-country.md`. The first
version of this plan was a draft that waited for plan 78; Astra found nine holes in it, and
each is worked in below (marked "Astra 1" to "Astra 9"; the list is at the end).

## For the founder

**Where things stand today.** A host can now sign up in one of the six countries. A host for
whom nothing has happened with money can change into or out of them at once (part 1). A host
who has customers and money can move between two of the 33 older countries (part 2). What
does not work yet: such a host moving **between the 33 and the six**, or between two of the
six. The app tells her "not yet". This part builds it.

**Why it is not the same as part 2.** Tom in London is paid Connect's way: the customer pays
Connect, and Connect later sends Tom his share. Mia in Sydney is paid in her own name: the
customer's money lands straight in Mia's own Stripe account in Australia. Stripe does not let
Connect send money to an Australian account at all. So when Tom moves to Sydney, his old
earnings cannot follow him to the new account.

**The one rule, as you set it: a payment stays with the account it was made for.**

- **Tom moves from London to Sydney.** Calls that were booked before his switch, and member
  months paid before it, were made Connect's way and stay that way. When Tom collects, that
  money goes to his UK account and its UK bank, as before. Everything booked or paid after
  the switch is charged in his name and lands in his Australian account.
- **Mia moves from Sydney to London.** Money waiting in her Australian account is paid to her
  Australian bank when she collects, or by itself after 75 days, as today. Everything new is
  paid Connect's way and goes to her UK account.
- **Mia moves from Sydney to Singapore.** The same, with two accounts of her own.

**What a host notices.** For a few weeks after the move she has money in two places. One
press of "Collect earnings" collects from **one** place: the one with her oldest money. The
Earnings page says so in one sentence, and what is in the other place can be collected the
next day. After a few weeks the old place is empty and everything is as before.

**What customers and members notice.** Nothing. A member pays the same amount each month, a
refund comes back to the card as always.

**One thing to know.** Projects are not offered for hosts in the six countries (plan 78). If
Tom has a project with monthly contributors and moves to Sydney, their monthly payments stop
being written, exactly as when you switch projects off; they start again if he moves back.

**Your decision of 4 December 2026:** asked whether to build this or a much smaller version
(a host first lets her old side run empty, then moves), you chose this one: everything keeps
running through the move. The points that are only the builder's are listed near the end.

## What is true in the code today

- A payment writes down its way: `seller_country` on `payments`, `membership_months` and
  `contribution_payments` is the host's country for the host's way, empty for Connect's way,
  and the fee terms are fixed beside it. It does **not** write down which Stripe account.
- A hold made in the host's name reads the account from `host_settings` at the moment of the
  hold (`hostWayHold`, `payments/host-side.ts`), which can be days after the payment was
  written down. The checks before a hold ask whether "the host's account" is ready
  (`booking/jobs.ts`, `membership/charge.ts`, `contributions/charge.ts`, `extend/extend.ts`),
  and `payoutsReadyNow` compares the account with the profile's country.
- Reading what arrived, refunds, give-backs and take-backs go by the charge and its transfer
  at Stripe. They need no change (Astra confirmed this).
- "Collect earnings" (`payments/collect.ts`) sends every ready share to one destination, the
  linked account, and needs `payouts_ready` of that account. The payout from a host's own
  account (`own-account-collect.ts`) already takes the account from what the collection wrote
  down and refuses a collection with two accounts or two currencies. But the count of "what
  should be in the account" (`ownSharesInBooks`) is per host, not per account.
- A payout the bank sends back: `own-account-came-back.ts` looks in the linked account;
  `payout-came-back.ts` drops the case when the profile's country is one of the six.
- The send after 75 days, the reminders, the founder's list of waiting earnings, the words
  before deleting an account and the Earnings pages ask the way from the profile's country.
- `profiles/move.ts` refuses a move when either country is one of the six, and
  `accountReadyIn` is never "ready" for them.
- Project contributions are refused for a host in the six, at the start and for each new
  month (`contributions/start.ts`, `projectsOnFor`). The start does not take the host's
  calendar lock.

## How it is built, in four pieces

### 3a. Every payment made in a host's name keeps its account

- New column `seller_account_id` on `payments`, `membership_months` and
  `contribution_payments`, written in the same step as `seller_country`: the host's linked
  account at that moment. Rows from before get the host's linked account (no host has moved
  between ways yet, so that is right for every one of them).
- A hold uses the payment's own account, not the linked one (`hostWayHold`).
- One function answers "can this payment be paid for right now": it asks Stripe about the
  account the payment was written for, with that account's country (Astra 3). For an own-way
  payment that is its `seller_account_id`; for a Connect-way payment it is the account
  Connect would send to (3b). The four checks before a hold use it, and the helper remembers
  the answer by account, not by host. `payoutsReadyNow` gets a twin that takes the country
  as an argument.
- Extra minutes copy the account with the terms of the call's payment (Astra 6). A month
  that replaces one whose hold was lost copies the old month's country, terms and account;
  only a genuinely new month takes the host's country of that day (Astra 6).
- A tip reads the host's country, account and fee in one go inside its locked step (Astra 6).
- For a host who never moved every answer is the same as today. The check scripts of plan 78
  (`scripts/host-way-*.ts`) and the other money checks must pass unchanged.

**3a as built (4 December 2026).** As above, with these differences, all the builder's:

- The account is written only on a payment made in a host's name. A payment made Connect's
  way writes down no account: Connect takes that money itself, and where the host's share is
  sent is decided when she collects (3b).
- The rules are in two small places: `src/lib/payments/pay-way.ts` (which account a payment
  is for, and whether that is where the host is today; no database) and
  `src/lib/payments/place.ts` (what a new payment is written with: the country and the
  account read in one look). The question to Stripe is `canBePaidNow` in
  `src/lib/payments/hosts.ts`.
- Extra minutes during a call do not ask Stripe again: the call is running. Where the call's
  payment is for an account she has left, the remembered "ready" of her new account is not
  used for it; Stripe was asked about the old account before the call's own hold, and refuses
  the new hold if that account cannot take it.
- **Not built: showing a tip's total again when the host switched in that very minute.** The
  customer types the tip; the fee is added by the server, and the next page (the card step)
  shows the tip, the fee and the total before any card is entered. So she sees the real total
  before she pays. A second check of the total would need a new field in the form for a case
  that lasts a minute.
- **Astra's review of 3a (4 December 2026)** found nothing that changes for a host who has not
  moved, and three points for a host who moves, all taken. (1) The question to Stripe before
  a hold could be answered about her new account if she was switched in that very moment:
  it is now asked again when her place changed between the two looks. (2) Extra minutes paid
  from a member's month were refused when the host's new account was not ready, although
  the month's money is in the old one: now the month's own place decides. (3) A payment
  written by an old copy of the app in the minutes of a deploy has no account: **3c's
  database change repeats the fill-in for rows that have none**, before any move is possible.
- A payment in a host's name from before this column has the linked account written in by
  the database change. Should one ever have none, the linked account is used only while it is
  still in the payment's country; otherwise the payment is refused rather than sent to the
  wrong account.

### 3b. "Collect earnings" from one place at a time

A share that is ready is in one **place**: with Connect, or in one of her own accounts
(`seller_account_id`).

- One collection takes the ready shares of one place. Her places are looked at in order,
  oldest ready money first, and the first one Stripe can pay now is taken. The preview on
  the Earnings page, the look at Stripe's balance, the smallest bank amount, the 25-cent
  charge and the press itself all work from that same chosen place, through one function,
  and the look hands its place to the press (Astra 4). One 24-hour clock for the host, as
  today.
- Shares Connect holds go to her linked account if it is in one of the 33 countries.
  Otherwise they go to the newest earlier account she has in one of the 33 (Tom's UK
  account). Stripe is asked about the account the money goes to.
- Own-account shares are paid from their own account. The count of what should be in an
  account is made per account, for the collection and for a payout that came back (Astra 1).
  A payout that came back is looked for in the account its collection paid from, not in the
  linked account (Astra 7).
- A payout the bank sends back on a Connect-way account is handled by the country of that
  account, not by the profile's country (Astra 7).
- The send after 75 days picks the own account whose money has waited longest, and sends
  only that place. Whether a host is "silent" (90 days) is asked for the money Connect holds
  for her, whatever her country is now (Astra 5).
- The reminders, the founder's list of waiting earnings, and the words before deleting an
  account go by where each amount is, not by the profile's country (Astra 9).
- The Earnings page, on the website and in the phone apps, says in one sentence where the
  money of this collection is and that the rest can be collected the next day. Only a host
  with money in two places sees it.

### 3c. The move itself

- `profiles/move.ts` lets a host move between any two countries on the list (the six only
  while the founder's switch has them open). The new account is opened with the request for
  its country, as payout setup does. "Ready" means what it means for payout setup in that
  country: for the six, also that the account can take card payments and pays its bank only
  when asked.
- Nothing else happens at the switch. A hold in place, a running call, a booked call and a
  paid month finish the way they were written down. The boundary for a member's month is
  the moment the month is written down.
- A move stays refused at its start for a host who owes money back or has an open bank
  dispute. A dispute that opens while Stripe checks the new account does not stop the
  switch: a take-back goes by the payment's own transfer, and the earlier account stays
  open.
- Words on the website and in the phone apps: the list of countries, the explanation (her
  earnings from before stay in the earlier account), and the note about projects for a host
  who has one and moves into the six.
- The comments that say a host is paid one way for good (`pay-way.ts`, `host-account.ts`,
  `switches.ts`) are corrected.

### 3d. The gap from part 1

A contribution to a project takes the host's calendar lock before it reads her country, so
it cannot slip past "nothing has happened with money", or past a switch, in the same instant
(Astra 8). A new month of a monthly contribution is already not written for a host in the
six.

**Each piece:** its own pull request; unit tests; the check scripts on a private test
database against Stripe's test mode (plan 78's host-way checks, the move checks of part 2,
and a new story in `scripts/abroad-check.ts`: Tom from London to Sydney and Mia from Sydney
to London, each with a call before and a call after, both collected); Astra's review; the
phone apps in the same piece where a screen changes. 3c is merged last: until then the app
keeps saying "not yet", so nothing half-built can be reached.

## Not built, and why

- **Money from two places in one press.** One place per press keeps every collection as it
  is today: one destination, one currency, one bank payment. It costs a host who moved one
  extra day, for a few weeks.
- **Taking a debt out of later earnings in the new country.** As in part 2.
- **A test host in Singapore by script.** Stripe asks for a proof of liveness only its own
  form can take (plan 78). The checks use Australia, and Japan or New Zealand as the second
  of the six.
- **A look on Android.** As before, the iPhone simulator only.

## Which points are only the builder's

- One place per collection, the oldest money first, and one 24-hour clock.
- Connect-held shares of a host now in one of the six go to her newest earlier account in
  one of the 33, with no choice offered.
- A tip whose total changed in the minute of the switch is shown again, not charged.
- A move stays refused while she owes money back or a bank dispute is open (as in part 2).

## What Astra found in the first version (4 December 2026)

1. Money counted across two accounts (worked into 3b).
2. Memberships for hosts in the six were off outside tests. Plan 78, piece 5e has since
   switched them on, so a mover's members renew like anyone's. A month already written is
   judged by its own country (3a).
3. The checks before a hold asked about the host's account of today (3a).
4. Preview, bank minimum, charge and press must use one choice of shares (3b).
5. The send after 75 days. Since pull request 267 it takes the 25 cents like every
   collection, so it no longer sends anything for free; it still must pick its own account
   (3b).
6. Three things in flight at the switch: extra minutes, a tip, a replacement month (3a).
7. Two handlers for a payout the bank sends back (3b).
8. A monthly contribution. Since plan 78, part 6 a new month is not written for a host in
   the six; the start takes the lock (3d).
9. Deleting an account, and the founder's list of waiting earnings (3b).

Astra also corrected two sentences of the first version (reading what arrived already goes
by Stripe's record; part 2 looks at debts and disputes when a move starts), both now right
above.

## What Astra found in this second version (4 December 2026)

Astra read the second version against the finished code and again found nine holes. They are
smaller than the first nine, but there are as many. None is worked in above yet.

1. A small rest in the old place (Mia has 60 Singapore cents left, under the bank's smallest
   payment) is always "the oldest money", so it would block her new earnings day after day.
2. A project payment already written in London is still stopped when Tom has moved to
   Sydney: the card step and the taking ask where he is now.
3. Monthly contributions do not start again by themselves when Tom moves back.
4. A tip Connect holds for a host who never set up payouts has no earlier account to go to.
5. Extra minutes paid by card on a member's call take their terms from the profile.
6. Collections made before this part need their account written down too.
7. The look at Stripe before a press and the press itself can pick two different places.
8. The button "Collect earnings" and the helper's message still go by the linked account.
9. The move must set "pay the bank only when asked" on the new account, not only check it.

**The founder's decision (4 December 2026).** Two rounds, nine holes each: the builder asked
the founder whether to build this plan, or a much smaller one in which a host first lets her
old side run empty and then moves. The founder chose this plan: **everything keeps running
through the move.** So it is built, piece by piece, and each piece is reviewed on its own
code; the plan is not sent round a third time.

**What is done with the second nine:**

1. *A small rest blocks the rest.* The press looks at her places in order, oldest money
   first, and takes the first one that Stripe can pay now. A rest under the bank's smallest
   payment is passed over and stays hers. (A rest that small in a closed account is not new
   with this part: any host in the six can have one. Not solved here.)
2. *A project payment in flight.* Not changed, on purpose. When Tom moves into the six,
   projects stop for him exactly as when the founder's switch goes off, also for a
   contribution that was being paid in that minute: it is not taken, and the contributor is
   not charged. (The builder's choice.)
3. *Monthly contributions on the way back.* When a host is switched into one of the 33, the
   app does for her what saving the founder's switch does: the months missed are skipped and
   the contributions start again (3c).
4. *A tip with nowhere to go.* A host with no payout account who has money waiting at
   Connect, or a tip being paid, cannot change into the six until she has set up payouts
   where she is; the app says so (3c).
5. *Extra minutes by card on a member's call.* Not changed: it is a fresh card payment, made
   the way of the host's country at that moment. Its terms and its account are read together.
6. *Collections from before.* No new column: a collection's own account is read from what
   the collection itself wrote down for its shares, which is what the sender already uses.
   So collections from before need nothing.
7. *The look and the press.* The place the look at Stripe chose is handed to the press, and
   the press takes only that place's shares (3b).
8. *The button and the helper's message* go by the place that is collected, not by the
   linked account (3b).
9. *"Pay the bank only when asked"* is set on the new account by the move, as payout setup
   does (3c).

Astra's correction: the words before deleting an account add up all of a host's unsent
earnings and read one "ready" flag, the linked account's. They are changed with 3b.
