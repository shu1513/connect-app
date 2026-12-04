# A host changes her country: what Stripe and the law say

Researched on 4 December 2026 by the planner (Fable), for `plans/83-a-host-changes-her-country.md`.
The founder asked: "research and see what's the best" (about the old Stripe account) and "you
do the law research". The planner is not a lawyer or a tax adviser. This is what the pages
named at the end say, with what is still unsure marked as such. Nothing was tried in Stripe's
test mode.

The example: **Tom** is a host in London who moves to Berlin in March. **Maria** in Chicago is
his customer.

## 1. What to do with Tom's old Stripe account

**The short answer: leave it open and unused. Do not close it after 6 months, or at all.**

What was found:

- **Stripe can only take money back from an account it can still work with.** Stripe's page on
  closing says a closed account "can no longer be operated on". Stripe's page on taking a
  transfer back says nothing about a closed account. So closing the old account can only make a
  later take-back fail.
- **A take-back can come late.** Stripe's pages say a customer's bank can usually open a
  dispute within 120 days of the payment, and sometimes later. A page of Stripe's about the
  United Kingdom names 540 days for some cases. And a refund that Connect gives after the host
  collected has no time limit at all. So 6 months would not be enough for every case, and no
  fixed number would be.
- **An unused account seems to cost nothing.** Stripe's price page charges per account that is
  "active" in a month, and per payout sent. An account nothing is sent to has neither. The page
  does not define "active", so this is on the list of questions to Stripe.
- **No gain for privacy from closing was found.** The planner's understanding is that Stripe
  keeps the identity papers of an account for its own legal duties whether the account is open
  or closed. This was not read on a page of Stripe's that day, so it is a point for the lawyer.
- **The app closes no host's Stripe account today**, not even when she deletes her Connect
  account. Leaving Tom's old account alone is what already happens to every other account.

**What happens when money has to come back from the old account.** The app asks Stripe to take
Tom's share back out of the transfer that carried it, as today. The old account is empty by
then, so it goes below zero. Stripe's page says it then draws the amount from the bank account
on file, in the United Kingdom, Europe, the United States, Canada, Australia and New Zealand.

**One weak spot, said plainly.** For a host who stays put, an account below zero is filled by
her next earnings. Tom's next earnings go to his new account, so only his old bank can fill
the old one. If Tom has closed his UK bank account, Connect carries that amount until Tom pays
it. This is rare (a lost dispute or a refund by Connect, for a payment Tom collected before
he moved, and a closed bank account on top). The same weak spot exists today for every host
who stops hosting. The plan makes it smaller with one rule: a host cannot start a move while
she owes money back or has an open bank dispute.

**Still to ask Stripe:** whether it minds one person having an old and a new account with us.
Its help page for hosts says to close the old one and open a new one. If Stripe insists, the
old account is closed once it is empty, and a late take-back then goes the way a refused
take-back goes today.

## 2. Is Stripe's form enough as proof of the move?

**Yes, as far as was found.** Tom is not moved until Stripe says his new, German account can be
paid. For that he must give Stripe a German address, his ID, his German tax number and a German
bank account, and Stripe checks them. The European rule for platforms (called DAC7) asks the
platform to collect a seller's address and tax number and to check them against what it has on
record. It lets the platform rely on an earlier check for 36 months, unless it has "reason to
know" that the details have become wrong. A host who tells us she has moved is such a reason,
and the new Stripe form is the new check. Connect needs no document of its own.

## 3. Tax forms in the year of a move

- **United Kingdom.** The tax office's manual answers this exactly: when a seller moves to
  another country during the year, the platform goes by "the most recent primary address,
  which will be the one at the end of the Reportable Period". So Tom, who lives in Berlin on 31
  December, is reported as living in Germany for that year, not split in two.
- **European Union (DAC7).** A seller counts as living in the country of her main address, and
  **also** in the country that gave her a tax number, when that is another one. So a host who
  moves from Paris to Berlin and still has her French tax number on file can count for both.
  The platform reports once, in the one EU country it registered in, and the tax offices pass
  the report on.
- **United States.** A 1099-K is for a host who is a US person. A host who moves abroad does
  not stop being a US citizen, and a foreign host who moves to the United States may become a
  US person for tax. Stripe's new form asks for the papers of the new country. Whether the old
  year's form is still made from the old account was **not found**.

**What this means for the app.** It keeps, for every move, the old country, the new country
and the day of the switch. The tax details themselves are collected by Stripe's forms, as
before. Nothing more is built. Which forms Connect itself owes stays an open point from the
earlier research (`tax-forms-for-hosts.md`), and a move does not change it.

## 4. Must Maria be told that Tom moved?

**Nothing she was told becomes wrong.** The app shows a host's country to nobody but the host
herself. Maria booked "a call with Tom at this price", in dollars, with Connect taking the
payment. All of that stays true. The planner's understanding is that her rights as a customer
follow, in the main, from where **she** lives, not from where Tom lives; the lawyer is asked to
confirm it.

One point is older than this plan and not changed by it: where a host sells as a business,
European law wants the customer to see the seller's name and address before buying. The app
does not show an address today. That question is already with the lawyer; a move does not add
to it.

## 5. The words that say "cannot be changed"

Three places say today that the country cannot be changed: the sign-up form, the Hosting page,
and the Host Agreement (section 2.2: "It cannot be changed later by you. Your payout account
must be in that country."). All three must change in the same step as the feature, the Host
Agreement as a new draft version. The new sentence should also say that a host must change her
country in the app when she moves.

## Where this was read (4 December 2026)

- Stripe: [Why can't I change the country where my account is operating?](https://support.stripe.com/express/questions/why-cant-i-change-the-country-where-my-account-is-operating); [Stripe account country can't be changed after activation](https://support.stripe.com/questions/stripe-account-country-can-t-be-changed-after-activation); [Delete an account](https://docs.stripe.com/api/accounts/delete); [Close an account](https://docs.stripe.com/api/v2/core/accounts/close); [Create separate charges and transfers](https://docs.stripe.com/connect/separate-charges-and-transfers) ("Reverse transfers"); [Understanding Connect account balances](https://docs.stripe.com/connect/account-balances); [How disputes work](https://docs.stripe.com/disputes/how-disputes-work); [Chargeback time limits in the UK](https://stripe.com/resources/more/chargeback-time-limits-in-the-uk); [Connect pricing](https://stripe.com/connect/pricing)
- United Kingdom: HMRC manual [IEIM902520, Determination of Seller Residence](https://www.gov.uk/hmrc-internal-manuals/international-exchange-of-information/ieim902520)
- European Union: [Directive (EU) 2021/514 (DAC7)](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32021L0514), Annex V, Section II, paragraphs D (where a seller lives) and F (how long a check holds)
