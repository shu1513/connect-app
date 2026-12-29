# Plan 187: the page for creators follows the reader's country

**The founder (28 December 2026):** "is this text dynamic based on the country of the person viewing? because
different countries would have different fee structures. so it makes sense to show what the fee structure is
base on where the user is viewing it", then "Yes, build it", "with the USA being the default if we don't know
what the country is".

Before, everyone read the United States' rates on /creators, wherever they were.

## What a reader sees now

Lena opens /creators on her phone in Berlin. Three things on the page are now Germany's:

1. **"What does it cost?"** says "… a payment processing fee of 4.4% plus 30 cents for a host and a card in
   Germany." The rest of the answer is word for word the same as for the United States.
2. **"When do I get the money?"** ends "Then Stripe pays your bank on its own schedule; for a host in Germany it
   first turns your earnings from US dollars into your own money."
3. **The row of countries** under "You live in one of these countries." begins with Germany, then the United
   States, then the others.

Mia in Sydney reads Australia's own rate ("3.65% plus 20 cents for a host and a card in Australia"), and that
"For a host in Australia, Stripe itself makes new money available only after some days."

Someone whose country is not known, or is not one a host can apply from, reads the United States' text exactly
as it was. So does a visitor's browser without scripts, and whatever reads the page for a search engine: the
server itself writes another country only for a signed-in person (her profile's country, or her saved time
zone), or where the hosting service names the network's country, which Render does not.

## The three kinds of country

- **The United States.** Both answers as they were.
- **A country paid through the site's own account** (Canada, the United Kingdom, Switzerland, the European
  countries; plans/27). The fee is the United States' one, and every card from outside the United States costs
  another 1.5%. So "a host and a card in Germany" is 2.9% + 1.5% = 4.4%, plus 30 cents: what the code charges.
  Her earnings are counted in US dollars and Stripe turns them into her own money.
- **One of the six countries where the card is charged in her own name** (Australia, Gibraltar, Hong Kong,
  Japan, New Zealand, Singapore; plans/78), while they are open. That country's own rate, as the sign-up form
  already says it. Japan's has no fixed amount, so none is named.

## How the country is known

- **A host** (anyone with a host profile): the country of her profile, wherever she is. The server writes it,
  and the browser changes nothing. A host in a country that is on none of our lists any more reads the United
  States.
- **Anyone else:** the time zone of their own device ("Europe/Berlin" is Germany), as the country on the
  sign-up form is guessed (`src/lib/profiles/country-guess.ts`). A device in the United States shows the United
  States. Only when the device names no country of the list is the server's own guess used: a signed-in
  person's saved time zone, then the network's country where the hosting service tells it (Render does not).
- It is a guess. Someone travelling reads the country they are in. The last sentence of the cost answer stays
  for everyone: "Other countries have other rates; you see yours on the sign-up form, before you apply."

## Where the code is

- Sentences: `src/lib/profiles/become-words.ts`. The cost sentence has a blank for the country and a second
  reading without a fixed amount; the money answer has two more readings (`aAbroad`, `aOwnAccount`).
  `becomeCountryAnswers` fills them for one country, from the terms the code charges by.
- The rule for whose country is shown: `shownCountry` in `src/lib/profiles/country-guess.ts`.
- The page: `src/app/creators/page.tsx` writes the United States' text (or a host's own country) and hands the
  browser the sentences of every other country on the list. `src/app/creators/by-country.tsx` picks one.
- Tests: `become-words.test.ts`, `country-guess.test.ts`. Real check: `scripts/creators-by-country-check.ts`
  (19 checks: a visitor, a signed-in person by her saved time zone, a host by her profile's country).
- Astra's check of the code (GPT-6.3 Astra, effort medium): every country's rate is what the code charges for a
  card from that same country. Taken: a host in a country taken off the lists was shown the country of her
  device (she now reads the United States); the sentence above about a browser without scripts was too wide;
  the real check refuses an app that is not on this computer and removes its confirmation email. Not taken:
  the check empties the table of sign-in limits, as the other tools do, in a database made for checking.
- Looked at in a hidden Chrome at phone width with the device's time zone set to UTC, Chicago, Berlin, London,
  Sydney, Tokyo and Kolkata.

## My own choices, for the founder

- **"4.4%" for a country paid through the site's own account.** It is the sum of 2.9% and the 1.5% for a card
  from outside the United States. The other way was to keep "2.9% plus 30 cents" and add "A card from outside
  the United States costs another 1.5%", as her fee list says it.
- **The wording of the two new money answers.** They say what her Hosting page says after she collects.
- **Her country first in the row of countries**, with no new sentence. I had said the row "could start with the
  answer for the visitor", for example "Hosts in Australia can be paid."; a name moved to the front needs no
  extra words.
- **The device before the saved time zone.** The pictures' dates on the same page already follow the device.

## Not built, and why

- **"Can I choose my own price?"** still says "in US dollars". Her own currency is behind the own-currency
  switch (plans/182), which is closed.
- **The four pictures** stay in dollars: they are saved files of Maya's screens.
- **What the exchange costs a host abroad** is not said on this page. It never was; the sign-up form and her
  Hosting page say it.
- **No country picker on the page.** A wrong guess is corrected on the sign-up form, where she chooses her
  country and reads its fees before she applies.
- **The phone apps:** nothing to build. They open this page of the website.
- **Other languages:** the new sentences are English. Translating is the founder's word to give (plans/171).
