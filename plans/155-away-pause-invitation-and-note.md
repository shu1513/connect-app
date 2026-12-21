# Plan 155: a host who is away is paused, can invite the people she missed, and can add a note

20 December 2026. A plan only, but for rule 6a, which is built for the pause that exists.

## Why

The founder asked what happens when a host sets her hours ("Monday from 7-9") and then stops
opening Creator Blvd. The answer was: her hours repeat for ever, every request gets an email
to her, and each request ends by itself after 24 hours with "did not answer in time". Nothing
else happens. The next customer runs into the same thing. The founder: "it would make bad
customer experience I imagine?"

Fable first proposed to pause a host after three unanswered requests. The founder did not want
that: "3 unanswered request can be also the host didn't want to say no. or if the host is super
popular and 50 people try to book her every day, she can't just answer all of them. so the
problem is that ... the host is really not seeing anything."

Three things came out of that talk. They belong together: a host who comes back should be able
to start again, see who she missed, and offer them times, with a word of her own.

## What the founder decided (20 December 2026)

- **The pause.** "3 requests have run out plus she has not opened Connect for 14 days? then an
  automatic pause, but the host can sign back to her account and unpause herself (with this
  type of pause, the host can always unpause herself)".
- **The invitation.** "for all unanswered or declined calls requests, the host in the future
  can make 1 time slot invite for that customer ... maybe the host missed someone who tried to
  request her, but later the host logged in and want that customer, so the host can send that
  customer an invite of proposition of times. Or the host has to decline someone for now, but
  later the host is able to take on more clients and the host can invite that person also a one
  time invitation with the available times."
- **The note with a "no".** "when hosts decline, the host can attach a message ... not
  messaging between host and customers, but just with the decline there may be a note
  attached. of course the note with a 'no' is optional. the host doesn't have to write
  anything."
- **The note with proposed times.** "I think the host's proposal of times should also have an
  optional message if the host choose to send. for example 'Sorry I missed your call, I was in
  a location with spotty internet so I couldn't take calls. I made some available time for you
  here'".
- An earlier decision still stands (plan 99, 7 December): a host whom nobody asks is never
  paused for silence alone. "some customers rather just give hosts money and not necessarily
  book the host."

Astra was asked for its own view of the three ideas before this plan was written. It found all
three sound. What it added is worked in below and marked (Astra). Everything marked (builder)
is Fable's, and the founder may change it.

## What happens, told with Hanna

Hanna is a host with open hours every Monday evening. Tom, Maya and Sam are customers who have
never had a call with her. Cory is her member. Dan has a call with her booked for 5 January.

**1. Hanna goes quiet.** She last opens Creator Blvd on 1 December. Tom asks her for a call on
3 December, Maya on 8 December, Sam on 14 December. Each request runs out after 24 hours with
no answer. On 15 December two things are true: 14 days have passed since she was last there,
and three different people got no answer in that time. Creator Blvd pauses her hosting.

**2. What the pause does.**

- Nobody can ask Hanna for a call or book her. Her page says she "is not taking calls at the
  moment", as it does for any host who cannot be booked.
- A request that is still waiting for her answer ends at once. That person is told she is no
  longer available.
- Dan's booked call on 5 January **stays booked**. So does every other call she has coming.
- Cory cannot book while she is paused. What he has not used of his paid month goes back to his
  card at the month's end, and no new month is charged. This is plan 99's rule for members,
  unchanged.
- Cory gets no email about the pause. If he tries to book, her page tells him: "Hanna is not
  taking calls at the moment. Membership time you have not used by January 5 goes back to
  your card."
- Hanna gets one email. Nobody at Creator Blvd has to do anything.

**3. Hanna comes back.** On 20 December she opens Creator Blvd. On her home page and her
Hosting page, on the website and in the phone apps, she sees:

> **You are not taking calls at the moment.** 3 requests ran out while you were away.
>
> **Take calls again**

She presses the button. People can ask her again, and her members are told. She can do this
every time; there is no "next time only Creator Blvd can lift it" for this kind of pause.

**4. She sees who she missed.** Her Requests page has a new part, "Earlier requests", with Tom,
Maya and Sam. Each has one button, **Invite**.

