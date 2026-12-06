# Plan 83, part 3: a host moves into or out of the six new countries

**Status:** a plan, second version, with the founder's go-ahead of 4 December 2026 ("everything keeps running"). Pieces 3a (#270), 3b (#273), 3d (#280) and 3c (the move itself) are built: a host can now move between any two countries of the list, also into and out of the six. Written 4 December 2026 by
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
  written by an old copy of the app in the minutes of a deploy has no account: **3c fills
  the account in for such a row in the step that switches the host**, so before she has
  moved (not by a database change for everyone: see "3c as built").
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

**3b as built (5 December 2026).** As above. The founder's rules it keeps: a payment keeps its
account, everything keeps running, Connect never pays out of its own pocket, every send takes
the usual 25 cents, nothing is settled by hand. For a host who has not moved nothing changes:
she has one place, and every answer is the one she got before.

- **The rule is one small file**, `src/lib/payments/collect-place.ts` (no database): the place
  of a share ("connect", or the ID of her own account), her places in order (the place whose
  oldest payment was paid first comes first), the choice (the first place that can be paid
  now; if none can, the first one, so that she is told why), and the question the press asks
  once the shares are locked ("is the chosen place still the one?").
- **The press** (`collectEarnings` in `collect.ts`): a look first, then the locked step. The
  look goes through her places in order and stops at the first that can be paid now: more in
  it than the 25 cents, its account ready at Stripe, and, for an own account, Stripe's balance
  and the bank's smallest payment. It hands the place, the account and the places it passed
  over to the locked step, which takes only that place's shares. If the locked step finds that
  another place would be first, or that the account is another one, nothing is accepted and
  the look is taken again (three times at most; then "Collecting is not possible right now").
- **Where the money goes** is written on each share of the collection, as before. Shares
  Connect holds go to the account linked to her while she is in one of the 33 countries, and
  otherwise to the newest account she left in one of them. Whether that account is ready is
  asked of Stripe about that very account: the linked one as always, an account she left at
  the moment of the press (nothing is written down about an account she has left).
- **An own account's books are counted per account** (`ownSharesInBooks`), for a collection
  and for a payment the bank sent back. A payment that came back is looked for in the account
  its collection paid from, which the collection wrote down. A payment a bank sends back on a
  Connect-way account is judged by that account's country.
- **The sends the app starts itself.** The send after 75 days goes ahead for any host with a
  share that has waited that long in an own account, wherever she lives now, and takes a place
  that holds such a share. The send to a host who has been silent for 90 days takes only what
  Connect holds for her; a host in one of the six who has nothing at Connect is never
  "silent", as today. A payment a bank took back completely no longer counts as "money that has
  waited 75 days in her own account": it made that send look due for ever, with nothing to
  send, and for a host who moved it would have kept the silent send from ever getting its
  turn. The two reminder emails and the founder's list of waiting earnings count
  only what Connect holds, whatever her country is. The words before deleting an account say
  "your payout account is ready" only when every place that holds something of hers has an
  account that is ready.
- **The Earnings page** (website and phone apps) shows, beside the button, the amounts of the
  place a press would take. A host with ready earnings in more than one place reads one more
  sentence: "Since you changed your country, your earnings are in more than one place. This
  collection takes only the earnings in your own Stripe account in Australia [or: that Connect
  holds for you]. You can collect the rest 24 hours later." The phone apps get it inside the
  sentence beside the button, so no screen of the apps changed.

**Not built in 3b, and why:**

- **She cannot pick the place.** Oldest money first, with no choice. A choice would need a
  second button and a second set of amounts for a state that lasts a few weeks.
- **The page chooses from the books; only the press asks Stripe about the balance.** They can
  differ when Stripe has not made money available that the books count as ready. That is
  rare, and then the press takes the other place and "Your last collection" says what was
  done. Asking Stripe every time the page opens was left out.
- **When no place can be paid, she is told about the first one only**, not about each.
- **The paragraph of rules above the earnings box** still describes how she is paid where she
  lives today. The sentence beside the button says which place a collection takes.
- **Two places that each hold 25 cents or less**: the page says "That is not more than the
  25-cent collection charge" under a total that may be more than 25 cents. The sentence is
  the one every host reads; it was not reworded for this case.
