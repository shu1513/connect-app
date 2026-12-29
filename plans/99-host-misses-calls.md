# Plan 99: a host who misses two booked calls in a row is paused as a host

7 December 2026.

## Why

The founder asked: "what if a host stopping using connect but she still has paying members? what
would happen to those members who booked her using membership minutes but she never logged into
Connect again". The answer was: nothing protects them. A member who books is stood up and gets
the time back, the monthly charge goes on, and time nobody books is paid to a host who is gone.

Fable and Astra each proposed a rule that counts days of silence. The founder chose another one,
which looks at what really hurts people: a host who does not come.

## What the founder decided (7 December 2026)

- "if the host misses 2 booked calls in a row (members or not members), the host's account is
  paused. which means all her membership also pause."
- "paused memberships get their unused money refunded at the end of the month (hosts never get
  that money) and no longer being charged with months moving forward."
- "host gets an email inform that her account is paused because that she missed 2 calls and next
  time the host logs in, she can choose to unpause it, but if she continue to miss the booked call
  again, her account is paused and only admin can unpause her."
- "next time she logs in, she sees on her app why she was paused (also if she misses again, her
  account would be paused and only we can unpause for her) and she can unpause herself."
- "if Hanna logs in and unpause her account after the first pause, and did take the next booked
  call, everything is reset."
- "Misses again" means: "the first time the host unpauses her account, then she immediately miss
  another booked call."
- "I only meant to pause her as a host."
- No rule that counts days of silence: "some customers rather just give hosts money and not
  necessarily book the host." A host whom nobody books is not paused.
- "Missed" is: the other person was in the room and the host was there for zero seconds. A late
  host, or a call both missed, does not count. (Fable's wording; the founder: "I agree".)
- After a pause in a member's month, what that member has not used by the end of that month goes
  back to the member, also when the host has started again meanwhile. (Astra's suggestion; the
  founder: "Yes, to the member".)

Astra checked the rule before this plan was written and would adopt it. Its points are worked in
below and marked. Everything marked (builder) is Fable's and the founder may change it.

## What happens, told with Hana

Hana is a host. Cory is her member: he paid $60 for March and has used $15. Dan is an ordinary
customer.

**1. Two missed calls.** On 5 March Dan waits in the room for his call with Hana, and Hana never
comes. On 8 March Cory waits, and Hana never comes. A few minutes after the second call's end,
Connect pauses Hana's hosting.

**2. What the pause does, at once.**

- Nobody can book Hana or ask her for a call, and "Available now" is switched off.
- Requests that were waiting for her answer end, and the calls she had coming are cancelled at
  no charge. They stay cancelled.
- Hana's account is otherwise untouched: she can sign in, collect her earnings, book other
  hosts, stay a member of other hosts, and her project and its monthly contributions go on.

**3. Her members.** Cory's $45 stays in his month. He cannot book while Hana is paused.

- If Hana starts again before his month ends on 31 March, he books as before.
- Whatever he has not used on 31 March goes back to his card. Hana gets none of it, also if she
  started again on 30 March.
- If Hana is still paused on 31 March, no new month is charged. Cory's membership is paused; he
  presses "Resume" himself once she is back, and comes back with his old time at his old price
  (or her lower price of that day).
- Eve became a member two days ago and has booked nothing: her $60 is only held on her card, not
  taken. The hold is let go, and her membership is paused in the same way.

**4. What Hana is told.** An email at once. And the next time she opens Connect, on her home
page and her Hosting page, on the website and in the phone apps:

> **You are not taking calls at the moment.** You were not there for two booked calls in a row:
> with Dan on March 5 at 3:00 PM, and with Cory on March 8 at 10:00 AM. So nobody can book you,
> the calls you had coming were cancelled, and your members cannot use their time.
>
> You can start again now. If you are then not there for your next booked call, your hosting is
> paused again, and only Connect can start it again.
>
> **Take calls again**

**5. She starts again.** Hana presses the button. People can book her again, and her members are
told by email. Her next booked call decides:

- she is in the room, even late: everything starts from zero again, as if nothing had happened;
- the other person waits and she is there for zero seconds: her hosting is paused again. Now the
  screen has no button. It says that only Connect can start it again, and where to write. The
  founder gets an email, and starts it again from the Admin page if he chooses to.

## The rules

1. **Which calls count. (founder; the details builder and Astra)** A call that was booked for a
   time: an ordinary customer's accepted request, or a member's booking. Not a call from
   "Available now" (it was not booked), and never a request she did not answer.
2. **How a call is judged. (founder agreed; Astra)** Once, after the call's record is final (the
   same record the charge uses, `src/lib/attendance/`), and in the order the calls were to start:
   - the other person was in the room and Hana was there for zero seconds: **missed**;
   - Hana was in the room for any time: **came**. The count of missed calls goes back to zero;
   - anything else counts neither way: a cancelled call, a call both missed, a record that is
     not complete.
   Two calls on one day are two calls.
