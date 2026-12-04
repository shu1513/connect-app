# Plan 83, part 3: a host moves into or out of the six new countries

**Status:** a first draft of a plan. Nothing of it is built, and it is **not ready to build
from**. Written 4 December 2026 by the builder (Fable), from the code on `main` after pull
request 262. The main plan is `plans/83-a-host-changes-her-country.md`; this is the short
code-level plan it asks for.

**Why it waits.** The session that builds the six countries (plan 78) is still working on the
same money code: collecting earnings, the host's own Stripe account, the send after 75 days,
memberships. The founder asked on 4 December whether to wait for it; the builder's answer was
yes. Once that work is merged, this plan is gone through again against the code as it then
is, with Astra's nine points below worked in, and only then built.

## For the founder

**What this is about.** The six new countries are Australia, Singapore, New Zealand, Japan,
Hong Kong and Gibraltar. Nobody can be a host there today: plan 78's last part, which opens the
list, is not built. So today no host can move into or out of them, and the app says so. This
part makes such a move work, so that it is ready on the day the list opens.

**Why it is not the same as part 2.** Tom in London is paid Connect's way: the customer pays
Connect, and Connect later sends Tom his share. Mia in Sydney is paid in her own name: the
customer's money lands straight in Mia's own Stripe account in Australia. Stripe does not let
Connect send money to an Australian account at all. So when Tom moves to Sydney, his old
earnings cannot follow him to the new account.

**The one rule: a payment stays with the account it was made for.**

- **Tom moves from London to Sydney.** Calls that were booked before his switch, and member
  months paid before it, were paid Connect's way. They stay that way. When Tom presses "Collect
  earnings", that money goes to his UK account and its UK bank, as before. Everything booked
  or paid after the switch is charged in his name and lands in his Australian account.
- **Mia moves from Sydney to London.** Money waiting in her Australian account is paid to her
  Australian bank when she presses "Collect earnings", or by itself after 75 days, as today.
  Everything new is paid Connect's way and goes to her UK account.
- **Mia moves from Sydney to Singapore.** The same, with two accounts of her own.

**What a host notices.** For a while her Earnings page has two lines, for example "In your
earlier account (United Kingdom)" and "In your account now (Australia)". One press of "Collect
earnings" sends what Connect holds for her and what is in one of her own accounts. If money
waits in a second account of her own, she collects that the next day. (Simpler than two bank
payments in one press, and it only ever touches a host who moved between two of the six.)

**What customers and members notice.** Nothing. A member pays the same amount each month. A
refund comes back to the card as always.

**Nothing here needs a decision from you.** The rule above is the one the main plan already
set. The points that are only the builder's are listed at the end.

## What is true in the code today

- A payment writes down which way it was made: `seller_country` on `payments`,
  `membership_months` and `contribution_payments` is the host's country for the host's way,
  and empty for Connect's way. Fee terms are fixed on the payment too. So after a switch, an
  old payment already knows its way. Good.
- A payment does **not** write down which Stripe account it was made in. About a dozen places
  look up "the host's account" in `host_settings.stripe_account_id`: the hold
  (`payments/host-side.ts`), reading what arrived, "Collect earnings" (`payments/collect.ts`,
  `own-account-collect.ts`), a bank payment that came back (`own-account-came-back.ts`), the
  send after 75 days and the reminders (`uncollected.ts`, `waiting-earnings.ts`,
  `earnings-reminders.ts`), tips (`contributions/tips.ts`), and the Earnings page on the
  website and in the phone apps (`app/host/page.tsx`, `app-door/earnings.ts`). After a move
  the linked account is the new one, so every one of these would look in the wrong account for
  an old payment.
- Refunds and take-backs go by the charge and its transfer at Stripe
  (`disputes/takeback.ts`, `reverse_transfer`), not by the host's account. The builder checks
  each, and expects little or no change.
- The way a host is paid is asked from her profile's country in a few places
  (`payWayOf(profile.country)` in `uncollected.ts`, `waiting-earnings.ts`, `app/host/page.tsx`,
  `app-door/earnings.ts`). After a move that answer is right for new payments and wrong for
  old ones.
- Part 2's move (`profiles/move.ts`) refuses a move when either country is one of the six, and
  `accountReadyIn` is never "ready" for them.

## How it is built, in four pieces

**3a. Every payment made in a host's name writes down its account.** A new column
`payments.seller_account_id` (and the same on the two other tables if a step there needs it
before a `payments` row exists). It is written in the same moment as `seller_country`. One
small function gives "the account this payment's money is in". Every place in the list above
that handles an existing payment uses it instead of the linked account. For a host who never
moved, the answer is the same as today, so no amount and no sentence changes. The existing
check scripts for the six countries (`scripts/host-way-*.ts`) must pass unchanged.

**3b. "Collect earnings" by place.** Each share that is ready is in one of three places: with
Connect (to be sent to a Connect-way account), or in one of her own accounts. Rules:

