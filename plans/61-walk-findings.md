# The walk's findings, put right

**Status:** built on 30 November 2026, in one change, with a second round the same day after
a review and two more walks (see "Second round"). Not yet tried on a phone: the check scripts
and the test website were not run for this change (only the type check, the lint, the unit
tests and a build of the Android bundle, which pass). Written by the builder from the founder's words of that day, "fix
the walk findings too", and the founder's rules for it, which are quoted below.

## For the founder: what this is

On 30 November the rest of plan 45 was walked on the Android test phone. The walk ended with a
list of about thirty findings: one that matters for safety (a password that could land in the
address bar), a few places where the app said nothing or said it too late, a handful of words
that differed from screen to screen, and four things that broke at the phone's largest text.

This change fixes them, each the simple way. Nothing new was invented: no live push to the
phone, no timer that keeps asking, no new switch.

Your rules for it, as you gave them:

> Fix what the finding says, the simple way. One wording for one thing across the app and
> website. Where a switch or a pause only shows after the app is reopened: have the screen read
> it again when it comes back into view or when the home screen is pulled to refresh; no live
> push, no polling loop. Refusal screens with only "Try again": add "Back". An answer below the
> screen's edge: bring it into view. Where a page still offers a thing that the switch, the stop
> or the pause refuses: say so at the top, where the server already tells the app the state; if
> not, leave it and list it. A blocked pair: refuse the follow on the server, with a plain
> sentence. The sign-in form must post. Leave alone: the developer-only Tools button, and the
> test data finding about the seeded customer.

## What was done, finding by finding

### Worth the founder's eye

