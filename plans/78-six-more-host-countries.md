# Plan 78: hosts in six more countries, and the fee shown in two parts

**Status (4 December 2026): all six parts are built and merged; each has its record under
`plans/78-six-more-host-countries/`. People can apply from the six countries (the founder's
decision of 4 December 2026; a switch on the founder's page closes them). What follows is the
plan as it was written, a plan only at the time.** Written 3 December 2026 by the planner (Fable),
alone, from the code as it is on `main` after pull request 220, from Stripe's own pages read
that day, and from tries in Stripe's test mode that day (every test account was removed
afterwards; the try script was a throwaway and is not kept). Astra (Codex, high effort) checked
it the same day: "ready with changes", ten points; what was taken is at the end. Each
part gets a short code-level plan of its own before it is built. The points for a lawyer are in
`docs/for-the-lawyer.md`, section 44.

## For the founder: what this is

Today a host can be based in 33 countries. You asked for six more, and only these six:
**Australia, Singapore, New Zealand, Japan, Hong Kong and Gibraltar.** You also asked that a
host there sees openly what is taken from a payment: Connect's part, Stripe's part for that
country, and the total.

Stripe refuses, for these six countries, the way Connect pays a host today. It accepts a
**second way**, and its own page names that way for sellers outside our region. This plan says
what the second way changes at every place where the app moves money, what was tried in test
mode and what was not, and how the fee can be shown honestly.

An example that is used all through this plan. **Maria** is a customer in Chicago. **Tom** is a
host in Sydney who charges $20 for 15 minutes.

- **Today's way** (a host in the United States, the United Kingdom, Europe): Maria's $20 goes
  to Connect's own Stripe account and waits there. When the host presses "Collect earnings",
  Connect sends the host's share.
- **The second way** (Tom): Maria's card is charged $20 **in Tom's name**. Stripe turns the $20
  into Australian dollars at that moment and puts them in **Tom's own Stripe account** at once.
  One fee comes out of it there: Connect's part and Stripe's part together. The money then
  waits in Tom's Stripe account until Tom presses "Collect earnings", and Stripe pays his bank.

For Maria almost nothing changes: she sees a price in dollars and pays in dollars. For Tom the
pages look the same. What changes is underneath.

**Four things to know before the rest:**

1. **Tom's money waits in Tom's own Stripe account, not with Connect.** Stripe lets it wait
   there for 90 days at most. So "earnings wait until the host collects, with no end date"
   (plan 59) cannot hold for these six countries: before the 90 days are over the app has to
   send the money to Tom's bank by itself.
2. **Tom, not Connect, is the named seller on the card payment.** Stripe's page says Maria's
   card statement then shows the name of Tom's account and, because Tom is in another country
   than Connect, his address and phone number. Whether Connect's name and support details may
   stand there instead is the first question to Stripe.
3. **It mostly costs more.** On Maria's $20, Stripe keeps about $1.30 for Tom in Sydney,
   against 88 cents for a host in the United States. With Connect's 2% Tom keeps $18.30; a US
   host keeps $18.72. (Japan is the exception for small payments, because Stripe has no fixed
   amount there.)
4. **Test mode shows what Stripe's system accepts. It is not Stripe's yes for real money.**
   Stripe still has to be asked, in writing.

## What the founder said (3 December 2026)

- Hosts in all 33 countries Stripe allows today, from day one, with no limit by country.
- Then: "build a plan for just these countries… we would also charge accordingly, in terms of
  percentages, for these countries. so hosts in each country knows with this transparency the
  break down, that we only charge 2% and stripe charges however much they charge there. and
  they will see the total percentage."
- After Astra's check, on four open points that each came with the planner's proposal: "I take
  in the 4 points of whatever you think is the best." They are listed under "Whose choice each
  point is".

Earlier decisions that still stand (plan 27): prices are in US dollars only, and a host abroad
receives what Stripe turns the dollars into, at Stripe's rate, and carries the cost of that.

Not part of this plan: the fee on tips. You leaned towards "the card cost comes out of the tip"
and did not confirm it. This plan only says which card cost a tip would use for these hosts.

## What Stripe allows, and where that comes from

**Read on Stripe's own pages (3 December 2026):**

- A business in the United States can send money on its own only to accounts in the United
  States, the United Kingdom, the European Economic Area, Canada and Switzerland. For other
  countries the page names three ways out: another product ("Global Payouts", looked at and set
  aside), talking to Stripe's sales team, or making the seller in the other country the
  "merchant of record" by charging in the seller's name. That last one is the second way.
