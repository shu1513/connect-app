# Plan 145, part 3: Connect Google Calendar

**Status:** built on 17 December 2026 ("As built", below): website, helper and the phone
apps' Account screen, where connecting is offered too (decision 7 of the overview).
**Switched off:** nothing of it shows anywhere until `GOOGLE_CALENDAR=on` is set, or a person
is named in `GOOGLE_CALENDAR_TESTERS`. **Google itself has not been asked once:** the checks
ran against a stand-in for Google on the builder's computer, and Google's addresses were
written from memory. So before anybody real uses it, it is tried with a real Google account,
in a real browser and on a real phone ("What only a real Google account can show", below).
(Part 2b, the phone adding calls, is not built: decision 6.) Its three
questions were decided by the
founder on 17 December 2026 ("go with your recommendations"), and the second reviewer (GPT-6.3
Astra) chose the same on each, on its own. They are decisions 1, 2 and 5 of `00-overview.md`:

- **A calendar of our own, "Creator Blvd",** after one try on a real iPhone and a real Android
  phone that such a calendar shows there by itself. If it often stays out of sight without
  extra steps, the question comes back to the founder.
- **Build, try with a few named test people, and switch on for everybody only after Google's
  yes.** If Google Cloud shows that the narrow permission needs no check, it is switched on
  sooner.
- **A new draft of the privacy text, and the lawyer's look before Google is asked.**

It still waits for the founder's steps in Google Cloud ("What the founder does in Google
Cloud, and on Render", below). This part also brings what parts 4 and
5 stand on: the tables and the helper's calendar round. The marks (page), (code), (tried)
and (memory) are explained in the overview.

## What Maya and Tom see and do

Maya is a host. Her Creator Blvd address is not her Google address, and she wants every call
in her Google Calendar without thinking about it.

1. On the Account page there is a new part, **"Your calendar"**, with one button: **"Connect
   Google Calendar"**, and nothing under it. (The plan first had a sentence there: "Creator
   Blvd adds your booked calls to a calendar of its own in your Google Calendar. It cannot
   see anything else there." It is on no screen: the founder's rule of 17 December 2026 is
   that no screen carries a sentence that explains a rule unless a button cannot be
   understood without it. It went into the draft of the privacy text instead,
   `docs/legal/connect-google-calendar-proposed-wording.md`. The builder's choice, for that
   rule.)
2. Maya presses it. Google's own screen opens. She picks her Google account. Google asks
   whether Creator Blvd may "Make secondary Google calendars, and see, create, change, and
   delete events on them" (Google's words for this permission; page). She allows it.
3. She is back on the Account page: **"Connected to Google Calendar."** Beside it, small and
   grey: **"Unlink"**.
4. From now on each call appears in her Google Calendar when it is booked, in a calendar named
   "Creator Blvd" with its own colour. Of the calls she had booked already, those that never
   went out to her as an invitation by email are written too, within about a minute. A call
   whose invitation she already got by email is not written a second time; it stays with the
   email (rule 5 of the overview).
5. Tom moves a call with her to Thursday. The entry moves. Tom cancels another. That entry is
   gone. Maya pressed nothing. The emails about the move and the cancellation came as they do
   today; for Maya, connected, they carried no calendar file.

Tom can connect his own Google Calendar in the same way. His entries read "Call with Maya
Lopez (Creator Blvd)". Maya's and Tom's entries know nothing of each other.

**In the phone apps.** The Account screen shows "Connected to Google Calendar." and the small
grey "Unlink", which asks "Unlink Google Calendar?" first, as unlinking a social account does
(plan 137).

**Connecting happens inside the app too** (the founder, 17 December 2026; decision 7 of the
overview): someone who uses the phone app should not have to leave it, open the website and
sign in there to connect a calendar. So the goal is a "Connect Google Calendar" button on the
app's Account screen. It opens Google's own page in the phone's browser sheet, the way "Use
my TikTok photo" works today (code: `mobile/src/ui/photo-screen.tsx`: the server starts a try
and names the outside page, the app opens it with `WebBrowser.openBrowserAsync`, then asks
the server what the try came to). **Not tried yet for Google.** It is tried on the day this
part is built. If Google refuses its page from a browser sheet, connecting on the website is
the fallback, and the app then says so in one line. (Before decision 7 this part said:
"Connecting is done on the website; the app says so in one line", as connecting an Instagram
or YouTube account works today.)

## The rules