**5. She invites Tom.** She presses "Invite" on Tom. The calendar she knows from "Propose
another time" opens: her open hours are already in, and she can add other times. Under it is
one field, "Note (optional)". She writes "Sorry I missed your request, I was somewhere with
spotty internet. Here are some times." and presses "Send invitation".

**6. What Tom gets.** A message from Creator Blvd on his Messages page (and the usual alert on
his phone):

> **Hanna invites you to a 30-minute call**
> Hanna wrote: "Sorry I missed your request, I was somewhere with spotty internet. Here are
> some times."
> Choose by Monday, December 21 at 3:00 PM.
> *(the calendar with her times)*

Tom picks Tuesday 7:00 PM. He sees her price of that day and confirms his card, as for any time
a host proposes. The call is booked. Hanna does not have to say yes again: she offered the time.

**7. A "no" with a word.** A week later Hanna gets more requests than she can take. On one of
them she presses "Decline". A small box asks "Decline Maya's request?" with an empty field for
a note. She writes "I'm fully booked until mid-January, please try me then" and presses the
box's "Decline". That customer reads, in the message he gets today:

> Hanna could not make Monday, December 28 at 7:00 PM. You are welcome to ask for another time.
> Hanna wrote: "I'm fully booked until mid-January, please try me then"

In February she has room again, finds him under "Earlier requests" if it is still within 30
days of her "no", and invites him.

## The rules

### A. The pause for a host who is away

1. **When. (founder; the details Astra and builder)** Both must be true at the same moment:
   - she has given no sign of life for 14 days. This is the date the app already keeps for
     people who host (`user.hostLastActiveAt`, plan 79): signing in, using Creator Blvd while
     signed in, joining a call, pressing "Collect earnings". Nothing Creator Blvd does moves it;
   - since that date, requests from **3 different customers** ended because she did not answer
     in time. (Astra: different customers, so that one person cannot pause her by asking three
     times.)
2. **Which requests count. (Astra, builder)** Only a request for a later time that ran out
   unanswered. Not a request for a call now (that one already switches "Available now" off),
   not a request whose time one of her calls had taken, not one the customer took back, and not
   one that ended at the card step.
3. **Who is looked at. (builder)** A host who can be asked today. A host who is already paused
   (for missed calls, or her whole account), whose account is closed, or whom nobody can book
   anyway is left alone.
4. **How often. (builder)** The helper looks once an hour. The 14th day may come days after the
   third request ran out, so the look cannot hang on a request ending.
5. **What the pause does. (founder; Astra)** Nobody can ask her or book her, "Available now"
   is off, and requests that wait for her end at once. **Her booked calls stay booked**
   (Astra: she may still mean to come).
6. **Her members. (Astra; builder agrees)** As in plan 99, rules 8 to 11: a running paid month
   is marked and its unused money goes back to the member at its end; a month that is only held
   is let go; no new month while she is paused; the member resumes by himself at his old price,
   and is told when she takes calls again. Why, when the founder has said a member who never
   books is fine: this host cannot be booked at all, so a member would pay for time he cannot
   use.