- When a charge is made in the host's name, Stripe settles it in the host's country and
  currency, uses the price list of the host's country, and puts the name of the host's account
  on the customer's card statement, with the host's address and phone number when the host is
  in another country than the platform.
- Stripe asks that Maria is shown one and the same seller everywhere: at checkout, on the
  receipt, on her card statement, in the terms and in a bank dispute.
- A bank dispute on such a charge is taken from Connect's balance, not from the host's. Connect
  can then take the host's part back.
- Money may wait in a host's own Stripe account for 90 days at most outside the United States
  (two years inside).
- When a host's Stripe account falls below zero, Stripe first sets it against the host's next
  payments. It can draw on the host's bank account in Australia and New Zealand; the page names
  no such right for Singapore, Japan, Hong Kong or Gibraltar. If the money cannot be got back,
  Connect carries the loss, because Connect's hosts are set up that way.

**Tried in Stripe's test mode on 3 December 2026, for each of the six countries** (a test host
there, Stripe's own test cards, test accounts removed afterwards):

- A charge in the host's name with Connect's 2% on it, for four amounts ($5, $15, $50, $200)
  and for a card from the United States, from the host's own country and from the United
  Kingdom: **accepted** every time. (Stripe has no test card from Gibraltar, so that host had
  two cards.) The money reached the host's account in the host's own currency. What Stripe
  kept is in Half 2.
- A hold with a card the customer had saved earlier, made while the customer is away, then
  part of the hold taken with the fee: **accepted.**
- A hold in the host's name that is let go: **accepted.**
- A refund of part of a payment that takes the host's part and Connect's fee back:
  **accepted.**
- Taking an amount back from the host without any refund: **accepted.** It is counted in the
  host's currency.
- A refund that Connect pays alone, so that the host keeps their part: **accepted.**
- A payment that the customer's bank disputes: the bank's money and Stripe's dispute fee were
  taken from **Connect**, in the host's currency. The host's money was not touched.
- The host's account set to pay the bank only when asked: **accepted.** Then one payment to the
  bank when asked, for all the money that was available: **accepted.**
- A full refund of a $100 payment **after** its money had left for the host's bank:
  **accepted**; the host's Stripe account then stood below zero by that amount.

That is every step named in the tries of earlier that day, and seven that had not been tried.
It was one try of each step in each country, with test accounts made by a script.

**Refused, as found earlier the same day, and not tried again:** today's way (Connect keeps the
share and sends it later), with or without the host as named seller. And, out of scope:
Thailand, Malaysia, Mexico, Brazil, India, Iceland, South Africa and the United Arab Emirates.

**One thing the tries showed that nobody had said before.** Stripe takes its own fee for these
payments out of Connect's account **in the host's currency**. After the tries Connect's test
account stood below zero in Australian and Singapore dollars, while Connect's fee had arrived
in US dollars. How Stripe settles that (from Connect's dollars, at which rate, with which
charge) is a question to Stripe.

## Half 1: the second way, place by place

For each place: what the app does today, what changes for Tom, and whether it was tried.

**One rule first.** Which way a host is paid follows from the host's country, and a host's
country never changes (plan 27). So a host is paid one way for good. Each payment also writes
down which way it was made, so every later step (a refund, a dispute, a take-back) knows.
Hosts in the 33 countries of today keep today's way: nothing changes for them or for their
customers.

### 1. The host's payout account

Today: the account a host abroad opens already asks Stripe for "card payments" as well as
"receive transfers" (plan 27; `src/lib/payments/host-account.ts`), because Stripe demands that
outside the United States. A host counts as ready when Stripe says the account can receive
transfers and can pay the host's bank (`refreshPayoutsReady` in `src/lib/payments/hosts.ts`).

For Tom: the same kind of account. Three additions: "ready" also needs Stripe to say the
account can take card payments, because the charge is now made in its name; the account is set
to pay Tom's bank only when asked; and the name that goes on Maria's card statement is set when
the account is opened (see "What to ask Stripe").

Tried: an account that could take card payments and receive transfers was opened and switched
to "pay only when asked" in all six countries. **Not tried:** the account exactly as the app
opens it, filled in by a person on Stripe's own form. The test accounts were made a slightly
different way so that a script could fill them in, as in plan 27. This has to be done once in
the browser before building, for Australia and for Japan (Stripe asks a Japanese host for a
name and address in Japanese letters as well). In the test Stripe also still wanted an
identity document from the Japanese test host and a live face check from the one in Singapore;
its form asks a real host for these.

