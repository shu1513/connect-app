# Phone apps, part 09a: before going on (what is already built, put right)

**Status:** built on 27 November 2026 (the account is at the end, "As built"). The plan was
written that day by the builder alone. Part of plan 45. It
was made when the plans were brought up to date after a week's pause: reading the code, and
then Astra's check of the updated plans ("not ready"), found faults in what the apps already
have. They are gathered here so that they are put right first, in one small pull request,
before part 09b builds anything new. Like every part it is read against the code once more
on the day it is built.

## For the founder: what this is

Parts 01 to 09 are built. While the build was paused, the website changed, and one of those
changes ("End call now") also changed the app, without a phone to try it on. This part walks
those screens on the test phone and puts seven small things right. Nothing new is added.

## What is there today (read in the code)

1. **The screens after "End call now"** (plan 51: `mobile/src/app/ended.tsx`,
   `mobile/src/app/room/[id].tsx`, `mobile/src/room/in-call.tsx`, and the server's
   `/api/app/calls/[id]/ended` and its steps) were typed and unit-tested and never run on a
   phone.
2. **A sentence that names a monthly contribution reaches the app.** `END_WORDS.blockWhat`
   (`src/lib/call-page/end-words.ts`) says "any membership or monthly contribution between you
   ends". The app's address sends it twice: as the explanation under "Block" and as the
   question the app asks before blocking (`block.what` and `block.sure` in
   `src/app/api/app/calls/[id]/ended/route.ts`).
3. **A paused person is shown the founder's own words.** `startFor`
   (`src/lib/app-door/start.ts`) sends the stored reason of a pause as it was typed, and the
   home screen shows it (`mobile/src/app/(tabs)/index.tsx`). A person on the team can write
   anything there, a sentence about a diary post or a project included.
4. **The Account screen is still the placeholder of part 02,** and prints what the server
   said when the app opened: "Memberships: ... Tips: off. Available now: ..."
   (`mobile/src/app/(tabs)/account.tsx`). The word "Tips" is on the Account screen of everyone who is
   signed in.