6a. **What her members are told. (founder, 20 December)** No email at the pause. This holds for
   this pause and for plan 99's pause, which sends one today: "maybe Hanna was just on a
   flight with no wifi. or a family emergency. this email gives a super bad experience for the
   customers who are members of the host". The member reads it where he tries to book: "the
   member may get angry because he is paying a monthly membership fee. so we should let the
   member know that his unused minutes or money would be refunded at the end of the month".
   So her page says to a member, under "is not taking calls at the moment", that his unused
   time goes back to his card, with the date. His membership page says so already.
   What stays (builder): the email about a booked call of his that was cancelled (plan 99's
   pause only; he must know not to come), the email when money goes back to his card, and the
   email when his membership is paused at a month's end. A member whose first month was only
   held on his card gets no email either when the pause lets that hold go and pauses his
   membership (Astra's point: it is the same letter in other words). And the reminder before
   a renewal, which the Payment Terms promise, is sent again for a month in which she was
   paused and is back, saying that unused time goes back to his card. "Hanna is taking calls again" goes
   only to a member whose membership was paused meanwhile, because only he can resume it; to
   the others it would announce the end of something they were never told.
7. **She lifts it herself, every time. (founder)** One button. Signing in alone does not lift
   it: she presses the button, so she knows what happened.
8. **Counting starts again. (builder)** Opening Creator Blvd moves her date, and so does the
   press of the button itself, so a new pause needs 14 new days and 3 new people. (The date is
   exact to about a day: it is written down once an hour at most, and for a sign-in that
   stays in use once a day. So "14 days" can be a day more or an hour less. A second, exact
   date only for this rule is not kept.)
9. **Missed calls win. (Astra: "never overrides a stricter pause"; the founder, 20 December:
   "yes being away and missing booked calls are 2 separate things")** Her booked calls are
   judged while she is paused for being away, as always. This pause and its lift leave plan
   99's count alone: a call she missed before going away still counts, and "her next call
   decides" stays as it was. If the count says so (two missed in a row, or one while her next
   call decides), the pause becomes plan 99's pause, with plan 99's rules: her coming calls
   are cancelled, and who can lift it is decided there.
9a. **A customer who cancels a booked call during the pause pays no late fee. (builder)** As
   during plan 99's pause today. She has not been there for 14 days; he should not pay for
   giving up on her. (Astra would charge the usual late fee, since the call still stands.)
10. **What she is told. (builder)** One email at the pause, and the box above. No reminder.
11. **What others are told. (as plan 99)** Only that she "is not taking calls at the moment".
12. **The team's time. (founder's wish)** No email to the founder. The Admin page's People list
    shows the pause and why, and "Let her take calls again" works as it does today.

### B. The invitation

13. **Who can be invited. (founder; the details Astra and builder)** A customer whose request
    for a later time ended without a call from her side: she did not answer, she said no, one
    of her calls took the time, or it ended because she was paused for being away. Not when the
    customer took it back or his card step failed, and not a request for a call now.
14. **For how long. (Astra)** Within 30 days after that request ended. Without a limit a host
    would slowly gather a list of strangers she can contact for ever.
15. **One invitation per person. (founder: "1 time slot invite", "one time invitation";
    Astra)** The list shows each person once, with his newest such request. Once he is invited
    he is off the list, whatever he does with the invitation. If he asks again later and that
    request ends too, he is on it again. The sending itself checks this once more, with both
    calendars locked: the request must be his newest one that counts, and made after any
    earlier invitation to him. Rules 16 and 20 are checked there too.
16. **Not on the list. (builder)** Someone who already has a request waiting with her, a call
    coming with her, or times from her still open; someone who blocked her or whom she blocked;
    a closed or paused account.
17. **What she sends. (founder; plan 131)** All her free times, with the calendar of "Propose
    another time": her open hours are in by themselves, and she can add other times. For the
    length he asked for. The time he first asked for is offered too if it is still free.
18. **How long he has. (founder, 20 December: "i would keep it 24 hours for now")** 24 hours,
    as for every time a host proposes. (Fable had proposed 3 days; Astra 24 hours.)
19. **Booking it. (plan 131; Astra)** He chooses a time and it is booked with no second yes
    from her. At her price of that day, and he confirms his card anew: the old request's
    permission is never used again. Nothing is kept free until he chooses.
20. **How many at once. (builder)** At most 10 invitations open at a time. Each one is a promise
    to take whichever time he picks.
21. **How he is told. (builder)** As for every time a host proposes: the message on his
    Messages page with the calendar inside it, the alert on his phones, and the short email
    that exists for proposed times. No new kind of email. (Astra would send no email. Fable's
    reason: he has 24 hours to act and may not open Creator Blvd by himself.)
22. **She can take it back** while it is open, on the page where she takes back any times she
    proposed. Taken back, it still counts as her one invitation.

### C. The note

23. **Where. (founder)** In three places, always optional: with a "no" to a request, with times
    she proposes in answer to a waiting request, and with an invitation.
