# Phone apps, part 10: after a call (the results, the receipt, rating, following, the note)

**Status:** built on 28 November 2026 (see "As built" at the end). Written 20 November 2026 by the builder alone. Part of plan 45. Astra
checked the first draft ("not ready"); it was split in two (this part and 10b, refunds) and
every point is worked in (the list is at the end). Brought up to date on 27 November 2026,
after the website changed (that list is at the end too).

## For the founder: what this is

The page a person lands on when a call is over: how long they talked, what it cost or
earned, the rating, the follow box, the host's note, and the buttons that lead on.

**Left out:** the box about the host's project, and the tip box (off behind its switch).

## What is there today (read in the code)

`src/app/calls/[id]/results/page.tsx` (712 lines on 27 November):

- **Time:** three totals (the host's time, the customer's time, time together) and the
  stretches each was connected (`loadAttendance`, `countedSeconds`).
- **Money, one receipt for each payment of the call** (the call itself, each added time):
  what was held, charged, given back, and what is paid in the end; when the money will be
  taken (`moneyTiming`, `moneyPlan`: about a day counted from the call's start, sooner if the
  hold would run out, later while a refund request is open); membership time against
  card money; a bank dispute or a payment under review; a cancellation or a safety ending.
  What the record says is owed for each payment comes from one function that every money
  step also asks (`owedFor` in `src/lib/payments/owed.ts`, plan 51).
- **A call ended with "End call now"** (plan 51): a red box says who ended it and when, and
  which rule the charge follows, in sentences that differ by role (`END_WORDS` and
  `endMoneyFor` in `src/lib/call-page/end-words.ts`). A receipt whose charge includes "the
  rest of the booking" says so (the charge's reason is `customer_ended`). The customer's page
  says when his report lowered the charge; **the host's page never says that she was
  reported.** A call ended with the earlier button, "End call and report", keeps its own
  line; no new call can end that way.
  **Both people see those amounts. The host also sees Connect's fee, her share, and whether it
  has been paid out** (`currentSplit`). The customer never sees the host's share.
- **The rating** (`rateCallAction`, `myRating`, `ratingStateOf`, `RATING`): private, final,
  one per person per call; only for a call that is closed and complete, with at least 2
  minutes together, within 7 days of the call's end (the later end, if time was added). A
  call ended with "End call now" is rated like any other, by both people; only one ended
  with the earlier button is never rated (`oldStop` in `src/lib/ratings/rules.ts`).
- **Following:** Follow, Unfollow or "Don't follow" (a call that took place makes the
  customer follow by itself, plan 30), and the offer to be told when she is online.
- **The host's private note** about the customer (`NoteForm`), **Report**, **Block**,
  **"Book another call"** (for the customer, while the host's page can be asked and no block
  stands between the two; never after the earlier button), and, since plan 49,
  **"Write to [name]"** (`src/components/write-to.tsx`), shown to the two people of a call
  that was not cancelled and not ended with the earlier button, while messages are switched
  on.
- The refund box (part 10b). The project ask (`askAfterCall`), left out. The tip box (plan
  44). After "End call now" the tip box, the project ask and the automatic follow stay off.
- **Already in the app** (plan 51, built by another session): the screen with "Report",
  "Block" and "Neither" (`mobile/src/app/ended.tsx`, read from `/api/app/calls/[id]/ended`),
  a step that blocks the other person of a call and names only the call, and, on the app's
  page of a call that is over, the way to those choices. Because the app has no receipt
  yet, the line on that screen that points to the settled money names the website
  (`END_WORDS.moneyDoneApp`).
- Who may see the page at all is `callForViewer`: the two people of the call (and the
  founder, on the website).

## Decisions (the builder's)

1. **One address answers with what the page shows for this person**, through a shared function
   the page also uses, built field by field: no project ask, and no tip field unless the
   apps' tips switch is on. A person of the call sees the page; nobody else; the founder's
   extra view of it stays on the website.
2. **The money is shown exactly as the website shows it to that role** (a call's receipt is
   about that call, and its figures are the true ones, also when its share was collected
   together with other earnings; the app works out no "as if"): the amounts held,
   charged, given back and paid to both; the fee, her share and the payout state to the host
   only. One receipt per payment. Every figure is the server's.