### 2. A booked call paid by card

Today: Maria's card is first only held, on Connect's account (`holdIntentFor` in
`src/lib/payments/hold.ts`). After the call the app takes what the rules say, all or part of
the hold, or lets it go (`captureAtStripe` and the cancel step in
`src/lib/payments/actions.ts`). More time during a call is a further hold of its own
(`src/lib/extend/extend.ts`). The fee is fixed when the call is created and counted when the
money is taken.

For Tom: the same steps, with three things added to the request to Stripe: Tom's account as
the named seller, Tom's account as where the money goes, and the fee, which is given when the
money is taken. Maria's saved card works as today: her cards are kept with Connect, not with
any host.

The same hold and the same taking are used in four more places, and each follows the host's
country in the same way: a call accepted with "Call now" (the saved card is held at once), a
late cancellation (the booked price is taken although no call took place), a payment under
review that you settle, and the helper when it repeats a step whose answer from Stripe was
lost.

Tried in all six countries: a hold in the host's name, taking part of it with the fee, letting
a hold go, and a hold made with a card Maria had saved earlier while she is away. All accepted.
These were the requests to Stripe, not each journey in the app. **Not tried:** the step where
Maria's bank asks her to approve a payment, and the payment sheet of the two phone apps. Both
use the same request, so they are expected to work; each needs one look before building.

### 3. Where the money waits, "Collect earnings" and the 25 cents

Today: a share waits with Connect. It is ready 24 hours after the call (2 days if Maria asked
for a refund, usually 7 days for a tip). The host presses "Collect earnings" at most once in
24 hours, Connect sends the ready shares to the host's Stripe account less 25 cents, and
Stripe pays the bank (`src/lib/payments/collect.ts`). A host who never presses is never sent
anything (plan 59).

For Tom: the money is already in his Stripe account, in Australian dollars, from the moment
Maria's card is charged. The app keeps the same rules for when a share is **ready**, and
"Collect earnings" becomes: ask Stripe to pay Tom's bank the ready shares, out of Tom's Stripe
balance. Until Tom presses, nothing leaves his Stripe account, so a refund can still be taken
from it. The earnings page shows Tom each share in dollars, as today, and beside it what
arrived in his own money.

One thing is different for Tom. A share can go to his bank only when it is ready by Connect's
rule **and** Stripe has made that money available in his account, which takes some days after
a payment. So "ready 24 hours after the call" may not be true for him, and his earnings page
has to say which of the two a share is waiting for.

- **The 25 cents: kept (decided).** Every host pays the same for a collection. It is taken
  from Tom's Stripe balance just before the money goes to his bank, in his own money (about 38
  Australian cents today).
