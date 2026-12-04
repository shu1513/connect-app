# Plan 78, part 5: memberships for a host in the six countries

This is the short plan for part 5 of `plans/78-six-more-host-countries.md` (place 7 of the first
half). Written 4 December 2026. **The founder chose Way 1 on 4 December 2026 ("Way 1 for now").
It was built in five small pieces, listed under "Way 1: how it is built", all merged on
4 December 2026. With the last piece (5e) the guard went: a host in the six countries can offer
a membership like any other host. No such host exists yet, because the sign-up list (part 6) is
not open.**

## For the founder

Tom is a host in Australia. Maria is his member: she pays 100 dollars a month for 60 minutes.

**Today, for a host in the United States or Europe:** Maria's 100 dollars are taken once a
month and stay with Connect. Each time she uses time, a part of the money becomes the host's
share, and the host can collect that share a few days later. Time she does not use by the end
of the month expires and becomes the host's share too. Money that is owed back to Maria goes
back to her card from Connect.

**For Tom this cannot work the same way.** His customers' cards are charged in his own name,
so the whole 100 dollars, less the fee, land in his own Stripe account on the day they are
taken, in Australian dollars, before Maria has used a minute. Connect cannot hold that money
and hand it to him bit by bit; for these six countries Stripe does not allow that.

So one payment at Stripe has to stand for many small earnings over a month. Everything built
so far for these hosts (a call, a tip, a refund, a take-back, a collection) works on one
payment for one earning. A first plan that cut the month's money into pieces as time is used
was checked by Astra before any code was written, and seven real problems came up (see
"What Astra found"). Each can be solved, but together they make this the largest and most
delicate piece of the whole plan, and the simplest sound way needs a choice that is yours.

**What was built first:** a guard. For a host in the six countries memberships counted as
switched off, whatever your switch said. (It is gone since piece 5e, see "Piece 5e as built".)

### The decision