3. **Small addresses, on the same functions:** rate; save the note; follow, unfollow, "don't
   follow", "tell me when she is online". **Report and Block are not built again** for a
   call that took place or was ended: this screen leads to plan 51's screen of three
   choices, which the app has, with its report form and its block step. **A cancelled call
   has no such screen** (the server's reading for it answers "nothing to say after its
   end"), while the website's results page still offers Report and Block for it. So for a
   cancelled call this screen opens part 09's report form and the block step directly, and
   the check script proves that both work for one. "Book another call" is offered only when
   the server says so (the host's page can be asked, and no block stands between the two),
   and opens the host's page.
3a. **From the three choices on to the rating.** The website's page after "End call now"
   leads a person who may still rate on to the rating; the app's answer for that screen
   leaves that out today. With this part the answer says whether a rating is open for this
   person, and "Neither" (or coming back from Report or Block) lands on this screen with the
   rating in view.
4. **A rating cannot be changed,** so the app asks once more before sending it.
5. **Tips:** when plan 44 is merged, the shared function gains the tip box for the website.
   The app's answer includes it only if both tip switches allow it, and the tip addresses
   refuse the app otherwise. The apps' switch is born off (part 01).
6. **The receipt** is this screen; there is no file to download in this build.
6a. **What the team typed is not sent to the apps.** Where the website shows words a person
   at Connect typed freely (they can be about anything, a tip or a diary post included), the
   app shows a fixed sentence in their place, "The reason is in the email we sent you, and
   on the website.", and keeps everything else: the figures, the decision, the deadlines,
   the right to object. On this screen that is the reason the team gave
   for a refund.
7. **"End call now" is shown with the server's sentences,** by role: who ended the call, the
   rule the charge follows, the reason on a receipt, and for the customer that his report
   lowered the charge or did not. The app's answer for a host holds nothing about a report
   against her; the check script looks for that in the answer itself, not on the screen.
8. **Once this screen exists, the lines after "End call now" point to it.** Both of them:
   the one for money that is still to be taken, and the one for money that is settled (the
   app's answer replaces the second with the website's name today,
   `END_WORDS.moneyDoneApp`). Changed in the same pull request; and the app's page of a call
   leads to the results as the website's does ("See the details").
9. **"Write to [name]"** belongs to part 17b (its decision 20: built with whichever of the
   two parts comes second). If 17b is not built yet, the app's answer has no such field and
   the screen no such button.

## How it is tried

- Check script: the answer for a finished call as customer and as host, and "not found" for a
  stranger; the host's share and the fee are in the host's answer and not in the customer's;
  no project and no tip field; one receipt per payment for a call with added time; a member's
  call; a cancelled call; a call ended for safety; rating inside and outside each of its
  conditions, and a second rating refused; a call ended with "End call now" by the host and
  one ended by the customer (the box, the reason on the receipt, both can rate, no tip
  field, no automatic follow); one where the customer's report lowered the charge (said in
  his answer, absent from hers); a call ended with the earlier button (never rated); a
  cancelled call (Report and Block both work from this screen); "Book another call" absent
  when the host's page cannot be asked and when there is a block.
- `ratings-check`, `follow-check`, `extend-check`, `member-calls-check`, `tip-check` and plan
  51's `end-now-check` unchanged and green.
- On the Android test phone, with pictures: both sides of a finished call, with and without
  added time; rating; the note; follow and unfollow; block.

## Keeping the 4.9%

Nothing is sold here. The two things on the website's page that could bring a store's cut,
the project ask and the tip, are absent from the app's answer, and the server refuses them
to the app.

## Astra's check (20 November 2026): "not ready", now worked in

1. *Refunds were muddled and included a founder-only action.* Moved to part 10b and put right.
2. *What each side sees of the money* was put too loosely. Decision 2 says it role by role.
3. *Missing:* the three time totals, one receipt per payment, membership time against card
   money, disputes and reviews, "Book another call", Report, "Don't follow", the offer about
   being online, and the rating's full conditions. Added.

## Brought up to date (27 November 2026)

Read again against the code on `main` after pull request 123. What changed in this plan:

1. *"End call now" (plan 51) changed what the page says about the money and who may rate.*
   "What is there today"; decisions 7 and 8; the check script.
2. *Report and Block already exist in the app,* built with plan 51. Decision 3 no longer
   builds them.
3. *"Write to [name]" is on the website's page* (plan 49). Decision 9 leaves it to part 17b.
4. *Plan 44 (tips) is merged.* Decision 5 stands as written: the tip field only if both
   switches allow it.

Not changed, and looked at: money Connect gives back after a host has collected (plans 46
and 50) shows on the receipts as "given back" like any refund, from the same function; what
the host then owes is on her earnings screen (part 16b), not here.

This plan is read against the code once more on the day it is built.

## Astra's check of this update (27 November 2026): "not ready", worked in

1. *The way to Report and Block failed for a cancelled call.* Decision 3.
2. *The way on to the rating was lost after "End call now".* Decision 3a.
3. *Both of the lines about money have to point here, not one.* Decision 8.
4. *"Book another call" must follow the host's page and a block.* Decision 3.
5. *Not taken:* removing the tip field for good. Decision 5 stands: the field exists only
   while both tip switches are on, and the apps' switch is born off (part 09a, decision 4,
   says why).

