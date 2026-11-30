# Phone apps, part 16b: money a host owes back, and "I think this is wrong"

**Status:** built on 30 November 2026 (see "As built" at the end); the check script and the walk
on the phones are still to be done by the reviewer. Written 26 November 2026 by the builder of
plan 46 (the agreements), on the founder's word of that day, from the code on `main` after pull
request 106. Part of plan 45.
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

## Astra's check of the code-level plan (30 November 2026)

Astra read the code-level plan against the code and said "ready with changes". It found the
website's money rules sound, and its lock against a second objection too, so the app can
stand on them. Four points had to be put right, and four smaller ones. All are taken. **Where
this section and the code-level plan disagree, this section wins.**

Astra read a copy of the code that held part 16's earlier plan, but not yet part 16's
code-level plan and its "As built". Where its answer leans on part 16, it is read here
against part 16 as it was really built.

### The four that had to be put right

1. *A call could drop out of Maya's list because of tips.* Maya has one settled entry about
   a call, and after it ten settled entries about tips. The website's function keeps the
   latest ten that are over, so it hands back the ten tips. The door then takes the tips
   out, and Maya's call is gone from her list. **Now** the sorting is done inside the
   question to the database, before the ten are picked: `debtsOfHost` is told which kinds of
   payment it may hand back (a call's and a member's), and picks the latest ten among those.
   The website asks as before, names no kinds, and gets what it always got. The earnings
   answer uses this one list for `owed`. Part 16's yes-or-no question (`hasDebtAbout`) and
   its sentence "There is news about one of your past payments ..." are removed, because
   the list stands in their place.
2. *The screen left out amounts the website tells her.* Maya owed $12.00 after a lost bank
   dispute. A person at Connect took $5.00 of it by hand at Stripe, so $7.00 is left. The
   dispute's page on the website tells her all three: "$12.00 (of which $5.00 was already
   taken by a person at Connect, and $7.00 is still owed)". If the bank later lets Ben's
   payment stand, the page also says what comes back to her: "The bank has since let the
   payment stand. A person at Connect gives the $12.00 you paid back to you again." The
   opening sentence of the email names no amount, and the page of a refund sends a host on
   to the dispute's page. **Now** the screen of one after a lost dispute is made of the
   dispute page's own paragraphs about that one take-back, the host's side only: the amount
   with what was already taken, where it stands, money taken on top, the email that did not
   arrive, Stripe's refusal, and what the bank's new decision gives back to her (the same
   sum as on the website, `toGiveBackCents`). These sentences move word for word into the
   words file, and the dispute's page reads them from there; nothing else on that page is
   touched. Above them stands the email's opening sentence. Once the bank has changed its
   decision, that sentence is said in the past: "The dispute Ben's bank had opened over ...
   was lost at first: ..." The screen of one after a refund keeps the website's paragraph
   about a part taken by hand ("$5.00 more was owed and has been taken already, by a
   reversal a person at Connect made at Stripe.").
3. *Words about a tip could reach the phone inside her own objection.* On the website Maya
   objects to the refund of a call and writes: "Ben's $5 tip was for my River diary." Her
   words are saved, and decision 4a would have sent them to her phone, because she wrote
   them herself. **Now** no saved objection is ever sent to the app, whoever typed it. The
   press takes her objection exactly as the website's button does, and answers with the
   website's sentence: "We have your objection. Nothing is taken until a person at Connect
   has answered you." After that the screen says where it stands ("You told us this is
   wrong. Nothing is taken until we have answered you."). What she wrote stays on the
   website. So nobody has to find out who typed an objection, and the sentence "We have
   your objection, sent by email." is not built. This replaces the second half of decision
   4a.
4. *One membership month, two rules.* Ben disputes month two of his membership with Maya,
   and the bank decides for him. Maya had collected two shares of that month: one for a
   call Ben paid with his member time, and one for his time that expired. Both are money
   owed back for the same month. Yet the notification about the first was made in every
   position of the apps' switch, and the one about the second only while the switch is
   "on". The code-level plan said the month's notification is only made while "on"; that
   was not true. **Now** there is one test in one function, and everything asks it: the
   list, the screen, the objection, writing a notification, and opening one that was
   touched.
   - Money owed back about a tip or a contribution never passes. The kind of the payment
     says so, as before.
   - Money owed back about a call passes. A member's call that Connect refunded is a call,
     and is named as one.
   - Money owed back about a membership month passes too, both its shares alike. The
     dispute's own record says that it is about a month, so both read "a payment for Ben's
     membership with you (month 2)", and neither reads "your call".
   - The month's rule is the one part 16 was built with: what a membership earned a host is
     hers to see in every position of the apps' switch, and so is what she owes back for
     it. So the notification about the expired time no longer waits for "on". (Astra, from
     part 16's earlier plan, wrote "while memberships are on for the apps", and asked for
     that one point to be brought in line with part 16's "As built". This is that. If the
     founder wants the other rule, it is one line in that one function.)

### The four questions, as Astra answered them

1. *A paused host:* yes, both addresses are for "member": a paused host can object on the
   website too. Each address first checks, itself, that the take-back is the signed-in
   person's own, of a kind the app shows, and not one written as "nothing owed". Only then
   does it answer, or look at her text. The objection is then handed on with the signed-in
   person's own number and no other. The website's function locks the row and checks owner
   and state once more, so two presses record one objection.
2. *One that was called off:* yes, the email and the screen that still opens by its number
   are enough. Maya was told by email and on the website's Messages page; a notification
   she got earlier still opens the screen. No list of called-off entries is built, and no
   new record of the day she received money back.
3. *What it is about:* the kind of the share is enough to keep out tips and contributions.
   It is not enough to know a disputed month; for that the dispute's own record is read
   (point 4 above).
4. *What the team typed:* yes, both stay hidden, the reason for the refund and our answer
   to her objection. Either can speak of a tip, a project or a diary even when the refund
   is about a call. The fixed sentence stands in their place. Maya still gets the decision,
   the amounts, the day and the support address.

### Smaller, all taken

- *The website keeps its two link labels:* "Read about this" for one after a refund, "Read
  about this dispute" for one after a lost dispute. The app says "Read about this" for
  both, because its link leads to this screen and not to a dispute's page.
- *The call's time travels as a moment,* like the day it is taken from and the day it was
  taken, so Maya's phone writes all three in its own time. (The website's sentence has the
  call's time written out in her account's time zone.)
