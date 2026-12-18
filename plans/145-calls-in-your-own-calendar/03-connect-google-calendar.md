# Plan 145, part 3: Connect Google Calendar

**Status:** a plan only (17 December 2026). Website, helper and the phone apps' Account
screen, where connecting is offered too (decision 7 of the overview; not tried yet).
Built after part 2. (Part 2b, the phone adding calls, is not built: decision 6.) Its three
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

It still waits for the founder's steps in Google Cloud. This part also brings what parts 4 and
5 stand on: the two tables and the helper's calendar round. The marks (page), (code), (tried)
and (memory) are explained in the overview.

## What Maya and Tom see and do

Maya is a host. Her Creator Blvd address is not her Google address, and she wants every call
in her Google Calendar without thinking about it.

1. On the Account page there is a new part, **"Your calendar"**, with one button: **"Connect
   Google Calendar"**. Under it, one sentence: "Creator Blvd adds your booked calls to a
   calendar of its own in your Google Calendar. It cannot see anything else there."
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
   or `youtube-login.ts`). The page tells her: "You can also remove Creator Blvd in your
   Google account, under the apps that have access." (That would end sign-in with Google and
   YouTube too, which is hers to choose.) The other way, a Google project of its own for the
   calendar, is not taken: it would mean a second set of keys and a second check by Google.
9. **Google's rules for apps.** Google's "Limited Use" rules apply to permissions Google
   marks as sensitive or restricted (page). In short: use the data only for the feature the
   person sees; pass it to nobody; never for advertising; no person at Creator Blvd reads it
   (page). We read nothing from the calendar at all, so all four hold by the way it is built.
   The privacy page must say how the app "accesses, uses, stores, and/or shares Google user
   data" (page).

## What changes in the database

Two new tables.

- **Calendar connections:** one row for a person who connected. It holds which service
  ("google"), which calendar we write into, the locked key, when it was connected, and whether
  it still works and since when. The address of the outside account is not kept: the calendar
  permission alone does not hand it to us, and asking for it would mean one more permission.
- **Calendar entries:** one row for each call and person whose entry we wrote. It holds the
  entry's number at the outside service and the start we wrote, so the helper knows what to
  move and what to remove.

Both are removed when the person unlinks and when an account is wiped (code: beside the line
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
- **Connecting from inside the phone apps: not tried yet.** It is the goal (decision 7 of
  the overview), through the phone's browser sheet, and is tried on the day this part is
  built. If Google refuses it there, the website is the fallback.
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
7 of the overview.)