## Read against the code on the day it was built (28 November 2026): three changes

1. **Nothing about a tip is built** (decision 5 said: a field only while both switches are
   on). The apps' switch for tips is off and stays off, and the app has no tip screen, so a
   field would be a thing nobody can see or try. The app's answer has no tip field, the app no
   tip box, and no address about a tip is opened to the app. If a store ever allows tips, the
   tip box for the app is a piece of work of its own.
2. **The refund box stays with part 10b.** This part sends nothing about asking for a refund
   and no message that went with one; a receipt still shows what was given back, as figures.
   So decision 6a (a fixed sentence in place of what a person at Connect typed) has nothing to
   do here yet.
3. **"Write to [name]" is left to part 17b** (decision 9 already said so).

## As built (28 November 2026)

**Who built it.** A second Claude, started from the terminal on the founder's credits with a
written brief, wrote the first version in one run (26 minutes); the builder of this plan read
it, ran the check scripts, walked the phones and made the changes named below.

**What was built,** decision by decision:

- *1:* one address, `/api/app/calls/[id]/results`, built field by field
  (`src/lib/app-door/results.ts`) from one reading that the website's page now uses too
  (`gatherResults` in `src/lib/call-page/results.ts`), with one words file for both
  (`src/lib/call-page/results-words.ts`). Always read as "not the founder": only the call's two
  people get an answer.
- *2:* one function writes each receipt for the website and the app (`receiptWords`). Connect's
  fee, the host's share and the payout are rows of the host's answer only; the app's builder
  also hands a customer's receipt no split at all.
- *3:* two new steps, `rate` and `note`. Following, unfollowing, "don't follow" and the email
  about being available already had addresses by the door (part 05); the screen uses those.
  "Report" and "Block" lead to the screen of three choices where a call has one; a cancelled
  call, and one that is not over yet, get the report form and the block step from this screen.
- *3a:* the answer for the screen of three choices says whether a rating is open, and leads to
  the results; "Neither", and "Done" after a report about a call, land there.
