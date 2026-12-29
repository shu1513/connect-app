# Plan 188: every host country's own currency

**The founder, 28 December 2026** (with a picture of "My price", Belgium picked, the price still in US dollars and
the line "You'll be paid in your own currency, the euro. Stripe converts it at the rate on the day you collect."):
"when I change the country here, why do I still not see the dollar thing change into euro? … that is stupid don't
you think? the logical simple thing to do is when I change "country" here, the currency also changes with my
country selection." Then: "many of these host countries have the same currency", and "build it for all the
countries."

Plan 182 built a host's own currency for one country, Australia. This plan does it for the other 31 host
countries outside the United States. The switch of plan 182 is on from the start (pull request 763).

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
   currency. `payWayOf(country)` is "host" for the 32, "connect" for the United States. Today that is so for six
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
| Czech koruna (15.00) | 25 | 25,000 | 60,000 |
| Hong Kong dollar (4.00) | 10 | 10,000 | 25,000 |
| Hungarian forint (175) | 400 | 400,000 | 1,000,000 |
| Japanese yen (50), whole yen | 150 | 150,000 | 400,000 |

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

Branch `feat/every-countrys-currency` (from main after pull request 763).

**Done (28 December 2026):**

- `payments/pricing.ts`: 14 more currencies in `PRICE_CURRENCIES` with their limits (euro, pound, Canadian dollar,
  Swiss franc, Czech koruna, Danish krone, forint, Norwegian krone, zloty, leu, Swedish krona, Hong Kong, New
  Zealand and Singapore dollar). The forint's largest charge is nine digits.
- `payments/pay-way.ts`: every country outside the United States in `HOST_WAY` (US-dollar payments in her name;
  the fixed amount in US cents at the European Central Bank's rates of 28 December 2026: €0.25 = 27, 20p = 26,
  C$0.30 = 21, CHF 0.30 = 35, 6.50 Kč = 29, 1.80 Danish kr = 26, 85 Ft = 25, 2.00 Norwegian kr = 21, 1.00 zł = 24,
  1.00 leu = 20, 1.80 Swedish kr = 18) and every country but Japan in `OWN_MONEY`; `cardFrom(host, card)` says
  whether a card is "home", "near" or "elsewhere"; `feeTermsOnCard` reads it; `homeCardsName`, `nearCardsName`.
  Gibraltar's US-dollar list was left as plan 78 wrote it (3.25% for a card from elsewhere; Stripe's page now
  says 3.15%).

**Still to do, as found while reading the code:**

- 29 unit tests in 15 files describe the old rule (the UK and Europe on Connect's way; "US dollars or Australian
  dollars and nothing else"): bring each up to date, and add tests for `cardFrom` and the new lists.
- Words that name the Australian dollar by hand need a general form with the money's name: the price label
  (`home/host-profile-words.ts` `priceLabelAud`, `profiles/host-profile-lines.ts`), the tip's "Give back, in …"
  (`contributions/tip-words.ts`, `app/calls/[id]/results/tip.tsx`), the refund fields (`home/refund-words.ts`,
  `call-page/refund-words.ts`), `moneyNameOf` in `home/money.ts` (English plural names: "euros", "British
  pounds", "Swedish kronor" …).
- Sentences that count "cents" are wrong for pence, kronor and forint: the fee rule (`fee-terms.ts` `fixed`,
  `fixedAnyCard`, `collection`, `collectionWithPercent`; `fee-parts.ts`), and the "Become a host" page's answer
  by country (`profiles/become-words.ts`, which also still reads the US-dollar list of a country). They need a
  form that takes a written amount ("€0.25", "SEK 1.80").
- Sentences that name where a card is from: "a card from outside {home}" and "a card from the European Economic
  Area" (`fee-terms.ts`, `fee-parts.ts` `dearerCards`/`homeIn`, `call-page/results-words.ts` around line 507).
  For a host in the Area "home" is the whole Area and "near" is the United Kingdom.
- The sign-up form's notice for "the six" (`fee-terms.ts` `six`, `profiles/country-lines.ts`, `currency-words.ts`:
  the line "You'll be paid in your own currency … Stripe converts it" must not show for a price in her own money),
  the lists `SIX_HOST_COUNTRIES` / `SIX_NAMES_OR` (`profiles/countries.ts`, `hosting-words.ts`, `move.ts`), and the
  switch that closes the six: what still means the six, and what now means every country abroad.
- `payments/place.ts`, `madeForHerPlaceNow`, `payout-came-back.ts`: a share earned Connect's way before this plan
  by a host in one of the 26 countries (the security check's point, under "The work, in order", 6).
- The forint: Stripe pays a bank only whole forints (amounts divisible by 100): `own-account-collect.ts`.
- The phone apps: the server tells them the currency (`app-door/hosting.ts`, `money.own`); look for a place that
  names "aud" or assumes two kinds of money (`mobile/src/lib/hosting-rules.ts`).
- Check scripts that take the UK for Connect's way: `abroad-check.ts`, `country-change-check.ts`,
  `own-currency-check.ts` (part 13, Sydney to London), `payout-came-back-check.ts`, `host-way-*.ts`.
- A new Host Agreement draft and Payment Terms, the lawyer file, the handbook, the record.

## What is not built, and why (kept up to date)

- **The yen (Japan).** It has no cents, and many places work an amount out as "typed number times 100" (the price
  field, a member price, a tip, a refund typed by the host, the founder's top price). One missed place would
  charge a hundred times too much, so the yen gets its own part with its own checks. Until then a host in Japan
  keeps a US-dollar price. Its numbers are ready: ¥150 to ¥150,000 (the founder may allow ¥400,000), smallest
  charge ¥50, 3.6% for every card with no fixed amount, a payout 0.25% and ¥250.
