# Phone apps, part 16c: a bank dispute's own screen

**Status:** a plan only. Written 27 November 2026 by the builder alone, from the code on `main`
after pull request 124. Part of plan 45. The founder decided on 27 November that a bank
dispute gets its own page in the apps ("yes on both"). It is built after parts 16 and 16b,
whose earnings screen it hangs on. Like every part it is read against the code once more on
the day it is built.

## For the founder: what this is

When a customer's bank takes a payment back and opens a dispute, the host is sometimes asked
what Connect should do: fight it, or give the money back. She has a short time for that, at
most 24 hours. Today she can only answer on the website. This part gives her the same page in
the app: what the dispute is about, where it stands, the two buttons while she may choose, and
what happened afterwards.

Example: Hana had a call with Tom on 3 December. On 20 December Tom's bank opens a dispute
over that payment. Hana's phone says "Connect has written to you." (part 12). She opens the
app, sees on her home screen that a bank dispute waits for her answer until 14:20 tomorrow,
reads what it is about, and presses "Fight it".

## What is there today (read in the code)

All of plan 47, built and merged. The page is `src/app/disputes/[id]/page.tsx` (483 lines),
its buttons are in `actions.ts` beside it, and the rules are in `src/lib/disputes/`.

- **Who has a page.** The host whose money the dispute is about, and the founder
  (`disputeForViewer` in `pages.ts`). The customer has none: he is told in his messages and
  reads about the payment on the page of what he paid for. Someone else's dispute and one
  that does not exist are both "not found".
- **What a dispute is about** (`ownerOf`, `aboutOwner` in `record.ts`): a call's card payment
  (also time added during the call), a membership's month, or a contribution's payment. A
  tip is a contribution here. `about.what("host", ...)` gives the words: "the payment for
  your call with Tom on 3 December", "a payment for Tom's membership with you (month 2)", and
  for a contribution or a tip words that name the project or the tip.
- **What the host's page shows.** A heading ("A bank's question about a payment" or "A bank
  dispute"); one sentence with the customer's name and what it is about; the amount; the
  bank's reason in plain words (`reasonWords` in `status.ts`); when it was opened; where it
  stands (`standingOf` gives five answers: waiting, with the bank, won, lost, closed; the
  page also tells an appeal apart, `isAppeal`, and a kind the bank takes no answer to,
  `noAnswer`). Then what it means for her money, by state, and, while the dispute is open,
  "Please do not contact the customer about it." All of these sentences are written inside
  the page.
- **The choice** (`canChoose` in `rules.ts`, `chooseAnswer` in `choose.ts`). She may choose
  only while all of this holds: it is a dispute and not a bank's mere question; the bank is
  waiting for an answer; it is one Connect asks her about (a dispute about the card network's
  own rules is left alone under a set amount, or always, as the founder has set it; and one
  the bank takes no answer to has nothing to choose); nothing was chosen or sent yet; and
  the stored moment `askUntil` has not come (at that exact moment the choice is over). When
  that moment is set, it is at most 24 hours after she is asked and, where the bank gave a
  deadline, never later than 3 days before it; sometimes there is no time to ask at all. The page shows that moment,
  says "If you do not choose by then, Connect fights it. Your first choice stands: it cannot
  be changed afterwards.", and has two buttons with a paragraph each: "Fight it" and "Give
  the money back". The press holds the dispute's row and reads the clock after it has it, so
  a press and the helper's "time is up" can never both decide. A refusal is a sentence for
  her (`ChoiceError`).
- **Afterwards** the page says what she chose, or that no choice was made in time, and what
  became of the answer to the bank (`AnswerLine`: sent, told the bank it does not contest,
  being sent, not ours, not known).
- **Money Connect takes back** after a loss is listed at the bottom of the page with the
  same objection box as on a debt's own page. In the apps that is part 16b's screen.
- **How a host gets to the page today:** from the message "From Connect" on her Messages page
  and its email (the menu shows "Messages (1)"); from her earnings box, where a share that a
  dispute holds back links to it (`disputePagesOf`), and where a take-back's row has "Read
  about this dispute". (A take-back from a dispute has no page of its own for a host: its
  address leads to the dispute's page.)
- **Only for the founder**, on the same page: what was sent to the bank, the bank's deadline,
  Stripe's number, the last error, "Allow paying again", and every button about a take-back
  except the host's own objection.
- **The apps today:** no screen for any of this. Part 12 (decision 2a, confirmed by the
  founder) makes the phone say "Connect has written to you." when a dispute over a call
  waits for the host's choice. Part 16b shows a take-back from a lost dispute, without the
  rest of the dispute.

## Decisions (the builder's; any can be changed)

1. **The host's view, and nothing of the founder's.** The app's answer is built field by
   field from what the page shows a host. Never in it: what was sent to the bank, the bank's
   deadline, the last error, the line about Stripe, and the founder's buttons. **The app
   never asks as a founder:** `disputeForViewer` lets a founder open any dispute, so the
   app's addresses always call it with "not a founder". A founder gets what any host gets:
   her own disputes, in the host's view.
2. **Which disputes: by what they are about** (the rule for the apps). A dispute over a call's
   payment is in the app. One over a membership's month is in the app while memberships are
   on for the apps, and left out while they are off. One over a contribution or a tip is
   never in the app: not on any list, not on the home screen, and asked for by its number it
   looks exactly like one that does not exist. Her way to those stays the email and the
   website. **The server decides this first, on every address:** before any detail is
   returned, before a choice is written, and before a refusal of `chooseAnswer` is passed
   on (so that "already chosen" or "the time is over" cannot be learnt about a dispute the
   app does not show).
3. **One shared function for the host's view.** The sentences that are written inside the
   website's page today (where it stands, what it means, what was chosen, what became of the
   answer, the two buttons' paragraphs) move into one function, and the page calls it. The
   app shows the same sentences. The scripts that read that page today must pass unchanged.
4. **Three addresses, on the functions that exist:** read one dispute (`disputeForViewer`,
   then decision 2); choose (decision 2 first, then `chooseAnswer` with its refusals as they
   come); and a short
   list of her disputes for the earnings screen (decision 6).
5. **Choosing asks once more.** The website's buttons act at once. On a phone a touch by
   mistake is easier, and this choice cannot be changed. So each button opens a sheet with
   the same paragraph and two buttons: "Fight it" (or "Give the money back") and "Not now".
   After a press the app reads the dispute again, whatever came back: an answer that was
   lost on the way shows as what was saved, not as an error.
