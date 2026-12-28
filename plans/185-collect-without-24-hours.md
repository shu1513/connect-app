# Plan 185: A host collects as often as something is ready

**Status:** built (branch `feat/collect-without-24-hours`). What was built, the reviews and the
checks are in `docs/module-record.md` under "Plan 185".

## What this is, and why

Since module 12 (15 November 2026) a host could press "Collect earnings" at most once in 24 hours,
counted from her last collection. The record gives no reason for that number; it was the founder's
decision of that day.

**The founder's decision (28 December 2026):** "remove the 24 hours and keep 25 cents every
collection". His reason: the host pays the collection charge herself, so nothing is saved by making
her wait. Uber and Lyft do the same for a driver's early cash-out: a fee for every press, several
presses a day (their pages were read that day; both charge $1.75 a press in the United States).

## What changes for a host

- **No wait between two collections.** Maya collects $50 at 10 AM. At 3 PM the money of another
  call is ready. The button is there again, and she can collect the $30.
- **Each collection still carries its charge**, as before: 25 cents in US dollars, Stripe's own
  price for a host who is paid in her own money. Maya pays it twice in that example.
- **Nothing says "collect again from …" any more.** The line beside the amount, the line under her
  last collection, the rule "Collect once every 24 hours." behind "Fees and how I am paid", and the
  refusal "Earnings were already collected in the last 24 hours." are gone.
- **A host who changed her country** and has earnings in two places reads "You can collect the rest
  separately." where it said "24 hours later".
- **One email line** (earnings the app sent by itself): "You can collect your earnings yourself with
  "Collect earnings" on your Hosting page." It said "once in 24 hours".
- **The "Become a host" page**, "When do I get the money?": "You can collect whenever money is
  ready." It said "once every 24 hours".
- **The Host Agreement**, section 7.1: "You can collect whenever more than 25 cents is ready. Each
  collection carries the collection charge (section 6.4)." The draft of 28 December 2026 had never
  been online (the live site answered 404 for it that day), so it was corrected in place, with its
  summary and tests.
- **The phone apps** show what the server says, so they change with the website and need no new
  version.

## What stays

- When money is ready: 24 hours after a call ends, later with a refund request, a dispute and so on.
  That is another rule and is not touched.
- More than the charge must be ready (more than 25 cents in US dollars).
- The app's own sends (a silent host after 90 days, a deleted account, money that waited 75 days in
  a host's own Stripe account) keep their own rhythm: a try a day, or every 30 days for a silent
  host. They never leaned on the 24 hours for that.

## A rule that was tried and taken out again

Before the founder decided, the builder told him one guard would be added for a host in the United
States: no new collection while an earlier one of hers still has a share without an answer from
Stripe. It was built, and Astra's check of the code showed what it would cost: when such an answer
cannot be found for a long time, she could collect nothing at all, for longer than the old 24 hours
ever held her. So it was taken out again.

What holds instead is what always held: a share whose transfer has no answer is held back by itself
("being sent") and is never taken by a later collection, and her other earnings do not wait for it.
A second collection while an older one was still unanswered was already possible before this
change, once the 24 hours were over. Nothing new can happen now; it can only happen sooner.

For money in a host's own Stripe account the guard stays as it was (plan 78): there the earlier
payment to her bank may have left the account without the books knowing.

## What the founder was told before deciding

For a host in the United States, Stripe pays her bank once a day on its own schedule. Two
collections on one day can end up in one bank payment: she then paid 25 cents twice and Stripe
charged once. He chose the simple rule (25 cents every collection), which is also what Uber and
Lyft do. His other idea, 25 cents only once a day, was set aside: now and then the app would have
paid 25 cents itself.

## Where the code is

- `src/lib/payments/rules.ts`: `COLLECT_EVERY_MS` and `canCollectAgainAt` are gone.
- `src/lib/payments/collect.ts`, `acceptCollection`: the check of the 24 hours is gone.
  `lastCollectionOf` gives back the collection alone.
- `src/lib/payments/uncollected.ts`, `claimTry`: no look at the 24 hours.
- `src/app/host/earnings.tsx`, `src/lib/app-door/earnings.ts`: no "too soon" case.
- Sentences: `earnings-box-words.ts`, `collect-refusals.ts`, `payout-email-words.ts`,
  `src/lib/profiles/become-words.ts`, `src/legal/documents/host-agreement/2026-12-28.ts`,
  `src/legal/versions.ts`.
- Check scripts: `payments-check.ts` (parts 20, 23, 24), `app-earnings-check.ts` (parts 5 and 8),
  `host-way-call-check.ts`.

## What is not built, and why (kept up to date)

- **A limit on how many times a day.** Uber allows 6 and Lyft 5. Not asked for, and nothing needs
  it: after a press nothing is ready until another share's time comes, and each press costs her the
  charge.
- **"25 cents once a day".** Set aside by the founder (see above).
- **"One collection at a time" for every host.** Built and taken out again (see above).
- **Showing an older collection that is still being checked.** Her screen shows her latest
  collection. When she collects again while an older one has a share without its answer, that share
  still stands under "Not ready yet" as being sent, and the older collection's own line is no longer
  in sight. It is rare (a lost answer from Stripe) and no money depends on it.
- **A collect line on the host's Home page.** The founder asked about it the same day; it is a
  question of its own and is not part of this change.
- **Translations.** The earnings sentences are not translated yet (the founder says when).
