# Plan 78, part 5: memberships for a host in the six countries

This is the short plan for part 5 of `plans/78-six-more-host-countries.md` (place 7 of the first
half). Written 4 December 2026. **Only a guard is built. The rest waits for one decision of the
founder's, at the end of the first section.**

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

**What is built now:** a guard. For a host in the six countries memberships count as switched
off, whatever your switch says. Such a host cannot offer a membership, nobody can join one,
and nothing renews. So the sign-up list (part 6) does not have to wait for this part.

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

**Only mine, not confirmed:** the guard; that this part is not built on a guess; the three
ways and the recommendation.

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
