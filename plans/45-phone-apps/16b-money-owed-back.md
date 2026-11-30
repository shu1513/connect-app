# Phone apps, part 16b: money a host owes back, and "I think this is wrong"

**Status:** a plan only. Written 26 November 2026 by the builder of plan 46 (the agreements), on
the founder's word of that day, from the code on `main` after pull request 106. Part of plan 45.
**Not yet checked by Astra:** like every part of plan 45 it is read against the code once more,
and shown to Astra, just before it is built. The phone-apps build is paused before part 09b on
the founder's word; this plan does not change that, and nothing is built from it yet.
Read again on 27 November 2026 by the builder of the phone apps, against the code on `main`
after pull request 123 (the list is at the end).

## For the founder: what this is

Sometimes a host has already collected her share of a payment, and afterwards Connect gives the
customer a refund, or a bank dispute over that payment is lost. The host then owes her share
back. The website tells her, waits 14 days, and gives her a button, "I think this is wrong",
that stops everything until a person at Connect has answered her (plans 46 part 3a, and 47).

The apps show none of this yet. This part adds it: a list on the host's earnings screen, one
screen for each amount owed back, and the same button.

## What the founder said

- 26 November 2026, about this gap in the apps: "let the mobile session know about it and
  build the plan for it".

## What is there today (read in the code)

All of it is in `src/lib/disputes/takeback.ts` and `takeback-rules.ts`. The code calls an
amount owed back a "take-back".

- **Four causes** (two when this was written; the other two came with plan 50 on 27
  November). A refund Connect gave after the host collected a call's payment (plan 46); a
  tip or a contribution that Connect refunded after she collected it (plan 50, part 1); a
  member's call whose time Connect gave back after she collected it (plan 50, part 2); and
  a lost bank dispute (plan 47). `debtForPage` says in words what each is about: "the
  payment for your call with [name] on [day]", "a tip for the call on ...", "a contribution
  to ...".
- **Not every debt is taken by the app.** One from a *refund*, for a payment made before the
  host held a published Host Agreement (today that is every payment, since the agreements
  are drafts), is written down in the state "waiting": she is told, and a person at Connect
  settles it with her; the app never takes it. One from a *lost bank dispute*, whatever
  agreement she held, is in the state "told" and takes the way described below. So is one
  from a refund, but only when the app can show that she had accepted the published Host
  Agreement in time for that payment; where that cannot be shown, or the charge cannot be
  matched, the debt stays "waiting". **A debt can be
  objected to while it is "told", and only then:** the 14 days are the earliest moment of
  taking, not the end of her right to object. And money can also be owed the other way:
  when more was taken than turned out to be owed, the rest is hers and is given back.
- **The notice.** The host is told by email and on the website's Messages page. Nothing is
  taken before 14 days after that email was reported as delivered (`NOTICE_MS`).
- **The objection.** While a take-back only has its notice (`canObject`: status "told"), the
  host can object once, with 10 to 2,000 characters (`objectToDebt`). Its day is then removed,
  the founders are told, and nothing is taken until a person at Connect answers. After the
  answer it is taken no earlier than 3 days after the answer's email arrived, or it is called
  off.
- **Where a host sees it on the website.**
  - The earnings box on `/host` lists them (`debtsOfHost`: everything still open, and the
    latest ten that were taken or settled). **One that was called off is not in that list.**
    Its host is told on the Messages page and by email, and its own page still opens from
    the link there.
  - One from a refund has its own page, `/debts/[id]` (`debtForPage(id, "host", user)`): what
    was refunded, to whom and why, her share before and after, what she owes, where it
    stands, her objection and our answer. The sentence for each state is written inside the
    page.
  - One from a lost dispute is shown on the dispute's page, `/disputes/[id]`, with the same
    button (`objectToDebt` with the dispute's number).
- **The states a host can see:** told, with or without a day; the email not confirmed as
  delivered; objected; answered; a person at Connect is checking something; being taken;
  Stripe could not take it yet; taken; settled outside the app; called off; "this refund did
  not go through after all"; and money taken on top that is hers and comes back.
- **The founder's buttons** (hold, answer, call off, send again, settle, account for a
  reversal made by hand) are on the website's admin side.
- **The apps.** Part 16 (earnings) was planned before any of this existed. The apps have no
  Messages screen and no dispute page.

## Decisions (the builder's; any can be changed)

