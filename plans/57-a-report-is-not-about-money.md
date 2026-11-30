# A report is about safety, not about money (a change to plan 51)

**Status:** built on 28 November 2026 (first numbered 56; another plan took that number the same day). A plan, written 28 November 2026 by the builder from the founder's decision of that
day. It changes one rule of plan 51 ("End call now") and nothing else.

## For the founder: what this is

Since plan 51, a customer who ended a call with "End call now" paid for his whole booked time,
unless he then reported the host: then he paid only for the minutes the call had lasted. You
looked at that again on 28 November and said it is not fair to the host: one person's word,
true or not, takes most of her pay for the time she had kept free.

We went through several cleverer rules (believe a customer with a good record once a year,
believe a report when other customers have reported the same host) and you found them too
complicated. Your rule is:

> **If the customer ends the call, he pays for the time he booked. Reporting is about safety,
> not about money.**

An example. Cory books 30 minutes with Hana for $40 and presses "End call now" after 10
minutes. He pays $40 (as plan 51 reads "his whole booked time": Hana's time in the call, and
the rest of the booking if she was in the call when he pressed). If he also reports Hana, he
still pays $40. The report blocks Hana for him, reaches the team, and counts toward the
automatic pause (plans 52 and 53), as it does today. If something really went wrong, Cory asks
for a refund the ordinary way, and the host decides, as for every call.

## What is there today (read in the code on 28 November 2026)

- **The words a customer agrees to when he books already say only the new rule** (plan 51,
  decision 8a, version "2026-11-d"): "If you end the call yourself with 'End call now', you pay
  for your whole booked time ..." They never promised a lower bill after a report. So no new
  version of those words is needed.
- **The lower bill is promised in one place only:** the screen after "End call now", under
  "Report [name]" (`END_WORDS.reportLowers` in `src/lib/call-page/end-words.ts`, worked out by
  `endReportPreview` in `src/lib/safety/end-report.ts`), and in the thank-you after the report.
- **A report that lowers the bill writes one mark on the call** (`endReportEffect`: "minutes",
  or "whole" when the guard said no), in the report's own database step
  (`src/lib/safety/end-report.ts`); the one place that works out what is owed
  (`src/lib/payments/owed.ts`) reads that mark.
- **The guard** ("3 of his last 5 calls", `src/lib/safety/end-guard.ts`) and the message to the
  founder about a customer who reached it exist only because of that lowering.
- **The call's page and results** say "You reported [host] after ending it, so ... is charged
  only for the time the call lasted" or "Your report was saved. It does not change what this
  call is charged: ..." to the customer, and to the host only which rule the charge follows
  (`END_WORDS.money`).
- Nobody has booked a call for real yet (the payment account is a test account, the apps are in
  no store), so no call exists whose customer was told the old rule on that screen and has not
  reported yet. Test databases do hold calls that a report lowered.

## Decisions

1. **A report never changes what a call is charged. (founder)** A report made after "End call
   now" is saved, blocks, and reaches the team exactly as today. It writes nothing about the
   money, for any call, whoever pressed.
2. **Nothing promises a lower bill. (builder)** The line under "Report [name]" on the screen
   after "End call now" says instead, for a customer whose call is charged: "A report does not
   change what this call is charged." The thank-you after such a report says the same, and,
   while a refund can still be asked for on that call, that he can ask for one on the call's
   results. No sentence anywhere says that reporting lowers a charge.
3. **The guard and its message go. (builder)** With nothing to lower there is nothing to guard:
   `end-guard.ts`, the count of "3 of the last 5", and the message and email to the founder
   about a customer who reached it are removed, with their tests.
4. **A call that an earlier report did lower stays as it was charged. (builder)** The mark that
   is already on a call is still read where the money is worked out and where the pages say why
   (test databases have such calls; a database must never show a different amount for a call
   than before). Nothing writes that mark any more. The sentences for it stay.
