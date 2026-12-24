# Plan 143: home rows that say what they are

Asked for by the founder on 17 December 2026, after seeing plan 142 on the Android test phone.
The founder saw a drawing of the rows below and said: "I like your design, only 2 things"
(those two are rules C1 and C2).

## What the founder saw and said

1. A customer's proposal to move a **booked** call stood on top of "Requests for you". "Since
   Ava already accepted the call, that shouldn't be in 'Requests for you' but in 'Upcoming
   calls'."
2. "Instead of a button that says 'Answer requests', shouldn't there just be 3 buttons
   'Accept', 'Decline', and 'Propose another time'?"
3. "Proposed another time" does not say which request it is about, and "Choose a time" hides
   that the customer can also say that none of the times work.
4. "Cancel request" on the home page "is way too encouraging to cancel. How about the 'Open'
   link (just like upcoming calls) and they can cancel it once they open the request."
5. "On the list, we can say 'pending' after the date and time."
6. The row about proposed times should name the hour the host cannot do, not only the day:
   "if she can't do 8 AM maybe she can do 10 AM".

## The rules, with Maya (a host) and Ava, Ben, Cara (customers)

**A. A move of a booked call is on that call, under "Upcoming calls".** Ben has a booked call
with Maya on 19 December and proposes other times. On Maya's home page, Ben's row in "Upcoming
calls" gets a second line: "Ben Ortiz asks to move this call" with the link "See the times",
which opens the proposal's screen (as "Choose a time" does today). "Open" stays beside the call.
The same the other way round: when Maya proposes to move a booked call, Ava sees "Maya Lopez
asks to move this call · See the times" on that call in her "Upcoming calls".

- Such a row is no longer in "Requests for you", nor on top of the host's list of requests
  (website `/host/requests`, apps "Requests"), nor in "Your requests". The title of the list of
  requests counts only requests again.
- "Upcoming calls" shows the soonest few calls. A call with a move waiting is always among the
  rows shown, also when it is later than those few. The home page reads only the next six calls
  and the calendar's days (`src/lib/home/gather.ts`), so such a call can be missing from what
  was read: it is then read by its id. The line "more calls" counts as before.
- Only a proposal the person can still choose from gets the line (the rule
  `choicesWaitingFor` has today).

**B. Three buttons on each request, on the host's home screen.** In the apps, "Requests for you"
today lists the requests and has one button, "Answer requests". Each request there gets
"Accept", "Decline" and "Propose another time", the same pieces, questions and refusals the
apps' "Requests" screen has (a request for a call right now has no "Propose another time"; a
host who still needs the ID check gets that line in place of "Accept"; and so on). The home
shows the requests for the first five times asked for, as today (`HOME.requestTimesShown`, the
same number as the website); when there are more, a small link "See all 8 requests" opens the
"Requests" screen. The button "Answer requests" goes.

- A request for a call right now cannot be answered through those pieces (the server refuses
  it there): its row keeps the way it has today, to "Available now".
- After an answer on the home screen, the home asks the server again and shows what comes
  back: an accepted request is gone, its call is under "Upcoming calls", and a request that
  clashed with it has no "Accept" any more. Nothing answered stays pressable.

The website's home page already has the three buttons on each request (it draws the list of the
requests page): it is only checked, not rebuilt.

The line "You have 1 request for a call waiting for your answer." goes from the box, on the
website and in the apps: the drawing the founder agreed to has no such line, and the requests
are right under the heading. (My reading of the drawing.)

**C. "Your requests", for the customer.**

- **C1. "Open" in place of "Cancel request".** Ava's waiting request reads "Maya Lopez" and
  under it "Dec 23, 9:00 AM · Pending", with the link "Open". "Open" shows the request: who,
  when, how long, the price, "Pending", and under them "Cancel request" as small grey words,
  with the question the home page asks today (it names the host and says that cancelling is
  free: a waiting request never costs anything to cancel). After cancelling she is on the home
  page.