- *Only the notification about money owed back opens this screen.* The one about a
  collection Connect started and the one that asks her to choose in a bank dispute still
  show the one sentence, as today.
- *The words file is not searched for forbidden syllables.* What can reach a phone is
  tried where it matters: a list with tips mixed in, a saved text with a project's name in
  it, and every real answer of the run.

### Found sound, and kept

- *The totals and the last collection stay as part 16 has them.* What is ready and what
  waits come from shares not yet sent. Money owed back is taken out of an earlier transfer
  at Stripe; nothing takes it off her earnings a second time, and nothing rewrites her last
  collection.
- *The timing and the objection are the server's alone.* One that is "waiting" goes through
  a person at Connect. One that is "told" can be objected to, also after its day, as long
  as the taking has not begun. Reading again after a lost answer, and keeping what she
  typed while sending is uncertain, fit what the website does.

### What this changes in "How it is tried"

- The list: one settled entry about a call, then ten newer ones about tips; the call is
  still there.
- One after a lost dispute with a part taken by hand: the three amounts; then the bank lets
  the payment stand: the sentence with what comes back, and the opening in the past.
- A saved objection with a project's name in it, typed on the website: the name is in no
  answer, not in the list, not on the screen and not in what a press answers. The cases
  "her words are shown" and "held for her by email" fall away.
- A lost dispute over a membership month with both shares: both in the list, both named as
  the membership month, and both with a notification that opens the screen, also while the
  switch is not "on". A member's call that Connect refunded: named as a call.
- The call's time, the day it is taken from and the day it was taken arrive as moments.
- A touched notification about a collection still shows the sentence.
- The words file's test no longer looks for the four words.

## As built (30 November 2026)

Built by the plan's builder, as the code-level plan says with Astra's changes. No new package
and no migration.

**For the founder, in plain words.** Maya is a host. Ben paid her for a call, she collected her
share, and afterwards Connect gave Ben $20.00 back. On her phone Maya opens Hosting, touches
"Your earnings", and under her last collection she reads "Money you owe back, or that was
taken back": "$12.38 is owed back: you had collected your share of a payment that Connect then
refunded. Connect asks Stripe to take it from your Stripe balance from Dec 14, 1:00 PM. If you
think this is wrong, you can say so on its page; nothing is taken then until we have answered
you." Under it stands "Read about this".