- **"Ready to collect" stays one total** for all her places, in dollars; the amount in her own
  money stands beside it only when all of it is in one money.
- **A collection from one own account still waits for an unanswered collection of another**
  (the rule is per host, as before). With one press in 24 hours it almost never matters.
- **A silent host who moved** can get what Connect holds up to 30 days later than otherwise,
  when the 75-day send of her other account ran just before: the wait between two tries is
  counted from her last try of either kind.
- **A silent host who moved, with a share that is stuck in her own account for 75 days** (held
  back for a refund request or a bank dispute, say): the app looks at the 75-day send first,
  finds nothing it can send, and does not go on to send what Connect holds for her. That money
  waits for her own press, or until the stuck share is free. Two rare things at once, and
  nothing is lost or paid wrongly.
- **A rest below the bank's smallest payment in an account she left** stays there, as it does
  today for any host in the six. It no longer blocks anything.
- **A payment in her name with no account written on it, of a host who has since moved**, is
  in no place and is not collected. There is none today, and 3c fills the account in, in the
  step that switches her (see "3c as built").

**Astra's review of 3b (5 December 2026).** Nothing changes for a host who has not moved.
Three points for a host who has, all taken:

- An account she left that Stripe cannot be asked about (closed since, say) stopped the whole
  press. Now that place is passed over, like any place that cannot be paid, and her other
  place is collected.
- The Earnings page chose the place before asking whether its account is ready, and could
  show "payouts are not ready" although a press would have collected the other place. The
  page now passes over a place whose account is not ready, as the press does.
- A payment a bank sends back: the account and its host's country are now read in one look,
  so a move that lands between two looks cannot make the message be thrown away.

A second, short look at those fixes found one more, taken: when the page had passed over a
place whose account is not ready and no other place can be paid, it could show a place the
press would refuse. It now shows the place it looked at first.

**CodeRabbit's review of 3b (5 December 2026).** Nine points. One taken: a balance that
cannot be read in an account she left makes that place be passed over (as for Astra's first
point), it no longer stops the press. Not taken, and why:

- *The page does not ask Stripe about the balance*, and *a stuck 75-day share keeps the silent
  send waiting*: both are in the list above, left out on purpose.
- *Three points about what changes in the instant between the look and the locked step* (a
  share becomes ready, a passed-over place grows, the chosen place shrinks): nothing is paid
  wrongly, and her next press sees the new picture.
- *The page asks about an earlier own account without setting "pay the bank only when
  asked"*: that setting is made before the first payment is ever held for an account (piece
  3a, `canBePaidNow`), so an account that holds money has it.
- *The words before deleting an account* say the payout account is not ready when one of two
  places is not: the careful side, before a step that cannot be undone.
- *Two places with 25 cents or less each*: in the list above.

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

**3c as built (5 December 2026).** Tom is a host in London with calls booked and earnings; he
moves to Sydney. Mia is a host in Sydney and moves to London.

- *The move.* `profiles/move.ts` no longer says "not yet". The list a host is offered is every
  other country, the six among them while the founder's switch has them open
  (`moveCountries`). A move into one of the six that is under way when the founder closes
  them waits until they are open again (she can cancel it); that is the builder's choice.
- *"Ready"* is asked the way payout setup asks it for the new country (`accountReadyFor` with
  `set`): for one of the six the account must also be able to take card payments, and "pay
  the bank only when asked" is set on it by the move (point 9 of the second nine). The older
  question that only knew the 33 (`accountReadyIn`) is gone.
- *The switch* takes the host's calendar lock, the lock a change of country at once and
  a contribution take (3d), before every other lock but one: a move between the two ways of
  paying takes the projects-switch lock before it (see "CodeRabbit's review of 3c"). So a booking or a contribution that is being written in that
  instant comes wholly before the switch or wholly after it. Apart from her project (the
  next two points), nothing else happens at the switch: every payment keeps the way and the
  account written on it (3a), and what she earned before is collected from where it is (3b).
