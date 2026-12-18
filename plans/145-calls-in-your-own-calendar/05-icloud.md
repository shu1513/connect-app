# Plan 145, part 5: iCloud (Apple)

**Status:** a plan only (17 December 2026). **Decided by the founder on 17 December 2026 ("go
with your recommendations"), and the second reviewer (GPT-6.3 Astra) chose the same on its
own: "Subscribe in Apple Calendar" (choice B), after one real try on an iPhone. Not the
special password (choice C).** It is decision 4 of `00-overview.md`. Before anything is built,
one more step: find out whether Apple's way for "supported third-party apps" is open to an app
like this one (the section "Before part 5 is built"). This file still says what Apple allows
and what each choice asks of a person; choices A and C stay as the record of what was not
chosen. The marks (page), (code), (tried) and (memory) are explained in the overview.

## What Apple allows

With Google and Microsoft, a person presses a button, signs in on Google's or Microsoft's own
screen, and allows one thing: the calendar. **For iCloud's calendar Apple has such a way for
some apps only, and I could not find out how a service like ours would get it.**

What I found on Apple's own pages:

- **A special password.** Apple's page "Sign in to apps with your Apple Account using
  app-specific passwords" (published 8 October 2025) says these passwords "allow you to sign
  in to your Apple Account in apps made by developers other than Apple". Such apps ask a
  person to sign in "so that the app can access information like mail, contacts, and
  calendars that you store in iCloud" (page). The person's account "must be protected with
  two-factor authentication". The steps: sign in on account.apple.com; in "Sign-In and
  Security" choose "App-Specific Passwords"; choose "Generate an app-specific password"; follow
  the screen. A person can have up to 25, and "all of your app-specific passwords are revoked
  automatically" when they change their main password (page).
- **Allowing an app with the Apple Account itself, for "supported" apps.** The same page says:
  "For supported third-party apps that access your iCloud Mail, Calendar, and Contacts, you
  can authorize the app using your Apple Account instead of using an app-specific password"
  (page). That is the kind of screen Google and Microsoft have. The page does not say which
  apps are "supported", how an app becomes one, or whether a web service can. I did not find
  that out.
- **A subscription.** Apple's page "Use iCloud calendar subscriptions": a person can add a
  calendar by its web address, and "When you add a calendar subscription to iCloud on your
  iPhone, iPad, or Mac, you can see it across all of your devices" (page).
- **The phone itself.** An app on the iPhone can add entries to the phone's calendar. That
  was part 2b, which is not built: the founder chose our server as the only writer (decision
  6 of the overview, 17 December 2026).

I found no Apple page that tells a service like ours how to write into someone's iCloud
calendar, by either door. "Sign in with Apple" proves who a person is and opens nothing in
their iCloud (memory). So the second door is known to exist and not known to be open to us;
if it turns out to be, it would be the right way to build "Connect iCloud", and this part
would be planned again. Finding that out is now a step of its own ("Before part 5 is built").

**What Calendly does.** Calendly's own help pages did not open for me. A search engine quotes
Calendly's help centre: "Calendly no longer supports new connections to iCloud Calendar", for
anyone who had not connected before 20 August 2024; and its older article described the
special password: the person's Apple address and an app-specific password, typed into
Calendly. So the best-known service of this kind used the password door and then closed it to
new people. Why, the quote does not say.

## The three choices, and the one that was chosen (decision 4 of the overview)

The founder chose B. A and C are kept here as the record of what was not chosen, and why.

### A. No iCloud connection (not chosen)

Nothing more would be built. An iPhone or Mac person would have:

- the invitation in the email (part 1), if their mail and their calendar take it: not tried
  for an @icloud.com address;
- "Add to calendar" on the call's page (part 2a): one tap and "Add", but a moved call is not
  moved (tried on a Mac);
- nothing from the iPhone app itself: it writes nothing into the phone's calendar (decision 6
  of the overview; part 2b is not built). On a call's screen it has the same "Add to
  calendar" button as the website (part 2a).

So with A, **an Apple person's calendar can be wrong after a call is moved or cancelled**,
until they fix it by hand. That is the weak point of A.

### B. "Subscribe in Apple Calendar" (chosen by the founder; it was my recommendation)

**What Tom sees and does.** Tom uses the Calendar app on his iPhone.

1. On the Account page, in "Your calendar", a third button: **"Subscribe in Apple Calendar"**.
   Under it: "Your booked calls show in Apple's Calendar on all your Apple devices. Apple
   fetches them from time to time, so a change can take a while to show."
