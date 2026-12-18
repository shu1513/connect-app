# Plan 145, part 4: Connect Outlook (Microsoft)

**Status:** a plan only (17 December 2026). Stands on part 3: the same two tables, the same
round in the helper, the same part of the Account page. Its question was decided by the
founder on 17 December 2026 ("go with your recommendations"), and the second reviewer (GPT-6.3
Astra) chose the same on its own. It is decision 3 of `00-overview.md`: **private accounts
first; a work account may be refused, and the page says so; Microsoft's publisher verification
when there is a company.** It still waits for the founder's steps at Microsoft. The marks
(page), (code), (tried) and (memory) are explained in the overview.

## Why this part matters more than its place in the list suggests

For Outlook and Hotmail people the invitation by email (part 1) cannot be relied on today,
because Outlook puts our emails into Junk (tried; where that stands is in the overview,
"Which way works for whom"). "Connect Outlook" does not go through
anybody's inbox, so it works whatever Outlook thinks of our emails.

## What Maya and Tom see and do

Tom's address is at Hotmail.

1. On the Account page, in "Your calendar", there is a second button: **"Connect Outlook"**.
   Under it: "Creator Blvd adds your booked calls to your Outlook calendar. It does not look
   at anything else there."
2. Tom presses it. Microsoft's own screen opens. He signs in and is asked whether Creator Blvd
   may "Have full access to user calendars" and keep that access while he is away (Microsoft's
   words for the calendar permission; page). He allows it.
3. Back on the Account page: **"Connected to Outlook."** with the small grey "Unlink".
4. The calls he books from now on appear in his Outlook calendar, "Call with Maya Lopez
   (Creator Blvd)", and from there on his phone. So do earlier calls that never went out to
   him as an invitation by email; a call whose invitation he already got by email stays with
   the email (rule 5 of the overview). A moved call moves; a cancelled call is gone. The
   emails about a move or a cancellation come as today, without a calendar file.

Maya connects hers in the same way. The phone apps show the state and "Unlink", as in part 3,
and a "Connect Outlook" button on the Account screen (the founder, 17 December 2026; decision
7 of the overview): it opens Microsoft's own page in the phone's browser sheet, the way "Use
my TikTok photo" works today. **Not tried yet for Microsoft.** It is tried on the day part 3
is built. If Microsoft refuses its page from a browser sheet, connecting on the website is
the fallback.

## The rules

Everything in part 3 holds, with these differences.

1. **The permission is wider than what we do.** Microsoft has one permission that lets an app
   add an event, `Calendars.ReadWrite`, for work accounts and for private ones (page: "Create
   event"). Microsoft describes it as "Allows the app to create, read, update, and delete
   events in user calendars" (page). There is no narrower one that can write (page: the others
   only read). So Microsoft's screen says more than we do. Our sentence beside the button says
   what we really do, and the privacy page must say the same. (A point for the lawyer.)
2. **We write into the person's main calendar.** The permission covers all their calendars
   anyway, so a calendar of our own would add a step and narrow nothing. (Mine.)
3. **No guests, so Microsoft sends no invitation.** Microsoft's page: "When you create an
   event that includes attendees, the server sends invitations to all attendees." Our events
   have none.