- *4:* each number of stars comes with its question from the server ("Give Maya 4 stars? A
  rating cannot be changed afterwards."), asked before anything is sent.
- *7:* the "ended" line and a receipt's reason are the server's sentences by role; a host's
  answer never says that she was reported.
- *8:* the line that sent the app's reader to the website for the settled money is gone
  (`END_WORDS.moneyDoneApp`); the app's page of a call that is over or cancelled has "See the
  details", and the call's own screen leads to the results when the call is over.

**The website's page** (`src/app/calls/[id]/results/page.tsx`, 712 lines before, 435 after)
now draws its times, receipts, rating box, follow box, "ended" lines, record and connected
periods from the shared reading and words. Left on the page as they were: the founder's own
view, the project box, the tip box, "Write to", the refund request box, the host's own
give-back form, a refund's message, the Report link and the Block button.

**Different from the plan, or the builder's own reading:**

- *No message with a refund reaches the app,* the host's included: a line says how much, by
  whom, and where it stands.
- *The sentence about when the money is taken names a refund request when one is open* ("or
  sooner when the host answers the refund request"). It is the website's fixed sentence about
  the call's money, sent word for word.
- *A member's receipt says "membership" whatever the apps' switch,* as part 09b left "paid
  from your membership": a thing about a call is shown as it truly is.
- *"See the details" is only on a call that is over or cancelled.* The website also has a
  "Results" link on every call's page; not copied.
- *The labels "Following", "Unfollow" and "Follow" exist twice,* in the words file for the app
  and in the website's own button, which was left alone.
- *Nothing a person at Connect typed is in the answer.* The one note a receipt can carry (why
  nothing was charged) is always a fixed sentence written by the system; read in the code.

**Checks.** `app-results-check` is new (82 checks). One of its own lines was wrong and was put
right: it looked for the word "reported" in a host's whole answer, and every answer's record
says its times are "as reported by the video service". `app-calls-check` and `app-room-check`
follow the new fields. The scripts that read the website's results page pass unchanged:
`ratings-check`, `follow-check`, `end-now-check`, `refunds-check`, `tip-check`,
`payments-check`, `member-calls-check`. Lint, the type check and the unit tests pass for the
website and the app.

## On the phones (28 November 2026)

**Android test phone, as the customer:** a call with two payments (the call and 10 added
minutes): both receipts, the record with its three totals, and when each was connected; no
fee, share or payout anywhere. A call both had been in: the rating box, 4 stars chosen, the
question "Give Hana Host 4 stars? A rating cannot be changed afterwards.", sent, and "You gave
Hana Host 4 stars." in its place. "Don't follow", then "Follow", then the offer of an email
when she is available. "Report or block" opened the screen of three choices, and "Neither"
came back to the results. A cancelled call: its line, "Nothing was charged for this call.",
and "Report" and "Block" on the screen itself. The call's own page: "See the details".

**As the host** (a copy of a paid call with the two test people's roles swapped, made by hand
in the test database): "you are the host", and under "Paid by the customer" the rows "Our fee
$0.95", "Your share $12.38" and "Payout: Not collected yet. Ready to collect from ...".

**iPhone simulator:** the same screen for the call with two payments, with the follow box as
the Android phone had left it.

Not seen on a phone: the host's notepad on this screen (the check script saves and reads a
note; the box itself is part 07's, walked there); a member's call; a call ended with "End
call now" (the check script reads every sentence of those).

## Astra's look at the code (28 November 2026): "not ready", five and seven points

Astra found no word, figure or who-sees-what changed on the website's page by the rework.

Taken:

- *A customer could read a host's account name* where the host has no page of her own (only a
  test call can have such a host). A customer knows a host by the name on her page and by
  nothing else: such a host is "the host" now, on the website's page and in the app.
- *"Waiting for your rating" on the home page led nowhere.* Plan 04 left that link to this
  part: each call there opens its results. Pressed on the Android phone.
- *The record lost its seconds on the phone.* The booked times and the connected periods are
  written to the second, as on the website ("10:27:40 AM → 10:47:40 AM").
- *"Neither", and "Done" after a report, put a second copy of the results over the first.* They
  go back to the results that are there. Tried: Back then leaves the results in one press.
- *Two lines of the check script:* the "no fee, no share" test no longer trips over a call's
  number that happens to hold the letters "fee", and a failure prints the error's own words,
  never the whole thing Stripe sent with it.

Not taken, with the reason:

- *A host could work out that she was reported from her sentence changing* (from "the whole
  booking" to "your time in the call up to that moment") *when the amount stays the same.* The
  sentences are plan 51's, and the website's page has shown them since: the app shows what the
  website shows. Changing what a host reads there is a decision about plan 51, for the
  founder, not a repair in this part. *(Put to the founder.)*
- *A rating could be sent a second time if the page cannot be read again after it was saved:*
  the server keeps the first and refuses the second.
- *The question before blocking, on a call still to come, says "your other calls":* nothing
  leads to the results of a call still to come.
- *Three more lines of the check script* (the email offer, both tip figures in both answers,
  a Stripe cancellation that fails while cleaning up): small, and the same in its siblings.

## CodeRabbit (28 November 2026): four remarks, one taken

- *Taken:* two more lines of the check script could trip over a call's number that happens to
  hold the letters "fee"; all three now set such numbers aside first.
- *Not taken, three remarks about the shared reading* (`gatherResults`): reading the payments
  and their refunds in one database snapshot, taking "a refund was asked for" from one of the
  two readings of the request instead of the other, and handing the page's clock to the
  attendance reading. All three describe the website's page exactly as it read before this
  part: the reading was moved, not rewritten, so that what the website shows cannot change
  with it. Each needs two things to happen in the same instant, and the next reading of the
  page puts it right; nothing here takes or moves money.