24. **Her own words. (founder's example; Astra would allow only ready-made sentences)** Up to
    300 characters, the limit of the note a customer writes with his request.
25. **One way. (founder)** The customer cannot answer it. It is not a conversation, and it
    opens none. The rules for messaging (plan 49) stay as they are.
26. **Shown as hers. (builder; answers Astra's worry)** Under Creator Blvd's own sentence, as
    `Hanna wrote: "…"`. Plain text; a web address in it is not made into a link.
27. **Where it is not. (builder)** Not in an email and not in the alert on a phone. Her words
    are read on Creator Blvd, where they can be reported.
28. **Report. (builder)** Beside her words is a small "Report". It opens the report form the
    request already has; the note is copied into the report, as the customer's own note is.
    The form already has the reason "Asked to pay outside Creator Blvd".
29. **Not for a call now. (builder)** A "no" to a call that is ringing has no note: nothing is
    read while a call rings.
30. **"Decline" asks first, and the note is typed there. (the founder, 21 December 2026;
    this replaces the builder's "a no stays one press")** "Decline" opens a small box: "Decline
    Maya's request?", an empty field "Add a note (optional)" with nothing to unfold, and the
    buttons "Decline" and "Cancel". Nothing is declined until the box's own "Decline" is
    pressed. The founder: "when the host clicks decline, then there is a confirmation pop up,
    that is where the host can optionally write the note", "in case someone clicked on decline
    by accident", and "there shouldn't be a link 'add a note' there, how about directly a box".
    The same on the website and in the apps. A call asked for right now is not in this (rule
    29). In the form of proposed times and of an invitation, "Add a note" stays as it was: it
    is already inside a form with its own send button.

## What gets built

Four parts, each with the usual flow (build, Astra, pull request, CodeRabbit).

**Part 1: the pause (the rule, the website, and what the apps are handed).**

- Migration: `host_profiles.calls_pause_reason`, empty for plan 99's pause and "away" for this
  one. (As built, a second column, `calls_away_from`: the moment her being away is counted
  from where that is later than her last sign of life, which is the lift of a pause. Without
  it an admin's lift, which moves no sign of life, would be undone by the next hourly look.
  While she is paused it holds the moment her absence was counted from, so her box can count
  the requests that ran out since.) The requests are counted from `bookings`.
- `src/lib/missed-calls/`: a round for the helper that finds hosts to pause (rules 1 to 4) and
  pauses each under her calendar's lock with the step plan 99 has (`pauseInStep`), which marks
  and gives up her members' months. With the lock held, her date and the three requests are
  read once more, and she is left alone if either no longer holds: a sign-in writes the date
  without that lock, and she may have come back between the look and the pause. For this reason the step leaves her count of missed calls,
  "next call decides" and the date counting starts from as they are. What comes after the step
  (`finishPause`) leaves her coming calls alone for this reason: it only switches "Available
  now" off and ends waiting requests. The helper's later tries (`runMissedCalls`, seven days)
  hand the reason on, so that a late try never cancels a call.
- Requests that end at this pause get an ending reason of their own, with the words the
  customer reads today ("is no longer available"). `endWaitingRequestsOf` gives one reason to a
  suspended account, a closed one and plan 99's pause; without its own reason, rule 13 could
  not tell these requests from those later.
- `afterJudgement` (`rules.ts`): only plan 99's own pause stops the counting of missed calls
  (rule 9). When the count calls for plan 99's pause while she is paused for being away, a
  branch of its own changes the reason, the date and who can lift it, sends plan 99's email to
  her and cancels her coming calls. It does not go through her members' months again.
- `takeCallsAgain`: for this reason the host can always lift it; her count and "next call
  decides" stay as they were; and her own press is written down as a sign of life
  (`noteHostActive`), so rule 8 does not hang on the daily renewal of a sign-in.
- The phone apps renew a sign-in on an hourly timer (`mobile/src/lib/opening.tsx`). When this
  part is built it is checked that the timer does not run while the app is out of sight, so an
  app left in a pocket does not count as "opened".
- Her members' emails (rule 6a): `queueHostNotTakingCallsEmail`
  (`src/lib/membership/emails.ts`) is no longer sent, at this pause or at plan 99's.
  `queueHostTakesCallsAgainEmail` goes only to a member whose membership is paused for this
  reason, and loses its sentence about cancelled calls.
- Her page for a member (`notTakingWords`, `src/lib/profiles/host-page-words.ts`, and what the
  apps are handed for her page): one more sentence for a member with a running paid month,
  with the month's end. The member's own page has it (`hostNotTakingCalls`,
  `src/lib/membership/member-words.ts`); its words are looked at once more, so both pages say
  the same in as few words as possible.
- Late cancelling (`cancelOutcomeFor`, `src/lib/payments/cancel.ts`) is left as it is: no late
  fee while she is paused, for either reason (rule 9a).
- Words: the box, the email, the Admin page's line (`src/lib/missed-calls/words.ts`). The apps
  already draw the box from finished sentences the server hands them
  (`src/lib/app-door/calls-pause.ts`), so the apps need no new build for the box.
- The Host Agreement's draft gets the rule, where plan 99's rule stands (as built: the draft
  of 21 December 2026, section 17.2b).
- The checks are three more journeys in `scripts/missed-calls-check.ts`, not a script of their
  own: they use that script's hosts, members and calls, and the two pauses share their code.

**Part 2: the invitation on the website.**

- Migration: `time_proposals.invitation` (yes or no). An invitation is a proposal that answers
  a request that has already ended.
- `src/lib/booking/proposals.ts`: `inviteAfterRequest`, beside `proposeTimes` and sharing its
  checks (her identity check, her offer, blocks, the calendar's time zone, "something must be
  there to choose"). It does not end the request (it has ended) and does not change its
  history. It checks rules 14, 15, 16 and 20 itself, under the calendar locks `proposeTimes`
  takes: a list opened on day 29 must not send an invitation on day 31.
- The old time: `oldStartOf` answers "none" for an invitation. That one change lets both
  `proposedStarts` show the time he first asked for and `proposedStartOffered` accept it.
- A reader for the list (rules 13 to 16), and the part "Earlier requests" on
  `src/app/host/requests/page.tsx` with the person's box and "Invite".
- The customer's side is the proposal's own: `src/components/proposal-choice.tsx`, the page
  `/proposals/<id>`, the kept time and the card step (plans 56 and 131). The words differ
  ("invites you to a call"). The row on top of his home page (plan 142,
  `choicesWaitingFor` in `src/lib/booking/waiting-choices.ts`) gets a row of its own for an
  invitation: today's row names the old time with "Cannot do", which is wrong when she offers
  that very time again.
- `scripts/propose-times-check.ts` gets the invitation's journeys.

**Part 3: the invitation in the phone apps.** "Earlier requests" with "Invite" on the apps'
requests screen (`mobile/src/requests/`), using the apps' own calendar for proposing
(`propose.tsx`), and the invitation's own row where the apps show times a host proposed
(`appChoices`). Two things the apps need besides: the server's step that hands the apps her
week for proposing (`proposeWeekFor`, `src/lib/app-door/requests.ts`) refuses a request that
has ended, and must take one that can be invited; and the home screen shows the way to her
requests only while something waits (`RequestsForYou`, `mobile/src/home/sections.tsx`), so
the Hosting screen gets a lasting link to it, as the website has.

**Part 4: the note, website and apps.**

- Migration: `bookings.host_note` and `time_proposals.note`.
- `decline`, `proposeTimes` and `inviteAfterRequest` take the note (trimmed, 300 characters).
- The note is never put into the message's own words: `tell` (`src/lib/messages/messages.ts`)
  and `noInMessages` (`src/lib/booking/emails.ts`) use the same words for the message and its
  email, and those stay as they are. The note is stored on its own and drawn on its own, under
  the message: on the Messages page, in the proposal's box (`ProposalChoice`), and in what the
  apps are handed (`connectMessagesFor`, `proposalForApp`), each with the first request's id
  for "Report".
- The report (`reportedPersonFor`, `src/lib/safety/reports.ts`) copies her note with a "no" and
  her note with proposed times, each under its own name, and the founder's page of reports
  (`src/app/admin/reports/page.tsx`) shows them. A customer can already open the report form
  for a request of his that has ended.
- The field on the website's request list and proposal box, and in the apps.

## How it is checked

In the check scripts, against a private database whose name ends in "_check":

- The pause: two people in 14 days do not pause her; three requests from one person do not;
  three people in 13 days do not, and the same three on day 14 do; a host who opened Creator
  Blvd on day 10 is not paused; a call-now request does not count; a waiting request ends; a
  booked call stays; Cory's month is marked and a held month is let go; she lifts it twice in
  a row without help; two missed booked calls during the pause turn it into plan 99's pause,
  and so do one missed call before she went away and one after; her members get no email at
  either pause, and her page tells a member that his unused time goes back; a late try of the
  helper cancels no call.
- The invitation: only the right endings are on the list; day 31 is off; one person is there
  once; after an invitation he is off; he chooses, confirms his card, and the call is booked at
  her price of that day; a blocked person cannot be invited; the eleventh open invitation is
  refused; the old time is offered when free.
- The note: 300 characters go, 301 do not; no note changes nothing in today's messages; the
  note is in the message and in a report, and not in the email or the phone's alert.

Then by hand in a browser as Hanna and as Tom, and on the iPhone simulator and the Android test
phone for parts 3 and 4. The older check scripts that read the request list and the proposal's
box are run again (`git grep` for their marks).

## What Astra said about this plan, and what was done with it

Astra read the plan against the code before anything was built: "ready with changes", ten
points. Fable decided.

**Taken (each is worked into the rules and "What gets built" above):**

- *This pause must not wipe out a missed call.* Plan 99's pause step and its lift set the count
  of missed calls back to zero. A host could miss one call, go away, come back, miss another,
  and never reach plan 99's pause. Now this pause and its lift leave the count alone (rule 9).
- *Her members' email would say their booked call was cancelled.* Settled another way since:
  the founder took that email away altogether (rule 6a).
- *Turning this pause into plan 99's pause needs its own branch,* which does not go through
  her members' months a second time; and the helper's later tries must know the reason, or a
  late try would cancel calls that are meant to stay.
- *"Opened Creator Blvd" is written down once a day at most.* So her press of "Take calls
  again" is written down by itself, and the apps' hourly timer is looked at when part 1 is
  built.
- *The time he first asked for would be shown and then refused.* One change in `oldStartOf`.
- *Requests that end at this pause need their own ending reason,* or the list of "Earlier
  requests" could not find them.
- *One invitation per person is checked in the sending itself,* under the calendar locks.
- *Two screens need more than new words:* the customer's row for an invitation, and in the apps
  a lasting way to the requests screen and a server step that takes an ended request.
- *The note is stored and drawn apart from the message,* so it can never slip into an email,
  and the report and the founder's page of reports carry it.

**Not taken, and why:**

- *Charge the usual late fee when a customer cancels a booked call during this pause.* Astra's
  reason: the call still stands, so the ordinary rule should hold. Fable's: she has shown no
  sign of life for 14 days, and a customer who gives up on her should not pay her for it. It
  is also what the code does today for every pause (rule 9a).

**What Astra found sound:** the members' money (a month that is only held has no booked call,
because a member's booking takes the month's money first; a running month's booked money stays
set aside and is settled as always); the count from `bookings` (`endedAt` is there); the
customer's walk through a proposal that points at an ended request, with the stored time to
answer and a fresh agreement to the card; and the report form for an ended request.

## What CodeRabbit said about this plan, and what was done with it

CodeRabbit read pull request 529 and named four things. Fable decided.

**Taken:** her date and the three requests are read once more with her calendar locked, before
the pause is written; the 30 days are checked again in the sending of an invitation; the
lawyer's question about the invitation now says what the rules say (30 days from the request's
end, and the person may have had a call with her before).

**Taken in words only:** *keep an exact "last sign-in" for this rule,* because the date the app
keeps is written down at most once an hour. Rule 8 now says how exact the date is. A day more
or an hour less changes nothing for a host who has been away for two weeks, so no second date
is kept.

## What is not built, and why (kept up to date)

- **Built so far:** rule 6a (20 December 2026: no email to members at a pause, and the line
  on her page), part 1, the pause for a host who is away, part 2, the invitation on the
  website, part 3, the invitation in the phone apps, and part 4, the note, on the website and
  in the apps (all 21 December 2026). The whole plan is built.
- **Her own note, shown back to her.** After she sends a "no", times or an invitation, her
  screens do not show what she wrote. The note is for the other person; showing it back would
  be one more line on her list of requests.
- **A note with a "no" to a call asked for right now.** The ringing box has two buttons and no
  sentences (the founder's rule for that box). The note is for requests for a later time.
- **Changing or taking back a note.** It is sent with the answer, like the answer.
- **The note field in a browser with JavaScript switched off** (Astra's point). In the form of
  proposed times the field is switched off while "Add a note" is folded, so that words folded
  away are not sent; without JavaScript it stays off. She can still propose times and invite.
- **"Decline" on the website with JavaScript switched off.** The box that asks first is drawn
  by script, and the button on the page sends nothing by itself (as "Block" does): a press
  that came before the question could be asked would be a "no" by accident, which is what the
  box is there to stop. Such a host accepts and proposes as always; to decline she uses a
  browser with scripts, or the app.
- **The box before "Decline" for a call asked for right now.** Such a call is answered in the
  ringing box, which stays two buttons; where its request still stands on the list, "Decline"
  there is one press as before.
- **The request's day and time in the apps' box.** The website's box says them under the
  question, because it covers the list. The apps' box names the person only.
- **A look on the Android test phone** for parts 3 and 4. No test phone was connected during
  the build; the apps were looked at on the iPhone simulator, and both share one code.
- **More than the newest 50 people on "Earlier requests".** A host who leaves more than 50
  people without a call in 30 days sees the newest 50. Each one she invites makes room for the
  next. A page with "Show more" can come when a host needs it.
- **A way to invite from a customer's own page or from Messages.** The list on her requests
  page is the one place.
- **Two narrow gaps Astra named, left open (21 December 2026).** A host who lifts a
  missed-calls pause in the very minute it was made, before the helper cancelled her coming
  calls, keeps them (plan 99's own gap). And a renewal reminder written in the minute before a
  pause, and dropped at sending because of it, is not written a second time. Both need a
  window of about a minute; closing them would mean new bookkeeping.
- **A box that names the people.** Her box says only how many requests ran out. Who they were
  comes with "Earlier requests" in part 2.
- **A sign of life from a browser tab left open.** A sign-in that is used counts, and a page
  that stays open asks the server by itself. A host with Creator Blvd open on a computer that
  is switched on is treated as there. Telling her own presses from a page's own questions
  would need a second date; not worth it for this rule.
- **A reminder before the pause.** She already gets an email for every request. One more email
  would go against the founder's wish for few emails.
- **Lifting the pause by signing in alone.** The founder's words are that she unpauses herself.
- **A note when a booked call is moved** (plan 131, part 2). The founder asked for the note
  with a "no" and with times she proposes for a request.
- **Ready-made sentences in place of her own words** (Astra's suggestion). The founder's own
  example is a sentence no list could hold.
- **A check of the note's words by a machine** (phone numbers, links). The customer's note has
  none either; a report reaches the founder.
- **An invitation to someone who never asked her** (a follower, say). Only a request opens it.
- **The old request's line beside the invitation.** For 24 hours his home page still shows how
  the old request ended. Rare, history, and gone after a day (Astra's point 5 on part 2).

## For the lawyer (each is in `docs/for-the-lawyer.md`, section 100)

- May Creator Blvd stop a host's bookings by itself when she has not opened it for 14 days and
  three people got no answer? Is a new sentence in the Host Agreement enough notice?
- Her members' unused money of that month goes back to them and not to her. Is that covered by
  what plan 99 added to the Host Agreement, or does this second reason need its own words?
- A host may send one invitation, with an email, to a person whose request for a call ended
  without a call within the last 30 days. He may never have had a call with her. Is that email
  advertising, and does it need a postal address or a way to stop it?
- A host's own words reach a person she has never had a call with, inside a message from
  Creator Blvd. Do the Community Rules and the Terms cover what she writes there, and does
  Creator Blvd have to look at it before it is shown?
