# Plan 141: a customer's requests on the home page

The founder, 16 December 2026: "the customer, after he asks for a call from a host, I think the
customer should be taken to the home page, and on the customer's home page, there should be a list
of call requests (with each request and its status) and he can just interact with there in his
home page." And, about the request's own page: "I don't know if we need 66" (66 was the number of
its picture). Then: "do it". After the pictures: "use the build flow to build this plan part by
part carefully".

## Today

Ava asks Maya for a call. She lands on a page of its own, "Call request to Maya Lopez" (web address
`/bookings/…`). It says "Sent. Waiting for the host's answer.", the time, the price, until when she
will hear, and has the button "Cancel request", which cancels at once.

On her home page the request is only inside the calendar: a dashed block on its day, or, when its
day is not in view, a small line under the calendar ("Your requests on other days: …"). To cancel
she must open the request's own page first.

After Maya accepts, the call is on "Your calendar" and nowhere else on the home page. On a phone
the calendar shows three days; a call on the fourth day is out of sight and the calendar says
"Nothing booked this week", which is not true.

## After: what Ava sees on her home page

From the top: the card of a call that is about to start (as today), then **"Upcoming calls"**, then
**"Your requests"**, then "Your calendar".

### "Upcoming calls"

The founder asked whether an accepted request moves to an "Upcoming calls" box, and said "Yes, show
me" to it. One row for each call still to come, the soonest five: the other person's photo and
name, the day with start and end, and "Open" (the call's page). A call this person hosts says "You
host this call". A call now that is paid for afterwards has no booked end, so its row shows only
when it starts. With more than five: "More calls are on your calendar." The box is not drawn for
someone with no call coming. No small week here (the founder asked; a booked call has nothing left
to decide, and the calendar right below shows it).

### "Your requests"

One row for each request Ava sent that is still alive, ordered by the time asked for. Not drawn
when there is none.

- **A request that waits for the host's answer** (the usual row): the host's name, the day and
  time, and "Cancel request". Nothing else: no status line (the founder: "have a box of upcoming
  calls we won't need the status of the request").
- **"Cancel request"** is small grey underlined text, not a button (the founder: "the cancel
  request button is way too big - it is as if we are encouraging them to cancel"). It opens a box
  first (the founder: "we have the 'Are you sure …' right?"): "Cancel this request?", "Are you
  sure you want to cancel this request with Noor Haddad? Cancelling a request is free: nothing was
  held or charged.", "Cancel request" / "Keep it". After a yes she is still on the home page,
  which says "Your request was cancelled. Nothing was held or charged." There is never a fee for
  cancelling a request; a fee can only come with cancelling a booked call, and that is said on the
  call's page.
- **A small week beside each row** (the founder: "for hosts … you have a mini calendar … how about
  using the same concept for customers"). The week of the time asked for, the time itself in
  orange, Ava's own calls of that week as grey bars. Only where there is room beside the row: on a
  computer, not on a phone, as on a host's list.
- **A call asked for right now.** Today Ava waits on the request's own page for the 2 minutes Maya
  has to answer. After: its row says who is being asked and counts down, in place of the day and
  time, and Ava is taken into the call from the home page when Maya accepts. "Cancel request" is
  there too. While such a row waits, the home page does not reload itself every minute as it
  otherwise does: a reload in the very moment Maya accepts could take the row away before it has
  seen the yes. The row reloads the page itself when the wait is over.
- **A card that was not saved** (rare). A paid request is only sent to the host once Ava's card is
  saved. Usually that is one press. It can go wrong halfway: her bank asks her to confirm in its
  own app and she never comes back, or she closes the browser. Then the request exists but was
  never sent; she has 30 minutes to finish it, after which it ends by itself. Row: "Not finished
  yet", and "Finish", which leads to the card step (see "The old page"). The words say no more
  than that: the card may even be saved at Stripe and only not confirmed with us yet, and the
  card step finds that out when it opens. When it is too late, the card step says so.
- **A member's first booking of the month, while the month's payment goes through** (rare). Row as
  today's words say it, with the button "Finish booking", which continues the payment and comes
  back to the home page.
- **An answer that was a "no".** A request the host declined, did not answer in time, or whose
  time was taken stays in the list for 24 hours after it ended, with what happened in the words the
  app has today, and "Choose another time" (the host's page, when that page is open). Only a
  request that had reached the host (a call asked for right now whose host stopped being available
  before answering is one of them): one whose card was never saved, one Ava cancelled herself and
  a member's booking that was not made are not listed. Nor is a request the host answered with
  another time (that proposal is in Messages, with its own buttons), nor one that ended because
  one of the two blocked the other: those leave the list without a word.

Accepted: the row leaves "Your requests" and the call is in "Upcoming calls".

### The calendar

- A request stays on the big calendar as a dashed block, "Request: Noor" (#457), with the key
  "Your request, not booked yet".
- The block's box and the row in the calendar's "List" view no longer have "Open your request" /
  "Open": they say how the request stands, and "Your requests" right above has what can be done.
- The line "Your requests on other days" goes: the list holds them.
- "Nothing booked this week" is only said when the person has no call coming at all. When the days
  in view are empty and a call is coming on another day, the short empty grid is drawn without
  that box.

## The old page (`/bookings/…`)

It stays as an address, because buttons, Stripe's way back from a bank's own app, and emails that
are already in people's inboxes lead to it. It no longer shows a request. It does one of two
things:

1. **The card step, for the customer of a request whose card is not saved yet.** The page as it is
   today for that case: the title, the time and price, the card field, and the sentences for "too
   late" and "could not load". Nothing else is on it.
2. **Everything else is sent on**, carrying along a message that came with the visit:
   - a request that became a call: both people to the call's page;
   - the customer otherwise: to the home page. With no message of its own, a request that waits
     says "Your request was sent." there; one that has ended says how it ended, in
     today's words;
   - the host otherwise: to her list of requests ("Requests for calls").

So **after asking, Ava lands on her home page**: the request form, "Call now" and a member's
booking all keep going to the old address, which sends her on. One place decides where a person
belongs, and a request that still needs its card is caught there.

What was only on the old page and is gone with it: see "What this leaves out".

## Emails and links

They keep the old address, and that address sends the person on. Changed on building part 2 (my
choice): every email about a request and every link inside the app that led to the request's page
(a host's calendar page, the page after choosing a proposed time, which the phone apps read the
request's number out of) still leads to `/bookings/…`. One place then decides where a person
belongs, also for an email that was sent before this change, and nothing can point at a place
that no longer fits (an "accepted" email whose call was cancelled since, say). The person does
not see the step in between.

## Parts

1. **The website, the customer's home page.** "Upcoming calls", "Your requests" with every kind of
   row above, the calendar's changes. The old page is untouched: people still land on it after
   asking, and everything on it still works.
2. **The website, the old page.** It becomes the card step or a way on
   (`src/app/bookings/[id]/page.tsx`; where to: `onwardFrom` in
   `src/lib/booking/request-onward.ts`, with its tests). Emails and links keep the address.
3. **The phone apps.** "Upcoming calls" and "Your requests" on the home screen, with "Cancel
   request" (the apps already ask first) and the wait for a call now; the request's own screen
   goes, except for what the card step needs; a notification about a request opens the home
   screen, one about a booked call the call. The calendar's "Nothing booked this week" as on the
   website. **A member's "Finish booking" moves to the home screen's row**, with the same payment
   step and the same limits the request's screen has today (`src/lib/app-door/booking.ts`,
   `mobile/src/app/bookings/[id].tsx`): it must not be lost with the screen.

Each part goes through the build flow by itself.

## Part 3 as built (the phone apps)

- **What the server sends** (`src/lib/app-door/home.ts`): `upcoming` and `ownRequests`, field by
  field, in the website's words. (Not `requests`: an older list of that name was taken out of
  the answer, and apps built before it went still know the name.) Each row of a person's own
  request says what can be done with it: `cancel` (with the question), `card` ("Finish"),
  `finish` ("Finish booking", only where the apps may take a member's month and the person is
  not paused, as before), `now` (a call asked for right now).
- **The home screen** (`mobile/src/home/own-requests.tsx`): "Upcoming calls" and "Your
  requests" under "Requests for you" and over the calendar, as on the website. "Cancel request"
  is small grey words with the question first. A call asked for right now counts down in its
  row, asking the request itself every couple of seconds; when the host accepts, the call's
  page opens by itself, also when the minute's reading of the home screen saw the "yes" first.
- **The request's screen** (`mobile/src/app/bookings/[id].tsx`) is the card step and nothing
  else. Everyone else is sent on by `onwardFromRequest` (`mobile/src/lib/request-rules.ts`,
  with tests): to the call; a host to her list of requests; a customer whose request was
  answered with other times to the screen where one is chosen; a customer otherwise to the home
  screen, which says "Your request was sent." or how the request ended. So the request form, a
  member's booking, the calendar and a notification still lead to the screen, and one place
  decides where the person belongs, as on the website.
- **The calendar**: a person's own request has no way on any more in its box or in the list,
  the line "Your requests on other days" is gone, and "Nothing booked this week" stays away
  while a call is coming.
- **A host's rows** ("Requests for you" on the home screen, and her list of requests) no longer
  open the request's screen: the home rows open her list, and the list's rows hold everything.
- **The server's door for one request is unchanged.** Apps built before this keep their screen.

## For the builder (part 1)

- `src/lib/home/gather.ts`: the soonest calls are read six at a time (five shown, one to know
  there are more); `upcoming` and `upcomingMore` are handed out. Each of a person's own requests
  carries its stage, and, for a call asked for now, until when the host may answer. A second list,
  `ownEnded`: requests with `requestedAt` set, no call, stage `declined`, `passed_over` or
  `ran_out`, not a member's booking, ended in the last 24 hours; each with the host's name, the
  time, the words (`requestWords`), and the host's handle when her page is open.
- `src/app/page.tsx`: the two boxes. `src/components/cancel-request-link.tsx`: the question.
  `src/lib/booking/own-ask-weeks.ts`: the small weeks. The row of a call now uses the old page's
  `NowWaiting`, drawn plain.
- `src/app/bookings/[id]/actions.ts`: `takeBackAction` and `continueMemberAction` go back to the
  home page when the form says it was sent from there.
- `src/components/calls-calendar.tsx`: no link in an own request's box and list row; no "other
  days" line; the empty box only with no call coming.
- The phone apps' home screen is sent what it was sent before, except that the soonest calls can
  be six where they were three. Their check script (`scripts/app-home-check.ts`) expected a
  fourth call far ahead to be left out; its example now has six sooner ones. It is run.

## What the helper's read of this plan changed (Astra, 16 December 2026)

Eight points, all taken: the home page's own reload during a call-now wait; the proposal link the
apps read; a proposed time and a block kept out of the 24-hour list; a member's "Finish booking"
in the apps; the card row's words and the card step that may already be saved at Stripe; no end
time for a call that is paid for afterwards; the apps' check script.

## What the helper's read of part 1's code changed (Astra, 16 December 2026)

Six points. Taken: the call-now row reloads the page when the person is no longer signed in as
that customer; "Suggested hosts" are not made while a call-now row waits (making them reloads the
page too); a call asked for right now whose host stopped being available is in the 24-hour list
("Ended without an answer"); "Upcoming calls" counts after leaving out a call that has just ended;
the browser check's part about a host's empty week. Not taken: a way to cancel without the page's
script. "Cancel request" opens its question with the page's script, like "End membership" and the
box before a call is cancelled; without it a press does nothing, and nothing is cancelled unasked.

## What CodeRabbit's read of part 3 changed (#460)

Three points, all small. Taken, two: a waiting request the two can no longer act on (a block or
a pause in between) sent the customer home with "Your request was sent."; it now says the
server's own sentence. And an answer about a call now that came back after she had left the home
screen and returned could open the call a second time; the answer now counts only for the stay
it was asked in. Not taken: asking again when that one question about a wait that left the list
could not reach the server (the call is then on the home screen, with its way in).

## What the helper's read of part 3's code changed

Six points. Taken, four: (1) someone who left the home screen during the wait of a call now, and
opened the call from a notification, was taken into the same call again on coming back; the home
screen now follows a wait only while it stays in front. (2) The request's screen could stay on
"loading" for good when the reading that would send the person on did not come; it now says so,
with a way to try again. (3) "Finish booking" was offered in a row also across a block or a
host's pause, where the step would be refused; the row now uses the screen's old condition.
(4) A check that did not look at the call's start. Not taken, two: a host who accepts in the one
or two seconds between the request's screen and the home screen's first reading (the call is
then at the top of the home screen, in its green card, with its way in); and a row that stays
for a moment after a cancel when the home screen could not be read again (pressing it again is
refused in one sentence).

## What the helper's read of part 2's code changed

Five points. Taken, four: (1) the sentence after asking is "Your request was sent.", without the
host's name. It travels in the home page's address, and the home page is everybody's: a host
could have given herself a name that reads like an instruction and passed that address around.
(2) A host who opens the old address of a request that has ended is told how it ended on her list
of requests (the list itself no longer shows it). (3) and (4) Two checks that could pass wrongly
now look at what the page really says. Not taken: "Report" and "Block" on a host's list of
requests for a person who only sent a request. It is under "What this leaves out": the founder's
decision.

## What CodeRabbit's read of part 1 changed (#458)

Three small points. Taken: the browser check put a host's calls aside for the checks of the empty
box and did not put them back, which a later check counts on. Not taken: (1) the card of a call
that is about to start can reload the page too, in the moment a host accepts a call now, and the
row would then miss the yes; that call's own card is on the page from that moment, with its way
in, so the person is not lost. (2) "More calls are on your calendar." can be missing for a minute
when a person has seven or more calls and the first one has just ended.

## Which points are mine

- A "no" stays in the list for 24 hours. The founder asked for "each request and its status"; how
  long an ended one stays is my choice. It is how long the phone's notification about a "no" lives.
- The order: "Upcoming calls" over "Your requests" over the calendar; requests by the time asked.
- Five upcoming calls.
- The old address is kept and sends people on, and the card step stays on it.
- A request's row has the host's name without a photo; an upcoming call has the photo.
- The small week is not shown on a phone.
- The calendar's box for a request has no "Cancel request" of its own: a question box inside a box
  would be one too many, and the list is right above.

## What this leaves out

- **A host loses "Report" and "Block" for a person who only sent a request**, and the note about
  that person on the request's page. Today those are on the request's own page, which a host only
  reaches from an email. Her list of requests has "Accept", "Decline" and "Propose another time".
  After part 2 she can decline, and report, block or write a note once there is a call or a
  conversation. Adding them to her list of requests is a separate decision.
- **"You will hear by …"** and **the price** are not in a request's row. They were on the page
  where she asked.
- A customer whose request has ended and whose host's page is closed could report or block the
  host from the request's page. After part 2 that is gone too; with a call or a conversation there
  is a way.
- People with an installed phone app keep the request's own screen until they update.
- In the apps a host loses the same things with the request's screen as on the website: "Report",
  "Block" and her note for a person who only sent a request. For the lawyer: section 86 of
  `docs/for-the-lawyer.md`.
- The apps' list of requests does not tell a host how a request ended when she opens an old
  notification about it (the website's list does, in one sentence). The notification itself said it.
- Not looked at on the Android test phone: part 3 adds no piece of the phone's own (no card
  field, no camera), only rows of words. Looked at on the iPhone simulator.
