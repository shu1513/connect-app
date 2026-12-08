# Plan 102: "Propose another time": choose the time on a calendar

On 8 December 2026 the founder pressed "Propose another time" on a request and got one typed
field ("Start", a day and a time) and the button "Propose this time". The founder:

> "I wonder if instead of this, I can get a mini calendar where I can just click on that
> calendar and then confirm to propose the new time. The calendar would include all my existing
> books and such so I don't/can't overlap the proposed time."

Fable answered that the calendar already exists (the one under "A time for one person" on
"Available hours", plan 97) and described the change below. The founder then asked: "the
customer requested the length, so the host can't change the length right? the host can only
propose a different time yes?" Yes: that is how it is today, and it stays (the price is the
host's price per 15 minutes on the day the person books the proposed time, for the length they
asked for; a proposal carries no price of its own). The founder: "yes
build it, you know the flow with Astra and CodeRabbit". That is the go-ahead for this plan.

**Nothing about what a proposal is changes** (plan 69, decision 4): which requests can be given
another time, that the person's request ends at once, that the new time is kept for them for up
to 24 hours, what they are told, and every rule the new time is held to (not too soon, not
touching anything she is taken for, the limits). This plan changes only how she chooses the time.

## The change, told with Maria

Maria is a host; her calendar's time zone is New York. Ava asked her for a 30-minute call on
Wednesday at 1:00 PM. Maria cannot do 1:00 PM and presses "Propose another time" on Ava's
request.

Under the three buttons, where the typed field stood alone, she now sees **one week of her
calendar** (three days on a narrow screen), the hours down, in her calendar's time zone, with
arrows to the days before and after. It is the calendar she knows from "A time for one person":

- **Grey blocks, "You are taken":** her calls with the break after each, calls and requests of
  her own with other hosts, and the times she is keeping for someone. A proposed time may not
  touch any of these.
- **A striped part, too soon or too far ahead:** before the earliest moment a proposed time may
  start for her, and later than 90 days from now. Both come from the server's own rule, the one
  that is checked when she proposes.
- **Dashed orange outlines, "Asked for, not answered yet":** the time Ava asked for, and every
  other request that is still waiting for Maria's answer. They do not stand in the way of a
  proposal (a request takes none of her time until she accepts it); they are there so that she
  sees what she is moving away from, and does not put Ava where somebody else is waiting.
- **Her block:** Maria presses Wednesday at 3:00 PM. An orange block appears there, 30 minutes
  long, because Ava asked for 30 minutes. Maria cannot make it longer or shorter. With a mouse
  she can drag it to another time or day in view; a finger taps where it should go. It moves in
  quarters of an hour. Her break after the call is the pale tail under the block.