- **Only "Open" shows it.** The request's page (website `/bookings/[id]`, apps `bookings/[id]`)
  is also where the app goes right after a request is sent and after the card step, and from
  there it leads on to the home page, or to the countdown of a call asked for right now. That
  stays exactly so. The page shows a waiting request only when it was opened by "Open" (the
  link says so, for example `?open=1`).
- **Where "Pending" and "Open" stand.** Exactly where "Cancel request" stands on the home page
  today. A request whose details are held back (the host is paused or blocked, as
  `src/lib/app-door/booking.ts` decides) keeps the row it has today.
- **C2. "Pending".** The word stands after the date and time of a request that waits for the
  host's answer. (The founder on 16 December took the status line away; this is the newer word.)
  A request at the card step, and a member's request that is being paid, keep their own lines
  and links as today.
- **C3. Proposed times name what the host cannot do.** Maya could not do Ava's request for 22
  December, 8:00 AM, and proposed other times. The row reads "Maya Lopez" and under it "Cannot
  do Dec 22, 8:00 AM. Proposed other times.", with the link "See the times" (today: "Proposed
  another time" and "Choose a time"). The screen it opens is unchanged: the times, and "None of
  these work".
- A request for a call right now (two minutes, with its countdown) keeps "Cancel request" on
  the row: there is no time to open anything. (My choice.)
- The row of a time a host keeps ("Keeping Dec 25, 9:00 AM for you · Book it") and the row of a
  request the host could not take stay as they are.

## Where it is, for the builder

- The rows that wait for a choice: `src/lib/booking/waiting-choices.ts` (`choicesWaitingFor`
  gives `own` and `asHost`; a proposal has `bookingId` or `callId`, exactly one). A row needs
  two more facts: the call it would move (`callId`), or the time of the request it answers.
- Website home: `src/app/page.tsx` ("Requests for you", "Upcoming calls", "Your requests");
  words in `src/lib/home/words.ts` (`HOME_LIST_WORDS`); the host's list
  `src/app/host/requests/` (the top rows and the counted title of plan 142, part 2); the
  request's page `src/app/bookings/[id]/page.tsx` with `onwardFrom`.
- Apps: the door `src/lib/app-door/home.ts`, `choices.ts`, `requests.ts`, `types.ts`; the home
  screen `mobile/src/app/(tabs)/index.tsx`, `mobile/src/home/sections.tsx` (`RequestsForYou`,
  `UpcomingCalls`), `mobile/src/home/own-requests.tsx`; the request rows with their buttons
  `mobile/src/requests/list.tsx` (`RequestGroup`, `useRequestList`); the request's screen
  `mobile/src/app/bookings/[id].tsx`.
- The phone bundler reads three folders (`src/lib/home`, `src/lib/app-door`,
  `src/lib/connection`): nothing in them imports from outside them.