She touches it. The screen "Money owed back after a refund" says: "Connect has given Ben $20.00
back for the payment for your call with Ben on Nov 23, 3:00 PM. You had already collected your
share of that payment, so the money came from Connect." Then her share before and after, what
she owes, and from which day it is taken. Under that is a box: "If you think this is wrong,
tell us why. Nothing is taken until a person at Connect has answered you." She types two
sentences and presses "I think this is wrong". The app says "We have your objection. Nothing
is taken until a person at Connect has answered you.", the box is gone, and the screen now
says "You told us this is wrong. Nothing is taken until we have answered you."

Three things the app does not show, on purpose. The reason a person at Connect typed for the
refund, and our typed answer to her objection: in their place stands "The reason is in the
email we sent you, and on the website." What Maya typed herself: it is saved and a person at
Connect reads it, but it is not sent back to her phone; she can read it on the website. And
money owed back for a tip or for her project: that is not in the app at all, not in the list
and not by its number. For that she has the email and the website, as before.

If Maya's phone has no connection when she presses, the app says so, and what she typed is
still in the box.

**What was built**

- `src/lib/disputes/owed-words.ts` (new, with a test): what the website tells a host about
  money she owes back, moved word for word out of three places: the list in her earnings box,
  the page of one take-back after a refund, and the take-back paragraphs of a bank dispute's
  page. The website's files read these sentences from there: `src/app/host/earnings.tsx`,
  `src/app/debts/[id]/page.tsx`, `src/app/disputes/[id]/page.tsx` and the two buttons'
  files (`actions.ts`). What the founder reads on those pages stays written in the pages.
  What a host reads on the website is the same as before, word for word.
- `src/components/owed-parts.tsx` (new): the small piece with which the website writes such a
  sentence, an amount stressed and a day in the reader's own time, as it did before.
- `src/lib/disputes/takeback-words.ts`: the opening sentence of the notice after a lost
  dispute stood twice in the file; it is one small function now (`lostWords`). The emails
  read as before.
- `src/lib/disputes/takeback.ts`: `debtsOfHost` can be told which kinds of payment to hand
  back, and then picks its latest ten among those. The website names none and gets what it
  got. `hasDebtAbout` (part 16's yes-or-no question) is removed. The shortest and longest
  objection (10 and 2,000 characters) are named once, in `takeback-rules.ts`.
- `src/lib/notifications/phone-notices.ts`: the one test, `debtMayReachApps`, and the
  touched notification about money owed back now leads to the new screen.
- `src/lib/app-door/owed.ts` (new) and the answer types `AppOwedList`, `AppOwed` and
  `AppOwedObjected` in `src/lib/app-door/types.ts`: the list, one take-back, and the press,
  each built sentence by sentence with the website's own functions.
- `src/lib/app-door/earnings.ts`: the earnings answer carries `owed` (the list, or nothing)
  where part 16 had `news`. Part 16's sentence "There is news about one of your past
  payments ..." is removed from `earnings-words.ts`.
- `GET /api/app/hosting/owed/[id]` and `POST /api/app/hosting/owed/[id]/object`: both for
  "member", so a paused host can read and object, as on the website.
- The app: `mobile/src/app/hosting/owed/[id].tsx` (the screen), `mobile/src/lib/owed-rules.ts`
  (the check that an answer is whole, and what to say after a press; with a test), the list
  inside `mobile/src/app/hosting/earnings.tsx`, the screen's entry in
  `mobile/src/app/_layout.tsx`, and the new screen in `mobile/src/lib/phone-notice-rules.ts`.
- `scripts/app-owed-check.ts` (new): see below. `scripts/owed-check.ts` has its one line
  changed (a touched notification now leads to the screen), and
  `scripts/app-earnings-check.ts` reads the list where it read the one sentence.

**How each of Astra's four points was built**

1. *Sorting before the ten are picked:* the door asks `debtsOfHost` with the three kinds a
   call or a member's time can have. Maya's settled call stays in her list however many newer
   entries about tips there are.
2. *The dispute page's amounts:* for one after a lost dispute the screen says the notice's
   opening sentence and then the dispute page's own paragraphs for that take-back. Maya reads
   "$12.00 (of which $5.00 was already taken by a person at Connect, and $7.00 is still
   owed): from Dec 14, Connect asks Stripe to take it back from your Stripe balance. Until
   then nothing is taken." When the bank has let Ben's payment stand, the opening reads "...
   was lost at first: the bank had decided for the customer and taken the money back from
   Connect.", and below it: "The bank has since let the payment stand. A person at Connect
   gives the $12.00 you paid back to you again."
3. *Her own words stay off the phone:* the door never reads the saved objection into an
   answer. The press answers with the website's sentence and nothing else.