- The calendar opens on the week of the time that was asked for (or, when that week is all "too
  soon", on the first days a time can be proposed), with the hours around that time in view.

Under the calendar stand the typed field "Start", as today, and the button **"Propose this
time"**. The block and the field always hold the same time. A line says what is chosen:
"Wednesday, December 9, 3:00 PM, for 30 minutes." Nothing is sent until she presses the button:
that press is her confirmation, because a proposal ends Ava's request and cannot be undone.

If the block (with her break) touches something grey, or lies in the striped part, the block
turns red and the line says why, at once, in the server's own sentence ("You are already taken
at that time: …"). If she presses the button all the same, the server refuses, as it does today.

**After the press.** When the time is proposed, the page is drawn anew with "Proposed. Their
request for the old time has ended, …" where it is said today: at the top of the page, or, from
the box over the home calendar, in that box or over the days (the way back is the one of today,
`backTo`). When the server refuses (the time is taken, too soon, the very time Ava asked for, …),
its sentence now stands beside the button and the calendar stays open with her block where she
put it, so she moves the block and presses again. (Today a refusal draws the page anew, the form
folds shut, and what she typed is gone.)

One refusal still draws the page anew: her calendar has another time zone than the form named
(she changed it in another tab). Every press from that form would be refused again, and a time
chosen under the old zone must never be sent under the new one. So the page comes back with the
new zone, the form empty and folded, and the sentence at its top, as today. The form is also
started again whenever the page is drawn with another time zone.

If the press gets no answer at all (the connection dropped), the form does not say "not sent":
the time may have been proposed all the same. It says that Connect could not tell, and to load
the page again and look whether the request is still there.

The same piece is drawn wherever a request is: the home page, the page "Requests", and the box
that opens over the home calendar when she presses a requested time (plan 93).

## What is built, in two parts

### Part 1: the website

- `src/components/pick-week.tsx` (new, a browser piece): the calendar itself, taken out of
  `src/components/keep-time.tsx` unchanged in what it draws and does (the days, the hours, grey
  and striped parts, the block, press, drag, tap), so that both places use one piece. New in it:
  the dashed outlines of requested times, the day and the hour it opens on, and how tall its
  window of hours is (about six hours for a proposal, since it stands inside a request; nine on
  "Available hours", as now). One thing is new on "Available hours" too: a time typed into
  "Start" whose block would be out of sight brings its hour into sight (before, only its days
  came into view).
- `src/components/keep-time.tsx`: uses that piece; nothing she sees on "Available hours" changes.
- `src/components/propose-time.tsx` (new, a browser piece): the form of one request: the
  calendar, "Start", "Propose this time", the server's refusal beside the button, the line that
  says what is chosen. Before the page's script runs, and in a browser where it never does, the
  form is the one of today: a typed field and a button, sent to `proposeAction`. The calendar
  is drawn when the form is first opened: every request's form is on the page folded shut, and a
  host with fifty requests would otherwise be sent fifty calendars nobody looks at. A refusal is
  shown only while the time it refused is the one chosen.
- `src/app/bookings/[id]/actions.ts`: `proposeNow({ id, from, start, zone })`: proposes through
  `proposeAsTyped`, the function of today. Proposed: it goes to the same page with the same
  sentence as `proposeAction`. Refused: it answers with the sentence and changes nothing (a
  changed time zone: the page anew, as above).
- `src/app/host/requests/request-list.tsx`: asks once for the calendar's numbers
  (`keepWeekFor`, the list `proposeTime` itself checks against) when at least one request on
  the list can be given another time, and hands each request's form its length and the times
  asked for. Those times are those of every request that waits for her, also where the list
  shows only a part of them (the home page's first few; the people of one time in the box over
  the calendar): the home page hands the list all of them (`everyone`). The numbers are asked
  for once while a page is drawn, though the home page draws the requests twice.
- Words: "Asked for, not answered yet" (the key under the calendar) and the sentence for a
  press that got no answer.
- `scripts/home-browser-check.ts`: in a real browser: opening "Propose another time" shows the
  calendar on the week of the time asked for, with her call grey and the requested time
  outlined; a press puts a 30-minute block there and fills "Start"; a block on a taken time
  says so, and proposing it is refused beside the button with the request still waiting and the
  block still there; a free time is proposed as before.
- `docs/module-record.md`: the section for this plan.

### Part 2: the phone apps

"Propose another time" in the apps (`mobile/src/requests/propose.tsx`, used on the screens
"Requests", a single request, and the box over the home calendar) gets the app's own calendar
(`mobile/src/hosting/keep-week.tsx`: three days, a tap puts the block, no dragging). First
planned as a pull request of its own; it is in the same pull request as part 1, so that one
review reads both.

- The server gets one new question for the app (`POST /api/app/bookings/[id]/propose-week`,
  `proposeWeekFor` in `src/lib/app-door/requests.ts`): the calendar's numbers for a proposal on one
  request (taken times, earliest, latest, break, today, the time zone, the length asked for,
  the requested times, the words). The app asks it when she opens the form, so the numbers are
  fresh and the lists of requests carry nothing more than today. It is answered to the host of
  that request only: the customer can read their own request, and must never be sent her
  calendar.
- The three screens hand the form the request it is for and the time that was asked for; the
  app's calendar learns to open on a given day and to draw the outlines of requested times. It
  is drawn only while the time zone of its numbers is the one the form names.
- The day-and-time field stays, in step with the block. Without an answer to that question (no
  connection, an older server) the app shows the field alone, as today.
- An app that is already installed keeps its form: nothing it reads changes.
- Checks: `scripts/app-booking-check.ts` for the server's answer (what it holds, who gets it,
  that asking changes nothing), a unit test for the app's rule of that answer
  (`proposeWeekOf`), and a look on the iPhone simulator.

## Which points are whose

**The founder's:** the time is chosen by a click on a small calendar and then confirmed; the
calendar shows what she already has, so that a proposed time cannot overlap it; the length stays
the one the customer asked for.

**Fable's, not confirmed by the founder:**

