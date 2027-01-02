# Plan 207: a monthly statement

1 January 2027. Not built. This is the plan for the founder's yes. Astra read it against the code; what was
taken is at the end.

## What the founder asked for

Looking at the earnings box: "should we have a monthly statement as well? maybe with some kind of analytics graph
and of top callers and top calls?" Then, after reading that Airbnb gives hosts monthly and yearly statements:
"so what's a good design for it? also ask astra", "show me in pictures", "what's uber, lyft, airbnb's formats for
these statements? find out for real and maybe we can take some best practices", "maybe we should also do weekly
like uber and lyft", "My share: $897.75" or "My earnings: $897.75"?, and "I think that I may also include a weekly
auto payment. does that change things? should we do the weekly thing then? how does doordash and instacart do
them?"

## What the other apps do (read on their own help pages, 1 January 2027)

- **Airbnb**: a monthly and a yearly report, made by itself, back to the first month. Gross earnings,
  adjustments, its fee, taxes withheld, net pay; a few counts; PDF or email; a spreadsheet file of every
  transaction.
- **Uber**: a weekly statement, because it pays by the week: a summary, a breakdown, then every transaction.
  Monthly summaries sit with the tax forms. Uber warns that the weekly and the monthly ones cut time differently
  and may not agree.
- **Lyft**: a weekly summary, a yearly summary ("isn't an official tax document"), and an earnings statement
  for chosen dates "for rental housing, loans, and more".

- **DoorDash**: pays by itself once a week (Monday to Sunday, in the bank by Wednesday night), "Fast Pay" once a
  day for $1.99, and **monthly** earnings statements, picked by year and month.
- **Instacart**: pays weekly for the week before; sooner for "a small fee", or free onto its own card.

Taken from them: the large number first and the list of payments last; counts on the lines; "not a tax form";
good enough to hand to a landlord or a bank; the months add up to the year exactly.

## For the founder to decide (yes or no)

1. **The large number is named "My earnings"**, not "My share", and the yearly statement's column "My share" is
   renamed to "My earnings" too, so one number has one name. (My answer to his question; not ruled on yet.)
2. **The page lists each payment** of the month (date, what it was, amount; no customer names). Astra and I
   both say yes.
3. **The link in the row "Earnings" reads "My statements"** (today "My yearly statement") and opens the last
   finished month.
4. **No weekly statement**, also if a weekly automatic payment comes (see the end). Uber and Lyft have one;
   DoorDash pays weekly and still gives monthly statements. Astra says no too.
5. **No graph, no top callers, no email, no report for dates she picks.** Astra and I said so before; he has
   not said no to it.

## What is built

One page, the one the yearly statement is on (`/host/statement`), now named **"My statements"**.

1. **A small bar "Monthly | Yearly"** at the top. Monthly has two arrows and the month's name: "‹ December 2026 ›".
   The arrows stop at the month her host profile was made and at this month. This month reads "January 2027 (so
   far)". A host who joined this month opens on this month. The yearly view is the page as it is today, with
   the bar added; each month's name in its table leads to that month.
2. **Her name** under the month: the name she signed up with, as on the yearly statement (plan 204).
3. **"My earnings: $897.75"**, the largest thing on the page.
4. **"What customers paid for"**, with the number of payments on each line: "Calls paid by card: $640.00 (12
   payments)", "Membership months: $300.00 (3 payments)", "Tips: $40.00 (4 payments)" (and contributions to her
   project where she has any), then "Paid by customers: $980.00". It says "payments", not "calls": a call that
   was made longer is paid in two payments.
5. **"December in numbers"**: the month's row of the yearly statement as a short list, under the names the
   yearly statement has: paid by customers, given back (refunds), Creator Blvd's fees, payment fees on tips, my
   earnings. A line that is zero is left out. The list does **not** end in a sum: see "Why no sum" below.
6. **"Collected in December"**: "Sent to me" and "Payout fees", the yearly statement's two names and numbers.
   Two more lines only when they are not zero: "Taken back or paid back" and "Carried by Creator Blvd". The
   heading says "Collected", so that it is clear without a sentence that this is not the same money as the
   month's earnings: she may collect in January what she earned in December.
7. **"Each payment"**: every payment and every refund of the month, oldest first: "Dec 3 · Call · $50.00",
   refunds with a minus. The first five are shown, the rest behind "Show all 23".
8. **"For your records. Not a tax form."** Under it a fold, "What the lines mean", with the yearly statement's
   own sentences (nothing new is written); on a printed page the fold is written out.