2. He presses it on his iPhone. The Calendar app opens and asks whether to subscribe to
   "Creator Blvd". He presses "Subscribe". (That a link of the kind `webcal://...` opens this
   question is from memory; Apple's page describes the same by hand: "Add Subscription
   Calendar", "Enter the calendar's web address".)
3. Apple's Calendar fetches the list from us. From that first fetch on, his subscription
   counts: the calls he books are in his calendar, in a calendar named "Creator Blvd", and his
   emails about them carry no calendar file. When a call is moved or cancelled in Creator
   Blvd, the entry is right the next time Apple fetches the list.
4. Back on the Account page, once Apple has fetched: "Subscribed in Apple Calendar." with the
   small grey "Unlink".

If Tom presses "Cancel" on Apple's question, Apple never fetches, nothing counts, and his
emails carry the file as before.

Maya does the same. She can also subscribe from a Mac.

**What it is.** A private web address, made for Tom alone, that answers with a calendar file
listing his booked calls. Apple's Calendar reads it by itself. We store no password and no
key from Apple, because there is none: Apple comes to us.

**What it costs.**

- **Not instant.** Apple decides how often it looks. Apple's page does not say how often. From
  memory a Mac lets the person choose, from every 5 minutes to once a week, and an iPhone
  follows its own fetch settings. A call booked for an hour from now may not be there in time.
- **The web address is a secret.** Whoever has it can read the times of Tom's calls, the
  coming ones and those of the last 12 months, and the names of the people he talks to. It is
  long and cannot be guessed, it is shown to Tom only, and "Unlink" ends it for good. (A point
  for the lawyer.)
- **We see that Apple fetches, not what Tom did.** Apple's Calendar fetches the web address
  from us, so we know he subscribed, and the connection keeps when the list was last fetched.
  His press on the button alone changes nothing; the subscription counts from the first fetch
  on. What we cannot see is that he removed the subscription later; the fetches simply stop.
- **"Unlink" ends only our side.** It ends the web address, and from then on his new calls
  travel in the email again. We cannot remove the subscription from Apple's Calendar. The
  page tells Tom: "Now remove 'Creator Blvd' in Apple's Calendar too. We cannot do that for
  you."

**The rules of B.** Only booked calls, each as rule 6 of the overview says. Only Tom's own
calls. **A call that is over stays on the list for 12 months,** so that it stays in his
calendar as rule 8 of the overview says: in a subscribed calendar, what leaves the list
leaves the calendar. (The 12 months are my choice.) A cancelled call is listed as cancelled
for a day, so that a calendar that only adds and never removes can still show it struck
through, and is then gone. **A call stays with the way that first delivered it** (rule 5 of
the overview): a call whose invitation was already written for Tom by email is not on the
list; it keeps travelling by email.

**It also works outside Apple.** Google Calendar and Outlook can subscribe to such a web
address too (memory). The button is named for Apple because parts 3 and 4 are the better way
for Google and Outlook: they are instant.

### C. The special password, as Calendly had it (not chosen)

**What Tom would do.** Open account.apple.com; sign in with his password and the code on his
phone; find "App-Specific Passwords"; make one; copy sixteen letters; come back to Creator
Blvd; type his Apple address and paste the password. About eight steps, on Apple's site, with
no button of ours that can shorten them.

**What it would give.** The same as Google and Outlook: we write, move and remove the entry at
once.

**Why I recommended against it.**

- **We would hold a password, not a permission for one thing.** Apple's page says apps ask for
  this sign-in "so that the app can access information like mail, contacts, and calendars
  that you store in iCloud" (page). That one such password cannot be limited to the calendar
  alone is from memory. If our database were ever read by someone else, that is what they
  would hold. Locking it helps, but the lock's secret is on our servers too.
- **Few people would get through the steps,** and every one of them would have to do it again
  after changing their Apple password (page).
- **It is the largest build of the five parts:** iCloud's calendar speaks an older language
  than Google's and Microsoft's (CalDAV; memory), with no page of Apple's that describes its
  use by a service like ours.
- **Calendly stopped offering it** to new people (see above).

## My recommendation, which the founder took

**B, after one real try, and not C.** The founder said yes to it on 17 December 2026. The
second reviewer, asked without being told my recommendation, chose the same.

A leaves Apple people with a calendar that can be wrong. C asks the most of the person and
makes us the keeper of a password to their iCloud. B is small, asks one tap, stores nothing of
Apple's, and stays right, with the one honest weakness that it is not instant.

The try comes first, because two things are not known: that the button opens Apple's
"Subscribe" question on a real iPhone, and how long a moved call takes to show. If the wait
turns out to be hours, I would say so and put A against B to the founder once more before
building.

## Before part 5 is built: Apple's "supported third-party apps"

One more step comes before anything of B is built (decision 4 of the overview).

Apple's page says a person can allow "supported third-party apps" with their Apple Account,
in place of the special password (page; see "What Apple allows"). That would be a screen like
Google's. I could not find out how an app becomes "supported". So before the build I find out
two things:

1. whether that way is open to an app like this one;
2. how an app gets it.

The second reviewer points to Apple's page `support.apple.com/en-us/121539` for this. That is
the reviewer's pointer. I have not read the page and do not know what it says. It is read
first.

- **If the way is open to us and limited to the calendar,** part 5 is planned again around
  it: a "Connect iCloud" that writes, moves and removes at once, as parts 3 and 4 do.
- **If it is not open to us, or it opens more than the calendar,** B is built as written
  below.

Both come before the build: this step first, then the real try on an iPhone.

## What is built: B

**What changes in the database.** No new table. A connection's service can be "apple", with
the web address's secret in place of a key, and a connection gets one more date: when the
list was last fetched. Empty means "not subscribed yet".

**Which files change.**

- New: `src/app/api/calendar/feed/[key]/route.ts`. It answers with the calendar file for the
  person the secret belongs to, and with "not found" for anything else. It writes down the
  moment of each fetch. No sign-in: Apple's Calendar cannot sign in. A route handler, as in
  part 2.
- Changed: `src/lib/calendar/ics.ts` learns a file with several calls in it;
  `src/lib/calendar/connections.ts` makes and ends the secret; `src/lib/calendar/way.ts`
  counts a subscription as a connection once it was fetched; the Account page, its words, and
  the apps' Account
  screen (state and "Unlink"; subscribing itself can be done from the app too, because it only
  opens a link and signs in nowhere).
- `scripts/calendar-connect-check.ts`: the list holds only the person's own booked calls, the
  coming ones and those of the last 12 months, and none whose invitation went out by email; a
  wrong or ended secret gets "not found"; a moved call shows its new time; a cancelled call
  shows as cancelled; no address of the other person; nothing about money; before the first
  fetch the emails still carry the file, and after it they do not.

**When a call is moved or cancelled.** The list is made afresh each time Apple asks, so it is
always right on our side. Tom's calendar is right after Apple's next fetch.

**By hand.** On a real iPhone and on a Mac: subscribe; book, move and cancel a call, and write
down how long each takes to show; look at a second Apple device of the same account; press
"Cancel" on Apple's question and see that nothing changed; unlink and see what Apple's
Calendar shows for a subscription whose web address has ended.

## A, not chosen

Nothing would have been built: the words of parts 1 and 2 already point an Apple person to
the button and the app. A comes up again only if the real try shows a wait of hours (see "My
recommendation, which the founder took").

## C, not chosen

The founder did not choose it. If it ever comes back, it gets a plan of its own before
anything is built: the steps shown to the person, how the password is kept, what is said about
what it opens, and the lawyer's answer to the questions in `docs/for-the-lawyer.md`, section
91.

## What is not built, and why

- **An iCloud connection that works like Google's.** Apple's page says there is one for
  "supported third-party apps"; how a service like ours becomes one is not known (see "What
  Apple allows"). Finding out is the step before this part is built.
- **C, the special password:** not chosen by the founder, for the reasons above.
- **A, no iCloud connection:** not chosen either; B is built.
- **Removing the subscription from Apple's Calendar, and knowing that a person removed it.**
  We cannot reach into Apple's Calendar. We only see that Apple fetches, or has stopped.
- **A faster fetch.** Apple decides.

## What is mine, as against the founder's

The founder's: iCloud is wanted, beside Google and Outlook. Also the founder's, decided on 17
December 2026 on my recommendation, and chosen by the second reviewer too, on its own:
"Subscribe in Apple Calendar" (B), after one real try on an iPhone; not the special password
(C). The step about Apple's "supported third-party apps" before the build belongs to the same
decision; the page it starts from is the second reviewer's pointer.

Mine: the three choices as laid out; that a subscription counts from
Apple's first fetch on; naming the button for Apple; what the list holds, and that a call
that is over stays on it for 12 months.