5. **A refusal because of a bank dispute says so, and points to "your messages".**
   `STOPPED_WHILE_OPEN` in `src/lib/disputes/paying.ts` reads "Your bank has an open dispute
   about a payment on Connect ... Your messages say more." The app's booking address already
   passes it on. Two things are wrong with that on a phone. On the website "messages" is the
   page where Connect's own message is; in the app, "Messages" will be the conversations
   between two people (part 17b). And the stop looks at a customer's disputes whatever the payment
   was for (those that are open, and those the customer won although Connect had sent its
   proof, until the founder allows paying again; a bank's mere question stops nothing): a customer whose only dispute is about a contribution or a
   tip is told about "a dispute" when he tries to book an ordinary call.
6. **What a paused or blocked person is still offered, and can still do, while the
   tidying-up runs.** A pause ends a person's waiting requests and coming calls a moment
   later, not in the same step. Until then:
   - the app's answer for a booking offers the steps that fit its stage, and the answer for
     a call offers the card step and the way in, without asking whether the two may still
     act (`src/lib/app-door/booking.ts`, `calls.ts`);
   - the list of requests a host sees, and one request's own screen, show a customer's
     name, rating, ID mark and note after asking only whether that customer's account is
     *closed* and whether there is a block (`openAndUnblocked` in
     `src/lib/people/contacts.ts`): a *paused* customer still shows, and a paused host can
     still open the list;
   - most addresses that do something refuse a paused person, **but not all:** a customer
     can still reach the step that saves a card for a request while the host's pause waits
     for its tidying-up (`src/lib/booking/bookings.ts`), and the check before a call's money
     is held asks about pauses and blocks but not whether the other account was closed
     (`src/lib/payments/hold.ts`).
7. **The last step of signing up does not say that a new version of a document is coming.**
   The website's page does, above the button: from which day, what changes, and a link to
   read it, also for the two documents a person is told about and does not accept
   (`src/app/welcome/page.tsx`). The app's address sends only the documents in force today
   (`src/app/api/app/welcome/route.ts`). Plan 46 left this to the phone build by name.

## Decisions (the builder's)

1. **Walk first.** On the Android test phone, with the website as the other person: the
   question before the press as customer and as host, the press, the three choices, "Block"
   with its question, "Neither", the other person's screen going to the choices by itself,
   and the way back to the choices from the call's page later. What is wrong is put right in
   this part and said in its pull request.
2. **The app gets its own sentence about blocking, in both places.** It says what blocking
   ends between the two: calls, and "membership" only while memberships are on for the apps.
   It never says "contribution". The website keeps its sentence. One function gives both, so
   the two cannot drift apart unnoticed.
3. **A paused person reads a sentence that is safe on a phone, not the stored reason.** The
   app's answer no longer carries the founder's text. The screen says that the account is
   paused, what a paused account can still do, that the reason is in the email sent at the
   pause and on the website, and where to write if it is a mistake. The website's own page
   is not changed.
4. **The placeholder's line of switches is taken off the screen.** The server still tells
   the app its switches; the app needs them. Nothing prints them.
   *Not taken from Astra's check:* removing the tips switch for the apps altogether. That
   switch is the founder's plan of 20 November (plan 44, decision 18, and part 01): born
   off, and turned on only after a store has said that a tip after a one-to-one call may be
   paid outside its own payment. While it is off, nothing about a tip is shown or accepted,
   and that is what part 20's sweep checks.
5. **In the app, the refusal names no bank and no dispute.** *(Rewritten after Astra's second
   check.)* Whatever the dispute was about, the app's sentence is the same: "You cannot
   start anything new that costs money on Connect right now. Connect has written to you
   about it: the message is in your email, and on your Messages page on the website." The
   website keeps its own sentence. One function gives both. **The stop itself is not
   changed:** it is the website's rule (plan 47) and holds for the whole account, so a
   customer who disputed a contribution cannot book a call in the app either; the app only
   does not say why. The sentence a *host* is shown when her customer is the one who is
   stopped stays neutral, as it is.
6. **One rule for "may these two still act", asked wherever it matters.** *(Widened after
   Astra's second check.)* Both accounts open, neither paused, no block between them. It is
   asked:
   - before a list of requests is counted, grouped or filled: a request whose two people
     may no longer act is **not in the other person's list at all**, nor in its number, as
     if the tidying-up had already run (today the list writes the customer's name straight
     from the row, whatever the check says);
   - before one request's own screen is answered: if it is asked for directly in that
     moment, the other person gets "This request is no longer available.", with "Report"
     and "Block" still there under labels that name nobody, **for a request that was
     sent**. One that is still at the card step has neither button today, and its block
     step refuses; that stays so, and its screen shows the sentence alone;
   - before the app's answers for a booking and for a call offer a step;
   - **in the steps themselves where their own gate is weaker:** saving a card for a
     request; the check before a call's money is held (which also learns to refuse when the
     other account was closed); and going into a call's room, which today asks about the
     person coming in and about a block, not about the other person's pause or closure.
     (The one call a deleting person may finish, part 19, decision 2, is the stated
     exception at the room's door.)
   - **A host's private note about a customer is hers,** and the website lets a paused host
     go on editing it on purpose. That stays for a contact she has had a call with, from
     Contacts (part 17). **The note that hangs on a request follows the request:** while the
     request's details are withheld, the app's address for that booking neither sends the
     note nor takes a change to it. (A note about someone who only ever sent that one
     request is therefore out of reach until the tidying-up has run; nothing of it is
     lost.)
   - **The look into a room before going in** (the app asks whether the room is ready, and
     offers "Join" from the answer) asks the same rule as going in.
   What the paused person may still do with their own things stays as the website has it
   (take a request back, cancel, look at past calls and receipts, "Report", "Block"), and so
   do the steps that only read or tidy up.
7. *(Taken back by plan 91, 6 December 2026: nothing is announced on the step any more, on the
   website or in the app; the email sent ahead is the announcement. The answer's place for it
   stays, empty.)* **The app's last step of signing up says what is coming, in words of its own.** Its answer
   gains the announced versions: which document, from which day, whether it is one the
   person accepts or one they are only told about, and a link to read it. **Not the
   summary:** on the website that is free text written for each version, and a version that
   changes the terms about contributions or tips would put those on the sign-up screen. The
   app's sentence is fixed ("From 12 January a new version of the Payment Terms applies.
   Read it."); the summary is on the website's page behind the link. What is accepted today is still today's version and
   nothing else. **The link is one of the step's document links and is treated as they
   are:** today they open the website in a sheet over the app, and whether they may is part
   of part 18's open decision 5 (the page behind this link also shows the version's
   free-text summary). The fixed notice is built now; its link follows what is settled for
   the others.

## How it is tried

- `app-calls-check`, `app-room-check`, `app-booking-check`, `app-door-check`,
  `app-requests-check`, `app-home-check` and `end-now-check` grow. Everything they check
  today still passes, **except three things they expect today and must stop expecting,**
  because they are the very faults this part removes: `app-door-check` expects the app to
  be sent the stored reason of a pause; `app-room-check` expects the app's sentence under
  "Block" to equal the website's (the one that names a monthly contribution); and
  `app-requests-check` expects a closed or blocked customer's name in the host's list and
  on the request's own screen. Each is turned round. The home screen's own numbers, its
  calendar's groups and the names on it follow the same rule as the lists, and
  `app-home-check` says so.
  - the answers of `/api/app/calls/[id]/ended` for a pair with a membership and a monthly
    contribution between them, with memberships on and off for the apps: neither the
    explanation nor the question holds "contribution", and "membership" only when on;
  - the app's opening answer for a person paused with a reason the founder typed about a
    diary post: the typed words are nowhere in the answer;
  - a booking and a call read by a paused person, and by each of a blocked pair: no step is
    offered that the address behind it would refuse; "Report" and "Block" are still there;
  - a booking refused because of a bank dispute, once for a dispute about a call and once
    for one about a contribution: the app's answer is the same in both, word for word and
    field for field, and holds neither "bank" nor "dispute"; the website's own page keeps
    its sentence;
  - a customer paused a moment ago, before the tidying-up: his request is not in the
    host's list or its number, and asked for directly it answers "no longer available"
    with no name in any field; a paused host's list holds no customer's details; nobody
    goes into a room whose other person was paused or closed a moment ago; a customer whose host was paused a moment ago cannot save a card
    for that request; a call's money is not held when the other account was closed;
  - the app's last step of signing up while a new version of a document is announced, with
    a summary that speaks of contributions: the notice is in the answer, the summary's
    words are not, and accepting records today's version.
- **One check of the website changes too,** because decision 6 changes its lists as well:
  `home-check` expects a closed and a blocked customer's request to be on the home page and
  on the host's requests page. Both must now be gone from the lists and their numbers,
  with the open request beside them still there.
- The app's own tests and types (the test of the opening answer keeps checking the switches
  the server sends; that the line is off the screen is seen in the walk).