4. *One test:* `debtMayReachApps` looks at the kind of the share the take-back was written
   for. The screen and the objection ask it; the list asks the database for the same kinds;
   writing a notification and opening one ask it too. A lost dispute over Ben's membership
   month passes with both its shares, in every position of the apps' switch, and both read
   "a payment for Ben's membership with you (month 2)". A member's call that Connect refunded
   reads "the payment for your call with Ben on ...".

**The builder's choices (small, unconfirmed)**

- *The month's rule is "in every position of the switch"* (Astra's point 4, read against part
  16 as built). One consequence: the notification about a month's expired time is now also
  made while the switch is not "on". Before, only the one about the member's call was. If
  the founder wants "only while on", it is one line in `debtMayReachApps`.
- The wording of the opening in the past ("... was lost at first: the bank had decided for
  the customer and taken the money back from Connect.") is the builder's.
- The fixed sentence stands after the website's own lead: "Why Connect decided this refund:
  The reason is in the email we sent you, and on the website." and "Our answer: The reason
  is in the email we sent you, and on the website."
- How the call's time becomes a moment: the website's sentence has the time written out in
  her account's time zone. The door finds exactly those words in the sentence and puts the
  moment in their place. If it ever did not find them, the sentence would stay as the
  website writes it. The check script asks for the moment.
- After a press with no answer: the app reads the take-back again. If the box is gone, it
  says nothing more, because the screen says where things stand. If Connect cannot be
  reached at all, the screen stays as it was, with her text in the box, and says so.
- The answer carries the shortest and the longest length. The app uses the longest for the
  box and does not judge the shortest; the server does.
- "What you wrote: " stays written in the website's two pages, because the app never says
  it.
- The list stands in a box of its own under her last collection, each entry with "Read about
  this" under it.

**Not built, as the plan and Astra say:** a list of take-backs that were called off; a record
of the day she received money back; showing her own objection; "We have your objection, sent
by email."; the search of the words file for the four words; the dispute's own screen (part
16c).

**Checked by the builder**

- The type check, website and app: passed.
- Lint of every file changed or added (website), and `expo lint` (app): passed.
- The website's unit tests: 1436 of 1436 passed, the 9 new ones among them.
- The app's unit tests: 266 of 266 passed, the 7 new ones among them.
- The new unit tests: every sentence of the words file to the letter, in every state (the
  list, the page after a refund, the dispute page's paragraphs, the two sentences only the
  app says); that the website's five files read the sentences from the words file; the
  app's check of the list and of one take-back; what the app says after a press that was
  taken, refused, or got no answer; the new screen among the notification rules.

**The check script (written by the builder, to be run by the reviewer)**

