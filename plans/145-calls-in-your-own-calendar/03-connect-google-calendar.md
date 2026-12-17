# Plan 145, part 3: Connect Google Calendar

**Status:** a plan only (17 December 2026). Website, helper and a little in the phone apps.
Waits for the founder's answers to questions 5, 6 and 9 of `00-overview.md`, and for the
founder's steps in Google Cloud. This part also brings what parts 4 and 5 stand on: the two
tables and the helper's calendar round. The marks (page), (code), (tried) and (memory) are
explained in the overview.

## What Maya and Tom see and do

Maya is a host. Her Creator Blvd address is not her Google address, and she wants every call
in her Google Calendar without thinking about it.

1. On the Account page there is a new part, **"Your calendar"**, with one button: **"Connect
   Google Calendar"**. Under it, one sentence: "Creator Blvd adds your booked calls to a
   calendar of its own in your Google Calendar. It cannot see anything else there."
2. Maya presses it. Google's own screen opens. She picks her Google account. Google asks
   whether Creator Blvd may "Make secondary Google calendars, and see, create, change, and
   delete events on them" (Google's words for this permission; page). She allows it.
3. She is back on the Account page: **"Connected to Google Calendar (maya@gmail.com)."** Beside
   it, small and grey: **"Unlink"**.
4. Within about a minute, every call she has booked already is in her Google Calendar, in a
   calendar named "Creator Blvd" with its own colour. Each new call appears when it is booked.
5. Tom moves a call with her to Thursday. The entry moves. Tom cancels another. That entry is
   gone. Maya pressed nothing and got no email for either.

Tom can connect his own Google Calendar in the same way. His entries read "Call with Maya
Lopez (Creator Blvd)". Maya's and Tom's entries know nothing of each other.

**In the phone apps.** The Account screen shows "Connected to Google Calendar
(maya@gmail.com)" and the small grey "Unlink", which asks "Unlink Google Calendar?" first, as
unlinking a social account does (plan 137). Connecting is done on the website; the app says
so in one line. That is how connecting an Instagram or YouTube account works today, because
signing in at an outside company from inside the apps waits for the apps' own identities at
Apple and Google (plan 45, part 20).

## The rules

1. **Connecting a calendar is its own permission.** It has nothing to do with "Continue with
   Google". Someone who signs in with Google has not connected a calendar, and someone who
   signs in with a password can connect one. The Google account may be a different one from
   the sign-in's. (code: sign-in is set up in `src/lib/auth.ts` and asks Google for no
   calendar permission.)
2. **The narrowest permission that does the job** (question 5). Google's page says to "choose
   the most narrowly focused scope possible". The two candidates, in Google's words (page):
   - `calendar.app.created`: "Make secondary Google calendars, and see, create, change, and
     delete events on them." We can touch only the calendar we made.
   - `calendar.events.owned`: "See, create, change, and delete events on Google calendars you
     own." We could see every event in the person's own calendars.
   Both are enough to add an event (page: "Events: insert"). The plan takes the first.
3. **Each person's entry is their own. No guests.** Maya's entry has no guest, so Google
   sends nobody an invitation and Tom's address is never in it.
4. **One connection for each person.** Connecting Outlook later replaces Google.
5. **While connected, no email carries a calendar file for this person,** and the phone app
   does not add their calls (rule 5 of the overview).
6. **Deleting an entry in Google changes nothing.** If Maya removes an entry herself, the call
   stands. We do not put the entry back: she removed it on purpose.
7. **The key is kept locked.** What Google gives us to write later (a "refresh token": a
   lasting key for this one permission) is stored in a form that cannot be read without a
   secret that is not in the database.
8. **"Unlink" takes everything back.** The entries of coming calls are removed from her
   calendar, the key is handed back to Google to be cancelled, and our copy is deleted. From
   then on her calls travel in the email again.
9. **Google's rules for apps.** Google's "Limited Use" rules apply to permissions Google
   marks as sensitive or restricted (page). In short: use the data only for the feature the
   person sees; pass it to nobody; never for advertising; no person at Creator Blvd reads it
   (page). We read nothing from the calendar at all, so all four hold by the way it is built.
   The privacy page must say how the app "accesses, uses, stores, and/or shares Google user
   data" (page).

## What changes in the database

Two new tables.