- **The 90 days.** Stripe does not let money wait in Tom's Stripe account for more than 90
  days. So for these hosts the app sends a share to Tom's bank by itself once it has waited 75
  days, without the 25 cents, and tells Tom. (The 75 is my number, to leave room before
  Stripe's 90.) The Host Agreement (7.7) already lets Connect send
  earnings sooner "where the law, Stripe or a bank requires it".
- **A host who deleted the account, or whose account you closed:** what is left is paid to the
  bank without the 25 cents, as today.

Tried in all six countries: a payment to the host's bank "when asked" was accepted, for exactly
the amount that was available. Taking a small amount back from the host's balance, which is
how the 25 cents would be taken, was accepted too. **Not tried:** how many days
Stripe keeps new money "pending" in each country before it can be paid to a bank (the test used
Stripe's special card that skips the wait), and what Stripe does on day 90.

### 4. A refund before Tom has collected

Today: the host decides a refund request, and the app sends the refund from Connect's account;
the host's share and Connect's fee shrink in the same proportion (`refundPlan` in
`src/lib/payments/actions.ts`; Host Agreement 6.5). The bad-connection refund of plan 77 acts
while the money is still only held, so it lets the hold go and no money has to come back.

For Tom: the refund to Maria is sent with two instructions to Stripe: take Tom's part back out
of his Stripe account, and give Connect's fee back in proportion. The bad-connection refund
needs no change, because letting a hold go is the same request either way.

Tried in all six countries: $7 of a $20 payment was refunded a few minutes after it was made.
Tom's part came back out of his account at the rate at which it had arrived, and the fee came
back in proportion. **Not tried:** a refund days or weeks later, after the exchange rate has
moved. Stripe's page says such a refund is counted at the rate of the day of the refund, so
the amount can be a little more or less than what arrived. **Decided: Connect carries that
difference.** Tom gives back what arrived for that part of the payment and no more. On whose
account Stripe first puts the difference is still a question to Stripe. **Also not tried:**
giving the fee back as an exact number of cents instead of "in proportion", which
the app needs so that its books and Stripe's agree to the cent.

What stays as today: Stripe does not give its own cost back on a refund, and Connect carries
it. For these hosts that cost is higher (about 6.5% of the payment instead of about 4.4%).

### 5. A refund after Tom has collected, and taking money back

Today: once a host has collected, only Connect can refund. Connect pays Maria, tells the host
what the host owes, waits 14 days for an objection, and then takes the amount back out of the
host's Stripe account (plans 46 part 3 and 50; `src/lib/disputes/takeback.ts`).

For Tom: the same steps and the same notice. The take-back is counted in Tom's own money.

One more thing follows from Stripe's refusal of today's way: Connect cannot send its own money
to these hosts through Stripe. The rare cases in which Connect owes a host money (for example
when a person at Connect overturns an automatic bad-connection refund, Host Agreement 8.3)
would have to be paid by a bank transfer outside Stripe.

Tried in all six countries: a refund that Connect pays alone, and taking an amount back from
the host with no refund. Both accepted. In all six a full refund was also made **after** the
money had left for the host's bank: Stripe accepted it and the host's account went below zero
by that amount. That shows Stripe lets the account go below zero. It does not show that a
take-back 14 days later gets the money when none is left. **Not tried:** what happens next to
an account below zero in each country, and how long Connect waits before the loss is
Connect's.

### 6. Bank disputes

Today (plan 47): the bank takes the money from Connect. The host chooses within 24 hours to
give in or to fight, the app answers the bank, and if the dispute is lost after the host
collected, the app takes the host's part back as in place 5.

For Tom: the same. Stripe's page and the test agree that the bank's money is taken from
Connect, not from Tom, also when Tom is the named seller. One difference: when a dispute is
lost over a share Tom has not collected yet, his part is still in his Stripe account and is
taken back from there at once, as in place 4. The 14 days' notice is for money that has
already gone to his bank.

Tried in all six countries: a payment made with Stripe's "this one gets disputed" test card.
The disputed amount was taken from Connect in the host's currency, with Stripe's dispute fee on
top (22.73 Australian dollars, 15 Singapore dollars, 25 New Zealand dollars, 1,500 yen, 85
Hong Kong dollars, 20 pounds in Gibraltar; Stripe's price for a dispute in the United States
is 15 US dollars); the host's money was not touched. **Not tried:** sending the answer to the
bank, a dispute that is won or lost, and the take-back after a lost one (the take-back itself
is the request tried in place 5).

### 7. Memberships

Today (plans 19 and 20): a month's money is held on the member's card, then taken whole, and
"stays with Connect". The host's share becomes ready as the member uses time, or when unused
time expires. Money owed back to the member is sent from Connect.

For Tom: the whole month's money, less the fee, would be in Tom's Stripe account from the day
it is taken, before he has given any time. The app's books stay as they are (free, set aside,
used, expired, to be paid back, paid back), and "Collect" pays his bank only the part that is
ready. The three ways time or money goes back today all stay:

- Time given back before Tom collected becomes bookable again. No money moves.
- Money owed back to the member's card (unused time when a membership ends, or a new
  membership cancelled within 14 days) is refunded and taken out of Tom's Stripe account, as
  in place 4.
- Time given back after Tom collected is your step alone: a refund to the member's card, then
  the notice and the take-back of place 5.

Tried: a hold with a saved card while the customer is away, which is how a month renews.
**Not tried:** a whole month from the hold to its end. **My choice:** memberships come last, in
a part of their own, because they have the most steps. Until that part is built, a host in the
six countries cannot offer a membership.

### 8. Tips

Today (plan 44): a tip is held for three days, then taken. The host gets the whole tip, and
Maria pays the card cost on top, counted as 2.9% plus 30 cents
(`src/lib/contributions/tip-rules.ts`). A tip is usually ready seven days after it was taken
(30 days when one person gave the host more than $1,000 in 30 days).

For Tom: the same steps as a call (places 2 to 6). The card cost is the one for Tom's country,
so a $5 tip for Tom would cost Maria about $5.50 instead of $5.46. Whatever you decide about
who pays the card cost of a tip, the cost that is used for these hosts is their country's.
**Not tried** as a tip; every request a tip makes was tried for a call. Until its part is
built, the tip box is not shown for a host in the six countries.

