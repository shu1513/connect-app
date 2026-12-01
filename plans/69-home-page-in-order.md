# Plan 69: The home page, in order

**Status:** a plan only, nothing is built. Written 1 December 2026 by the builder alone, from the
code as it is on `main` after pull request 176, and from what the founder decided that day. The
founder read it the same day, answered its one open question and added a rule for the phone apps
(decisions 4 and 8). Astra checked it once the same day ("not ready"); what was taken and what
was not is at the end. It checked again ("ready with changes"); that round is at the end too.
It changes plans 36, 38 and 43 (the home page and its calendar), reuses plan 56 (a time for one
person), and adds to plan 32 (a host's notes).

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
   web should also be in the mobile.") Two answers of the founder's belong to it: "admin pages
   can stay website only", and "each phone part may come after its website part rather than in
   the same pull request".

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
  host, waiting for her card, or a member's booking that waits for its month's payment): a
  dashed block, "Asked: Maria". Tapping it shows how it stands and the link to it, where "Finish
  booking" is. The separate "Your requests" list goes. A request that has ended (declined, not
  answered) is no longer on the home page; she was told by email, as today.
- F2. The calendar is drawn for anyone who has something on it. Today that is a call or a
  request to answer; now also a request of her own, a dated note or a kept time alone.
- F3. Her own requests are also in the calendar's "List" view and in the plain list that is
  shown before the calendar is drawn (or when scripts are off), each with its link. Both list
  only calls today, and the link to "Finish booking" must not be lost with "Your requests". A
  request of hers on a day that is not in view is named in one line under the calendar, with
  its link, so it can never be out of sight on the home page.
- F4. A row of the calendar leaves out the customer's details of the next call, because the
  card above shows them. That holds only while the card is shown. With no card, the row shows
  the details, so a host never loses them (website and phone).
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
  editing: remove and write again. So for someone who has only sent a first request there is no
  place to write one yet; the notepad on the request's page is there for that. A paused host
  can write one, as she can write the notepad.
- N. Never in an email, never a reminder on the day, never to the customer, another host or the
  founder. It is deleted wherever her notepad about that person is deleted.

**Propose another time (decision 4).**

- O. "Propose another time" is on every waiting request, not only when two people ask for the
  same slot. With one asker it works the same, and a button that comes and goes would confuse.
  Not on a request for a call right now: that one is answered within two minutes on "Available
  now", and the server refuses a proposal for it.
- O1. The time she proposes cannot be the very start that was asked for: "That is the time
  they asked for. Accept the request." Otherwise she could end one person's request, keep the
  same slot for them and so block Accept for the others.
- O2. Proposing is the only new way in. The list of people on "A time for one person" (plan 56)
  stays as it is: people she has talked to. A proposal starts from one waiting request and
  takes the person and the length from it, never from the form. So a first-time asker can only
  get a proposal, which expires and replaces their request; never an ordinary kept time.
- O3. Accept ends the other requests for that slot at once, as today. So with three people
  asking, she proposes to two first and accepts the third last. A line beside the buttons says
  so when several people asked for one slot.
