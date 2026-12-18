# Plan 145, part 2: "Add to calendar" on the website, and in the phone apps

**Status:** a plan only (17 December 2026). **Part 2 is now 2a alone:** the "Add to calendar"
button on a call's page, on the website and in the phone apps. It needs part 1's file writer
(built), waits for no answer, and is built next. **2b, the phone apps adding calls to the
phone's calendar, is not built.** The founder decided on 17 December 2026 that our server is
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
permission. The details are for the day 2a is built: how the file reaches the phone from
inside the app (the app's sign-in is not a browser's), and what an Android phone does with
such a file.

For a call that a connected calendar holds (parts 3 to 5) the button is not shown. In its
place the page says "In your Google Calendar." once the entry is written. The button shows
again whenever no entry was written for the call and the connection is not working (part 3).

### The rules of 2a

1. **The button is on a booked call that has not started and is not cancelled.** Not on a
   request that waits, and not on a "call now".
2. **The file is the person's own,** as in part 1: no address of the other person, nothing
   about money.
3. **The button's file is a plain entry, not an invitation.** It has no sender and no guest.
   An invitation opened by hand showed in Apple's Calendar as "from an unknown contact"
   (tried); a plain entry should not. It keeps the call's own number, so a calendar that
   already has the call from part 1's email does not add it twice. (That a plain file behaves
   so in Apple's Calendar, in Outlook and in Google's "Import" is not tried yet; it is in the
   list below.)
4. **The two links send the call's title, time and web address to Google or Microsoft through
   the person's own browser,** when they press. Nothing is sent by our server. (That Google
   Calendar and Outlook each have a web address that opens "new event" filled in is from
   memory. If one of them does not work on the day of the build, that choice is left out and
   the file serves.)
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
- **Cancelled:** the button is gone. The entry stays until Tom removes it.

This is why the button is the weakest of the ways, and why the call's page does not promise
more than "Add to calendar".

### How 2a is checked

- `npm run typecheck`, `npm run lint`, `npm test`.
- `scripts/booking-check.ts` gets lines for the file's address: the customer and the host each
  get their own file; a third person and a signed-out visitor get nothing; a waiting request
  and a cancelled call have no file.
- A browser check on the test site (as `scripts/home-browser-check.ts` does it): the button
  shows on a booked call and not on a cancelled one.
- By hand: the file opened in Apple's Calendar on a Mac and on an iPhone (Safari), imported
  into Google Calendar, and opened in Outlook; then the same after a move. The two links
  opened while signed in at Google and at Outlook.com. On an Android phone in Chrome: what the
  file choice does there.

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
button for a call a connected calendar holds. In the record of 2b, which is not built: the
app's own question before the phone's; adding when the app is open; that emails carry no file
for calls booked while a phone adds them, and that this is a yes/no of its own; the two
"please remove it" sentences.