6. **How she finds it in the app.** Three ways, all from the server:
   - **Her home screen says when one waits for her:** one line, "A bank dispute waits for
     your answer until [the moment].", that opens the screen. It is there only while
     `canChoose` says she may choose, for a dispute that is in the app by decision 2. The
     website has its Messages page for this; the apps show no messages "From Connect", so
     this line stands in for it.
   - **Her earnings screen** (part 16) links a share that a dispute holds back to this
     screen, as the website's box does, and gets a short list "Bank disputes": those that
     are not over, and the latest five that are. One line each: what it is about, the
     amount, where it stands. **A link is sent only for a dispute that is hers and that the
     app shows** (decision 2). The website's own lookup also finds the dispute behind a
     contribution's share; the app's answer has no link there, as "Other earnings" leads
     nowhere (part 16).
   - **The notification** of part 12, when touched, opens this screen for a dispute that
     waits for her choice, after asking the server again whether it is still hers and still
     waiting.
   And a take-back's screen (part 16b) leads here with "Read about this dispute", and this
   screen leads to each take-back of hers that part 16b lets her open, one by one (a
   dispute can stand behind several amounts; the app never passes on "the dispute's"
   take-backs as a group). The take-backs are not shown a second time on this screen.
7. **A paused host can still answer,** as on the website, where the choice needs a
   signed-in, open account and not an unpaused one: a pause must not cost her the answer to
   a bank. In the app that is the door's gate for a signed-in member. **Two different
   answers, as everywhere at the door:** a phone that is not signed in gets "not signed in"
   for every number; a signed-in person gets "not found", always the same one, for a number
   that does not exist, for someone else's dispute and for one the app does not show.
8. **Moments are shown in the phone's own time,** as part 08 does. The moment until which she
   may choose comes from the server (`askUntil`); the app counts nothing and never decides
   by its own clock whether the buttons are there. The sentence that says what the dispute
   is about holds the call's day, written for the time zone saved on her account; the app
   is sent the call's moment beside the words and writes that day in the phone's zone, so
   the two cannot name different days.
9. **No switch of its own.** Answering a bank is not a feature to be turned off. It follows
   the membership switch only in what decision 2 says.

## How it is tried

- The website's checks unchanged and green: `disputes-check`, `dispute-answers-check`,
  `dispute-takeback-check`, and the automatic tests.
- A new check script for the app's addresses, `scripts/app-disputes-check.ts`:
  - a host reads her own dispute over a call in each state (a bank's question; waiting for
    her choice; waiting but left alone; one the bank takes no answer to; with the bank; an
    appeal; won; lost; closed), with the sentences the website's page has;
  - no field of the founder's is in any answer;
  - the customer of the dispute and another host get "not found", the same as for a number
    that does not exist; a phone that is not signed in gets "not signed in"; a founder who
    is not this dispute's host gets "not found" too;
  - a dispute over a contribution and one over a tip: "not found" by its number, in no list,
    no line on the home screen, no link from the earnings screen, and choosing refused as
    "not found" whatever its state (open, already chosen, time over);
  - a dispute over a membership's month with memberships on for the apps (there) and off
    (as if it did not exist);
  - choosing "fight" and "give back"; choosing twice; a choice that is neither; choosing
    after the moment has passed, and for a dispute nobody is asked about (each refused with
    its sentence, nothing changed);
  - the home screen's line appears only while she may choose, and goes when she has chosen
    or the time is over;
  - the earnings screen's list: open ones first, at most five that are over;
  - a paused host reads and chooses.
- On the Android test phone, with Stripe's test mode and pictures: a dispute made with
  Stripe's test card for disputes, from the line on the home screen to the screen, the sheet,
  the choice, and the screen afterwards; a lost dispute with its way to the take-back; the
  screen in the dark look and with large text.

## What cannot be tried here

A real bank, and how long it takes to decide. An iPhone, until the iPhone build exists (part
20).

## Keeping the 4.9%

Nothing is sold and nothing is paid here. Decision 2 is the point to watch: a dispute over a
contribution or a tip must not reach a phone in any form, and the check script reads every
answer for that.

## Not in this part

- The founder's side of a dispute.
- The customer's side: he has no page on the website either.
- Messages "From Connect" as a screen of their own in the apps. The home screen's line and the
  notification stand in for the one message that has a deadline.
- Money taken back after a lost dispute: part 16b.

## For the day it is built

From Astra's check; none of it changes a decision above.

- Try a dispute over a membership's month in all three positions of the apps' switch, and a
  change of the switch between the notification arriving and its being touched.
- Try the exact moment `askUntil`, and a choice that was saved while its answer never reached
  the phone.
- Read the shared wording of "Give the money back" against part 16b: the 14 days before
  anything is taken run from the confirmed arrival of the notice's email.

## Astra's check (27 November 2026): "ready with changes", worked in

1. *The app must never ask as a founder, and must sort disputes out before it passes on a
   refusal.* Decisions 1 and 2.
2. *A link is itself about what it leads to.* Decision 6: no link for a dispute the app does
   not show, and take-backs one by one.
3. *An objection the founder typed in for the host is stored where her own would be.* Part
   16b, decision 4a, corrected in the same change.
4. *Part 12 named only one screen a notification can open.* Its decision 2a now names this
   one too.
5. *"Not signed in" and "not found" are two answers.* Decision 7 and the check script.
6. Smaller: how the page tells states apart, the exact moment the choice ends, where "Read
   about this dispute" is, and the call's day in the phone's own time. "What is there
   today"; decision 8.

## Read against the code on the day it is built (30 November 2026): the code-level plan

Read against `main` after pull request 147 (part 15b), and against the code-level plans of
parts 16 and 16b (the last sections of `16-a-hosts-earnings.md` and `16b-money-owed-back.md`
on their branches), which are built just before this part. **Where this section and the plan
above disagree, this section wins.** No new package and no migration. Before the first line is
written, the "As built" of parts 16 and 16b is read: this part hangs on their earnings screen
and on their screen for one amount owed back.

**For the founder, in plain words.** Hana is a host. Tom paid $40.00 for a call with her, and
weeks later Tom's bank opens a dispute over that payment. Hana's phone says "Connect has
written to you." She touches it, or opens the app and sees on her home screen "A bank dispute
waits for your answer until [time]." The screen tells her what the website's page tells her:
what the dispute is about, the amount, the bank's reason, where it stands. While she may
choose, it has the two buttons, "Fight it" and "Give the money back". She presses one, the app
asks once more, and her choice is saved. Later the same screen says what she chose, what
Connect sent the bank, and how it ended. A dispute over a tip or over a payment to her project
is not in the app at all; for that she has the email and the website, as today.

### 1. What the day's code changes in the plan's decisions

1. *A paused host may answer.* The website's page and its two buttons ask only that she is
   signed in (`requireUser`, not `requireActiveUser`), and decision 7 says the same: a pause
   must not cost her the answer to a bank. So both addresses are for "member". The brief for
   this section asked for "active" on the press; that would be a rule of the app's own
   (question 1).