### 9. Projects and contributions

Switched off and hidden for every host since plan 69, by a setting of yours that can be
switched on again. Nothing is built for them here. If you switch projects on again before a
part for them is built, they stay unavailable for hosts in the six countries.

### 10. Currency

Today: prices and Connect's books are in US dollars. A host abroad gets dollars turned into
their own money when the share is sent.

For Tom: prices and Connect's books stay in dollars. Stripe turns Maria's dollars into
Australian dollars **at the moment her card is charged**, not when Tom collects, and keeps 2%
of the payment for that. The app writes down, for each payment, what arrived in Tom's money
and at which rate, and shows it to Tom. In the test Connect's own fee reached Connect in US
dollars. Every later amount for that payment (a refund, a take-back, the payment to the bank)
is counted in Tom's money; at which rate is the open point of place 4.

### 11. What stays exactly as it is

The price rules, the hold two days before a call, the times when a refund can be asked and
answered, who decides a refund, the automatic pause, the year's summary for a host (in dollars,
as counted), and the price and the steps a customer goes through.

What does not simply stay: what a customer is shown about who the seller is. The booking page,
the receipt, the card statement and whoever answers a complaint have to name Tom in the same
way. The wording waits for Stripe's answer and the lawyer's.

## Half 2: the fee, shown openly

### What the fee is today, and whether "2%" is new

Today the code takes **4.9% of a payment plus 30 cents**, plus **1.5%** when the customer's card
is from outside the United States, and **25 cents** for each collection (`DEFAULT_FEE_TERMS` in
`src/lib/payments/pricing.ts`; Host Agreement 6.2 and 6.4). Tips carry 2.9% plus 30 cents, paid
by the customer on top.

Stripe's own price for a card payment in the United States is 2.9% plus 30 cents, plus 1.5% for
a card from abroad. The test confirmed it: on $15 Stripe kept 74 cents with a US card and 96
cents with a British or Australian one. So today's fee already **is** "Stripe's part plus 2%":
4.9% is 2.9% and 2.0%, and the 30 cents and the 1.5% are Stripe's. **Your "2%" is the same as
Connect's part today. It is not a change of the amount.** What is new is saying the two parts
openly, and that Stripe's part differs by country. No page and no agreement names the 2% today.
(The code counts one fee and rounds it once, so on a single payment Connect's own part can be
a cent more or less than 2%.)

### What Stripe keeps in each country

Stripe's part has three pieces: a percentage, a fixed amount for each payment, and 2% for
turning dollars into the host's money (always owed here, because prices are in dollars). The
percentage depends on where Maria's card is from. Each line below gives Stripe's price list
(read on its page for that country on 3 December 2026) and what the test showed for four
amounts. The test numbers are what Stripe's test system kept; they agree with the price lists
to the cent.

- **Australia.** Price list: 1.65% and 30 Australian cents for an Australian card; 3.5% and 30
  Australian cents for any other card; 2% for the exchange. Kept in the test, with a card from
  the United States or the United Kingdom: 9.4% of $5, 6.8% of $15, 5.9% of $50, 5.6% of $200.
  With an Australian card: 7.5%, 4.9%, 4.0% and 3.75%.
- **Singapore.** Price list: 3.4% and 50 Singapore cents for a Singapore card; 3.9% and 50
  Singapore cents for any other card; 2% for the exchange. Kept, with a US or UK card: 13.6% of
  $5, 8.5% of $15, 6.7% of $50, 6.1% of $200. With a Singapore card: 13.1%, 8.0%, 6.2% and
  5.6%.
- **New Zealand.** Price list: 2.65% and 30 New Zealand cents for a New Zealand card; 3.5% and
  30 New Zealand cents for any other card; 2% for the exchange. Kept, with a US or UK card: 8.7%
  of $5, 6.6% of $15, 5.8% of $50, 5.6% of $200. With a New Zealand card: 8.0%, 5.75%, 5.0% and
  4.7%.
- **Japan.** Price list: 3.6% for every card, with no fixed amount; 2% for the exchange. Kept:
  5.6% of every amount, with a US, a UK and a Japanese card alike.