- On the Android test phone, with pictures: the walk of decision 1; a paused account's home
  screen; a blocked pair's booking.

## What cannot be tried here

A real call between two phones, and an iPhone. Listed in part 20.

## Keeping the 4.9%

This part exists for it: three of the seven points are words about a project, or because of
one, that reached a phone. From here on part 20's sweep reads every answer of every app address for such words,
with real things behind them, so the next one is caught by a check and not by a reader.

## Astra's second check (27 November 2026): "not ready", worked in

1. *A refusal that says "a bank dispute" can itself come from a contribution.* Decision 5: the
   app's sentence names no cause.
2. *The list of booked requests did not have the protection this plan meant to copy,* and two
   steps could still be taken during the tidying-up. "What is there today", point 6;
   decision 6.
3. *Nobody owned the notice of a coming document version at sign-up.* Point 7; decision 7.

## Astra's third check (27 November 2026): "not ready", worked in

1. *Two parts said two things about a request that may no longer be acted on.* Decision 6: it
   leaves the other person's list and count; its own screen answers "no longer available".
2. *Two more steps had a weaker gate:* going into a room, and a host's note. Decision 6.
3. *A version's summary is free text and can speak of contributions.* Decision 7: the app's
   notice has fixed words.
4. *Which disputes stop new payments* was put too widely. "What is there today", point 5.