2. *Memberships are never "off" for a host in the apps* (part 16, point 2: in every position
   of the switch a host sees her members). So a dispute over a membership's month is always
   in the app. Decision 2's "left out while they are off" falls away, and so do the tries
   "in all three positions of the switch". The notification for such a dispute is still made
   only while the switch is "on" (`mayWriteAbout`); that is part 12's and is not changed here
   (question 2).
3. *The sentence about the call already names its time zone:* "the payment for your call with
   Tom on Thursday, December 3 at 2:00 PM EST" (`whenFor`). It cannot be read as another day.
   So the second half of decision 8 is not built: the app shows that sentence as her email
   and the website show it, and is not sent the call's moment to write the day again. Every
   other moment (opened, "Choose by", when the answer went out) is sent as a moment and shown
   in the phone's own time (question 4).
4. *No link from a held-back line on the earnings screen.* Most disputes come weeks after a
   call, when Hana has long collected her share. Then her earnings have no line for it, and
   only the list "Bank disputes" can lead to the screen. That list is on the same screen, so
   the link on the line would be a second way to the same place. Part 16's line keeps the
   website's words, without a link (question 3).
5. *The take-back sentences on the website's dispute page stay in the page.* The app does not
   say them here (decision 6: take-backs are not shown a second time). Only that box's heading
   and its first sentence move to the shared file.
6. *The website's checks do not read the dispute page's text;* they ask the library's
   functions. "They pass unchanged" therefore proves little about the moved sentences. The
   new words file gets its own test, to the letter.
7. *One line of one website check changes.* `dispute-answers-check` touches the notification
   about a dispute and expects the sentence "The message is in your email ...". It then
   expects this part's screen.
8. *The dispute's number is Stripe's own.* The website has it in the page's address, so it is
   nothing new to a host. The app uses it as the address of the screen and never shows it.
9. *The wording of "Give the money back", read against part 16b:* it says "after a message
   with the amount and 14 days". That is not wrong, and it moves unchanged. The exact rule
   (14 days from the day the email was reported as delivered) is on part 16b's screen.

Decisions 1, 3, 4, 5, 7 and 9 stand as written; decision 6 stands but for point 4.

### 2. The build, file by file

**`src/lib/disputes/page-words.ts` (new, with a test).** What a host reads on the website's
dispute page, moved word for word. `src/app/disputes/[id]/page.tsx` and its `actions.ts` read
them from there. The founder's sentences stay written in the page. Nothing anyone sees on the
website changes. Where a sentence holds a moment, the moment is handed over as a moment.

- The two titles: "A bank's question about a payment" and "A bank dispute".
- The opening: "Tom's bank has asked about [what]." and "Tom's bank has opened a dispute over
  [what]."
- The four labels: "Amount", "The bank's reason", "Opened", "Where it stands".
- Where it stands, all nine: "The bank is waiting for an answer to its question." "The bank
  is waiting for an answer." "The bank is deciding by itself. It takes no answer to this
  one." "The bank is deciding. That can take up to three months." "The bank is looking at it
  once more (an appeal)." "It has ended: the payment stands." "It has ended: the bank decided
  for the customer." "The bank closed its question. It did not become a dispute." "It was
  closed without a decision by the bank."