4. **Private and work accounts both, from one registration.** At Microsoft the app is
   registered for "Any Entra ID Tenant + Personal Microsoft accounts" (page: "for example,
   Skype, Xbox, Live, Hotmail").
5. **A work account can be refused, and that is not ours to fix yet** (decision 3 of the
   overview; the founder, 17 December 2026).
   Microsoft's page: where an organisation has switched on a certain protection, its people
   "can't consent to most newly registered multitenant apps that aren't publisher verified",
   and the screen warns that the app comes from an unverified publisher. Getting verified is
   free, but it needs a verified Microsoft partner account for the organisation behind the
   app, and an app registered with a work account, "not a Microsoft account" (page). Creator
   Blvd has no registered company yet (`docs/for-the-lawyer.md`, "Where the app stands"). So:
   private Outlook.com and Hotmail accounts first. The page tells a person whose employer
   refuses: "Your organisation does not allow this. You can use 'Add to calendar' on a call's
   page."

## Keeping the connection alive

- **The lasting key lives 90 days and is replaced by a fresh one every time it is used**
  (page: "Refresh tokens replace themselves with a fresh token upon every use"; 90 days for an
  app that runs on a server). So the helper uses each Outlook key at least once a month, also
  for a person with no calls, and stores the fresh one in place of the old (page: "Securely
  delete the old refresh token after acquiring a new one").
- **The app's own password at Microsoft runs out.** A "client secret" lasts "two years (24
  months) or less", and Microsoft recommends less than 12 months (page). The day it runs out,
  every Outlook connection stops until a new one is set at Render. This is an outside step
  that comes back: the date goes into the founder's calendar when the secret is made.
  (Microsoft's page recommends a certificate in place of a secret for an app that is live. A
  secret is simpler and is what the plan takes; the build looks at this once more.)
- **A key that Microsoft refuses** is handled as in part 3: the connection is marked; emails
  written from then on carry the calendar file again; a call booked in between, for which no
  entry was written, shows "Add to calendar" on its page again; the Account page says so; no
  email is sent.

## What changes in the database

No new table. A connection's service can now be "microsoft". (As built: one new column,
`key_used_at`, for renewing a key that rests; see "As built", point 4.)

New settings on the website and the helper: Microsoft's two keys (the app's number and its
secret), and the switch `OUTLOOK_CALENDAR=on`.

## Which files change

New:

- `src/lib/calendar/microsoft.ts`: the few requests to Microsoft, as plain web requests: swap
  the code for the keys, get a fresh key, add an event (`POST /me/events`; page), move it,
  remove it. Microsoft's page shows a field that stops a repeated request from making a second
  event (`transactionId`); the build uses it.
- `src/app/api/calendar/microsoft/start/route.ts` and
  `src/app/api/calendar/microsoft/return/route.ts`: leaving for Microsoft and coming back.

Changed:

- `src/lib/calendar/round.ts`: asks the service of the connection (Google's file or
  Microsoft's), and renews an Outlook key that has not been used for a month.
- `src/lib/calendar/connections.ts`: connecting one service replaces the other.
- `src/app/account/page.tsx`, `src/lib/account/account-words.ts`, `src/lib/app-door/account.ts`:
  the second button and its words.
- `scripts/calendar-connect-check.ts`: the same checks with a stand-in for Microsoft.

## When a call is moved or cancelled

As in part 3: the helper's round moves or removes the entry, usually within a minute.

## How it is checked

- `npm run typecheck`, `npm run lint`, `npm test`.
- `scripts/calendar-connect-check.ts` with the stand-in for Microsoft: everything part 3
  checks, and also that a fresh key replaces the old one, that an unused key is renewed after a
  month, and that connecting Outlook removes a Google connection and its entries.
- By hand, with real accounts: a private Hotmail or Outlook.com account (connect; book, move,
  cancel; look at Outlook on the web and on a phone; take the permission away at
  account.microsoft.com and see the Account page; unlink). Then a work account, if one can be
  had, to see what its organisation's screen says.

## What is not built, and why

- **Microsoft's publisher verification.** It needs a company and a Microsoft partner account
  (page). Until then some work accounts are refused (rule 5). It is done when there is a
  company (decision 3 of the overview).
- **A calendar of our own inside Outlook.** It would narrow nothing (rule 2).
- **Fixing Outlook's Junk folder.** Where that stands is in the overview; this part does not
  depend on it.
- **Everything part 3 leaves out,** for the same reasons.

## What I could not find out

- Whether Microsoft shows a private Outlook.com person a warning for an unverified publisher.
  The page speaks of organisations only.
- The entry for the "keep access while away" permission (`offline_access`) in Microsoft's long
  list of permissions: that part of the page did not load. That it is needed for a lasting key
  is from memory.

## What is mine, as against the founder's

The founder's: Outlook, connected like Google. Also the founder's, decided on 17 December
2026 on my recommendation, and chosen by the second reviewer too, on its own: private accounts
first; the page says that a work account may be refused; the publisher verification when there
is a company.

Mine: the main calendar; a secret and not a
certificate; renewing an unused key once a month; that connecting one service replaces the
other.

## As built (17 December 2026)

Built as the rules above say, by the same founder's rules as part 3: no over-engineering;
once connected a person presses nothing; no explaining text on screens; nobody's email
address is shown to the other person; a calendar answer never changes a booking or money;
nothing is read from a calendar; in the phone apps too; no new email; no new package.
**Switched off:** nothing of it shows until `OUTLOOK_CALENDAR=on` is set, or a person is named
in `OUTLOOK_CALENDAR_TESTERS`. **Microsoft itself has not been asked once:** every check ran
against a stand-in for Microsoft on the builder's computer.

### What a person sees

- **The Account page, website and phone app.** In "Your calendar", with nothing connected:
  two buttons, "Connect Google Calendar" and "Connect Outlook", and nothing under them.
  Connected: the line "Connected to Outlook." with the small grey "Unlink" (the app asks
  "Unlink Outlook?" first), and no button: a person has one calendar connected. When
  Microsoft no longer takes the key: "Your Outlook calendar is no longer connected.", with
  "Connect Google Calendar" and "Connect again".
- **A call's page.** "In your Outlook calendar." in the place of the "Add to calendar"
  button, once the helper has written the event.
- **In the phone app,** "Connect Outlook" opens Microsoft's own sign-in page in the phone's
  browser sheet, as "Connect Google Calendar" opens Google's. The app opens no other
  address for it than `https://login.microsoftonline.com`.

### What was decided in the build (the builder's choices)

1. **One shape for both services.** `src/lib/calendar/services.ts` puts Google and Microsoft
   side by side; connecting, "Unlink", the helper's round, the two website addresses
   (`web-steps.ts`) and the app's three steps (`src/lib/app-door/calendar-steps.ts`) are
   written once and take a service. What both services' requests share (the time limit, what
   counts as "failed" and as "refused", the stand-in rule, the switch) moved from `google.ts`
   to `src/lib/calendar/outside.ts`.