**Way 1 (my recommendation): Tom can collect a month's member earnings once that month is
over.** While the month runs, its money waits in Tom's Stripe account. When the month has
ended and everything about it is settled (what was used, what expired, what went back to
Maria's card), the whole of what is left becomes Tom's earnings in one step and "Collect
earnings" pays it to his bank. Maria notices nothing. Tom waits up to about five weeks for
member money, where a host of today waits a few days after each call. In return the amounts
are simple and certain: the app reads from Stripe what is in the account for that month and
never has to cut it into pieces while money is still moving.

**Way 2: Tom can collect after each member call, as hosts of today do.** The same for Tom as
for everyone. But the app must then keep, for every month, a running count of how much of the
money in his Stripe account is earned, set aside, or still Maria's, in two currencies, while
refunds and take-backs move parts of the same payment. It is about twice the work of Way 1
and has many more places where a cent can go wrong.

**Way 3: no memberships for hosts in these six countries for now.** The guard stays. Those
hosts take paid calls and tips. Memberships can be added later, in either way.

**Decided, 4 December 2026: Way 1.** Before choosing, the founder asked two things. Whether Tom
could not simply collect the money, since it is already in his Stripe account: no, that account
pays his bank only when the app asks it to. And which way is nicer for Tom: Way 2, but by less
than it sounds, because only the time Maria has used would come early. Way 2 can follow later if
hosts ask for it.

## Way 1: how it is built

**The idea in one sentence:** for Tom, Maria's month is one earning of its own from the day her
card is charged, and that one earning can be collected once the month is over.

For a host of today, each member call makes a small earning, and expired time makes one more.
For Tom the app writes down ONE earning for the whole month on the day the money is taken. It
is Stripe's own payment, so everything already built for a paid call in Tom's name works on it
unchanged: reading what arrived in his own money, taking a refund back out of his account and
giving the fee back to the cent, "Collect earnings", the send at 75 days, a bank dispute. Maria's
calls during the month are still written down, but as a record of the time she used: they carry
no money of their own, so nothing is cut into pieces.

The pieces, each checked by Astra and merged on its own:

- **5a. The month's payment in Tom's name.** The hold, the taking with the fee, and the one
  earning in the books. Nothing can be collected yet.
- **5b. Money that goes back to Maria before Tom collects.** Unused time at the end of the month
  that the host caused, time given back, a cancellation in the first 14 days. It comes out of
  Tom's Stripe account, and the fee on it goes back into it.
- **5c. The month is over: Tom collects.** When the month has ended and everything about it is
  settled, the earning becomes ready. The words on the earnings pages and the call's page.
- **5d. After Tom collected, and bank disputes.** A dispute over a month (also over a part of
  it), and time given back after collecting.
- **5e. Switching it on.** The guard goes, the words on the membership pages, the lawyer's file.

### Tried at Stripe before building (test mode, 4 December 2026)

A test host in Australia, a month of 100 dollars, Stripe's test card whose refunds fail:

1. **A monthly payment in Tom's name works with the card kept.** The hold with "keep this card
   for later", the taking with the fee, and next month's hold in the background with the kept
   card were all accepted.
2. **A pay-back that fails at Maria's bank leaves the money taken out of Tom's account.** Stripe
   took Tom's part back when the pay-back was made and did not put it back when the pay-back
   failed. A second try that says "take it from the host's account" took it a second time. So
   the app marks a pay-back as "taken from the host's account" the first time Stripe accepts
   it, and never says so again for the same pay-back (Astra's point 3).
3. **After one failed pay-back Stripe refuses every further refund of that payment to that
   card.** The money is then with Connect and Maria has to be paid another way. That is the same
   for hosts of today, and it is already on the list of small things seen and not built.

## What Astra found in the first plan

Astra read the first plan against the membership code. In plain words:

1. "Collect earnings" takes its 25 cents from one payment and then reads from Stripe what is
   left of that payment. For a month's payment that would have been the whole month, so Tom
   could have been paid a whole month on his first collection.
2. At the end of a month the last earning cannot simply "take whatever is left": money that is
   still owed back to Maria's card is in the same pot.
3. Not every refund of a month may come out of Tom's Stripe account. Time given back after Tom
   collected it is paid by Connect and taken back later with the notice; taking it from his
   account as well would take it twice. And if a refund fails at Maria's bank after the money
   was already taken out of Tom's account, that money is then with Connect, and the next try
   must not take it a second time.
4. A bank dispute can be over a part of a month. Then only that part may be taken back,
   shared out over what Tom has collected and what he has not.
5. Stripe lets money wait in such an account for 90 days at most. The app's own send at 75
   days counts from the day an earning was made; for a month it has to count from the day the
   month's money was taken, or expired time could pass the 90 days.
6. Whether Maria's card is "from Tom's country" decides the fee, and for a month the app's
   test for that is still the one for hosts of today. The fee told to Stripe at the taking and
   the fee in the books also have to be brought together when a month is finished.
7. A refund weeks after the taking is exchanged at that later day's rate (Stripe's page says
   so). Who carries the difference on such a refund, Tom's account or Connect's, was not seen
   in the tries so far and has to be tried before building. (You decided on 3 December that
   Connect carries a moved exchange rate; the app has to book it that way.)

With Way 1, points 1, 2 and 6 become simple, because nothing is cut up before the month is
finished. Points 3, 4, 5 and 7 have to be built in every way.

## Whose choice each point is

**The founder's:** memberships exist and work as plans 19 and 20 say; Connect's part is 2%;
Connect carries a difference between the stated fee and Stripe's bill, and a moved exchange
rate on a late refund.

**The founder's, 4 December 2026:** Way 1.

**Only mine, not confirmed:** the guard; that this part was not built on a guess; how Way 1 is
built (one earning for the month from the day it is taken; the calls carry no money of their own;
the month's fee is worked out like a paid call's, so a part that is paid back takes its part of
the fee with it); the five pieces.

## The guard as built (4 December 2026)

- Every place in the app that asks "are memberships on for this host?" asks one function
  (`membershipsOnFor`). It now answers "no" for a host in the six countries. The app treats
  that host exactly as if you had switched memberships off for them: nothing can be offered,
  joined or renewed.
- Tried with the real check for these hosts (`scripts/host-way-call-check.ts`): with your
  switch at "everyone", memberships are off for the host in Australia and on for someone else.
  That check passed (95 checks). The membership check for hosts of today
  (`scripts/membership-check.ts`, 568 checks) passes unchanged, on a private database.
- Astra read the guard: no way around it was found (the web, the phone apps, the helper's
  jobs), nothing changes for hosts of today, and nothing new reaches the phone apps' bundle.
  One remark on the check line was not taken: its "someone else" is a person without a host
  page. The membership check for hosts of today is the stronger proof of that half, and it
  passes.
- CodeRabbit was at its limit (pull request 250). As agreed, nobody waited: I re-read the
  change myself (six lines of code and one check line). It brought up nothing.
- **Not done:** the membership page of such a host shows the same words as when you switch
  memberships off. Words of their own ("not available in your country yet") can come with
  part 6, when such a host can first see that page.

## Piece 5a as built (4 December 2026)

- **What it does.** When Maria joins Tom's membership, her card is held and then charged in Tom's
  name, with the card kept for next month. Stripe gives Connect the fee out of the taking, to the
  cent of the books, and the rest is in Tom's own Stripe account. The books have ONE earning for
  the month. A member call writes down the time Maria used and nothing else. Expired time makes
  no earning of its own. Next month's hold is made in the background with the kept card, again
  in Tom's name. Nothing can be collected yet.
- **Nobody can reach it.** The guard still says "no" for every host in the six countries. Only a
  check script on a test database can set it aside.
- **Tried for real** in Stripe's test mode (`scripts/host-way-member-check.ts`): 16 checks for a
  host in Australia, and 46 more for Japan, New Zealand and Hong Kong, all passed. The membership
  check for hosts of today (`scripts/membership-check.ts`, 568 checks) passes unchanged, and so
  do the 1,862 small tests.
- **Astra's check: three points, two taken.**
  1. Taken: if Tom's Stripe account cannot be paid when a renewal is due, that renewal is now
     looked at again an hour later, not on every round. Otherwise many such renewals could have
     kept other members' renewals waiting.
  2. Taken: the founder's page showed the whole value of such a member call as "Our fee". A
     payment that carries no money of its own now shows no fee and no share.
  3. Not taken: a month's money taken by hand on Stripe's own website, outside the app, would
     carry no fee at Stripe while the books write one. Only a person with the founder's Stripe
     login can do that, and the app never does.
- **CodeRabbit's review (pull request 251): three small points, all taken.** The running website
  can never set the guard aside, whatever its settings say (only a check script can). The hour
  before such a renewal is looked at again counts from the moment of the look, and never
  overwrites a date another try has set. The check fails aloud if a test customer could not be
  removed at Stripe.
- **Not done in this piece:** a member whose renewal waits because Tom's Stripe account cannot be
  paid is not told. The renewal goes through by itself once the account is in order again.


## Piece 5b as built (4 December 2026)

- **What it does.** Money that goes back to Maria before Tom has collected the month comes out
  of Tom's own Stripe account, because that is where the month's money is. This covers time Tom
  gives back, time that came back because of Tom and was not used by the end of the month, a
  membership that ends in the middle of a month, and a cancellation in the first 14 days. The
  fee on the part that goes back is given back to Tom's account, to the cent. The month's one
  earning then says how much of it was refunded, and Tom's account holds exactly what the books
  say is his.
- **Time given back while the month still runs moves no money.** It is free again in the
  membership, and Maria can book with it. Money only moves when it goes back to her card.
- **Never taken twice.** If a pay-back fails at Maria's bank, Stripe has already taken the money
  out of Tom's account and keeps it with Connect. So the app writes down, the first time Stripe
  accepts a pay-back, that it was taken from Tom's account. The next try for the same pay-back
  no longer asks for Tom's account.
- **"Collect earnings" waits a moment** while a pay-back from one of Tom's months is on its way to
  Stripe and has no answer yet, as it already does for a refund of a call or a tip.
- **Nobody can reach it.** The guard still says "no" for every host in the six countries.
- **Tried for real** in Stripe's test mode (`scripts/host-way-member-check.ts`): 26 checks for a
  host in Australia, and 67 more for Japan, New Zealand and Hong Kong, all passed. They cover time
  given back during the month and after it, the month's end, a cancellation in the first 14 days
  (Tom's account ends exactly where it was before the taking), and a card whose pay-backs fail at
  the bank. The check for paid calls in Australia (95 checks) and the membership check for hosts
  of today (568 checks) pass unchanged. Of the 1,862 small tests one slow picture test timed out
  in the full run, as it sometimes does; it has nothing to do with this change and passes alone.
- **Astra's check: one point, taken.** Two helpers can, at the same moment, write a try down as
  "not made" although it reached Stripe. If that pay-back then also failed at Maria's bank, the
  next try would have asked for Tom's account a second time. Now a later try first looks at
  Stripe's own list: if an earlier try already took the money from Tom's account, the try is not
  sent, the taking is written down, and the try after it pays without touching Tom's account.
  The check pretends exactly this and shows that nothing more leaves Tom's account.
- **CodeRabbit was at its limit (pull request 252).** As agreed, nobody waited: I re-read the
  whole change myself, line by line. It brought up nothing to change. After Astra's fix the real
  check for Australia and the membership check for hosts of today were run again, and passed.
- **Not done in this piece:** after Tom has collected a month (piece 5c makes that possible),
  time of that month cannot be given back yet. The app says so in a plain sentence. Piece 5d
  builds it.

## Piece 5c as built (4 December 2026)

- **What it does.** When Maria's month is over and everything about it is settled, the month's
  one earning gets its day: one day after the month's end. From that day Tom sees it under
  "Ready to collect" as "member months", and "Collect earnings" pays it to his bank like any
  other earning: one payment from his Stripe account, less the 25-cent collection charge.
- **"Settled" means:** the month has ended, no call booked from it is still open, and no money
  is still owed back to Maria. A refund request on one of the month's calls that Tom has not
  answered also makes it wait.
- **A month can open again.** If Tom gives time back after the month's end, that money first
  goes back to Maria's card, out of his account. Until it has, the month's earning cannot be
  collected. A pay-back and a collection of the same month never run at the same moment.
- **The 75 days** (money may not wait longer in his Stripe account) count from the day Maria's
  card was charged, as for a call. A month is ready after about 31 days, so there is room.
- **The words.** On the earnings screens, on the website and in the phone apps, such an earning
  is called "A member's month". The yearly statement counts it.
- **Nobody can reach it.** The guard still says "no" for every host in the six countries.
- **Tried for real** in Stripe's test mode (`scripts/host-way-member-check.ts`): 33 checks for a
  host in Australia, and 87 more for Japan, New Zealand and Hong Kong, all passed. A member's
  month was collected for real: Stripe made one payment to the test host's bank, for what was
  his of the month less the collection charge, and exactly that left his account. The check for
  paid calls in Australia (95 checks), the membership check for hosts of today (568 checks) and
  the 1,863 small tests pass.
- **Astra's check:** no problem with money or with the order of locks. It pointed at one small
  test that still listed the old kinds of earnings; that test is brought up to date.
- **CodeRabbit was at its limit again (pull request 256).** As agreed, nobody waited: I re-read
  the whole change myself, line by line, with the order of locks in mind. It brought up nothing
  to change.
- **Not done in this piece:** after Tom has collected a month, time of it cannot be given back
  yet (piece 5d). The paragraph of rules above the earnings box does not mention member months
  yet (piece 5e, with the other words).

## Piece 5d as built (4 December 2026)

- **Time given back after Tom collected the month.** Tom has collected Maria's month. Later the
  founder decides that 3 dollars of one of her calls go back to her. Connect pays Maria's card
  alone; nothing leaves Tom's Stripe account that day. Tom gets the same notice as for a call
  paid by card: what his share of the month lost, which call it was about, and the reason.
  Fourteen days after the notice arrived, that part is taken back out of his Stripe account, in
  his own money. Tom cannot give time back himself once he has collected the month: his page
  says so, and the founder's refund page shows what Tom would owe before the founder presses.
- **A bank dispute over a month.** While a dispute is open, the month's earning waits (that was
  already so). If the dispute is lost **before** Tom collected the month, his part is still in
  his Stripe account and is taken back out of it at once; he is told. If it is lost **after** he
  collected, he gets the notice and the 14 days, and then it is taken back. These are the same
  two rules as for a call paid by card.
- **How it is built.** The line that says "this much was given back" stays on the call, so the
  member's refund request, a second press of the same button and the words "your call with
  Maria on ..." work as they do for hosts of today. What Tom owes is written on the month's one
  earning, because that is where his money is.
- **Nobody can reach it.** The guard still says "no" for every host in the six countries.
- **Tried for real** in Stripe's test mode (`scripts/host-way-member-check.ts`): 42 checks for a
  host in Australia, and 114 more for Japan, New Zealand and Hong Kong, all passed. Real
  disputes were opened with Stripe's own test card and lost. The other checks that use the same
  code pass too: paid calls in Australia (95 checks), and for hosts of today the membership
  check (568), money owed back after a refund (158), money owed back after a lost dispute (124)
  and member calls with collecting (347), and the 1,864 small tests.
- **Astra's check found one real hole, and it is closed.** Connect gives Maria's call back, but
  the money has not reached her card yet when her bank opens a dispute over the whole month.
  The dispute stops that pay-back for good, and Maria gets everything through her bank. The
  app would still have counted the give-back and asked Tom for less, so Tom would have kept
  money that Connect had to pay to the bank. Now a give-back only counts once its money has
  really reached Maria's card. This was also so for hosts of today, and is closed for them as
  well. The check tries exactly this case. After the fix every check above was run again.
- **CodeRabbit's review (pull request 262)** had one point, and it is taken: a pay-back to
  Maria that Stripe has accepted but not finished also makes the take-back wait, as it already
  does for a tip. After it the real check for Australia was run again, and passed.
- **Not tried:** a dispute over only a part of a month. Stripe's test card always disputes the
  whole payment. The sum used is the one already tried for calls.
- **The lawyer's file** has a new point (section on the six countries, point 17): a month can
  be much more money than one call; does that change anything about taking it at once?

## Piece 5e as built (4 December 2026)

- **The guard is gone.** For a host in the six countries your memberships switch now decides,
  as for every other host. Nothing changes for anybody today: no host from these countries can
  sign up yet (part 6).
- **The words Tom reads.** The email "Maria is now a member" tells him: the month's money, less
  the fee, is in his own Stripe account from the day it is taken; he can collect it once the
  month is over; money that goes back to Maria comes out of it first. The paragraph of rules
  above his earnings says when a member's month is ready. The yearly statement's explanation
  says that his member months are counted whole in the month the member paid.
- **The words Maria reads** do not change. What she agrees to when she joins is the same for
  every host. Who the seller is on her card statement is a question for the lawyer (below).
- **The lawyer's file,** point 16 of the section on the six countries, is rewritten: memberships
  are built for these hosts, and it asks four questions (is the month's money a prepayment Tom
  holds; may the app make him wait a month for money in his own account, and must the Host
  Agreement say so; who pays Maria if his account is emptied; must Maria be told the seller).
- **Tried for real** in Stripe's test mode, with the guard gone: a whole membership for a host
  in Australia (`scripts/host-way-member-check.ts`, 42 checks), paid calls in Australia (95
  checks) and the membership check for hosts of today (568 checks), all passed, and the 1,878
  small tests. The Australian membership check was run once more after the changes below.
- **Astra's check: no path that moves money wrongly or gets stuck. Five places where words could
  mislead Tom; four taken, all small.**
  1. Taken: "one day after the month ends" is the earliest day (a refund request on the month's
     last call can make it a day later). The email and the rules now say "at the earliest".
  2. Taken: the receipt of a member call showed Tom a fee of $0.00, "Your share $0.00" and
     "Nothing to pay out", and a word about a card from outside the US. Such a call has no fee
     or share of its own. It now says one thing: it is part of the member's month, which is one
     earning with one fee, to be found under "Your earnings".
  3. Taken: the yearly statement said "taken back" is money that went back after it had been
     sent. For these hosts a lost bank dispute can also be taken out of their own Stripe account
     before they collected. One sentence says so.
  4. Taken: when Tom lowers his member price, the page estimates what he earns less. It used
     the fee of hosts of today (4.9%); it now uses his own country's percentage.
  5. Not taken: the form "Give back to the member" says the fee is returned in the same
     proportion. When the time is simply booked again nothing goes back, so no fee does either.
     Nothing is taken from Tom in that case, so he loses nothing by the sentence.
- **CodeRabbit's review (pull request 264): two small points about words, both taken.** It was
  at its limit at first, so I re-read the whole change myself (nothing to change); asked again
  a few minutes later, it did review. A member call whose time was all given back afterwards
  keeps the line "part of the member's month" (it had fallen back to a fee and a share of
  $0.00). The rules above the earnings now say that a member's month has one fee, taken once
  on the month, and that a call paid from the membership has none of its own. The Australian
  membership check was run again after these two changes.
- **Not done, on purpose:** a member whose renewal waits because Tom's Stripe account cannot be
  paid at that moment is not told; the renewal is tried again every hour. Contributions to a
  project stay off for these hosts.