1. **It belongs to the earnings screen.** It is built together with part 16, or straight
   after it. The earnings screen lists what is owed back as the website's box does: the
   amount, where it stands, and the day it would be taken. **The app's list also shows the
   latest ones that were called off** ("Called off. Nothing is owed for it."). The apps have
   no Messages screen, so without that a take-back a host had seen would simply vanish, and
   she could not open it again to read how it ended. (CodeRabbit found this in the plan's
   review. The website's own list stays as it is.)
2. **One screen, "Money owed back", for one amount, whatever its cause.** For a refund:
   everything the website's page shows the host. For a lost dispute: the take-back's own
   facts (what it is about, the amount, where it stands, her objection, our answer). The rest
   of a dispute's page is not in the apps; see "Not in this part".
3. **One shared function for the host's view.** Choosing the sentence for each state moves out
   of the two website pages into one function, and both pages call it. The app shows the same
   sentences. The scripts that read those pages today must pass unchanged.
4. **The app's answer is built field by field** (part 16's rule), never the whole record. Left
   out: the founder's notes, Stripe's own words about a refusal, any number of Stripe's, and
   the founder's view. A founder who is also the host sees the host's view in the app.
4a. **What the team typed is not sent to the apps.** Where the website shows words a person
   at Connect typed freely (they can be about anything, a tip or a diary post included), the
   app shows a fixed sentence in their place, "The reason is in the email we sent you, and
   on the website.", and keeps everything else: the figures, the decision, the deadlines,
   the right to object. On this screen that is the team's reason for
   the refund and its answer to her objection. Her own objection is hers and is shown, **when
   she wrote it herself.** When she objected by email, a person at Connect types a note of
   it into the same place (`holdDebt`); those are the team's words, and the website shows
   them under "What you wrote". The app shows such a note as "We have your objection, sent
   by email." and not the typed words. (The record of who held the take-back tells the two
   apart.)
5. **Two addresses:** read one take-back, and object to it. Somebody else's and one that does
   not exist look the same.
6. **The objection.** The box is shown only when the server says an objection is possible.
   The server judges the text (10 to 2,000 characters). If sending fails, what she typed stays
   on the screen. After any answer, or none, the app reads the take-back again; "we already
   have your objection" after a lost answer is shown as where it stands, not as an error.
7. **No "are you sure".** An objection takes nothing and stops the taking, and it cannot be
   sent with an empty box.
