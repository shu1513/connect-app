# Plan 182: a host's own currency

**Status:** written on 27 December 2026 from the code on `main` after pull request 717. All 14 parts are built (nothing
visible changes but one corrected forint amount, "Part 1 as built" below, and new versions of two agreements, "Part 14 as built"); the choice of a currency is closed until the founder opens its switch on his settings page. Two plans were written separately, one by Fable and one by Astra (GPT-6.3 Astra); this file is the best of
both (the last section says what came from where). Tom is a host in Australia. Mia is his fan in Australia. Sam is
a customer in the United States.

## What the founder asked

> "right now our app only list the USD as the currency. I wonder if we should do other currencies? for example
> Australian host could list Australian dollars? but if so, would an american customer see the conversion to
> american dollars? what's the best way?"

> "so if we build this, the 2 Australian people can charge or the American customer could be charged in Australian
> dollars (the host's set currency) yes?"

Yes. And three more things he said the same day (27 December 2026):

- On who gets the saving when Stripe no longer exchanges the money: **"do what's fair for the users (and
  everyone)"**.
- "we should only give options of currencies in the 39 countries we can have hosts in yes?"
- "for the customer, the host's price display is in the host's own currency plus an automatic estimate of the
  customer's country's currency yes? (if they differ)".
- On a tip, after reading that a part of its card fee can stay with Connect: "I thought that Creator Blvd
  doesn't take any percentage out of tips", and: "so how about show how much Tom really receives at the card
  step? this way we would have the exact right amount?" Then: "should we do the same exact fee for US dollar
  tips too?", and after hearing what it changes: "Yes, write it in". And on the card step: "on that screen
  where we show the host actually gets $9.41. I think we should say that Creator Blvd does not take any fees,
  the only thing that made it $9.41 was the payment processing fee", "so the customer who gives the tip knows
  and won't feel ripped off".

## For the founder: what changes

**Changed on 28 December 2026** (the founder: "do native currency only", then "No switch at all" and "do "no
button anywhere""). Nobody chooses a currency any more. Before that day this plan gave Tom a small "A$ | US$"
bar; it is gone, on the website and in the phone apps. See "No choice of a currency" under "The work, in order".

- **Tom's prices are in Australian dollars, by themselves.** He signs up, picks "Australia", and the price field
  says "Price per 15 minutes, in Australian dollars" with "A$" in it. He is not asked. A host in the United
  States, or in any country the plan has not reached, has her prices in US dollars. He cannot change the
  currency later, except by changing his country.
- **Tom types 40.** His page says **"A$80.00 for 30 minutes"**. He never looks up a rate.
- **Everyone who books Tom is charged in Australian dollars.** Mia's card is charged A$80.00 and nothing is
  exchanged. Sam's card is charged A$80.00 too, and the company behind Sam's card turns it into US dollars.
- **Sam sees a rough figure in his own currency before he books:** "A$80.00 for 30 minutes (about US$52)". A
  customer in London sees "(about £41)". Mia sees only "A$80.00 for 30 minutes". The figure is only shown. It is
  never what the card is charged, and it is not on the card step, the receipt or a refund.
- **Tom receives Australian dollars, with no exchange.** Of Mia's A$80.00 he gets A$76.78: Stripe's payment
  processing fee is A$1.62 and Connect's fee for hosting is A$1.60. Of Sam's A$80.00 he gets A$75.30, because a
  card from another country costs Stripe more. Today, with the same call priced in US dollars, Tom gets about
  A$1.60 less each time.
- **The saving is Tom's.** Stripe's 2% for the exchange is no longer taken from him. Connect keeps its usual 2%
  and nothing more. Mia and Sam pay exactly the listed price, as today.
- **Everything Tom sells is in that one currency:** a booked call, a call now, more minutes, his member price and a
  tip. Mia never books in one currency and joins his membership in another.
- **A US dollar price looks exactly as today:** "$50.00 for 30 minutes". A customer abroad sees a rough figure
  beside it too: Mia sees "$50.00 for 30 minutes (about A$77)".
- **The phone apps do the same** on every screen that shows or takes money.

## Whose choice each point is

**Decided by the founder (27 December 2026):**

1. A plan only for now.
2. The saving goes to the host; Connect keeps its 2%; the customer pays the listed price.
3. A host is offered only US dollars and the currency of her own country, one of the 39 countries.
4. A customer in another country sees an automatic rough figure in the currency of his own country.

**The founder's to decide, with the recommendation:**

5. **When to build.** When the first real host abroad with fans at home is ready to use it. There is none yet.
6. **Australia first, and one named host first.** The other five countries of plan 78 follow one at a time.
7. **When Tom can change his mind.** Until his first request, membership or other money promise. After that his
   currency stays, in the first version. He can change his price as often as today. (Letting him switch later
   means members and booked calls in two currencies at once; that is a job of its own.)
8. **The limits in Australian dollars: the same numbers as today.** A$1.00 to A$1,000.00 for 15 minutes, and up
   to A$2,500.00 for a host the founder allows more. An Australian dollar is worth less than a US dollar, so
   Connect's risk gets smaller, not larger. The same for a tip (A$2.00 or more).
9. **What a collection of earnings costs Tom: decided by the founder (27 December 2026).** "We can not lose that
   money": Tom pays what Stripe really charges for moving his earnings to his bank, and Connect pays none of it.
   Stripe's Australian price list gives 0.25% of the payment and A$0.25, so a collection of A$75.30 costs him 44
   cents, not a flat 25. Stripe sends that bill to Connect, not to Tom, so the app takes it out of his
   collection: worked out from Stripe's published rate on everything he collects, rounded up to a whole cent, so
   it is never less than Stripe's bill (and at most a cent more). He is told ahead of time (the founder: "so Tom is clear about this"): among his fee lines ("Each
   collection costs 0.25% plus 25 cents, which is Stripe's charge."), under his country when he starts, and as
   the exact amount before he confirms a collection (part 9). The numbers are each country's own (the founder:
   "people in different countries may get different things"): a US dollar price keeps its 25 cents, and each
   later country gets the numbers of Stripe's price list there. Stripe's written answer on the exact figure is
   still asked for. *One point for the founder:* a host of the six whose price is in US dollars pays 25 US cents
   today (plan 78), and Stripe charges for her payout by her country's list too; not changed here.
10. **Whether the rough figure is built on its own, earlier.** It needs nothing else in this plan, and it would
    already help a customer abroad who looks at a US host's dollar price. Recommended: build it last, unless
    customers abroad ask.
11. **Tom moves to another country.** Every promise already made is kept in its currency. For anything new he
    types a new price, and a member must agree again before a month is charged in another currency.
