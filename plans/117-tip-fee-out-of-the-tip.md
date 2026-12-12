# Plan 117: the card fee comes out of the tip

## For the founder: what this is

Today Cory picks a tip of $5, pays $5.46, and Hana gets the whole $5. The 46 cents are Stripe's
card fee, added on top.

After this plan Cory picks $5 and pays exactly $5.00. Stripe's card fee (2.9% plus 30 cents, 45
cents here) comes out of the tip, and Hana gets $4.55. Creator Blvd keeps nothing, as before.

## What the founder said (11 December 2026)

- "I thought that we changed it to [the customer pays $5 and the host] gets less than $5
  because of the fees. because the UK or EU law". It had not been changed: on 20 November the
  founder chose "the customer pays it on top" (plan 44, decision 6); the legal review of 3
  December raised the law (below); the founder then leaned towards "out of the tip" without
  confirming, and it stayed an open point (plan 78; the lawyer's file, question 10).
- Asked "Should I change tips so the card fee comes out of the tip?": **"yes change it."**
- "should we still take 2% or we take nothing, only the stripe payment processing fee of 2.9%
  plus 30 cents". The builder advised nothing, as today (the box can say "keeps nothing of it";
  2% of a $5 tip is 10 cents; the app stores are kinder to a tip that all goes to the person).
  The founder has not answered that advice; this plan keeps "nothing", which is what is built
  today.
- "remember the astra check with the plan flow too."

## Why (the law, as the legal review of 3 December put it)

An extra fee for paying by card, added on top of a price, is forbidden for consumers in the
United Kingdom; some US states forbid it; the card companies' own rules allow it on credit
cards only, never on debit cards, and the app adds it for every card. With the fee taken out of
the tip there is no added fee: the customer pays the amount they chose. Whether that settles
the point is still the lawyer's to confirm (the lawyer's file).

## What is there today (read in the code)

- A tip is a row of `contributions` of kind "tip" with two amounts: `amount_cents`, what the
  customer pays, and `tip_cents`, the tip, which is what reaches the host. The payment is split
  by `splitCharge(amount, terms)`, and `chargeFor(tip)` picks the amount whose split leaves
  exactly the tip (`src/lib/contributions/tip-rules.ts`, `tip-start.ts`).
- The fee terms of a tip hold only the card cost: 2.9% plus 30 cents for most hosts
  (`TIP_FEE_TERMS`), and the country's "card from abroad" rate for a host in one of the six
  countries paid in her own name (`hostWayTipTerms`, plan 78). A card from outside the United
  States costs Stripe more; Connect carries that.
- The database refuses a tip row unless `tip_cents >= 200` and `amount_cents > tip_cents`
  (`drizzle/0047_tips.sql`).
- The words say "on top" in: the box on the results page, the summary page before paying, the
  line about a tip on the results page (for the customer, the host and staff), the contribution's
  own page, two emails, the host's statement, the answer to a bank, and the draft Payment Terms
  (the opening and 11.5: "a US $5.00 tip costs US $5.46").
- Tips are not in the phone apps (the rule for the apps: nothing about a tip). A host's
  earnings in the app list a tip by what reaches her.
- Every legal document is still a draft ("Not in force yet"). The live site runs in Stripe's
  test mode: no real tip has been given.

## Decisions

Decision 1 is the founder's. The others are the builder's.

**1. The card fee comes out of the tip (the founder).** The customer pays the amount they pick
or type. What reaches the host is that amount less the card fee of the tip's terms.

- For most hosts: $2 leaves $1.64, $5 leaves $4.55, $10 leaves $9.41.
- For a host in one of the six countries the same is done with her country's rate.

**2. Connect keeps nothing of a tip.** Unchanged. One case was already different and stays so
(plan 78, part 4): for a host in one of the six countries the page uses Stripe's price there for
a card from another country, for every card. When the customer's card is from her own country
Stripe charges a little less, and Connect keeps that difference (about 10 cents on $5). So for
those hosts the pages do not say "keeps nothing" or "covers what the payment costs"; they say
the fee is "Stripe's price in the host's country for a card from another country", as the Host
Agreement does (21.4). The rate itself is not changed here.

**3. A card from outside the United States:** unchanged. Stripe's extra cost is known only once
the card was typed; the host gets what the page showed and Connect carries the difference.

**4. The two numbers keep their meaning.** `amount_cents` stays "what the customer pays" and
`tip_cents` stays "what reaches the host". Only the direction of the sum turns round: before,
the tip was typed and the payment worked out; now the payment is typed and what reaches the
host is worked out. So everything that moves the money (the hold, the taking, refunds,
collecting, the host's earnings, a bank dispute's share) is not touched.

- The database rule becomes: `amount_cents >= 200` (the smallest tip is still $2, now of what
  is paid), `tip_cents >= 1`, and `amount_cents > tip_cents`. One migration.
- The largest tip is the ceiling of every card payment on Connect, $100,000, as paid.