1. **Connecting a calendar is its own permission.** It has nothing to do with "Continue with
   Google". Someone who signs in with Google has not connected a calendar, and someone who
   signs in with a password can connect one. The Google account may be a different one from
   the sign-in's. (code: sign-in is set up in `src/lib/auth.ts` and asks Google for no
   calendar permission.)
2. **The narrowest permission that does the job** (decision 1 of the overview; the founder,
   17 December 2026). Google's page says to "choose
   the most narrowly focused scope possible". The two candidates, in Google's words (page):
   - `calendar.app.created`: "Make secondary Google calendars, and see, create, change, and
     delete events on them." We can touch only the calendar we made.
   - `calendar.events.owned`: "See, create, change, and delete events on Google calendars you
     own." We could see every event in the person's own calendars.
   Both are enough to add an event (page: "Events: insert"). The first is taken. Its
   condition is the try on real phones ("How it is checked"): if a calendar of our own often
   stays out of sight there without extra steps, the question comes back to the founder.
3. **Each person's entry is their own. No guests.** Maya's entry has no guest, so Google
   sends nobody an invitation and Tom's address is never in it.
4. **One connection for each person.** Connecting Outlook later replaces Google.
5. **While connected, no email about a newly booked call carries a calendar file for this
   person** (rule 5 of the overview). **A call
   stays with the way that first delivered it:** a call whose invitation was already written
   for this person by email keeps travelling by email, also after they connect. Its "moved"
   and "cancelled" emails carry the file, and the helper's round leaves it alone. Otherwise
   someone whose Gmail had already added three calls would get all three a second time. The
   server knows this from the email's row in the outbox. (Mine.)
6. **Deleting an entry in Google changes nothing.** If Maya removes an entry herself, the call
   stands. We do not put the entry back: she removed it on purpose.
7. **The key is kept locked.** What Google gives us to write later (a "refresh token": a
   lasting key for this one permission) is stored in a form that cannot be read without a
   secret that is not in the database.