9. **Two links**: "Download December 2026 as a file for a spreadsheet" and "Print or save as PDF" (a button that
   opens the browser's print box). The printed page carries "Creator Blvd", her name, the first and last day of
   the month, and the currency, so it can serve as proof of income.
10. **A host with two currencies** (she moved country) has each part once per currency, as on the yearly page.
    Two currencies are never added.
11. **A month with nothing** shows "My earnings: $0.00" and one line, "Nothing in this month."
12. **Phone apps**: the earnings screen's line "Your yearly statement is on the website." becomes "Your
    statements are on the website." No new screen in the apps (the yearly statement has none either).

## How it is made

- **No new table and no new sums.** The yearly statement already adds every month by itself
  (`buildStatement` in `src/lib/payments/statement.ts` keeps twelve months). The monthly page shows one of
  those twelve, so a month can never disagree with its row in the year. A test holds the two together.
- **New**: the counts (one per payment line of the books), the list of payments (the same lines, with their
  day), the month in the address (`/host/statement?month=2026-12`; no month and no year asked: the last finished
  month), and the month in the file route (`/host/statement/csv?month=2026-12`).
- **Which months she can open**: today the page only checks the year, so every one of the twelve rows is there,
  also months before she joined and months to come. Both the page and the file route get a check of the month:
  from the month her host profile was made to this month.
- **Words**: in the area "statement" (website only). No translation until the founder says "translate".
- **Checks**: unit tests (a month equals its row of the year; a refund that is taken back again; a month with
  refunds and no payments; a host who joined this month); `scripts/statement-check.ts` gets a month; real
  pictures of the page and of the printed page.
- **Lawyer file**: a new point in the same change: the monthly page shows the short line "For your records. Not
  a tax form." and keeps the long notice in the fold and on paper. Is that enough?

## Why no sum

The drawing showed a sum: paid by customers, minus refunds, minus fees, equals my earnings. That is true for
ordinary calls, tips and contributions. It is not true in general, and Astra found more reasons in the code
than the one I had named:

- A member's month is counted as "paid" when the member pays, but as "earned" only as the calls happen or the
  unused time runs out. Time given back to a member, a dispute, a refund that failed and came back, each move
  one side without the other.
- A refund Creator Blvd once carried itself lowers "given back" and leaves her earnings alone.
- A payment taken late or for a wrong amount can stand in "paid" with no earnings beside it.

So one extra line "member time" would name the difference wrongly for some hosts. The monthly page does what
the yearly table does: it shows each number under its name and claims no sum. "What the lines mean" says why,
in the yearly statement's own sentences.

## The builder's choices

- **A month is cut by the clock in UTC**, as the yearly statement is, and the days in the list are UTC days.
  Otherwise twelve months would not add up to the year. For a host in Los Angeles a call on the evening of 31
  December stands under 1 January. The other way (cut both statements by her own time zone) is a larger change
  to the yearly statement and is not part of this plan.
- **"Sent to me", the yearly statement's name**, not "to my bank" and not "to my payout account": for most
  hosts the app knows what it sent to her account at Stripe and not the day her bank was paid; for a host whose
  earnings wait in her own Stripe account it is Stripe that pays her bank. One name fits both.
- **No customer names and no links in the list**: a paper she may hand to a bank should not name her customers.
- **The amount in the list is what the customer paid**, so the list adds up to "Paid by customers" minus
  "Given back".

## Not built, and why

- A weekly statement: no weekly pay day here (decision 4).
- A graph, top callers, top calls: nothing to show before there are real hosts; top callers also puts customers'
  names on a page about money.
- Sending the statement by email: plan 140, ask before adding an email.
- A report for dates she picks; "This week" and "Last week" views (Astra's idea): wait until a real host asks.
- A statement screen in the phone apps.
- The day her bank was paid: the app does not know it.
- One line for each collection, with what was in it: the books keep a collection as one line per payment, and a
  collection can finish in the next month. It belongs with the receipts of the weekly payment, below.

## If a weekly automatic payment comes (the founder's idea, 1 January 2027; not part of this plan)

It is a plan of its own: it changes plan 59 (earnings wait until she collects) and plan 79 (a silent host is
sent her earnings after 90 days). What it would mean here:

- Still no weekly statement. Each payment gets its own receipt instead: a list of her collections, each saying
  "automatic" or "by me" and opening to what was in it. A payment holds whatever was ready that day, not a
  calendar week, so a receipt explains a deposit better than a weekly statement would.
- To decide first: who pays the 25 cents each week. A host who collects once a month pays $3 a year today;
  weekly she would pay $13. DoorDash and Instacart make the weekly payment free and charge only for money
  sooner. Astra suggests the same: automatic weekly free, "Collect earnings" now for the fee.

## Astra's read of this plan (GPT-6.3 Astra, 1 January 2027)

Taken, all of it:

1. No sum in the list of the month's numbers, and no balancing line (see "Why no sum").
2. The month must be checked on the page and in the file route; today only the year is.
3. "Sent to me" in place of "Sent to my payout account"; no "25 cents" written into a sentence (it is the fee
   in US dollars only).
4. "(12 payments)" in place of "12 calls".
5. No line for each collection in this plan.
6. Three more tests: a refund taken back again, a month with refunds and no payments, a host who joined this
   month.

Astra confirmed what the plan rests on: twelve months already, cut in UTC, "sent" already after the payout fee,
one statement for each currency, and the sign-up name.