1. **The website's sign-in page could put the email and password into the address bar.** If
   "Log in" was pressed before the page had come alive, the browser sent the form the plain way,
   which writes what was typed into the address. Every form that takes a password or an email
   address now says `method="post"` (sign in, the code step, sign up, "send the link again",
   forgot password, new password, change password, and the founder's second-step set-up). A
   form pressed early is then sent in the request's body, never in the address.
   (`src/components/auth-forms.tsx`, `src/app/admin/secure/secure-form.tsx`)
2. **A blocked person could still follow the host who blocked him.** Pressing "Follow" is now
   refused on the server for a blocked pair, whoever made the block. His own block keeps its
   sentence ("You have blocked this person. To follow them, unblock them…"). The host's block
   answers "You cannot follow this host.", which does not say "blocked".
   (`follow` in `src/lib/follows/follows.ts`)
3. **Asking screen: every answer to "Continue to card details" appeared below the screen's
   edge.** The answer is now said at the top of the screen, under the title, and the screen
   goes to its top when an answer comes. (`mobile/src/app/book/[handle].tsx`)
4. **A pause, and its lifting, showed only after the app was reopened; the same for the
   switches for "available now" and messages, and the "Delete my account" link.** The app's
   opening question (who is signed in, is the account paused, what is switched on) is now asked
   again whenever one of the five places at the bottom comes into view, and when Home or Account
   is pulled down. No timer. An answer that changes nothing redraws nothing.
   (`mobile/src/app/(tabs)/_layout.tsx`, `(tabs)/index.tsx`, `(tabs)/account.tsx`,
   `openingAfter` in `mobile/src/lib/opening-rules.ts`)
5. **Requests stop, joining stop, pause: the page still offered the thing.** For the **pause**
   the app knows the state, so a host's page now says at its top: "Your account is paused. You
   can look at this page, but you cannot follow a host or ask for a call." The **requests stop**
   and the **joining stop** are not told to these screens today (see "Left as it is").
6. **Three refusal screens were one sentence and "Try again".** The "Try again" screen now has
   "Back" under it on every screen that is opened from another one (the three found on the
   walk, and the twelve others built the same way). (`Problem` in `mobile/src/ui/pieces.tsx`)
7. **"Please update" had no button to the store.** A build that is given the address of its
   store page (`EXPO_PUBLIC_STORE_PAGE`) shows a button "Open Google Play" (or "Open the App
   Store"). The app is in no store yet, so today's builds have no such address: they say one
   sentence instead, "The new version is not in Google Play yet." "Try again" is there too, so
   an app left open on that screen carries on as soon as it may.
8. **A refused "Delete my account" press, and the vanishing Messages tab, said nothing.** Both
   send the person to the home screen. Home now says why, once: the server's own sentence for
   the delete ("Deleting an account is not available right now. Nothing was deleted."), and
   "Messages are not available in the app right now." for the tab.
   (`mobile/src/lib/home-word.ts`)

### Wording

9. **"Nobody can come back in" / "Nobody can rejoin".** One wording: "Nobody can come back in."
10. **"Sign in" / "Sign out" and "logged out", "Please log in."** "Sign in" and "Sign out"
    everywhere a person reads it: the app's sentences, and the website's pages, buttons, notices
    and emails ("Log in" → "Sign in", "Log out" → "Sign out"). The address of the page stays
    `/login`. Not changed: the founder's admin pages, and the legal documents (see below).
11. **A call's row said "Finished" and also "Ended" or "Cancelled".** One word per state:
    "Finished" for a call that is over, "Cancelled" for a cancelled one. A row shows one of them.
12. **"The booked start was just now" up to 1.5 minutes early.** The line now says "The booked
    start was …" only when the server's own clock, in the answer on the screen, has reached the
    start. If only the phone's count has reached it, the line says "The call starts now." and
    the screen asks the server again. (`startLine` in `mobile/src/lib/home-rules.ts`)
13. **"Write to Cory Customer" after a report.** Not offered when a block stands between the
    two, whoever made it (a report blocks too).
14. **"Refresh this page", in the app.** The app says "Pull this page down to update." (and
    "Pull this page down then." for the rating); its results screen can be pulled down.
15. **"contact support" without an address.** "To change your email address, write to
    support@…" and "To close your account, write to support@…", in the app and on the website.
16. **"As a host: not enough ratings yet" for a customer.** The host's line is shown only to
    someone with a host profile, in the app and on the website.
17. **Under the pause notice, "Find someone you follow, and ask them for a call."** A paused
    person reads "You have no call coming up."
18. **Weekly hours in the 24-hour clock.** "Monday, 6:00 PM to 9:00 PM"; a stretch that ends at
    the end of the day ends at "midnight". On the website's calendar page too. (The form fields
    still take "18:00".)
19. **"America/Los_Angeles".** Written "America/Los Angeles" on the "18 and terms" step, as on
    the other screens.
20. **Amounts without a thousands mark.** One writer for every amount, `moneyText` in
    `src/lib/format.ts`: "$68,716.51". The older helpers all use it.
21. **The website told a customer the host "can no longer ask you for calls".** A customer who
    blocks a host now reads: "You will have no more calls with Hana, and Hana can no longer
    write to you. …" A host who blocks a customer reads what she read before.

### Largest text

22. **Tab names cut ("Mess…").** At the larger text sizes (from 1.3 times the ordinary size) an
    Android phone shows the icons without the names. A screen reader still says each name.
23. **Call room: button names broke inside words.** The names under the six round buttons keep
    their size.
24. **Home calendar: hours wrapped, calls shrank to slivers.** The words inside the grid grow
    only a little (to 1.3 times), and the hours' column is a little wider. The row under the
    grid and the list view grow all the way.
25. **The tick spilled out of its box.** The tick keeps the box's size.

### Smaller

26. **"Report" and "Test your connection" had the title above "Back".** "Back" is first.
27. **"Report or block A deleted account".** Not offered once a person's details have been
    removed, on the call's page and on its results; nor "Write to".

## Left as it is, and why

- **Requests stop and joining stop: saying it at the top of the page.** The app is not told
  these two stops anywhere except in the refusal itself. Telling it needs new work on the
  server (two more facts in what the app is sent, and a new copy of the app that reads them).
  By your rule this is left and listed. What the change does do: the "Available now" button on
  Home now goes away when the requests stop is switched on, without reopening the app.
- **The developer-only "Tools" button** over "End call now", and **the seeded customer's five
  test bank disputes**: left alone, as you said.
- **The legal documents** still say "log in". They are versioned texts that people have
  accepted; changing a word in them means a new version. Noted for the lawyer's round.
- **The founder's admin pages** still say "log in". Only the founder reads them.
- **The automatic follow after a call** is unchanged: when a host blocks a customer after a
  call, the customer may still come to follow her by that rule, quietly, as plan 30 decided.
  The finding was about pressing "Follow".
- **Why "was just now" showed early was not found.** The old line already compared against the
  booked start. The new rule does not depend on the phone's count, so it cannot say it early
  again, but the phone's count itself should be looked at on the next walk (does "The call
  starts in …" run at the right speed on the test phone).
- **Other notes of the walk that were not on the list** (two buttons both called "Save" on the
  Account screen, a long button name sitting at the left when it wraps, the server's address
  at the bottom of the Account screen in a test build, "They" in "Blocked. They cannot ask…")
  are not touched.

## The builder's choices (small, unconfirmed)

- The sentence for a follow the host's block refuses: "You cannot follow this host."
- The words on a host's page for a paused person, and "The call starts now."
- "midnight" for the end of a day in the weekly hours.
- Icons only in the tab bar from 1.3 times the ordinary text size, on Android only (an iPhone
  does not enlarge these names).
- The customer's block sentence: "You will have no more calls with [name], and [name] can no
  longer write to you."
- "Back" was added to all fifteen screens of that build, not only the three seen on the walk.

## Second round, the same day: the review and the two later walks

The first round was reviewed ("not ready"), and two more walks came in: the iPhone, and the
last part of the Android walk. Everything below was done by the same rules.

### The review's points

- **The phone's bundler could not find the money writer.** The app's bundler reads only three
  folders of the website. The writer now lives in one of them (`src/lib/home/money.ts`); the
  website reads it through `src/lib/format.ts`. Proven by building the Android bundle
  (`npx expo export --platform android`, into a folder outside the repository).
- **The asking screen could still leave an answer off-screen** (after a lost connection): that
  branch now goes to the top as well.
- **Back from a pause refusal showed the host's page without its pause line.** The asking screen
  now asks the opening question for a pause too, and a host's page asks it whenever it comes
  into view.
- **The delete refusal did not say "Nothing was deleted."** The server now answers with the
  deletion's own sentence, and the app says it on whichever screen the person lands on: Home,
  or the "18 and terms" step.
- **The Account check could not pass.** The leftover old sentence is out of it.
- **"Write to" on the website right after a block:** not offered across a block there either.
- **The block and unblock sentences** no longer say who asks whom for a call, so they are true
  for a customer too: "Blocked. You will have no more calls with each other, …" and
  "Unblocked. You can have calls with each other again."
- **Short calendar calls still clipped:** the words inside a call's block keep their size.
- **Two checks did not look at what they exercise:** the blocked pair's results now assert that
  "Write to" is absent, and the wiped person's pages that "Report or block" is.

### The iPhone walk

Fixed:

- Titles broke inside words at the largest text: titles grow to one and a half times, headings
  a little more, ordinary words all the way.
- The two letters in a round picture keep the picture's size.
- Dates carried "at" ("opens at Dec 1 at 6:55 PM"): the day and the time are written apart,
  with a comma.
- The call's chat could send a text twice: the box is emptied at the press.
- Radio buttons now say which one is chosen; "Calendar" and "List" are buttons with a name.
- A phone signed out from elsewhere (a new password) says on its first screen: "You were signed
  out on this phone. Please sign in again."
- An app left open on "too old" has "Try again".
- The receipt speaks to its reader ("held on your card" to the customer), and a host reads
  "You answered" and "Your message" about her own answer to a refund request.
- A call that can no longer be rated says so ("The time to rate this call is over." or "This
  call cannot be rated: …") instead of the promise just disappearing.
- Collecting earnings: the second press asks "Are you sure?" and its button says "Yes: …".
- After "Accept" the screen said it twice: the notice now adds only "Anyone else who asked for
  that time has been told."
- The report form for a message shows the message's words.
- "They can ask you for calls again" to a customer: see the unblock sentence above.
- The "Try again" screens without "Back", and "America/Los_Angeles": fixed in the first round.

Left:

- *Times breaking inside "AM" outside the calendar, and the home screen's text showing through
  the rounded tab bar:* both need a look on a real iPhone; the bar is the iPhone's own.
- *"Return to the Connect app" after the ID check did nothing:* to confirm on a real iPhone.
- *"Add time" offered to a customer who paid by hand, and paying by hand asking for the whole
  card again:* the server would have to save the card, or tell the call's screen that it was
  not saved. New server work.
- *Nothing said after the hold goes through:* which step should say it needs a decision; the
  page itself shows the next step (the room's countdown).
- *The email link leads to the website's "One last step":* needs links that open the app, which
  come with the store set-up.
- *The long "Not ready yet" list, and where the yearly statement line stands:* a layout choice,
  left for the founder.
- *Without the ID key a person who passed at Stripe is told nothing:* a setting of this Mac, on
  the go-live list.
- The developer "Tools" button and the iPhone's "Save Password?" box: left, as told.

### The last part of the Android walk

Fixed:

- **"Available now" with a call under way:** refused on the server, for the app and the
  website: "You have a call under way. You can be available now when it is over."
- The kept-time refusal is said beside "Keep this time", and the section says beforehand how
  far ahead a kept time must start ("A time you keep must start at least 32 hours from now.").
- The kept-time button reads "Choose: Start (America/Los Angeles)"; times on forms are written
  "3:00 PM", like the list under them; "Remove" asks first.
- A member whose month is only held, where it cannot be used in the app, is told: "A call
  cannot be booked with it in the app yet."
- A social media account's code stands right under "Put this code…:".
- "The booked start was just now" before the start: the website's countdown follows the same
  rule as the app now.
- A host's page reads the account's state again when it comes into view.

Left:

- *Raising the member price takes back open invitations, "the invited person is told nothing":*
  the code already writes the invited person the same email as when a host takes one invitation
  back ("The invitation from … is no longer open"); the walk's helper was off, so no email went
  out. The app itself has no notice for any change to an invitation, so none was added. The
  host's sentence now says "and the people are told".
- *After a pause is lifted the member gets no email:* the code writes "You can resume your
  membership" at the lift when the other account is in use; to look for in the outbox on the
  next walk. Typing the card again to resume is saved-card work on the server.
- *"Use only": a person with an open invitation is told nothing in the app:* what an app may say
  about joining elsewhere is a store rule; a decision for the founder.
- *The customer's website page still offers "Cancelling now is free" after the start:* the press
  is refused correctly; the page shows what it read before the start until it is loaded again.
- *"Getting started" has five steps, then six:* the payout step appears once a price above zero
  is saved. As built.
- *The kept-time tick box says "if my request is accepted":* those are the versioned words a
  person agrees to; a new sentence is a new version. In the lawyer's file.
- *"Member since" shows the resume time:* that moment also decides whose place comes first when
  a host's time runs short; changing it changes a rule.
- *The last day of the 14 days is written "2026-12-14 (UTC)":* the open point of part 13c.

### After the check scripts were run (30 November 2026)

22 check scripts were run against the test website; 19 passed. The three that failed:

- **The results check:** a call that can no longer, or never, be rated was sent in the shape of
  "not yet". It now keeps its own state ("too_late", "never") with its sentence; the app's own
  check of the answer knows both. A call that was never to be rated (cancelled, or ended with
  the earlier button) still has nothing in that place.
- **The booking check:** where the other person has no name to show, the question before
  blocking read "You and This person will have…". The name now comes first: "This person and
  you will have no more calls with each other, …".
- **The projects check** was out of date, not broken by this change: since the phone apps'
  part 05 (#84) the host's page reads its project box through `src/lib/profiles/host-page.ts`,
  so the one call the check counts is no longer in the page's own file. The check now reads both
  files. No new import reached any of the three pages.

## To check

The check scripts that pin changed words were brought in line and **not run** (as asked):
`follow-check`, `app-account-check`, `app-delete-check`, `app-disputes-check`, `app-calls-check`,
`app-calendar-check`, `app-results-check`, `app-room-check`, `app-conversations-check`,
`end-now-check`, `home-check`, `top-price-check`, `contribution-check`,
`app-host-membership-check`, `app-earnings-check`, `app-sweep-check`, `journey-check`,
`project-journey-check`. They should be run before this is merged, and the fixes looked at on
the phone: above all the sign-in page pressed early, the refresh when a place comes into view,
and the tab bar at the largest text.