- A. The calendar is the one of "A time for one person" (same look, same code), not a new design.
- B. Requests that still wait are drawn as dashed outlines and do not block. All of them have
  one look; the one being answered is not drawn differently from the others.
- C. It opens on the week of the time asked for, with that hour in view; its window shows about
  six hours and scrolls.
- D. The typed field stays under the calendar (a keyboard, a screen reader, a time that is not
  on a quarter of an hour).
- E. A block on a taken time turns red and says why; the button is not switched off, because
  what the browser knows may be a minute old. The server decides.
- F. A refusal is said beside the button without drawing the page anew; a proposal that went
  through draws the page anew with the sentence at its top, as today.
- G. In the apps: three days, a tap, and the numbers fetched when the form is opened.
- H. On "Available hours" too, a time typed into "Start" now brings its hour into sight (the
  calendar is one piece for both).

## What is not built, and why (kept up to date)

- **A request for a call right now** has no "Propose another time", as before (plan 69): it is
  answered within minutes, and a kept time must start hours ahead.
- **Changing the length in a proposal.** The founder asked and agreed: the host chooses only the
  start, the length stays the one the customer asked for. A proposal has no price of its own:
  the person pays the host's price on the day they book it, as with any kept time (plan 56).
- **In the apps, the calendar does not jump to the hour that was asked for.** It opens on the
  right day; the hours are part of the screen she scrolls, from 7 AM down (Astra, second round:
  a request for late evening lies far down). On the website the calendar has its own window of
  hours, which opens on that hour. In the app the same would mean moving the whole screen for
  her, on three different screens; "A time for one person" in the app does not do it either.
- **Names on the grey blocks.** They say only that she is taken, as on "A time for one person";
  who it is with is on the calendar of her home page.

## What Astra found in the plan (8 December 2026)

Seven points, read against the code by Fable, who decides. Taken: the price is not "kept" by a
proposal (the wording above); the outlines come from every waiting request, not only the ones a
list shows; a changed time zone draws the page anew instead of leaving a form that can only be
refused; where the success sentence stands from the box over the calendar; the app's question is
for the host only, and the app's screens must hand over the request and its time; the browser
check must type the way a person does, press the form's own button, and look for the refusal in
the server's own line; a press without an answer must not say "not sent". None was left out.

## What Astra found in the code of part 1 (8 December 2026)

"Ready with changes", eight points, read by Fable, who decides. Taken, seven: a refusal that
arrives after she has moved the block was shown beside the new time (it is now tied to the time
it refused); every folded request drew its own calendar (drawn on first opening now); on
"Available hours" a typed day no longer became the first of the three days on a phone when it
was already in view (put back as it was), and the hours follow a typed time only, never a press
or a drag; after a changed time zone the form came back empty but still unfolded (the fold now
starts again with the form); a waiting request for a call right now was left out of the outlines
(every waiting request is drawn); the home page asked for the calendar's numbers twice in one
draw (once now); the browser check could read the calendar before its hours had opened, and
could have passed with the outline at the wrong hour or with a calendar that never changes
weeks (it now waits, measures the outline's minutes and its dashed edge, and types a day in
another week). Not taken, one part of the last point: a booked call seeded with its busy entry
for the grey block. The grey list is `keepWeekFor`'s, untouched by this plan and checked for
calls by plan 97's own checks; here the grey block is the first proposal, which reaches the
calendar by the same list.

## What Astra found in the second round (8 December 2026)

Read: how the first round's points were worked in, and part 2 (the phone apps). "Ready with
changes", six points, read by Fable, who decides. The fixes of the first round held. Taken,
five: a paused host could still be sent her calendar for a proposal she cannot make (the new
question now needs an account that may act, like Accept); in the app, a form closed and opened
again showed the calendar of the first opening until the fresh numbers came (closing now
forgets it); on the website, "Connect could not tell whether that was sent" disappeared when
she moved the block after pressing the button (it now stays until she sends again, because it
is about the request, not about one time); the app's check could pass with the wrong times
asked for, with something more than times in them, or with the kept time cut short (it now
compares the exact times, asks for a 15-minute request's calendar, and compares what she is
taken for with the list a proposal is held to); the browser check could pass with the outline
drawn at the wrong height (it is now measured on the page). Not taken, one: in the apps the
calendar does not move to the hour asked for; the reason is under "What is not built".