12. **A tip: decided by the founder (27 December 2026).** Connect keeps nothing of a tip, so the tip's payment
    processing fee is Stripe's real price for the card that pays it, and the card step shows exactly what Tom
    receives before the customer confirms. Of a A$10.00 tip Tom receives A$9.53 with Mia's Australian card
    (Stripe's fee A$0.47) and A$9.35 with Sam's American card (A$0.65). Today it is one rate for every card,
    shown before the card step, and with Mia's card about 19 Australian cents of it would have stayed with
    Connect. **The same for a tip in US dollars, for every host.** Maya is a host in the United States: of a
    $10.00 tip she receives $9.41 with an American card, as today, and $9.26 with a card from abroad, which
    costs Stripe 1.5% more. Today she gets $9.41 there too, and Connect pays the 15 cents. **The card step says
    so in one short line** (the founder), so that the person who tips sees that the whole difference is the
    card fee and that none of it goes to Creator Blvd: "Maya receives $9.41. Creator Blvd takes no fee: the
    $0.59 is the payment processing fee." The content is the founder's; the exact words are Fable's.
13. **A customer in a country outside the 39.** Recommended: he sees the rough figure in his own currency
    whenever the daily rate list has it (the common ones are there), and in US dollars otherwise.

**The builder's:** where the currency is written down, where the daily rate comes from, how the rough figure is
rounded, and how an old copy of a phone app is kept from showing a wrong price.

## The rules

1. **One currency for each host:** US dollars, or the currency of her country. All she sells is in it.
2. **The app never converts a price.** Tom types his price himself, in his currency. US$40 never silently
   becomes A$40.
3. **A promise keeps its currency.** A request that was sent, a booked call, added minutes, a paid member month
   and a tip keep the currency and price the customer saw, until they end. So do every refund and bank dispute of
   that payment.
4. **Two currencies are never added together.** A total is of one currency. Where a host has two (after a move),
   she sees two totals: "US$100.00 · A$100.00".
5. **An amount is counted in the smallest unit of its currency** (cents). The names of the columns stay.
6. **The fee is looked up by the host's country and her currency,** and written on the payment, as today. For
   Australian dollars: Stripe's price for Australia without the 2% for the exchange, its fixed amount in
   Australian cents, and Connect's 2%. That is 3.65% and 30 Australian cents with an Australian card, and 5.5% and
   30 Australian cents with any other card. For US dollars the fee stays what it is today. A tip, in
   any currency, has no fee for hosting, and its payment processing fee is Stripe's price for the card that pays
   it (decision 12). In Australian dollars: 1.65% and 30 Australian cents with an Australian card, 3.5% and 30
   Australian cents with any other. In US dollars for a host in the United States: 2.9% and 30 cents with an
   American card, 4.4% and 30 cents with any other. This changes plans/117 (its decisions 2 and 3),
   `TIP_FEE_TERMS` and `hostWayTipTerms`, which take one rate whatever the card.
7. **Three amounts stay apart:** what the customer agreed to and was charged; what arrived in the host's Stripe
   account and went to her bank; and the rough figure. The first two are in the books. The third never is.
8. **The rough figure never stops a booking.** With no rate, or a rate older than a week, the price stands alone.

## What Stripe does (tried in its test mode on 27 December 2026)

A throwaway script opened one Australian test host account of the kind the checks use, made the payments below
and closed the account again. No database was touched. The numbers agree with Stripe's Australian price list to
the cent (1.65% and 30 Australian cents for an Australian card, 3.5% and 30 cents for any other, read that day).

- **Today's way, for comparison (US$15.00, Australian card):** Stripe turned it into A$22.99 and kept A$1.14:
  A$0.68 for the card and A$0.46 for the exchange. That is 4.96%.
- **In Australian dollars (A$23.00, Australian card):** Stripe kept A$0.68 and nothing for an exchange: 2.96%.
  Tom's account got the A$23.00 less our fee at once, in Australian dollars.
- **A$23.00 held and only A$15.00 taken, with a card from the United States:** it worked. Stripe kept A$0.83
  (3.5% and 30 cents) and nothing for an exchange. Today such a card costs Tom 2% more. (Our fee in this try
  was a round A$1.00, not the A$1.13 that rule 6 gives: the taking of a part was tried, the fee's sum was not.)
- **A part refund (A$10.00 of the A$23.00):** given back in Australian dollars, taken from Tom's account in
  Australian dollars, and our fee given back in proportion (50 of 114 cents). No rate anywhere.
- **Our fee arrives in Australian dollars** on Connect's own Stripe account, and Stripe takes its own fee from
  there in Australian dollars. This is so today too: for the US$15.00 payment Connect was given A$1.61 and
  charged A$1.14 there. (Plan 78, place 10, says "Connect's own fee reached Connect in US dollars"; this try saw
  Australian dollars.) Connect's test account also has an Australian-dollar balance below zero; the try did not
  look at where that comes from. How this money reaches Connect's bank in the United States, and at what cost,
  is the first question for Stripe.
- **A price in pounds on Connect's own way (£12.00, UK card, no host named):** Stripe turned it into US$15.36 at
  once and kept US$0.15 (1%) for that, on top of its fee. Sending a UK host her share was not tried; as the
  account is set up today it would be a second exchange. So a host's own currency is shown to work only where
  the customer's card is charged in the host's name: today the six countries. Stripe's page "Multi-currency
  settlement" says a US business can keep balances in other currencies; whether a share can then reach a UK host
  in pounds is a question for Stripe and a try of its own.

### The second try (27 December 2026, before part 1 was built)

The same kind of throwaway script, one Australian test host account, opened and closed again; no database. Every
payment was made in Tom's name in Australian dollars, with the fee that rule 6 gives (Stripe's price for the card,
and Connect's 2%). Every cent below is explained by Stripe's price list, except one exchange rate, which is
Stripe's own (the dispute fee).

- **The fee of rule 6 on a part taking (A$23.00 held, A$15.00 taken, US card):** our fee A$1.13, Stripe kept
  A$0.83, Connect is left with A$0.30, which is 2% of A$15.00. Tom keeps A$13.87.
- **The smallest charge:** A$0.50 goes through (Stripe keeps 31 cents, Tom gets 18). A$0.49 is refused ("Amount
  must be at least $0.50 AUD"), and so is taking A$0.30 of a held A$0.50. So a call that comes to less than
  A$0.50 is charged nothing, as in US dollars.
- **A very large one:** A$60,000.00 (six hours at the highest top price) can be held and let go. Of such a hold
  A$1,000.00 was taken: Stripe kept A$16.80 (1.65% and 30 cents), Connect is left with A$20.00, 2% exactly.
- **A member's month:** A$40.00 with her there, the card kept; the next A$40.00 without her, with the kept card.
  Both went through and cost the same: Stripe A$0.96, Connect left with A$0.80, Tom A$38.24.
- **A bank that asks the customer to confirm:** Stripe answers "requires action", as it does for a US dollar
  payment. Nothing about the currency changes that step.
- **A bank dispute (A$40.00, lost):** Stripe took the A$40.00 from Connect, in Australian dollars, and a dispute
  fee of A$22.73 with it: its US$15.00 fee turned into Australian dollars at a rate of its own (about 1.515). Tom's
  part (A$37.50) could then be taken back from his account in Australian dollars, exactly. So a lost dispute costs
  Connect Australian dollars, and the fee's amount must be read from Stripe, never worked out.
- **Collecting:** the 25 Australian cents were taken from Tom's account by giving back part of one payment
  (A$75.30 became A$75.05), and the A$75.05 went to his test bank: "paid", with no charge on his account.
  (What Stripe charges Connect for that payment is not seen in test mode: a question for Stripe, below.)
- **A refund after Tom collected (A$20.00 of A$80.00):** Stripe gave it back and took Tom's part from his empty
  account, which then stood at A$18.82 below zero (A$20.00 less the A$1.18 of our fee that went back to him). His
  next call filled it up again. Today the app never does this after a collection: Connect pays such a refund
  alone. Part 10 decided: it stays so in Australian dollars too ("Part 10 as built").
- **A payment to the bank that comes back** (Stripe's test bank number for "no such account"): "failed", with
  the reason "no_account", and the money back in Tom's Stripe account, to the cent.
- **The card's country before the last press, for a card typed at that moment:** Stripe tells it (a "confirmation
  token" shows "AU" for the Australian test card). Part 8 can show the exact tip fee at the card step.
- Connect's own Australian-dollar balance in test mode is still below zero from earlier checks; the try did not
  look further. In live mode a lost dispute would take Australian dollars from that balance. How that balance is
  filled and paid out is the question for Stripe below.

## What to ask Stripe, in writing

Send the account set-up and the numbers of the test payments, with these questions.

- In live mode, for an Australian-dollar charge made in Tom's name (`on_behalf_of`, `transfer_data.destination`,
  our fee at the taking): does the whole payment settle in Australian dollars with no 2% for an exchange? What
  does our US platform owe for each kind of card?
- In which money does Connect receive its fee, pay Stripe, cover a refund or a lost dispute, and settle a balance
  below zero? What is exchanged by itself, when, and at what cost?
- What does a payment to Tom's Australian bank cost us? Is taking our collection charge by reversing part of the
  transfer still right? (Stripe's Australian price list says 0.25% and 25 Australian cents for each payment:
  for A$75.05 that is 44 cents, more than our 25.)
- A lost dispute on an Australian-dollar charge took A$40.00 and a fee of A$22.73 from Connect's Australian
  balance in test mode. Which fee and which rate apply in live mode?
- Stripe's Australian price page announces a lower price for cards from abroad from 1 April 2027. Does it apply to
  our accounts? Read the price list again before opening.
- The UK, the countries of the European Economic Area, Canada and Switzerland: can hosts there price in their own
  currency without two exchanges, either by keeping Connect's way with balances in pounds, euros and so on, or by
  being charged in the host's name as the six are? Which countries, which fees?

## The work, in order

Each part is one pull request and includes its piece in the phone apps (`mobile/`). The choice stays closed (a
founder's switch in `safety/switches.ts`, of its own, apart from the one for the six countries) until the last
part is in. Every part keeps the US dollar checks passing and adds Australian dollar examples. Paths start at
`src/lib/` unless they say otherwise.

**Part 1. An amount says whose dollars they are.** `home/money.ts`, `format.ts`, `payments/own-money.ts`: one
way of writing an amount with its currency ("$80.00" for US dollars as today, "A$80.00"), used by the website
and the apps. `payments/pricing.ts`: the smallest charge, the price limits, the top price and the collection
charge by currency. Nothing visible changes.

*Part 1 as built (27 December 2026).* `moneyText(cents, currency)` in `home/money.ts` is the one way of writing
an amount: without a currency it is US dollars, written as before; "A$80.00", "NZ$31.05", "£14.02", "¥2,744",
"SGD 25.10" otherwise. It asks the device nothing (a browser, a phone and the server write the same), and it counts
each money as Stripe does: the yen whole, the forint in hundredths. `ownMoneyText` and `placesOf` in
`payments/own-money.ts` now read it, so there is one writer; a test holds it to the old writing for every host
country's currency but the forint. **The one thing that reads differently, a fault put right:** when the bank of
a host in Hungary sends a payment back, her message and the founder's list said a hundred times too much (5,000
forints read "HUF 500,000", because the device's own writing gives the forint no hundredths and Stripe counts in
them); they now say "HUF 5,000.00". Astra found the path; no host in Hungary has had such a payment. `payments/pricing.ts`: `PRICE_CURRENCIES` (`usd`,
`aud`), `priceLimitsOf(currency)` with the six numbers (smallest charge, lowest and highest price, highest top
price, Stripe's largest payment, collection charge), the same numbers in Australian dollars (decisions 8 and 9);
a money that is not on the list throws in every one of these rules, and the numbers cannot be changed while the
app runs. `hostPriceProblem`, `topPriceOf`, `topPriceProblem`, `attendanceChargeCents` and `collectionAmounts`
take a currency and use US dollars without one, so no caller changed. The phone apps read `home/money.ts` as it is
(their uses, the calendar's totals and the month total of a membership, are unchanged); they have no other writer
of amounts. Left for their own parts: the places that still write "$" by hand (the price
fields on `/host` and `/start`, the refund and tip amount fields, `found-words.ts`, the founder's pages); each
gets its currency in the part that gives its page one.

**Part 2. The price and the promise carry the currency.** `src/db/schema.ts`: a price currency on the host's
profile, her price changes, requests, calls and added minutes; on membership offers, agreed prices and months;
on contributions and their payments (tips). `payments`, `ledgerEntries`, `disputes` and `hostDebts` have the
column already. Old rows are US dollars. `payments/operations.ts`: `addLedgerEntry` writes the currency of its
payment, month or tip; today the database fills in `usd` by itself. A test fails if an Australian-dollar charge
writes one US-dollar line.

*Part 2 as built (27 December 2026).* Migration `drizzle/0164_hosts_own_currency.sql` adds one column, with `usd`
for every old row: `host_profiles.price_currency`, and `currency` on `host_price_changes`, `bookings` (requests),
`calls`, `call_extensions`, `membership_offers`, `membership_agreements`, `membership_months`, `contributions`,
`contribution_agreements`, `contribution_payments` and `owed_by_hand` (a line of money owed by hand can stand
without a payment beside it, so it carries its own; Astra's point). Every writer of a price still leaves them to
the database, so every one is `usd`. `addLedgerEntry` no longer leaves the line's money to the database's `usd`:
the database reads it from the owner's own row (the payment, the month, or the tip's payment) in the same write,
so a line always has its owner's money and nobody passes one. (Whether the owner itself was written with the
right money is each later part's job: the list below.) `scripts/own-currency-check.ts` tries it on a real
database (every new column is there and fills in `usd`; a line of an Australian-dollar payment, month and tip
is in Australian dollars; a line without an owner is refused for its missing money) and leaves no row behind; it
grows with the later parts. Not added: a currency on `memberships.own_price_per_15_cents` (part 7 below), and a
database rule for the three letters (the rule for every writer: only a money from the list in `pricing.ts`).

*The writers that still leave the money to the database, for the parts that follow* (Astra's list, checked
against the code; each must write the money of what it belongs to before an Australian-dollar price exists):

- Part 4: the host's price and its history (`profiles/profiles.ts`, `price-changes.ts`).
- Parts 5 and 6: requests and calls (`booking/bookings.ts`, `membership/book.ts`), added minutes
  (`extend/extend.ts`, `booking/pay-after.ts`, `membership/part-call.ts`), and a call's payment
  (`payments/hold.ts`).
- Part 7: offers and agreements (`membership/offers.ts`, `join.ts`, `ending.ts`), months and their replacements
  (`membership/charge.ts`), and **the share payments under a month** (`membership/months.ts`, `book.ts`,
  `part-call.ts`, `extend/extend.ts`): easiest to miss, since a month in Australian dollars with a share payment
  left at `usd` would write its fee and the host's share as US dollars. A member's own price
  (`memberships.own_price_per_15_cents`) has no money of its own: it is only ever used with an agreement of the
  same money, a price is never lowered across two moneys, and after a change of money a member agrees afresh
  (`offers.ts`, `close.ts`, which compares it with the offer today).
- Part 8: tips and their agreements (`contributions/tip-start.ts`, `start.ts`), their payments **and the share
  payments under them** (`contributions/charge.ts`).
- Part 10: `owed_by_hand` gets the money of the payment or month it comes from wherever a line is written
  (`disputes/takeback.ts`, `membership/payback.ts`, `contributions/refund.ts`).
- Part 12: `payments/statement.ts` reads the lines' amounts without their money.

**Part 3. The two fee lists.** `payments/pay-way.ts`, `place.ts`: `paymentTermsFor` takes the country and the
currency (rule 6); the tip terms too. `fee-parts.ts`, `fee-terms.ts`, `fee-said.ts`,
`profiles/currency-words.ts`: Tom's fee example in his currency, and no sentence about an exchange where there
is none. The terms written on an earlier payment are never touched.

*Part 3 as built (27 December 2026).* `payments/pay-way.ts`: a second list, `OWN_MONEY`, beside the one of plan
78: Stripe's price in the host's country when the payment is in her own money (Australia: 1.65% and 30 Australian
cents with an Australian card, 3.5% with any other). `paymentTermsFor(country, currency)` writes a payment with
that and Connect's 2% (3.65% and 30 cents; 1.85% more for another card); without a currency it is US dollars, to
the letter as before. The fee is rounded once, as in US dollars, so what is left with Connect after Stripe's own
rounding can be one cent more or less than its 2% (never more than a cent; a test goes through every amount). `ownCurrencyOf(country)` and `priceCurrenciesOf(country)` say which money a host there may
price in: US dollars, and Australian dollars in Australia. A pair with no fee list (Australian dollars for a host
in London) throws. `exactTipTermsFor(country, currency)` gives a tip's exact card fee (decision 12), in the shape a
payment is written with; nothing charges by it until part 8. (For the six countries in US dollars its fixed
amount is plan 78's figure in US cents at a rate of that time, as for a call.) `paymentTermsOfHost` (`place.ts`) takes the money of
what is paid. The fee words (`fee-parts.ts`): the view of a country carries the money, every amount of the
example is written in it ("Of a 15-minute call at A$40.00 you get A$38.24 (95.6%)…"), the sentence about the
exchange is left out, and the collection charge is that money's. `profiles/currency-words.ts`: "You'll be paid in
your own currency… Stripe converts it…" is not said to a host whose price is in her own money. The Hosting page,
the apps' door and the earnings door read the money of her price from her profile (`asPriceCurrency`), which is
`usd` for everyone today. The test `own-currency-fees.test.ts` holds the fees to the amounts seen in Stripe's
test mode. Left for their parts: the sign-up form's fee note for a country follows the chosen money (part 4;
`signUpCountryNotesSaid` drops a country's whole note when it has no currency line, so the fee note must be kept
by itself there);
the member price's "less for the host" figure (`membership/host-page.ts`, part 7); tips (part 8).

*Astra's check of part 3 (ready with changes), and what later parts must do with it:*

- **Part 6:** a later payment of a promise (added minutes, the taking) must be written with the country, account,
  money and terms of the promise, not looked up from where the host is today: `paymentTermsOfHost(…, "aud")`
  throws for a host who has since moved to a country without that fee list. And a card whose country is not
  known counts as a card from home, as always: with a foreign card that would leave Connect 6 cents of A$40.00,
  not 80. Make sure the card's country is known when the fee of a taking is fixed.
- **Part 8:** `contribution_payments` has no column for the nearer card rate (Gibraltar), and
  `contributions/charge.ts` takes the card for a home card or the seller for a US one.
- **Part 9:** the paragraph above a host's earnings (`earnings-box-words.ts`, `rulesOwnAccount`: "The customer
  pays in US dollars. When a call is paid, Stripe turns your share into your own money…", and amounts shown
  twice) is false for an Australian-dollar payment: it needs its own-money reading, on the website and in the
  apps.
- Not taken: a way of working out the fee of its own for Australian dollars (Stripe's and Connect's part rounded
  apart); the cent of rounding is the same as in US dollars today. (The collection sentence and charge for
  Australian dollars were changed afterwards by the founder's decision 9, in part 4.)

**No choice of a currency (28 December 2026; changes part 4 and the switch of part 14).** The founder, looking at
the "A$ | US$" bar on "My price": "should we even give them the choice of A$ | US$ or just do their native
currency from their country", then "yes. do native currency only". Asked whether a host could change it later in
"My host profile", he had Astra asked (it advised: no question at sign-up, keep the bar on her profile until her
first request, mainly for the trial with one named host) and then chose "No switch at all", and "do "no button
anywhere" then": "we don't have any real hosts", "the app is still in development".

- *The rule.* Someone who applies gets the currency of the country she picks, where the plan has reached that
  country (Australia) and the founder's switch is on; US dollars otherwise. The label, the mark in the field and
  the lowest and highest price follow the country she picks, while she picks it. After that the currency of her
  price never changes, except by a change of country (part 11, unchanged).
- *The founder's switch* is "off" or "on for everyone". "On for the hosts named below" and the list of handles
  are gone from his settings page: a host there already is cannot change her currency, so naming one would do
  nothing. A "named" still stored reads as "off".
- *Code.* `profiles/price-currency.ts`: `newHostCurrencies` (the currency by country), `priceFieldOf`,
  `newPriceField`; `priceCurrencyChoices`, `newHostCurrencyChoices`, `hasMoneyPromise` and `CURRENCY_MARK` are
  gone. `safety/switches.ts`: `ownCurrencyOn` in place of `ownCurrencyOnFor`. `createHostProfile` refuses another
  currency than the one of the country that is saved; `updateHostProfile` refuses any other than the one her
  price is in. `src/components/price-field.tsx` has no bar and sends the currency it showed with the price. The
  apps are sent `form.price.money.own` (the currency by country); `choices` and `byCountry` stay, empty, because
  a test copy of the app from before asks for both. `mobile/src/lib/hosting-rules.ts`: `moneyStartOf`;
  `moneyChoicesOf`, `moneyKeptOf` and `notesFitMoney` are gone.
- *A typed number does not change its currency* (Astra's check; rule 2). Someone who applies types "100" under
  "in US dollars" and then picks Australia: the price field is drawn anew and empty, under "in Australian
  dollars", and she types her price again. Back on a country with the first currency, the field shows the price
  the form started with. The same in the apps (`priceInMoney`), and for a number a tab or the app kept under
  another currency than its country has now.
- *A form whose currency is not her country's* (CodeRabbit's review). A browser without scripts cannot let the
  price field follow the list of countries, and a page may have been open while the founder changed the switch.
  The website then makes no profile: she is back on "My price" with her country picked, its currency in the
  field, and "The currency of your price follows your country. Please type your price again."
  (`createFromStart`, `src/app/start/actions.ts`; the country goes along in the address as `country`).
- *The builder's own choices, not the founder's words.* (a) From the phone apps, a form that names no currency,
  or US dollars, is saved in US dollars also for Australia with the switch on: that is an app from before the
  plan, or a screen that was open while he switched it on, and she saw "$" when she typed. (b) A host who applied in US dollars while
  the switch was off stays in US dollars when it is switched on. There is no such host: the app is still in
  development. (c) The columns `own_currency_hosts` and the value "named" stay in the database, unread.
- *Not built.* A way to change the currency later, and a trial with one named host: the founder's decision.
- *The Host Agreement* (the founder, 28 December 2026: "Reword it now"). Section 21.8b said "You have the choice
  only while…". Its draft of 28 December was online, so the new words are a new draft, of 29 December 2026
  (`src/legal/documents/host-agreement/2026-12-29.ts`, `NO_CURRENCY_CHOICE_HOST_AGREEMENT`): "You do not choose
  the currency of your prices, and you cannot change it". Only that paragraph differs. The words are the
  builder's; the lawyer's questions are in docs/for-the-lawyer.md, section 137. The Payment Terms were left as
  they are: they never promised a host a choice.

**Part 4. Tom chooses and types his price.** *(As first built; the choice was taken away on 28 December 2026,
see the paragraph above.)* One small bar with two words, "A$" and "US$", at the price field:
on the screen "My price" of step 2 when he starts (`src/app/start/profile-screens.tsx`; plan 181), where his
country is asked on the same screen, and on his Hosting page (`src/app/host/`, `app-door/hosting.ts`,
`mobile/src/hosting/`). The two words follow the country he picked himself; the bar is not there for a country
without the choice. `profiles/profiles.ts`, `price-changes.ts`: decision 7 and the allowed currency are checked
on the server when he saves. The founder's top price for one host carries its currency.

*Part 4 as built (27 December 2026).* The founder's switch: `site_switches.own_currency` ("off", "named",
"everyone"; born "off") with `own_currency_hosts`, read by `ownCurrencyOnFor` (`safety/switches.ts`). It has no
place on the founder's settings page yet, on purpose: that comes with the last part, so nobody opens the choice
while a customer would still be charged in US dollars. `profiles/price-currency.ts` is the one place that says
who has the choice: her country has a money of its own on the fee list, the switch is open for her, and nothing
with an amount stands with her yet (a request that was sent or whose card step is open, a call, a membership she
offers or has, a contribution to a project or a thank-you, a debt: decision 7; a request dropped before its card
was entered never reached her and fixes nothing, as for her country in plan 83). `createHostProfile` and `updateHostProfile` take `priceCurrency`; without it a new profile is
in US dollars and an existing one keeps its money (an older app, a form without the bar). Anything else than her
choice is refused with one sentence, "The currency of your price cannot be changed." Her price is judged by the
limits of its money and refused in its words ("…at least A$1.00…"). With another money a top price of her own
from the founder is taken away (it was an amount in the money she had), and no line is written for her price
graph; a later change of price writes its line with its money. `setTopPrice` judges and says a top price in the
money of her price; so do the founder's people page and the email about a lowered price.

The screens: `src/components/price-field.tsx`, the field with its label and, where she has the choice, one small
bar "A$ | US$" (her own money first, and chosen first when she picks her country). On `/start` ("My price") the
bar follows the country she picks; on the Hosting page it stands while she still has the choice. The label says
the money ("Price per 15 minutes, in Australian dollars (at least A$1)"). In the phone apps the same bar
(`mobile/src/ui/two-words.tsx`, moved out of "Insights") on the profile form; the door sends `form.price.money`
and takes `priceCurrency`.

The collection charge (decision 9, the founder on 27 December 2026): `collectionChargeOf` in `pricing.ts`. In
Australian dollars it is 0.25% of what is collected, rounded up, and 25 cents; in US dollars 25 cents as before.
It is taken whole: where the largest share cannot carry it, the rest comes from the next largest (in US dollars
it is still one share's, as always). One exception stays as the Host Agreement has it (7.7): a closed account's
rest of no more than the charge is sent whole.
She is told ahead of time: the last of her fee lines reads "Each collection costs 0.25% plus 25 cents, which is
Stripe's charge.", and the same sentence stands in the note under her country once she chose its own money
(`signUpOwnMoneyNotesSaid`, with her fee worked out in that money). The exact amount before she confirms a
collection is part 9, which also takes the charge.

Checked: unit tests; `scripts/own-currency-check.ts` on a private database (switch closed, by name, for
everyone; the choice gone after a first call; the top price; the price graph); and in a browser on that
database: the bar on "My price" follows the country, a profile was made at A$45.00, and the Hosting page shows
"At A$45.00 per 15 minutes you get A$43.06 with a card from Australia."

*Astra's check of part 4 (ready with changes).* Taken: the charge taken whole from many small shares; a dropped
card-step request no longer fixes her money; the money of a new profile is checked inside its own step, for the
country that is saved; the bar only once the page's script runs, with a label of its own for a screen reader;
what stands under the price about her saved money is taken away while another one is picked (website and apps);
the tab keeps the money that is shown; the app keeps her pick only while the bar still offers it; the founder's
top-price form no longer says "US dollars". Not taken: a lock between the founder's switch and a save that is on
its way (a profile made in the moment the switch is closed keeps its money, and closing takes no host's money
away anyway). For part 9: `collect.ts` (three places), `own-account-collect.ts` (it expects one share to carry
the charge) and `become-words.ts` still read the flat charge, and the flat 25 cents is named in
`collect-refusals.ts`, `earnings-box-words.ts`, `payout-email-words.ts` and `delete-words.ts`.

For the parts that follow: every step that writes a promise must read the money of her price in its own step (a
request written at the very moment she changes her money keeps the money it was written in, and nothing else
breaks: a promise keeps its money).
`changeOwnCountry` and a move still leave the money of her price alone: part 11.

**Part 5. The price Mia and Sam agree to.** From Tom's page through his posts, calendar, offered and kept
times, requests and the card step: `booking/book-page.ts`, `bookings.ts`, `book-words.ts`, `now-page.ts`,
`src/components/request-form.tsx` (its card form says `usd` today), `app-door/host-page.ts`, `booking.ts`,
`now.ts`, `mobile/src/hosts/`, `mobile/src/lib/calendar-rules.ts`. The currency is part of what the customer
saw: if it or the price has changed when he presses, he is shown the new one first, as today for a price.
`profiles/found-words.ts` tells search engines `priceCurrency: "USD"` for every price: it names the host's.

*Part 5 as built (27 December 2026).* What a host offers (`Offer` in `booking/bookings.ts`) carries `currency`,
the money of her price, and every screen that writes a price before a customer agrees writes it in that money:
her page and its lengths, "Available now" and a call now ("A$50.00 per 15 minutes (A$3.33 a minute)"), the
booking page with its points and card words, the host cards on Home, in search and in the feed, the link
preview, the request rows and the request page on both sides, the lengths form on her hours page, and the page
after a call. The words take the money as one more, optional, value: a caller that names none writes US
dollars exactly as before, which is every host today. A request is written with the money of her price
(`bookings.currency`), in the step that re-reads her offer under the calendar lock, so the row and the price
are always from the same reading. The form and the phone app hand back the money they were shown
(`seenCurrency`, `seen.currency`): if her money is another one by now, nothing is sent and the person is told
that her price changed and to check the details again, the same refusal as for a changed price. A sending that
names no money (an app that builds what it hands back itself) is not asked: its words came from the server and
already named the money. In the phone app the box under her calendar reads the request's price afresh, while
the calendar still shows the price from when her page was read: when the two differ (her price or its money
changed in between), the box now says its own price in bold, so nobody agrees to an amount that is not in
sight. On the website the calendar and the box are drawn from one reading of the page. Stripe's card field on the website
is drawn for the money of the price. Search engines are told the money's three letters ("AUD").
The smallest amount a card can be charged is read by money (`priceLimitsOf(...).minChargeCents`).
In the apps nothing new is drawn: every amount they show a customer is a line the server writes; the one amount
an app writes itself, beside a length on her hours screen, takes the money from the server.

Not in this part, on purpose: an amount of a membership (her member price, a member's month, a call paid partly
with member time) is still written with a plain "$" until part 7; the emails about a request until part 14;
what she earned, and the old and new price in "Insights", until part 12; a payment's own amount (a hold that was
let go when a call moved) until part 6. None of it can show a wrong mark today: no price is in another money
while the switch is closed.

*Astra's check of part 5 (not ready as sent; ready with these).* Taken: the phone box says its price when it is
not the calendar's; the apps' two routes refuse a money that is no string; the link preview's picture gets a
new address when the money changes; the check script only runs with a Stripe test key and looks for the exact
refusal; a request gone on with at its card step keeps its own money in the offer it is checked against; the
folded profile row on Hosting and the founder's two request lists write the request's money. Not taken: making
the website reload by itself after "her price changed" (it never did for a price; the sentence asks the person
to look again), and a check of `askNow` in the script (it needs a host who is available now; the rule is the
same two lines as for a request).

What the later parts must not miss (Astra's list, checked): **part 6** the call written from an accepted
request (`bookings.ts`, the insert into `calls`), `payments/hold.ts` (`paymentTermsOfCall`,
`createPaymentForCall`), `booking/known-card.ts`, `booking/move-call.ts` (the hold let go),
`api/app/calls/[id]/live/route.ts`, `createTestCall`; **part 7** `membership/book.ts` (both inserts into
`bookings` take the month's money), `membership/part-words.ts`, `membership/member-words.ts` (the comparison
with her ordinary price), the member line in `booking/request-words.ts`; **part 8** `contributions/tip-box.ts`,
`tip-rules.ts`; **part 12** `posts/results.ts`, `home/host-calendar-words.ts`; **part 14** `booking/emails.ts`,
and a gate for an installed app old enough to write a price itself.

**Part 6. Hold, charge, more minutes, a call now.** `payments/hold.ts` already sends the payment's currency;
the payment of a call must be written with the agreed one (today the database's `usd`). Follow it through
`payments/actions.ts`, `take.ts`, `owed.ts`, `jobs.ts`, `booking/pay-after.ts`, `extend/extend.ts`.
`booking/known-card.ts` asks whether a card is known in `usd`: it asks in the call's currency instead, so Sam's
earlier US-dollar calls do not make his card known for an Australian-dollar call. The call screens and result
screens carry the currency (`call-page/`, `app-door/hold.ts`, `more-time.ts`, `mobile/src/room/`).

*Part 6 as built (27 December 2026).* A call made from an accepted request is written with the request's money
(`calls.currency`), and its own payment with it too: `paymentTermsOfCall` in `payments/hold.ts` now reads the
call's money and gives the fee terms of her country for that money, so a call with Tom in Australian dollars
gets a payment in `aud`, in his name, with 3.65% and 30 Australian cents (1.85% more for a card from elsewhere).
Every later payment of the call copies the call's own payment as before (added minutes, the stretches of a call
now), and each stretch of added time is written with its money (`call_extensions.currency`). Stripe was already
sent the payment's own money for a hold. A card is "known" (plan 152) by what it paid in the same money as the
call that is being fixed. The amounts of a call are written in its money: the call page before a call, the
line in "My calls", the result page with its receipt (for a host: the fee rows, her share), the price of more
time on the call screen and in the host's question, the line under the clock of a call now, the message about
a hold that was let go when a call moved. The apps draw nothing new: all of these are lines the server writes.

One rule is new, and is my choice (Astra's point from part 3): for a payment in the host's name in her own
money, a card whose country Stripe does not tell counts as a card from elsewhere. Stripe's price for a card
from home is far below its price for any other there (1.65% against 3.5%), and Connect pays Stripe out of the
fee it is given: counted as from home, such a card would leave Connect 6 cents of its 80 on A$40.00. For a
payment in US dollars nothing changes (a card of unknown country counts as from home, as always). What a host
is shown as her share of a call that is not held yet is therefore the lower figure until the card is known.

The lowest amount a card can be charged is the same number in both moneys (50), so the steps that take a
call's money still read the one number; a test fails the day a money with another lowest charge is added.

Checked for real in Stripe's test mode (`scripts/own-currency-check.ts`, section 8): Tom gets an Australian
test account; Sam's and Mia's requests go from the card step to Tom's yes, to the hold with the saved card, to
the charge. A$140.00 was held and taken in Australian dollars with Tom's account as the seller. With Sam's
Australian card the fee was A$5.41, of which Stripe kept A$2.61; with Mia's US card A$8.00, of which Stripe
kept A$5.20; no exchange took place, and Connect kept exactly its 2%, A$2.80, both times. Looked at in the
browser with a test host in Australian dollars: the call page and the result page, as customer and as host.

Not in this part, on purpose. The refund box on the result page still says "US dollars" and "$" (part 10, with
the refund itself). The Home line "These 3 days … scheduled · All time … earned" still adds with a plain "$"
(part 12). What arrived in her Stripe account and collecting are part 9. A request or added minutes by card
for a host who has since moved to a country with no fee list for the call's money stops with an error and
writes nothing: what is said then is decided with the move, in part 11.

*Astra's check of part 6 (ready with changes; it found no way for an Australian-dollar call to be charged in US
dollars or with the US dollar fee list).* Taken: a host's "You earned A$134.59" on a call's row (it still had a
plain "$"); the receipt no longer says "a card from outside Australia" when the card's country is simply not
known (the dearer rate stays, the label claims nothing); the founder's note of a charge after a review is
written for US dollars exactly as before; "Past calls" leaves out a plain "Charged A$50.00" as it does
"Charged $50.00"; whoever works out a fee must now name the payment's money (left out, an unknown card would
silently get the cheaper rate); a payment is never written for a call that is not there; the reminder email's
"held" amount. In the real check: where the money went at Stripe, exactly three lines in the books, Tom's row,
and the known-card rule on real rows in both moneys. Not taken now: journeys in Australian dollars for added
minutes, a call now, a part charge and a hold let go (each copies the call's own payment and is tested in US
dollars; to be run once before the switch is opened, with part 14).

What the later parts must not miss (Astra's list, checked): **part 7** minutes added from a membership
(`extend/extend.ts`, the `member_call` payment) and the member's part of a call (`membership/part-call.ts`)
write no money yet, and a month in one money must never be offered together with a card price in another;
**part 10** the founder's review page says "Charge (US dollars, up to $140.00)" (`admin/payments/page.tsx`);
**part 11** an open request accepted after a move, and minutes by card on a member's call, look up her place
of today (`payments/hold.ts`, `extend/extend.ts`); **part 12** the calendar's earned and scheduled cents carry
no money (`home/calendar.ts`, `app-door/home.ts`); **part 14** `booking/emails.ts`.

**Part 7. Mia's membership.** `membership/charge.ts` asks Stripe for `usd`: it uses the currency of the agreed
month. Follow it through `offers.ts`, `join.ts`, `months.ts`, `book.ts`, `calls.ts`, `payback.ts`. A call that
uses member minutes and a card together, and added minutes, are in one currency, which rule 1 gives, except
after a move (part 11): there `part-call.ts`, `close.ts` and `rules.ts` must never compare a month's amount with
a card price in another currency, and the choice of both together is left out.

*Part 7 as built (27 December 2026).* The money goes down a chain, and each link is written once:
her member price is in the money of her price (`membership_offers.currency`, written when she saves it:
`membership/offers.ts`); what a member agrees to is in the offer's money (`membership_agreements.currency`:
`join.ts`, and the two offers of more or less time and a lowered price in `ending.ts` and `offers.ts`); a month
is in its agreement's money (`membership_months.currency`, read from the agreement in `charge.ts`,
`writeDownMonth`, the one place a month is written, also for a renewal and for a month that replaces a lost
hold); and a month is asked of Stripe in its own money, with the fee terms of her country for that money.
Everything under a month copies the month: the month's own payment and expired member time (`months.ts`), a
member's booking, the call and its payment (`book.ts`), member time inside a call that is also paid by card
(`part-call.ts`) and minutes added from member time (`extend/extend.ts`). The lines of the books take their
money from their owner by themselves (part 2).

Three guards for the day two moneys can meet (only after a move, part 11): member time of a month is not
offered together with a card price in another money, and the host's yes checks it again (`part-call.ts`); a
member's own price is never compared with a member price in another money, so no price is "lowered" across
moneys and more time is not agreed across them (`offers.ts`, `ending.ts`); and no month renews into another
money: the membership is paused as when its host no longer offers it, and the member joins afresh
(`close.ts`). A member's own price still has no money of its own beside it: `agreedMoney` (`locks.ts`) reads it
from the membership's last agreement.

Left for part 11, named here so that it is not missed: a member who resumes after a pause with an account keeps
their own price (`rules.ts`, `resumeTerms`), which must not happen across two moneys; and the sentence a member
reads when a renewal is stopped for the money.

The words. Every membership screen, sentence and email takes the money of what it is about, on the website and
in what the phone apps are sent (a helper did this piece; I checked it and looked at the pages): a month's
amounts are in the month's money, her offer and an invitation in the offer's, a member's own price in the money
of their current month (else of what they agreed to last), and a list of memberships writes each row in its
own. The writers take the money once where they serve one membership or one host's page (`memberSaid`,
`hostSaid`), and an email is written with its month's money when it is queued (`emails.ts`). The limits (lowest
member price, dearest month) are the same numbers in every money. Two labels are new, for a host whose price is
not in US dollars: "Member price per 15 minutes" with and without "(your regular price is A$40.00; it cannot be
more)", where the US-dollar label says "in US dollars". Her "about A$19.27 less for you" figure goes by the fee
list of her country for her money (`membership/host-page.ts`). An installed phone app that is older than this
still writes "$" in one line ("Members pay … a month"): part 14 turns such a copy away before the opening.

Still with a plain "$", on purpose: a staff note inside a money step (`months.ts`), the bank evidence for a
disputed month (`disputes/proof.ts`, part 10), Insights' "a month" (`posts/results.ts`, part 12), and the other
amounts of `booking/emails.ts` (part 14).

Looked at in a browser, with a test host in Australian dollars and one member: her Hosting page ("Members pay
A$80.00 a month for 1 hour (A$20.00 per 15 minutes). Your regular price for 1 hour is A$160.00."), the page
that says what a change does ("Together they will pay A$20.00 less a month. After our fee that is about A$19.27
less for you."), the two refusals with a limit ("at least A$1.00 per 15 minutes"), and as the member: "My
membership" with its next payment and its receipt, her page and the Home row.

Checked for real (`scripts/own-currency-check.ts`, section 9, Stripe's test mode): Tom switches a membership on
at A$20.00 per 15 minutes; Mia is invited, joins and pays A$80.00 with an Australian card; the hold and the
charge are in Australian dollars with Tom's account as the seller and the card kept; the fee is A$3.22 (3.65%
and 30 cents), Stripe's own part A$1.62 with no exchange, so Connect keeps its 2%, A$1.60; the month's own
payment and the books are in Australian dollars; Mia books 30 minutes with member time, and the booking, the
call and its payment are in Australian dollars; at the month's end the next A$80.00 is held on the kept card
with nobody there, in Tom's name and on the same fee list.

*Astra's check of part 7 (ready with changes; no change found for a US-dollar membership, and no month, booking,
call or payment of a membership that misses its money).* Taken: the mark a host confirms a change of her
membership with now holds the money (she could preview in one money, change the money of her price in another
tab, and save); a member's booking email and the email of a call paid partly with member time say their amounts
in the booking's money; the founder's note about a month Stripe took a wrong amount for; and in the real check
the exact lines of the books, where the month's money went, the kept card and the seller of the renewal, and a
clean-up that lets every hold go and looks at both switches. Not taken, because each belongs to a later part,
and written here so that none is missed:

- **Part 8:** a tip after a member's call in Australian dollars still starts and is charged in US dollars
  (`contributions/tip-start.ts`, `charge.ts`).
- **Part 9:** collecting still works out its charge with the US-dollar default (`payments/collect.ts`, three
  places): of A$76.78 it would take 25 cents, not 0.25% plus 25 cents.
- **Part 10:** a member's pay-back that Stripe refuses for good is written on "Owed by hand" and into the
  founder's email with no money, so as US dollars (`disputes/takeback.ts`, `tellFoundersRefundStopped`;
  `disputes/owed-by-hand.ts`, where every writer must say the money); the email about member time given back
  (`refunds/emails.ts`); the refund boxes that say "US dollars" (`call-page/refund-words.ts`,
  `home/refund-words.ts`, `admin/payments/page.tsx`); the bank evidence and the limit that decides a dispute
  (`disputes/proof.ts`, `rules.ts`).
- **Part 11** (a host whose money changes with a move; simplest if the move itself ends what cannot go on, in
  one step, so that the guards below are never the only thing in the way): a member who resumes keeps their own
  price after several kinds of pause, also the new one for the money (`rules.ts`, `resumeTerms`, `join.ts`); a
  lowered member price is only kept from crossing two moneys on the first save after the move (`offers.ts`:
  compare each member's agreed money, not the old offer's); more time can still be offered, a stop undone and a
  renewal promised in a reminder across two moneys (`host-page.ts`, `ending.ts`,
  `notifications/membership-reminders.ts`), and an old month's price holds down her new regular price
  (`room.ts`, `memberPriceFloor`); a move today leaves her price and her offer in the old money, and the next
  renewal then finds no fee list and stops the whole closing step (`profiles/move.ts`, `country-change.ts`,
  `close.ts`); minutes by card on an old member's call (`extend/extend.ts`).
- **Part 12:** Insights adds member prices of two moneys and writes "$" (`posts/results.ts`).
- **Before the opening (part 14):** the first booking of a membership whose money is still only held (the
  "paying" step of `membership/book.ts`) is not in the real check in Australian dollars.

**Part 8. Sam's tip.** `contributions/charge.ts` asks for `usd`: it uses the tip's currency, which is the
currency of the call. `tips.ts`, `tip-start.ts`, `tip-rules.ts`: the suggested amounts and the least tip in the
host's currency (decision 8). Decision 12: today the summary before the card step says what the host receives
and is what the customer agrees to (`tip-start.ts`); for every tip, in US dollars too, that line moves to
the card step, where the card is known, and what is agreed to is the amount shown there. The piece for
US-dollar tips needs nothing else of this plan and can be built by itself, before the rest. The line of
decision 12 stands there for every host (`tip-terms-words.ts`: today "A payment fee of {fee} comes out of it,
and {host} receives {reaches}." and "{app} keeps nothing of your tip.", the second only for hosts outside the
six countries; with the exact fee it is true for all, and the other sentence for the six goes). The same line
is in the apps, and the host's own page says the fee the same way. A saved card's
country is known at once. For a card typed there, to be tried before building: Stripe tells the card's country
once the card is entered and before the last press. If the card is changed, the line follows it. The $1,000
waiting rule (`rules.ts`, `countPair`) counts each currency by itself, with A$1,000.00 as the line for
Australian dollars. It exists so that a large amount cannot be split: so when one customer has given one host
money in two currencies inside the same 30 days (only possible after a move), the line counts as crossed.
Cents of two currencies are never added, and no rate is needed. Projects stay as they are: they are
closed to hosts in the six countries today (`contributions/start.ts`), so no project is in another currency.

*Part 8 as built (27 December 2026).* A tip is in the money of its call, written once and copied down: the
call's money is read when the tip starts (`contributions/tip-start.ts`), and the tip, what the customer agreed
to, its payment, the host's share under it and every line of the books carry it (`charge.ts`, `writeDownPayment`
and `applyTaken`). Stripe is asked in that money. The suggested amounts and the limits are the same numbers in
it (A$2 to A$500, the box before A$100.00).