- **Calendar connections:** one row for a person who connected. It holds which service
  ("google"), the address of the outside account (shown on the Account page, so she knows
  which Google account it is), which calendar we write into, the locked key, when it was
  connected, and whether it still works.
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

- A call with no entry: the entry is made.
- An entry whose call has another start now: the entry is moved.
- An entry whose call was cancelled: the entry is removed.

That is all. It also means a person who connects today gets the calls they booked last week,
and a round that failed is simply done again the next time.

## Which files change

New:

- `src/lib/calendar/connections.ts`: save a connection, unlink it, mark it as no longer
  working, lock and unlock the key.
- `src/lib/calendar/google.ts`: the few requests to Google, as plain web requests with no new
  package: swap the code Google sends back for the keys, get a fresh short key from the
  lasting one, make the "Creator Blvd" calendar, add, move and remove an entry, hand the key
  back.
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
- `src/app/account/page.tsx`, `src/app/account/actions.ts`, `src/lib/account/account-words.ts`:
  the part "Your calendar".
- `src/lib/call-page/gather.ts`: the call's page says "In your Google Calendar." in place of
  the button of part 2.
- `src/lib/app-door/account.ts`, `src/lib/app-door/types.ts`, a step for "Unlink" under
  `src/app/api/app/account/`, and `mobile/src/app/(tabs)/account.tsx`.
- `src/lib/profiles/wiping.ts`: the two tables are emptied for a wiped account.

Two details for the build, from Google's page on signing in from a web server (page): the
lasting key is only given when the request says the app works while the person is away
(`access_type=offline`), and to be sure of getting one the request asks Google to show its
screen again (`prompt=consent`).

## When a call is moved or cancelled

The round does it, usually within a minute. Nothing is emailed for it. If Google cannot be
reached, the round tries again; the call itself is never held up by its calendar entry.

## When the connection stops working

Maya can take the permission away in her Google account, and Google can end a key (page: a
key works "until the user revokes access or the refresh token expires"). When Google refuses
the key, the connection is marked as no longer working. From that moment:

- her calls travel in the email again (part 1), so nothing is lost;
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

So the order is: build; try with the founder and a few named people while the app is in
"Testing"; the lawyer's look at the privacy page; ask Google; switch on for everybody
(`GOOGLE_CALENDAR=on`, the way "Connect your YouTube" has its own switch).

## How it is checked

- `npm run typecheck`, `npm run lint`, `npm test` (the round's rule; locking and unlocking a
  key).
- `scripts/calendar-connect-check.ts`, with a stand-in for Google that writes down what it was
  asked: a booked call makes one entry; a second round makes no second one; a move moves it; a
  cancellation removes it; a waiting request and a "call now" make none; the entry has no
  guest and no address of the other person; a refused key marks the connection and the next
  email carries a file again; "Unlink" removes the coming entries and the key; a wiped account
  leaves nothing in either table.
- `scripts/accounts-check.ts` and `scripts/app-account-check.ts` for the Account page and the
  apps' answer.
- By hand, with a real Google account while the app is in "Testing": connect; book, move and
  cancel a call and watch the calendar on the web; **look at the same calendar on a real
  iPhone (Apple's Calendar app with the Google account, and Google's own app) and on the
  Android test phone, to see that a calendar we made shows there by itself** (this decides
  question 5); delete an entry in Google and see that the call stands; take the permission
  away in the Google account and see the Account page and the next email; unlink.

## What is not built, and why

- **Reading her calendar, showing her free times from it, two-way sync:** not wanted.
- **Guests on an entry:** it would show an address (rule 1 of the overview).
- **Connecting from inside the phone apps:** waits for the apps' identities, as every outside
  sign-in from the apps does.
- **An email when the connection breaks:** not without the founder's yes.
- **Several Google accounts, or choosing among her calendars:** one calendar, ours.
- **An alarm in the entry:** the person's calendar decides; Creator Blvd reminds by itself.
- **Until Google's check is through, it is switched off for everybody but the test people**
  (question 6).

## What is mine, as against the founder's

The founder's: "Connect Google Calendar", like Calendly; we write, move and remove the entry
ourselves so it is always right.

Mine: the narrow permission and a calendar of our own (question 5 asks); the helper's round in
place of hooks in the booking code; keeping the outside account's address to show it; one
connection for each person; that a deleted entry is not put back; what "Unlink" does; no email
when a connection breaks; the words on the pages; connecting on the website only.