## As built (27 November 2026)

**Who built it.** For the first time in this plan the first version was not written in the
builder's own session. The founder has free credits for automated runs of Claude and asked
for them to be used first. So a second Claude, started from the terminal with a written brief
(this plan, the build plan's rule, and what it might and might not run), built decisions 2 to
7 in one run of 22 minutes; it could run lint, the type check and the unit tests, and no
check script. The builder of this plan then read every change, ran the check scripts, walked
the phone, and made the corrections below. Astra and CodeRabbit read the result as always.

**What was built,** decision by decision:

- *2:* `END_WORDS.blockWhat` gives the website's sentence and the app's; the app's address for
  the screen after "End call now" asks for the app's, in both places.
- *3:* the app's opening answer no longer has a pause's reason at all; the home screen shows
  fixed words (`pausedWords` in `mobile/src/lib/opening-rules.ts`).
- *4:* the line of switches is off the Account screen.
- *5:* `whyNoNewPayment` takes "for the app" and then gives the one sentence that names no
  cause; `askForCall` passes it for a request from the app.
- *6:* the rule is one small file, `src/lib/safety/may-act.ts` (`mayActWith`, `mayStillAct`).
  It is asked by the host's list of requests (`waitingForHost`, so the website's and the
  app's lists, numbers and calendar groups all follow), the card step, the check before a
  call's money is held, the room's door, the look into the room, the app's page of a call,
  and the app's page of a request with its card and note steps.
- *7:* `comingAtSignUp` in `src/legal/notices.ts` feeds the website's page (drawn as before)
  and the app's answer, which gets fixed words and a link and never the summary.

**Where it differs from the decisions above, and why it was left so:**

- **A customer's own list of requests still shows his request to a paused host;** its own
  screen says "no longer available". After the tidying-up such a request is shown as ended,
  it does not vanish, so taking it off his list would not be "as if the tidying-up had run".
- **A paused person keeps their own screens:** a paused host who opens a request directly
  still sees who asked, and can decline, but is not offered Accept. Decision 6 gives "no
  longer available" to the other person. The one exception is a paused customer's request
  at the card step, which shows the sentence alone.
- **On the website, a request that already has its card step at Stripe still shows the card
  form while the host is paused.** The request is not sent: the step that finishes it ends
  it.
- **The room's door asks the rule once,** before its locked step; inside that step only a
  block is asked again, as before.
- **A coming document version cannot be announced inside the running website** (the list of
  documents is code), so `app-door-check` tries that case with the function the address
  calls, as `agreements-check` does, and over the wire only checks that the field is there.
- **New words that are the builder's:** "This call can no longer go ahead.", the heading "A
  request for a call", the label "this person", and the paused sentence on the home screen.
- **For later parts:** only asking for a call has a way in from the app today. More time by
  card (part 09b) and joining a membership (part 13) must pass "for the app" to
  `whyNoNewPayment` when they get theirs.

**How it was tried.**

- Lint, the type check and the unit tests, for the website (1,192 tests) and the phone app
  (104).
- Seventeen check scripts, against a database and a website of the builder's own: the eight
  this part changed (`app-door`, `app-home`, `app-requests`, `app-booking`, `app-calls`,
  `app-room`, `end-now`, `home`) and nine more that its changes could touch (`safety`,
  `agreements`, `app-hosts`, `booking`, `verified`, `payments`, `disputes`, `journey`,
  `accounts`). All pass. The terminal Claude had written its eight without being able to run
  them; six passed as written.
- **Two things were not the build's:** `app-booking-check` had expected eight points about
  the money since before "End call now" added a ninth (pull request 111); that expectation
  is corrected here. And one line of `photo-check` fails on `main` as it does here (it
  compares a line of the host's page that another change rewrote); it is not this part's
  and was left.
- **More expectations had to turn than the three named above:** in `app-requests-check` also
  the note refused across a block, and the page after a block, which now say "This request
  is no longer available."
- **On the Android test phone,** with pictures: the camera check and the call; the question
  before "End call now"; the three choices; the question before "Block" (no contribution in
  either place, "membership" with the switch on); "Neither", and the way back to the choices
  from the call's page; the other person ending the call, and the phone going to the choices
  by itself with her name; the report form opened from there; "Block" pressed for real;
  a paused account's home screen, paused with a reason typed about a diary post (the fixed
  words, nothing of the reason); the Account screen without the line of switches; a request
  across a block ("A request for a call", "This request is no longer available.", "Report
  this person").
- **Not walked on the phone:** the question as the host (the same screen; its words are
  checked by `end-now-check`); a paid call's sentences about the money (the walk used free
  calls; `end-now-check` and `app-room-check` check them with real holds in Stripe's test
  mode); "Block this person" on a request across a block (the request for the walk was put
  into the database by hand and was not one that can be blocked through; `app-booking-check`
  checks it for a real one); the notice of a coming document version (none is announced).

## Astra's first look at the code (27 November 2026): "not ready", worked in

Nine points to fix and six smaller ones. The corrections were made by the same terminal Claude
from a second brief, then read and checked again (lint, types, tests, and fourteen check
scripts, all passing).

**Taken:**

1. *A reader's own pause overrode the other person's privacy.* If both people were paused, or
   there was a block as well, a paused host still got the customer's name, words and note.
   The exception for a paused reader now holds only when their own pause is the one thing in
   the way (`mayActWith` with `ownPauseAside`).
2. *A paused host had lost "Decline" on the phone.* The server now sends an answer that offers
   declining only, and the screens draw it.
3. *"Report" was offered on a request that was never sent* (one that ran out at its card step),
   and a report also blocks. The app offers it by the same test as "Block", and the app's
   report address refuses such a report.
4. *A second sending of the same request could still make a card step at Stripe after a
   pause.* The rule now sits inside `cardStepFor`, which every way into the card step shares.
5. *The phone could offer "Join" again* after an earlier answer, when the newest one said "not
   ready". The newest answer wins (`notTheMoment` in `mobile/src/lib/room-rules.ts`).
6. *The website's list of instant requests* (`liveForHost`) still showed a paused customer. It
   asks the rule now. (Part 11 had this on its list; it is done here.)
7. *The two people of an unpaid call that cannot go ahead read different things.* The rule is
   asked for every state that speaks of paying.
8. *A hold refused because the two may no longer act could later be told to the customer as a
   card that failed.* This was so before this part too, for a pause or a block. The helper no
   longer uses up its one try, and sends no card email, while the two may not act.
9. *Four checks could pass without looking, and two could leave rows behind.* Corrected.
10. *A comment and a check's label claimed "Report" and "Block" for a call that cannot go
    ahead.* The app's page of a call that is not over never had them; both now say so.

**Not taken:**

- *Keeping the pause's reason in the opening answer for older copies of the app.* No copy is in
  a store; until one is, the app and the server change together (part 06's rule).
- *Hiding "When" and "Price" on a request whose details are withheld.* They say nothing about
  the other person.
- *Leaving a request of a just-paused customer out of the emails that gather waiting requests.*
  The tidying-up ends it within a few minutes at the latest.
- *A new "Report" and "Block" for a coming call that cannot go ahead.* A way to report from a
  cancelled call is part 10's.

**Found and left, said here so that it is not lost:** the website's own page of a request has
the hole of point 3 too (it offers "Report" for a request that ran out at its card step, and the
report is taken). Anyone can report a host from her public page as well, so it gives nothing
that is not there already; it was not changed in this part.

## Astra's second look at the code (28 November 2026): "not ready", narrower, worked in

Three points to fix and five smaller ones. Corrected by the terminal Claude from a third brief;
lint, types, tests and twelve check scripts pass, and the one changed screen was walked on the
Android test phone.

**Taken:**

1. *A pause that lands between the helper's two looks used up the hold's only try,* and the
   customer could later be told that his card had failed. The refusal for the pair rule is now
   its own kind (`MayNotActError`), and on that refusal only the helper takes its claim back,
   so the next pass tries again. `booking-check` plays it (section 11b): no try used and no card
   email while the pause lasts, exactly one real try after it is lifted.
2. *The phone could show the camera check and "Join" again with an old "ready"* after someone
   was put out of a call that was still under way. After a lost connection, and after a refused
   "Join", the room is read again first. Seen on the test phone: a customer paused while in a
   call reads "Your account is paused." with "Try again" and "Back".
3. *The app's report address answered differently for a request that was never sent and for
   one that does not exist.* Both, and somebody else's, now get the same refusal.
4. *A paused host was sent to "Available now" for an instant request.* She gets no answer to
   give for an instant request; booked requests keep "decline only".
5. *Check scripts:* fixtures removed in a `finally` of their own; the card check requires the
   real card object; the original request is sent again with the same key while the host is
   paused; "is not on her list" requires a list that was really read.

**Not taken:** asking the website's per-host membership setting for the sentence about
blocking. "Any membership between you ends" is true when there is none; whether the word may
appear in the app is the apps' switch.

**A thing about the test setup, not the code:** on the second walk "Join" answered only after
15 seconds and the phone said "Cannot reach Connect." The test customer had 39 leftover calls
from the check scripts still marked as open, and entering a call first takes a person out of
every other one. With those marked closed, entering took a moment, as before.

## Astra's third look at the code (28 November 2026): "not ready"; three points taken, four not

Two points Astra counts as must-fix and five smaller ones. This time the builder of the plan
decided against both of the first two, and says why here, so that the next reader can judge
it. The three taken were small and made by the builder himself.

**Taken:**

- *The room's door said "This call has ended." when the other account had only been paused or
  closed a moment ago,* while the call itself can still be under way. It now says "You cannot
  join this call right now." A block still reads as "ended", as it always has.
- *One check would have printed a card step's secret into its log if it ever caught the fault
  it looks for.* It prints only whether one was handed out.
- *The new case in `booking-check` could leave a call open against the test host if it failed
  half-way.* It cancels and settles its call in a `finally`.

**Not taken, with the reason:**

- *A hold's claim can survive if the helper program itself stops in the instant between
  writing its claim and learning that the two may no longer act, and the pause is then lifted
  before the call is cancelled.* The customer would get one email asking him to pay by hand. It
  needs a crash inside a few milliseconds and a pause lifted before the helper's next sweep
  (which comes no sooner than two minutes later). Before this
  part the same email went out in the far commoner case, a pause or a block at the moment of
  the try, and that case is fixed. A transaction around the claim would narrow it further and
  not close it; it was left.
- *A customer's name can still be in the host's list of requests if he blocks her in the
  instant the list is being put together.* That is the list's second look, which is older than
  this part and says so where it is written: such a row keeps the name, the time, the length
  and the price, and loses everything else. The name is one she was sent with the request a
  moment before.
- *"Use this phone" can show "Join" from an old answer,* and *an end that falls between two
  readings skips the automatic move to the three choices.* In both, a press is refused and the
  room is read again (the second look's fix), and the choices stay reachable from the call's
  page.

## Astra's fourth look at the code (28 November 2026): "not ready", two real points, both taken

Neither needs a race of milliseconds. Corrected by the terminal Claude from a fourth brief;
lint, types, tests and fifteen check scripts pass (`photo-check` with its one old line, as on
`main`).

1. **Cancelling a call that cannot go ahead costs nothing, whoever cancels it.** When a block
   goes through and the cancelling of a coming call fails, the person is told to cancel it from
   the calls page. Past the free-cancel time that page offered a late cancellation, and the
   customer could be charged the whole booked price for a call that could never take place.
   Now one function, `cancelOutcomeFor` (`src/lib/payments/cancel.ts`), is asked both by the
   call's page for what it says beforehand and by the locked step that takes the money: before
   a call's start, when its two people may no longer act, cancelling is free. A call that has
   started keeps its rules. **This is a rule about money on the website too, and the founder
   was told:** it is what the automatic tidying-up after a pause, a closure or a block already
   did; the gap was only a person cancelling by hand first. `app-calls-check` plays it with a
   real hold in Stripe's test mode: the late charge without a block, "free" on both pages with
   one, and the hold let go with nothing taken.
2. **A customer paused during a call that is under way still showed on the host's Home and
   Calls with his words, ID mark and photo.** The lists' details (`customerDetailsFor`) and the
   address of a customer's private photo (`handedTo` in `src/lib/profiles/photo.ts`) now ask
   the pair rule, with the host's own pause set aside. The website's home page reads the same
   function and follows; its request page no longer shows a paused customer's photo.

Smaller: the new case in `booking-check` no longer swallows a failed clean-up, and the checks
that expect "You cannot join this call right now." also assert the code the phone acts on.

## Astra's fifth look at the code (28 November 2026): "not ready"; two points taken, two left, and the looking ends here

Astra found the money fix of the fourth look right as far as it went, and named four more
things. The builder of the plan made the two small ones himself and left the other two, for
the reasons below. After five looks, each of which found something next to the last fix, the
part goes to its pull request: what is left is older than this part and not of the apps.

**Taken:**

- *A call of a host whose page was suspended could still cost the late charge* if its automatic
  cancelling had failed and the customer cancelled by hand. `cancelOutcomeFor` now also looks at
  the page of this call's host: suspended means the call cancels for free before its start,
  as the step that suspends her would have done. `app-calls-check` plays it with a real hold.
- *The host's private note about a customer was still handed out by the call's own page and the
  room* while her lists withheld his details. It follows the same rule now (`gatherCallPage`).
- Smaller: `booking-check` reads its payment once more after cleaning up.

**Left, and said here so that it is not lost:**

- **A member's call after the host ended the membership.** If the clean-up that cancels the
  member's coming calls is late or fails, the member can cancel one by hand inside its
  late-cancel time and lose the time set aside for it, where the clean-up would have given it
  back. This is the membership's own money path (plans 20 to 22), it is the same on the website,
  and the right fix is in how a membership's ending and its clean-up hang together, not in a
  rule about two people. **For the founder: a small piece of work of its own, proposed.**
- **Home and Calls say "The room is open" for a call that is under way while one of its two
  people was just paused.** The call's own page says that it cannot go ahead. One tap shows the
  truth; left.
- The website's own page still offers "Report" on a request that ran out at its card step (said
  under the first look; Astra adds that such a report goes through even where a report of the
  host's page would be refused because she hid it).

## CodeRabbit's look at the pull request (28 November 2026)

Five remarks, all marked minor. Two taken, three not.

**Taken (both in check scripts):**

- `app-home-check`: the first reading of the host's note now sits inside the `try`, so a
  failed request still cleans up the identity row it made.
- `booking-check`, section 11b: the try with the card is waited for before the cleaning-up
  cancels the call, also when something in between throws.

**Not taken, with the reasons:**

- *Withhold the customer's name on the host's call page when the two may not act.* The host's
  lists keep the name of a call that is under way (the row stays with name, time, length and
  price; only his words, ID mark, photo and her note go). The call's page does the same, so the
  two agree. She is in a call with him: his name is not news to her.
- *The follow-up of a try without an answer could write "card failed" for a try that the pair
  rule refused.* That follow-up only reads tries claimed at least two minutes ago. A try that
  the pair rule refuses gives its claim back in the same moment, before Stripe is asked, so it
  is never among them. (A helper that dies in that instant is the case already left under the
  third look.)
- *Read the other person's pause again inside the room's locked step.* Left as the plan has it
  (the door asks the rule once, before its locked step). A pass handed out in the instant
  before the other person's pause is the same as having entered a moment earlier: the pause
  puts the paused person out of the room and they cannot come back in.
