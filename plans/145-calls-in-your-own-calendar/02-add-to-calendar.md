# Plan 145, part 2: "Add to calendar" on the website, and in the phone apps

**Status:** **2a is built** (17 December 2026; "2a as built", further down, says what was
built, what was decided on that day, and what nobody has tried yet). **Part 2 is 2a alone:**
the "Add to calendar" button on a call's page, on the website and in the phone apps. **2b,
the phone apps adding calls to the phone's calendar, is not built.** The founder decided on 17 December 2026 that our server is
the only writer of a calendar entry (decision 6 of `00-overview.md`); 2b stays below as a
record, and is looked at again only if the other ways turn out not to be enough. **The
button of 2a is the fallback only:** it takes a tap for every call and keeps nothing in
step. The ways that run by themselves are the email and a connected calendar. The marks
(page), (code), (tried) and (memory) are explained there.

## 2a. The website: what Maya and Tom see and do

Tom has a booked call with Maya on Wednesday at 2:00 PM. His address is not at Gmail, so the
email of part 1 did not put the call into his calendar.

1. Tom opens the call's page. Under the time there is a button, **"Add to calendar"**.
2. He presses it. Three choices open: **"Google Calendar"**, **"Outlook"**, **"Apple Calendar
   or another (file)"**.
3. "Google Calendar" and "Outlook" open that calendar's own "new event" page in a new tab, with
   the title, the time and the call's web address filled in. Tom presses "Save" there.
4. "Apple Calendar or another" downloads a small file. On an iPhone or a Mac, opening it shows
   the call with "Add" (tried on a Mac, with a file of part 1's kind).

Maya sees the same button on the same page. Her entry reads "Call with Tom Baker (Creator
Blvd)".