3. **Two missed calls in a row pause her hosting. (founder)** She can lift this pause herself.
4. **After she lifts it, her next booked call decides. (founder)** Came: everything is reset.
   Missed: paused again, and only an admin can lift it. Only a call that was to start after she
   pressed the button counts for this.
5. **While she is paused, calls that are judged change nothing. (builder)** (A third call of the
   same afternoon, say.)
6. **An admin's lift is a fresh start. (builder)** Count at zero, no "next call decides".
7. **Only her hosting of calls is paused. (founder; Astra)** Her account, her own bookings and
   memberships with other hosts, her earnings, her project and the monthly contributions to it:
   all as before. (Contributions buy no call time: Astra's and Fable's choice.)
8. **A member's running, paid month. (founder; Astra)** It is marked "had a pause". At its end
   all the money in it that was not used goes back to the member's card; none of it runs out to
   the host. The mark stays when she starts again.
9. **A month whose money is only held. (Astra)** The hold is let go and the membership is paused
   with the reason "the host is not taking calls at the moment". Nothing is charged.
10. **No new month while she is paused. (founder)** At the month's end the membership is paused
    with that reason. Nobody can join or resume while she is paused.
11. **Coming back as a member. (builder, as plan 55)** A member whose membership was paused for
    this reason resumes by themselves, with the time they had, at the lower of their own price
    and the host's price of that day. They get an email when she takes calls again.
12. **What others are told. (builder)** A member or customer is told that the host "is not
    taking calls at the moment". Never that she missed calls, and never how many.
13. **The team's time. (founder's wish)** Nothing needs a person until the second pause. Then
    the founder gets one email with the facts.

## What gets built

**Part 1: the rule, the money and the website.**

- Migration `0113`: on `host_profiles` the pause (`calls_paused_at`, `calls_pause_lift` "host"
  or "admin"), the count (`missed_in_a_row`), "next call decides" (`calls_on_trial`) and the
  moment counting starts again (`calls_count_from`); on `calls` the judgement
  (`miss_checked_at`, `host_missed`); on `membership_months` the mark (`host_calls_paused_at`).
  Calls that have started by the moment of the migration are marked as looked at: nobody is judged for
  the past.
- `src/lib/missed-calls/rules.ts`: the judgement of one call and what it does to the count, as
  plain functions with tests. `src/lib/missed-calls/missed-calls.ts`: the round of the helper,
  the pause, and the two ways to lift it. The pause is one saved step under her calendar's
  lock: her profile, the mark on every running month, and the giving up of every month that is
  not paid for yet or only held (so no payment and no member booking can start from one). What
  is left to do after that step is safe to run again, and the helper does so for seven days:
  "Available now" off, waiting requests ended, her coming calls cancelled at no charge (only
  what was made before the pause).
- `offerOf` (`src/lib/booking/bookings.ts`) answers "cannot be booked" for a paused host: that
  one place stops requests, members' bookings and "Available now". Accepting a request, joining
  and resuming a membership are refused too.
- Memberships: `whyNoRenewal` (`close.ts`) knows the new reason; `closeAtEnd` (`months.ts`) pays
  back all free money of a marked month; `resumeTerms` (`rules.ts`) keeps the member's price.
