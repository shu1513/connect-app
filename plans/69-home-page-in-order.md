# Plan 69: The home page, in order

**Status:** a plan only, nothing is built. Written 1 December 2026 by the builder alone, from the
code as it is on `main` after pull request 176, and from what the founder decided that day. The
founder read it the same day, answered its one open question and added a rule for the phone apps
(decisions 4 and 8). Astra has not checked it yet. It changes plans 36, 38 and 43 (the home page and its calendar), reuses
plan 56 (a time for one person), and adds to plan 32 (a host's notes).

## For the founder: what this is

Today the home page always shows a big "Your next call" card, then "Waiting for you" (requests
and calls to rate), a calendar, a list of your own requests, the hosts you follow, news from
their diaries, and suggestions. After this plan there is one order for everyone:

```
 Hello, Maria
 Hosting: Available now · Your calendar · Earnings · Settings
+----------------------------------------------+
| YOUR CALL STARTS SOON      (only in the last |
| (photo) Ben Ortiz · Today 3:00 PM · 30 min   |   15 minutes, and during the call)
|  You can enter in  9:34   [ Enter the room ] |
+----------------------------------------------+
  REQUESTS FOR YOU                (newest first)
   Friday 6:30 PM · 2 people asked
    David Kim, 15 min, $20.00   [Accept] [Decline] [Propose another time]
    Anna Lee,  15 min, $20.00   [Accept] [Decline] [Propose another time]
  YOUR CALENDAR                  ‹  Today  ›
        Mon 7    Tue 8    Wed 9    Thu 10 ...
        ·note: Sam            (a note she wrote for that day)
  10 AM ┌─Ben──┐          ┌╌2 requests╌┐
  11 AM └──────┘  ░Emma░  ┌╌Asked: Carla╌┐   (a request she sent herself)
  YOUR MEMBER TIME    Emma: 45 minutes left until 14 Dec · Book a time
  HOSTS YOU FOLLOW    (o) Emma  Available now · Call now
  SUGGESTED HOSTS
  Past calls (with your ratings) · People you have talked to
```

Someone who only books calls sees the same page with the host parts missing. Someone who is both
sees one merged page. "Rate your call" moves to "Past calls". Projects are switched off and
nothing of them can be seen.

## What the founder decided (1 December 2026)

Every point here is the founder's and is not reopened.

1. **One order for everyone, one merged page for someone who is host and customer.**
   First, the most urgent call's countdown and room, only when a call (in either role) starts
   within 15 minutes; the room opens when it does today. Second, the requests other people sent
   to this person as a host: newest request first, grouped by time slot, showing who asked, with
   Accept and Decline as today. Third, ONE calendar with everything: requests to her, calls she
   hosts, calls she booked, her own requests as a customer, and her dated notes.
2. **The email about a new request** goes out as today, but not while her next call (either
   role) is 15 minutes away or fewer. It is sent after that call if the request still waits.
3. **Dated notes.** A host can write a note with a date about one customer ("Sam has an exam on
   12 Dec, wish him luck"). It shows on her calendar that day. Only she sees it. The one
   notepad per customer stays as it is.
4. **Propose another time.** When several people ask for the same slot, the host can propose a
   different time to each. Her proposals must not overlap each other or her calls. If the
   customer takes the proposed time, the call is booked with no further step by the host. It
   reuses "a time for one person" (plan 56), loosened for someone who has a waiting request to
   her. A proposed time expires, so it does not block the slot forever. Proposing ends that
   person's request for the old slot at once (asked as an open question of this plan; the
   founder: "Yes, end it").
5. **Rating leaves the home page** and moves to "Past calls", like a ride history: each past
   call shows its rating, or a way to rate it.
6. **Projects are off for now,** with the existing switch, and nothing of them is visible while
   off: no diary pages, no project box on a host's page, no "News from your hosts", no links.
   Nothing is designed for existing contributors (the app has not launched). Tips keep their own
   switch and stay as they are.
7. **The customer side, smallest versions:** upcoming calls are in the calendar; "Hosts you
   follow" (with "Available now") and "Suggested hosts" stay; one new line per host for a
   member's unused minutes, with a link to book. Not built now: "new times opened" alerts, a
   popular-people list, sharing on social media, refund issues on the home page.
8. **Everything on the web is also in the phone apps,** except what the rule for the apps
   already keeps out (nothing about a project, a contribution, a diary or a tip). So dated notes
   and "Propose another time" are in the apps too. (The founder, after reading this plan:
   "Dated notes and proposing a time should be on mobile too right? Basically everything on the
   web should also be in the mobile.")

## The builder's choices (the founder can change any of them)

**The urgent call (decision 1).**

- A. The card is shown from 15 minutes before the booked start until the call's booked end, so
  a call that is under way stays on top. With two calls that close, the sooner one is shown, as
  today. Outside that time there is no card at all.
- B. The page already asks the server again every minute, so the card can appear up to a minute
  after the 15-minute mark. No new timer is built.
- C. Someone with no calls, no requests and nobody followed still gets the welcome line and the
  search box, as today. Everyone else finds search in the top bar.
- D. The line of hosting shortcuts under the greeting stays (plan 38).

**The requests (decision 1).**

- E. "Newest first" means: the slot whose latest request is the newest comes first; inside a
  slot the newest request is first. The requests page (`/host/requests`) uses the same order,
  because one piece of code draws both. The home page still shows the first five slots, with
  "See all".

**The calendar (decision 1).**

- F. A request she sent herself is on the calendar while it is still alive (waiting for the
  host, or waiting for her card): a dashed block, "Asked: Maria". Tapping it shows how it stands
  and a link to it. The separate "Your requests" list goes. A request that has ended (declined,
  not answered) is no longer on the home page; she was told by email, as today.
- G. A dated note sits in a thin row at the top of its day and shows only "Note: Sam". The text
  appears when she taps it. Creators often show their screen (the same reason plan 38 folds the
  notepad).
- H. Her open kept times, proposals included, are on the calendar too ("Kept for Ben"), so a
  slot she is holding never looks free.

**The email (decision 2).**

- I. "Her next call is 15 minutes away or fewer" also covers a call she is in right now. The
  phone notification "requests are waiting" is written in the same step as the email, so it
  waits too. Nothing new is stored: the request stays "not yet told", and the helper's next run
  after the call picks it up.
- J. Not changed: the alert for a call "right now" (she only gets it while she has switched
  "Available now" on), and the reminder that a request is about to run out.

**Dated notes (decision 3).**

- K. She can write one about anyone she may keep a notepad about (the same single check: the
  person really asked her, no block either way, account open). The same check hides the notes.
- L. A note has a plain day (no clock time, so no time zone can move it), today or later, and up
  to 300 characters. At most 50 notes that are not yet past for one host.
- M. She writes it where she already writes the notepad after a call: on the call's results
  page and on "People you have talked to", under the notepad. Each note has "Remove". No
  editing: remove and write again.
- N. Never in an email, never a reminder on the day, never to the customer, another host or the
  founder. It is deleted wherever her notepad about that person is deleted.

**Propose another time (decision 4).**

- O. "Propose another time" is on every waiting request, not only when two people ask for the
  same slot. With one asker it works the same, and a button that comes and goes would confuse.
- P. Proposing makes a kept time (plan 56) for that person and ends their request for the old
  slot (the ending is the founder's, decision 4). The builder's part: both happen in one step,
  so there is never one without the other; the request ends as "the host proposed another
  time", which is not a decline and does not count against the customer anywhere; and the
  customer gets one message and email: "Maria cannot do Friday 6:30 PM. She has kept Saturday
  5 PM for you until Friday 5 PM. Book it." If he does not want Saturday, he asks again.
- Q. The length is the one the customer asked for. The price is her usual price, as for any
  kept time.
- R. It expires 24 hours after she proposes it, or at the last moment it can still be booked by
  the clock, whichever comes first. An expired proposal is simply no longer open: it holds
  nothing, its link says so, no message is sent and no helper job is needed (as a kept time
  whose start has passed today). Ordinary kept times (plan 56) get no expiry.
- S. The existing limits stay: 10 open kept times for a host, 2 for one person.

**Rating (decision 5).**

- T. "Past calls" gets a column "Your rating": the stars she gave; or "Rate" (a link to the
  call's results, where the stars are today) while the call can still be rated; or nothing for
  a call that cannot be rated (cancelled, missed, the 7 days are over). Never what the other
  person gave. The rules about rating do not change.

**Projects (decision 6).**

- U. "Nothing visible" also holds for the host herself: "Your project" in her hosting settings
  and the pages under `/host/project` are gone while projects are off for her. The founder's own
  page `/admin/projects` stays: the switch is there.
- V. Hidden follows the existing question "are projects on for this host". So the middle
  position of the switch, "only the hosts I name", shows projects for those hosts only. That is
  how the founder can look at them again before switching on.
- W. The change itself sets the switch to Off, and Off becomes where it starts on a fresh
  database. Nothing is deleted: switching on brings everything back.

**Member time (decision 7).**

- X. One line per host where she has a month she can book from with minutes left: "Emma: 45
  minutes left until 14 Dec · Book a time", leading to the host's page. Under the calendar,
  above "Hosts you follow".

**The phone apps (decision 8).**

- Y. The builder reads "everything on the web" as everything a host or a customer can do. The
  founder's own pages (`/admin`) stay on the website only.
- Z. The rule says what the apps must have, not when. The website part is built and seen first,
  and the phone part follows in the same plan, as here.

## What already exists and needs no building

- The countdown, the server's clock in the browser, and the rule that only the call's own page
  opens a room (`Countdown`, `roomOpensAt`, plan 36).
- The request list with who asked, their details, Accept and Decline, also on the home page
  (`RequestList`, `waitingForHost`, plan 38).
- The week calendar with hosted, booked and finished calls, earnings, and requests to her as
  dashed blocks (`CallsCalendar`, `src/lib/home/calendar.ts`, plan 43).
- A kept time: nobody else can ask for it, it must not touch her calls, her breaks or another
  kept time, the person is told, and booking it fixes the call at once with no step by the host
  (`keepTime`, `takenAsHost`, `keptTimeToBook`, plan 56). Decision 4's "must not overlap" and
  "no further step" are this.
- The hourly "you have new requests" email (`tellHostsAboutNewRequests` in
  `src/lib/booking/jobs.ts`).
- Rating a call and the list of calls that can be rated (`rateCall`, `callsToRate`), and "Past
  calls" (`/calls`, 50 to a page).
- The projects switch and the founder's page (`projectsOnFor`, `/admin/projects`). Off already
  stops new posts, new contributions and monthly charges; what is missing is the hiding.
- A member's minutes left with a host (`memberBookingView`).
- Hosts you follow and suggested hosts.
- In the phone apps: the home screen with its calendar, the Calls place, a host's requests with
  Accept and Decline, the results screen and "People you have talked to" with the notepad, and
  a kept time (the host keeps one on her calendar screen, the person books it). Each has its
  address under `src/app/api/app/` on the very functions the website uses.

## The parts, in the order they are built

Each part is one pull request that can be merged on its own.

### Part 1: projects off and out of sight

No new table. One small database change: the switch is set to Off and starts Off.

While projects are not on for a host: her diary addresses (`/h/<handle>/project` and one
project's page) answer "not found"; the project box on her page and the box after a call are
not drawn; "News from your hosts" is not read or shown; "Your project" in hosting settings and
`/host/project` are gone; the tick box "When they write in their diary" on "Following" is not
shown; a diary picture's address answers "not found"; a diary email still in the queue is not
sent; starting a contribution answers "not found". Tips are untouched. A tip's start asks
whether the project box would be shown (`tips.ts`); it now always hears "no", which is the case
of a host without a project.

Files: `src/lib/projects/projects.ts` (`diaryFor`), `src/lib/projects/ask.ts`,
`src/lib/projects/pictures.ts`, `src/lib/follows/follows.ts` and `emails.ts`,
`src/lib/home/gather.ts`, `src/app/page.tsx`, `src/app/host/page.tsx`, `src/app/host/project/`,
`src/app/following/page.tsx`, `src/app/contributions/new/page.tsx`,
`src/lib/safety/switches.ts`, a migration, the older check scripts named below,
`docs/for-the-lawyer.md` (the agreements describe
projects while they are switched off), `docs/module-record.md`.

**The check script** (`scripts/projects-hidden-check.ts`, new) must prove: with the switch off,
a visitor, a follower, a past customer and the host herself each find no project, diary or
contribution on any page they can open, and every project address answers "not found"; a tip
still goes through; the founder's page still opens; with "only the hosts I name", the named
host's project shows and nobody else's; switched on again, everything is back and nothing was
deleted. The older project, contribution, tip, follow-email and home check scripts still pass.
Some of them count on projects being on, or leave the switch at "on for everyone" when they
end (`scripts/project-check.ts` does): each is changed to switch projects on for its own run
and to put back the position it found.

### Part 2: the home page in order, rating on "Past calls", the email that waits

No database change.

- `src/lib/home/rules.ts`: the one number, 15 minutes, and "is this call urgent"; with tests.
- `src/lib/home/gather.ts`: still says which call is next (the phone app reads it) and now also
  whether it is urgent; the person's own live requests for the calendar; the member-time lines;
  no calls to rate.
- `src/lib/booking/waiting-list.ts`: the order of choice E, used by the website and by what the
  server sends the phone app.
- `src/components/calls-calendar.tsx` and `src/lib/home/calendar.ts`: her own requests as
  blocks.
- `src/app/page.tsx`: the order; the card only when urgent; "Waiting for your rating" and "Your
  requests" go; the member-time lines.
- `src/app/calls/page.tsx`: the column "Your rating".
- `src/lib/booking/jobs.ts`: a host with a call that starts within 15 minutes, or is under way,
  is passed over this time.
- `scripts/journey-check.ts` (it looks for "Waiting for your rating" on the home page) and
  `docs/module-record.md`.

**The check script** (`scripts/home-check.ts`, extended) must prove:
- The card is absent 16 minutes before a call, present at 15, present during the call and gone
  after its booked end; for a call she hosts and one she booked; someone with both sees the
  sooner one. The room opens exactly when it did before.
- Requests come newest first, grouped by slot, each with who asked; Accept and Decline do what
  they did.
- The calendar holds her own waiting request and not an ended one; nobody's calendar holds
  anything of another person.
- The home page says nothing about rating. "Past calls" shows the stars she gave, "Rate" for a
  call that can be rated, nothing for one that cannot, and never the other person's stars.
- The member-time line shows the right minutes, only for a month that can be booked from.
- A request that arrives 10 minutes before her call brings no email and no phone notification;
  after the call's end one email goes out if the request still waits, and none if it was
  answered or ran out meanwhile; the same when she is the customer of that call; with no call
  near, the email goes out as today.

### Part 3: dated notes

One new table, `host_dated_notes` (host, customer, day, text, when written).

- `src/lib/people/dated-notes.ts` (new): writing, removing, and the notes of the days in view,
  each behind the notepad's own check (`src/lib/people/contacts.ts`).
- A small form under the notepad on `src/app/calls/[id]/results/page.tsx` and
  `src/app/contacts/page.tsx`.
- `src/lib/home/gather.ts` and the calendar: the row of notes, the text on a tap, "Remove".
- Where a notepad is deleted with an account (`src/lib/profiles/wiping.ts`), the dated notes go
  too.
- `docs/for-the-lawyer.md`: one line (more information a host keeps about a customer, as plan
  32), `docs/module-record.md`.

**The check script** (`scripts/dated-notes-check.ts`, new) must prove: the note shows on her
calendar on its day, in any time zone; the customer's own pages, another host's and the
founder's never contain it; it cannot be written about someone who never asked her; across a
block or with the account closed it is neither shown nor writable; the limits hold; "Remove"
removes it; nothing of it reaches the phone app yet.

### Part 4: propose another time

One small database change: `kept_times` gets "expires at" and "the request it answers".

- `src/lib/booking/kept-times.ts`: `peopleToKeepFor` also takes the people with a waiting
  request to her; `proposeTime` makes the kept time and ends the old request in one step, under
  the same calendar locks; the words of choice P.
- `src/lib/booking/bookings.ts`: "open" also means "not expired", in the one place that
  `takenAsHost`, `openKeptTimesOf` and `keptTimeToBook` share.
- `src/app/host/requests/request-list.tsx`: the button and its small form (day, time in her
  calendar's time zone), on the home page and the requests page.
- The calendar: her open kept times (choice H).
- `docs/for-the-lawyer.md`: one line (a proposed time is booked without a second yes, now also
  by someone she has not talked to before), `docs/module-record.md`.

**The check script** (`scripts/kept-time-check.ts`, extended) must prove: a time can be
proposed to someone she never talked to who has a waiting request, and not to a stranger; two
proposals that touch each other, or a call or its break, are refused; the customer books and
the call is fixed with no step by the host, free and paid (Stripe's test area); the old request
ended, and not as a decline; after 24 hours the proposal cannot be booked, its link says so,
and the slot is open to others again; an ordinary kept time still has no expiry. The older
booking check scripts still pass.

### Part 5: the phone apps, the home screen in order

Needs part 2. No database change, no new address.

- `src/lib/app-door/home.ts` and `types.ts`: whether the next call is urgent (the server's yes
  or no, never the phone's clock); her own live requests for the calendar; the member-time
  lines, only where the apps' memberships switch is "on" or "use only"; no calls to rate.
- `src/lib/app-door/calls.ts`: for a past call, the stars she gave, or that it can be rated.
- The home screen (`mobile/src/app/(tabs)/index.tsx` and `mobile/src/home/`): the same order;
  the call card only when urgent; "Waiting for your rating" and the list "Your requests" go.
- The Calls place (`mobile/src/app/(tabs)/calls.tsx`): each past call shows her stars, or
  "Rate", which opens the results screen that exists.

**It must prove** (`scripts/app-home-check.ts`, the app's own tests, a walk on both phones):
the same person gets the same urgent call, requests and calendar on the website and in the app;
the member line follows the apps' switch; the app's home says nothing about rating, and its
past calls show her stars and never the other person's.

### Part 6: the phone apps, dated notes and "Propose another time"

Needs parts 3 and 4. No database change. Only new steps on addresses that exist, each on the
very function the website calls, so a rule can never differ between the two.

- **Dated notes.** Written and removed on the two screens that already have the notepad, the
  results screen and "People you have talked to", through the two step addresses those screens
  already save the notepad with (`src/app/api/app/calls/[id]/[step]` and
  `src/app/api/app/contacts/[key]/[step]` each have `note` today; each gets `dated-note` and
  `dated-note-remove`), with a small form beside the app's one note box
  (`mobile/src/requests/note-box.tsx`).
  The home address sends the notes of the days in view, to their host only; the app's calendar
  shows "Note: Sam", the text on a tap, and "Remove", as the website does.
- **Propose another time.** One new step, `propose`, beside `accept` and `decline` in
  `src/app/api/app/bookings/[id]/[step]`. The button is on the requests the app already lists
  (`mobile/src/app/requests.tsx` and the home screen), with the day-and-time form the calendar
  screen already has for a kept time (`mobile/src/app/hosting/calendar.tsx`). The customer
  needs nothing new: a proposal is a kept time, which the app already announces and books;
  the sentence about when it expires comes from the server with the others.
- Her open kept times on the app's calendar (choice H).
- The phone decides nothing. A day in the past, a note too long, a proposal that touches a
  call: the server refuses with the website's own sentence and the app shows it. So no rule is
  copied into the app, and no file the phone bundles has to reach outside its three folders.
- `plans/45-phone-apps-the-build.md`: one line for the founder's rule (decision 8).

**It must prove** (`scripts/app-home-check.ts` and `scripts/app-booking-check.ts`, extended;
the app's own tests; `npx expo export`; a walk on both phones): a note written in the app shows
on the website's calendar and the other way round; nobody but its host is ever sent a note,
and no notification carries one; a time proposed in the app ends the old request, tells the
customer, and can be booked in the app with no step by the host; every refusal of parts 3 and
4 reaches the app as the same sentence; a paused host can do neither; the app still builds.

## What changes for the phone apps

The founder's rule (decision 8): everything on the web is also in the phone apps, except
anything about a project, a contribution, a diary or a tip. This plan keeps it with parts 5 and
6.

- **Projects:** nothing changes. The apps never read or show anything about a project, a diary
  or a contribution, and that stays so. The home address still never asks for the diary.
- **Parts 1 to 4 do not break the apps as they are.** The apps read the same gathering
  (`gatherHome`) through `src/lib/app-door/home.ts`, which hands over field by field: nothing
  new reaches a phone until parts 5 and 6 add it, and the fields the apps read today stay.
- **With no app change** (the server does it): the requests arrive newest first (part 2), and a
  proposed time reaches the customer as a kept time (part 4).
- **Apple and Google:** nothing new to review beyond a new version. A dated note is private
  text that only its writer sees, and a proposed time is booked and paid like any call.
- **The phone bundler:** files in `src/lib/home`, `src/lib/app-door` and `src/lib/connection`
  must import nothing outside those folders. The new plain rules the phone needs (urgent or
  not) go into `src/lib/home/rules.ts`; everything else stays on the server. `npx expo export`
  proves it, in parts 5 and 6 and in any earlier part that touches those folders.

## How it is checked

- Automatic tests for the plain rules (urgent or not, the order of requests, a note's day, an
  expired proposal).
- The check scripts named in each part, against the test database. It is shared with other
  sessions, so the scripts take turns, and a migration is announced first.
- Part 4's paid booking runs against Stripe's test area, and again after the review's fixes.
- In a browser, by hand, wide and phone-sized, as a host, as a customer, and as someone who is
  both: a call booked 20 minutes ahead watched until the card appears; three people asking for
  one slot, one accepted and two given other times; a dated note; a call rated from "Past
  calls".

**What the automatic checks cannot test:** whether the page reads well in this order. That is
for the browser try and for you.

## Not built now

- The founder's list in decision 7: "new times opened" alerts, popular people, sharing on
  social media, refund issues on the home page.
- A special price or another length for a proposed time. A reminder on the day of a dated note.
  Editing a dated note.
- A customer's kept or proposed times on the customer's own calendar. They are in the message
  and on the host's page, as today.
- Anything for people who contributed to a project.

## Open questions for the founder

None. The one this plan had (does proposing another time end the old request?) was answered on
1 December 2026: yes (decision 4).