**In the phone apps** (decision 6 of the overview: the apps write nothing into a phone's
calendar by themselves, so they get the website's button). A booked call's screen has the
same button, "Add to calendar", and it opens the same three choices. "Google Calendar" and
"Outlook" open that calendar's "new event" page in the phone's browser sheet. "Apple Calendar
or another (file)" hands the calendar file to the phone, which deals with it in its own way
(on an iPhone, the Calendar's "Add" sheet). The app asks the phone for no calendar
permission. How the file reaches the phone from inside the app (the app's sign-in is not a
browser's) was decided on the day of the build: "2a as built", point 5. What an Android phone
does with such a file is still to be tried.

For a call that a connected calendar holds (parts 3 to 5) the button is not shown. In its
place the page says "In your Google Calendar." once the entry is written. The button shows
again whenever no entry was written for the call and the connection is not working (part 3).
(Not built in 2a: nobody can connect a calendar yet, so every booked call has the button.)

### The rules of 2a

1. **The button is on a booked call that has not started and is not cancelled.** Not on a
   request that waits, and not on a "call now".
2. **The file is the person's own,** as in part 1: no address of the other person, nothing
   about money.
3. **The button's file is a plain entry, not an invitation.** It has no sender and no guest,
   and it names no method (`METHOD`): a method is for a file that is sent to somebody, and
   this one the person fetches for themselves.
   An invitation opened by hand showed in Apple's Calendar as "from an unknown contact"
   (tried); a plain entry should not. It keeps the call's own number, so a calendar that
   already has the call from part 1's email does not add it twice. (That a plain file behaves
   so in Apple's Calendar, in Outlook and in Google's "Import" is not tried yet; it is in the
   list below.)
4. **The two links send the call's title, time and web address to Google or Microsoft through
   the person's own browser,** when they press. Nothing is sent by our server. (That Google
   Calendar and Outlook each have a web address that opens "new event" filled in was from
   memory when this plan was written. Both were tried on 17 December 2026 and work: "2a as
   built", point 1.)
5. **The file's web address works only for the two people of the call, signed in.**

### What changes in the database (2a)

Nothing.

### Which files change (2a)

- New: `src/app/calls/[id]/calendar/route.ts`. It answers with the file for the signed-in
  person, or "not found" for anyone else. This is a "route handler" in Next.js's words: a file
  named `route.ts` that exports a function `GET` and gives back a `Response`. It may not sit
  in the same folder as a `page.tsx`, which is why it gets a folder of its own, and the
  address's parts (`params`) arrive as a promise that is awaited (both read in
  `node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md` and
  `.../03-api-reference/03-file-conventions/route.md`).
- New: `src/app/calls/[id]/add-to-calendar.tsx`, the button with its three choices.
- Changed: `src/app/calls/[id]/page.tsx` shows it; `src/lib/call-page/gather.ts` and
  `src/lib/call-page/words.ts` carry whether it shows and its words; `src/lib/calendar/ics.ts`
  (part 1) learns the plain kind of file.
- The page of a booking (`src/app/bookings/[id]/page.tsx`) leads an accepted booking on to
  another page today (code: `onwardFrom`). At the build it is checked that this is the call's
  page, so that the email's link ends where the button is.

### When a call is moved or cancelled (2a)

The button does one thing at one moment. It keeps nothing in step.

- **Moved:** the button now gives the new time. In Google and Outlook, Tom then has two
  entries and removes the old one. Apple's Calendar did not move an entry when handed a second
  file (tried, with an invitation file); whether a plain file does is in the list to try.
- **Cancelled:** the button is gone, also from a page that was left open: such a page loads
  again by itself within a minute while it is in front, or when Tom comes back to it. The
  entry stays until Tom removes it.

This is why the button is the weakest of the ways, and why the call's page does not promise
more than "Add to calendar".

### How 2a is checked

- `npm run typecheck`, `npm run lint`, `npm test`.
- `scripts/booking-check.ts` gets lines for the file's address: the customer and the host each
  get their own file; a third person and a signed-out visitor get nothing; a waiting request
  and a cancelled call have no file. (As built: `booking-check` asks the code behind the
  address, with real bookings. It talks to no running website, so the address itself, the
  signed-out visitor and the phone app's key are in `scripts/app-calls-check.ts`.)
- A browser check on the test site (as `scripts/home-browser-check.ts` does it): the button
  shows on a booked call and not on a cancelled one. (As built: a script of its own,
  `scripts/add-to-calendar-browser-check.ts`.)
- By hand: the file opened in Apple's Calendar on a Mac and on an iPhone (Safari), imported
  into Google Calendar, and opened in Outlook; then the same after a move. The two links
  opened while signed in at Google and at Outlook.com. On an Android phone in Chrome: what the
  file choice does there.

### 2a as built (17 December 2026)

Built as the plan above says, on the website and in the phone apps. Nothing changed in the
database. Where the plan left a point for the day of the build, the choice is the builder's
and is listed here, to be overruled freely.

**What a person sees.** On the page of a booked call that has not started, right under the
line with the call's time: one button, "Add to calendar". A press opens three choices,
"Google Calendar", "Outlook" and "Apple Calendar or another (file)". No sentence stands
beside them. The phone app's call screen has the same, under the box with the time.

**The files.**

- `src/lib/calendar/ics.ts`: the writer learned a third kind of file, the plain entry. It is
  still one function. `ics.test.ts` has the new kind line by line.
- New: `src/lib/calendar/button.ts`, with `button.test.ts`. The two links, the file's
  address and the key for the phone app. Plain logic.
- `src/lib/calendar/way.ts`: which calls have the button, and the entry it adds
  (`calendarEntryOf`). The rule "a booked call" is now one line that part 1's emails and the
  button both ask.
- New: `src/lib/call-page/calendar-file.ts`: the file for one person of one call, by their
  sign-in or by the app's key. New: `src/lib/call-page/other-name.ts`: the few lines that say
  what the other person of a call is called, moved out of `gather.ts` unchanged (point 9).
- New: `src/app/calls/[id]/calendar/route.ts`, the file's address. New:
  `src/app/calls/[id]/add-to-calendar.tsx`, the button.
- Changed: `src/app/calls/[id]/page.tsx`, `src/lib/call-page/gather.ts`,
  `src/lib/call-page/words.ts`.
- For the phone apps: `src/lib/app-door/types.ts` and `calls.ts` (the answer for a call's
  screen carries the button, its three choices and their words);
  `mobile/src/app/calls/[id].tsx`, `mobile/src/lib/call-rules.ts` with its test, and
  `mobile/src/lib/website.ts`. No new package, no permission, no new build of the apps
  needed for it beyond the next ordinary one.

**Decided on the day of the build.**

1. **The two links were written from memory, and then tried: both work.** The builder had
   no way to open them in a real browser; someone else did right after the build ("Tried in
   a real browser", further down). They are two
   small functions in `src/lib/calendar/button.ts`, and nowhere else, and `button.test.ts`
   holds the exact address each makes. For the call of the plan's example:
   - Google: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=Call%20with%20Maya%20Lopez%20(Creator%20Blvd)&dates=20261223T220000Z/20261223T223000Z&details=<the sentence, a line break, the call's address>&location=<the call's address>`
   - Outlook: `https://outlook.live.com/calendar/0/deeplink/compose?path=/calendar/action/compose&rru=addevent&subject=Call%20with%20Maya%20Lopez%20(Creator%20Blvd)&startdt=2026-12-23T22:00:00Z&enddt=2026-12-23T22:30:00Z&body=<the sentence, a line break, the call's address>&location=<the call's address>`

   Both moments are in world time, so each calendar shows them in the person's own time
   zone (tried). The words are the file's: the title, the one sentence, the call's web
   address.
2. **"Outlook" is for a private account** (outlook.com, hotmail.com), as decision 3 of the
   overview puts private accounts first. Someone whose Outlook is from an employer or a
   school has another address there (outlook.office.com); for them the link will ask for a
   private Microsoft account, and the third choice, the file, is what serves them. A second
   Outlook choice was not built: it would be a fourth thing to read for a fallback.
3. **The plain file.** No `METHOD` line (the first build wrote `METHOD:PUBLISH`; the second
   reviewer read in the standard for invitations, RFC 5546, section 3.2.1, that this method
   asks for a sender, so a strict calendar could refuse the file, and a file a person
   fetches for themselves needs no method); no sender (`ORGANIZER`) and no guest (`ATTENDEE`),
   so no address at all; the same number (`UID`) as the person's entry in part 1's emails;
   `SEQUENCE` is the count of the call's moves; `STATUS:CONFIRMED`; the same title, sentence
   and address as in the emails; nothing about money. The start, the end and the count are
   read together from the booking, so a file fetched in the instant of a move never has the
   old time with the new count.
4. **The file's address** is `/calls/<the call>/calendar`. It answers one of the call's two
   people, signed in, with the file as a download named `call.ics`, of the kind
   `text/calendar; charset=utf-8`, never kept by a browser or anything on the way. Everybody
   else gets "not found": a third person, a visitor who is not signed in (he is not sent to
   the sign-in page: an address that hands out a file is not where a person signs in), a
   call that does not exist, and a call that has no button.
5. **The file from inside a phone app: a key in the address.** The app's sign-in is not a
   browser's and is never handed to a browser (`mobile/src/lib/website.ts`), and a phone
   deals with a calendar file only when a browser brings it. Nothing in the repository did
   the whole of this already. What it had is the mark only this server can make (`markFor`
   in `src/lib/app-door/mark.ts`, made with the secret the server already has), and that is
   what the key is built from. So:
   - The app door's answer for a call's screen carries the file's address with a key in it:
     `/calls/<the call>/calendar?key=<a moment>.<a mark>`. The key is good for this one
     call, this one person and 5 minutes, and for this file only. Nothing is saved for it.
     The screen asks the server again every half minute while it is in front, so the key on
     the screen is fresh.
   - The address then accepts either the website's sign-in or a key. A key decides alone: a
     wrong one, or one that is too old, is "not found", also in a browser that is signed in.
   - The app opens that address **in the phone's own browser, not in the sheet over the
     app** (`openCalendarFile`). The sheet is made for reading pages, and whether it takes a
     download differs from phone to phone; Safari and Chrome are what an iPhone and an
     Android phone hand a calendar file to. The cost: the person leaves the app for a
     moment. If the try on real phones shows that the sheet does it too, this is one line.
     ("Google Calendar" and "Outlook" open in the sheet, as the plan says.)
   - What somebody who got hold of such an address could do: fetch that one small file
     (the other person's name, the time, the call's address) until the 5 minutes are over.
     Nothing else.
   - The key is part of the address, so the address should not be written down anywhere.
     The development log of incoming requests leaves this address out (`next.config.ts`),
     and `app-calls-check` prints no key. Whoever runs the live site must not keep full web
     addresses, with their part after the "?", in access logs for this address. Render's
     own request log is not ours to change: an address in it holds a key that is good for 5
     minutes and for one small file.
6. **Where the button shows: rule 1, exactly.** A booked call (a request the host said yes
   to, a kept time that was booked, a member's booking) that has not started and is not
   cancelled. So it also shows while a customer has not confirmed his card yet, as part 1's
   email goes out at the host's yes. And it shows on a call whose two people may no longer
   act (a paused account, a block) until that call is cancelled: the emails do not take
   such a call out of a calendar earlier either. Not on a "call now", not on a call a check
   script made, and a request that waits is no call.
7. **On the website the button is the browser's own fold** (a `details` element, as
   elsewhere on the site): no script of ours runs for it. The two links open in a new tab
   (`rel="noopener noreferrer"`); the file is a plain download link.
8. **In the apps** the button is a fold like the one for a host's note, with the three
   choices as links under it. Every word comes from the server. One more sentence comes
   with them and is shown only when the phone opened nothing: "The calendar could not be
   opened on this phone. Please try again." Before the app opens an address it checks it: a
   link must be Google's or Outlook's own calendar page, the file a page of our own server.
9. **`otherNameOf` moved to a file of its own** (`src/lib/call-page/other-name.ts`), word
   for word. `gather.ts` can only be loaded by the website itself, and `booking-check` has
   to load the code behind the file's address. `gather.ts` still hands it on, so nothing
   that used it changed.
10. **The booking's page was checked and not changed.** `/bookings/<the booking>`, the
    address in the customer's "accepted" email, leads an accepted booking on to
    `/calls/<the call>` for both people (`onwardFrom`), so the email's link ends where the
    button is. `app-calls-check` now has a line for it.

**How it was checked** (on the private database `influencer_app_p145_check`; no email left).

- Type check, style check and the unit tests in the top folder (2,517 tests). In `mobile/`:
  type check, style check, 488 tests, and the bundle (`expo export`, Android).
- `scripts/booking-check.ts`: all pass (202 lines; 9 new: the customer's and the host's own
  file after "Accept", the same number as in their emails, a third person, the switch for
  calendar emails off, a request that waits, a call that has started, a cancelled call, a
  customer whose name is his email address).
- `scripts/app-calls-check.ts`, against a running test site: 27 new lines in a step of
  their own, all pass (the button in the app's answer for customer and host; both links
  field by field; the file by the app's key with no sign-in; keys that were changed, are
  too old, or belong to another call or another person; the file by the website's sign-in;
  a third person and a visitor who is not signed in; a cancelled call, a call that has
  started, a "call now", a call with no request behind it, a request that waits; the
  website's page; the booking's address leading on). Two older lines of that script fail,
  in steps this part does not touch: one expects a call's answer without the part `move`,
  which plan 131 added, and one is about the app's home page.
- `scripts/add-to-calendar-browser-check.ts` (new; a hidden Chrome): all 12 lines pass. The
  button is shut at first, stands right under the time, opens three choices and no
  sentence, the browser gets the file, the button fits a phone-sized window, and a
  cancelled call's page has none. `scripts/home-browser-check.ts` was not used for it: on
  this database it stops in its step 6, an older step about the home page.
- One line each in `scripts/move-call-check.ts` (after two moves the file gives the new
  time, with the count 2; 138 pass, the same two older lines fail) and `scripts/now-check.ts`
  (a "call now" has no file; all 123 pass).

**After the second review (17 December 2026).** Six points from the second reviewer
(`docs/module-record.md` has them one by one). What they changed is written into the points
above: no `METHOD` line in the plain file (point 3), the start, the end and the count from
one reading (point 3), the key kept out of logs (point 5), and a page left open that loads
again when its call is cancelled ("Not built, and why", below, for a call that has
started). In the checks: `app-calls-check` looks at the decoded fields of the two links and
has a customer whose saved name is his own email address (29 lines in its step 7, all
pass; the same two older lines fail), and prints no key;
`add-to-calendar-browser-check` runs only on a database whose name ends in `_check`, and
has a line for the page left open (13 lines, all pass). Type check, style check and the
2,517 unit tests pass; `booking-check` all pass (202 lines) in one run, and in a second
run the three lines of its step 10 that depend on the clock fail; `move-call-check` 138 pass and the same two older lines fail;
`now-check` all pass (123 lines).

**Not built, and why.**

- **No line "In your Google Calendar." and no hiding of the button** for a call a connected
  calendar holds: there is no connected calendar before part 3.
- **No second Outlook choice for work accounts** (point 2).
- **Nothing that keeps the entry in step** (the section above this one): the button does
  one thing at one moment.
- **No count of presses, nothing saved.** The database is untouched.
- **Nothing that takes the button away at the moment a call starts.** A page left open
  until the call has started still has the button, and its two links still open Google's
  or Outlook's page for that call (the file's address answers "not found" by then). The
  page is not loaded again at the start: a person may already be in the room on it, and a
  new load would put them out. A call that was cancelled is another matter (a running call
  cannot be cancelled): the page loads again by itself (`MovedWatch`, which already did so
  for a moved call, got one more condition), within a minute while it is in front or when
  the person comes back to it. Until then, for that minute at most, the two links still
  open.

**Tried in a real browser (17 December 2026, right after the first run, by someone else,
signed in): both links work.** Google's address opened "new event" with the title, 23
December 2:00 PM to 2:30 PM in the account's own time zone, and the call's address as the
place. Outlook's address (a private hotmail.com account) opened "new event" with the title,
the time in the account's time zone, the place, and the sentence with the address in the
text; Outlook shows the line break between the sentence and the address as a space. Nothing
was saved in either calendar. So for these two cases the link formats are no longer "from
memory".

**Only a real calendar or a real phone can show these. None was tried.**

- The file in Apple's Calendar on a Mac and on an iPhone (Safari), imported into Google
  Calendar, and opened in Outlook: that a plain entry with no method is added without
  "from an unknown contact", and that a calendar which already has the call from an email
  does not add it twice. Then the same after a move.
- On an iPhone and on the Android test phone, from inside the app: that the phone's browser
  opens with the file's address, that the iPhone offers "Add to Calendar" for a file that
  comes as a download, and what Chrome on Android does with it. Whether the two links open
  well in the browser sheet (the sheet may not know the person's Google or Microsoft
  sign-in, and then asks for it).
- The app's screen itself was not looked at on a phone or a simulator: the fold, its three
  links, the sentence when nothing opens.

## 2b. The phone apps add calls to the phone's calendar: not built

**Not built; looked at again only if the other ways turn out not to be enough.** The founder
decided on 17 December 2026 (decision 6 of the overview). Shown that an iPhone app with "add
only" cannot change Wednesday 2:00 PM to Thursday 4:00 PM and can only add a second entry
beside the old one, and that a calendar entry has two possible writers, our server or our app
on one phone, the founder said: "so just use writer 1, our server to do it instead of the
phone app? so the users still get the calendar things yes?" Yes: the server acts wherever the
booking was made, so someone who only ever uses the phone app still gets every call in their
calendar, by the email (part 1) or by a connected or subscribed calendar (parts 3 to 5).

The second reviewer (GPT-6.3 Astra) had come to the same on its own: "add only" cannot move
or remove what it added; full access is a lot to ask; and with either, the app adds only
while it is open, so a calendar can end up wrong.

So nothing below is built, and nothing in the code is there for it: no yes/no "a phone adds
my calls", no calendar permission, no new build of the apps for it. The apps add nothing to a
phone's calendar. **What follows is kept as a record of what was considered:** the plan for
2b as it stood, with "add only". Where it says "the open question", it means the question
that decision 6 has answered.

Tom has the app on his iPhone.

1. On a booked call's screen there is a button, **"Add to calendar"**.
2. The first time, the app asks in its own words: **"Add your calls to this phone's
   calendar?"** with "Every call you book is added when you open the app." and the buttons
   **"Add my calls"** and **"Not now"**.
3. After "Add my calls" the iPhone asks its own question, once. With "add only" (choice a of
   the open question) it reads roughly "Creator Blvd would like to add events to your
   calendar" (the iPhone's own words, from memory), with our sentence under it: "Creator Blvd
   adds your booked calls to your calendar. It cannot see what else is in it."
4. Tom allows it. The call is in his iPhone's Calendar at once, and the button turns into "In
   your calendar".
5. From then on Tom presses nothing. Each time he opens the app, every call that is the
   phone's to add (rule 4) and is not in the phone's calendar yet is added.
6. On the app's Account screen there is a switch, **"Add my calls to this phone's calendar"**,
   to turn it off again.

Maya has the same on her phone, for the calls she hosts and the calls she booked herself.

### The rules of 2b

1. **Only booked calls,** as everywhere in this plan.
2. **Added when the app is open.** A closed app adds nothing. A call Maya accepted while Tom's
   app was closed is in his calendar the next time he opens the app, for example by tapping
   the notification about her yes.
3. **One way at a time, and two separate yes/nos.** "A phone adds my calls" is a yes/no of its
   own on the person, set when Tom says "Add my calls" and cleared when he turns the switch
   off. While it is on, the emails about calls he books from then on carry no calendar file;
   the app says so in one line. His choice "Email me calendar invitations for my calls" is not
   touched by the phone, in either direction: turning the phone's switch off does not turn
   emails on for someone who had said no. The website's Account page shows the phone's yes
   when it is on, "Your phone adds your calls to its calendar.", with a small "Stop", so a
   person who deleted the app is not stuck with emails that carry no file. If Tom has
   connected a calendar (parts 3 to 5), the app offers neither button nor switch; it says
   "Your calls are in your Google Calendar."
4. **A call stays with the way that first delivered it** (rule 5 of the overview). A call
   whose invitation was already written for Tom by email is not handed to his phone, so it
   cannot show twice. It keeps travelling by email: a later "moved" or "cancelled" email
   carries the file. The phone gets the calls booked after he said "Add my calls", and
   earlier ones that never went out as an invitation.
5. **We never read the phone's calendar.** On an iPhone with "add only" we cannot (page:
   Expo's page says "add only" allows "creating calendar events without reading existing
   calendars or events"). On Android the phone has one permission for the whole calendar, and
   the app needs it to learn which calendar to write into (page: Android "does not expose a
   single system-managed default calendar"; the list of calendars is asked for and the main
   one picked). The app reads that list and nothing else.
6. **The app remembers what it added** in one small file on the phone: for each call, the
   entry it made and the start it wrote. No name is in that file.

### Moved and cancelled calls on a phone (2b)

- **Android:** the app moves its own entry when the call moved, and removes it when the call
  was cancelled, the next time the app is open.
- **iPhone with "add only":** the app cannot touch an entry once it is saved. Apple's page
  says this permission is for an app that saves an entry "without the user making any later
  changes", and names editing, deleting and fetching only for full access (page; to be tried
  on a real iPhone at the build). The second reviewer says Apple's page on EventKit confirms
  it: an app with write-only access cannot fetch even the events it made (the reviewer's
  reading; I did not read the page again for this). So after a move the app adds the call at
  its new time, and the call's screen says: **"This call moved. Your calendar still shows the
  old time too: please remove it there."** After a cancellation: **"This call was cancelled.
  Please remove it from your calendar."** This is a place where the person tidies their
  calendar by hand, and the plan says so plainly (overview, "What runs by itself, and what
  does not").
- **iPhone with full access** (choice b of the open question): as on Android. The iPhone then
  asks for "full access to your calendar" (the iPhone's words, from memory), and the sentence
  under it can no longer say "It cannot see what else is in it."
- **On every phone, with any permission:** nothing happens while the app is closed (rule 2).
  A call moved or cancelled then stays wrong in the phone's calendar until the app is opened
  again. (The second reviewer's point.)

### What changes in the database (2b)

One new yes/no on a person (`user`): "a phone adds my calls", off at the start. It is apart
from part 1's "calendar invitations by email" (rule 3).

### Which files change (2b)

- `mobile/package.json` and `mobile/app.json`: Expo's calendar package, in the version that
  belongs to the apps' Expo 58 (page: "~58.0.8"), with its settings: "add only" on the iPhone
  and our sentence (page: the settings `writeOnlyAccess` and `writeOnlyCalendarPermission`),
  and Android's two calendar permissions (page: `READ_CALENDAR` and `WRITE_CALENDAR`). **This
  is a new piece of the phone's own machinery, so both apps must be built again** (page: the
  settings "require building a new app binary"; the package does not run in Expo's ready-made
  test app).
- New: `mobile/src/lib/phone-calendar.ts` (asks for the permission, adds, and on Android moves
  and removes), `mobile/src/lib/phone-calendar-rules.ts` with its test (a plain rule: given the
  server's list and the phone's file, what to add, move and remove), and the small file's
  keeping.
- For the day of the build: the small file must not sit in the folder for things that may be
  thrown away, where `mobile/src/lib/kept-feed.ts` keeps its file (code), and it belongs to
  one account.
- Changed: `mobile/src/app/calls/[id].tsx` (the button and the two sentences),
  `mobile/src/app/(tabs)/account.tsx` (the switch), and the place where the app has loaded a
  person's coming calls (the step runs after it).
- Server: one new address for the apps, `src/app/api/app/calls/calendar/route.ts`, which gives
  the person's coming booked calls as the calendar needs them (the entry's title, its
  sentence, the call's web address, start and end), with the words made on the server. Its
  shape goes into `src/lib/app-door/types.ts`, and its gathering into `src/lib/app-door/calls.ts`.
- For the day of the build: with rule 4, that list holds only calls that did not go out as an
  invitation by email.
- Server, for the yes/no of rule 3: `src/db/schema.ts` and one migration;
  `src/app/api/app/account/[step]/route.ts` gets a step that sets and clears it;
  `src/lib/calendar/way.ts` (part 1) reads it; `src/app/account/page.tsx`,
  `src/app/account/actions.ts` and `src/lib/account/account-words.ts` show the line and its
  small "Stop".
- **The phone's bundler.** The apps read only three folders of the website's code
  (`src/lib/home`, `src/lib/app-door`, `src/lib/connection`; code: `mobile/metro.config.js`).
  This part puts only a shape into `src/lib/app-door/types.ts` and imports nothing new there.
  The calendar file's writer (`src/lib/calendar/ics.ts`) is not needed on a phone: the phone
  hands the calendar plain fields, not a file. After the change the bundle is proven with
  `CI=1 npx expo export --platform android` in `mobile/`.

### How 2b is checked

- In `mobile/`: `npm run typecheck`, `npm run lint`, `npm test` (the new rule's test), and the
  bundle export above.
- `scripts/app-calls-check.ts` gets lines for the new address: only booked calls, the right
  words, nothing of the other person's address, nothing about money, and no call whose
  invitation went out by email. `scripts/app-account-check.ts` and `scripts/accounts-check.ts`
  get lines for the yes/no: the phone's switch leaves the email choice as it was, and "Stop"
  on the website clears it.
- By hand, on the Android test phone and on a real iPhone (the simulator has a calendar, but
  the permission's real behaviour is what matters): allow; see the call in the phone's own
  Calendar app; book a second call and open the app; move a call; cancel a call; say "Don't
  allow" and see that the app takes it quietly; turn the switch off. On the iPhone: confirm
  that with "add only" an entry cannot be moved or removed by the app. If it can, the two
  "please remove it" sentences are dropped and the iPhone works like Android.

### What is not built in 2b, and why

- **Adding a call while the app is closed.** The app would have to be woken by a notification
  from outside, and the apps' notifications from outside are not switched on yet (code:
  `mobile/app.json`, `enableRemoteNotifications: false`).
- **The phone's own "new event" form.** The other simple way: the app opens the phone's form
  with the call filled in, and the person presses "Add" each time. It needs no permission on
  an iPhone (page, Apple: adding with that form needs no access), but nothing is ever added by
  itself, which is not what the founder read ("asks once for permission, then adds the call").
- **Finding old entries after the app was deleted and installed again.** The small file is
  gone then, and the app adds the coming calls afresh; a person who kept the old entries has
  them twice. Looking for them would mean reading the calendar.
- **Two phones.** Each phone adds to its own calendar. If both show the same iCloud or Google
  calendar, a call shows twice. The switch is per phone, so the person turns one off.

## What is mine, as against the founder's

The founder's: an "Add to calendar" button on the booking's page. And, decided on 17 December
2026 (decision 6 of the overview): the phone apps do not write into the phone's calendar; our
server is the only writer. (At first the founder had read "the phone apps add the call to the
phone's calendar after asking once", with "add only" on the iPhone.)

Mine: that the phone apps get the website's button, with the same three choices; the three
choices behind the button; a plain entry in place of an invitation for the button's file; no
button for a call a connected calendar holds; and every point of "2a as built", above all
the key in the file's address for the phone app and that the app hands the file to the
phone's own browser. In the record of 2b, which is not built: the
app's own question before the phone's; adding when the app is open; that emails carry no file
for calls booked while a phone adds them, and that this is a yes/no of its own; the two
"please remove it" sentences.
