# Plan 189: every host country's own currency

(Begun as plan 188. Another change, "Unlisted page", was merged under that number first, so this is 189.)

**The founder, 28 December 2026** (with a picture of "My price", Belgium picked, the price still in US dollars and
the line "You'll be paid in your own currency, the euro. Stripe converts it at the rate on the day you collect."):
"when I change the country here, why do I still not see the dollar thing change into euro? … that is stupid don't
you think? the logical simple thing to do is when I change "country" here, the currency also changes with my
country selection." Then: "many of these host countries have the same currency", and "build it for all the
countries."

Plan 182 built a host's own currency for one country, Australia. This plan does it for the other host countries
outside the United States: all of them but Japan and Hungary, whose currencies need a part of their own ("What is
not built", below). The switch of plan 182 is on from the start (pull request 763).

## In one example

Marie signs up as a host and picks "Belgium". Her price field says "Price per 15 minutes, in euros (at least
€1)" with "€" in it. Sam books her: his card is charged in euros, in Marie's name, and Marie's Stripe account
gets euros. Nothing is exchanged, so the sentence "You'll be paid in your own currency, the euro. Stripe converts
it…" is not shown to her.

## The 16 currencies

The 32 host countries outside the United States use 16 currencies (the founder: "many of these host countries
have the same currency"):

- the euro: Austria, Belgium, Bulgaria, Croatia, Cyprus, Estonia, Finland, France, Germany, Greece, Ireland,
  Italy, Latvia, Lithuania, Luxembourg, Malta, the Netherlands, Portugal, Slovakia, Slovenia, Spain (21)
- the pound: the United Kingdom, Gibraltar
- the Swiss franc: Switzerland, Liechtenstein
- one country each: Canadian dollar, Czech koruna, Danish krone, Hungarian forint, Norwegian krone, Polish zloty,
  Romanian leu, Swedish krona, Australian dollar (built), Hong Kong dollar, Japanese yen, New Zealand dollar,
  Singapore dollar

A currency's limits are set once. Stripe's card fees are per country, so each country has its own fee line.
Fourteen of the 16 are built: not the yen and not the forint (below).

## What was tried at Stripe (test mode, 28 December 2026)

A throwaway script (`scripts/_tmp-own-money-try.ts`, never committed) opened a test host account in each
country, of the kind the app opens (`payoutAccountRequest`, card payments asked for), made payments in the
country's own currency **in the host's name** (`on_behalf_of` and `transfer_data.destination`, as the six
countries of plan 78 are paid), held and then taken, and closed the account again. No database was touched.

- **It works in every one of the 37 countries (the 31 new ones and the six), with no exchange**: 135 payments,
  none refused. Each settles in the country's currency, Stripe's fee is in that currency, our fee is in that
  currency, and the host's account gets that currency. Each country was tried with a card from the country
  itself, a US card, and in Europe also a German (or French) card and a UK card.
- **Stripe's fee agreed with its price pages to the smallest unit**: Belgium €20.00: 55 cents with a Belgian or a
  German card (1.5% and 25 cents), 75 with a UK card (2.5%), 88 with a US card (3.15%). The UK £20.00: 50p, 70p
  (German card), 83p (US card). Canada C$20.00: 88 and 104. Switzerland CHF 20.00: 88 and 95 (German and US card
  alike). Sweden 200 kr: 4.80, 6.80, 8.10. Hungary 8,000 Ft: 205, 285, 337. Czechia 500 Kč: 14.00, 19.00, 22.25.
  Norway 200 kr: 6.80 with a Norwegian or German card, 8.50 with a US or a UK card (so a UK card counts as "from
  elsewhere" there). Poland 100 zł: 2.50, 3.50 (UK), 4.25 (US). Romania 100 lei: 2.50, 3.50, 4.15. Liechtenstein
  CHF 20.00: 60, 80, 93 centimes. Denmark 200 kr: 4.80, 6.80, 8.10. Gibraltar £20.00: 50p, 70p, 83p. Japan ¥3,000:
  ¥108 with every card. Hong Kong HK$200: 9.15 and 10.15. New Zealand NZ$20.00: 83 and 100 cents. Singapore
  S$20.00: 1.18 and 1.28. Every euro country: 55, 75 and 88 cents of €20.00.
- Plan 182 had tried a pound price on Connect's own way (no host named): Stripe exchanged it at once. So the
  host's own currency works only where the card is charged in the host's name. That is the design below.

## Stripe's price lists (its public pages `stripe.com/en-<country>/payments/pricing` and `/connect/pricing`, read 28 December 2026)

Card fees, by the card's country. "Premium" cards are business cards and consumer cards with rewards.

| Host country | Card from home region | Other cards | Fixed |
|---|---|---|---|
| The 21 euro countries | EEA standard 1.5% (premium 2.8%) | UK 2.5%, elsewhere 3.15% | €0.25 |
| Czechia | as the euro countries | as the euro countries | 6.50 Kč |
| Denmark | as the euro countries | as the euro countries | 1.80 kr |
| Hungary | as the euro countries | as the euro countries | 85 Ft |
| Romania | as the euro countries | as the euro countries | 1.00 leu |
| Sweden | as the euro countries | as the euro countries | 1.80 kr |
| Liechtenstein | as the euro countries | as the euro countries | CHF 0.30 |
| Poland | EEA standard 1.5% (premium 1.9%) | UK 2.5%, elsewhere 3.25% | 1.00 zł |
| Norway | Norwegian and EEA cards 2.4% | elsewhere 3.25% | 2.00 kr |
| Switzerland | Swiss cards 2.9% | elsewhere 3.25% | CHF 0.30 |
| United Kingdom | UK standard 1.5% (premium 2.8%) | EEA 2.5%, elsewhere 3.15% | 20p |
| Gibraltar | Gibraltar standard 1.5% (premium 2.8%) | EEA 2.5%, elsewhere 3.15% | 20p |
| Canada | Canadian cards 2.9% | elsewhere 3.7% (0.8% more) | C$0.30 |
| Hong Kong | Hong Kong cards 3.4% | elsewhere 3.9% (0.5% more) | HK$2.35 |
| Japan | 3.6% for every card | the same | none |
| New Zealand | NZ cards 2.65% | elsewhere 3.5% | NZ$0.30 |
| Singapore | Singapore cards 3.4% | elsewhere 3.9% (0.5% more) | S$0.50 |
| Australia (built) | Australian cards 1.65% | elsewhere 3.5% | A$0.30 |

(The trial saw Switzerland charge a German card like any card from elsewhere, and the UK charge a German card
2.5%. Plan 78's list of 3 December said 3.25% for a card from elsewhere in Gibraltar; the page now says 3.15%.)

A payment to the host's bank ("payout"), which decision 9 of plan 182 passes on to the host: 0.25% of it, and

| Currency | Fixed, per payout |
|---|---|
| euro | €0.10 |
| pound (UK, Gibraltar) | 10p |
| Canadian dollar | C$0.25 |
| Swiss franc (Switzerland, Liechtenstein) | CHF 0.55 |
| Swedish, Danish, Norwegian krone | 5 kr |
| Polish zloty | 1.35 zł |
| Czech koruna | 8 Kč |
| Hungarian forint | 100 Ft |
| Romanian leu | 1.50 lei |
| Hong Kong dollar | HK$5 |
| Japanese yen | ¥250 |
| New Zealand dollar | NZ$0.25 |
| Singapore dollar | S$0.50 |
| Australian dollar (built) | A$0.25 |

Stripe also bills Connect about 2 units of the currency (€2, £2, 15 kr, 600 Ft, ¥200 …) for each host account
that got a payout in a month. Nothing in the app passes that on today, in any country; not changed here.

## The design

1. **Every host outside the United States is paid in her own name** (the "host's way" of plan 78), in every
   currency. `payWayOf(country)` is "host" for them, "connect" for the United States. (As built: Hungary stays
   "connect" too, with prices in US dollars, exactly as before this plan. See "What is not built".) Today that is so for six
   countries; the other 26 (the UK, Europe, Canada, Switzerland) were paid Connect's way: Connect charged the card
   and sent the host her share. Reason: only a charge in the host's name settles in her currency (tried, above).
   One way for all of them keeps every rule that asks "which way" (earnings, collecting, a move, tips,
   memberships, a payout that came back) a question about the country alone, as the code already is.
2. **Her price is in her country's currency** when the switch is on (it is, from the start); in US dollars when the
   founder has closed it. Nobody chooses (plan 182, 28 December 2026).
3. **Fees**: Connect's 2% and Stripe's price in her country by the card's country, as for Australia: a home rate,
   a "near" rate where Stripe has one, and a rate for every other card.
4. **Limits per currency**: the lowest and highest price (below), in round numbers of that currency.
5. **A payout costs her what Stripe's list says in her currency** (the table above).

### What changes for a host in the 26 countries, said plainly (to tell the founder)

- The short name of her page stands on the customer's card statement beside the app's name (as for the six).
- Her earnings wait in her own Stripe account until she collects, and are sent by themselves after 75 days.
- A refund or a lost dispute is taken from her Stripe account, as for the six.
- Projects and contributions are closed to her, as for the six (they are built for Connect's way only).
- Her fee is her country's: for Marie 3.5% and 25 cents with a card from Europe (Connect's 2% and Stripe's 1.5%),
  instead of the US list with an exchange on top.

### Open points for the founder (my choices until he says otherwise)

- **Premium cards.** In Europe and the UK a "premium" card costs Stripe's 2.8% instead of 1.5%. The app cannot know
  before it charges whether a card is premium. As built, Marie is charged the standard rate and Connect carries
  the 1.3% on such a payment (26 cents of €20.00), out of its own 2% (40 cents). The six countries are treated
  the same way today. Other ways: charge every host the premium rate, or take the exact fee after the charge.
- **The lowest and highest price in each currency**: the builder's round numbers (below).
- **Stripe's monthly amount for each paid host account** (about €2): Connect's, as today.

## Limits (the builder's numbers; the same idea as "A$1 to A$1,000")

Stripe's smallest charge is in brackets.

| Currency | Lowest per 15 min | Highest per 15 min | Highest the founder may allow |
|---|---|---|---|
| euro, pound, Swiss franc, Canadian, NZ, Singapore dollar | 1 | 1,000 | 2,500 |
| Swedish, Danish, Norwegian krone (3.00, 2.50, 3.00) | 10 | 10,000 | 25,000 |
| Polish zloty (2.00), Romanian leu (2.00) | 5 | 5,000 | 12,500 |
| Czech koruna (15.00) | 25 | 25,000 | 40,000 |
| Hong Kong dollar (4.00) | 10 | 10,000 | 25,000 |
| Hungarian forint (175), not built | 400 | 400,000 | 400,000 |
| Japanese yen (50), whole yen (not built) | 150 | 150,000 | 400,000 |

The koruna's last column is lower than "2,500 times the round worth": the longest call (six hours, 24 quarter
hours) at that price must still be an amount Stripe can charge (999,999.99 koruna). The database's own limit on a
host's top price was "up to 2,500.00" and is now "up to 40,000.00" (migration 0171); which amount her currency
allows is the app's rule.

### Other amounts, in each currency (the builder's numbers)

Every amount the app has as a fixed number of US dollars is the same number in Australian, Canadian, New Zealand
and Singapore dollars, euros, pounds and Swiss francs, 5 times as large in zloty and lei, 10 times in Danish,
Norwegian and Swedish kronor and Hong Kong dollars, and 25 times in Czech koruna
(`worthIn` in `payments/pricing.ts`). These are round numbers, not an exchange rate. They are: a tip (2 to 500,
asked once more from 100, the three suggestions 5, 10, 20, percentages from a call of 50), the lowest member
price (1), what support staff may refund of one payment (100), the line of the 30-day rule for tips (1,000),
and the price a new form starts with (20; 500 koruna, as a rounder number).
The smallest card charge is Stripe's own for each currency (`minChargeOf`).

## The work, in order

1. `payments/pricing.ts`: the 15 new currencies in `PRICE_CURRENCIES` and their limits; the yen has no cents.
2. `payments/pay-way.ts`: every country in `HOST_WAY` (US-dollar payments in her name, Stripe's rate with its 2%
   exchange) and in `OWN_MONEY`; the "near" card rule per country (EEA for the UK and Gibraltar; the UK for the
   EEA countries; none elsewhere); the country's name from the list of host countries.
3. Words: the label and mark of each currency ("in euros (at least €1)", "€"), every place that names the
   Australian dollar by hand, the fee sentences, the payout fee sentence, in the website and through the apps'
   door. The phone apps are told the currency by the server.
4. The six-country rules that name "the six" (the switch that closes them, the sentences that list them, a move
   between ways): what still means the six, and what now means every country abroad.
5. Agreements: a new Host Agreement draft (section 21.8b names only the Australian dollar; the sections on being
   paid in your own name name six countries) and Payment Terms; every lawyer point into docs/for-the-lawyer.md.
6. Tests and check scripts: the ones that take the UK for a country of Connect's way.
   Also (the automatic security check of 28 December 2026, on the first commit): a share that was earned
   Connect's way by a host in one of the 26 countries, before this plan, must still find its account
   (`payments/place.ts`, `madeForHerPlaceNow`, `payout-came-back.ts` ask the country's way). There is no real
   host, but test hosts have such shares: decide by how the payment was made, not by the country's way today.
7. Astra's check, pull request, the real checks, the live site.

## Where the build stands (kept up to date)

Branch `feat/every-countrys-currency` (from main after pull request 763). **Built, 28 December 2026:**

- **Which way and which currency.** Every country outside the United States and Hungary is the host's way
  (`payWayOf`), with its US-dollar fee list (`HOST_WAY`) and, for every country but Japan, its own currency and
  fee list (`OWN_MONEY`). Hungary is as it was: Connect's way, prices in US dollars. `cardFrom(host, card)` says whether a card is from home, near or elsewhere: for a host in the
  European Economic Area every card of the Area is from home and a UK card is near; for a host in the UK or
  Gibraltar a card of the Area is near; everywhere else only her own country is home. The fees per card are
  pinned in tests to what Stripe charged in the trial.
- **Limits** per currency (`LIMITS`), the smallest card charge per currency (`minChargeOf`), the round amounts
  (`worthIn`, above), and Stripe's smallest payout for every country (`smallestPayoutOf`, and by currency
  `smallestPayoutIn`, read from Stripe's page again on 28 December 2026).
- **Words.** The label and the mark of each currency, the names of the currencies ("in euros", "in Swedish
  kronor"), the fee sentences with a written amount ("1.5% plus €0.25") and with the Area as home, the payout fee
  sentence ("0.25% plus €0.10"), the "Become a host" page by country, the receipt's card label ("a card from the
  United Kingdom", "from outside the European Economic Area"), the note on her project ("Projects are offered only
  for hosts based in the United States").
- **The form.** Picking a country changes the mark, the label, the limits and the fee note at once; the line
  "Stripe converts it at the rate on the day you collect" no longer shows for a price in her own currency. A new
  form starts at about 20 US dollars in her currency.
- **A move.** A host who moves gets the currency of her new country when she cannot be paid in the one she has
  (`moneyAfter`), and types her new price in it; between two euro countries her price stays. A host with a
  US-dollar price keeps US dollars. The refusal reads "Enter your price in your new country's currency."
- **The phone apps.** The server tells them the currency, the mark and the label for each country
  (`money.own`, `countryChange.price.byCountry`); the new form's starting price follows the guessed country.
- **Agreements.** New drafts of 30 December 2026 of the Host Agreement (section 21 for every host outside the
  United States and Hungary; fee lists for every country in US dollars and in her own currency; payout fees; amounts per
  currency; a move) and the Payment Terms (1.1a, 1.3a, 11.5). Lawyer file section 141.
- **Checks.** Website and phone-app type checks, unit tests, phone-app tests; the check scripts on a private
  check database (see the module record for what was run). `scripts/every-currency-check.ts` is new: real
  test-mode calls and a real "Collect earnings" in euros, pounds, kronor and francs.
- **The review (GPT-6.3 Astra, 28 December 2026): 11 points, all taken.** Four came from the forint alone (sums
  past what the database's whole numbers hold; the database's limit on a tip; parts of a forint left behind after
  a collection; products past what JavaScript counts exactly), and were answered by leaving Hungary as it was.
  The other seven were fixed: the smallest card charge of the payment's own currency when the time in a call is
  worked out (`owedFor`), on the staff's payments page and in a member's charge by staff; the database's limit on
  a top price (migration 0171); monthly contributions of a host in any host-way country stay stopped, not only in
  the six (`contributions/switch.ts`); a new host cannot name US dollars in a country whose form shows another
  currency (`createHostProfile`); a payout that came back is not tried again below Stripe's smallest payout; the
  phone apps clear a typed price when she picks another country; and a share after a refund is worked out with
  exact whole numbers however large (`mulDivRound`).

- **The fee is one line under her price, for the price she typed (29 December 2026).** The founder, with a picture
  of the paragraph under "Belgium": "this text, way to long … no human should go through the torture to read
  through all that text"; then "just a bit of our cut, the Stripe's cut, so the host knows"; then "this whole
  description shouldn't even appear if nothing was in the money amount box", the amounts beside each cut, the
  country asked first as "Which country are you in?", and "plus €0.25 per call". Built: "If a 15-minute call
  costs €20.00, you get €19.05: Creator Blvd's fee for hosting is 2% (€0.40) and Stripe's payment processing fee
  is 1.5% plus €0.25 per call (€0.55). A card from another country can cost up to 1.65% more.", following the
  field as she types. Website (sign-up form, the two country forms, her profile's price field) and phone apps.
  No fold. The builder's choices: the last sentence about other cards, leaving the payout fee out of this line,
  and using the same line on her profile in place of the one that named "the European Economic Area".
  Not built: the same line for a host in the United States or Hungary when she applies (they read none, as
  before); the founder was told.

## What is not built, and why (kept up to date)

- **The forint (Hungary).** Built first, then taken out again after the review. The forint is counted in
  hundredths of a unit worth about a quarter of a US cent, so ordinary amounts are very large numbers: the
  database's whole numbers overflow when a host's earnings are added up, its limit on a tip is too low, and a
  bank is paid only whole forints, so a part of a forint would stay behind after every collection and the
  page's "you will get" figure would be a little too high. Each of these can be solved, but together they are a
  part of their own with their own checks, like the yen. Until then a host in Hungary is exactly as before this
  plan: paid Connect's way, her price in US dollars, with the line "You'll be paid in your own currency, the
  Hungarian forint. Stripe converts it at the rate on the day you collect." Its numbers are ready: 400 to
  400,000 forints, smallest charge 175, 1.5% / 2.5% / 3.15% plus 85 forints, a payout 0.25% and 100 forints,
  smallest payout 360.
- **The yen (Japan).** It has no cents, and many places work an amount out as "typed number times 100" (the price
  field, a member price, a tip, a refund typed by the host, the founder's top price). One missed place would
  charge a hundred times too much, so the yen gets its own part with its own checks. Until then a host in Japan
  keeps a US-dollar price. Its numbers are ready: ¥150 to ¥150,000 (the founder may allow ¥400,000), smallest
  charge ¥50, 3.6% for every card with no fixed amount, a payout 0.25% and ¥250.
- **A share earned Connect's way, before this plan, by a host in Europe, the UK or Canada.** Until this plan
  Connect held such a share and sent it to her. Now her country is paid in her own name, and the code that looks
  for where a Connect-held share goes (`connectWayAccountOf`, `payments/place.ts`) finds no account for it. Sending
  it to her new account would leave it there with no bank payout (the automatic security check's second point), so
  it is left as it is. Only test hosts have such a share: the live site has had no host. Before a real host could
  have one, nothing needs doing. There is no button in the app that settles such a share (plan 127's button
  closes an "Owed by hand" line, not a host's earnings): if one of the test hosts ever matters, it would be paid
  outside the app and written down by hand.
- **Premium cards at their real price.** In Europe and the UK a "premium" card costs Stripe 2.8% instead of 1.5%.
  The app cannot know that before it charges. The host is charged the standard rate and Connect carries the
  difference (26 cents of €20.00, out of its own 40). The agreement says so (21.8b). Taking the exact fee after
  the charge would be a larger change of how a fee is written on a payment.
- **The Area's name in other languages.** For a host in the European Economic Area the fee sentences that name
  where a card is from are said in English also to a reader of another language, until they are translated
  (translations are made only when the founder says "translate"). The same holds for "set up payouts first …
  a country outside the United States".
- **An older build of the phone apps** shows the US-dollar label on the price field of a move. No such build is
  in anyone's hands (the apps are not in the stores).
- **Projects and contributions for hosts abroad.** They are built for Connect's way only, so they are closed for
  every host who is paid in her own name: every country but the United States and Hungary (before: for the six).
  A host in Hungary is still paid Connect's way and keeps them. Opening them needs contributions in the host's own
  name, a part of its own.
- **A move that is under way when the rule for the currency changes.** A move stores the new price as a bare
  number, and the currency is worked out again when the move finishes. So a move started under one rule and
  finished under another would read the number in the wrong currency (CodeRabbit's point 13). Today nobody is in
  that state: there are no real hosts, and the rule changed once, with this plan. It must be built before the
  rule changes again, above all before the yen: a move to Japan typed as 30 US dollars would finish as 30 yen.
  The fix is to store the currency beside the price of a move.
- **A rough figure for the reader** ("about $21.50") is shown beside a price in another currency as plan 182
  built it; nothing was changed there, and the exchange rates it uses already cover these currencies (the
  European Central Bank's list).