- A share Connect holds is sent to her linked account if that is in one of the 33 countries.
  If her linked account is in one of the six, it is sent to the newest earlier account she has
  in one of the 33 (Tom's UK account). `payoutsReady` of the linked account is not what counts
  for that share; Stripe is asked about the account the money goes to.
- Own-account shares are paid to the bank from the account they are in. One collection pays
  from one own account (the one whose money has waited longest); a collection writes down
  which (`collections.own_account_id`), and a bank payment that comes back is looked for
  there.
- The send after 75 days looks at each own account by itself.
- The Earnings page (website and phone apps) and the reminders say where each amount is.

**3c. The switch.** `profiles/move.ts` lets a host move between any two countries of the list.
The new account is opened with the request that fits its country (the same builder as payout
setup), and "ready" means what payout setup means for that country: for the six, also that
the account can take card payments and pays its bank only when asked. Nothing else happens at
the switch: holds in place, booked calls and paid months finish the way they were made. A
month charged after the switch is written down the new way, as `writeDownMonth` already does
from her country. Words for the host on the website and in the phone apps.

**3d. The gap from part 1.** A contribution to a project does not take the host's calendar
lock, so it could slip past "nothing has happened with money" in the same instant. It takes
the lock.

Each piece: its own pull request, a check script run on a private test database against
Stripe's test mode, Astra's review, the phone apps in the same piece where a screen changes.

## Not in this part, and why

- **Opening the sign-up list for the six countries.** That is plan 78, part 6, and waits for
  Stripe's written yes. Until then nobody can try this part as a real host; the check scripts
  make test hosts in those countries directly in a private database, as plan 78's do.
- **Two own-account bank payments in one press.** See "What a host notices".
- **Taking a debt out of later earnings in the new country.** As in part 2.

## What Astra found in this first draft (4 December 2026)

Astra read the draft against the code and found nine real holes. None is fixed in the text
above yet; they are the list to work in when the plan is redone. In short, with Mia (Sydney)
and Tom (London) as the hosts and Ana as a customer or member:

1. **Money counted across two accounts.** Mia has money in an Australian and a Singapore
   account. "Collect earnings" compares one account's balance with all her uncollected
   earnings, so it could read her Singapore money as missing in Australia and hold some of her
   payout back. The count must be per account, not only the payment.
   (`payments/own-account-collect.ts`, `own-account-came-back.ts`)
2. **Members of a host who moves into the six.** Memberships for hosts in the six are still
   switched off outside tests. Tom's members would be paused at the next month instead of
   renewed. This part depends on plan 78 opening memberships there, and a month already
   written must be judged by its own country. (`safety/switches.ts`, `membership/charge.ts`,
   `membership/close.ts`)
3. **Checks before a hold.** Two days before a call, the helper asks whether "the host's
   account" is ready. After a move that is the new account, not the one the booking was made
   for, so a good booking could lapse. The same for a member's month and a tip. Each must
   check the account, and the country, the payment was written for. (`booking/jobs.ts`,
   `payments/hosts.ts`, `membership/charge.ts`, `contributions/charge.ts`)
4. **One choice of what is sent.** With money in two places, the preview, the smallest bank
   amount, the 25-cent charge and the press itself must all work from the same chosen set of
   earnings. Today they could disagree. (`payments/collect.ts`)
5. **The send after 75 days.** It is free of the charge. For a host who moved, it must send
   only the money of that one own account, not sweep her other earnings along for free, and
   the 90-day rule for a silent host must still be asked for the rest.
   (`payments/uncollected.ts`, `earnings-reminders.ts`)
6. **Three things in flight at the switch.** Extra minutes on a running call must copy the
   account of the call's payment. A tip must read country, account and fee in one go, under
   the lock, and show Ana a changed total before she pays. A month that replaces one whose
   hold was lost must copy the old month's country and account. (`extend/extend.ts`,
   `contributions/tip-start.ts`, `membership/charge.ts`)
7. **A payment the bank sends back.** There are two handlers. Tom collects in London, moves
   to Sydney, and his UK bank sends the money back: the handler finds his UK account and then
   drops the case because his profile says Australia. It must go by the account, not the
   profile. (`payments/payout-came-back.ts`, `own-account-came-back.ts`)
8. **A monthly contribution to a project.** The first payment is covered; the next month's is
   written by the helper without asking where the host is now. (`contributions/monthly.ts`)
9. **Deleting an account, and the founder's list of waiting earnings.** Both judge all of a
   host's money by the account she has now. (`profiles/deleting.ts`,
   `payments/waiting-earnings.ts`)

Astra also corrected two sentences. Reading what arrived in a host's account already goes by
Stripe's own record, so it needs no change. And part 2 refuses a move for a host who owes
money or has an open bank dispute when the move **starts**; a dispute that opens while
Stripe checks the new account does not stop the switch. (For the 33 countries that is fine: a
take-back goes by the transfer, and the earlier account stays open.)

What Astra found sound: a hold already in place, a running call, a give-back to a member, a
refund and a take-back all go by what is saved on the payment or at Stripe, and need no
change.

## Which points are only the builder's

- One own account per collection, the rest the next day.
- Connect-held shares of a host now in one of the six go to her newest earlier account in one
  of the 33, with no choice offered.
- A move stays refused while she owes money back or a bank dispute is open (as in part 2).