8. **Days and times** are shown in the phone's own time, as part 08 does.
9. **A take-back about a contribution or a tip is not in the apps at all** *(rewritten after
   Astra's check of 27 November; the first version called it "other earnings")*. Such
   take-backs exist since plan 50. Even without a name, an entry with its state, its day and
   an objection box is *about* one contribution or one tip, and "Other earnings" (part 16,
   decision 5) is a nameless total, never an entry. So:
   - **The server sorts by what the money was for before anything else:** before asking
     whether a host has any take-back, before picking the latest ten, before answering one,
     before taking an objection. One about a contribution or a tip gives the app nothing:
     not in the list, not in a count, and asked for by its number it looks exactly like one
     that does not exist.
   - **Her way to it stays whole elsewhere:** the email, the website's page, and the
     objection button there while the debt is "told" (one that is "waiting" goes through
     support, as on the website).
   - **A member's call** given back by Connect is in the apps while memberships are on for
     them, named as a call; while they are off it is left out in the same way.
   - **What counts is what the refunded or disputed payment was for,** nothing else. Money
     owed back for a call is shown as it truly is, also when that call's share was once
     collected together with a contribution.
   - **One bank dispute can stand behind several amounts.** The app's addresses work with
     one take-back of the signed-in host, never with "the dispute's" debts as a group.
   - In the list, one that is over (taken, settled, called off) is told apart from money
     that is owed now, in words and in order: what is owed comes first.
   - **Money that is still owed to her** (more was taken than was owed, or a dispute was
     decided for her after all) stays in the list until she has really received it, however
     old the take-back it belongs to: the "latest ten" is a limit for what is over, never
     for what is open in either direction.
10. **Notifications (a proposal for part 12's list):** two more events, the notice of a
    take-back and our answer to an objection. On a locked screen they say only "Connect has
    written to you about your earnings". A notification is never the notice itself: the 14
    days count from the email's arrival, as today.
    *Taken up on 27 November* as part 12's decision 2a: the notice of money owed back for a
    call, and our answer to an objection, are two of the few causes that make the
    notification "Connect has written to you." (it says nothing about earnings). One about
    a contribution or a tip makes none. Once this part is built, touching one opens this
    part's screen for that take-back.
11. **The founder's side stays on the website.**

## Keeping the 4.9%

Nothing is bought here, and nothing is paid in the app: the amount is taken from the host's
Stripe balance by Connect, as on the website. Decision 9 is the point to watch: nothing about
a project may appear.

## How it is tried

- The website's checks unchanged and green: `payments-check --payouts`, the bank-disputes
  check, the automatic tests.
- The part's check script for the app's addresses: the list and the screen in each state named
  above; somebody else's take-back; an objection that is too short, too long, sent twice,
  sent after the answer, sent after the money was taken; one from a lost dispute; that no
  field of the founder's is in any answer; one about a contribution and one about a tip
  (nothing in the list, nothing in any count, "not found" by its number, an objection
  refused as "not found", for a host who has no other take-back and for one who has); one
  about a member's call, with memberships on and off for the apps; one in the state
  "waiting" (its sentence, no day, no objection box); a lost dispute behind two amounts (the
  app reaches only the signed-in host's own); money owed to the host after too much was
  taken.
- On the Android test phone, with pictures: the list; the screen before and after an
  objection; our answer; taken; the phone offline while the objection is sent, with the text
  still there.

## Not in this part

- **A bank dispute's own page in the apps.** A host has a short time (at most 24 hours, less
  when the bank's deadline is near) to choose "Fight it" or "Give the money back" (plan 47),
  and that choice is on the website only. It is more urgent than
  anything here, and bigger. Proposed as a part of its own (16c). **The founder decided on
  27 November 2026: yes.** It is part 16c.
- **The Messages screen** in the apps (plan 49 says "phone apps later").
- **Someone who is no longer a host** has no earnings screen in the app. They have the email
  and the website.
- A host paying back what she owes through the app (not on the website either).

## Read again (27 November 2026)

By the builder of the phone apps, against `src/lib/disputes/takeback.ts`,
`takeback-words.ts`, `src/app/debts/[id]/page.tsx` and the earnings box as they are on `main`
after pull request 123. What was added:

1. *Two more causes* (plan 50, parts 1 and 2). After Astra's check: those about a
   contribution or a tip are not in the apps at all. "What is there today", decision 9, the
   check script.
2. *The state "waiting",* and that only "told" can be objected to; a debt from a lost
   dispute does not wait. "What is there today" and the check script.
3. *Decision 10's proposal* is now part 12's decision 2a.
4. Part 16 now says from its side that the two are built together, and what the earnings
   screen says if part 16 is merged first (part 16, decision 6).

Still to do before it is built: Astra's check, and one more read against the code of that
day. The sentences of each state are still written inside the website's pages, so decision
3 (one shared function) stands as written.

## Read against the code on the day it is built (30 November 2026): the code-level plan

Read against `main` after pull request 146 (part 15), and against part 16's own code-level
plan (the last section of `16-a-hosts-earnings.md`), which is built just before this part.
**Where this section and the plan above disagree, this section wins.** No new package and no
migration. Before the first line is written, part 16's "As built" is read: this part stands
on its earnings screen and on its function that sorts money by kind.

**For the founder, in plain words.** Maya is a host. Ben paid her for a call, she collected
her share, and afterwards Connect gave Ben $20.00 back. Maya now owes her share of that,
$12.38. In the app, her earnings screen says so under "Money you owe back, or that was taken
back", in the website's words, with the day from which it is taken. She touches "Read about
this" and reads the whole story on one screen. If she thinks it is wrong, she types why and
presses "I think this is wrong". From that moment nothing is taken until a person at Connect
has answered her. That is all this part builds. Money owed back for a tip or for her project
is not in the app at all; for that she has the email and the website, as today.

### 1. What the day's code changes in the plan's decisions

1. *A paused host may object.* The website's button asks only that she is signed in
   (`objectDebtAction` uses `requireUser`, not `requireActiveUser`). An objection takes
   nothing and stops a taking, so a paused host must not lose it. Both addresses are
   therefore for "member". The brief for this section asked for "active" on the press; that
   would be a rule of the app's own, so this section follows the website (question 1).
2. *The app's list is the website's list* (`debtsOfHost`): everything still open, and the
   latest ten that were taken or settled. Two things the plan added are not built. Decision
   1's "the latest ones that were called off": the website's list has none, and part 16
   already says so (its point 6). Decision 9's "stays in the list until she has really
   received it": the code keeps no record of the day she received money back, and the
   website does not do it either. One that was called off still opens by its number (from a
   touched notification) and says "Called off. Nothing is taken, and nothing is owed for
   it." (question 2).
3. *Memberships are never "off" for a host in the apps* (part 16, point 2). So money owed
   back for a member's call is always shown, as a call. Decision 9's "left out while they
   are off" and the check case "memberships on and off" fall away. Whatever the checker
   answers to part 16's question 2 holds here too.
4. *The website words a take-back in three places, not two:* the list in the earnings box,
   the page of one from a refund (`/debts/[id]`), and a paragraph on the bank dispute's own
   page. Decision 3 becomes: the host's sentences of the first two move to one file. The
   dispute's page is not touched (its screen is part 16c). The app's one screen uses the
   sentences of `/debts/[id]` for both causes.
5. *The server's half of decision 10 is built* (part 12): the notice, and our answer to her
   objection, already make the notification "Connect has written to you." Touched today, it
   shows one sentence. This part makes it open the screen.
6. *One bank dispute behind several amounts needs nothing of its own.* `objectToDebt`
   already works with one take-back and its own host. The check case is "somebody else's
   take-back".

Decisions 2, 4, 4a, 5, 6, 7, 8 and 11 stand as written.

### 2. The build, file by file

**`src/lib/disputes/owed-words.ts` (new, with a test).** What a host reads about money she
owes back, moved word for word out of two website files. `src/app/host/earnings.tsx`,
`src/app/debts/[id]/page.tsx` and `src/app/debts/[id]/actions.ts` read them from there.
The founder's sentences stay written in the page. Nothing anyone sees on the website
changes. A day is handed over as a day, not as words: the website shows it as it does today,
the app in the phone's own time.

- *From the earnings box:* the heading "Money you owe back, or that was taken back"; one
  function for an entry's sentence ("$12.38 is owed back: you had collected your share of a
  payment that Connect then refunded. Connect asks Stripe to take it from your Stripe balance
  from [day]. If you think this is wrong, you can say so on its page; nothing is taken then
  until we have answered you.", with its other endings: "the customer's bank then took
  back", "not before 14 days after our email about it reached you", "not before 3 days after
  our answer to your objection reached you by email", "We could not reach you by email about
  this ...", "... and you told us this is wrong. Nothing is taken until we have answered
  you.", "... Connect does not take it by itself; a person at Connect will write to you
  about it.", "is being taken back now.", "was taken back from your Stripe balance on
  [day].", "It has since turned out not to be owed: a person at Connect gives it back to
  you.", "Another $1.00 was taken on top of it: a person at Connect gives that back to
  you.", "was settled with Connect outside the app. Nothing more is owed for it."); and the
  link's words, "Read about this".
- *From the page of one take-back, the host's side only:* the title "Money owed back after a
  refund" / "after a lost bank dispute"; "Connect has given Ben $20.00 back for [which
  payment]. You had already collected your share of that payment, so the money came from
  Connect."; "Why Connect decided this refund: "; "Your share of that payment was $24.76
  before this refund and is $12.38 after it. What you owe back: $12.38." with its other
  labels ("What you still owe back", "What you owed back", "What had been written as owed
  back") and "(It is less than the difference: ...)"; one function for where it stands
  ("From [day], Connect asks Stripe to take it back from your Stripe balance. Until then
  nothing is taken.", and the sentences for: no day yet, the email not confirmed, waiting,
  objected, answered, being taken, taken, paid in full, settled, called off); "Stripe could
  not take it back yet. It is tried again once a day."; "A person at Connect is checking
  something about this one. Nothing is taken until they have."; the sentences for money
  that is hers and comes back, and for "This refund did not go through after all."; "What
  you wrote: " and "Our answer: "; the box's label "If you think this is wrong, tell us why.
  Nothing is taken until a person at Connect has answered you." and its button "I think
  this is wrong"; "If you think this is wrong, write to [Connect's support address]."; and
  what the press answers, "We have your objection. Nothing is taken until a person at
  Connect has answered you."
- *From the notice email* (`takeback-words.ts`), for one after a lost dispute: "The dispute
  Ben's bank had opened over [which payment] is lost: the bank decided for the customer and
  took the money back from Connect. You had already collected your share of that payment."
  That sentence stands twice in the file today; it becomes one small function there, and the
  screen reads it. The emails do not change.
- **Said by the app only:** "The reason is in the email we sent you, and on the website."
  (in place of the reason a person at Connect typed, and in place of our typed answer), and
  "We have your objection, sent by email." (in place of a note a person at Connect typed).

The refusals of an objection stay where they are, in `takeback.ts` ("Please say in a
sentence or two why you think this is wrong.", "Please keep it under 2,000 characters.",
"We already have your objection. ...", "We have answered your objection. ...", "This can no
longer be objected to here. Please write to us."), and go to the app as they are. The test
of the words file checks every state to the letter, and looks for "project", "contribut",
"diary" and "tip" in the file and must find none.

**`src/lib/app-door/owed.ts` (new) and its answer types (in `types.ts`).** It calls the
website's own functions (`debtsOfHost`, `debtForPage`, `objectToDebt`, `canObject`) and
builds each answer field by field.

- *In part 16's earnings answer,* the field `owed` takes the place of `news`: the heading,
  and for each entry its number, its sentence and the link's words. Nothing when the list
  is empty. Part 16's one sentence ("There is news about one of your past payments ...") is
  removed.
- *`AppOwed`, one take-back:* `title`; `lines` (the paragraphs above, in the website's
  order); `object` (the box's label, the button's words, and the two lengths 10 and 2,000),
  only while the server would take an objection (`canObject`: it only has its notice);
  `write` (the line with Connect's support address), where the website shows it: waiting,
  or answered.
- *What the team typed* (decision 4a): the refund's reason and our answer are never read
  into the answer; the fixed sentence stands there. Her own objection is shown under "What
  you wrote: ". When the record says a person at Connect held it for her (the founder's
  action "take-back held for an objection" on this take-back), the typed note is not shown,
  and "We have your objection, sent by email." stands there.
- *Never in any answer:* the founder's notes, what Stripe said when it refused, any number
  of Stripe's, the payment's number, how the amount was worked out inside, and no email
  address but Connect's own support address.

**How anything about a project, a contribution, a diary or a tip is left out.** The
website's list mixes them in: a take-back about a tip stands there beside one about a call.
Every take-back names the share it was taken from, and that share has a kind in the
database. The door asks part 16's sorting function about that kind, and about nothing else,
before it does anything:

- a call (paid by card or with a member's time) or expired member time: in the app;
- everything else, a kind this code does not know included: not in the app. Not in the
  list, and asked for by its number it is "Not found.", exactly like one that does not
  exist or is somebody else's. An objection to it is refused the same way, and nothing is
  changed.

The same test stands in front of all three: the list, the one screen, the objection. (The
website's function picks its "latest ten" first and the door sorts afterwards. A host with
many old take-backs about tips may so see fewer than ten finished ones; nothing more is
done about that.)

What Maya then reads. She owes $12.38 back for her call with Ben, and $4.75 back for a tip.
The website lists both. The app lists one entry, the $12.38. There is no "and 1 more", no
count and no sum: the website has no total of money owed back either, each entry carries
its own amount. **The totals of part 16 do not change:** "Ready to collect", "Not ready
yet" and her last collection are what they were, because money owed back is never taken
out of a collection; it is taken from her Stripe balance. The app says nothing about the
tip's $4.75; she has the email and the website's page for it, with its button.

**Routes.**

- `GET /api/app/hosting/earnings` (part 16's), gate "member": now with `owed`.
- `GET /api/app/hosting/owed/[id]`, gate "member": one take-back of the signed-in host.
- `POST /api/app/hosting/owed/[id]/object`, gate "member" (point 1), with her text:
  `objectToDebt`, exactly as the website's button. Taken: the website's sentence for that.
  Refused: the library's sentence, and nothing was changed. A fault: the website's
  "Something went wrong. Nothing was changed. Please try again."
- `noticeFor` in `src/lib/notifications/phone-notices.ts`: a touched notification about
  money owed back now answers with this screen and the take-back's number. (A copy of the
  app from before this part does not know that screen and would say "That notification is
  no longer open." That is acceptable only while no copy is in the stores; the builder
  checks that first, and otherwise leaves this step out.)

**The app.** `mobile/src/app/hosting/owed/[id].tsx`, a shape check in
`mobile/src/lib/owed-rules.ts` (with a test), the list inside part 16's
`mobile/src/app/hosting/earnings.tsx`, and one more screen in
`mobile/src/lib/phone-notice-rules.ts`. The steps:

1. On her earnings screen Maya reads the list where the website has it, under her last
   collection. Each entry is its sentence and "Read about this".
2. The screen for one take-back asks the server each time it comes to the front, and shows
   the waiting sign until the answer is there.
3. She reads the paragraphs. While the server offers the box, she sees it with its button.
   The button does nothing while the box is empty; the server judges everything else.
4. She presses "I think this is wrong". There is no "are you sure". Two quick presses are
   one request. If sending fails, what she typed stays on the screen.
5. Whatever comes back, the app shows the server's sentence as a plain notice and reads the
   take-back again. The box is gone once the server no longer offers it. An answer that
   arrives after she left the screen is not said on a later visit.

### 3. How it is tried

**`scripts/app-owed-check.ts` (new),** through the app's addresses, with its own people,
removed at the end. The take-backs are written into the database in each state; the taking
itself is the website's, and `owed-check` tries it at Stripe.

- *Each refusal:* signed out, at all three addresses; a number that is not one; one that
  does not exist; somebody else's take-back, read and objected to (both "Not found.", and
  nothing changed); one the helper wrote as "nothing owed"; an objection that is too short,
  too long, sent twice (one objection, and the second is told "We already have your
  objection."), sent after our answer, sent after the money was taken, sent to one that is
  waiting.
- *Each step:* told without a day, and with a day; the list's sentence for each; the
  objection taken: its day is gone, the founders are told, the list and the screen say so,
  and her words are shown; a paused host reads and objects; one a person at Connect held
  for her by email (the fixed sentence, and not the typed note); answered (the fixed
  sentence in place of the answer, the line with the support address, no box); being
  taken; taken; settled; called off (opens by its number, is not in the list); the refund
  that did not go through after all; money taken on top that is hers; one after a lost
  bank dispute (its own opening sentence, "the customer's bank then took back" in the
  list); one for a member's call (named as a call); a touched notification about one
  (leads to this screen), and somebody else's (leads nowhere).
- *What no answer holds:* Maya with one take-back about a tip and one about a contribution,
  first alone and then beside one about a call: nothing in the list, "Not found." by
  number, an objection refused and the row unchanged. In every answer of the run, refusals
  included: none of the marked words the script typed as the refund's reason, as our
  answer, as the founder's note and as Stripe's refusal; no number of Stripe's; no payment
  number; no email address but the support address; none of the words "project",
  "contribut", "diary", "tip".

**Unit tests:** the words file; `takeback-words.test.ts` unchanged; the app's shape check;
the app's notification rules with the new screen.

**The website's own checks, unchanged and green:** `dispute-takeback-check`,
`dispute-answers-check`, `disputes-check`, `payments-check` (with `--payouts`),
`contribution-check`, `tip-check` and `member-calls-check`. `owed-check` stays green with
one line changed: it touches the notification about money owed back and expects the
sentence today; it then expects this part's screen. Part 16's `app-earnings-check` changes
in its cases for money owed back only (the list in place of the one sentence). Lint, the
type check and the unit tests, website and app.

**On the phones,** Android test phone and iPhone simulator, with pictures: the list on the
earnings screen; the screen of one take-back with its day; the phone offline while the
objection is sent, with the text still there; the screen after the objection; our answer;
taken; a touched notification opening the screen.

### 4. Questions for the checker

1. The website lets a paused host object. This section does the same from the app (gate
   "member" on the press), against the brief's "active". Is that right?
2. The app's list leaves out a take-back that was called off, as the website's list does.
   The plan's decision 1 wanted the latest of them shown, because the apps have no Messages
   screen. Is the email, and the screen that still opens by its number, enough?
3. Is the kind of the share a take-back was taken from the right single test of what it is
   about, for a refund and for a lost bank dispute alike? And is it right that one after a
   lost dispute over a membership month is shown in every position of the apps' switch,
   with the website's word "membership", although its notification is only made while the
   switch is "on" (`mayWriteAbout`)?
4. Decision 4a hides what a person at Connect typed: the reason for the refund, and our
   answer to her objection. On this screen every take-back is about a call. Is hiding both
   still wanted, or may the app show them as the website does?