2. **Microsoft chooses an event's number,** where with Google we choose it. So our row is
   written first with an empty number and "asked, not known", and gets the number with
   Microsoft's answer.
3. **A request whose answer gets lost.** Every request to add an event carries Microsoft's
   `transactionId`, made from the call, the person and the moment they connected. Microsoft's
   page says it is there "to avoid redundant POST operations in case of client retries", but
   **not what a repeated request is answered with**. The code takes both answers: the event
   that was made before (then its number is written down, and it is set to the call's time as
   it is now), or "this exists already" (then the row is marked written **without a number**).
   An event without a number can be neither moved nor removed by us: if the call is moved or
   cancelled, it stays in the person's calendar as it was. This can only happen after a lost
   answer, and only if Microsoft answers the second way. **Which way it answers is to be seen
   with a real account.**
4. **Renewing a key that rests needs to know when it was last used:** one new column,
   `calendar_connections.key_used_at` (migration 0134, which also lets `service` be
   "microsoft"). A Microsoft key not used for 30 days is used once by the round, also for a
   person with no calls; the new key Microsoft hands out is stored, locked, in place of the
   old at every use. Google's keys are not renewed so.
5. **Connecting one service replaces the other.** The earlier connection's coming entries are
   taken out with that connection's own key before the new one is saved, so a call is never
   in two calendars. The button for the other service is not shown while one is connected:
   "Unlink" first, or the other service's address replaces it.
6. **A try in the phone app belongs to one service.** The fingerprint a try is found by
   includes the service, so a value made for Google connects nothing at Microsoft's return
   address, and the other way round. The website's note is labelled for its service too.
7. **"Unlink" has one address in the app.** A person has one connection, so either
   service's "unlink" step removes it.
8. **The sentence for a refused work account is not built.** Microsoft's return says "error"
   for a person's own "no" and for an employer's refusal alike, and a wrong guess would be a
   wrong sentence. Both read "You did not connect Outlook. Nothing was changed." (More under
   "What is not built".)
9. **The host's short email line** ("Connect your calendar on your Account page and these
   emails stop.") now shows while either service is open for her.

### Settings

On the website **and** the helper: `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` (the app's
number and its secret at Microsoft), `OUTLOOK_CALENDAR=on` or `OUTLOOK_CALENDAR_TESTERS`
(account emails, with commas), and `CALENDAR_KEY_SECRET`, which part 3 already has. The return
address to register with Microsoft is `https://creatorblvd.com/api/calendar/microsoft/return`.