- *Monthly contributions on the way into the six* (taken from CodeRabbit's review, see
  below). When Tom is switched from London into Sydney, the same step does for him what
  saving the founder's projects switch does for a host it stops covering (`stopFor` in
  `contributions/switch.ts`): every payment of a contribution to him that is not taken yet is
  given up and its hold let go, and each monthly contribution is kept and marked with the
  moment of the switch. So a month whose day comes while he is based in Sydney is skipped and
  never charged afterwards, also when he is back within a few days; and a month whose card
  had just failed cannot end the contribution a week later. Tips are not touched. When the
  founder saves the projects switch while he is based there, his marks stay as they are.
- *Monthly contributions on the way back* (point 3). When Mia is switched from Sydney into
  London, the same step does for her what saving the founder's projects switch does for a
  host it covers again (`startAgainFor` in `contributions/switch.ts`): the months whose day
  passed while she was based in Sydney are skipped, never charged afterwards, and the
  contributions go on. For this the step takes the projects-switch lock before every other
  lock, as saving the switch does. Nothing while the founder's switch does not cover her.
- *"A tip with nowhere to go"* (point 4). A host with no payout account still changes her
  country at once (there is no account to leave), also into one of the six and out again. But
  if Connect holds a share for her that she has not collected, or a payment to her is on its
  way, or a monthly contribution to her runs, the six are not on her list, and she reads why: "set up payouts for the country you
  are in now" first. With a payout account she then moves, and that account is kept for the
  money Connect holds.
- *A payment with no account written on it.* Astra's point from 3a asked for a database
  change that fills the account in once more. It is done in the switch step instead
  (`fillOwnAccount` in `payments/place.ts`): when a host leaves one of the six, a payment in
  her name that carries no account gets the account she leaves, in the same step. That covers
  every such payment whenever it was written, and needs no numbered database change (two
  other pieces of work hold the next number at this moment).
- *Words.* What she is told at the switch depends on the kind of move (`moveSwitched`): into
  the six, "your customers' cards are charged in your name" from now on, and what she earned
  before is still sent to the account she left; out of the six, Connect holds her earnings
  from now on, and what she earned before is still in the Stripe account she left. While a
  move is under way she reads that the account she has stays open. When she picks a country,
  the list shows that country's own fee (for the six) and the currency she is paid in, the
  same sentence the sign-up form shows: on the website and in the phone apps of today nobody
  moves into one of the six without having been shown its fee (an older version of the phone
  app shows the list without it: see "Not built in 3c"). A host with a project who could move into the six reads, on the website, that
  projects are not offered there and that everything is back if she returns.
- *Phone apps.* The same lists and sentences come through the app's door
  (`app-door/hosting.ts`). One small change on the screen "Your profile": the sentence for
  the picked country is shown under the list and in the question before the press. The note
  about projects is not in the apps, which say nothing about a project.
- *Comments.* `pay-way.ts` said a host is paid one way from her first request on; corrected.
  `host-account.ts` and `switches.ts` said nothing that is wrong now.