- An app from before this plan keeps working: fields it reads stay, with the rows that moved
  simply no longer in them (the call's own screen shows a waiting move as before).

## Checks

- `scripts/home-check.ts` and `scripts/app-home-check.ts` (private `_check` database): a move
  of a booked call is on its call for both people and in neither requests box; a later call
  with a move waiting is among the upcoming rows; a proposal for a request carries the
  request's time; a waiting request reads "Pending" and opens; cancelling from the request's
  page works and leads home.
- Type check, style check and tests on both sides; the apps bundle.
- Real pictures, website and a phone: the host's home with three buttons, a call with a move
  waiting, the customer's "Your requests", the opened request with "Cancel request".

## Not built, and why

- No "Propose another time" link on a call's row in "Upcoming calls": it is on the call's own
  screen, one tap in ("Open").
- No change to the Calls tab of the apps or to the calendar: only the home page's boxes and the
  list of requests.
- The row of a kept time does not name the time it replaces: not asked for.
- No email and no new message: nothing here tells anybody anything new.

## Parts

1. The website: rules A and C, the removed line of B, and the request's page.
2. The apps: rules A, B and C, through the door.

## What the helper's read of the plan changed

Astra read the plan against the code and named seven points. All seven are taken; each is a
sentence above, not a new feature.

1. The request's page is also the step after sending a request and after the card: it shows a
   waiting request only when opened by "Open" (C1).
2. A later call with a move waiting can be missing from what the home page reads: it is read
   by its id (A).
3. An answer given on the apps' home screen is followed by a fresh reading of the home (B).
4. A request for a call right now keeps its way to "Available now" (B).
5. A request whose details are held back keeps its row; "Pending" and "Open" stand only where
   "Cancel request" stands today (C1).
6. Cancelling a waiting request is always free: the question is the home page's own, with no
   fee line (C1).
7. The home shows the first five times asked for, not three (B).

## Part 1 as built (the website)

- **A move of a booked call is on the call** (`src/lib/home/gather.ts`, `src/app/page.tsx`). Ben
  proposed other times for his call with Maya: Maya's row for that call in "Upcoming calls" has a
  second line, "Ben Ortiz asks to move this call · See the times", and "Open" stays beside the
  call. The other way round, Ava reads "Maya Lopez asks to move this call · See the times" on her
  call. "See the times" opens the proposal's page, which is unchanged. The one who proposed sees
  no such line. Only a proposal that can still be chosen from has the line: the rows come from
  `choicesWaitingFor`, which now also says which call a proposal would move (`callId`).
- **In neither box of requests.** "Requests for you" on the home page and the host's list of
  requests (`/host/requests`) no longer have the row "Proposed another time", and the title of
  the list counts only requests again. "Your requests" has no row for a move either.
- **A later call with a move waiting is shown.** "Upcoming calls" shows the five soonest calls.
  A call with a move waiting that is not among them is drawn under them, so the box can have more
  than five rows. When the home page has not read that call (it reads the next six calls and the
  calendar's days), it is read by its id. "More calls are on your calendar." is said as before.
- **The line that counts is gone** ("You have 1 request for a call waiting for your answer."):
  the requests, each with "Accept", "Decline" and "Propose another time", are right under
  "Requests for you". The three buttons were there already and were not rebuilt.
- **"Pending" and "Open"** (rules C1 and C2). A request that waits reads "Maya Lopez" and under
  it "Dec 23, 9:00 AM PST · Pending", with the link "Open" where "Cancel request" stood. A
  request at the card step and a member's request that is being paid keep their lines and links.
  A call asked for right now keeps "Cancel request" on its row.
- **The request's page** (`src/app/bookings/[id]/page.tsx`). "Open" leads to
  `/bookings/<id>?open=1`. Opened so by its customer while it waits, the page shows the request:
  "Call request to Maya Lopez", the host with the picture, the time and the length, the price,
  "Pending", and under them "Cancel request" as small grey words. It asks the home page's own
  question (it names the host and says that cancelling is free), and after cancelling the person
  is on the home page, which says "Your request was cancelled. Nothing was held or charged."
  Without `?open=1` the address does what it did: the card step, or on to the home page, the call
  or the host's list. The one rule for it is `openedFromHome` in
  `src/lib/booking/request-onward.ts`.
- **Proposed times name what the host cannot do** (rule C3). The row reads "Maya Lopez" and
  under it "Cannot do Dec 22, 8:00 AM PST. Proposed other times.", with "See the times". The time
  is the one of the request the proposal answers (`askedAt` in `choicesWaitingFor`).
- The words are in `src/lib/home/words.ts` (`HOME_LIST_WORDS`): "Pending", "Cannot do ",
  ". Proposed other times.", "See the times", " asks to move this call". The old words
  ("Proposed another time", "Choose a time") stay there: the phone apps are still sent them.
- Nothing new in the database, no new page, no email, no message.

What I chose myself, or left out, in part 1:

- **The phone apps get what they got.** `ownChoices` and `hostChoices` are unchanged, so the
  apps still show a move as a row in their two boxes until part 2; the website reads a new list
  without the moves (`requestChoices`) and the rows of later calls (`upcomingMoving`). One thing
  the apps can get more of: the list of calls for their calendar holds a later call with a move
  waiting too, because the home page now reads it. That is one more of the person's own calls,
  as the soonest calls outside the days in view already are.
- **A later call stands under the five**, not in place of one of them. The plan says it is
  "always among the rows shown" and does not say whether a row gives way.
- **No request is "held back" on the website.** The apps' request screen says nothing about
  the other person when the two may no longer act; the website's home page and request page have
  always named the host to the customer. So on the website every waiting request has "Pending"
  and "Open"; that sentence of rule C1 is for part 2.
- **The tab's title** of the request's page is "Your request" (it was "Finish your request",
  which is not true of an opened request).
- **Times are written as everywhere on the home page**, with the time zone's short name
  ("Dec 22, 8:00 AM PST").
- **A person who has to sign in again after pressing "Open"** lands on the home page, not on
  the opened request: the way back after signing in does not carry `?open=1`. Left as it is.
- **The opened request does not ask the server again by itself.** When the host answers while
  it is open, the next press shows it: "Cancel request" then says that it can no longer be
  cancelled, and "Open" leads on to the call or the home page.
- **A proposal with no request behind it** cannot exist (the table's rule), but the code must
  say something for it: it keeps "Proposed another time".
- Not looked at in a browser, and no pictures: this part was built without one. The rows and the
  opened request are checked from the pages as the server sends them.

## What the helper's read of part 1's code found

One point, not taken. Someone who types `?open=1` by hand onto the address of a request that is
still at its card step sees the card form as before, and after saving the card stays on the
opened request ("Pending", "Cancel request") in place of landing on the home page with "Your
request was sent." No link in the app leads there, what she then sees is true and her own, and
the fix would mean touching the card step's own code. Left as it is.

Also changed after the builder's work, from the pictures: "See the times" stands on a line of
its own under "Ben Ortiz asks to move this call" (beside the words it broke off on a phone,
behind a lone dot).

## Part 2 as built (the phone apps)

What the server sends to the apps (`src/lib/app-door/`), and what the apps draw from it. The apps
decide nothing: every row and every word comes from the server, in the website's words.

- **A move of a booked call is on the call** (`home.ts`; `UpcomingCalls` in
  `mobile/src/home/own-requests.tsx`). Each call under "Upcoming calls" can carry `move`: the line
  "Ben Ortiz asks to move this call" and the link "See the times", which opens the proposal's
  screen. "Open" stays beside the call. It is there for whoever of the two has to choose, and
  never for the one who proposed. A later call with a move waiting is sent too, under the five
  soonest, as on the website.
- **In neither box of requests, and not on the host's list.** "Requests for you" and "Your
  requests" no longer get such a row, and the apps' "Requests" screen has no row on top; its
  title counts only requests again (`requests.ts`, `mobile/src/app/requests.tsx`).
- **Three buttons on each request, on the host's home screen** (`RequestsForYou` in
  `mobile/src/home/sections.tsx`). The home's answer now holds the first five times asked for
  exactly as the "Requests" screen gets them (`toAnswer.groups`), made by one function for both
  (`requestGroups` in `requests.ts`). The home screen draws them with the pieces of the
  "Requests" screen (`RequestGroup`): "Accept" with its question, "Decline", "Propose another
  time", the ID-check line in place of "Accept", the line for a time a call of hers has taken.
  The sentence that counted the requests and the button "Answer requests" are gone. With more
  than five times, the small link "See all 8 requests" opens the "Requests" screen.
- **A request for a call right now** has none of the three buttons on the home screen: its row
  says where it is answered and has the button "Available now", as on the "Requests" screen. The
  server still refuses "Accept" and "Decline" for it through these buttons (checked).
- **After an answer the home is read again.** The piece that answers
  (`useRequestList` in `mobile/src/requests/list.tsx`) is told it is on the home screen: there
  it never reads the list of requests, so it can show no row from an older reading; after an
  answer it reads the home again; and a request that was answered offers nothing more from that
  moment, also when the home could not be read again. What the server said about the answer
  ("Declined. The customer has been told.") stands over the box, also when the box is gone with
  the last request, and is forgotten when the home screen is left.
- **"Pending" and "Open"** (rules C1 and C2; `YourRequests` in `own-requests.tsx`). A waiting
  request reads "Maya Lopez" and under it "Dec 23, 9:00 AM · Pending", with "Open" where "Cancel
  request" stood. Two rows keep "Cancel request" in the row, exactly as today: a call asked for
  right now, and a request whose details are held back (the host is paused, blocked or closed:
  `detailsWithheld` in `booking.ts`, asked for each waiting request).
- **The request's screen** (`mobile/src/app/bookings/[id].tsx`). "Open" leads to it with the
  word `open=1`. Only then, and only while the server sends what to show (`opened`, for the
  customer of a request that waits for a later time), the screen shows the request: "Call request
  to Maya Lopez", the host with the picture, the time and the length, the price, "Pending", and
  under them "Cancel request" as small grey words. It asks the home screen's own question (the
  very same words the row had: it names the host and says that cancelling is free). After a yes
  the person is on the home screen, which says "Your request was cancelled. Nothing was held or
  charged." Without the word the screen leads on exactly as before: right after a request is
  sent, after the card step, from a notification. The one rule is `onwardFromRequest` in
  `mobile/src/lib/request-rules.ts`, with tests.
- **Proposed times name what the host cannot do** (rule C3; `choices.ts`). The row is sent as
  "Cannot do ", the time that was asked for, ". Proposed other times.", with "See the times". The
  parts are the ones an app from before this plan already draws, so it shows the new words too.
- **An app from before this plan keeps working.** Every part it reads is still sent:
  `toAnswer.shown`, `toAnswer.choices` (now always empty), `cancel` on every waiting request. It
  keeps "Cancel request" on the row (it cannot show an opened request), it shows a move on the
  call's own screen as before, and it no longer has the row in the two boxes.
- Nothing new in the database, no new address, no email, no message, no notification.

What I chose myself, or left out, in part 2:

- **Where "Open led here" is said.** The word travels in the app's own link to the screen and is
  not sent to the server. The server sends what the opened screen shows with every request that
  can be opened; the screen shows it only when the link said so.
- **No way to the "Requests" screen from the home with five times or fewer.** The plan says the
  link is there "when there are more", and that the button "Answer requests" goes. So a host
  with one to five times asked for has no link to that screen on her home any more. The only
  thing she loses with it is the list "Times you proposed", which is on that screen alone. The
  website keeps a link there ("The requests page"). The founder's to decide; one line on the
  server would add it.
- **A new app against a server from before this plan draws no "Requests for you" box**, as the
  other boxes do with an older server. So the website goes live first, then the apps.
- **The opened request asks the server again by itself**, every 20 seconds, as this screen
  always did for a waiting request. When the host answers while it is open, the person is led on
  to the call or to the home screen. (The website's page does not ask again by itself.)
- **Accepting is not pressed in `scripts/app-home-check.ts`.** It checks that the home is sent
  the very groups of the list, and `scripts/app-requests-check.ts` presses "Accept" and
  "Decline" on that list.
- **Taken out, because nothing reads them any more:** `withChoices` in the list's answer,
  `ownChoices` and `hostChoices` in `src/lib/home/gather.ts`, the words "Choose a time" in
  `HOME_LIST_WORDS`, and the app's helper `byTimeAsked` with its test.
- **"See all 8 requests"** is in `src/lib/home/words.ts` for the apps. The website's page still
  writes the same sentence itself: its pages were left as part 1 left them.
- Not looked at on a phone or a simulator, and no pictures: this part was built without one.
  The apps bundle (`expo export`), and what the server sends is checked against a private database.

## Changed after the builder's work on part 2

The builder left no link to the "Requests" screen while five or fewer times are asked for, as
the plan's words said. But that screen also holds "Times you proposed", which is nowhere else
in the apps, and the website keeps a link there too. So the small link is always under the
requests: "See all 8 requests" with more than five times, "The requests page" otherwise (the
website's own words).

## The founder's two changes after the first pictures (17 December 2026)

- "Proposed other times" is the link, in the place where "See the times" stood. The row reads
  "Maya Lopez", under it "Cannot do Dec 22, 8:00 AM.", and beside it the link "Proposed other
  times".
- "Ben Ortiz asks to move this call" is itself the link to the times. No "See the times".

So "See the times" is nowhere any more. On the website and in the apps.
- The question before cancelling a request ends "Cancelling this request is free." (it read
  "Cancelling a request is free: nothing was held or charged."). The founder: cancelling can
  cost money elsewhere, so the sentence speaks of this request only; and the second half goes.


## The small week picture on the opened request (the founder, 17 December 2026)

The page of a request opened by "Open" has the small picture of that week, the same one the home
page shows beside a waiting request on a wide screen: the person's own taken times in grey and
the time asked for in orange. It stands under the time and the price, above "Pending". The home
page hides it on a phone; this page has the room, so it is shown at every width. It is the home
page's own picture and its own reading of the week (`SlotStrip`, `weeksOfOwnAsks`), so, as there,
none is drawn for a person with more calls around that week than are read; nothing changes for
the card step or for anyone who is sent on.

## What CodeRabbit's read of part 1 changed (#471)

Five points. Three are taken:

1. **The browser check read "Pending" from the wrong place** (`scripts/home-browser-check.ts`). It
   looked at the first words of the whole opened request, which is the small week picture since
   that was added. It now reads "Pending" from that part's own line; "Cancel request" is still
   looked for in the whole part.
2. **The opened request asks the server again by itself.** Ava leaves her request open and Maya
   accepts it: the page asks again every minute while it is in front, and when Ava comes back to
   it, with the home page's own piece (`RefreshEvery`). The fresh page then leads on, to the call
   or the home page, so "Pending" and "Cancel request" do not stay. (Above, "The opened request
   does not ask the server again by itself" no longer holds.)
3. **A request whose details are held back keeps its old row, on the website too** (rule C1).
   Maya is paused, or closed, or there is a block between her and Ava: Ava's request has "Cancel
   request" on its row with its question, and no "Pending" and no "Open"; its address leads on
   even with `?open=1`. (Above, "No request is 'held back' on the website" no longer holds.) The
   rule is the apps' own, `detailsWithheld`, moved as it is to
   `src/lib/booking/details-withheld.ts` so that the website's pages do not pull in the apps' whole
   door for requests; `src/lib/app-door/booking.ts` hands it on. Ava's own pause alone holds
   nothing back, as in the apps. Checked in `scripts/home-check.ts` with a paused host.

Two are not taken:

- The check of the sentence "You have 3 requests" in `scripts/app-home-check.ts`: part 2 already
  puts it right.
- A later call with a move waiting reaches the phone apps' calendar before part 2: that ends when
  part 2 goes in, the same day.

Its second read named four points; one is taken, that the browser check presses "Cancel request"
again until the question is open (the first press can come before the page's script is ready), and
three are not: the stale check of "You have 3 requests" in `scripts/app-home-check.ts` (part 2
already removes it), the website's calendar now also showing a later call that has a move waiting
(a real call of the person's, harmless), and the home page's cancel row depending on the held-back
lookup (if that lookup fails, the whole home page's reading has failed too).


## What the helper's read of part 2's code changed

Two points were taken, both for the case that the fresh reading after a block fails: the home
screen no longer shows what it held (Ben's request with his details, after Maya blocked him
elsewhere in the app), and an opened request no longer shows what it held (Maya's name, picture,
link and "Cancel request", after Ava blocked her), until a fresh reading comes, as the Requests
screen already did. Two points were not taken: (3) a request answered on the Requests screen
keeps its buttons on Home until Home is read again, and (4) after Accept a clashing request keeps
Accept until Home is read again; both happen only when that reading fails, and the server refuses
the second answer, so nothing wrong can happen.

## What CodeRabbit's read of part 2 changed (#473)

Seven points. One is taken:

1. **No way to "Times you proposed" after the last request** (`RequestsForYou` in
   `mobile/src/home/sections.tsx`). Maya has one request, from Ava, and proposes other times for
   it on her home screen. The box "Requests for you" is then gone, and with it the link "The
   requests page", so Maya had no way in the app to the list "Times you proposed", the only place
   where she can take the proposal back. Now the link stands under the sentence that says the
   times were sent, until she leaves the home screen. Before this plan she proposed on the
   Requests screen itself and saw that list at once, so this only gives back what part 2 took
   away. Nothing changes after "Accept" or "Decline", and nothing on the server.

Six are not taken:

- **Blocking a host and going back before the block has arrived** (named twice). Ava opens her
  request, goes to Maya's page, blocks her and is back on the request within the second the
  block takes to reach the server. The request can then show Maya's name and picture until its
  next reading, 20 seconds later (the home screen: a minute). Ava sees only what she saw a moment
  before, of her own request, and the fix proposed moves the gap to the other side without
  closing it; closing it needs every screen to listen for blocks.
- **A cancellation and a block in the same second.** Ava presses "Cancel request", and before
  the answer comes goes to Maya's page, blocks her and comes back. The screen can then say
  "Loading" until she leaves it or opens the app again. The request is cancelled all the same.
  Nobody does all of that in one second.
- **A cancellation whose answer comes after Ava left the screen.** She presses "Cancel request"
  and taps Maya's name before the answer comes. Back on the request it is read again and she is
  led on to the home screen. Only when that reading fails too does "Pending" stay, with the line
  that Connect cannot be reached, until the next reading 20 seconds later.
- **Another day on the calendar while an answer travels.** Maya presses "Decline" and, within
  the second it takes, scrolls down and taps another day on the calendar. The calendar can jump
  back to the day before; tapping the day again puts it right, and so does the next reading.
  Every other button on the home screen ("Cancel request", the calendar's own) has always
  behaved so.
- **"Accept" on a clashing request when the home could not be read again.** The helper's read
  already named this one (its point 4): the server refuses the second "Accept" and says so, and
  no call is booked twice.

## Added on 23 December 2026: the rows are pressed as a whole, with no word "Open"

The founder, on the home page: "I see 'Open', I feel that it is unnecessary because seeing all these text 'Open'
repeats itself feels strange. how about just make those clickable", and then, after a picture: "Build both" (this
and the folding of a day's times, plans/75).

- **What changed.** A row of "Upcoming calls", a waiting request in "Your requests" (rule C1), and a call's row in
  the calendar's list are pressed anywhere, and lead where "Open" (or, for a call that is over, "Details") led. The
  word is gone; a small grey "›" stands at the row's end. Under the mouse or the finger the row gets a soft tint;
  someone who moves with the keyboard sees an outline around the row.
- **What stays.** A row with a step of its own keeps it and gets no "›": "Cancel request", "Finish", "Book it",
  "Proposed other times". What can be pressed inside a row (the line "… asks to move this call", a customer's
  account, a note) is still pressed by itself.
- **For someone who listens to the page** the row's link is called as before: "Open: Maya Lopez".
- **How.** Website: `RowLink` (`src/components/row-link.tsx`) with `warm-row` and `warm-rowLink` in
  `src/components/warm-ui.css`. Phone apps: `RowPress` (`mobile/src/home/row-press.tsx`). The server still sends the
  word "Open" to the apps; the new app uses it only as the link's name, and an app installed before keeps drawing it.
- **Not changed:** "Past calls" (its cards keep "Details", "Rate"), and the lists a host answers requests from.
- **Checked:** `scripts/home-check.ts` and `scripts/home-browser-check.ts` (with a real press of the mouse on a
  row's words). The look, the tint and the place of the "›" at the row's very end are Fable's, agreed with Astra
  before building.