### What is not built, and why (added in the build)

- **"Your organisation does not allow this."** See point 8. It can be built once it is known,
  from a real work account, what Microsoft's return holds in that case.
- **Reading the calendar to find an event without a number** (point 3). Nothing is ever read
  from a calendar; and the permission to look an event up by our own mark was not confirmed.
- **Handing the key back to Microsoft at "Unlink".** As with Google, our copy is deleted and
  the person can remove the app at account.microsoft.com.

### What the second reviewer found, and what was done

The second reviewer (Astra) read the commit and named two high points, four medium and one
low. It found nothing wrong in who a return belongs to, the cookies, the app's tries, the
logs, Google's behaviour from part 3, or the migration. Six points were taken:

1. **The stand-in for a service could be reached with a real database** (high; in part 3
   too). The check looked at the name in the database address's path, but the driver takes a
   name written after a question mark first. Such an address is now never one for checking.
2. **"Unlink", or the other service, pressed while the helper is adding an entry** (high).
   The entry's number came back after the clean-up had looked, and the entry stayed in the
   old calendar. Now our rows are deleted first, in one step with the connection, which is
   locked for it: an entry being added is either taken along, or the helper finds its row gone
   and takes the entry out itself.
3. **A refusal for a connection that was replaced meanwhile marked the new one** (medium).
   Only the very connection that was asked about is marked now, and a round whose connection
   is gone stops.
4. **A lost answer, then a cancellation, and Microsoft refusing to set the time** (medium).
   The event's number was thrown away with the failed step. Asking again now only fetches the
   number; the next round moves the event if the call moved, and a cancelled call's event is
   removed without being moved first.
5. **Replacing a service that cannot be asked right now** (medium). If the earlier service
   does not give out its key at that moment, nothing is changed and the person reads
   "…was not connected. Nothing was changed. Please try again." Before, the call stayed in
   the old calendar and was written into the new one as well. (If the key is given out and
   one single removal then fails, the replacing goes on: that entry stays behind. Stopping
   half-way would leave more wrong than it mends.)
6. **Connecting another account of the same service** (medium). The earlier entries are now
   taken out with the earlier connection's own key while it works, and with the new key only
   when the earlier one is no longer taken.

Not taken: **an older phone app, with only Outlook switched on and nothing connected, shows
an empty "Your calendar" box** (low). No app with part 3's screen has been released without
this part, and both switches are off.

### What CodeRabbit found, and what was done

Six small points. Four taken: an event is asked for and addressed by Microsoft's **lasting
number** (`Prefer: IdType="ImmutableId"`), so that we do not lose it when a person moves it
to another of their calendars; a "this exists already" counts only when Microsoft's answer
speaks of a duplicate or of our number, since it says 409 for other things too; two returns
at the same moment for one person no longer cross (the second gives way); the privacy draft
says that taking entries out at "Unlink" and at replacing is asked for, not promised.

Not taken, both about an answer that got lost and a person who unlinks or replaces the
service before the next round has put it right (about half a minute): **the event's number
is not known yet**, so it stays in the calendar (finding it would mean asking Microsoft once
more inside "Unlink"); and **the start we wrote down is the first one asked for**, so an
event of a call moved past that start meanwhile is not counted as coming. Each is a large
step, or a change to what "coming" means, for a rare moment.

### How it was checked

`scripts/calendar-connect-check.ts`, on a private check database: 185 lines without the
website, 236 with it, all passing (after the second reviewer's points; 176 and 227 before). New for Outlook: the switch; connecting and each way it is
stopped; the event's fields (no guest, no address, nothing about money); the new key kept at
every use; move and cancel; a lost answer under both of Microsoft's possible answers; a
failing Microsoft; the monthly renewal, and none for Google; one service replacing the other,
both ways; a try for one service at the other's return; "Unlink"; a refused key; and, through
the running website, the two buttons, Outlook's two addresses and its cookie, the call's page
and the app's steps. Real pictures of the Account page (three states) and a call's page, wide
and at a phone's width.

### What only a real Microsoft account can show

Everything Microsoft answers: its addresses and field names were written from memory. And:
what a repeated request is answered with (point 3); whether a private Outlook.com person sees
a warning about an unverified publisher; what a work account's refusal looks like; how soon
an event shows on a phone.