The fee goes by the card (decision 12) for every tip in a host's own money, from the start. A tip in US dollars
keeps its one rate for every card until a new switch of the founder's is opened (`site_switches.tip_card_fee`,
born off, no settings screen): it belongs to the opening (part 14), together with the changed Payment Terms and
Host Agreement, because it changes what a US host receives of a tip paid with a card from abroad. One function
decides which it is (`tips.ts`, `tipTermsOfHost`), and whether a payment's fee follows the card is read from
the terms written on it (`termsFollowCard`, `feeFollowsCard`): they name an extra for a card from elsewhere.
The extra of a card from the European Economic Area (Gibraltar) has its own column now
(`contribution_payments.fee_near_card_bps`, database step 0166).

What the customer sees. In the box on the call's page the words beside the button say "The card step shows the
payment processing fee and what Tom receives, before anything is paid." The summary page says "The payment
processing fee of your card comes out of it. The card step shows the fee and what Tom receives before you
confirm. Creator Blvd takes no fee." and names no amount for Tom; this wording has a version of its own
(`TIP_WORDING_BY_CARD`), so a page drawn with the other wording starts nothing. The card step takes two
presses. "Continue" has Stripe read the card as it was typed (a confirmation token: nothing is confirmed and
nothing is held) and asks the app what comes out for that very card
(`/api/contributions/[id]/card-fee`, `tip-card.ts`); the page then says, in the founder's words, "Tom receives
A$9.53. Creator Blvd takes no fee: the A$0.47 is the payment processing fee." and the button becomes "Hold
A$10.00". Every press reads the card afresh, and money is only held by a press that follows the line for that
very card: a card that was changed in between gets its own line first. When the hold is placed, what Tom
receives is written down to the cent (`recordIntent`), and from then on the tip's page, the call's page and
the two emails say that amount. When the money is taken, Stripe is told the fee of the card that paid
(`takePayment`), and the share is split by the same rule (`feeTermsOnCard`).