5. **The host's page is as before. (builder)** She was never told about a report, and with
   decision 1 nothing on her page can change because of one.
6. **The refund paths stay. (as today)** The customer's ordinary refund request (while the
   server still takes one for that call), the host's own refund, and the founder's. The builder
   confirms in the code that a customer can still ask after "End call now", and says so here.

   **What the code says (read by the builder on 28 November 2026; nothing in it was changed).**
   Yes, he can, with one limit that matters here. One test decides it, `askBy` in
   `src/lib/refunds/requests.ts` (lines 174 to 183). The call's page asks it before it shows
   "Ask for a refund" (`src/app/calls/[id]/results/refund-request.tsx`, line 139), and the
   server asks it again, holding the call's row, when the request is sent (`askForRefund`, line
   207, called by `askRefundAction` in `src/app/calls/[id]/actions.ts`, line 153). It never
   looks at how the call ended or who pressed. So a customer who pressed "End call now", one
   whose host pressed, and the customer of a call that simply ran to its end are treated alike.
   A request is taken when all of this is true:
   - the call was not cancelled, and **its booked end has passed** (line 175 compares with the
     call's booked end, not with the press);
   - there is no request for that call yet (lines 176 and 177: one per call);
   - money of the call is on hold or was taken (line 179);
   - it is not later than 24 hours after the call's start, or sooner if a card hold would run
     out before that (lines 180 to 182, `moneyTiming` in `src/lib/payments/rules.ts`, lines 200
     to 212), with 3 minutes of leeway for a request sent in the last seconds.

   What follows from the first point: Cory, who ends a 30-minute call after 10 minutes, cannot
   ask during the 20 minutes that are left of his booking. The form appears on the call's page
   at the booked end. So the thank-you after a report says one of two things (the plan's
   builder added the second on reading this): while a request would be taken at that moment,
   "... you can ask for a refund on its results page."; while the booked time is still running,
   "... you can ask for a refund on its results page, once its booked time is over."; and
   nothing about a refund after that. One sentence for the website and the phone app: part 10b
   of plan 45 brings the refund request to the app's results. The host's own refund and the
   founder's (`refundPayment` in `src/lib/payments/actions.ts`, `giveTimeBack` for a member's
   call) do not look at how a call ended either.
7. **For the lawyer. (builder)** `docs/legal/end-call-now-proposed-wording.md` and the points
   about "End call now" in `docs/for-the-lawyer.md` are brought in line: the passage about a
   report lowering the charge and about the guard goes; one line says that the rule changed on
   28 November 2026 and why.
8. **Plan 51 gets a note** at its end that decisions 14, 16 and 17 are replaced by this plan.
   Its text is otherwise left as the record of what was built then.

## How it is tried

- `end-now-check`: the cases that expected a lowered bill now expect the whole booking after a
  report, the report saved and the block made; the cases about the guard and its message are
  removed; a call that already carries the mark is still charged by the minutes. Nothing about
  the host pressing, a press before the start, added time, or a member's call changes.
- `safety-check`, `app-room-check`, `app-calls-check`, `payments-check`, `refunds-check`,
  `member-calls-check` green.
- On the website and on the Android test phone: a customer ends a paid call, reads the screen
  of three choices (no promise), reports, reads the thank-you, and the call's page says the
  whole booked time is charged.

## Keeping the 4.9%

Nothing is sold here.

## As built (28 November 2026)

Built by a second Claude from a brief, on the founder's credits; the plan's builder read it,
ran the check scripts and made the two changes named in decision 6.

- **Removed:** the step that wrote the mark after a report, the question "would a report lower
  it", the guard of "3 of the last 5" with its tests, and the messages and emails to the
  customer and the founder that only the guard sent (`src/lib/safety/end-report.ts` and
  `end-guard.ts` are gone).
