# Plan 95: the line over the calendar says the week in plain words, and the all-time total

(Number 94 is taken by the plan for "Available hours", which another session is writing.)

Over the calendar on the home page stood: "2 calls hosted in these days · earned $0.00 so far".
On 7 December 2026 the founder said this is unclear, and asked whether the all-time amount
should stand there instead. Fable drew choices; the founder chose, and corrected the words twice.

## What the founder decided

1. **The week in plain words, and the all-time total beside it** (the founder's "choice 1"):
   `This week: 2 calls, $10.00 scheduled · All time: $1,240.00 earned`.
2. **Never "$0.00 earned".** A part that is nothing is left out.
3. **Money still to come is "scheduled"**: "$10.00 scheduled". Not "expected", not "to be
   earned", not "calls scheduled".
4. **A finished call's money stays under "scheduled" until its card is charged** (a day or two
   after the call), and moves to "earned" then. So an amount never disappears in between.
5. **On the website and in the phone apps.**

The four cases the founder saw and accepted:

- Calls over and paid: `This week: 2 calls hosted, $40.00 earned · All time: $1,240.00 earned`
- Booked, or not charged yet: `This week: 2 calls, $10.00 scheduled · All time: $1,240.00 earned`
- Some of each: `This week: 4 calls, $40.00 earned, $10.00 scheduled · All time: $1,240.00 earned`
- Only free calls: `This week: 2 calls · All time: $1,240.00 earned`

## Fable's choices (not confirmed one by one)

- **Which calls are counted.** Every call she hosts that has a part in the days in view, over or
  not. (Before, only the ones that were over.) A cancelled call is never on the calendar, so it
  is never counted.
- **"hosted" is said** only when every one of those calls is over and nothing is scheduled:
  "2 calls hosted". Otherwise "2 calls".
- **"Scheduled" is her share**, after the fee, so it matches what later stands as "earned". It
  is worked out from the booked price with the fee terms written on the payment
  (`splitCharge`, `feeTermsOnCard`), the same rule the charge itself uses. It is the most the
  call can bring: a call she attends only in part is charged less.
- **What adds to "scheduled":** a card payment that is held (also time added during a call, and
  one that waits for the founder's decision), and the price of a booked call whose card has not
  been confirmed yet, while the call is not over.
- **What adds nothing to "scheduled":**
  - a call started with "Available now", which is paid for after the call and has no fixed
    length: nothing is known before it is over. It counts as a call. Once its money is held or
    charged it is counted like any other;
  - a call booked with a membership: its money is the membership month's, and the share of it
    depends on the month, not on the call alone. It counts as a call, and what it brought stands
    under "earned" once the time is used;
  - a call that is over and whose card was never confirmed: it will not be charged;
  - money a customer owes after a card payment that did not go through.
  - more time that was asked for during a call and is not accepted (yet);
  - for a call stopped with its red button: anything beyond the price of the time before the
    stop.
- **The first words.** "This week" when the seven days in view hold today; "These 7 days" for
  another week; "These 3 days" where three days are shown (the phone apps, and the website on a
  narrow screen).
- **All time** is shown alone when no call of hers is in view, and left out while it is nothing.
  (What it counts: see "The founder's second decision" below.)
- **"Today"** on the button between the arrows stays "Today".
- "so far" is gone: "scheduled" says it. "from the calls shown" stays, for the rare week with
  more calls than are loaded.

## Not built, and why

- **Money taken back after a lost bank dispute is not taken off** the week's or the all-time
  figure. It never was taken off the week's figure; the Earnings page shows it.
- **An exact "scheduled" for a member's call.** See above.

## The founder's second decision: "All time" counts everything (7 December 2026)

The first build counted calls only. Fable asked whether tips, project money and membership
months should be counted too; the founder answered: **"Count everything."**

So "All time" is now everything she has earned on Connect as a host: her share of every charge
that is hers, after the fee and after refunds that have gone through.

- her calls (a late cancellation that was charged included);
- her members' months: time that expired unused, and the one payment of a month that was
  charged in her own name;
- tips, and contributions to her projects.

The week's part of the line still speaks of calls only: "This week: 2 calls, …".

Fable's choices here:
- **The words stay "All time: $1,240.00 earned".** No second name is needed now that the figure
  is what a reader takes it to be.
- **The phone apps show the same figure.** Their rule is that a tip or a project is never named
  and nothing about one is shown, while a host's totals stay true (as "Ready to collect" on the
  earnings screen already counts them in). The line is one sum and says nothing of where any
  part came from.
- Whose a payment is, is decided as the Earnings page decides it: by its call, else its
  membership, else its contribution (`src/lib/home/earned-all-time.ts`).

## Astra's reading (7 December 2026)

Astra read the finished change and named six points. Fable decided which to take.

Taken:
- **More time asked for during a call was counted before the host answered.** Its payment is
  there before the answer. Now such a payment counts only once that time is part of the call.
- **A call stopped with its red button** was counted at its whole booked price. Now only the
  price of the time before the stop counts: that is all the founder may charge after the review.
- **The all-time total was read with two questions to the database.** A refund arriving between
  the two could have a charge counted twice for one look at the page. Now it is one question.

Not taken, and why:
- **A charge that arrives while the page is being put together** can stand under "scheduled" and
  in "All time" for that one look. The page asks the database many questions one after another,
  as it always has; the next look is right (the apps look again every minute).
- **A host whose only call ever was a late cancellation that was charged, and who has nothing
  else on her calendar,** sees no calendar and so no line. The line belongs to the calendar; the
  Earnings page shows her money.
- **A new app with a server from before this plan** would say "1 call hosted" for a finished call
  whose money is still held. The server is always brought up to date before an app is built.

## How it is built

- `src/lib/home/earned.ts`: `scheduledFrom`, the rule for what adds to "scheduled" (plain logic).
- `src/lib/home/list-calls.ts`: each hosted call is handed `scheduled: { cents }` when something
  is to come.
- `src/lib/home/calendar.ts`: `hostedTotal` counts every hosted call and adds up "earned" and
  "scheduled"; `totalWords` makes the words for the website and the apps alike.
- `src/lib/home/earned-all-time.ts`: the all-time figure, one question to the database, asked
  once by the home page's gathering (`gather.ts`).
- `src/components/calls-calendar.tsx`, `src/app/page.tsx`: the website's line.
- `src/lib/app-door/home.ts`, `types.ts`; `mobile/src/lib/home-rules.ts`,
  `mobile/src/home/calendar.tsx`: the same line in the apps. An app from before this change
  keeps working: what it reads is still sent.

## For the lawyer

"$10.00 scheduled" names money that may never be charged in full (the customer does not come,
the call is cut short, the card is not confirmed). Asked in `docs/for-the-lawyer.md`.