- The choice: "What should Connect do?"; "Choose by [time]. If you do not choose by then,
  Connect fights it. Your first choice stands: it cannot be changed afterwards."; "Fight it"
  with its paragraph ("Connect sends the bank its record of this payment: ... If it decides
  for the customer, your share of it is no longer yours."); "Give the money back" with its
  paragraph ("Connect tells the bank that it does not contest the dispute. This is not a
  refund from you: the bank has already taken the $40.00 ... after a message with the amount
  and 14 days.").
- What was chosen: "You chose: fight it." "You chose: give the money back." "No choice was
  made in time (or there was no time to ask), so Connect fights it."
- What became of the answer, the host's five: "Connect sent the bank its record of this
  payment on [time]." "Connect told the bank that it does not contest this dispute on
  [time]." "Connect is sending its answer to the bank now." "Connect's own answer was not
  sent: the bank stopped waiting before it was due." "The bank has an answer or stopped
  waiting; whether it was Connect's own could not be confirmed."
- What it means for her money: "This is a dispute about the card network's own rules.
  Fighting one costs Connect 500 dollars each time, so Connect does not fight one of this
  size by itself."; "While this is open, the money for this payment cannot be collected. ...
  Please do not contact the customer about it."; "This dispute no longer holds the money for
  this payment back. Your earnings show when it can be collected." (in the app the word
  "earnings" opens her earnings screen); "Your share of the $40.00 the bank took back is no
  longer yours, ... nothing is taken for 14 days after that."; and "If you think something
  here is wrong, write to [Connect's support address]."
- From the box of take-backs, two things only: "Money Connect takes back" and "You had
  collected your share of this payment before the bank decided for the customer."
- What a press answers: "Saved. Connect sends the bank its record of this payment." "Saved.
  Connect tells the bank that it does not contest this dispute." "Something went wrong.
  Nothing was changed. Please try again."
- **Said by the app only:** "Not now", the list's heading "Bank disputes", and the home
  screen's line "A bank dispute waits for your answer until [time]."

The refusals of a choice stay where they are, in `choose.ts` ("Choose one of the two.", "This
has already been chosen. The first choice stands.", "There is nothing to choose here any
more: the time to choose is over, or the bank is no longer waiting for an answer."), and go to
the app as they are. The bank's reason stays in `status.ts` (`reasonWords`). The test of the
words file checks every state to the letter, and looks for "project", "contribut", "diary"
and "tip" in the file and must find none.

**`src/lib/disputes/pages.ts` (two small additions).** One new function, the host's short
list: her disputes that are not over, then the latest five that are. And the form a dispute's
number must have (letters, digits and underscores) moves here from the page's `actions.ts`,
so the website and the door use one.

**`src/lib/app-door/disputes.ts` (new) and its answer type `AppDispute` (in `types.ts`).** It
calls the website's own functions (`disputeForViewer`, always with "not a founder";
`aboutOwner`, `canChoose`, `planFor`, `standingOf`, `isAppeal`, `reasonWords`, `chooseAnswer`,
`debtsOfDispute`) and builds the answer field by field:

- `title`; `about` (the opening sentence);
- `facts`: the four labels with their values (the amount, the bank's reason, the moment it
  was opened, where it stands);
- `choose`, only while `canChoose` says yes at the moment of reading: the heading, the
  sentence with the moment `askUntil`, the two buttons each with its paragraph, and "Not
  now";
- `answered`: what was chosen and what became of the answer, when the website shows them;
- `means`: the paragraphs for her money, in the website's order, and the line with the
  support address;
- `takeBacks`, only when there are some: the heading, the one sentence, and for each
  take-back of hers that part 16b's door would open its amount, its number and part 16b's
  words "Read about this". Touching one opens part 16b's screen.
- *Never in any answer:* what was sent to the bank, the bank's deadline, the last error, the
  line "At Stripe", whether it is marked as a compliance dispute, what it does to the
  customer's right to pay, anybody's account number, and no email address but Connect's own
  support address.

**How anything about a project, a contribution, a diary or a tip is left out.** Every dispute
in the database names exactly one thing it is about, and the database itself enforces that.
One plain function (with its own test) looks at that and at nothing else, before anything
else is done:

- a call's card payment (time added during the call included): in the app;
- a membership's month: in the app (point 2);
- a contribution's payment, which is also what a tip is: not in the app. So is a dispute
  whose payment the code cannot name.

The same test stands in front of everything: the screen, the press, the list, the home
screen's line and the link from a take-back. A dispute that fails it is "Not found.", exactly
like one that does not exist or is somebody else's, and a press on it is refused the same way
before `chooseAnswer` is ever asked, so "already chosen" or "the time is over" cannot be
learnt about it. The short list leaves such disputes out in the database query itself, before
"the latest five" are picked.

What Hana then reads. She has two disputes: Tom's, over the $40.00 call, and one over a
$10.00 tip. On the website her earnings box leads to both pages. In the app the list "Bank
disputes" has one entry, Tom's. There is no "and 1 more", no count and no sum: the website has
no total of disputes either, each entry carries its own amount. **The totals of part 16 do
not change:** the tip's share is still counted inside "Not ready yet", in the one line "Other
earnings", which says "not ready yet" as always and never says why. If the tip's dispute
waits for her choice, the app says nothing: no line on the home screen and no notification.
The email and the website's page ask her, with the buttons there.

**Routes.**

- `GET /api/app/hosting/disputes/[id]`, gate "member": one dispute of the signed-in host.
- `POST /api/app/hosting/disputes/[id]/choose`, gate "member" (point 1), with "fight" or
  "give_back": first the test above, then `chooseAnswer`, exactly as the website's button.
  Saved: the website's sentence for that choice. Refused: the library's sentence, and nothing
  was changed. A fault: "Something went wrong. Nothing was changed. Please try again."
- `GET /api/app/hosting/earnings` (part 16's): one more field, `disputes`: the heading "Bank
  disputes" and, for each entry of the short list, its number, the opening sentence, the
  amount and where it stands. Nothing when the list is empty.
- `GET /api/app/home` (part 04's): one more field, `dispute`: the line and the dispute's
  number, only while `canChoose` says yes for a dispute that passes the test. With two such
  disputes it is the one whose time ends first.
- `GET` of one amount owed back (part 16b's): for one after a lost dispute, the dispute's
  number and the website's words "Read about this dispute".
- `noticeFor` in `src/lib/notifications/phone-notices.ts`: a touched notification about a
  dispute now answers with this screen and the dispute's number. It already asks afresh
  whether the dispute is still hers and still waits for her choice. (A copy of the app from
  before this part does not know that screen and would say "That notification is no longer
  open." That is acceptable only while no copy is in the stores; the builder checks that
  first, and otherwise leaves this step out.)

**The app.** `mobile/src/app/hosting/disputes/[id].tsx`, a shape check in
`mobile/src/lib/dispute-rules.ts` (with a test), the list inside part 16's
`mobile/src/app/hosting/earnings.tsx`, the line on the home screen
(`mobile/src/app/(tabs)/index.tsx`, `home-rules.ts`), the link on part 16b's screen, and one
more screen in `mobile/src/lib/phone-notice-rules.ts` (a dispute's number is not in the form
of the other screens' numbers, so it gets its own shape check). The steps:

1. The screen asks the server each time it comes to the front, and shows the waiting sign
   until the answer is there.
2. Hana reads the title, the opening sentence, the four facts, and what it means for her
   money.
3. While the server offers the choice, she sees "Choose by [time] ..." and the two buttons,
   each under its paragraph. The app never decides by its own clock whether they are there.
4. She presses "Fight it". The app asks once more, the way the earnings screen does, with
   the same paragraph: "Fight it" or "Not now". The same for "Give the money back".
5. On yes, the app sends her choice. Two quick presses are one request.
6. Whatever comes back, or nothing, the app says the server's sentence if one came and reads
   the dispute again. The buttons are gone once the server no longer offers them, and the
   screen says "You chose: fight it." A choice that was saved while its answer was lost on
   the way shows as that, because the screen always shows what the server has. An answer
   that arrives after she left the screen is not said on a later visit.
7. After a loss, the screen lists her take-backs; each opens part 16b's screen.

### 3. How it is tried

**`scripts/app-disputes-check.ts` (new),** through the app's addresses, with its own people,
removed at the end. The disputes are written into the database in each state. Sending the
answer to the bank is the website's helper, and `dispute-answers-check` tries that at Stripe.

- *Each refusal:* signed out, at every address ("Please log in."); a number that is not in
  the form of one; one that does not exist; Tom, the customer of the dispute; another host; a
  founder who is not this dispute's host (all "Not found.", read and pressed, and nothing
  changed); a choice that is neither of the two; a second choice (the first stands); a choice
  a second after `askUntil`; a choice on a bank's question, on a dispute nobody is asked
  about, on one the bank takes no answer to, on one already with the bank (each with the
  library's sentence, the row unchanged).
- *Each step:* Hana reads her dispute over a call in each state, with the website's
  sentences: a bank's question; waiting for her choice (the buttons and the moment); waiting
  but left alone (the sentence about the card network's rules, no buttons); one the bank
  takes no answer to; with the bank; an appeal; won; lost; closed. She chooses "fight" on
  one and "give back" on another: each is saved, read again without buttons, with "You
  chose: ...". After the helper's "time is up": "No choice was made in time ...". A dispute
  over a membership's month reads as that, in the switch's middle position too. A paused
  host reads and chooses. A lost dispute with a take-back lists it, and part 16b's screen
  for it leads back here. The home screen's line is there only while she may choose, and
  gone after her choice and after the time is over. The earnings list: open ones first, then
  at most five that are over. A touched notification about her dispute leads to this screen;
  somebody else's leads nowhere.
- *What no answer holds:* Hana with one dispute over a contribution and one over a tip, first
  alone and then beside Tom's, each open, each already chosen, each with its time over:
  "Not found." by number, a press refused as "Not found." with the row unchanged, nothing in
  the list, no line on the home screen. In every answer of the run, refusals included: none
  of the marked words the script wrote as what was sent to the bank and as the last error;
  not the bank's deadline; not "At Stripe"; no number of Stripe's but the dispute's own in
  its address; no email address but the support address; none of the words "project",
  "contribut", "diary", "tip".

**Unit tests:** the words file; the function that sorts disputes by what they are about; the
app's shape check; the app's notification rules with the new screen.

**The website's own checks, green:** `disputes-check`, `dispute-takeback-check`, `owed-check`
and the automatic tests of `src/lib/disputes/` unchanged; `dispute-answers-check` with its
one line changed (point 7). Part 16's `app-earnings-check`, part 16b's `app-owed-check` and
`app-home-check` stay green with the new field in each. Lint, the type check and the unit
tests, website and app.

**On the phones,** Android test phone and iPhone simulator, with pictures. One dispute made
in Stripe's test mode with its test card for disputes: the notification, the line on the home
screen, the screen, the question "Fight it" or "Not now", the choice, and the screen
afterwards. Then, from states written into the database: a bank's question; a lost dispute
with its way to the take-back and back; the list on the earnings screen; the screen in the
dark look and with large text.

### 4. Questions for the checker

1. The website lets a paused host choose, and decision 7 says the app must too. This section
   puts the press behind the gate "member", against the brief's "active". Is that right?
2. A dispute over a membership's month is shown in every position of the apps' switch,
   because a host always sees her members in the app. Its notification is only made while
   the switch is "on". Is that mix right, or should the screen and the home screen's line
   follow the notification's rule?
3. The earnings screen gets the short list "Bank disputes" and no link from a held-back line.
   Is the list alone enough, and are "all that are open, and the latest five that are over"
   the right ones to show?
4. The call's day in the opening sentence is written for the time zone saved on Hana's
   account, and it names that zone. The other moments on the screen are in the phone's own
   time. Is that clear enough, or must the day be written again for the phone, as decision 8
   first said?

## Astra's check of the code-level plan (30 November 2026)

Astra read the code-level plan against the code and said "ready with changes". It found the
server's rules sound: who may see a dispute, who may choose, and when the choice ends. Three
points had to be put right, and three smaller ones. All are taken. **Where this section and
the code-level plan disagree, this section wins.**

### The three that had to be put right

1. *The way from a held-back payment to its dispute was cut.* Hana loses the dispute over
   Tom's call before she has collected her share. Then five newer disputes of hers end. Tom's
   payment still stands under "Not ready yet", but his dispute has dropped off the list
   "Bank disputes", which keeps only the latest five that are over. There is no take-back
   that could lead to it either, because Hana never collected that share. On the website
   that very line leads to Tom's dispute. **Now** the short list stays as planned, and the
   line of a held-back payment gets its way back: under it stands "Read about this dispute",
   which opens the dispute's screen. Which dispute it is comes from the website's own lookup
   (`disputePagesOf`). The way is sent only for a dispute that is Hana's own and that the app
   shows. The one line "Other earnings" never gets one. This replaces point 4 of section 1.
2. *Hidden take-backs must be sorted out before the latest ten are picked.* Hana has one
   settled take-back about Tom's call, and then ten newer ones about tips are settled. If the
   tips were taken out only after the website's function has picked its latest ten, Tom's
   entry would be gone: a hidden tip would have changed what the phone says about a call.
   This is a point about parts 16 and 16b, on which this part stands. **Read in the code on
   the day:** part 16b was built exactly so. Its list names the kinds of payment to the
   database, before the ten are picked (`debtsOfHost` with the three kinds), and part 16's
   sentence "There is news about one of your past payments" is gone, with the list in its
   place. So nothing more is built here. This part's own lists follow the same order: the
   list "Bank disputes" leaves hidden disputes out in the database, before the latest five
   are picked.
3. *Tom's name could carry his email address to Hana's phone.* Tom has saved
   "Tom <tom@example.test>" as his name. The website writes that name twice into the opening
   sentence: "Tom's bank has opened a dispute over the payment for your call with Tom on
   ...". Copied as it is, the sentence would send his address to Hana, on the dispute's
   screen and in the list on her earnings screen. **Now** the app's door puts the name
   through the check the apps already have (`shownName`, from a host's members), in both
   places of the sentence. A name with an email address in it, or no name at all, reads "the
   customer": "the customer's bank has opened a dispute over the payment for your call with
   the customer on ...". The website keeps the name as it is.

### The four questions, as Astra answered them

1. *A paused host:* yes, reading and choosing are both for "member". The website's button
   lets a paused host choose, and the app's gate "member" is the same rule.
2. *A dispute over a membership's month:* yes, the mix stays. Hana sees such a dispute and
   can answer it in every position of the apps' switch, also from the line on her home
   screen. Its notification is made only while memberships are fully on for the apps (part
   12's rule). If the switch is turned down after the notification arrived, touching it leads
   nowhere, and Hana still answers from her home screen.
3. *The list:* all that are open and the latest five that are over are the right ones.
   "Latest" goes by the day a dispute ended, so one that ran for months and ended today
   stands at the top today. The list alone is not enough; point 1 above gives the held-back
   line its way.
4. *The call's day:* yes, naming the time zone is clear enough. The opening sentence stays
   as Hana's email writes it. The moment it was opened, "Choose by", and the moment the
   answer went out are written in the phone's own time, which names its zone too.

### Smaller, all taken

- *The box "Money Connect takes back" is there whenever she has a take-back for this
  dispute,* also after the bank has changed its mind and let Tom's payment stand. Each entry
  shows what was first owed, as the website's page does. Hana owed $12.38 and has paid it
  all: her entry reads "$12.38", never "$0.00".
- *The hidden tip in the check script gets its own customer, amount, date and number,* used
  for nothing else in the run. The script then looks for exactly those in every answer,
  beside the four forbidden words.
- *The exact moment the choice ends stays in the unit test that has it* (`rules.test.ts`
  tries a choice at the very moment `askUntil`, with a fixed clock). The check script tries a
  choice one second after it.

### Found sound, and kept

- *Who may see and who may choose.* The app never asks as a founder, so only the dispute's
  own host can read it. A hidden dispute, somebody else's and one that does not exist are the
  same "Not found.", for reading and for a press, before any refusal of the choice is passed
  on. The choice itself checks the host again with the dispute's row held, reads the clock
  there, and keeps the first choice. The 24 hours, the three days before the bank's deadline
  and the exact end are the server's rules.
- *What it is about, and the totals.* A tip given after a call belongs to the tip's own
  payment, so sorting by the disputed payment keeps its name, date, reason, number and
  deadline out. Part 16 still counts its share in the true totals. The sentence "Collecting
  is not possible right now" stays neutral, because the waiting message from Stripe can be
  about anyone's payment.
- *The wording and the money.* The bank's question, the nine sentences for where it stands,
  the choice or what stands in its place, and the five sentences for what became of the
  answer are all there. "Give the money back" records a choice for Connect; the bank has
  already taken the money. After a loss a share that was not collected stays held back, and a
  collected one can lead to a take-back, with its 14 days from the day the notice was
  reported as delivered. Part 16b's screen is the place for that.

### What this changes in "How it is tried"

- The earnings screen: a call's share that a lost dispute holds back, then five newer
  disputes that ended. The dispute is no longer in the list, and the line still leads to it.
  A held-back line whose dispute is somebody else's gets no way. "Other earnings" gets none.
- A customer whose saved name holds an email address: "the customer" on the dispute's screen
  and in the list, and the address in no answer.
- A dispute that was lost and then won, with a take-back that was paid in full: the box is
  there, and the entry shows the first amount.
- The hidden tip's own customer, amount, date and number are in no answer of the run.
- The list is ordered by the day a dispute ended.

## As built (30 November 2026)

Built by the plan's builder, as the code-level plan says with Astra's changes. No new package
and no migration.

**For the founder, in plain words.** Hana is a host. Tom paid for a call with her, and weeks
later Tom's bank opens a dispute over the $40.00. Hana's phone says "Connect has written to
you." She touches it and lands on the screen "A bank dispute". (If she opens the app herself,
the top of her home screen says "A bank dispute waits for your answer until Dec 21, 2:20 PM
EST.", and touching that line opens the same screen.)

The screen says: "Tom's bank has opened a dispute over the payment for your call with Tom on
Thursday, December 3 at 2:00 PM EST." Under it: the amount, the bank's reason, when it was
opened, and "Where it stands: The bank is waiting for an answer." Then "What should Connect
do?", "Choose by Dec 21, 2:20 PM EST. If you do not choose by then, Connect fights it. Your
first choice stands: it cannot be changed afterwards.", and the two buttons, "Fight it" and
"Give the money back", each under its paragraph. She presses "Fight it". The app asks once
more, with the same paragraph and two buttons: "Fight it" and "Not now". She presses "Fight
it". The app says "Saved. Connect sends the bank its record of this payment.", the buttons
are gone, and the screen now says "You chose: fight it." Later it also says what Connect
sent the bank and when, and how the bank decided.

On her earnings screen there is a new box, "Bank disputes": every dispute of hers that is
still open, and the latest five that are over. Each entry is the opening sentence, the amount
and where it stands, and touching it opens its screen. A payment under "Not ready yet" that
a dispute holds back has "Read about this dispute" under its line. If the bank decided for
Tom after Hana had collected her share, the dispute's screen has the box "Money Connect takes
back" with the amount and "Read about this", which opens part 16b's screen; that screen now
has "Read about this dispute", which leads back.

A dispute over a tip or over a payment to her project is not in the app in any form: not in
the list, not on the home screen, and not by its number. For those she has the email and the
website, as before. Her totals stay true: the tip's share is still counted in the one line
"Other earnings".

**What was built**

- `src/lib/disputes/page-words.ts` (new, with a test): what the website's dispute page tells
  a host, moved word for word: the two titles, the opening sentence, the four labels, the
  nine sentences for where it stands, the choice with both paragraphs, what was chosen, the
  five sentences for what became of the answer, what it means for her money, the heading and
  the first sentence of the take-back box, and what a press answers. It also decides which
  sentence belongs to which state, so the page and the app cannot decide that differently.
  `src/app/disputes/[id]/page.tsx` and its `actions.ts` read the sentences from there. What
  the founder reads stays written in the page. What a host reads on the website is the same
  as before, word for word.
- `src/lib/disputes/pages.ts`: the form a dispute's number must have moved here from the
  page's `actions.ts`, so the website and the app use one. One new function, `disputesOfHost`:
  a host's open disputes and the latest few that ended. The website's own lookup
  `disputePagesOf` now also hands back the dispute's number beside its page; the website
  reads what it read before.
- `src/lib/app-door/disputes-shown.ts` (new, with a test): the one plain test, `disputeInApp`.
  A dispute over a call's payment or over a membership's month passes. One over a
  contribution's payment, which is also what a tip is, never does.
- `src/lib/app-door/disputes.ts` (new) and the answer types `AppDispute`, `AppDisputeList`,
  `AppDisputeLink` and `AppDisputeChosen` in `src/lib/app-door/types.ts`: one dispute, the
  press, the short list, the home screen's line, and the ways that lead to the screen. Each
  answer is built field by field with the website's own functions, and never asked as a
  founder.
- `GET /api/app/hosting/disputes/[id]` and `POST /api/app/hosting/disputes/[id]/choose`: both
  for "member", so a paused host can read and choose, as on the website.
- `src/lib/app-door/earnings.ts` and `earnings-shown.ts`: the earnings answer carries
  `disputes` (the short list, or nothing), and a held-back line carries the way to its
  dispute (`dispute`, or nothing).
- `src/lib/app-door/home.ts`: the home answer carries `dispute` (the line and the dispute's
  number, or nothing).
- `src/lib/app-door/owed.ts`: the answer about one take-back after a lost dispute carries
  the way to that dispute (`dispute`, or nothing).
- `src/lib/notifications/phone-notices.ts`: a touched notification that asks her to choose
  now leads to the dispute's screen. No copy of the app is in the stores yet (part 20 is
  still a plan), so no older copy can be surprised by the new screen's name.
- The app: `mobile/src/app/hosting/disputes/[id].tsx` (the screen),
  `mobile/src/lib/dispute-rules.ts` (the check that an answer is whole, and what to say after
  a press; with a test), the list and the way from a held-back line inside
  `mobile/src/app/hosting/earnings.tsx`, the line on the home screen
  (`mobile/src/app/(tabs)/index.tsx`, `home-rules.ts`), "Read about this dispute" on
  `mobile/src/app/hosting/owed/[id].tsx` (`owed-rules.ts`), the new screen in
  `mobile/src/lib/phone-notice-rules.ts`, and the screen's entry in
  `mobile/src/app/_layout.tsx`.
- `scripts/app-disputes-check.ts` (new): see below. Four existing scripts have small changes
  for the new fields: `dispute-answers-check` (a touched notification now leads to the
  screen), `app-owed-check` (a take-back's answer has `dispute`, and the dispute's own number
  is the one number of Stripe's it may hold), `app-earnings-check` (the box has `disputes`)
  and `app-home-check` (the answer has `dispute`).

**How each of Astra's points was built**

1. *The way from a held-back line:* the earnings door asks the website's own lookup which
   dispute holds each named share back, then asks once which of those disputes are hers and
   pass `disputeInApp`. Only for those the line gets `{ id, read: "Read about this dispute"
   }`. The line "Other earnings" is made without ever looking a dispute up.
2. *Sorting before the latest are picked:* read in part 16b's code and found built
   (`debtsOfHost` with the three kinds). Nothing was added there. This part's list tells the
   database to leave out disputes over a contribution's payment before it picks the latest
   five.
3. *The customer's name:* the door builds the opening sentence itself, with the name put
   through `shownName` first, and uses that one sentence on the screen and in the list. Where
   the name does not pass, both places say "the customer".

- *The take-back box:* shown whenever she has a take-back for this dispute that part 16b's
  screen would open, whatever the dispute's state. The amount is what was first owed (what is
  still owed plus what was already taken by hand).
- *Latest by the day it ended:* the list's ended disputes are ordered by `endedAt`.

**The builder's choices (small, unconfirmed)**

- The line on the home screen stands in a marked box at the very top, and is touched as a
  whole.
- In the list "Bank disputes" an entry is touched as a whole, like a call's line on the same
  screen; there are no extra words for a link. Open disputes are listed newest first.
- The way from a held-back line and from a take-back's screen says "Read about this
  dispute", the website's own words for that way.
- The step that asks once more is in the page, as on the earnings screen: the chosen
  button's name and paragraph, the button, and "Not now". The plan said "a sheet".
- When her choice was saved and the reading after it does not reach Connect, the old screen
  with its buttons is taken down and the screen offers "Try again", as part 16b does after an
  objection.
- Where a customer's name does not pass the check, the sentence begins with a small letter
  ("the customer's bank has ..."), as the website's does for an account without a name.
- A new copy of the app expects the new fields from the server (`dispute` on the home
  screen, `disputes` and each line's `dispute` on the earnings screen, `dispute` on a
  take-back). An answer without them is treated as "could not reach Connect". The website is
  therefore put live before a new copy of the app is handed out.

**Not built, as the plan and Astra say:** the founder's side; the customer's side; a screen
for messages "From Connect"; the take-back sentences on the dispute's screen (they are on
part 16b's screen); the call's day written again in the phone's own time; a count or a sum
of disputes.

**Seen while building, and left alone:** part 16b's screen for one take-back writes the
customer's name into its opening sentence as the website does, without the name check of
Astra's point 3. A customer who saved an email address as their name would be shown with it
there. It is part 16b's sentence and was not asked for here; it is one small change in
`src/lib/app-door/owed.ts` if the founder wants it.

**Checked by the builder**

- The type check, website and app: passed.
- Lint of every file changed or added (website), and `expo lint` (app): passed.
- The website's unit tests: 1451 of 1451 passed, the 15 new ones among them. (In the first
  run the one test of shrinking a very large picture, `src/lib/projects/copy.test.ts`, ran
  into its 5-second limit; it passed alone and in the whole run that followed. This part
  does not touch that file or anything it uses. Part 16 saw the same.)
- The app's unit tests: 280 of 280 passed, the 13 new ones among them.
- The new unit tests: every sentence of the words file to the letter, in every state; that
  the words file holds none of the words "project", "contribut", "diary" or "tip"; that the
  website's page and its button read the sentences from the words file, and that the
  founder's sentences are still in the page; the test for which disputes the app shows; a
  held-back line with and without the way to its dispute; the app's check of one dispute, of
  the list and of a way; what the app says after a press that was saved, refused, or got no
  answer; the new screen among the notification rules; the new fields on the home, earnings
  and take-back answers.

**The check script (written by the builder, to be run by the reviewer)**

`scripts/app-disputes-check.ts` needs the shared test website, so the builder did not run
it. It writes each dispute into the database in the state it tries, and asks the app's
addresses. Its cases: signed out at every address; a number that is not in the form of one;
one that does not exist; Tom the customer, another host and a founder who is not the
dispute's host, each read and pressed, each exactly as "does not exist"; Hana's dispute over
a call in each state (waiting for her choice, a bank's question, a question that was
answered, left alone, no answer taken, with the bank, "give back" sent, time up, an answer
not Connect's own, one not confirmed, an appeal, won, lost, closed as a dispute and as a
question); a choice that is neither, "fight" saved, a second choice, "give back" saved, a
choice one second after the moment, and a choice on five kinds of dispute nobody may choose
in; the home screen's line with none, with two (the one whose time ends first), after her
choice and after the time is over; a touched notification about her dispute, about somebody
else's, and after her choice; the list (open ones first, the latest five by the day they
ended, one that ran for months and ended today); the held-back line that still leads to a
dispute no longer in the list, and one whose dispute is written as somebody else's; a
dispute over a membership's month while the apps' switch is "off" and "use only", with its
notification in "use only" and in "on"; a paused host; a lost dispute with a take-back paid
in full, the way there and back, and the same after the bank let the payment stand; a
customer whose name holds an email address; a host with only a dispute over a tip and one
over a contribution, each open, already chosen and with its time over (not found by number,
a press refused as not found, the rows unchanged, no list, no line); the same two beside
Hana's own disputes, and after ten newer hidden ones have ended. At the end, in every answer
of the run: none of the marked words written as what was sent to the bank and as the last
error, not the bank's deadline, no "At Stripe", nothing of a hidden dispute (its number, the
tip's own customer, amount, reason and moments, a project's name), none of the four words,
no number of Stripe's but her own dispute's, no email address but the support address, no
link.

It needs the always-on helper stopped: the helper would try to answer a bank about the
made-up disputes. The four changed scripts (`dispute-answers-check`, `app-owed-check`,
`app-earnings-check`, `app-home-check`) were changed and not run by the builder either.

**Checked by the reviewer (30 November 2026),** on a freshly started test website:

- `scripts/app-disputes-check.ts`: 90 checks, all pass. (Its first run had one failure, from
  the script's own check for the founder's label; that is fixed, see "Astra's look at the
  code" below.)
- Green: `app-owed-check` (79), `dispute-answers-check` (98), `app-earnings-check` (64),
  `app-home-check` (90), `disputes-check` (72).
- Lint, the type check and the unit tests, website and app: passed.

**On the phones: not walked.** The test accounts have no bank dispute, and making one needs
Stripe's dispute flow. The check script covers what the screen is answered and the choice,
through the app's own addresses. To be walked when a test host has a dispute.

## Astra's look at the code (30 November 2026)

Astra read the finished code and said "ready with changes". The server's protection of the
choice was found sound, and no way was found from a tip, a contribution, a diary or a project
to the dispute's screen, the list, the home screen's line or the notification. Five things
had to be put right, and five smaller ones. All are taken. The reviewer's first run of the
check scripts is worked in here too. **Where this section and the sections above disagree,
this section wins.**

**The reviewer's first run, on a freshly started test website**

Green: `dispute-answers-check` (98), `app-earnings-check` (64), `app-home-check` (90),
`disputes-check` (72). Two scripts had failures, and in both the fault was in the script, not
in what a host sees.

- *`app-disputes-check`: 83 passed, 1 failed.* The last look read "At Stripe" anywhere as
  the founder's line. Hana's take-back that was paid in full rightly says that a person at
  Connect made a reversal "at Stripe". This is point 3 below.
- *`app-owed-check`: 77 passed, 2 failed,* two checks next to each other: the first expected
  two notifications to be handed to Mona's phone, the next expected none. **What the builder
  found:** nothing in part 16c touches what these two checks try; the code they run is the
  same as on `main`. The two fit one cause. The script writes a notification and, in the very
  next step, asks the test phone "send what is due now". The row carries the database's
  clock, which counts in millionths of a second; the test phone's "now" counted in
  thousandths, cut off. So a row written an instant ago could count as "not due yet" and stay
  behind. It was then handed over one check later, where nothing was expected. That is one
  too few in the first check and one too many in the second, which is what failed. In every
  other place of these scripts another question to the database stands between the writing
  and the sending, so only this one place could trip, and only when the computer is quick.
  **This is the builder's reading of the evidence, not something that was seen:** the builder
  may not run the scripts. **What was changed:** the test phone's "now" is one thousandth of
  a second ahead (`scripts/phone-probe.ts`), so a row written just before always counts as
  due. And both checks now say how many notifications were handed over when they fail, so a
  second failure would tell.

**Taken, the five that had to be put right**

1. *Buttons that may no longer be true stayed on the screen.* Hana presses "Give the money
   back". Connect saves it, but her phone loses the answer and then cannot read the dispute
   again. The app put both buttons back. It did the same when Connect had said "the time to
   choose is over" and the reading after it failed. **Now,** whenever the reading after a
   press does not reach Connect, the old screen with its buttons is taken down, whatever the
   press answered. What the press answered is still said ("Saved. ..." or the refusal), and
   the screen says that Connect cannot be reached, with "Try again", which reads the dispute
   and never sends the choice a second time
   (`mobile/src/app/hosting/disputes/[id].tsx`, `mobile/src/lib/dispute-rules.ts`).
2. *The way to a take-back could show the customer's email address.* Ema has saved "Ema
   <ema@example.test>" as her name. Hana read "the customer" on the dispute's screen, touched
   "Read about this", and the take-back's screen named Ema with her address. This is the
   point the builder had left alone under "As built". **Now** the take-back's screen puts the
   name through the same check, in both places of its sentences: the name itself and the
   words for the payment ("... your call with the customer on ..."). The website writes the
   name as before (`src/lib/app-door/owed.ts`; `debtForPage` in
   `src/lib/disputes/takeback.ts` can be handed the check, and the website hands it none).
3. *The check for the founder's words failed on a host's own sentence.* See the reviewer's
   run above. The script now looks for the founder's line as it is written, "At Stripe:" with
   its colon, and still looks for the marked words, the bank's deadline and Stripe's numbers.
4. *A dispute's number sent to the wrong host could pass.* If Hana's earnings held the number
   of Olga's dispute, the last look took it out, because Olga rightly got that number
   elsewhere in the run. **Now** each kept answer is remembered with who asked. Only that
   host's own numbers are set aside, and only where a dispute's address is carried. Somebody
   else's number, or her own inside a sentence, is found like any other number of Stripe's.
   `app-owed-check` got the same correction.
5. *The check of the tip in her totals accepted a wrong amount.* "Other earnings, $0.00"
   would have passed. The script now reads what "Not ready yet" adds up to before Gil's tip
   and after, expects exactly $5.00 more, and expects the one line "Other earnings, $5.00:
   not ready yet" with nothing to open.

**Taken, the smaller ones**

- *The founder in the check script is now one the website itself counts as a founder:* on the
  list of admins, with the second login step marked as set up before this sign-in. The script
  asks the website's own rule (`countsAsAdminLogin`) and goes on only if it says yes. It was
  simple to make: two fields in the database.
- *The home screen's whole answers are read too,* for everything that belongs to this run's
  hidden disputes: their numbers, the tip's own moment, the projects' names, and the number
  of every payment the run made. (The home screen's answer also holds other people of the
  shared test database, so the four words are not looked for there; `app-home-check` does
  that with its own people.)
- *Which notification was handed over is read from its own row* ("taken" or "not wanted"),
  no longer guessed from two equal sentences. And Mona now gets one that really arrives while
  memberships are fully on; then the switch is turned down, and touched before she has
  chosen it leads nowhere, while her home screen still has the line.
- *The missing requests are there:* signed out, the take-back's address is asked too; in
  Hana's mixed case both hidden disputes are pressed. Every "nothing changed" now compares
  the dispute's whole row before and after.
- *The app draws the two buttons only when there is exactly one of each.* An answer with one
  button, with the same button twice or with a third is treated as "could not reach Connect"
  (`mobile/src/lib/dispute-rules.ts`).

**Found sound by Astra, and kept:** who may read and who may choose, with the choice written
under the row's lock; hidden disputes sorted out before the latest five are picked; the way
from a held-back payment to an older lost dispute; no way from "Other earnings"; the
take-back box after an overturned loss, with the first amount; membership disputes in every
position of the switch; the website's page and buttons saying and doing what they did before.

**Checked after these changes:** the type check, the lint of the changed files and the unit
tests pass, website (1451 of 1451) and app (279 of 279; two tests about what is said after a
press became one). `app-disputes-check`, `app-owed-check` and the test phone
(`scripts/phone-probe.ts`) were changed and not run by the builder; the reviewer runs them
again. The other scripts that use the test phone should be run once more too, since its
"now" changed: `dispute-answers-check`, `owed-check`, `payments-check`, `refunds-check`,
`tip-check`, `app-booking-check` and `app-calendar-check`.

## Changed on 30 November 2026: one time zone on the screen (plan 58)

Decision 8 ("moments are shown in the phone's own time") is replaced, for a dispute's own screen
and for the list on the earnings screen, by `plans/58-one-time-zone-on-a-screen.md`: the founder
saw the call's time in the account's zone and "Opened" and "Choose by" in the phone's zone on
one screen, and decided that every time there is in the account's own zone. The server now
writes each of them out in the emails' words, and the phone only shows them. The line on the
home screen still carries a moment, like every other time on the home screen. Everything else
in this plan stays as built.