8. **"Unlink" removes the coming entries and deletes our copy of the key. It does not hand
   the key back to Google.** The entries of coming calls are removed from her calendar and our
   copy of the key is deleted, so we can write nothing more. From then on her new calls travel
   in the email again. Why the key is not handed back: sign-in with Google and "Connect your
   YouTube" use the same Google keys as this would (code: `src/lib/auth.ts`; `youtubeSettings`
   in `src/lib/profiles/youtube.ts`), and Google's page says of handing a key back:
   "Revocation removes all OAuth 2.0 scopes previously granted to a project," "invalidating
   any issued access or refresh tokens for all clients registered under that project" (page).
   So it could take her sign-in's or her YouTube's permission away with it. "Connect your
   YouTube" hands nothing back either (code: no such request in `src/lib/profiles/youtube.ts`
   or `youtube-login.ts`). She can also remove Creator Blvd in her Google account, under the
   apps that have access. (That would end sign-in with Google and YouTube too, which is hers
   to choose.) **No screen says so:** the sentence the plan first had for the page ("You can
   also remove Creator Blvd in your Google account, under the apps that have access.") is in
   the draft of the privacy text instead, for the same rule of the founder's as the sentence
   under the button. The other way, a Google project of its own for the
   calendar, is not taken: it would mean a second set of keys and a second check by Google.
9. **Google's rules for apps.** Google's "Limited Use" rules apply to permissions Google
   marks as sensitive or restricted (page). In short: use the data only for the feature the
   person sees; pass it to nobody; never for advertising; no person at Creator Blvd reads it
   (page). We read nothing from the calendar at all, so all four hold by the way it is built.
   The privacy page must say how the app "accesses, uses, stores, and/or shares Google user
   data" (page).

## What changes in the database

Three new tables (the plan had two; the third is small and came with decision 7).

- **Calendar connections:** one row for a person who connected. It holds which service
  ("google"), which calendar we write into, the locked key, when it was connected, and whether
  it still works and since when. The address of the outside account is not kept: the calendar
  permission alone does not hand it to us, and asking for it would mean one more permission.
- **Calendar entries:** one row for each call and person whose entry we wrote. It holds the
  entry's number at the outside service and the start we wrote, so the helper knows what to
  move and what to remove, and when the service said the entry is there (empty while it was
  asked for and the answer is not known: "What the second reviewer found", below).
- **Tries at connecting from the phone app:** one row for each try started in the app. The
  phone's browser sheet has no sign-in of ours, so the try says who it is for. It holds the
  person, the fingerprint of the random value Google hands back (never the value), until when
  it counts (ten minutes), when somebody came back with it, and what it came to.

The first two are removed when the person unlinks, and all three when an account is wiped (code: beside the line
that removes a person's connected social accounts in `src/lib/profiles/wiping.ts`).

One new setting on the website and the helper: the secret that locks the keys. Lost, every
connection must be made again; nothing else is harmed.

## How the entries are written: the helper's calendar round

The booking code is not touched. The helper (`worker/closer.ts`) gets one more round of its
own, beside the one that sends emails, so a slow answer from Google never holds up a room or
money.

Each round, for every person with a working connection, it compares two lists: the person's
coming booked calls, and the entries we wrote.

- A call with no entry, and for which no invitation was written for this person by email
  (rule 5): the entry is made.
- An entry whose call has another start now: the entry is moved.
- An entry whose call was cancelled: the entry is removed.

That is all. It also means a person who connects today gets the calls booked earlier that
never went out as an invitation, and a round that failed is simply done again the next time.

## Which files change

New:

- `src/lib/calendar/connections.ts`: save a connection, unlink it, mark it as no longer
  working, lock and unlock the key.
- `src/lib/calendar/google.ts`: the few requests to Google, as plain web requests with no new
  package: swap the code Google sends back for the keys, get a fresh short key from the
  lasting one, make the "Creator Blvd" calendar, add, move and remove an entry. For the day of
  the build: each Google entry gets a number of our own made from the call and the person, so
  a request that is repeated after a lost answer cannot make a second entry.
- `src/lib/calendar/round.ts`: the comparison above. `src/lib/calendar/round-rules.ts` with
  its test: the plain rule (two lists in, what to do out).
- `src/app/api/calendar/google/start/route.ts` and `src/app/api/calendar/google/return/route.ts`:
  leaving for Google and coming back, built like "Connect your YouTube" (code:
  `src/app/api/social/youtube/return/route.ts`, with its once-only note in a cookie). Both are
  route handlers, as in part 2.
- `scripts/calendar-connect-check.ts`: the check script, with a stand-in for Google.

Changed:

- `src/db/schema.ts` and one migration.
- `worker/closer.ts`: the new round.
- `src/lib/calendar/way.ts` (part 1): a working connection comes first.
- `src/lib/booking/emails.ts`: Maya's short email after "Accept" (part 1) gets one more line
  for a host who can use the button: "Connect your calendar on your Account page and these
  emails stop." (The builder's line, not the founder's.)
- `src/app/account/page.tsx`, `src/app/account/actions.ts`, `src/lib/account/account-words.ts`:
  the part "Your calendar".
- `src/lib/call-page/gather.ts`: the call's page says "In your Google Calendar." in place of
  the button of part 2, and shows the button again whenever no entry was written for the call
  and the connection is not working.
- `src/lib/app-door/account.ts`, `src/lib/app-door/types.ts`, a step for "Unlink" under
  `src/app/api/app/account/`, and `mobile/src/app/(tabs)/account.tsx`.
- `src/lib/profiles/wiping.ts`: the two tables are emptied for a wiped account.

Two details for the build, from Google's page on signing in from a web server (page): the
lasting key is only given when the request says the app works while the person is away
(`access_type=offline`), and to be sure of getting one the request asks Google to show its
screen again (`prompt=consent`).

## When a call is moved or cancelled

The round does it, usually within a minute. The emails about a move or a cancellation are
unchanged: they go out as they do today (code: `tellMoved` in `src/lib/booking/move-call.ts`;
the cancellation emails in `src/lib/booking/emails.ts`). For a connected person they carry no
calendar file, except for a call that stays with the email (rule 5). If Google cannot be
reached, the round tries again; the call itself is never held up by its calendar entry.

## When the connection stops working

Maya can take the permission away in her Google account, and Google can end a key (page: a
key works "until the user revokes access or the refresh token expires"). When Google refuses
the key, the connection is marked as no longer working. From that moment:

- (the same holds when our calendar itself is gone at Google: the person removed it on
  purpose, so the connection is marked as no longer working, and no new calendar is made
  behind her back. The builder's choice.)
- emails written after the connection was marked carry the calendar file again (part 1);
- **a call in between is not lost, but it needs her.** A booking email can be written without
  a file because she was connected, and only then does the helper find the key refused. No
  email delivers that call. So a call's page shows "Add to calendar" again whenever no entry
  was written for it and the connection is not working. She presses it, or connects again,
  and the round writes the entry;
- the Account page says "Your Google Calendar is no longer connected." with "Connect again";
- **no email is sent about it.** (Mine. A new email would need the founder's yes.)

## Google's check of the app, and what comes before it

- An app that is still in "Testing" at Google can be used by at most 100 people whose Google
  addresses we list, and what each allowed "will expire seven days from the time of consent"
  (page). Good enough to try the feature for real; not to run it.
- An app that is public but not checked shows "an 'unverified app' screen" first, and Google
  lets only 100 new people past it in total (page).
- For the check Google asks for a video of the whole step, a written reason, a home page and
  a privacy page on our own domain, and proof that the domain is ours (page). Google's own
  estimate is 10 working days and "not guaranteed" (page).
- **Not found out:** whether Google marks `calendar.app.created` as sensitive at all. If it
  does not, no check is needed for it and none of the limits above apply. This shows in Google
  Cloud at the moment the permission is added, which is the founder's step 2.

So the order is (decisions 2 and 5 of the overview; the founder, 17 December 2026): build; try
with the founder and a few named people while the app is in "Testing"; the new draft of the
privacy page and the lawyer's look at it; ask Google; switch on for everybody after Google's
yes (`GOOGLE_CALENDAR=on`, the way "Connect your YouTube" has its own switch). If Google Cloud
shows that the narrow permission needs no check, "ask Google" falls away and it is switched on
sooner.

## How it is checked

- `npm run typecheck`, `npm run lint`, `npm test` (the round's rule; locking and unlocking a
  key).
- `scripts/calendar-connect-check.ts`, with a stand-in for Google that writes down what it was
  asked: a booked call makes one entry; a second round makes no second one; a move moves it; a
  cancellation removes it; a waiting request and a "call now" make none; a call whose
  invitation was already written by email gets no entry, and its "moved" email still carries
  the file; the entry has no guest and no address of the other person; a refused key marks
  the connection, the next email carries a file again, and a call booked in between shows the
  button; "Unlink" removes the coming entries and our copy of the key and asks Google to
  cancel nothing; a wiped account leaves nothing in either table.
- `scripts/accounts-check.ts` and `scripts/app-account-check.ts` for the Account page and the
  apps' answer.
- By hand, with a real Google account while the app is in "Testing": connect; book, move and
  cancel a call and watch the calendar on the web; **look at the same calendar on a real
  iPhone (Apple's Calendar app with the Google account, and Google's own app) and on the
  Android test phone, to see that a calendar we made shows there by itself** (this is the try
  decision 1 stands on; if the calendar often stays out of sight without extra steps, the
  question comes back to the founder before anything is switched on); delete an entry in
  Google and see that the call stands; take the permission away in the Google account and see
  the Account page and the next email; unlink.

## What is not built, and why

- **Reading her calendar, showing her free times from it, two-way sync:** not wanted.
- **Guests on an entry:** it would show an address (rule 1 of the overview).
- **Connecting from inside the phone apps is built, and not tried on a real phone.** It goes
  through the phone's browser sheet (decision 7 of the overview). Whether Google shows its
  screen there can only be seen with a real Google account on a real phone. If Google
  refuses it there, the website is the fallback, and the app would then need one line that
  says so, which is not built.
- **A way to make the line "Your Google Calendar is no longer connected." go away without
  connecting again.** It stays until she connects again. (The step "Unlink" would clear it,
  and the server takes it in that state too; no screen offers it there, because the founder
  named what that state shows: the line and "Connect again".)
- **Pressing "Unlink" on the website is not asked first.** As beside a connected social
  account, the website's small grey "Unlink" acts at once; the phone app asks "Unlink Google
  Calendar?" first (plan 137 is built that way).
- **Reusing the earlier calendar when a person connects again.** Each connecting makes a
  fresh calendar named "Creator Blvd". The earlier one stays in her Google Calendar with
  the entries of her past calls, until she removes it there.
- **An email when the connection breaks:** not without the founder's yes.
- **Several Google accounts, or choosing among her calendars:** one calendar, ours.
- **An alarm in the entry:** the person's calendar decides; Creator Blvd reminds by itself.
- **Until Google's check is through, it is switched off for everybody but the test people**
  (decision 2 of the overview).
- **The wider permission, which writes into the person's main calendar:** not chosen (decision
  1 of the overview).
- **Handing the key back to Google at "Unlink", and a Google project of its own for the
  calendar** (rule 8).
- **Knowing what a phone already added.** No longer a case: the phone apps add nothing to a
  phone's calendar (part 2b is not built; decision 6 of the overview).
- **Showing which Google account is connected.** We do not keep its address.

## What is mine, as against the founder's

The founder's: "Connect Google Calendar", like Calendly; we write, move and remove the entry
ourselves so it is always right. Also the founder's, decided on 17 December 2026 on my
recommendation, each chosen by the second reviewer too, on its own: the narrow permission and
a calendar of our own, after the try on real phones; build, try with a few named test people,
and switch on for everybody only after Google's yes; a new draft of the privacy text, and the
lawyer's look before Google is asked.

Mine: the helper's round in
place of hooks in the booking code; not keeping the outside account's address; one connection
for each person; that a call already sent by email stays with the email; that a deleted entry
is not put back; what "Unlink" does, and that it hands no key back; no email when a
connection breaks, and the button back on a call that got no entry; the words on the pages;
that connecting from inside the app goes through the phone's browser sheet, with the website
as the fallback. (That connecting is offered inside the app at all is the founder's: decision
7 of the overview.) And everything under "The points left for the day of the build" in "As
built".

## As built (17 December 2026)

Everything in "Which files change" is built as the rules above say. The founder's rules for
the build were: no over-engineering; once connected a person presses nothing; no explaining
text on screens; a host never sees a customer's email address and the other way round; a
calendar answer never changes a booking or money; nothing is read from a calendar; every
feature is in the phone apps too; no new email; no new package.

### What a person sees

- **The Account page, website and phone app.** A part "Your calendar". Not connected: the
  button "Connect Google Calendar" and nothing under it. Connected: the line "Connected to
  Google Calendar." with the small grey "Unlink" (the app asks "Unlink Google Calendar?"
  first). When Google no longer takes the key: "Your Google Calendar is no longer
  connected." with "Connect again". A person for whom connecting is not open, and who has no
  connection, sees no such part at all. A paused account is offered no connecting, and can
  still unlink.
- **A call's page, website and phone app.** For a person whose connection works: no "Add to
  calendar" button; once the round has written the entry, the line "In your Google
  Calendar." stands in the button's place. For a person whose connection no longer works:
  the button again on a call that got no entry. For a person with no connection: the button
  as before.
- **The host's short email after "Accept"** gets one more line while connecting is open for
  her: "Connect your calendar on your Account page and these emails stop."

### The points left for the day of the build, and what was done (the builder's choices)

1. **Google's addresses and answers are from memory,** not read on Google's pages on the day
   of the build (the builder had no web access). They are in `src/lib/calendar/google.ts`
   and nowhere else:
   - Google's screen: `https://accounts.google.com/o/oauth2/v2/auth`, with our key, the
     return address, `response_type=code`, the one permission
     `https://www.googleapis.com/auth/calendar.app.created`, `access_type=offline`,
     `prompt=consent` and our value. Nothing a person allowed us before is asked for along
     with it.
   - The keys: `POST https://oauth2.googleapis.com/token`, with form fields. A lasting key
     that Google no longer takes is answered with status 400 and `"error": "invalid_grant"`:
     that answer, and only that, marks the connection as no longer working. Every other
     failure means "try again next round".
   - Our calendar: `POST https://www.googleapis.com/calendar/v3/calendars` with
     `{ "summary": "Creator Blvd" }` (the app's name, `APP_NAME`).
   - An entry: `POST .../calendars/<calendar>/events` with `id`, `summary`, `description`,
     `location`, `start` and `end` (moments in world time). Moving: `PATCH .../events/<id>`
     with the new start and end. Removing: `DELETE .../events/<id>`.
2. **The entry's own number.** Google lets the sender choose an entry's number (from memory:
   5 to 1024 characters, the letters a to v and digits). Ours is the fingerprint of the call
   and the person, written in the digits 0 to 9 and the letters a to f. A request that is
   repeated after a lost answer cannot make a second entry: Google refuses a number it has
   (409). The entry is then set to the time the call has now, because the call may have
   been moved since the first request (read on Google's own page on 17 December 2026: the
   number's rule is as written here, and so is the permission's name).
3. **An entry the person deleted is not put back** (rule 6). Our row for it stays, which is
   what keeps the round from writing it again. When that call is moved, Google is asked once
   to move the entry, says it is gone (404 or 410), and the new start is written down so the
   round does not ask again.
4. **Our calendar gone at Google** (404 when an entry is added): the connection is marked as
   no longer working, as for a refused key.
5. **The switch, and the named test people.** `GOOGLE_CALENDAR=on` opens connecting for
   everybody. While it is off, `GOOGLE_CALENDAR_TESTERS` (Creator Blvd account email
   addresses, separated by commas) opens it for the few named test people of decision 2.
   One small function answers "is connecting open for this person"
   (`calendarConnectOpenFor`), and everything asks it: the Account page, the app's answer,
   the address that starts connecting, the app's step that starts it, and the line in the
   host's email. With neither set, nothing of this part shows anywhere and the round asks
   Google nothing.
6. **A person who is connected is served whatever the switch says.** The helper's round
   asks only for the Google keys and the secret, not for the switch, so switching off never
   strands entries in anybody's calendar. No reason against this was found.
7. **The secret that locks the keys:** one new setting, `CALENDAR_KEY_SECRET`, read by the
   website and the helper. Nothing in the repository locked anything this way before, so
   there is one small file, `src/lib/calendar/key-lock.ts`: AES-256-GCM from `node:crypto`,
   a fresh random start value for each key, and the three parts (start value, mark, locked
   key) together in one text column. A secret shorter than 32 characters counts as none.
   Without the secret, connecting is offered to nobody and the round does nothing. With
   another secret than the one a key was locked with, the round asks Google nothing and
   marks nothing: with the right secret back, everything works as before. No key is ever
   logged, locked or not.
8. **Leaving for Google and coming back, on the website,** like "Connect your YouTube": the
   button is a plain form to `/api/calendar/google/start`, which takes a press only from
   our own page, keeps a signed note of who started in a cookie (for ten minutes, sent only
   to this part's two addresses) and sends the person to Google. The return address,
   `/api/calendar/google/return`, is fixed, removes the cookie first so a return counts
   once, asks for the website's sign-in, and connects only when the note, the value and the
   signed-in person all fit. It is on the list in `next.config.ts` that keeps addresses with
   a one-time code out of the development log.
9. **From the phone app** (decision 7), built like "Use my TikTok photo":
   - The app, signed in, asks the server to start
     (`POST /api/app/account/google-calendar/start`). The server writes the try down and
     answers with Google's own page and the try's id. The app opens only a page on
     `https://accounts.google.com`, in the phone's browser sheet
     (`WebBrowser.openBrowserAsync`).
   - Google sends the browser sheet back to the same return address. That browser has no
     sign-in of ours, so no cookie is read and nobody has to be signed in: the value Google
     hands back is looked up by its fingerprint, and **the try says who it is for**. Only the
     first return of a try that has not run out (ten minutes) counts. The sheet ends on a
     fixed page, `/calendar/done`, which says nothing about the result and has a link back
     into the app's Account screen.
   - **How the app learns the result:** back in the app (an iPhone: when the sheet closes;
     an Android phone: when the app is in front again), it asks
     `POST /api/app/account/google-calendar/done` with the try's id, and reads its Account
     screen again. Connected, nothing is said: the screen's own line reads "Connected to
     Google Calendar." Otherwise one sentence: "You did not connect Google Calendar. Nothing
     was changed." (she said no at Google, or closed Google's page) or "Google Calendar was
     not connected. Nothing was changed. Please try again." While the server is still asking
     Google, the app asks again every 3 seconds, for a minute at most. If the phone opens
     nothing: "Google's page could not be opened on this phone. Nothing was changed. Please
     try again."
   - A try is only ever asked about by the person who started it. Asking about a try nobody
     came back for ends it, so a return that came later would connect nothing.
   - **What a passed-on link can do, and cannot.** The value is handed only to the signed-in
     app that started the try. If that person passes Google's page on to somebody else, and
     that somebody allows it with their own Google account, the starter's calls are written
     into the other person's calendar: the starter gives away their own call times and the
     names of the people they have calls with, and the other person had to press "Allow" on
     Google's screen for it. The other way round (somebody else's calls in the starter's
     calendar) is not possible without the value. This is in the lawyer's file, section 91.
10. **The round** (`src/lib/calendar/round.ts`, in a loop of its own in the helper, about
    twice a minute). For each person with a working connection, one question to the
    database; Google is asked nothing for a person with nothing to do; a fresh short key is
    fetched only when there is something to write; each request has a time limit of 8
    seconds; one person's failure never stops the others, and the first failure for a person
    leaves the rest of their work for the next round. It looks at coming calls and their
    entries, and at entries whose call was cancelled. The plain rule is `round-rules.ts`.
11. **The files in emails** (`way.ts`, rule 5). The person's switch "Email me calendar
    invitations for my calls" still rules every file. Connected: a newly booked call's email
    carries no file, a connected host gets no short email after "Accept", and the one who
    cancels a call that is in their connected calendar gets no short email. A call whose
    invitation already went by email keeps its "moved" and "cancelled" files. Once a
    connection is marked as no longer working, emails carry files again.
12. **"Unlink"** asks Google for one short key and removes the entries of the calls that
    have not started, all at once, each request with its time limit; then our rows and our
    copy of the key are deleted, whether or not Google answered. Nothing is handed back to
    Google. A paused person can unlink.
13. **Connecting again.** Each connecting makes a fresh calendar. If the person had a
    connection before (one Google stopped taking, say), its coming entries are removed at
    Google with the new short key, as "Unlink" would, so that no call shows twice; our rows
    of the earlier calendar are deleted; and the round writes the coming calls into the new
    calendar, except those that went by email meanwhile.
14. **A call's page while the round has not run yet.** For a person whose connection works,
    a newly booked call shows neither the button nor the line for up to about half a minute.
    The button is not shown there on purpose: a press would add the call a second time.
15. **Where the round's settings group lives.** `render.yaml` now asks Render to make
    `CALENDAR_KEY_SECRET` by itself, in the settings group the website and the helper share,
    as it does for the other secrets of ours. (That Render makes a value for a setting added
    to a group that already exists is from memory: step 5 below says what to look at.)
16. **Only for a check script:** `GOOGLE_CALENDAR_STAND_IN` points the code at a small server
    on the same computer that stands in for Google. It is taken only for an address of that
    very computer and a database whose name ends in "_check". Set to anything else, the whole
    feature is off, so a key is never sent to an address typed by mistake.

### What the founder does in Google Cloud, and on Render

No click-by-click guide: these are written from the code, not from Google's or Render's
pages, and somebody with a browser writes the exact clicks later.

1. **Settle the Google project** the app's Google keys belong to (step 1 of the overview's
   list for part 3). The calendar uses the same two keys as "Continue with Google"
   (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`), so it must be the same project.
2. **In that project, switch on the service "Google Calendar API".**
3. **Add the permission** `https://www.googleapis.com/auth/calendar.app.created` on the
   consent screen. Google's words for it: "Make secondary Google calendars, and see, create,
   change, and delete events on them." **Look at how Google Cloud marks it** (sensitive or
   not): if it needs no check, Google need not be asked and connecting can be switched on
   sooner (decision 2).
4. **Add the return address** to the list of allowed return addresses of the Google keys,
   exactly as written:
   - for the live site: `https://creatorblvd.com/api/calendar/google/return`
   - for a try on one's own computer: `http://localhost:3000/api/calendar/google/return`
     (the port is the one the local website runs on).
   And, while the project is in "Testing", add the test people by their **Google** addresses.
5. **On Render, in the settings group "creatorblvd-settings"** (the website and the helper
   share it):
   - `CALENDAR_KEY_SECRET`: the secret that locks the stored keys. `render.yaml` asks Render
     to make it by itself at the next sync. Look that it is there, and at least 32
     characters long. If it is not, type in a long random value. **Never change it once
     somebody has connected:** every connection would have to be made again.
   - `GOOGLE_CALENDAR_TESTERS`: the **Creator Blvd** account email addresses of the test
     people, separated by commas (not their Google addresses: the two can differ).
   - `GOOGLE_CALENDAR`: left out for now. Set to `on` after Google's yes (or sooner, if
     step 3 shows that no check is needed).
   - `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are there already.
6. **Deploy the website first, then the helper,** as with plan 131: only the website's step
   brings the database up to date (three new tables, migration 0133).
7. **Try it for real** with the test people ("By hand" under "How it is checked", above),
   and above all the try decision 1 stands on: that the calendar we made shows by itself on
   a real iPhone and a real Android phone.
8. **The privacy text and Google's check:** the draft is
   `docs/legal/connect-google-calendar-proposed-wording.md`; the lawyer's points are in
   `docs/for-the-lawyer.md`, section 91. After the lawyer's look, the founder asks Google
   (step 3 of the overview's list), unless step 3 above showed that no check is needed.

### How it was checked on the day

No real Google key was used and no email left. Google was a small server on the builder's
computer that writes down what it was asked.

- `npm run typecheck`, `npm run lint`, `npm test` in the top folder; in `mobile/`:
  `npm run typecheck`, `npm run lint`, `npm test` and `CI=1 npx expo export --platform
  android`. New unit tests: the round's rule, locking and unlocking a key, the words, the
  app's check of the answer and of Google's page.
- `scripts/calendar-connect-check.ts`: every line of "How it is checked" above, and: with
  the switch off and no named test person nothing is open and the round asks Google
  nothing; a named test person can connect while the switch is off; without the secret
  nothing is offered and the round does nothing; the try from the phone app connects
  without the website's sign-in and cannot be used by another person, a second time or
  after ten minutes; the lasting key in the database cannot be read without the secret.
  With `--app`, the same through a running website: the Account page, the app's answer, the
  start and return addresses, the app's three steps, and the call's page on the website and
  in the app.
- New lines in `scripts/accounts-check.ts` (the Account page and the two addresses for
  someone connecting is not open for), `scripts/app-account-check.ts` (the app's answer and
  its three steps) and `scripts/booking-check.ts` (part 1b: which emails carry a file,
  rule 5).

The counts are in `docs/module-record.md`, "Plan 145, part 3".

### What the second reviewer found, and what was done (17 December 2026)

A second reviewer (another model, reading only) found six points. None was about who can
reach whose calendar, and none about a key getting out. Five were fixed; one was left on
purpose.

1. **A person who unlinks while the helper's round is under way** could get one more entry
   written into her calendar afterwards, which then stayed. Fixed: before Google is asked
   to add an entry, the round looks again whether the connection still stands (and holds
   it for that moment); and when our own row is gone once Google has answered, the entry
   that was just written is taken out again.
2. **An answer from Google that gets lost, and the call is cancelled before the next
   round:** the entry stayed in the calendar for ever, because nothing of ours remembered
   it. Fixed: our own row is now written BEFORE Google is asked, marked "asked, not known",
   and marked "written" only on Google's yes (one new column, the moment of that yes). A
   row that is not known is asked for again, or its entry is removed if the call was
   cancelled. The call's page says "In your Google Calendar." only for a row that is
   marked written.
3. **An answer that gets lost, and the call is moved before the next round:** Google kept
   the old time while we wrote down the new one. Fixed: when Google says it has the entry
   already, the entry is set to the call's time as it is now.
4. **Left on purpose.** A call that was written into her Google Calendar; then she takes
   our permission away at Google; then the call is moved. The email about the move carries
   a calendar file (her switch for those is on), so she can have the new time from the
   email and the old one still in Google's calendar. We cannot touch the old entry any
   more: Google no longer takes our key. Sending no file would leave her with only the
   wrong time, so the file is sent. (Rule 5, "no call shows twice", gives way here to
   "she has the right time".)
5. **An entry Google refuses to change or remove** was asked about again every round, for
   ever, and held up the person's other entries. Fixed: a refusal of one entry is passed
   over and the round goes on to her next entry; only when Google cannot be asked at all
   does the rest wait for the next round. A cancelled call's entry is no longer asked
   about once a day has passed since the call's time.
6. **On an iPhone, any link into the app closed Google's page.** Fixed: only the link of
   the page Google's sign-in ends on does.

`scripts/calendar-connect-check.ts` has seven new lines for points 1, 2, 3 and 5: its
stand-in for Google can now lose an answer, refuse a removal, and be interrupted in the
middle of a request.

### What only a real Google account, a real browser or a real phone can show

- Whether each of Google's addresses, fields and answers is as written from memory: the
  screen, the swap of the code, the fresh short key, the answer to a refused key, making the
  calendar, adding, moving and removing an entry, the answer to a number Google already has,
  and the answer to a move or a removal of an entry the person deleted.
- Whether Google accepts an entry's number of 64 characters in the digits and the letters
  a to f.
- Google's own screen: its words for the permission, and what it shows while the app is in
  "Testing" or not yet checked.
- **Whether the calendar we made shows by itself** in Google Calendar on the web, in Apple's
  Calendar app and Google's own app on an iPhone, and on an Android phone (the try
  decision 1 stands on).
- **Whether Google shows its screen in a phone's browser sheet** (decision 7), on an iPhone
  and on Android; whether the link on the page the sheet ends on brings the person back
  into the app's Account screen and closes the sheet on an iPhone; and whether an Android
  phone, coming back, asks about the try at the right moment. The app's part was typechecked,
  linted, unit-tested and exported, and never run on a phone.
- The cookie of the website's way in a real browser: it is marked "secure", which browsers
  take from `http://localhost` (Safari, from memory, does not).
- How long Google's answers really take, against the 8 seconds each request is given.
- Whether Render makes `CALENDAR_KEY_SECRET` by itself at the next sync.