`scripts/app-owed-check.ts` needs the shared test website, so the builder did not run it. It
writes each take-back into the database in the state it tries, and asks the app's three
addresses. Its cases: signed out at all three; a number that is not one; one that does not
exist; somebody else's, read and objected to; one written as "nothing owed"; after a refund,
told without a day and with one (the list's sentence and the screen, the call's time and the
day as moments, the fixed sentence in the reason's place, the box); the email not confirmed;
Stripe's refusal and "a person at Connect is checking"; a part taken by hand; an objection
too short, too long, with no text; the objection taken (its day gone, she and each founder
told, her words saved and not in the answer); sent twice; answered by a founder (the fixed
sentence, the support address, no box, a new objection refused); being taken; taken, with
money taken on top; an objection after that; the refund that did not go through after all;
settled; called off (opens by its number, not in the list); one that waits for a person at
Connect; a paused host; after a lost dispute (its own opening, the three amounts, an
objection, our answer, then the bank lets the payment stand); a membership month with both
shares while the switch is "use only" (both listed, both named as the month, the
notification made and opening the screen); a notification that names somebody else's
take-back, and one about a tip (neither sent, both lead nowhere); a member's call that
Connect refunded (named as a call); a host who owes back only for a tip and a contribution
(no list, "Not found." by number, an objection refused before its text is looked at, the
rows unchanged), then beside one about a call, then with ten newer ones about tips. At the
end, in every answer of the run: nothing a person at Connect typed, nothing she wrote
herself, none of the words "project", "contribut", "diary", "tip", no number of Stripe's, no
payment number, no email address but the support address, no link.

It needs the always-on helper stopped: the helper would act on the made-up take-backs and
disputes.

**Checked by the reviewer (30 November 2026),** on a freshly started test website:

- `scripts/app-owed-check.ts`: 77 checks, all pass. (Its first run had one failure, from the
  script's own search for the four words reading a page of the framework; that is fixed, see
  "Astra's look at the code" below.)
- Green: `app-earnings-check` (64), `owed-check` (158), `disputes-check` (72),
  `app-notices-check` (70).
- Lint, the type check and the unit tests, website and app: passed.

**On the phones: not walked.** The test accounts owe no money back, and making some takes
refunds through the website's own steps. The check script covers what the screens are
answered (the list, one take-back, the objection) through the app's own addresses. To be
walked when a test host owes something back.

## Astra's look at the code (30 November 2026)

Astra read the finished code and said "ready with changes". The list, the amounts, what stays
private, whose take-back it is, and the website's pages were found sound. Two things had to
be put right, and five smaller ones in the check script. All are taken. **Where this section
and the sections above disagree, this section wins.**

**Taken, the two that had to be put right**

1. *A notification about a membership month went out while memberships were not fully on.* Ben
   disputes month two of his membership with Mona, and the bank decides for him. Mona had
   collected one share for his call and one for his expired time. She sees both entries in
   her app and can object to both, in every position of the apps' switch; that stays as
   built. But the first build also let both entries ring her phone while the switch stood at
   "use only" or "off". The founder's rule for notifications (part 12) is: about a month's
   money only while memberships are fully on for the apps. **Now** a notification has a test
   of its own, `debtMayNotify`, asked when it is written, when it is handed to her phone, and
   when she touches it. It reads from the dispute itself whether the dispute is over a month.
   If it is, both shares wait for "on", the share of the member's call too. A member's call
   that Connect refunded has no such dispute: it is a call and rings her phone in every
   position, as before. This replaces the last point under number 4 of "Astra's check of
   the code-level plan", and the builder's first choice under "As built"
   (`src/lib/notifications/phone-notices.ts`, `src/lib/disputes/takeback.ts`).
2. *The old box stayed after Connect had her objection.* Maya presses "I think this is wrong".
   Connect answers "We have your objection", and then her phone loses its connection before
   the app can read the take-back again. The screen kept the old day and the old box, emptied
   her text, and let her type a second objection. **Now**, when the press was taken and the
   reading after it does not reach Connect, the old screen is taken down. Maya reads "We have
   your objection. Nothing is taken until a person at Connect has answered you." and, under
   it, that Connect cannot be reached, with "Try again". Nothing else changes: when it is
   not known whether her objection arrived, or when Connect refused it (too short, say), the
   box stays with her text in it (`mobile/src/app/hosting/owed/[id].tsx`,
   `mobile/src/lib/owed-rules.ts`, with a test for exactly "the press was taken, the reading
   was not reached").

**Taken, the smaller ones (all in `scripts/app-owed-check.ts`)**

- *The last look at every answer read a page that was no answer of the app.* The script asks
  an address that does not exist (".../cancel"), and the framework answers that with a page of
  its own, which holds the word "project" in a file name. That is what failed the reviewer's
  first run (66 passed, 1 failed). The script now keeps the answers of the three addresses
  only, their refusals included.
- *"Each founder gets an email"* passed if only this run's founder got one. It now compares
  the emails with the admins: one for each, with Maya's words, and none for anybody else.
- *"Looks like one that does not exist"* compared only parts of the answers. Now the status
  and the words are compared with the same request for a take-back that does not exist, for
  somebody else's take-back and for the two about a tip and a contribution. Afterwards each
  row is checked: no objection, the same state, the same day.
- *"Nothing counts the others"* looked only at the one entry's number. Now Tia's whole list is
  kept before the take-backs about a tip and a contribution are added, and compared with her
  whole list after, and again after ten newer ones about tips.
- *The description said that nothing asks Stripe for anything.* Each reading of the earnings
  asks Stripe about the made-up payout account. It now says that no money moves.
- For point 1 above the script tries both shares of the month with the switch at "use only"
  (no notification written; one written all the same is not handed over and leads nowhere)
  and at "on" (written, handed over, leads to the screen), and the refunded member's call at
  "use only" (rings, and leads to its screen).

**Checked after these changes:** the type check, the lint of the changed files and the unit
tests, website and app, pass (the numbers are in the builder's report). `app-owed-check` was
changed and not run by the builder; the reviewer runs it again.

## Changed on 30 November 2026: one time zone on the screen (plan 58)

Decision 8 ("days and times are shown in the phone's own time") is replaced by
`plans/58-one-time-zone-on-a-screen.md`: on a take-back's screen and in the list on the
earnings screen the server writes every time out for the time zone saved on her account, in
the emails' words. The step that took the call's written time out of the website's sentence
and put a moment in its place is gone. Everything else in this plan stays as built.