- Words and pages: the box on the home page and the Hosting page with the button; the Admin
  page's "People" list shows the pause and has "Let her take calls again"; the member's page
  and the host's public page say "is not taking calls at the moment".
- Emails: to the host (both pauses), to the founder (second pause), to members (paused; taking
  calls again).
- Host Agreement, a new draft version: the rule in the short version and in its own section.
- `scripts/missed-calls-check.ts`: the journeys below against a database, with Stripe's test
  mode for a member's month.

**Part 2: the phone apps.** The same box with the same button on the home screen and the
Hosting screen; the member's and the host page's words. The server hands the apps the finished
sentences, so the apps hold no rule of their own.

## How it is checked

Journeys in the check script: two misses pause her; a late host resets the count; a call both
missed counts neither way; an "Available now" call is not counted; her coming calls are
cancelled and nobody can book; Cory's month is marked and its unused money is owed back at the
month's end, with her paused and with her started again; Eve's hold is let go; no renewal while
paused; she lifts it and comes to the next call (reset); she lifts it and misses (admin only,
no button, the founder's email); the admin lifts it.

Then by hand, in a browser, as Hana: the box, the button, the box after the second pause.

## What Astra said about this plan, and what was done with it

Astra read the plan before any code was written and named ten things. Fable decided.

**Taken:**

- *Stop the money inside the pause step.* The first idea was to mark months with a plain
  update and to give held months up afterwards. Now the pause step itself locks her
  memberships and their months in the app's usual order and gives up what is not paid for, so
  a hold can never be taken a moment after the pause.
- *Mark only months that overlap the pause.* A month is marked at the pause and nowhere else.
  The month's end does not guess "she is paused now, so this month counts".
- *Bound the clean-up.* What is cancelled afterwards is only what was made before the pause.
  A call booked after she started again is hers, also when the helper runs late.
- *"Available now" really goes off,* and the slide's refusal says why ("You are not taking
  calls at the moment").
- *The member's emails and buttons.* The email about a cancelled member call no longer says
  "and can be booked again" while she is paused; "Book" and "Resume" are closed.
- *No month-end reminder for a marked month:* its sentence "unused time is gone" would be wrong.
- *The Host Agreement says the rule* (the draft of 12 December, sections 4.3, 10.7a and 17.2a).

**Not taken, and why:**

- *Keep "no renewal" when she lifted the pause just before the month's end and the helper
  closes the month a moment later.* She is taking calls again at that moment, so the month
  renews as usual, and the old month's unused money still goes back (the mark). Nobody loses.
- *Protect the seconds between the pause and the cancelling of her coming calls* (entering the
  room, asking for more time). The calls are cancelled in the same round, a few seconds later.
  A call that began in those seconds is an ordinary call and is charged by its record.
- *A second query for "the oldest call not yet judged".* The round already takes calls in the
  order they were to start and makes a host's later calls wait behind one that cannot be
  judged yet.
- *Judge the whole visit to the room, not the booked time.* The judgement uses the same record
  and the same window as the charge, so "missed" can never disagree with what was charged.
- *An interrupted "Resume" keeping its old reason for the pause.* Nothing is lost either way.

## What Astra said about the code of part 1, and what was done with it

Astra read the code and named twelve things ("not ready"). Fable decided.

**Taken:**

- *A deadlock with the settling of a member's call.* The judging held the call's line and then
  asked for the member's membership; the settling of that same call holds the membership and
  asks for the call. Now the call's line is written last, after her memberships and months,
  which is the order the settling uses. Every judgement of one host already waits for her
  calendar's lock, so the call's own line need not be held.
- *The moment of the pause.* A round of the helper that began a while ago dated the pause at its
  own start, so a call booked since would never have been cancelled. The moment is now read
  once her calendar's lock is held.
- *The box and the email could name different calls* when three misses were judged in one
  round. With the moment read afresh for each judgement, a call judged after the pause is
  dated after it, and the box names the same two calls as the email.
- *A call that is over but whose room is not written down as closed yet* now makes her later
  calls wait, for 24 hours at most. Without this, a missed call before it and one after it
  could have read as two in a row although she was there in between.
- *A reason that was already there wins.* A member who stopped, or who did not take an offer of
  less time, is paused for that reason and not for "the host is not taking calls", so they do
  not come back with the time they had.
- *The member is told at every pause,* not only at the first one in their month.
- *Only a customer's request and a member's booking count.* A call a check script made, or a
  call with no booking, counts neither way.
- *The member's pages say the truth of the moment.* While she is paused: "cannot be resumed
  now", not "you can still book her like any customer". Once she takes calls again: "Hana is
  taking calls again", not "once she takes calls again".
- *The check script removes only what its own run made.*

**Not taken, and why:**

- *A capture that was written down and not yet sent when the month is given up.* This is how
  giving a month up has always worked, for "Cancel now" and for a paused account too; a charge
  that still arrives for a given-up month is written down as owed back and refunded. Changing
  it is a change to the membership's money code, not to this rule.
- *Calls that were not cancelled yet when she lifts the pause.* They stay booked with a host
  who is taking calls again. Nobody loses a call or money.
- *The helper's later tries switching "Available now" off in the same instant she lifts the
  pause and switches it on.* She switches it on again.

### Astra's second look, at the fixes

Astra read the fix commit once more and named six things ("not ready"); the new order of locks
it found sound. Fable decided.

**Taken:**

- *The helper's later try could cancel a call that had just begun.* The later try used the
  moment its round began. If a call of hers began while the round ran, it looked like a coming
  call. The clock is now read again for the later try.
- *A room written down as closed more than a day late could pause her wrongly.* Hana misses a
  call whose room stays open in the records for more than a day, is there for her next call,
  and misses the one after. The old call was then counted late, as the first of a new row. Now
  a call that comes up after a later call of hers was counted says nothing any more.
- *A call judged while she is paused is dated after the pause*, whatever the clock says, so her
  box cannot name a call her email did not.
- *"We write to you when Hana takes calls again"* is now said only to a member whose membership
  was paused for that reason: only those are written to.
- *"so you can resume now"* is gone from the paused member's page: the button below, or "It
  cannot be resumed at the moment", says it (Hana may have her membership switched off).

**Not taken, and why:**

- *One hundred calls that cannot be judged yet could fill a round.* That needs a hundred rooms
  that ended and were not closed, which means the helper that closes rooms is broken; then
  nothing is judged anyway, and it is caught up afterwards.
- *A member who had stopped the renewal, and whose first month was only held, can resume after
  the pause.* Resuming is the member's own press, with a card. Nothing happens to them unasked.
- *A member paused for a card that failed still reads "You can still book Hana like any
  customer" while Hana is paused.* The booking page tells them she is not taking calls.

## What CodeRabbit said about part 1, and what was done with it

CodeRabbit read pull request 324 and named 7 major and about 20 minor things. Fable decided.

**Taken:**

- *A room that never closes could still pause her wrongly.* Hana misses a call, is there for
  the next one, whose room stays open in the records for more than a day, and misses a third.
  Now a miss is not counted while an earlier booked call of hers is still not judged. (A call
  she came to counts as always.)
- *A call from "Available now" whose room is not closed yet* no longer makes her booked calls
  wait: it counts neither way, closed or not.
- *A coming call that could not be cancelled* is tried again for seven days, not one.
- *A member who had stopped the renewal, and whose first month was only held:* the membership
  is paused with the member's own reason, as at a month's end. (Astra had named this too.)
- *A customer who cancels a coming call by hand in the moment after her pause* is not charged
  the late fee: the pause would have cancelled it at no charge.
- *The Admin page writes down a lift only when one happened.* If she had lifted it herself
  meanwhile, the admin reads "She is already taking calls."
- *Words.* Someone invited who presses Join while she is paused is no longer promised an email
  nobody sends. An invitation's page says "is not taking calls" and not "her page is being
  checked". A member paused for another reason no longer reads "You can still book Hana" while
  she is paused. The Host Agreement says "joined during its booked time, however late", and
  its summary says the unused time goes back also if she has started again. The lawyer's file
  and the record say "at the price they had, or her member price of that day if lower". The
  plan and the record say the migration skips calls that have already started.
- *The check script:* Cory's missed call is a member's booking; the mark is compared across two
  pauses; the member's pause email is checked for its sentence about the money.

**Not taken, and why:**

- *A host who joins and leaves within the same second counts as not there.* The record gives
  whole seconds, and the founder's rule is "there for zero seconds".
- *Run the judging in its own loop.* The helper's round already waits for the membership work,
  which talks to Stripe as well; a pause is rare and its own Stripe work is short.
- *Calls not yet cancelled when she lifts the pause* (three points, one of them Astra's): a
  late try may still cancel them at no charge, or they stay booked with a host who is taking
  calls again. Nobody loses money either way. A saved "clean-up still owed" mark was not built.
- *A month that ended a minute before she lifted the pause, and is closed a minute after:* the
  member gets a new month with a host who is taking calls. That is what both want.
- *A call that starts in the very millisecond she lifts the pause; a booking that waits through
  a whole pause and its lift:* too narrow to matter.
- *The check script's leftovers at Stripe's test mode* (test customers, a hold whose release
  could not be confirmed), *an admin row it needs, and its test emails:* it runs only on a
  local test database, as its header says.
- *"Calls that have not started are cancelled" in the Host Agreement:* already says it.

## What building it changed

- "Your members have been told" is said after the button only when a member was written to.
- `missed-calls.ts` is loaded by the helper (`worker/closer.ts`), so it must not carry the
  website's "server-only" mark: the real check found this, the unit tests could not.
- Because the call that sets a pause off is written down last (the deadlock above), the pause
  email adds that call itself to the misses written before it. The real check caught the email
  naming the wrong call when this was first changed.
- The public host page needed no change: it already says "Hana is not taking calls at the
  moment" for a host who cannot be booked, on the website and in the apps.

## Part 2: the phone apps, as built

The server hands the apps the website's own box, as finished sentences (`callsPauseFor` in
`src/lib/app-door/calls-pause.ts` uses `pauseBox`), on the home screen's answer and the Hosting
screen's answer. The apps draw it (`mobile/src/hosting/calls-pause-box.tsx`): the title, the
sentences with the two calls in the phone's own time, and the button "Take calls again" when
she may lift it herself. The button sends the step `take-calls-again`, which runs the same
`takeCallsAgain` as the website's button and answers in the website's words. While the box is
on the home screen, the slide "Available now" is not drawn, as on the website. An app from
before this change ignores the new part; this app reads an older server that does not send it.

Astra read part 2 and named six things ("ready with changes"). Fable decided.

**Taken:**

- *A person with no host profile was told "You are taking calls again."* The step now answers
  "You do not have a host profile yet."
- *The home screen left the box out for a host whose page is not approved at the moment and who
  has nothing else to host*, where the website and the Hosting screen show it. The home answer
  now carries the box for anyone with a host profile.
- *A sign-in that ran out during the press* left the page, with the names in the box, on the
  screen. It is now taken off at once, as for every other step of the home screen.
- *An account paused as a whole during the press* could bring the slide back. The app now asks
  the opening question again after the press.

**Not taken, and why:**

- *The press went through but the page could not be read again*: the old box stays with the
  line that a newer answer did not come. Pressing again does nothing and says the same.
- *"We could not confirm that" is the app's own sentence* for a press whose answer was lost.
  Every step of the Hosting screen has such a sentence; the server cannot send one when it
  cannot be reached.

CodeRabbit was at its hourly limit when pull request 325 was opened. Part 2 moves no money,
so Fable read the whole change line by line in its place, as the standing rule says. One
thing was found and fixed: the box said "your members cannot use their time", and the answer
after the press "Your members have been told", also while memberships are switched off for
the apps. Every other screen of the apps names no members then. Now the box and the answer
leave members out while that switch is off.

## What is not built, and why

- **No rule for a host nobody books.** The founder's decision: such members choose to give.
- **The amount in the member's email.** The email gives the month's end date; the amount is on
  the member's page, because the calls that are cancelled a moment later change it.
- **A reminder to a paused host.** One email and the box. She is paused until she acts.
- **An appeal form.** After the second pause she writes to support, as after any pause.
- **The Payment Terms and the words beside the box a member ticks.** They still say that unused
  time is gone at the month's end, with one exception. The new rule gives the member more than
  they say, never less. A new version of the Payment Terms asks every person to accept the
  terms again, so its sentence waits for the next change to that document. It is in the
  lawyer's file.
- **A missed call still reads "Finished" on her calendar,** and counts in "1 call hosted". That
  is how the calendar has always shown a call nobody was charged for; the box names the calls.
- **A walk on the Android phone.** Part 2 was looked at on the iPhone simulator only.

## For the lawyer (each is in `docs/for-the-lawyer.md`)

- May Connect stop a host's bookings by itself after two missed calls, and is the Host
  Agreement's new section enough notice?
- A host whose own connection failed is counted as "not there". Is the way back (her own button
  the first time, support the second time) enough?
- A member's unused money of a month with a pause goes back to the member and not to the host:
  does the Host Agreement say so clearly enough, since elsewhere unused time is the host's?
- The Payment Terms (10.6, 10.11) and the words a member agrees to do not say this rule yet.
  Is it enough that the member gets more than they were told, until the next version?

## Changed on 29 December 2026: a customer cannot make her look absent

Two ways a customer could make an honest host "miss" a call, found by the founder and by Astra, and closed:

1. **He ended the call for both before she was in.** Closed at the button (`plans/51-end-call-now.md`, the
   section of the same day): the call is ended for both only while she is in it (in the room now, or in the call
   since its booked start). And in the judgement (`judgeCall`, `customerShutHerOut`): a call the customer ended for
   both in which she has no counted time counts neither way.
2. **He came in and then blocked her.** A block keeps both out of the room from then on, so she could not enter.
   Now the block is written on the call (`calls.host_kept_out_at`, migration 0172; `src/lib/safety/blocks.ts`):
   a call between the two that is under way and that he booked. It stays there when he unblocks her, because she
   may have tried to come in meanwhile. When the call is judged, the finished record decides: she has time in it
   and she came, as always; she has none and it counts neither way.

A host who ends the call herself, or who blocks her customer, gets no such help: a miss stays a miss.

**Not built, and why.**

- **A customer whose account is closed or paused while he sits in the room alone.** She cannot enter then
  either. It needs him to close his own account, or staff to pause him, in those minutes; his coming calls are
  cancelled by that step, and a cancelled call counts neither way. Left as it is.
- **A face check that fails for a technical reason,** or waits for staff, keeps her out too. Plan 179 decided
  that a last failed try counts as a miss; that decision is not touched here.
- **A block is free for him here.** A block of a call still to come costs what cancelling costs (plan 143); a
  block during a call she has not come into costs him nothing, because he pays for her time in the room and she
  has none. She loses that call's pay and is not paused. The founder decides money; not asked yet.

**Not built: how late the block came.** Bob waits 25 of his 30 minutes, Alice never comes, and he blocks her in
anger: that call counts neither way too, although she really was absent. A rule by minutes would have to guess what
"a fair chance to come" is, and it errs on the host's side only: she cannot make him block her. Her next missed call
still counts.

**What the reviews changed.** The first build judged such a call at the moment of the block ("she has not come,
so it counts neither way"). Astra: that wiped out a call she then really came to (her join message not in yet, or
he unblocked her), and a call she came to is what sets her count back. So the block only writes down that it
happened, and the judgement is made once, from the finished record. The security check: time in the room before
the booked start must not count as "she came" here; it does not, the judgement only knows time since the start.

Checked by `scripts/missed-calls-check.ts`, journey 10. One older check of that script was out of date since plan
176 (a host who cannot be paid yet can be asked for a time, so the pause for being away reaches her): put right.