**How 3c was checked** (private test database, Stripe's test mode). The real move, in
`scripts/host-way-call-check.ts`: Mia from Sydney to London, Tom from London to Sydney and
Mia again, each started with the app's own step and switched by the app when Stripe said the
new account is ready, with calls before and after and both places collected (the story this
plan asked for; it lives there and not in `abroad-check.ts`, because that script has the
tools for accounts in the six). `scripts/abroad-check.ts`, new part 4b: a host who comes
back from Australia has her monthly contribution started again, two months skipped.
`scripts/six-countries-sign-up-check.ts`: the lists, and the host with no payout account for
whom Connect holds a share. `scripts/country-change-check.ts`: a move into the six starts and
is cancelled. `scripts/app-hosting-check.ts`: the phone apps' list and sentences.

**Not built in 3c, and why.**

- *No new tick at a move.* The fee of the new country is shown before she starts; nothing is
  accepted again. Whether the Host Agreement she accepted covers both ways of being paid is a
  question for the lawyer (docs/for-the-lawyer.md, section 47, point 12).
- *The project note is on the website only*, by the rule for the apps.
- *Stripe's own form for an account in one of the six was not filled in by hand in this
  piece.* The check script fills the test account in through Stripe's interface, as
  `host-way-account-check.ts` does; the form itself was walked for plan 78.
- *Not walked on a phone.* The screen change is one sentence; it is covered by the app's unit
  test, its type check and the door's check script.

**Astra's review of 3c (5 December 2026; gpt-6.2-astra, effort high, read-only).** The lock
order of the move is right, and saving the founder's projects switch behaves as before. Four
points taken:

- *A tip taken in the very instant she changes.* The question "does Connect hold anything for
  her?" asked about the share first and about the payment on its way second; a tip taken
  between the two looks was seen by neither. Now the payment on its way is asked about first,
  so one that is taken meanwhile is seen as a share.
- *A monthly contribution left marked for ever.* A host with a project and no payout account
  could go into the six and back at once, and her monthly contribution, marked by the helper
  meanwhile, was never started again. Now a host with no payout account and a running monthly
  contribution cannot change into the six at once: like a tip, its next month would have
  nowhere to go.
- *The founder closes the six while Stripe is being asked.* The switch step now asks once
  more, inside the step, whether the six are open.
- *The note about projects* is now also shown to a host who changes her country at once.

Not taken, and why:

- *A monthly payment whose card failed just before a move into the six.* It is not tried
  again there, and after seven days the helper ends that one contribution, as it does for any
  card that keeps failing. The founder's switch would give the payment up instead and keep
  the contribution. Left as it is: it needs a failing card in the very week of a move, the
  contributor can start again, and giving payments up at the switch would be a second copy of
  the founder's switch step. (Taken after all on 6 December, when CodeRabbit raised it
  together with two points of the same root: see "CodeRabbit's review of 3c".)
- *Two points about a payment in her name that carries no account* (two steps could wait for
  each other; extra minutes asked for in that instant could be refused once). There is no
  such payment: every payment writes its account down since 3a. The fill-in is only the net
  Astra asked for; if it ever met the other step, one of the two is tried again.
- *After two moves in a row inside the six* (London, Sydney, Auckland) the sentence at the
  switch names the account she just left, not the one before it. True, and not complete; the
  Earnings page says where each amount is.
- *The page she comes back to from Stripe* says "Stripe has not finished" also while the
  founder has the six closed. Only in the hours the founder closes them.
- *An older version of the phone app* shows the list without the fee sentence. It did so
  already for a change at once.