The 1,000 line (`rules.ts`, `waitFor`, and `countPair`) counts each money by itself with the same number, and
money in two moneys inside the 30 days counts as crossed; cents of two moneys are never added. The founder's
email names each sum in its money. The founder's and the support staff's pages, a person's list of tips, and
what a host reads after giving a tip back write a tip's amounts in its money.

The phone apps show nothing about a tip (a tip is given on the website), so nothing changed there.

Tried in a browser, as a customer of a test host with a price in Australian dollars: the box, the summary, the
card step with Stripe's Australian test card ("Tom receives A$9.53 … the A$0.47 …") and with its United States
test card (A$9.35 and A$0.65), the hold, the tip's page, the call's page, the list on the Account page, and
cancelling. That try found three faults the tests could not, all corrected: the card form never appeared
(Stripe's browser library no longer takes `paymentMethodTypes`; it is `allowedPaymentMethodTypes`); the last
press was refused, because a form that is drawn before the payment is confirmed must name the host's account
as the seller, as the payment does (`secretToPay` now hands it over); and after the card was changed the old
line could stay, since Stripe's form does not always say that something changed.

Checked for real (`scripts/own-currency-check.ts`, section 10, Stripe's test mode): after a call in Australian
dollars Sam gives A$10.00 with an Australian card: Stripe says the card is from Australia before the last
press, the line reads A$9.53 and A$0.47, the hold, the taking, Tom's share and the books are in Australian
dollars in Tom's name, and Stripe's own part is that same A$0.47 with no exchange, so nothing of the tip stays
with Connect and Connect pays nothing towards it. Mia does the same with a card from the United States: A$9.35
and A$0.65 (3.5% and 30 cents). A tip in US dollars keeps one rate while the switch is closed, a page with the
other wording starts nothing, and a tip under A$2 is refused in Tom's money. The tips' own check through the
real pages (`scripts/tip-check.ts`, US dollars) passes unchanged.

Still to come, named here so that none is missed: giving a tip back, the refusal "only … is left", and the
staff note of a refund that failed write no money yet (`contributions/refund.ts`, `recover.ts`: part 10); what
Tom reads on his earnings about a tip (part 9); and the opening of `tip_card_fee` with the agreements (part 14).

*Astra's check of part 8 (ready with changes).* Taken:

- The card step's fee line is no longer given once the card step's time has run out (the fee's address asks what
  "Continue to the card step" asks, `canPay`): a tab left open no longer leads to a hold that is only let go again.
- What reaches the host is shown as known only once a hold was ACCEPTED (`tipShareKnown`, by `holdExpiresAt`). A
  hold that was refused wrote the bank's time and nothing else, so the customer's tip page and the staff list
  showed the amount from before the card was known.
- Tom's call was in Australian dollars and he has moved to London since: looking up a fee for that pair stopped
  the whole results page. Now no tip is offered for such a call (`canBePaidIn`, part of `hostCanReceive`), the
  summary page does not look the fee up for a tip that cannot be given, and a summary that is sent is refused as
  every tip that cannot be given. Part 11 settles what a move does.
- The founder's email about the 30-day line names no money in its subject when the money is not US dollars
  alone; the staff list says "the 1,000 line" for another money; the staff note about a taking of another amount
  than asked writes both amounts in the payment's money.
- The check script also reads the customer's charge in the books (A$10.00, in Australian dollars), and one
  payment Stripe cannot be asked about no longer stops its clean-up.

Not taken, each with its reason:

- Keeping the fee that was shown and refusing a hold with another one. Both figures are Stripe's own word about
  the same card (the token made of the card, then the charge on it), the customer pays the same A$10.00 either
  way, and what is written and paid follows the charge. A customer who places a hold without the card form has
  left the line out by his own doing.
- (A page read in the very moment a hold is accepted: first left, then closed with CodeRabbit's comment below.)
- The payment is still made with the home card's fee on it and gets the card's own fee when it is taken: every
  taking of the app sets it, and the app's recovery keeps it.
- The two presses of the card form with a change of card in between are not in the check script: they were tried
  in a browser (above).

*CodeRabbit on part 8 (pull request 737): three comments, all taken.*

- The fee's address asks once more, after Stripe has answered, whether the payment can still be paid.
- What reaches the host is read from the tip's payment alone (`tipReachesHost`): the customer's tip page, the
  call's page and the staff list no longer pair the amount from before the card with a hold that was accepted
  between two readings. (Astra's point of the same kind was first left; with this it is closed.)
- Whether a tip can be given in the call's money and what its fee is are judged by one look at where the host is
  (`tipTermsOfHost` gives nothing for a money her country cannot be paid in), so a move between two looks cannot
  stop the page.

Named by CodeRabbit and left where the plan already has them: the staff note and "Owed by hand" for a tip's
refund that failed, and the refund refusals that write no money (part 10). One more for the day of opening
(part 14): a taking that an older copy of the helper picks up again would use the fee that was first put on the
payment, so the helper is brought to the new code before the switch for Australian dollars is opened.

**Part 9. What arrived, and what Tom collects.** `payments/host-side.ts` already records what arrived also
when there was no exchange (the rate is then empty). `own-money.ts`, `collect-place.ts`, `collect-preview.ts`,
`collect.ts`, `own-account-collect.ts`: the collection charge of decision 9 taken directly, one currency for one
collection, and the preview, the press and the books agree. Tom's earnings page says "A$76.78", with no second
amount in brackets.

*Part 9 as built (27 December 2026).* A collection is in one money. The place a share is collected from is the
account and, for another money than US dollars, the money too (`collect-place.ts`, `placeKeyOf`: "acct_…|aud";
`accountOfPlaceKey` gives the account back). So earnings in Australian dollars and earnings in US dollars that
sit in one Stripe account are two collections, and US-dollar places are exactly what they were.

The charge is decision 9's: 0.25% of what is collected, rounded up to a whole cent, and 25 cents, counted in the
money of the shares (`collect.ts`, `moneyOfShares`; `pricing.ts`, `collectionChargeOf`). Of A$264.00 it is
A$0.91, and A$263.09 is paid to the bank. It is taken out of Tom's Stripe account in Australian dollars, with no
exchange (`own-account-collect.ts`, `chargeInOwnMoney`). Where the largest share is smaller than the charge,
the next largest carries the rest: each such share has its own taking at Stripe, with its own key, and a
collection that stopped half way takes only what is still missing when it is picked up again. When what is
ready is not more than the charge, nothing is collected, and the box says "That is not more than the collection
charge, so there is nothing to collect yet." (US dollars keep "25 cents or less is ready…").

What Tom reads (`host/earnings.tsx`, `earnings-lines.ts`, `earnings-box-words.ts`; the phone apps are sent the
same sentences by `app-door/earnings.ts`, their own code did not change):

- "Ready to collect: A$264.00 (from 2 calls)": one amount, with no second amount in brackets (`own-money.ts`,
  `shareText` and `sharesText`; shares in two moneys are added up each by itself and joined with " + ").
- Beside the button, the exact amount before he confirms: "A$264.00, less the A$0.91 collection charge: A$263.09
  will be paid to your bank from your own Stripe account." It is exact because nothing is exchanged; the
  US-dollar sentence for an own account keeps its "about".
- After it: "A$263.09 paid to your bank from your own Stripe account, after the A$0.91 collection charge."
- Among the rules: "The customer pays in your own money, and it is kept in your own Stripe account until you
  collect. Stripe does not keep money there for more than 90 days: once earnings have waited there for 75 days,
  we have what is ready paid to your bank ourselves, less the usual collection charge." It stands for a host
  whose price is in her own money; the paragraph about the exchange stays for every other host of the six.

The helper's email after a collection it started and the notice after a founder's last collection of a closed
account write their amounts in the collection's money.

Checked: unit tests; the real check (`scripts/own-currency-check.ts`, section 11) in Stripe's test mode: two
calls paid in Australian dollars, what arrived written down with no rate, the preview, the press, A$0.91 taken
from Tom's account, one payment of A$263.09 to his bank, the books in Australian dollars, the sentence
afterwards, and the same press twice (the second time with its number in capitals) pays once. The older checks
that collect were run again (`host-way-call-check.ts`, `host-way-member-check.ts`, `abroad-check.ts`,
`app-earnings-check.ts`). The earnings box was read in a browser with pretended earnings of the test host.

Not built in part 9, and why:

- Earnings in two moneys in ONE account (Tom changed his price's money, or moved: part 11) are shown as two
  amounts and collected with two presses, but the sentence above them is still the one for a host who changed
  her country. Nobody can get there before part 11, which writes that sentence.
- The page and the email before an account is deleted still add cents of different moneys
  (`earnings-shown.ts`, `totalsOf`), and write "$" and "25 cents" for Australian dollars too
  (`profiles/delete-words.ts`, `delete-lines.ts`): part 12.
- The reminder emails about uncollected earnings and the send to a silent host read only what Connect holds,
  which is always US dollars; the wording of every email is part 14.
- A collection charge for a US-dollar price of a host of the six stays 25 US cents (decision 9's point for the
  founder is unchanged).

*Astra's check of part 9 (gpt-6.3-astra, effort high; "not ready", eight points).* Taken:

- A collection whose refusal was interrupted (the last look said no, one share was marked, the helper died) is
  now refused to its end with the same words (`own-account-collect.ts`, `refusedBefore`). Before, the shares that
  were not yet marked would have been paid later without the charge a marked share carried. This gap was older
  than part 9; with a charge spread over several shares it got wider.
- A share in the host's own money with less left in her Stripe account than its part of the charge (the books
  can be ahead of the account after a refund that was given and then failed): the collection is refused before
  anything moves (`tooShort`, the reason "short_share"), because Connect pays none of this charge (decision 9).
  A US-dollar share keeps its old way exactly, also where nothing is left of it: the run stops there, as it did
  when Stripe refused a charge of zero.
- A collection's number sent in capital letters is the same collection: it is made small at the door
  (`collect.ts`, `collectEarnings`). Before, a helper that picked such a collection up again would not have
  found the charge it had taken at Stripe, and would have taken it twice. Older than part 9.
- In one money the sentence after a collection says the charge that was really taken, as written on the
  collection, also while a share still waits to be marked (`viewOfCollection`).
- `sharesText` no longer copies its lists.

Not taken, and why:

- *The amounts can change between the page and the press*, and *money missing in the account after a
  take-back*: not taken at first, taken after CodeRabbit raised both too (below).
- *A move to another country with a price in the old money* stops the earnings page (no fee list for the
  pair). Part 11 makes him type a US-dollar price before the move; until then no host has another money.
- *The page before an account is deleted* writes "$" and "25 cents" for a host with Australian dollars, also
  with one money alone: part 12 (the list above now says so).

*CodeRabbit on part 9 (two comments, both taken; Astra had raised the same two).*

- *The figures he confirmed are the figures that are taken.* Tom reads "A$100.00, less the A$0.50 collection
  charge". A second A$100.00 becomes ready before he presses. His press now takes nothing and says "What is
  ready has changed since this page was opened. Please look at the new amounts and press again." The button
  carries the two figures it showed (`seenOf`, a hidden field on the website, `collect.seen` for the phone
  apps), and the press compares them with the locked shares (`CollectionInput.seen`, refusal `changed`). Only
  for another money than US dollars: there the charge is the same 25 cents whatever is ready, and a press
  takes what is ready, as always. A phone app from before sends no figures and is taken as before. The
  helper's send and the founder's final collection send none either. The founder asked for "the exact amount
  before he confirms a collection" (decision 9); the sentence of the refusal is mine.
- *Money missing in his Stripe account after a take-back.* The press fills it first out of the earnings, so
  his bank is paid less than "ready less the charge". The earnings page now looks at his account as the press
  does (`lookAtOwnAccount`, in `collect-preview.ts`), takes the missing amount off what it says his bank is
  paid, and adds: "A further A$20.00 of these earnings covers money that was taken back from your Stripe
  account." Only for payments in his own money, where the page says exact amounts. If Stripe cannot be
  asked, the page says the sentence without it, and the sentence afterwards still says what was really paid.
  The wording is mine.

Checked: a unit test for the two sentences; the real check presses once with the figures of an older page
(refused, nothing collected) and then with the figures shown (paid). The missing-money sentence has no real
check of its own: making money go missing in a test account needs a take-back, which part 10's check does.

CodeRabbit's notes that change no code here:

- A collection whose charge is carried by several shares, picked up by a helper that still runs the code
  from before part 9, would take only one share's part of the charge. **Before the switch is opened (part
  14), the helper must run the new code.** (The same holds for part 8's tips.)
- A take-back that empties a share between two of a collection's reversals stops that collection, and a
  person must look (`own-account-collect.ts` throws there on purpose). It cannot happen while the switch is
  off.
- The founder's final collection for a closed host takes one money at a time, so a closed host with two
  moneys needs two presses: parts 11 and 12 look at that page.

**Part 10. Refunds, bank disputes, money owed.** `refunds/`, `payments/actions.ts`, `disputes/record.ts`,
`takeback.ts`, `owed-by-hand.ts`: every amount in the currency of its payment, also in the founder's and the
support staff's fields. A bank's figure in another currency than the charge is left for a person. The limits in
US dollars for fighting a dispute are not applied to Australian cents.

*Part 10 as built (28 December 2026).* Tom is in Sydney and his price is in Australian dollars. Sam paid
A$140.00 for a call; Tom's share is A$134.59.

- **Every amount in its payment's money.** The refund box on the call's page (legends, the field for a partial
  refund, the red line, "Refund to the customer (Australian dollars, up to A$140.00)"), the refund emails, the
  answer the host or the founder reads after a refund, the staff's refund page and payments page, the person
  page, the projects page, the staff record of each refund, the notes to the founders. For Australian dollars
  the typed fields say "Australian dollars"; for US dollars every sentence is to the letter what it was.
- **Disputes.** The dispute page, the emails, the proof sent to the bank and the phone apps write the bank's
  amount in the dispute's own money, as Stripe gives it.
- **Take-backs.** A take-back is in its payment's money: the notice, the page, the founder's forms ("in
  Australian dollars"), the emails. For a payment in Tom's own money there is no second amount and no "about":
  "A$131.09", once (`ownBeside`). What is asked of Stripe is exactly the cents owed (`ownAmountToTake` with
  `sameMoney`), never a rule of three, and never more than is left of that payment in his account.
- **Owed by hand.** Every line is written with its money (`writeOwedByHand` cannot be called without one), and
  the founder's list and emails show it: an A$80.00 line never reads as $80.00.
- **A refund before Tom collected** is as for every host of the six: Stripe gives Sam the money back and takes
  Tom's part out of his own Stripe account; the part of the fee Connect no longer keeps goes back to Tom. All
  in Australian dollars, with nothing exchanged.
- **A refund after Tom collected** stays as it is today for every host: only a master gives it, Connect pays
  Sam alone, and Tom gets the notice and the 14 days before what his bank got for that call is taken back out
  of his Stripe account. (The second try showed that Stripe could also take it from his empty account at
  once, leaving it below zero. Not chosen: he would get no notice and no chance to object, which the Host
  Agreement promises, and one rule for all hosts is simpler.) My choice.
- **The support staff's limit** is the same number in the payment's own money: 100.00 Australian dollars of a
  payment in Australian dollars (`admin/levels.ts`). The founder's number was 100 US dollars; A$100.00 is
  about US$66, so the limit is a little tighter there, never looser. My choice, for the founder to change.
- **A compliance dispute in another money than US dollars is never fought by the app**, whatever its amount
  (`disputes/rules.ts`, `planFor`): the founder's line is an amount of US dollars, and fighting costs Stripe's
  500 US dollars. The founder reads "It is not in US dollars, and the app fights these only in US dollars"
  and can still fight it in Stripe himself. My choice.
- **A bank's figure in another currency than the charge is left for a person.** When Stripe gives a lost
  dispute's amount in another currency than the payment's, the app works out no take-back and takes nothing
  (`bankInOtherMoney`, in both places where a lost dispute becomes a take-back). The founders get one email
  about that dispute, with both amounts. This is one new email, to the founders only.

Checked: unit tests for every new sentence and rule; the real check (`scripts/own-currency-check.ts`, section
12) in Stripe's test mode: a refund of A$10.00 before collecting (Sam's money back in Australian dollars, Tom's
part out of his account, the fee back to the cent, his answer and Sam's email in A$); a whole refund after
collecting (Connect alone, the notice "A$131.09" once, after the 14 days exactly A$131.09 taken back in
Australian dollars); and the earnings page before his next collection, which takes the missing A$131.09 off
what his bank is paid and says so (the check part 9's second review point still lacked). The older checks for these flows were run again: `app-refunds-check.ts`, `disputes-check.ts`, `dispute-answers-check.ts`, `dispute-takeback-check.ts`, `app-disputes-check.ts`, `owed-check.ts`, `app-owed-check.ts`, `pay-back-by-hand-check.ts`, `host-way-call-check.ts`, `tip-check.ts`, and on a copy of the usual US test database `refunds-check.ts` and `admin-levels-check.ts`. (`dispute-answers-check.ts` had fallen behind plans 133 and 134 in one count of its own, and was brought up to date.)

Not built in part 10, and why:

- **Stripe's dispute fee is not read or booked**, in no currency. The second try showed A$22.73 for a lost
  A$40.00 dispute (Stripe's US$15.00 at its own rate). The books have never had a line for it; that is a
  change to the books for every dispute, not a currency change. For part 12 (totals) or a plan of its own.
- **A lost dispute in Tom's money was not run against Stripe** in this part's check (the older
  `dispute-takeback-check.ts` runs it in US dollars; the code path is the same, with the exact-cents rule
  covered by unit tests and by the refund take-back above). The second try did run one by hand.
- **The typed fields assume two decimal places** (12.50). Right for Australian dollars; a money without cents
  would need its own handling, and none is offered.
- **The field labels know two moneys**, US dollars and Australian dollars. Any other money would read "US
  dollars" in the refund box; none is offered (decision 2), and the staff pages name any money by its code.
- **The sentence a HOST reads about a compliance dispute** ("does not fight one of this size by itself") is
  unchanged; for a dispute in Australian dollars the true reason is the currency. Rare, and translated in 24
  languages: part 14 (wording).
- **The founder's totals across hosts** on the payments page still add cents of different moneys: part 12.
- **A refund's `refunds` row has no currency column**: its money is its payment's, read where it is shown.

*Astra's check of part 10 (gpt-6.3-astra, effort high; "not ready", eight points).* Taken:

- *A take-back written down as taken in full when less could be asked of Stripe* (point 1). Tom's share is
  A$37.50, but only A$22.50 of it is in his account (a refund that failed after it had gone through restores
  the books; its money is on "Owed by hand"). Before he collected, a lost dispute now writes down A$22.50 as
  taken, which is what Stripe is asked for. After he collected, a notice for more than is left in his account
  is not taken by itself; a person looks. Only for payments in the host's own money, where both sides count
  the same cents.
- *A dispute in another currency than its charge kept every collection of that host waiting, for ever* (point
  3). The stop wrote nothing, so the helper found the dispute again on every pass, and a collection from the
  host's own account waits for a lost dispute that has no row. Now the stop writes the row "nothing is owed"
  with the bank's figure kept on it (`leaveOtherMoneyToAPerson`), and the founders' one email goes out in the
  same step and says "takes nothing, now or later". The host's collections go on; the amount is settled by hand.
- *The real check* (points 6, 7, 8): it now proves that the take-back's day is at least 14 days after the
  notice was DELIVERED and that nothing is taken a minute before; it reads the refund's own email by its key
  (not Sam's tip email, which also says A$10.00); and it asks for exactly one line of A$131.09 in the books,
  nothing left of that payment in his account, and exactly A$131.09 missing before the next collection.

Not taken, and why:

- *A take-back that the old code wrote from a bank's figure in another currency is still taken* (point 2).
  There is no such row: the app has had no real dispute, and Stripe gives a dispute's amount in the charge's
  currency as a rule. The stop is for the rare other case, from now on.
- *The page about a customer subtracts a lost dispute's cents from what he paid without looking at the
  currency* (point 4; `people/paid.ts`). Part 12 rewrites that total by currency, and takes this with it.
- *A host whose lost dispute is in another currency still reads that the app will send a notice and take the
  money after 14 days* (point 5; five sentences, translated). A person settles such a dispute by hand and
  writes to the host. Part 14 (wording), with the sentence about a compliance dispute.
- *A take-back of a part, with unequal amounts in the books and the account, run against Stripe* (the rest of
  point 8): the unit tests hold the exact-cents rule against the old rule of three with such amounts.

*CodeRabbit on part 10 (three comments, all taken).*

- *A notice for more than is left in the host's own account was refused on every pass, and nobody was told.*
  The stop now sits where "no room on the transfer" is judged (`takeOne`): for a payment in the host's own
  money the room is never more than is left of it in his Stripe account. The founders get the "no room" email
  that exists, once, and settle it on the take-back's page. (The same stop inside the taking stays as a
  second guard.)
- *The row of a dispute in another currency could be cleared* when a refund of the same payment failed later
  (`freeSetAside` clears rows that say "nothing is owed"), and the dispute would be found again. That row is
  now kept.
- *The real check left an email behind* in a database that has a founder: the take-back's emails are now
  removed with the take-back.

CodeRabbit's two notes that change no code: a dispute in another currency is recorded as "nothing is owed"
and not as work waiting for a person (true: the founders' email is the only reminder; a list of such disputes
is not built, since none is expected); and a lost dispute taken at once, interrupted between Stripe's answer
and the books, then followed by a refund that fails late, could write down another amount than Stripe took
(three rare things at once, only with payments in a host's own money; noted for part 14's day of opening).

**Part 11. Tom moves from Sydney to London** (plan 83; `profiles/move.ts`, `country-change.ts`). London has
only US dollars today. Before the switch he types his US dollar price. A booked Australian-dollar call finishes
in Australian dollars through his old account, and so does a request that is still waiting. Mia keeps the month
she paid for; her next month is not charged until she has agreed to the new price. **This changes plan 83,**
which says his memberships "go on unchanged" after a move: that stays true only while the currency stays the
same. One case to settle when this part is built: Tom may have a waiting request before he has any payout
account (plan 176) and then change his country. There is no Australian account to finish it through, so such a
request ends the way a request ends today when it cannot be kept, and the customer can ask again at the new
price.

*Part 11 as built (28 December 2026).* One rule: **the money of a host's price is always one her country can
be paid in.** Every step that writes a host's country keeps it true (`profiles/price-currency.ts`, `moneyAfter`
and `priceAfterMove`). Tom is in Sydney, his price is A$80.00, and Mia is a member at A$20.00.

- **Tom types his price in US dollars with the move.** In the two small country forms on Hosting, and in the
  apps' country card, one field appears under the country list as soon as he picks a country that cannot be
  paid in the money of his price: "Price per 15 minutes, in US dollars (at least $1)", the label the profile
  form has. No bar, no sentence. Without a price the change is refused before anything is written: "Enter your
  price in US dollars." (the one new sentence). A price outside the limits gets the profile form's sentences.
  A host whose price is in US dollars is asked nothing and moves as she always did.
- **The switch writes everything in one step.** With a payout account (a move) the price is kept on the move
  (`host_moves.price_per_15_cents`, database step 0167) and nothing about Tom changes until the app switches
  him (`finishMove`, also from the hourly helper). In the step that writes his country: his price, its money
  (US dollars), and his own top price from the founder taken away (it was an amount in Australian dollars).
  A change at once (a host with no payout account, or the wrong pick of plan 83, part 1) writes the same with
  the country. A move that is cancelled drops the price with its row.
- **His membership is switched off in that same step** (`switchOffForMoneyChange`, the very steps of his own
  "switch off"): open invitations are taken back, a joining at its card step is undone, Mia keeps the month
  she paid for and can book with its time, and no next month is charged. She gets the email that exists
  ("Tom has switched the membership off. Nothing changes until ...") without its second sentence about
  keeping the membership. Tom saves a member price in US dollars on the form that exists, and Mia comes back
  with "Resume membership", agreeing to the new price. **This changes plan 83** (noted there).
- **What was promised before stays in its money.** A booked A$ call was always charged through the account
  Tom left. Now a request that still waits for his answer is too: his yes from London writes the payment for
  the place the money was agreed for (the country, the account and the fee terms of his Australian account,
  from one line of his moves; `payments/hold.ts`, `paymentTermsOfCall`). The same for minutes by card on a
  member's A$ call. A host who never had a payout account (plan 176) has no place for that money: her waiting
  A$ requests end with the change, the customer reads the existing "the host is no longer available" and can
  ask again at the new price. Should such a request ever be answered after all, the yes ends it the same way.
- **A member's price is never compared with a member price in another money.** Mia's A$20.00 is never
  "above" Tom's new member price of US$15.00: she is not lowered (on his first save or any later one), "Keep
  my membership" and offers of more or less time are refused in the sentences that exist, no "next payment"
  reminder is sent, the month's end pauses her as when a membership is off, and resuming is joining anew at
  Tom's price and time of that day (her page and the pause email say the "joining again" sentence, not "at
  the price you had"). Her A$ month does not hold Tom's new US-dollar price up.
- **Nothing stops any more.** His Hosting page, earnings box, both app screens and the page about a change of
  member price read the fee list of his country and his price's money; that pair is now always a valid one.

My own choices in part 11 (not the founder's words): the price is asked in the country forms and not on a
screen of its own; the membership is switched off by the move and members agree afresh (no price is turned
into another money, and nobody is charged a price they did not agree to); the member's email is the existing
one, one sentence shorter, and Tom gets no email about it (as few emails as possible; his Hosting page says
"Your membership is switched off."); a waiting request is kept when there is an account to finish it through
and ended when there is none; Australian dollars are not offered at a move INTO Australia (a host with a
US-dollar price keeps it, because everything she has promised is in US dollars; she can choose Australian
dollars herself afterwards where the founder's switch allows).

Not built in part 11, and why:

- *Tom is not told before the move that it switches his membership off.* The form has no room for it under
  the founder's rule of no explaining text. To tell the founder: one line in the move's "are you sure" words
  would do it.
- *A staff button for such a change.* The founder's staff cannot change a host's country today either.
- *Two older emails still say "at the price you had"* to a member whose price is in another money: the email
  when a host's account is paused, and "you can resume". No sentence that exists fits; they are worded in
  part 14 with the other emails. The page and the pause email of the move itself are right.
- *The sentence above earnings in two moneys in one account* (noted in part 9). A move never puts two moneys
  into one account (Australian dollars stay in the Australian account, US dollars go to the new one), so the
  move needs no new sentence. It stays open for a host in Australia who changes her price's money herself:
  part 14.
- *The founder's final collection of one host in two moneys with one press* (noted in part 9): looked at in
  part 12 and not built; the reason is there.
- *Translations of "Enter your price in US dollars."* wait for the founder's "translate", as every new
  sentence does.
- *A move that was started before this part is online and needs a price* has none on its row: it is not
  switched and waits (she cancels it and starts again). No host has a price in another money yet, so there is
  no such move.
- *Two sentences on a member's page* still say that "Keep my membership" comes back once the membership is on
  again, also to a member whose price is in another money (for whom it is refused). With the two emails: part 14.

*The real check of part 11* (section 13 of `scripts/own-currency-check.ts`, 54 checks against a real database
and Stripe's test mode, passed twice in a row): the refusals word for word with nothing written; the price kept
on the move and nothing changed until the switch; the switch in one step with the membership off and the
member's email; Tom's yes from London to a request in Australian dollars held and charged at Stripe on his
Australian account (A$140.00, fee A$5.41, his share A$134.59); the member never lowered, refused "Keep my
membership", paused at the month's end and resumed at US$15.00 under a new agreement, with US$90.00 held;
a host without a payout account changed at once and her waiting request ended; a host with a US-dollar price
asked nothing, also when moving into Australia. Not checked there: Stripe's own form of a move (a prepared
test account stands in for it), the Hosting page as a browser draws it (looked at by hand: the price field
appears under the country list), and a resumed month being taken (it is held).

*Astra's check of part 11 (gpt-6.3-astra, high; 28 December 2026): "not ready, 11 findings". Seven taken, four not.*

Taken:

- *A press to collect one money could send the other* (point 3). After a move Tom can have Australian dollars
  ready in the account he left and US dollars in the new one. The figures his page showed now carry their
  money (`seenOf`), and a press beside one money never takes the other: he reads the new amounts first.
- *The phone app kept the old number in the price field* after a change of country wrote a new price (point
  5): "40" would have been saved as US$40.00 with his next save. The field now starts from the price on file
  when the money of the saved price changed (`priceKeptOf`).
- *A request still at its card step* when the host changed country (point 6) was sent to her afterwards in
  the old money. It now ends at the card step ("the host can no longer be booked") when its money is not the
  money of her price any more.
- *A move could become one that never finishes* (point 7): a host who starts a move with a US-dollar price
  and then chooses Australian dollars while Stripe checks her. The choice of a money is closed while a move
  is open (`priceCurrencyChoices`).
- *A second, wrong email to a member* (point 9): Tom offers a membership in US dollars after the move and
  switches it off before Mia's old month ends. Mia, whom the move already stopped, is left alone.
- *The unit test said more than it proved* (point 11): it now names section 13 of the real check, and asks
  for the refusal of its own (`NoPlaceForMoneyError`).
- Part of point 10 is in "Not built" above (two older emails), and the page's two sentences about "Keep my
  membership" for such a member join them there: part 14 words them.

Not taken, and why:

- *An old "Keep my membership" button after Mia resumed in US dollars and cancelled again* (point 1). By then
  she has agreed to the US-dollar price, and the button does what it always does: it takes back her own
  cancelling at the price she agreed to.
- *An older copy of the app that sends a price without its money* (point 2). True of every older copy and
  every host with a price in another money, with or without a move: part 14 turns those copies away
  (`app-door/gate.ts`) before the choice is opened.
- *A second move back to Australia sends new minutes by card to the newer Australian account* (point 4). That
  is her own account in the same country, with the same fee terms; nothing goes to a wrong place.
- *The founder's top-price form saved in the second in which a move switches* (point 8). The amount would be
  under everyone's ceiling in the new money, and the founder sees it on the next look.

*CodeRabbit on part 11 (three comments, all taken).*

- *The phone app's price field after a reading that failed.* The app now remembers the last answer that
  arrived, so the field still starts from the price on file when the reading in between failed.
- *The email to a member who is paused with an account, or because the host is paused for missed calls,*
  still said "at the price you had" to a member whose price is in another money. Both now end in the
  sentence that exists and is true for them: "When you resume, you get Tom's membership as it is then."
  (This takes one of the two older emails off the "Not built" list above; "you can resume" stays for part 14.)
- *The host's place was read twice* when a call's payment is written; a move saved between the two readings
  would have stopped the step with a plain fault. It is read once now (`paymentTermsAt`).

**Part 12. Totals.** Home, the calendar and Insights (`home/calendar.ts`, `earned-all-time.ts`,
`posts/results.ts`), the page about a customer (`people/paid.ts`), the year's summary
(`payments/statement.ts`), the founder's lists, and the same in the apps (`app-door/home.ts`, `insights.ts`,
`earnings.ts`): grouped by currency before adding (rule 4). Calls, people and minutes are still counted once.

*Part 12 as built (28 December 2026).* One rule, rule 4: **amounts are added up in each money by itself**.
Two small writers do it for every place: `sumByMoney(items, first?)` and `moneysText(sums, emptyIn?)` in
`src/lib/home/money.ts`. Where one amount stood, a person with two moneys reads both in the same sentence, and
nobody with US dollars alone reads, gets from the app's door or downloads anything else than before.

Tom moved from Sydney to London in August. In 2026 he earned A$120.00 before the move and $300.00 after it.

- **Home.** Over his calendar: "This week: 3 calls, $80.00 + A$40.00 earned, $80.00 scheduled", and
  "All time: $300.00 + A$120.00 earned". The phone app adds the week line itself, from each call's amount and
  its money.
- **Insights.** "$300.00 + A$120.00 earned", the same for each customer, "$200.00 + A$100.00 a month" from
  members, and a changed price each in the money it was in ("A$50.00 → A$60.00 for 30 minutes").
- **The page about a customer.** "Sam supported me with $300.00 + A$120.00 in total". Money given back, or
  lost in a dispute, is taken off only in the money of its own payment.
- **The year's summary.** One table for each money, under "USD" and "AUD"; the file has one part for each,
  under a line with those three letters. Each money's months add up to its own year. The box over the page and
  the file's first line no longer say "US dollars" when another money is in it.
- **Before an account is deleted.** "... $300.00 + A$120.00 ready and A$31.16 not ready yet ..." on the page.
  The email names no amounts (it never did); it takes the same wording about the collection charge.
- **The founder's pages.** "Earned and not yet collected ($300.00 + A$120.00)" and each host's row; on a
  person's page "Not collected: $300.00 + A$120.00".

*Fable's own choices in part 12 (to tell the founder; none is his decision).*

- **How two amounts are written:** "$300.00 + A$120.00", joined by " + ", the money of the host's price today
  first, with the plain "$" for US dollars as on every other screen. Rule 4's example above reads
  "US$100.00 · A$100.00"; the " + " was already on the earnings page (part 9), so one way is kept.
- **Insights' list of customers "by earned"** goes by the amount in the money of her price today first, then
  the other. No rate is used: an order is not worth an exchange.
- **The year's file for a host with Australian dollars alone** has the line "AUD" too, because a plain number
  in a file cannot say its money. On the page each amount says it ("A$130.00"), so there is no heading.
- **Two new sentences, English only** until the founder says "translate": the page and the email before an
  account is deleted name the collection charge without a figure ("less the usual collection charge for each
  send") for a host whose price is in another money or who was ever paid in one. "25 cents" is true in US
  dollars only. And two for the year's summary: "Each amount is in the currency shown with it." in the box,
  "Each part's amounts are in the currency named on the line above it." in the file.

*Not built in part 12, and why.*

- **The founder's final collection of a closed host's two moneys with one press** (promised for part 12 in
  part 11's notes). A collection is of one money, and a host is collected for once a day (part 9). The page
  shows both amounts; the second press is a day later. One press for both would need the once-a-day rule
  counted for each money, a change to the collecting rules for one very rare host. Not worth it now.
- **An older copy of the phone app** still adds the cents of two moneys in its week line, and shows no
  "All time" for a host with Australian dollars alone. Part 14 turns older copies away before the switch
  opens (`app-door/gate.ts`), and gives the new copy a version number of its own.
- **"Your earnings are counted in US dollars"** on the earnings page of a host who has both moneys: part 14,
  with the other sentences.
- **Stripe's fee for a lost dispute** in the books: still not written down (part 10's note). A plan of its own.
- **Translations of the four new sentences** wait for the founder's "translate".

*The real check of part 12* (section 14 of `scripts/own-currency-check.ts`, 44 checks against a real database
and Stripe's test mode, passed twice in a row). Tom, in London after his move, gets one real call of $40.00
from Zoe and Sam's month of $90.00, on top of his Australian dollars from before. Read from the code the pages
call, from the app's door and from real pages of the running site: the week line and "All time" (also added
by the phone's own code), Insights with "2 members · $90.00 + A$80.00 a month" and the order "Most earned",
the sentence about Zoe, Sam and Mia, the year's summary with its two tables and the file with its "USD" and
"AUD" parts, the page before deleting without "25 cents", and the founder's "Not collected". Ben, with US
dollars alone, reads one amount everywhere and downloads the old file to the byte. Not read as drawn pages:
Home, the delete page and the founder's pages (their numbers are checked through the code they call). Nine
older checks were run again and pass (`home-check`, `post-results-check`, `statement-check`,
`call-notes-check`, `app-people-check`, `app-delete-check`, `app-earnings-check`, `waiting-earnings-check`);
`app-home-check` fails one line about the app's address on this computer, as before part 12.

*Astra's check of part 12 (gpt-6.3-astra, high; 28 December 2026): "not ready, 9 findings". Five taken, two
are part 14's, one is the real check, one not taken.*

- *Taken.* The year's summary said "All amounts are in US dollars" over Australian amounts (point 2): two new
  sentences. A call that ended and is not charged yet becomes a share after the account is deleted (point 4):
  the wording without a figure goes by whether she was ever paid in another money (`everPaidInOtherMoney`),
  not by the shares of the moment. The earnings page wrote the two moneys in the order they came (point 6):
  now the money of her price first, as everywhere. "Nothing ready" on the founder's list took its money from
  whichever row came first (point 7). The Home page sent one more word to the browser for a US-dollar host
  (point 8): left out again.
- *Part 14's.* Older app copies (point 1) and "counted in US dollars" on the earnings page (point 5).
- *The real check's.* The questions to the database had no test with two moneys (point 9): section 14 of
  `scripts/own-currency-check.ts` asks them of a real database.
- *Not taken.* One press for a closed host's two moneys (point 3), for the reason above.

**Part 13. The rough figure.** One list of rates a day, fetched by the helper (`worker/`) and kept on the
server. The customer's country is the guess the app already makes for the host
form (`profiles/country-guess.ts`: the time zone of his device, then the country of his connection; no location
permission). That guess knows only the 39 countries today: it learns the other countries, and each country's
currency (decision 13). A customer whose currency the list does not have sees US dollars. Shown beside the price
on the host's page
and at the booking step, rounded to a whole unit, left out when the two currencies are the same (rule 8). The
apps get the finished words from the server.

*Part 13 as built (28 December 2026).* Sam, in the United States, opens Tom's page: each length reads
"A$80.00 (about US$52)", and the booking step "A$80.00 for 30 minutes (about US$52)". A customer in London
reads "(about £41)". Mia, in Australia, reads the price alone. Nothing of it is charged, written into the books,
or shown on the card step, a receipt or a refund.

- **The rates.** Once a day the helper asks the European Central Bank for its file of reference rates (free,
  no account) and keeps the day's list in one new table (`exchange_rates`, database step 0168). A file that
  looks wrong (no US dollar in it, fewer than 20 currencies, a rate that moved by more than a quarter since
  the last list) is not believed, and the last list stays.
- **Whose money the reader has.** The country of the time zone he saved, then the country his connection
  comes from (the guess the host form already makes; no location permission). One list gives each country's
  currency (`src/lib/rates/reader-currency.ts`).
- **The figure** is rounded to a whole unit, never 0, and written with the mark of its money: "US$52",
  "A$77", "£41", "¥8,098".
- **Where it stands:** behind each length's price on a host's page and behind the price at the booking step,
  on the website and in the phone apps (the apps get the finished words, so they need no new copy).
- **When it is left out** (rule 8): the two moneys are the same; there is no list, or the newest is older than
  seven days; the reader's country is not known; or anything at all goes wrong while reading it.

*The real check of part 13* (`scripts/rough-figure-check.ts`, 70 checks against a real database and the
running site, passed twice in a row; the bank is stood in for by a small server on this computer, so no
request leaves it). The fetch stores a day's list once, knows it the second time, refuses a file with a rate
of 0, without the US dollar, 40% away from the last list or dated tomorrow, and says "unreachable" without a
fault. Tom's page read from the United States shows "A$70.00 (about US$46)" and "A$140.00 (about US$91)",
from Japan whole yen, from Australia and with no country nothing; a US-dollar host read from Australia shows
"(about A$61)". Sam, with an American time zone, reads "A$140.00 for 30 minutes (about US$91)" at the booking
step. The apps' door carries the same figures. With the plan's switch off nothing is shown; a list eight days
old shows nothing, seven days old does. **One fault found and fixed:** a newest row whose rates were no list
at all made the host's page, the booking step and the door fail; now the price stands alone
(`rateOf` in `rules.ts`, and the writer in `figure.ts` catches anything).

*Fable's own choices in part 13 (to tell the founder; none is his decision).*

- **The European Central Bank's daily file** as the source. It is free, official, needs no account, and has
  every currency the 39 countries use. It is not published on weekends and holidays; the last list is used
  for up to seven days. The bank asks to be named as the source wherever its figures are passed on: a point
  for the lawyer, since no screen gets an explaining sentence.
- **One switch for the whole plan.** The figure is shown once the founder has opened another money at all
  (`own_currency` no longer "off"). Until then a US-dollar price reads as it always did, also for a customer
  abroad. A switch of its own would be one more thing to open and nothing anybody asked for.
- **Decision 13, as recommended:** a customer in a country whose currency the list does not have sees US
  dollars. It is still the founder's to confirm.
- **A reader whose country is not known sees no figure.** Guessing US dollars would put "(about US$52)"
  before a customer in Sydney whose connection says nothing.
- **Only the two places the plan names:** the lengths on a host's page and the booking step. Not on host cards
  and search, the box of a call now, the member price or a tip.

*Not built in part 13, and why.*

- **The figure on host cards, in search, in the box of a call now, beside a member price and a tip.** The
  plan names the host's page and the booking step. The others can follow if customers abroad ask.
- **The time-zone list learning every country.** It knows the 39 host countries; for everyone else the
  connection's country is used, which already names any country.
- **Naming the bank on a screen.** No screen gets an explaining sentence; the lawyer decides whether and
  where the source must be named (the Terms would be the place).
- **Translations of "{price} (about {figure})"** wait for the founder's "translate"; until then the word
  "about" is English in every language.
- **The box for a proposed time, and the lengths on "Next call with ..." after a call** show the price alone.
  They are neither the host's page nor the booking step.

*Astra's check of part 13 (gpt-6.3-astra, high; 28 December 2026): "not ready, 14 findings". Eight taken, six
not.*

- *Taken.* A row of rates that is no list broke the host's page (point 1; the real check had found it too):
  the writer catches anything. A page never waits longer than a second and a half for the list, and the app's
  door does not read the switches twice (point 2). The bank's answer is read with a limit of 200,000 bytes
  (point 3). A file cut short, or with a comment or a declaration in it, is refused (point 4). A US dollar
  rate no euro ever had (under 0.5 or over 2) is refused also on the first day, when there is no earlier list
  to compare with (point 5). A reader whose own money the list lacks reads US dollars, as decision 13 says
  (point 7). The price of a row may take a second line on a narrow phone, website and apps (point 8). In the
  apps' door `price` stays the bare amount, which the app compares with the price of the request, and the
  amount with its figure travels in a new field, `shown` (point 10): otherwise the app would have written the
  price twice. A list of a day that has not come is not used (point 12).
- *Not taken.* The time-zone list learning every country (point 6): the connection's country already names
  any country; only someone whose saved time zone and connection disagree (a traveller, a VPN) gets the
  connection's money. The figure in the proposal box and on "Next call with ..." (point 9): above. Two helpers
  fetching two different days in the same second (point 11): there is one helper. Rounding exactly at .50 and
  a move of exactly a quarter (point 13): the figure is rough by its name. Uninhabited territories and a
  made-up country code (point 14).

**Part 14. The words, and the opening.** The agreements (below), the host form, the emails that exist (the
currency in their amounts; **no new email**). The phone apps are released first, and `app-door/gate.ts` turns
away a copy too old to know currencies. Then one named Australian host; her first charges, fees, refund and
collection are compared with Stripe's records before a second host. If something is wrong, new Australian-dollar
offers are closed, and every promise already made is still served in Australian dollars. *(Since 28 December
2026 no host is named: the switch is on for everyone or off, see "No choice of a currency" above and "The day
of opening" below.)*

*Part 14 as built (28 December 2026).* The plan is finished: all 14 parts are built, and both of its
switches are closed. Two things change for people on the day this goes online: everybody is asked once to
accept the new Payment Terms (a host also the new Host Agreement), and the founder's settings page has two
more switches.

- **The last words.** Each is a sentence that was untrue for another money, replaced by one that is true and
  no longer. Somebody with US dollars alone reads what he read, to the letter.
  - Sam owes money after a call now with Tom: the two emails say "You owe A$2.50 for it." They wrote
    "$2.50".
  - Mia agreed to her month in Australian dollars, and Tom's membership is in US dollars now. The two
    emails "You can resume your membership with Tom" say "When you resume, you get Tom's membership as it
    is then." in place of "a new month starts, with the time you had, at the price you had". The two
    sentences around it stay: no new month starts until she resumes herself, and the page tells her why if
    resuming is not possible. Her page reads "Tom switched the membership off during this month, so it does
    not renew." and no longer promises "Keep my membership", which never comes back at her old price.
  - Tom has a dispute about the card network's own rules that is not in US dollars. He reads "Creator Blvd
    fights one by itself only when it is in US dollars." He read "does not fight one of this size by
    itself", which is the wrong reason.
  - Tom lost a dispute, and the bank's figure is in another currency than the payment. A person settles
    that (part 10). His page, the app and his email stop before "you get a message with the amount first,
    and nothing is taken for 14 days"; so does the founder's own email.
  - Tom has earnings in both moneys after a move. Neither "Your earnings are counted in US dollars" nor
    "The amounts here are in US dollars, as we send them." stands above them any more. A sentence that
    names one money is shown only while every amount under it is in that money.
  - Five new English sentences, each an existing one cut short or with one half exchanged:
    `offerSwitchedOffAnew` (member's page), `canResumeHowAnew` (the emails), and for disputes
    `means.networkOtherMoney`, `means.lostBankOtherMoney`, `giveBackWordsBankOtherMoney` and
    `host.lostShareBankOtherMoney`.
- **The two switches on the founder's settings page.** "A host's own currency": off, on for the hosts named
  below, on for everyone, with the field of handles, exactly as the memberships switch *(since 28 December
  2026 only off and on for everyone, with no field of handles)*. "US-dollar tip fee
  by the card": on or off. Only a master can save them; each save is written to the staff record. Until now
  only a script could set them.
- **Older copies of the phone app.** The apps are version 1.2.0. A copy from before it writes a host's own
  amounts with a plain "$". Such a copy is asked to update, with the screen the app already has, only in
  the hands of a host whose price is in another money or who was ever paid in one. A customer, and a host
  with US dollars alone, are never asked. "End call now" and the screens after it always work.
- **The agreements.** New versions of 28 December 2026; the older ones stay for those who agreed to them.
  - Payment Terms: a new section 1.3a "A price in the host's own currency" (charged in the currency shown;
    the amounts in Australian dollars; the rough figure is an estimate only), a new section 10.13 "If the
    host's prices are later in another currency" (a membership is not renewed across two currencies), and
    small changes in 1.3, 4.3, 4a.5, 10.8 and 11.5 (the tip fee).
  - Host Agreement: a new section 21.8b "Where your prices are in your own currency" (the choice, no
    exchange, the fee, tips, collecting, the amounts, a change of country), a new section 10.8 "If your
    prices are later in another currency", and one pointer or one sentence each in the short version, 6.1,
    6.3, 7.2, 7.5, 10.5, 21.2 to 21.5, 21.8a and 21.9.
  - Every changed sentence is true with the switches closed and with them open. A unit test works every
    Australian-dollar figure of the texts out from the code.

*The real check of part 14* (sections 15 and 16 of `scripts/own-currency-check.ts`, 64 new checks, 342 in
all, against a real database, the running site and Stripe's test mode; passed twice in a row, and the
database held the same rows before and after). No fault of the code was found.

- **Section 15, the words, the switches and the gate.** A real call now in Australian dollars with a card
  Stripe refuses ends owing: both emails say "A$56.00". Both "you can resume" emails to Mia carry the new
  paragraph and never "price you had"; a member in US dollars reads the old one to the letter. The cut
  sentence without "Keep my membership" stands on the website and in the app. A compliance dispute on an
  Australian payment gives the new sentence on the page, in the app and in the email; on a US-dollar payment
  the old one to the letter. With the bank's figure in another currency nobody reads "14 days", the founder
  included; in the same currency it stays. Tom with both moneys reads no one-money sentence; a US host reads
  his two to the letter. An app copy 1.1.0 in Tom's hands gets "please update" (also with the switch "off",
  and after his price became US dollars), the opening address says so without refusing, the screen after
  a call still answers, and a customer, a US-dollar host and a copy 1.2.0 pass. A master sees both forms once; "named"
  writes Tom into the list; a wrong handle changes nothing. Both agreement pages show the versions of 28
  December with 1.3a and 21.8b; the earlier ones still open.
- **Section 16, the journeys earlier parts left for the day before the opening,** each once in Australian
  dollars with real Stripe steps: minutes added during a call, a call now paid after, a part charge, a hold
  let go, and the first booking of a membership whose month is only held. Each is checked on our rows and
  at Stripe: Australian dollars, the Australian fee list, nothing exchanged, the transfer to Tom's account,
  no line in US dollars.
- **Stood in for:** the pause and its end are not played (the two email writers are called on the real
  memberships); the disputes are rows written by hand on real payments; the master is an admin row made by
  the run; sign-ins are written straight into the database.
- **Older checks, run once each:** `app-disputes-check`, `disputes-check`, `app-earnings-check`,
  `pay-after-check`, `app-membership-check` and `agreements-check` pass. `membership-check` fails the four
  lines it fails on `main`. `app-door-check` fails two lines about a part `whole` of the welcome step, added
  by plan 181, not by this plan. `admin-menu-check` could not start on this database (its test admin is not
  set up there); section 15 covers the two forms, and the script's list knows them.

*Fable's own choices in part 14 (to tell the founder; none is his decision).*

- **The agreements go online with this change, before the switch is opened.** So everybody is asked once
  now. Holding the texts back until the day of opening would have left the plan unfinished, and the texts
  say nothing that is untrue today.
- **The tip sentence covers both states:** "2.9% plus 30 cents, and no more than 1.5% of the tip on top of
  that when your card was issued outside the United States". A host in the United States reads this from
  the day it is online, though nothing is added until the founder opens "US-dollar tip fee by the card".
- **The app's gate does not ask the switch.** Closing the switch again ends new choices of a currency; a
  host who has Australian dollars by then keeps them, and an older copy would still show them wrongly.
- **Fewer words where no sentence is true:** nothing above earnings in two moneys; the member's sentence
  cut short; the dispute sentence without "500 dollars".
- **Only a master** can change the two switches, as with memberships.

*Not built in part 14, and why.*

- **"Yes, from $1.00 for 15 minutes, in US dollars."** on the Become a host page. True for everyone until
  the switch is "on for everyone"; it is changed with that step.
- **Translations** of these sentences, and of every sentence of this plan, wait for the founder's
  "translate".
- **Telling Tom, before a move, that it switches his membership off** (part 11's open point). The Host
  Agreement says it now (sections 10.8 and 21.8b); the screen does not. One line in the "are you sure"
  words would do it: the founder's call.
- **Tom's own list of members** still says of a member in another money "it does not renew unless they
  choose to keep it once it is on again". The member's own page is right; the host's list does not know
  each member's money.
- **The folded fee rules** name the collection charge of her price today ("Each collection costs 25
  cents") also while older Australian earnings wait; the press itself shows the real charge. A take-back
  line in another money does not hide the sentence above the earnings.
- **A person who is in a call at the moment new agreement versions go online** can be taken out of it by
  the question to accept them (website: the call's screen can no longer read the call; app: coming back
  to the front opens the question). That is how every new version has been asked since plan 91, not
  something this plan added, and it needs a change of its own. Until then: put new versions online at a
  quiet hour. *(Closed on 28 December 2026 by plan 184, `plans/184-a-call-is-not-interrupted.md`: the question
  now waits until the call and its screens are left.)*
- **The switch and its line in the staff record are two database steps,** as for every other switch.

*(Since 28 December 2026 the switch is on from the start, by the founder's decision: see "What is not built, and
why", "The opening itself". The steps below were the plan until then, and are what is still open before
launch.)*

*The day of opening (the founder's steps, in order).* Stripe's written answers ("What to ask Stripe"). The
lawyer on the two new versions. The phone apps 1.2.0 in both stores. The website and the helper on this
code. (The new words for section 21.8b of the Host Agreement are written: its draft of 29 December 2026.) Then
Settings, "A host's own currency", "on for everyone" (since 28 December 2026 no host can be named: before that day this step
read "on for the hosts named below", one Australian host). From then on everyone who applies from Australia has
her prices in Australian dollars. The first such host's first charge, fee, refund and collection are compared
with Stripe's records. If something is wrong: "off". That ends Australian dollars for new hosts; what was
promised in Australian dollars is still served in them, and a host who has a price in them keeps it.

*Astra's check of part 14 (gpt-6.3-astra, high; 28 December 2026): "not ready, 21 findings". Eight taken,
thirteen not.*

- *Taken.* The gate no longer asks the switch (point 3; found before Astra answered). The Host Agreement
  says the earnings page shows what the bank "is expected to be paid", since a take-back can change it
  between the page and the press (point 4). The founder's own email about a lost dispute leaves out the 14
  days where a person settles it (part of point 7). Both agreements say that member time of the earlier
  currency covers whole calls only, never together with a card payment in another currency (point 12).
  The "you can resume" emails keep the two sentences around the exchanged one (point 16). The dispute
  sentence says "when it is in US dollars", because the rule asks the money of the dispute, not of the
  payment (point 17). The tip switch is called "US-dollar tip fee by the card", since a tip in a host's own
  money always goes by the card (part of point 19). The permission test would now fail if a support member
  could save a switch (part of point 21).
- *Not taken.* A person in a call when new versions go online (points 1, 2 and 6): above. A host whose only
  Australian payment was never charged is still asked to update (point 5): updating ends it, and the apps
  are released first. The folded fee rules and take-back lines (points 8 and 9), and the 75-day sentence
  that goes with the others above two moneys (point 10): above; each share still shows its own day. Older
  sentences of the agreements that this part did not change (points 11, 13 and 14: what counts towards the
  1,000 of section 7.2, the general rules of a move, the known card after a review): for the lawyer. Tom's
  list of members (point 15): above. One database step for a switch and its record (point 18), a fault
  while reading for the gate (point 20), an explaining line beside the switches (the rest of point 19):
  as every other switch and every other reading at the gate; no explaining text on screens.

## For the lawyer

Recorded as point 130 in `docs/for-the-lawyer.md`. New dated versions; the old ones stay for those who agreed.

- **Payment Terms, section 1.3** ("Prices are in US dollars, and so is every hold, charge and refund"): each
  price is in the currency shown when the customer agrees; the hold, the charge and every refund are in it; the
  card company sets what that is in the customer's own money and may charge for it; the rough figure is an
  estimate and promises nothing.
- **Payment Terms on memberships and tips (sections 10 and 11):** the currency of a monthly charge; that a member
  is asked again before a month in another currency; and the promise that a member's price does not go up (10.8),
  which has no meaning across two currencies. Section 4 names the smallest charge as "US $0.50".
- **Host Agreement, sections 6, 7 and 21:** the price rule, the fees and fixed amounts in the host's currency,
  the collection charge, the sentences about the exchange, and money a host owes.
- Whether a price shown to a consumer in Australia in Australian dollars brings duties of its own (for example
  how tax is shown in a price), and the same for each later country.

## What is not built, and why (kept up to date)

- **The opening itself: done, the switch is on from the start** (the founder, 28 December 2026: "it shouldn't be
  off, it should be on by default", and "yes" to "make it on by default in the code and switch it on at the live
  site"). All 14 parts are built. The switch is born "on for everyone" (`site_switches.own_currency`, database
  change 0169, which also opens a row saved before; no row reads as open): someone who applies from Australia
  has her price in Australian dollars, and a reader abroad sees the rough "about" figure of part 13. "Off" on the
  founder's settings page is now his own closing. The steps under "The day of opening" above were NOT waited
  for: Stripe's written answers, the lawyer on the two new versions, the apps 1.2.0 in the stores. The founder
  knew them when he decided ("we don't have any real hosts", "the app is still in development"); they stand as
  notes for before launch, and in docs/for-the-lawyer.md, section 138. Not done either: the first Australian
  host's first charge, fee, refund and collection compared with Stripe's records (there is no such host yet).
- **Charging Sam in US dollars for Tom's Australian price.** Stripe's own tool for this (Adaptive Pricing) does
  not work with a card that is held first and charged later, nor with our card form (Stripe's page, read 27
  December 2026). Doing the exchange ourselves would leave Connect with the risk of the rate. Stripe's newer
  "FX Quotes" is a preview; look again if customers abroad turn away from foreign prices.
- **Any choice of a currency, at sign-up or later, and a trial with one named host** (the founder, 28 December
  2026: "do native currency only", "No switch at all"). A host's currency is her country's.
- **A switch of currency after Tom has customers** (decision 7). It needs members and booked calls in two
  currencies side by side. A host who already has promises in US dollars stays in US dollars in the first version.
- **The other five countries.** Each needs its own fee list, limits and bank trial; Japan also needs prices in
  whole yen. One at a time after Australia.
- **The UK, Europe, Canada and Switzerland.** On today's way of paying them the money would be exchanged twice
  (tried, above). It waits for Stripe's answer.
- **Projects in another currency.** Projects are closed to hosts in the six countries.
## The two plans, and what was taken from each

- **From both:** not now; the host chooses; everyone is charged the host's currency; the saving goes to the
  host; the same limits in Australian dollars; Australia first.
- **From Fable's:** the trial in Stripe's test mode and its numbers; the short list of rules; the customer's own
  currency for the rough figure, found from the country guess the app already has (the founder's wish); a rate
  may be up to a week old, because published rates pause over weekends and holidays (Astra: two days); the
  collection charge at Stripe's own fixed amount.
- **From Astra's:** fourteen parts small enough for one pull request each, with their files; Tom's currency
  stays once he has customers (Fable: he may switch at any time); the currency is part of what a customer saw
  and is checked again when he presses; the known-card rule by currency; projects need nothing; the move from
  Sydney to London; the three amounts that stay apart; the phone apps released first and old copies turned away;
  one named host first, and closing without breaking promises; the questions about Connect's own balance.
- **Left out of both:** Astra's "About US$" as a button the customer switches on (the founder asked for an
  automatic figure); Fable's "about" figure in US dollars only.

## Astra's check of the merged plan (gpt-6.3-astra, high; 27 December 2026): "ready with changes"

Every file named in the fourteen parts exists, and the A$80.00 figures and Stripe's prices are right. All of its
points were taken, because each was small and true:

- The trial was read too strongly in two places. The pound test never sent a UK host her share, and the
  balance below zero says nothing about its cause. Both sentences now say only what was seen; so does the round
  fee of the third payment.
- Rule 6 names the tip's own rule. Part 5 names `profiles/found-words.ts`. Part 7 names the three membership
  files that meet two currencies after a move. Part 9 says what is there already.
- Part 11 says that it changes plan 83, and names the waiting request of a host who has no payout account yet.
- Part 13 says that US dollars for a customer outside the 39 countries is Fable's limit and not the founder's.
- The lawyer's points name sections 10 and 11, the promise about a member's price, and the "US $0.50".

## CodeRabbit's review (pull request 718, 27 December 2026): three small points, all taken

- **The $1,000 waiting rule could be split across two currencies** after a move (US$900, then A$900). Part 8
  now counts the line as crossed when one customer has given one host money in two currencies in 30 days.
- **The rough figure for a customer outside the 39 countries.** The founder asked for the customer's own
  currency. It is now decision 13, recommended as his own currency wherever the rate list has it.
- **A tip paid with an Australian card.** Rule 6 said "nothing of Connect's"; the difference between Stripe's
  two card prices stays with Connect, as today. Rule 6 said so then, and it became the founder's decision 12:
  later that day he decided that the exact fee of the card is taken and shown at the card step.