- **The money code changed by one moved line.** `lowers` (does the mark on a call mean "by the
  minutes") moved into `src/lib/payments/ended.ts`; `owed.ts` reads it there. Nothing writes
  the mark any more; a call that carries it keeps its amount and its sentences.
- **Who is told "A report does not change what this call is charged.":** the customer of a call
  ended with "End call now", whoever pressed, for which something is or may be charged; on the
  screen of three choices, on the report form, and in the thank-you. Nobody else, and nothing
  about money for any other report.
- **The promise was in more places than this plan said:** also on the report form (website and
  app) and in the customer's message when the guard said no. All are gone.
- **Checks:** `end-now-check` (a real hold: $40.00 taken after a report, the report saved and
  the block made; a call marked "minutes" by hand stays $13.33; four calls ended and reported
  in a row are all the whole booking and nobody is told; no report writes a mark),
  `safety-check` and `member-calls-check` (a member who ends and reports uses his whole booked
  time) pass, with lint, the type check and the unit tests.

## Astra's look at the code (28 November 2026): "ready with changes"

Astra found no path left by which a report changes what is owed, used from a membership,
refunded or collected; both old marks still give the lower amount; and a report still does
everything else it did (saved, the block, the calls still to come, the team, the automatic
pause).

Taken:

- *The thank-you could name a refund that will never be offered:* "once its booked time is
  over" was said by the clock alone, also for a call with nothing on hold and nothing taken.
  It is now said only when a request would be taken at the booked end.
- A comment in the money step and one line of the README still spoke of the old rule.

Not taken, with the reason:

- *"A report does not change what this call is charged." is also read by a customer whose call
  will cost nothing* (the host ended it before its start; nobody was charged). The sentence is
  true there too, and the lines above it say what is charged. Working out "can this call still
  cost something" only to leave a true sentence out is machinery for no harm.
- *The agreement drafts shown in the app still describe the rule from before plan 51* (the money
  waits for a review; the most that is charged is the time before the stop). That is plan 51's
  decision 24, unchanged: the drafts wait for the lawyer's words and go in once. It is on the
  lawyer's list.
- *The check script proves the refund sentence by its two parts, not through the report's own
  path:* a real report between the script's people would block them for the rest of the run.


## On the phone (28 November 2026)

Android test phone, as the customer of a paid call he had just ended early (a call staged by
hand in the test database: $40 on hold, 20 minutes of its booked time still to run):

- The screen of three choices says, under "Report Hana Host": "A report does not change what
  this call is charged." Above it, as before: "Because you ended it, your whole booked time is
  charged ...".
- The report form says the same sentence at its top.
- After sending a report: "Thank you. Your report is R-416. We will look at it, and you will
  not hear from this person through Connect again. A report does not change what this call is
  charged. If something went wrong on this call, you can ask for a refund on its results page,
  once its booked time is over."
- In the database afterwards: no mark on the call, the $40 still on hold, the report saved and
  the block made. (The report and the block were then taken out of the test database again, so
  that the two test people can go on being used.)

The website shows the same sentences from the same words; the check script reads them there.

## One exception, made on purpose (30 November 2026, plan 62)

This plan's rule stands: a report is about safety, not about money. On 30 November 2026 the
founder made **one exception** to it, in `plans/62-stand-in-hosts.md` (part 1): the report
"Someone else took my call".

An example. Lena books Mia and gets Tom, Mia's manager, on the call. Lena did not get what she
paid for, so this one report holds her money: nothing is charged for that call while Connect
looks into it. Staff then press one of two buttons. "Someone else took this call": Lena is
never charged, and gets her money back if it was already taken. "The host took this call":
Lena is charged as usual. If nobody decides by the cut-off that exists for money under review,
the hold is let go and Lena is not charged.

Every other reason stays exactly as this plan left it: the report is saved, blocks, reaches the
team, and changes nothing about what the call is charged. The sentence "A report does not
change what this call is charged." now ends, for a customer who may make that one report, with
"..., with one exception: if you report that someone else took your call, you are not charged
while Connect looks into it."
