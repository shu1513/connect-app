# Plan 145, part 5: iCloud (Apple)

**Status:** a plan only (17 December 2026). **What is built here depends on the founder's
answer to question 8 of `00-overview.md`.** The founder asked for iCloud, so nothing is
dropped here: this file says what Apple allows, what each choice asks of a person, and what I
recommend. The marks (page), (code), (tried) and (memory) are explained in the overview.

## What Apple allows

With Google and Microsoft, a person presses a button, signs in on Google's or Microsoft's own
screen, and allows one thing: the calendar. **Apple has no such screen for iCloud's
calendar.**

What I found on Apple's own pages:

- **A special password.** Apple's page "Sign in to apps with your Apple Account using
  app-specific passwords" says these passwords "allow you to sign in to your Apple Account in
  apps made by developers other than Apple". The person's account "must be protected with
  two-factor authentication". The steps: sign in on account.apple.com; in "Sign-In and
  Security" choose "App-Specific Passwords"; choose "Generate an app-specific password"; follow
  the screen. A person can have up to 25, and "all of your app-specific passwords are revoked
  automatically" when they change their main password (page).
- **A subscription.** Apple's page "Use iCloud calendar subscriptions": a person can add a
  calendar by its web address, and "When you add a calendar subscription to iCloud on your
  iPhone, iPad, or Mac, you can see it across all of your devices" (page).
- **The phone itself.** An app on the iPhone can add entries to the phone's calendar, which is
  part 2. If the person's calendar is an iCloud one, iCloud carries the entry to their other
  Apple devices. (That last sentence is from memory.)

I found no Apple page that describes any other way for a service like ours to write into
someone's iCloud calendar. "Sign in with Apple" proves who a person is and opens nothing in
their iCloud (memory). That something does not exist cannot be read off a page; this is what
the search turned up.

**What Calendly does.** Calendly's own help pages did not open for me. A search engine quotes
Calendly's help centre: "Calendly no longer supports new connections to iCloud Calendar", for
anyone who had not connected before 20 August 2024; and its older article described the
special password: the person's Apple address and an app-specific password, typed into
Calendly. So the best-known service of this kind used the password door and then closed it to
new people. Why, the quote does not say.

## The three choices (question 8)

### A. No iCloud connection

Nothing more is built. An iPhone or Mac person has:

- the invitation in the email (part 1), if their mail and their calendar take it: not tried
  for an @icloud.com address;
- "Add to calendar" on the call's page (part 2a): one tap and "Add", but a moved call is not
  moved (tried on a Mac);
- the iPhone app (part 2b): adds each call; with "add only" it cannot move or remove one.

So with A, **an Apple person's calendar can be wrong after a call is moved or cancelled**,
until they fix it by hand. That is the weak point of A.

### B. "Subscribe in Apple Calendar" (my recommendation)

**What Tom sees and does.** Tom uses the Calendar app on his iPhone.

1. On the Account page, in "Your calendar", a third button: **"Subscribe in Apple Calendar"**.
   Under it: "Your booked calls show in Apple's Calendar on all your Apple devices. Apple
   fetches them from time to time, so a change can take a while to show."