- **Hong Kong.** Price list: 3.4% and 2.35 Hong Kong dollars for a Hong Kong card; 3.9% and
  2.35 Hong Kong dollars for any other card; 2% for the exchange. Kept, with a US or UK card:
  11.9% of $5, 7.9% of $15, 6.5% of $50, 6.05% of $200. With a Hong Kong card: 11.4%, 7.4%,
  6.0% and 5.55%.
- **Gibraltar.** Price list: 1.5% and 20 pence for a Gibraltar card (1.8% for a premium one);
  2.5% and 20 pence for a card from the European Economic Area; 3.25% and 20 pence for any
  other card; 2% for the exchange. Kept, with a US or UK card (a UK card counts as "any other"):
  10.4% of $5, 6.8% of $15, 5.7% of $50, 5.3% of $200. Stripe has no Gibraltar test card, so
  the lower rates were not measured.

The small payments look dear because of the fixed amount: 50 Singapore cents are 39 US cents,
which alone is 7.7% of $5. The lowest price a host may set is $5 for 15 minutes.

For comparison, today's way for a host in the United States: with a US card Stripe kept 9.0% of
$5, 4.9% of $15, 3.5% of $50 and 3.05% of $200; with a card from abroad 10.4%, 6.4%, 5.0% and
4.55%.

**What these numbers do not hold.** Stripe also charges Connect for each payment to a host's
bank, a monthly amount for each host who is paid, and a fee for each bank dispute. None of
these shows on a single payment in test mode. Today Connect's 2% and the 25 cents carry them,
and this plan leaves that so. What they are for these six countries is a question to Stripe.

### How the page can show it honestly

"Stripe's percentage" is not one number: it has a fixed piece, so it is a larger share of a
small payment than of a large one, and it depends on Maria's card. There are three honest ways
to show it.

1. **A stated rate for each country, with the host's own price as the example (my
   recommendation).** The fee is a formula, as it is today: Connect's 2%, plus Stripe's part
   for the host's country, taken from Stripe's price list. The page shows the formula and works
   it out for the host's own price, so the host sees real cents and the total percentage. If
   Stripe keeps a little more or less on one payment than the stated rate (a rounding, a
   premium card), Connect carries the difference either way, and the page says so.
2. **Measured for each payment.** The host pays exactly what Stripe kept on that payment. It is
   the most exact, but the host cannot know the fee before the call, and the app would have to
   correct every fee after the money was taken. I advise against it.
3. **A range** ("Stripe keeps between 5.6% and 9.4% in Australia"). True, and it tells a host
   nothing about their own price.

With the first way, the stated rates would be these (Stripe's part only; Connect's 2% comes on
top). The fixed piece is Stripe's local amount, written in US cents at the exchange rate of
3 December 2026. It is looked at again when a rate has moved by a cent, with the 30 days'
notice the Host Agreement gives for any change of fee:

- **Australia:** 3.65% and 20 cents with an Australian card; 5.5% and 20 cents with any other.
- **Singapore:** 5.4% and 39 cents with a Singapore card; 5.9% and 39 cents with any other.
- **New Zealand:** 4.65% and 16 cents with a New Zealand card; 5.5% and 16 cents with any other.
- **Japan:** 5.6% with every card, and no fixed piece.
- **Hong Kong:** 5.4% and 30 cents with a Hong Kong card; 5.9% and 30 cents with any other.
- **Gibraltar:** 3.5% and 26 cents with a Gibraltar card; 4.5% and 26 cents with a card from
  the European Economic Area; 5.25% and 26 cents with any other. (Three rates, as Stripe has
  them. With two, a host would pay more than Stripe's price on a European card.)
- **For comparison, the 33 countries of today:** 2.9% and 30 cents with a US card; 4.4% and 30
  cents with any other. This is today's fee less Connect's 2%.

One rate for each kind of card that Stripe prices differently is my choice: two in most
countries, as today ("plus 1.5% when the card is from outside the United States"), three in
Gibraltar, one in Japan. A single rate for each country would be simpler to read and would
mean that Connect gains on some payments and loses on others.

**Decided:** when the stated rate and Stripe's real bill for a payment are not the same,
Connect carries the difference, both ways, and the page says so.

**What Tom would read**, where he sets his price of $20 for 15 minutes:

> For a 15-minute call at your price, paid with a card from outside Australia:
> Maria pays $20.00.
> Stripe's part: $1.30 (5.5% and 20 cents; that is 6.5% of this payment).
> Connect's part: $0.40 (2%).
> **You get $18.30, which is 91.5% of the payment. In total 8.5% is taken.**
> With an Australian card Stripe's part is $0.93, and you get $18.67.
> Stripe's part is what Stripe charges for a card payment to a host in Australia. It includes
> Stripe's 2% for turning dollars into Australian dollars. If Stripe keeps a little more or
> less on one payment, that is Connect's, not yours. Each time you collect, 25 cents are taken.

The same call for a host in the United States, for comparison: Stripe's part 88 cents, Connect's
part 40 cents, the host gets $18.72, and 6.4% is taken in total.

**How the money really moves in that example.** One fee of $1.70 is taken from Tom's money and
reaches Connect. Stripe then takes its own bill for that payment from Connect. In the test
only Connect's 2% was set as the fee, so that Stripe's bill could be read apart from it.

### Where a host sees it

1. **Before becoming a host.** On the sign-up form, as soon as a country is chosen: the two
   parts for that country and one example. Nobody applies without having seen it.
2. **Where the price is set, and under "Getting paid"** on the Hosting page: the lines above,
   worked out for the host's own price.
3. **On the earnings page, for every payment:** what the customer paid, Stripe's part,
   Connect's part, what the host got, each in cents and as a percentage. For Tom also what
   arrived in his own money.
4. **In the Host Agreement** (6.2): the rates by country. This needs a new version and the
   lawyer's look (section 44 of the lawyer file).

**For the 33 countries of today too (decided: yes).** Showing the two parts to hosts in the 33
countries of today changes no amount; it is words only ("Stripe's part 2.9% and 30 cents,
Connect's part 2%"). So no host sees a less open page than another.

## What must be tried before building

Each is a try in Stripe's test mode, or in the browser with Stripe's test values.

1. Stripe's own form, filled in by a person, for the account the app really opens: once for
   Australia and once for Japan, then one paid call for each.
2. The text Stripe prepares for Maria's card statement, with the account as the app opens it,
   and whether Connect's name and support details can be set there. (A test shows Stripe's
   text, not what a real bank prints.)
3. How long new money stays "pending" in each of the six countries before it can be paid to a
   bank.
4. An account below zero: what Stripe does in each country, and a take-back when no money is
   left.
5. A refund a day or more after the payment, to see which exchange rate is used.
6. A bank dispute from start to finish: the answer sent, one lost with a take-back, one won.
7. Giving the fee back as an exact number of cents.
8. A payment that the customer's bank asks them to approve, and the phone apps' payment sheet.
9. At the end of the build: a check script for all six countries, as
   `scripts/abroad-check.ts` is for plan 27.

A tip and a whole membership month are tried in their own parts, before those are built.

## What to ask Stripe, in writing

1. May Connect, a business in the United States, have hosts in these six countries who are the
   named sellers of their calls, with real money?
2. What exactly does the customer's card statement show, and may it be Connect's name with the
   host's public name, and Connect's support address and phone, in place of the host's own?
3. May Connect be the seller for hosts in 33 countries and the host be the seller in six, side
   by side?
4. The real prices: Stripe's part for each of the six countries, the 2% for the exchange, the
   fee for a bank dispute in each country, and what Stripe charges Connect for each host and
   for each payment to a host's bank there.
5. Stripe's fees for these payments are taken from Connect in the host's currency. How is that
   settled against Connect's dollars, at which rate and with which charge?
6. The 90 days: is that the rule for all six, and what does Stripe do on day 90?
7. An account below zero: in which of the six can Stripe draw on the host's bank account, and
   when does the loss fall on Connect?
8. Japan: must a host as named seller publish the notice that Japanese law asks of a seller,
   and what else does Stripe ask of a private person there?
9. A refund after the exchange rate has moved: is the difference taken from the host's account
   or from Connect's?

These go into the letter to Stripe that the legal review of 3 December already asks for.

## The order of work

Small parts, each with its own short plan, a check by Astra, and a pull request.

1. **The fee in two parts:** the rates by country in one place in the code, and the lines on
   the sign-up form, the Hosting page and the earnings page. For every host: in the 33
   countries of today and in the six. No amount changes for anyone.
2. **A call paid by card, the second way** (places 1 to 4 and 10): the account, the hold and
   the taking, more time, a refund before collecting, what arrived in the host's money,
   "Collect" as a payment to the bank, the 25 cents, and the send before 90 days.
3. **After collecting** (places 5 and 6): Connect's refund with the take-back, and bank
   disputes.
4. **Tips.**
5. **Memberships.**
6. **The six countries are added to the sign-up list,** on the website and in the phone apps,
   with the check script for all six and the browser try. Until this part, nobody can apply
   from them.

Parts 1 to 3 and part 6 are enough for a host in the six countries to take paid calls. Tips
and memberships stay off for those hosts until parts 4 and 5 are merged.

## Whose choice each point is

**The founder's:** these six countries and no others; Connect's part is 2%; Stripe's part is
passed on as what Stripe charges in the host's country; a host sees both parts and the total
percentage. From earlier: prices in dollars only, and a host abroad carries the exchange.

**Only mine, and open to change:**

- A stated rate for each country instead of a fee measured on each payment.
- One rate for each kind of card that Stripe prices differently.
- The fixed piece written in US cents, and changed only with notice.
- "Collect earnings" kept as the host's own press.
- The app sends by itself after 75 days.
- Memberships last, tips before them, projects not at all.
- The order of work.

**Decided on 3 December 2026, after Astra's check.** The planner put four open points to the
founder, with a proposal for each. The founder's words: "I take in the 4 points of whatever
you think is the best." So:

- Connect carries the difference between the stated rate and Stripe's real bill, both ways.
- Hosts in the 33 countries of today see the two parts too.
- Connect carries a moved exchange rate on a late refund. The host gives back what arrived
  and no more.
- The 25 cents for a collection stay for these hosts.

**Forced by Stripe, not chosen by anybody:** the money waits in the host's own Stripe account;
it cannot wait longer than 90 days; the host is the named seller; Stripe's part differs by
country and is mostly higher than in the United States.

## Left out, on purpose

- **Any other country.** Stripe refused the ones that were tried.
- **The third way Stripe accepts,** a charge made directly on the host's own account. With it
  a bank dispute and a refund would be taken from the host's account first, and the customer's
  saved card would have to be copied to each host. The second way keeps both with Connect, as
  today.
- **Prices in the host's own money.** If Tom could set a price in Australian dollars, Stripe's
  2% for the exchange would fall away (a customer with a card in another currency would pay
  their own bank for the exchange instead). The founder chose dollars only (plan 27); it would
  touch every price and every money rule.
- **A switch for the founder to turn single countries on and off.** As in plan 27, the list is
  in the code.
- **Moving a host from one way to the other,** or to another country.
- **Every rare case.** For example a share that is frozen by a bank dispute when its 90 days
  run out. The part plans settle what they meet.

## Astra's check (3 December 2026): "ready with changes"

Astra (Codex, high effort) read the plan and section 44 of the lawyer file against the code. It
ran nothing and took the test results as reported. It found the sums right, and ten points.
The planner checked each against the code and Stripe's page before using it. What was taken,
kept as short as the point allows:

1. The test set only Connect's 2% as the fee; when built, one fee of both parts is taken and
   Stripe bills Connect. Said under "What Tom would read". And 2% describes how the fee is made
   up, not Connect's exact cents on each payment.
2. Who carries a difference between the stated rate and Stripe's bill is your decision, not a
   detail. Gibraltar now has Stripe's three rates. "Stripe always costs more" was wrong for
   small payments in Japan and is corrected.
3. The promise that a refund never costs Tom anything through the exchange rate is removed.
   The test was minutes after the payment; Stripe's page says a later refund uses that day's
   rate. It is now a try, a question to Stripe and a decision for you.
4. For Tom "ready" also needs Stripe to have made the money available. The 75 days are marked
   as the planner's number.
5. Four places that use the same hold and taking are named: "Call now", a late cancellation, a
   payment under review, and the helper's repeats. A wrong function name is corrected.
6. The three ways a member's time or money goes back today are named, so the membership part
   keeps them.
7. A tip's wait is "usually" seven days. Projects can be switched on again; they stay
   unavailable for the six countries until a part for them exists. The sentence that likened a
   monthly contribution to a membership month was wrong and is gone.
8. "Everything stays for customers" is removed: who the seller is has to be shown the same way
   everywhere. Lawyer point 4 no longer says the automatic refund takes money from the host; it
   lets a hold go. One thing this brought up is new: Connect cannot send its own money to these
   hosts through Stripe (place 5).
9. The list of tries is shorter, and says what a test can and cannot show.
10. Showing the two parts to the 33 countries of today is your decision, not part of this plan.
    Lawyer point 8 no longer says the agreements name 33 countries; the list is in the code.

Nothing was added beyond that: no new mechanism, no rule for a rare case, and no separate try
for each journey in the app. The decisions that points 2, 3 and 10 left to the founder were
made the same day ("Whose choice each point is").