The commit's own security check asked for more than contributions to be counted for a host
with no payout account (calls, members' months). Not needed: a paid booking and a membership
both ask for a payout account that is ready, so nothing of that kind can be on its way to
her. The code says so where the question is asked.

**After the fixes (5 December 2026).** Astra read the four fixes a second time (effort high,
read-only; the model is the one named in the Codex settings, gpt-6.2-astra): each is right,
the lock order holds, nothing new. All the check scripts named under "How 3c was checked"
were run again on the private test database and passed, the phone apps' door among them
(`scripts/app-hosting-check.ts`, with the app running on that database). The country form was
looked at once in a browser, as a test host with no payout account: the list has the six,
Australia shows the sentence about the different fee, Canada the sentence about the
currency. Not done: nothing was walked on a phone; the screen there is covered by the phone
apps' own type check and test and by the door's check.

**CodeRabbit's review of 3c (6 December 2026, pull request #282).** Six points. Its three
larger points had one root: nothing was done for a host's project at the moment she is
switched into one of the six; the helper only marked a monthly contribution when its next
day came. Taken, as one fix:

- *A month due while she is away could still be charged* (when she came back within the
  helper's seven days for a late month). *A month whose card had failed just before the move
  ended the whole contribution a week later*, since nothing tried the card again there. Now
  the switch into the six gives up what is not taken and marks each monthly contribution with
  that moment, exactly as the founder's switch does for a host it stops covering (`stopFor`).
  It reuses that step's own parts; the move takes the projects-switch lock for this direction
  too, before every other lock.
- *The founder saves the projects switch while she is based in the six*: that cleared her
  marks, though projects stay off for her. Now saving the switch leaves a host in the six as
  she is.
- *`scripts/abroad-check.ts`, part 4b* starts its host in Australia, so it failed on a
  database where the founder has the six closed. It now opens them for that part and puts
  the switch back.

Checked: `scripts/host-way-call-check.ts` (the real move from London to Sydney of a host
with a monthly contribution and a month whose card failed: the contribution is kept and
marked, the month given up), `scripts/contribution-check.ts` (the step on real holds at
Stripe: both let go; the founder's save leaves the mark), and every script named above once
more.

Not taken, and why:

- *Ask again whether the six are open, for a change at once.* A host with no payout account
  who presses in the very instant the founder closes the six is in the same place as one who
  pressed a second earlier: the founder's close does not move anyone out. (In the switch of a
  move it is asked again because Stripe is asked in between, which takes seconds.)
- *The sentence "Connect holds earnings for you, or a payment to you is on its way"* is also
  shown to a host whose only reason is a running monthly contribution. Its next month is a
  payment on its way to her, and this sentence is shown in the phone apps too, which name no
  contribution. Left as it is.

Astra read this fix as well (6 December; effort high, read-only): the founder's save and the
letting go after the step are right. Two cases of "the very same instant" it named are not
taken, because the app already has both in the same form and neither loses money:

- *The host gives a contribution back in the very instant she is switched.* The two steps
  can wait for each other; the database then stops one of them. She presses again, or the
  helper finishes the move on its next round. The way back (`startAgainFor`) has been like
  this since it was built.
- *The helper's "seven days without a card" step reads a month in the very instant the
  switch gives it up*, and then still ends that one contribution. The same can happen in the
  instant the founder saves the projects switch. It needs the seventh day's round and the
  switch to meet within a few thousandths of a second; the contributor can start again.

**CodeRabbit's second look (6 December 2026, after the fix).** Seven points, one called
major. Four taken, none of them in the app's own code:

- *Three sentences in these notes were out of date*: the order of locks in the switch (the
  projects-switch lock comes before the calendar lock for a move between the two ways of
  paying), "nobody moves without having read the fee" (an older phone app shows no fee
  sentence), and two places that still promised a database change for a payment with no
  account. All put right, here and in `docs/module-record.md`.
- *`scripts/host-way-call-check.ts`* now moves its hosts for real, so it failed on a database
  where the founder has the six closed. It opens them for its run and closes them again.

Not taken, and why. All three need two things to meet in the very same instant, and in none
is money lost or sent to the wrong place:

- *The moment used for "which months were missed" is read before the step waits for a
  contribution's lock* (called major). If a month falls due in that wait, it is not skipped:
  it is charged on the helper's next round, when she is back in one of the 33 and her project
  is on again. That is a month she is there for. The founder's projects switch reads its
  moment the same way.
- *The helper's "seven days without a card" step in the instant of the switch.* Astra's
  second case above, named again. The seven days were over, so ending that contribution is
  what the rule says anyway.
- *The founder closes the six in the instant a move into them is finished.* The move was
  started while they were open and Stripe's check is done; closing the six moves nobody out.
  It is the same as a move that finished a second earlier.

### 3d. The gap from part 1

A contribution to a project takes the host's calendar lock before it reads her country, so
it cannot slip past "nothing has happened with money", or past a switch, in the same instant
(Astra 8). A new month of a monthly contribution is already not written for a host in the
six.

**3d as built (5 December 2026).** One line in `src/lib/contributions/start.ts`: a
contribution takes the host's calendar lock before it reads her country. A change of country
takes that same lock as its first step, so the two now go one after the other. Either the
contribution is already written when the change asks "has anything happened with money?" (and
the change is refused), or the contribution reads the new country (and is refused for a host
in the six). The lock comes after the projects-switch lock and before every other lock, which
is the app's one order. Checked in `scripts/country-change-check.ts`, part 8, in both orders;
run once without the lock, the same part fails. Not built: nothing for a tip (a tip needs a
call, so something has happened with money already, and a tip reads her place with her page's
line held since 3a). The switch of a move must take this lock too: that is piece 3c.

Astra's review of 3d (gpt-6.2-astra, effort high, read-only; asked whether the lock closes the
gap in both orders, whether it can make two steps wait for each other for ever, and whether it
changes anything else): no finding on any of the three.

CodeRabbit's review of 3d (5 December 2026): nothing about the lock itself. Two points about
the check script, both taken: its wait can no longer hang if the pretended change fails before
it holds the calendar, and it now watches for the contribution really waiting for the
calendar's lock instead of waiting a fixed second and a half.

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