2. He presses it on his iPhone. The Calendar app opens and asks whether to subscribe to
   "Creator Blvd". He presses "Subscribe". (That a link of the kind `webcal://...` opens this
   question is from memory; Apple's page describes the same by hand: "Add Subscription
   Calendar", "Enter the calendar's web address".)
3. His booked calls are in his calendar, in a calendar named "Creator Blvd". When a call is
   moved or cancelled in Creator Blvd, the entry is right the next time Apple fetches the
   list.
4. Back on the Account page: "Subscribed in Apple Calendar." with the small grey "Unlink".

Maya does the same. She can also subscribe from a Mac.

**What it is.** A private web address, made for Tom alone, that answers with a calendar file
listing his coming booked calls. Apple's Calendar reads it by itself. We store no password and
no key from Apple, because there is none: Apple comes to us.

**What it costs.**

- **Not instant.** Apple decides how often it looks. Apple's page does not say how often. From
  memory a Mac lets the person choose, from every 5 minutes to once a week, and an iPhone
  follows its own fetch settings. A call booked for an hour from now may not be there in time.
- **The web address is a secret.** Whoever has it can read Tom's coming call times and the
  names of the people he talks to. It is long and cannot be guessed, it is shown to Tom only,
  and "Unlink" ends it for good. (A point for the lawyer.)
- **We cannot see whether Tom really subscribed,** or whether he removed the subscription
  later. We take his press on the button as his choice: from then on his emails carry no
  calendar file (rule 5 of the overview). If the entries do not appear, he unlinks and the
  emails carry the file again.

**The rules of B.** Only booked calls, each as rule 6 of the overview says. Only Tom's own
calls. Calls that are over drop off the list after a day. A cancelled call is listed as
cancelled for a day, so that a calendar that only adds and never removes can still show it
struck through, and is then gone.

**It also works outside Apple.** Google Calendar and Outlook can subscribe to such a web
address too (memory). The button is named for Apple because parts 3 and 4 are the better way
for Google and Outlook: they are instant.

### C. The special password, as Calendly had it (not recommended)

**What Tom would do.** Open account.apple.com; sign in with his password and the code on his
phone; find "App-Specific Passwords"; make one; copy sixteen letters; come back to Creator
Blvd; type his Apple address and paste the password. About eight steps, on Apple's site, with
no button of ours that can shorten them.

**What it would give.** The same as Google and Outlook: we write, move and remove the entry at
once.

**Why I recommend against it.**

- **We would hold a password, not a permission for one thing.** As far as I know such a
  password opens the person's iCloud mail and contacts as well as the calendar (memory; Apple's
  page does not list what it opens). If our database were ever read by someone else, that is
  what they would hold. Locking it helps, but the lock's secret is on our servers too.
- **Few people would get through the steps,** and every one of them would have to do it again
  after changing their Apple password (page).
- **It is the largest build of the five parts:** iCloud's calendar speaks an older language
  than Google's and Microsoft's (CalDAV; memory), with no page of Apple's that describes its
  use by a service like ours.
- **Calendly stopped offering it** to new people (see above).

## My recommendation

**B, after one real try, and not C.**

A leaves Apple people with a calendar that can be wrong. C asks the most of the person and
makes us the keeper of a password to their iCloud. B is small, asks one tap, stores nothing of
Apple's, and stays right, with the one honest weakness that it is not instant.

The try comes first, because two things are not known: that the button opens Apple's
"Subscribe" question on a real iPhone, and how long a moved call takes to show. If the wait
turns out to be hours, I would say so and put A against B once more before building.

## If the founder chooses B: what is built

**What changes in the database.** No new table. A connection's service can be "apple", with
the web address's secret in place of a key.

**Which files change.**

- New: `src/app/api/calendar/feed/[key]/route.ts`. It answers with the calendar file for the
  person the secret belongs to, and with "not found" for anything else. No sign-in: Apple's
  Calendar cannot sign in. A route handler, as in part 2.
- Changed: `src/lib/calendar/ics.ts` learns a file with several calls in it;
  `src/lib/calendar/connections.ts` makes and ends the secret; `src/lib/calendar/way.ts`
  counts a subscription as a connection; the Account page, its words, and the apps' Account
  screen (state and "Unlink"; subscribing itself can be done from the app too, because it only
  opens a link and signs in nowhere).
- `scripts/calendar-connect-check.ts`: the list holds only the person's own coming booked
  calls; a wrong or ended secret gets "not found"; a moved call shows its new time; a
  cancelled call shows as cancelled; no address of the other person; nothing about money.

**When a call is moved or cancelled.** The list is made afresh each time Apple asks, so it is
always right on our side. Tom's calendar is right after Apple's next fetch.

**By hand.** On a real iPhone and on a Mac: subscribe; book, move and cancel a call, and write
down how long each takes to show; look at a second Apple device of the same account; unlink
and see that Apple's Calendar says the calendar is gone.

## If the founder chooses A

Nothing is built. The words of parts 1 and 2 already point an Apple person to the button and
the app. This file stays as the record of why.

## If the founder chooses C

It gets a plan of its own before anything is built: the steps shown to the person, how the
password is kept, what is said about what it opens, and the lawyer's answer to the questions
in `docs/for-the-lawyer.md`, section 90.

## What is not built, and why

- **Any iCloud connection that works like Google's.** Apple offers none.
- **C,** unless the founder chooses it, for the reasons above.
- **Knowing whether a person really subscribed.** We cannot see into Apple's Calendar.
- **A faster fetch.** Apple decides.

## What is mine, as against the founder's

The founder's: iCloud is wanted, beside Google and Outlook.

Mine: the three choices as laid out; the recommendation of B; that a press on "Subscribe" is
taken as the person's choice of way; naming the button for Apple; what the list holds and for
how long.
