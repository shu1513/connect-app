# Plan 78, part 1: the fee in two parts

Status: a short plan for the first part of `plans/78-six-more-host-countries.md` ("The order of
work", part 1). Written 3 December 2026.

## For the founder

Today Tom, a host, reads one fee: "4.9% plus 30 cents". After this part he reads the same fee
as its two parts: **Stripe's part** (2.9% plus 30 cents, and 1.5% more for a card from outside
the United States) and **Connect's part** (2%). He also sees them worked out in cents, with
the total percentage, for his own price and on the results page of every paid call.

**No amount changes for anyone.** The code takes exactly what it takes today. Only the words
change, and one small sum that splits today's fee into the two parts for showing.

## What Tom reads, and where

1. **Under "Getting paid"** on the Hosting page, and on the earnings screen of the phone apps
   (one sentence, used by both). Today: "Our fee is 4.9% plus 30 cents per paid call (1.5% more
   when the customer's card is from outside the United States), and 25 cents each time you
   collect." New:

   > The fee has two parts. Stripe's part, for the card payment: 2.9% plus 30 cents per paid
   > call, and another 1.5% of the payment when the customer's card is from outside the United
   > States. Connect's part: 2%. Together that is 4.9% plus 30 cents. If Stripe's own bill for
   > a payment is a little more or less than its part, that is Connect's, not yours. Each time
   > you collect, 25 cents are taken.

2. **Under the price field.** On the sign-up form, as an example at $20 (the price the form
   starts with); on the profile form, for the price Tom has saved. The phone apps already draw
   a list of notes under the price; the server now puts the same sentence into that list, also
   for someone who is applying. For $20:

   > Of a 15-minute call at $20.00 you get $18.72 (93.6%). Stripe's part is $0.88 (2.9% plus 30
   > cents) and Connect's part is $0.40 (2%): 6.4% in total. With a card from outside the United
   > States, Stripe's part is higher by 1.5% of the payment ($1.18), so 7.9% in total, and you
   > get $18.42.

   The rates are in this sentence because the paragraph under "Getting paid" shows only once a
   payout account is ready: nobody applies without having read them.

   On the sign-up form the sentence starts with "For example, ". It does not follow the price
   while Tom types: it shows the saved price, and is right again after "Save". (A host from
   before free calls ended has a saved price of zero and a field that opens at $5: for that
   host it is an example at $5.)

3. **On the page of a call's results, for every payment** (the host's rows; the phone apps get
   the same rows from the server). Today one row, "Our fee". New rows:

   - "Stripe's part": `$0.88 (4.4% of the payment)`. With a card from abroad the label says
     "(includes 1.5% for a card from outside the US)", as the fee row does today.
   - "Connect's part": `$0.40 (2%)`.
   - "The fee in total": `$1.28 (6.4%)`.
   - "Your share": `$18.72 (93.6%)`.

   The customer still reads none of these rows. Money that has no call's page (a member's
   unused time that ran out) has no such rows; the earnings box names its amount as before.

4. **Two small sentences that say "our fee" about the 30 cents or the yearly statement** are set
   right: the note under the call lengths on the calendar page ("Stripe's part of the fee
   includes 30 cents for each paid call…"), and the line that explains the column "Connect's
   fees" on the yearly statement ("the fee on calls, memberships and contributions: Stripe's
   part and Connect's part together").

## How the two parts are worked out

One new file with no database and no network, `src/lib/payments/fee-parts.ts`:

- Connect's part is 2% of what the customer paid, rounded to the cent, and never more than the
  whole fee.
- Stripe's part is the rest of the fee.
- The whole fee and the host's share come from the code that takes them today (`splitCharge`,
  and `currentSplit` after a refund). So the two parts always add up to the fee that was really
  taken, also for a member's month and after a refund.

A test pins that Stripe's part and Connect's part of the default terms add up to today's 4.9%,
30 cents and 1.5%, so the words cannot drift from what the code takes.

## Left out of this part, on purpose

- **The rates of the six new countries.** The big plan lists them under part 1. They come with
  part 2, where the code first charges by them. Nobody from those countries can apply before
  part 6, so nothing could show them earlier.
- **The Host Agreement.** Section 6.2 names the same total (4.9%, 30 cents, 1.5%), so the pages
  and the agreement agree. A new version that names the two parts waits for the lawyer
  (lawyer file, section 44).
- Tips (the customer pays the card fee on top; Connect keeps nothing), the founder's own pages,
  emails, and a sentence that follows the price while it is typed.

## How it is checked

Unit tests for the new file and for the changed words; the existing check scripts that read
the host's rows (`scripts/app-results-check.ts`) are brought in line. A look at the Hosting
page and a results page in the browser.

## Astra's check of this plan (3 December 2026)

Astra (gpt-6.2-astra, effort high) answered "ready with changes", with eight points.

**Taken:** the total percentage is said in the example and as a row on the results page (the
founder's words: "they will see the total percentage"); "on every payment" is narrowed to the
results page of a paid call; the sentence about the apps' notes is set right; a host with an
old price of zero gets an example at $5.

**Not taken, and why:**

- "30 cents per paid call" should read "per separate card charge", as section 6.2 has it. The
  words "per paid call" are in today's sentence and are easier to read; the note on the
  calendar page already says the 30 cents come again when time is added.
- The row "Stripe's part" could be read as Stripe's exact bill, so call it "for card
  processing at the stated rate". "Stripe's part" is the founder's own wording, and the
  paragraph under "Getting paid" says who carries a difference. It is a point for the lawyer
  (lawyer file, section 44).
- "Up to 25 cents" for each collection. That differs from 25 cents only when a host collects
  several shares that are each under 25 cents; today's sentence says "25 cents".
- The saved terms of each payment: the rows already use them, and say no percentage once
  nothing is left paid.

## Astra's check of the code (3 December 2026)

"Ready with changes", four points, all taken: the branch was brought up to main; after a full
refund the row "Stripe's part" no longer says "includes 1.5%" beside $0.00; "1.5% more" became
"another 1.5% of the payment", so nobody reads it as 1.5% of Stripe's part; and the hosting
check script no longer forbids "4.9%" in the apps' hosting answers (a price of $1,000 shows
"4.9% in total").

## What was run

The type check, the lint and all unit tests. On a private test database, against a server of
this branch: `scripts/app-results-check.ts` (all passed: the host's rows through the apps' door
and on the website's page, and none of them for the customer), `scripts/app-earnings-check.ts`
(all passed) and `scripts/app-hosting-check.ts` (all passed but one about the address of a
host's page, which failed only because that server ran under a name of its own). The sign-up
form was looked at in the browser. The profile form, the paragraph under "Getting paid" and the
phone apps' own screens were not looked at by eye: they draw the same sentences, which the unit
tests pin.

## The review in CodeRabbit's place

CodeRabbit was asked for a full review on pull request 226 and answered that its free reviews
were used up for the moment. By the standing rule for that case nobody waited: the whole change
was read again line by line in its place (by Claude, the builder, so it is not an independent
reading; Astra's reading of the code above is the independent one). Nothing further was found.
