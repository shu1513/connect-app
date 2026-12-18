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

No new table and no new column. A connection's service can now be "microsoft".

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