**5. What a person calls "the tip" is what the customer gives.** Wherever a page or an email
names the tip, it is the amount paid. Where the host's money is meant, it says what reaches her.

- The box: the amounts alone, with "You pay exactly the amount you pick." and, beside the
  button, "The next page shows the payment fee and what Hana receives, before anything is
  paid." (First built with "(Hana receives $4.55)" beside each amount. The founder, on seeing
  the picture, 11 December 2026: "I don't think we should say '(Hanna Host receives $1.64)'
  because it confuses the customer." So what she receives is said on the summary page only.)
- The summary page: "You pay $5.00, once: a tip for your call with Hana on 9 December." and
  "A payment fee of 45 cents comes out of it, and Hana receives $4.55. Creator Blvd keeps
  nothing of your tip." The other four sentences stay.
- The customer's email: "$5.00 is held on your card: a tip for Hana. A payment fee of 45 cents
  comes out of it, and Hana receives $4.55."
- The host's email: "Cory sent you a tip of $5.00 ... After the payment fee of 45 cents, $4.55
  is yours. Creator Blvd keeps nothing of a tip."
- The line on the results page, the contribution's page, "Tips you gave" on the account page
  and the founder's page name the tip by what was paid, and the fee as coming out of it.
- The host's statement (the page and its file share the words): "Tips, as the customers paid
  them (the payment fee is part of it)", true of a tip of either kind in one year's statement.
- The answer to a bank is not changed: "the amount taken includes the card payment fee" is
  true of a tip of either kind.

**6. The summary's wording version moves on** (`TIP_WORDING_VERSION`), so a summary page that
was open across the change must be read again before a tip starts. And the summary page sends
what it said the host receives: if that is no longer so when the tip starts (she moved to
another country in between, plan 83), the tip does not start and the page is shown again.

**7. Tips written before the change** keep their two numbers. The new words describe them
truly as well (what was paid, the fee, what reached the host): the tip of an old row reads as
$5.46 paid with $5.00 reaching the host. Only test rows exist.