- P. Proposing makes a kept time (plan 56) for that person and ends their request for the old
  slot (the ending is the founder's, decision 4). The builder's part:
  - Both happen in one step, under the calendar locks. If the request is no longer waiting
    there (answered, taken back or run out a moment before), nothing is kept and she is told.
  - The request is ended by the code that ends every waiting request (`endWaiting`), so the
    customer's time at the old slot is free again and the card saved for it is removed by the
    existing clean-up. It ends as "passed over" with its own reason, "the host proposed another
    time": not a decline, so nothing counts against the customer. The old request's page would
    say "The host accepted another request for that time", which is untrue here: this reason
    gets its own sentence, "The host proposed another time", for both people, on the website
    and in the app (both read `src/lib/booking/request-words.ts`).
  - It does not count among the customer's requests of the last 24 hours either. That limit is
    three to one host; without this, someone who had asked Maria three times that day could not
    book the time she offers.
  - The customer gets one message and email, and not the usual "another request was accepted":
    "Maria cannot do Friday 6:30 PM. She has kept Saturday 5 PM for you until Friday 5 PM. Book
    it." If he does not want Saturday, he asks again.
  - Only a host whose account is not paused can propose, as for Accept.
- Q. The length is the one the customer asked for. The price is her usual price, as for any
  kept time.
- R. It expires 24 hours after she proposes it, or at the last moment it can still be booked by
  the clock, whichever comes first. An expired proposal is simply no longer open: it holds
  nothing, its link says so, no message is sent and no helper job is needed (as a kept time
  whose start has passed today). Ordinary kept times (plan 56) get no expiry. Today each place
  that reads a kept time asks "not ended, start still to come" by itself: her taken times and
  her list, booking it, the card step, removing it, and more time for a call under way. One
  small shared question, "is this kept time still open now", replaces those five, so an expired
  proposal can neither be booked nor stand in the way anywhere. The email and the phone alert
  about a proposal are not sent after it has expired.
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
- W. Off becomes where the switch starts: on a fresh database, and where no switch was ever
  saved. Where one is saved already, it is switched off with the existing button on
  `/admin/projects`, which also lets go of payments that were only held; the stored switch is
  never changed behind that button's back. Nothing is deleted: switching on brings everything
  back.

**Member time (decision 7).**

- X. One line per host where she has a month she can book from with minutes left: "Emma: 45
  minutes left until 14 Dec · Book a time", leading to the host's page. Under the calendar,
  above "Hosts you follow". "Can book from" is `memberBookingView`, with the two things the
  host's page adds to it: no block either way between the two, and at least one of her lengths
  still fits in the minutes left. Without both, no line. In the apps the link is only offered
  where the app's own host page offers member booking (`mayInApp`): with the apps' switch at
  "use only", not for a month whose money is only held, because booking from it takes the
  payment.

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

No new table. One small database change: the switch starts Off (the column's own start, and
the same in `switches()` for a database where none was saved). **The founder's step:** press
Off once on `/admin/projects` on the live site. The builder does the same on the test database.

While projects are not on for a host: her diary addresses (`/h/<handle>/project` and one
project's page) answer "not found"; the project box on her page and the box after a call are
not drawn; "News from your hosts" is not read or shown; "Your project" in hosting settings and
`/host/project` are gone; the tick box "When they write in their diary" on "Following" is not
shown; a diary picture's address answers "not found" to everyone but the founder's signed-in
admin session, which keeps the look it has today (the moderation page under `/admin/projects`
loads its pictures from that same address); a post cannot be reported (`publicPost`, which
the report form asks, follows the switch too); a diary email still in the queue is not sent;
starting a contribution answers "not found"; and a host's yearly statement and its file leave
out the line "Contributions to your project" when it is $0.00. With money on it the line
stays, and the sums never change.

Two things that would otherwise go wrong:
- Saving the email hours on "Following" today writes the diary tick as "off" whenever the box
  is not sent (`saveChoicesAction`). While the box is hidden, the saved choice is left as it
  is, so it is still there when projects come back.
- The unsubscribe page says "or writes in their diary". Not while projects are off.

Tips are untouched. A tip's start asks whether the project box would be shown for that host
(`tips.ts`). That stays a question per host: a host whose project is hidden counts as a host
without one, and for a host the founder named, whose box is shown, the tip offer gives way to
it as today.

Files: `src/lib/projects/projects.ts` (`diaryFor`), `src/lib/projects/ask.ts`,
`src/lib/projects/pictures.ts`, `src/lib/follows/follows.ts` and `emails.ts`,
`src/lib/home/gather.ts`, `src/app/page.tsx`, `src/app/host/page.tsx`, `src/app/host/project/`,
`src/app/following/page.tsx` and `actions.ts`, `src/app/unsubscribe/page.tsx`,
`src/app/contributions/new/page.tsx`, `src/lib/projects/posts.ts` (`publicPost`),
`src/lib/payments/statement.ts` and `src/app/host/statement/page.tsx`,
`src/lib/safety/switches.ts`, a migration, the older check scripts named below,
`docs/for-the-lawyer.md` (the agreements describe
projects while they are switched off), `docs/module-record.md`.

**The check script** (`scripts/projects-hidden-check.ts`, new) must prove: with the switch off,
a visitor, a follower, a past customer and the host herself each find no project, diary or
contribution on any page they can open, and every project address answers "not found"; the
tip offer after a call is still there; the founder's page still opens and still shows a
picture that waits for a look; a statement with no contribution money does not name them, and
one with some still does; with "only the hosts I
name", the named host's project shows and nobody else's; a follower who saves her email hours
while projects are off still has her diary tick when they are on again; switched on again,
everything is back and nothing was deleted.

The older check scripts: `scripts/project-check.ts` and `scripts/project-journey-check.ts`
already put the switch back. What changes in them is what they expect: both say today that a
diary "stays readable" while the switch is off, and must now expect "not found".
`scripts/tip-check.ts` refuses to run unless projects are on for everyone (it changes the
switch, and a hold let go by that cannot be brought back). With Off as the normal position it
is run against a scratch database of the builder's own where projects are on, as plan 48 did.
`scripts/home-check.ts` (the news) and `scripts/follow-emails-check.ts` (posts and their
emails) count on projects being on and never set the switch. Each switches projects on for
its own hosts for its run and puts back what it found, as the membership checks do with their
switch; without that, part 1 could not be merged with its checks passing.

### Part 2: the home page in order, rating on "Past calls", the email that waits

No database change.

- `src/lib/home/rules.ts`: the one number, 15 minutes, and "is this call urgent"; with tests.
- `src/lib/home/gather.ts`: still says which call is next and now also whether it is urgent;
  the person's own live requests for the calendar; the member-time lines. What the phone app's
  home is sent today (the next call, the calls to rate, her own requests) stays as it is until
  part 5 changes the app and its address together; in this part only the website stops drawing
  it. So the app as it is keeps working between the two parts.
- `src/lib/booking/waiting-list.ts`: the order of choice E, in the one function that groups by
  slot. `src/lib/app-door/home.ts` picks its first five slots by itself today, soonest first; it
  takes them from that function too, as the app's requests address does.
  `scripts/app-requests-check.ts` expects "soonest first" in so many words and is changed.
- `src/components/calls-calendar.tsx` and `src/lib/home/calendar.ts`: her own requests as
  blocks, in the List view, in the plain list, and the line for other days (choice F3); the
  next call's details when there is no card (choice F4).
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
- Requests come newest first, grouped by slot, each with who asked, on the website and in what
  the phone is sent: with six slots, the slot with the newest request is among the five shown
  also when it is the latest by date. Accept and Decline do what they did.
- The calendar holds her own waiting request, also a member's booking that waits for its
  payment, and not an ended one. Its link is there in the calendar, in the List view and for a
  request on a day not in view. The calendar is drawn for someone who has nothing but such a
  request. A host with a call tomorrow and no card still sees that customer's details in the
  calendar's row. Nobody's calendar holds anything of another person.
- The member-time line is absent across a block and when no length fits in the minutes left.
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
removes it, and another host cannot remove it by its id; wiping either person's account
deletes it; nothing of it reaches the phone app yet.

### Part 4: propose another time

One small database change: `kept_times` gets "expires at". A kept time with an expiry is a
proposal. It does not point back to the request it replaced: wiping an account deletes such a
request before the kept time, and a link between them would stop the wipe.

- `src/lib/booking/kept-times.ts`: `proposeTime`, as choices O2 and P say. `peopleToKeepFor`
  is not changed. `removeKeptTime` and `keptTimeOver` ask the shared question of choice R.
- `src/lib/booking/bookings.ts`: the shared question, asked by `openKeptTimesOf` (and so by
  `takenAsHost`) and by `keptTimeToBook`; `endWaiting` can end a request for a proposal without
  the usual email; the 24-hour count leaves a replaced request out (known by its reason).
- `src/lib/booking/request-words.ts`: the sentence for a request a proposal replaced.
- `src/lib/extend/extend.ts`: more time for a call under way asks the shared question too.
- `src/app/host/requests/request-list.tsx`: the button and its small form (day, time in her
  calendar's time zone), on the home page and the requests page.
- The calendar: her open kept times (choice H).
- `docs/for-the-lawyer.md`: one line (a proposed time is booked without a second yes, now also
  by someone she has not talked to before), `docs/module-record.md`.

**The check script** (`scripts/kept-time-check.ts`, extended) must prove: a time can be
proposed to someone she never talked to who has a waiting request, with that request's length,
and not to a stranger; not for a request for a call right now, and not at the very start that
was asked for; that person still cannot be given an ordinary kept time; two proposals
that touch each other, or a call or its break, are refused; a request that was answered or
taken back a moment before cannot be proposed for, and nothing is kept; the customer books and
the call is fixed with no step by the host, free and paid (Stripe's test area); the old request
ended, not as a decline, its page says "The host proposed another time" and the customer got
the one message about the kept time and no other, the customer's old time is free, its saved
card is removed, and it does not count in the day's limit; an account can still be wiped after
a proposal, also one that was booked; with three people asking, two proposals and then Accept
leave everyone with the right thing; after 24 hours the proposal cannot be booked, also when
the customer is at the card step at that moment, its link says so, the slot is open to others
again, and it no longer shortens the time that can be added to a call; an ordinary kept time
still has no expiry and still does all of this. The older booking check scripts still pass.

### Part 5: the phone apps, the home screen in order

Needs part 2. No database change, no new address.

- `src/lib/app-door/home.ts` and `types.ts`: whether the next call is urgent (the server's yes
  or no, never the phone's clock); her own live requests for the calendar; the member-time
  lines by the apps' own rule (choice X); the calls to rate and the old list of requests are
  taken out here, in the same pull request as the screen that read them. The app has not
  launched, so no older version of it has to be kept working.
- `src/lib/app-door/calls.ts`: for a past call, the stars she gave, or that it can be rated.
- The home screen (`mobile/src/app/(tabs)/index.tsx` and `mobile/src/home/`): the same order;
  the call card only when urgent; "Waiting for your rating" and the list "Your requests" go.
  Choices F3 and F4 hold here too: her own requests with their link in the calendar's list,
  and the next call's details in its row when there is no card (`mobile/src/home/calendar.tsx`
  is told which call is next only while the card is shown).
- The Calls place (`mobile/src/app/(tabs)/calls.tsx`): each past call shows her stars, or
  "Rate", which opens the results screen that exists.

**It must prove** (`scripts/app-home-check.ts`, the app's own tests, a walk on both phones):
the same person gets the same urgent call, requests and calendar on the website and in the app;
the member line follows the apps' switch, and with "use only" offers no booking from a month
that is only held; the app's home says nothing about rating, and its past calls show her stars
and never the other person's. The check for "nothing of a project" runs with projects
switched on for a host the person follows, and with a post of hers that has words found
nowhere else: the follower sees those words on the website's home page, and they are nowhere
in what the app is sent. With projects off, or with no post, that check would pass whatever
the app was sent.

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
  `src/app/api/app/bookings/[id]/[step]`. The button is where the app has Accept and Decline
  today (`mobile/src/app/requests.tsx` and a request's own screen; the app's home leads to
  those and has no buttons of its own), with the day-and-time form the calendar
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
4 reaches the app as the same sentence; a paused host can write a note, as she can write the
notepad, and cannot propose; the app still builds.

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
- **The phone bundler:** the files the phone really bundles from `src/lib/home`,
  `src/lib/app-door` and `src/lib/connection` (plain rules and words) must import nothing
  outside those folders. Server files in the same folders, such as `gather.ts`, read the
  database and stay on the server; the phone never imports them. The new plain rule the phone
  needs (urgent or not) goes into `src/lib/home/rules.ts`. `npx expo export` proves it, in
  parts 5 and 6 and in any earlier part that touches a bundled file.

## How it is checked

- Automatic tests for the plain rules (urgent or not, the order of requests, a note's day, an
  expired proposal).
- The check scripts named in each part, against the test database. It is shared with other
  sessions, so the scripts take turns, and a migration is announced first.
- Part 4's paid booking runs against Stripe's test area, and again after the review's fixes.
- In a browser, by hand, wide and phone-sized, as a host, as a customer, and as someone who is
  both: a call booked 20 minutes ahead watched until the card appears; three people asking for
  one slot, two given other times first and the third accepted last; a dated note; a call rated
  from "Past calls".

**What the automatic checks cannot test:** whether the page reads well in this order. That is
for the browser try and for you.

## Not built now

- The founder's list in decision 7: "new times opened" alerts, popular people, sharing on
  social media, refund issues on the home page.
- A special price or another length for a proposed time. A reminder on the day of a dated note.
  Editing a dated note.
- A dated note about someone who has only sent a first request (choice M). Accept and Decline
  on the phone app's home screen itself: its rows lead to the screen that has them, as today.
- A customer's kept or proposed times on the customer's own calendar. They are in the message
  and on the host's page, as today.
- Anything for people who contributed to a project.

## Open questions for the founder

None. The one this plan had (does proposing another time end the old request?) was answered on
1 December 2026: yes (decision 4).

## Astra's check of the plan (1 December 2026): "not ready"

The builder read the code behind each point before deciding. The app has not launched, which
weighed on the points about older installed apps.

**Taken:**

- *Waiting askers on the ordinary kept-time list.* Loosening `peopleToKeepFor` would have let a
  host give a first-time asker a kept time with no expiry and leave the old request open. Only
  the proposal uses the waiting request now (choice O2).
- *Ending the old request.* Setting a status alone would leave the customer's time taken and
  the saved card in place, and the replaced request would count in the day's limit of three.
  The existing ending code is used, with no "passed over" email (choice P).
- *Expiry in every place.* There was no single place: five readers each ask by themselves.
  One shared question now (choice R, part 4).
- *The order with three askers.* Accept ends the other requests at once, so the plan's own
  walk was wrong. Propose first, accept last, and a line says so (choice O3).
- *A member's booking that waits for its payment* is one of her live requests and keeps its
  link; the calendar is drawn for a request, a note or a kept time alone (choices F and F2).
- *The member-time link in the apps* follows the apps' own booking rule, so "use only" never
  offers a booking that takes a payment (choice X).
- *The phone's home picked its five slots by itself,* soonest first, and
  `app-requests-check.ts` expects that order. Both named in part 2.
- *Part 2 must not take away what the app's home reads.* The plan contradicted itself there.
  The fields stay until part 5 removes them together with the screen.
- *A paused host can write the notepad,* so the same holds for a dated note; proposing needs an
  account that is not paused. Another host cannot remove a note by its id; either account's
  wiping deletes it.
- *The bundler rule is about the files the phone bundles,* not every file in the three folders.
  The phone's check runs with projects on for a followed host.
- *The projects switch is switched with its own button,* not changed underneath; Off becomes
  the start in the column and where no switch is saved. The tip question stays per host.
- *Saving email hours would have wiped the diary tick* while its box is hidden; and the
  unsubscribe page names the diary. Both in part 1.
- *The check scripts.* `project-check.ts` already puts the switch back; the plan was wrong.
  What changes is that two scripts expect a readable diary while off, and that `tip-check.ts`
  only runs where projects are on for everyone.

**Not taken, with the reason:**

- *Keep the old home fields for installed apps and test an old app against the new server.*
  No app is in anyone's hands yet. Part 5 changes the app and its address together.
- *Look at the 15 minutes again when the email is delivered.* A written email goes out at the
  helper's next run, normally within a minute or so. One that is sent late because the email
  service failed and lands inside a call is rare, and is left alone.
- *Accept and Decline on the phone's home screen.* The app's home rows lead to the screen that
  has them; that is how the app is built, and nothing is missing from the apps.
- *The dated-note form on a request's page too.* A third place on the website and in the app,
  for a note about someone she has not talked to yet. The notepad is there for that moment.
- *Tips switched off as one more case, and a race between a proposal and Accept as a test of
  its own.* The first is covered by the tips check as it is; the second by the calendar locks
  both steps already take, and the plan's check of a request answered a moment before.

## Astra's second check (1 December 2026): "ready with changes", eight points

Each read against the code again.

**Taken:**

- *1. A link from a proposal to its old request would stop an account's wipe.* The wipe
  deletes requests that never became a call before it deletes kept times. Taken by not storing
  the link at all: nothing needs it (part 4).
- *2. The member-time line.* `memberBookingView` asks nothing about a block and can give
  minutes when no length fits; the host's page adds both. The line does too (choice X).
- *3. Proposing the very start that was asked for* would end that person's request, keep the
  slot for them and block Accept for the others. Refused (choice O1).
- *4. The old request's page would say "The host accepted another request".* It gets its own
  sentence. And a request for a call right now cannot be proposed for, which also keeps its
  extra phone alert out (choices O and P).
- *5. The yearly statement names "Contributions to your project"* for every host, also with
  $0.00. Left out when it is zero (part 1).
- *6. A plain "not found" for diary pictures would have broken the founder's moderation page,*
  which loads them from the same address. The founder's look stays. The report form's own
  lookup follows the switch (part 1).
- *7. The next call's details and the List view.* Without the card, the row that leaves the
  details out would have hidden them for good; and the List view lists only calls. Choices F3
  and F4. Reading this, the builder added one thing Astra did not ask for: a request on a day
  not in view is named under the calendar, or its link would be nowhere on the home page.
- *8. Two more check scripts count on projects being on,* and the phone's check needs a real
  post to prove anything (parts 1 and 5).

**Not taken, with the reason:**

- *From 3: also refuse a proposed time that touches the old slot while others still wait for
  it.* "Not at 6:00, but 6:15" is a fair proposal. If she then accepts someone else for 6:00,
  she is told plainly that she is keeping that time and what to do. Her own choice, no money
  at stake.
- *From 5: other words on the page for deleting an account when the person only has a held
  tip.* A tip is only held for three days; someone deleting their account inside them is rare.
- *From 1 and 2: tests of their own for each.* One clause each in the checks that exist.