**8. New drafts of the Payment Terms and of the Host Agreement.** A shown version is never
edited, so a new file each. Payment Terms: the opening sentence and 11.5 (the fee comes out of
the tip, the page shows what the host receives before you pay, "of a US $5.00 tip the host
receives US $4.55"). Host Agreement: the short version ("You keep every tip in full"), 6.3 and
21.4. Each is a draft that follows a draft. The Payment Terms' takes effect the day it is
added. The Host Agreement already has drafts dated up to 14 December, so its new one is dated
15 December: until then its text still says "the whole of every tip" (all drafts, not in
force).

**9. Refunds: the rule is unchanged, the example changes.** A refund gives the customer back
what they paid, in proportion, and the host's part shrinks in the same proportion. Stripe keeps
its fee, so a full refund before the host has collected costs Connect the fee (45 cents on a $5
tip, where it was 46). Half of a $5.00 tip back is $2.50 to the customer and leaves the host
$2.28 of her $4.55 (the half cent goes her way). Plan 50's rules for after collecting are not
touched.

## What gets built

- `src/lib/contributions/tip-rules.ts`: `chargeFor` goes; `reachesHost(paidCents, terms)` and
  `feeFor(paidCents, terms)`; the largest tip; `tipSentences`; the wording version.
- `src/lib/contributions/tip-start.ts`: writes `amount_cents` as typed and `tip_cents` as what
  reaches the host.
- The pages and emails of decision 5; `src/lib/payments/statement.ts` and the statement page;
  `src/lib/disputes/proof.ts`.
- `src/db/schema.ts` and migration `0120`.
- `src/legal/documents/payment-terms/<day>.ts`, `src/legal/versions.ts`, the registry.
- Tests of each, and the check scripts that give a tip (`scripts/tip-check.ts`,
  `host-way-call-check.ts`, and the three app checks that start a $5.00 tip).
- `docs/for-the-lawyer.md`: the points that speak of the fee on top are marked as changed,
  with what remains to ask. `docs/module-record.md`. Plan 44 gets a line pointing here.

## What it must prove

1. A $5.00 tip holds exactly $5.00 on the card, and $4.55 is written for the host; $2.00
   leaves $1.64; a typed $7.00 leaves $6.50.
2. What the page shows the host will receive is, to the cent, what her share is when the money
   is taken, for a host paid Connect's way and for a host in one of the six countries.
3. Under $2.00 is refused; a tip whose payment would pass $100,000 is refused.
4. No page, email, statement or document says "on top" or "the whole tip" any more.
5. A summary page opened before the change cannot start a tip.
6. A refund of half gives the customer half of what they paid and leaves the host half of
   what reached her.
7. A tip row written the old way is still shown with true numbers.

## How it was checked (11 December 2026)

All on a private copy of the test database, against Stripe's test mode; after the reviewer's
points were taken, the first and the last were run again.

- `scripts/tip-check.ts --payouts`: 147 of 147. A real card form, $5.00 held, $5.00 taken,
  $4.55 written for the host, $4.30 collected after the 25-cent charge, a refund of half
  (the customer gets $2.50, the host keeps $2.28), a refund after collecting, the $1,000 rule,
  a bank dispute.
- `scripts/statement-check.ts`: 18 of 18. `scripts/app-earnings-check.ts --payouts`: 64 of 64.
  `scripts/app-results-check.ts`: 83 of 83.
- `scripts/host-way-call-check.ts` (hosts in Australia and Japan, real test accounts at
  Stripe): every check passed; of a $5.00 tip a host in Australia gets $4.52, one in Japan
  $4.72.
- The website's tests (2,236), lint and types.
- Pictures of the box and of the page before the card step, sent to the founder.

The tip check script needed two repairs of its own that have nothing to do with this change:
its made-up hosts now get a pretended ID check (starting a project asks for one since plan
82), and the private copy's projects switch must stand at "everyone".

**Not checked by anyone:** `scripts/app-delete-check.ts`, `scripts/app-sweep-check.ts` and the
other scripts that only write a made-up tip row were not run; Safari and Firefox; a real
(live) card. New Zealand, Hong Kong, Singapore and Gibraltar were not run through Stripe,
only through the tests.

## Astra's check of the plan (11 December 2026): "not ready", five points

Read by the Codex helper (it named its model "GPT-6 (Codex)"). It found decision 4 sound: the
hold, the taking, the share, refunds, collecting, disputes, the statement's sums, the $1,000
rule and the phone apps all keep working with the two numbers as they are. Its five points,
and what the builder did with each:

1. For hosts in the six countries Connect can keep a few cents (plan 78), so "keeps nothing"
   is too strong there. Taken in the words (decision 2). The rate is plan 78's and stays.
2. The host's country can change while the summary page is open, and with it what she
   receives. Taken (decision 6).
3. The Host Agreement also promises the whole tip. Taken (decision 8).
4. Words for the statement and the bank must be true of old and new tips. Taken (decision 5);
   and the tests and check scripts it listed are in the build.
5. The half-refund example and the $1,000 test's edge. Taken (decision 9; the test).

## Astra's check of the code (11 December 2026): "not ready", six points

Read through the Codex helper at commit f8cf1ca4. It found the money right: the page's amount
for the host, Stripe's fee and the share written at the taking all come from the same sum;
refunds, disputes, collecting, earnings and the $1,000 rule use the recorded numbers;
migration 0120 accepts every row that was valid before. Its six points, and what the builder
did with each:

1. A form sent without the page's quote skipped the check of decision 6. Taken in its small
   form: the website's form must carry the quote, and a missing one is refused. Not taken:
   tying the quote to the request on the server. Someone who edits their own form changes only
   what they themselves were told.
2. The check script for hosts abroad still expected the old refund and dispute amounts. Taken.
3. The statement script's year totals. Taken.
4. The new drafts called the fee "what the card payment costs", which is too much for a host
   in the six countries. Taken: both now say "a payment fee", name 2.9% plus 30 cents as the
   usual one and point to section 21.4 for the others.
5. The tip's own page said "Hana receives $4.55" also after a refund or a cancelling. Taken:
   it now says how the tip is divided ("Of it, $4.55 is for Hana and $0.45 is the payment
   fee"); what was taken or paid back is said below it, as before.
6. The statement page named 11 December as the day of the change; a tip started that day
   before the change went live would be described wrongly. Taken: the sentence is now true of
   a tip of either kind.

## CodeRabbit's read of the pull request (#375): two small points

1. Until 15 December the Host Agreement in effect still says "the whole of every tip", while
   the app already takes the fee out of the tip. Not taken, because it cannot be: drafts of
   the Host Agreement are dated up to 14 December and a version cannot be dated before one
   that exists. Decision 8 and the lawyer's section 70 say so; all are drafts, and no real
   host has taken a tip.
2. The two drafts' one-line summaries named $4.55 without its rate. Taken: both now say "at
   2.9% plus 30 cents" and point to the host's own country for the others.

## Not built, and why

- **Connect's 2% on tips.** Advised against; the founder has not asked for it.
- **Showing the fee's rate ("2.9% plus 30 cents") to the customer.** It differs for hosts in
  the six countries; the summary page shows the fee and the result in dollars.
- **A larger smallest tip.** Of $2.00 the host gets $1.64. Left at $2 until the founder says
  otherwise.
- **Tips in the phone apps.** Not there today. With the fee out of the tip the host no longer
  gets 100%, which is what Apple's and Google's rules for a money gift look for; to be weighed
  when tips are planned for the apps.

## For the lawyer (each is in `docs/for-the-lawyer.md`)

- Does taking the card fee out of the tip settle the surcharge rules (UK, the US states, the
  card companies), given that the page still names a "payment fee"?
- Is it enough that what the host receives is said on the page before the card step, and not
  in the box?
