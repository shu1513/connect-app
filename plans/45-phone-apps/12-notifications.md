# Phone apps, part 12: notifications

**Status:** a plan only. **Read against the code on 29 November 2026: the code-level plan is
the last section of this file, to be checked before the build.** Written 20 November 2026 by
the builder alone. Part of plan 45. Built
up to the point where only the founder's keys are missing, and switched on when they exist.
Astra checked it once ("ready with changes"); its points are worked in (the list is at the end).
Brought up to date on 27 November 2026, after the website changed (that list is at the end
too).

## For the founder: what this is

The phone tells a person about their own calls: a request answered, a reminder, "the room is
open", a refund request. And the one alert that matters most: "someone wants a call now",
loud, on a locked phone (plan 39, decision 8).

**What only you can make it real with:** Apple and Google each deliver notifications only for
an app registered with them. Android needs a Google account (free); iPhone needs Apple's
developer membership (about $99 a year). Until then everything is built and tried with a
stand-in, and no notification leaves this Mac.

## What is there today (read in the code)

- **Emails** go into one outbox (an address, a subject, a body) and are sent by the helper
  (`src/lib/notifications/delivery.ts`, `worker/closer.ts`); each keeps a count of tries and
  its latest outcome; without the email service's key they simply wait. Sending twice is
  prevented with the email service's own once-only key.
- **Reminders** (`reminders.ts`, `reminder-rules.ts`): a day before, an hour before, and "it's
  time" when the room opens (up to 5 minutes before the start); a person can switch reminders
  off; none for a cancelled call. Notices a person must get (a request answered, a refund)
  are not reminders and cannot be switched off.
- **Requests:** a host gets ordinary booked requests gathered in one email from time to time;
  an instant request sends one email that expires with the request. There is no "second
  alert" of any kind today.
- Other emails exist that must never become notifications: about contributions and the
  diary, to followers, to admins, and for signing in.
- **Messages "From Connect"** (plan 47, `tell` in `src/lib/messages/messages.ts`): when Connect
  itself writes to a person, one message on their Messages page and one email with the same
  words are written in one database step. Today these are: a bank dispute, among them the one
  a host is asked to choose an answer for (her time is at most 24 hours, less when the
  bank's deadline is near; without a choice Connect sends its proof); money a host owes back
  and the answer to her objection (plans 46 and 50); a collection Connect started after 12
  months without one; and the two messages of plan 51's guard, one of which goes to the
  team and leads to the admin pages. **The same writer is used whatever the money was for:**
  a dispute or a debt about a contribution or a tip is written through it too.
- **Whether an email really arrived** is now recorded for the notices where the law needs it
  (`src/lib/notifications/provider-events.ts`, plan 46, part 3a): the 14 days before anything
  is taken back from a host run from the day the email service reports the notice
  delivered.
- **Emails that came with plans 52 and 53:** a warning about low ratings; "your account is
  paused"; "your membership is paused because one of the two accounts was paused"; and, when
  that pause is lifted, the way to resume.

## Decisions (the builder's)

1. **Notifications get their own two small tables and their own loop in the helper;** the
   rules about *when* something is told stay the ones the emails use.
   - *Phones:* one row per app installation that allowed notifications: whose it is, its
     notification address, which kind of phone, when it was last seen.
   - *The notification outbox:* one row for each event, for each phone, for each alert meant
     (so the second alert of an instant request is its own row). Written in the same database
     step as the event itself, so one cannot happen without the other.
   The email outbox is not stretched to hold them: it is built around an address, a subject
   and a body.
2. **An explicit list of what becomes a notification,** and nothing else does: a new instant
   request (and its second alert after one minute); booked requests waiting, as one alert at
   the moment the host's gathered email about them is made (the same rule as today, so a
   host is not told more often by phone than by email); a request answered;
   a request about to run out (host); the three reminders; a
   refund asked and answered; a membership needing the member (while memberships are on for
   the apps); a card that failed before a booked call. *Added 27 November:* a new message
   from the other person of a conversation, by the rules of part 17b, decision 19 (its own
   switch, one line per conversation, never urgent). **Never:** anything about
   contributions, tips or the diary, emails to followers, admin and sign-in emails.
2a. **"Connect has written to you."** *(added 27 November, rewritten after Astra's check; the
   builder's proposal, **confirmed by the founder the same day: yes**)* Some messages "From Connect" also make
   one notification for each of the person's phones, written in the same database step as
   the message and its email. It says only that sentence.
   - **Which ones: a short list of causes, each for one kind of receiver, and nothing else.**
     For a host: a bank dispute over a call's payment that waits for her choice; the notice
     of money she owes back for a call, and our answer to her objection; a collection Connect
     started for her, unless it held nothing but other earnings (part 16, decision 5). A
     collection the founder made for a closed host makes none: she cannot sign in. For a customer: that his report after ending a call did not change its
     charge (plan 51's guard). A membership counts as a call here only while memberships
     are on for the apps.
   - **Never:** anything that is *about* a contribution or a tip, even though the sentence
     names nothing: a bank dispute over one, money owed back for one, a collection of
     nothing else. (The test is what the message is about. A message about a call stays one
     when a contribution happened to be collected in the same collection.) and anything written to the team (the founder's own messages, which lead to
     the admin pages).
   - **The cause is looked at before the row is written, and again when it is sent and when
     it is touched:** is this still that person, is the thing still theirs and still of an
     allowed kind. One bank dispute can stand behind several amounts; touching the
     notification leads only to what is the signed-in person's own.
   - **Touching it** opens the app, which says "Connect has written to you. The message is
     in your email, and on your Messages page on the website." The apps have no screen for
     these messages (part 17b, "Not in this part"). Two exceptions: once part 16b is
     built, a message about money owed back for a call opens that part's screen; and once
     part 16c is built, one about a bank dispute that waits for her choice opens the
     dispute's screen, after the server has said that it is still hers, still one the app
     shows, and still waiting.
   - *Why at all:* two of these have a deadline. A host's time to choose how a bank dispute
     is answered is short (at most 24 hours from the moment she is asked, less when the
     bank's own deadline is near, and sometimes she is not asked at all; if she is asked and
     does not choose, Connect sends its proof), and nothing is
     taken back before 14 days after its notice arrived (she can object while the debt is
     in the state its notice puts it in, "told"; the 14 days are the earliest taking, not
     an end of that right).
   - **A notification never counts as "the notice arrived".** Only the email's delivery
     report starts the 14 days, as today; the time for a bank dispute's choice is the one
     the server has stored for it (`askUntil`), which starts when she is asked, can start
     afresh when the bank's question turns into a dispute, and does not wait for anything to
     be delivered.
2b. **Emails that stay emails only** *(added 27 November; the builder's)*: an account paused,
   by a person or by the app, and the warning about low ratings. The app shows the paused
   screen as soon as it is opened, in the words part 09a, decision 3, gives it (never the
   stored reason; part 18), and a locked screen is no place
   for either. Of the emails about a membership paused with an account, only the one that
   asks something of the member (the way to resume, sent when both accounts are open again)
   belongs to the kind "a membership needing the member" above, and only while memberships
   are fully on for the apps: in the middle position nothing in the app may say where to
   start paying again. The email that only says "it was paused" makes no notification.
   Cancelling within 14 days makes no notification (part 13c, decision 9).
3. **Checked again at the moment of sending:** is this still that person's phone and are
   they still signed in on it; for the host's own prompts about a request (it is waiting,
   it is about to run out), is the request still waiting; the call not cancelled; are
   reminders still wanted; is the thing still switched on. A notification about something
   that is over is not sent. For an instant request the notification is also given a
   lifetime no longer than the time left to answer.
4. **What a notification says on a locked screen gives nothing away:** no name, no amount, no
   reason, no note. "Someone is asking for a call now." "You have a call in an hour." The name
   and the rest are shown after the app is opened. (Apple's rule 4.5.4 forbids private things
   in what is sent to a phone; it does not say names are fine, so they are left out.)
5. **The instant request's alert:** urgent; Connect's own sound, just under 30 seconds;
   vibration; on iPhone asked to be "time sensitive"; on Android a channel of its own for
   urgent alerts, which the person can change afterwards in the phone's settings. A second
   alert after one minute if the request is still waiting. The app removes the alert from the
   phone when it learns the request is over, where the phone lets it; touching an alert
   always asks the server where things stand first. Accept and Decline stay in the app.
6. **Asking for permission** happens when it first matters to the person (a host switching
   "available now" on; a customer after sending a first request), with one sentence on why,
   never at first opening. Saying no is respected: the app works without notifications, and
   "available now" then follows the website's rule (part 11).
7. **Sending goes through one small piece with a key-shaped hole.** With no keys nothing is
   sent and the rows wait, as emails do. The service is Expo's, which passes messages on to
   Apple and Google. What is known about it and built for: it answers at once that it *took*
   a message, and only later whether Apple or Google accepted it, so the helper asks again
   after about a quarter of an hour; an address reported dead is dropped; a busy answer is
   tried again more slowly; its limits on how many at once are kept. An address is dropped
   only when the service says that address is dead, not for any other failure. **A message
   taken is not a phone that rang,** and a message can arrive twice or never: nothing in
   Connect may assume otherwise. If the founder later prefers to
   talk to Apple and Google directly, the phones' addresses are of another kind and must be
   registered again; that would be its own small change.
8. **Signing out, or signing in as someone else on the same phone,** ends that phone's
   registration and whatever was still waiting to be sent to it, together with the sign-in.
   An alert already handed to Apple or Google can still arrive afterwards; that is one more
   reason every alert says nothing private, and the app checks who is signed in before it
   shows anything when an alert is touched.
9. **When this part is switched on** (keys present), part 11's second step comes alive for
   phones that allow notifications.

## How it is tried

- `notifications-check` grows: one "Connect has written to you" row per phone for each cause
  on decision 2a's list, written with its message or not at all, and none when the same
  message is written a second time under its key; **no row** for the same kinds of message
  about a contribution or a tip, for a message to the team, for a pause or a rating warning;
  a row whose cause is no longer allowed at the moment of sending is not sent; for each kind
  on the list, one row per phone, once; the kinds
  on the "never" list write none; reminders off means no reminder but still the notices that
  must come; a cancelled call and a signed-out phone get nothing at the moment of sending;
  a request that was answered while the host's prompt about it was still queued: the prompt
  is not sent, and the customer's "your request was answered" is; the locked-screen text of every kind is checked against what it must
  never contain (a name, an amount, an email address, a note).
- A stand-in for the outside service: taken and later accepted; taken and later reported
  as a dead address (the address is dropped); taken and later refused for any other reason
  (the address is kept); busy (tried again); never sent twice.
- On the Android test phone: notifications made by the phone itself (no outside service
  needed) show how each one looks and sounds, the instant request's sound and vibration on a
  locked screen included, with pictures.

## What cannot be tried here

A notification that really travels from the server to a phone (possible on the Android test
phone as soon as there is a Google account for it). iPhone's "time sensitive" behaviour.
Whether 2 minutes is enough for a phone in a pocket.

## Keeping the 4.9%

Notifications sell nothing, never mention contributions, tips or the diary, and are only
about the person's own calls (Apple forbids using them to advertise without consent).

## Astra's check (20 November 2026): "ready with changes", worked in

1. *The email outbox does not fit notifications,* and it keeps a count, not a record per try.
   Decision 1: two small tables of their own.
2. *"Wherever an email is written" was too loose:* some emails are gathered, one expires,
   the second alert has no email at all, and some must never be notifications. Decision 2.
3. *Check again at the moment of sending.* Decision 3.
4. *Apple's rule does not bless names on a locked screen.* Decision 4: no names.
5. *Expo's service says "taken", not "delivered";* its limits and its later answers.
   Decision 7.
6. *Signing out and switching accounts.* Decision 8.

## Brought up to date (27 November 2026)

Read again against the code on `main` after pull request 123. What changed in this plan:

1. *Connect now writes to people itself, with deadlines attached* (plans 46, 47, 50, 51).
   Decision 2a: one sentence that names nothing, for a short list of causes. Confirmed by the
   founder on 27 November.
2. *New emails about pauses and warnings* (plans 52 and 53). Decision 2b: emails only.
3. *An email's arrival is recorded for legal notices.* Decision 2a says a notification never
   stands in for it.
4. The line about messages between two people was added earlier the same day by the builder
   of part 17b; it stands.

This plan is read against the code once more on the day it is built.

## Astra's check of this update (27 November 2026): "not ready", worked in

1. *"Every message From Connect" took in messages about contributions and tips, and the
   team's own.* Decision 2a is now a list of causes and receivers, checked three times.
2. *Two clocks were mixed up:* the time for a bank dispute's choice (short, with a default;
   first written here as running "from the dispute's arrival", which the second check
   corrected: it runs from the moment she is asked, and the server stores it) and the 14 days before anything is taken (from the email's
   arrival; first written here as "14 days for an objection", which was wrong: she can
   object while the debt is "told"). Decision 2a says each.
3. *An email that only informs is not "a membership needing the member",* and the middle
   position of the switch must stay silent about paying. Decision 2b.

## Astra's second check (27 November 2026), worked in

1. *A collection can contain a call and still happen only because of a contribution.* First
   answered with "only when the calls alone would have caused it". **Withdrawn after the
   fourth check** (see the build plan, "The rule for the apps"): decision 2a now says simply
   that a collection of nothing but other earnings makes no notification.
2. *The time for a bank dispute's choice starts when she is asked, and is stored.* Decision 2a.
3. *"The paused screen with its reason"* said the opposite of part 09a. Decision 2b.

## Read against the code on the day it is built (29 November 2026): the code-level plan

By the builder of the phone apps, on `main` after parts 13, 13c and 13b (pull request 138).
Nothing is built yet: this section is checked first.

**For the founder, in short.** The website already writes an email for every event, in the same
database step as the event. Notifications are hung onto exactly those places: at a short list
of them, one more row is written for each phone the person has. A small loop in the helper
sends the rows, and looks once more before each one whether it is still true. Without your
Apple and Google accounts nothing leaves this Mac; everything is built and tried against a
stand-in. It is built in two pieces: the server first, then the app.

### 1. What is out of date in the plan

1. *Memberships are in the apps now* (parts 13, 13c, 13b), behind their switch, born "off".
   "A membership needing the member" follows `mayInApp` (`src/lib/app-door/rules.ts`): only
   in "on".
2. *Part 11 is built* with its first step only. Its second step (a period that lasts "until
   its time is up", kept alive by notifications) is NOT built in this part either: it needs
   real delivery to be worth anything. Decision 9 stays for the day the founder's accounts
   exist; this part only makes sure nothing stands in its way.
3. *Messages between two people* (part 17b) are not built: their line in decision 2 is built
   with part 17b.
4. *Kept times* (plan 56, part 15b): their three notices are built with part 15b.
5. *The instant request has no sound in the app today* (part 11): this part brings it.

### 2. The two tables (one migration, the next free number)

- **`app_phones`:** one row per app installation that allowed notifications: the person, the
  phone's notification address (unique), "ios" or "android", when it was registered and last
  seen, and when it ended (signing out, another person signing in on that phone, or the
  outside service reporting the address dead).
- **`phone_notices`:** one row for each event, for each phone, for each alert: the phone, the
  person, the kind (from the list in section 3), the event's key (the email's own key where
  there is one; unique together with the phone and the alert's number), what it is about (a
  booking's, call's, refund request's or membership's id, for looking again before sending
  and for where a touch leads), whether it is urgent, not to be sent before, not worth
  sending after, and the sending's own columns as the email outbox has them (status, tries,
  next try, lease, the outside service's ticket, when to ask for its receipt, last error).
  No text is stored: the words of each kind are fixed in one words file.

### 3. Where the rows are written: one writer, called at a fixed list of places

One function, `queueNotice(tx, { to, kind, key, about, urgent?, notBefore?, expiresAt? })` in
a new `src/lib/notifications/phone-notices.ts`, writes one row per open phone of that person,
in the caller's database step, and nothing when the person has no phone. It is called
directly beside the email it belongs to. Nothing else writes a notice.

| Kind | Written where the email is written | To |
| --- | --- | --- |
| `now_request` (urgent; and a second alert one minute later) | an instant request is sent (`queueBookingEmails`, "sent", for a request with a "now" period) | host |
| `requests_waiting` | the host's gathered email about new requests (`src/lib/booking/jobs.ts`, key `requests:…`) | host |
| `request_answered` | "accepted", "declined", "passed_over", "ran_out" | customer |
| `request_expiring` | `writeRequestReminders` (key `expiring:…`) | host |
| `reminder` | `writeCallReminders`: a day before, an hour before, "it's time" (not written when the person switched reminders off) | both |
| `refund_asked`, `refund_answered` | `queueRequestEmail`, `queueAnswerEmail` (`src/lib/refunds/emails.ts`) | host, customer |
| `card_failed` | "card_problem", "card_reminder" | customer |
| `membership_needs_you` | a monthly payment that did not go through (`month-failed:…`), and the way to resume after an account pause (`membership-can-resume:…`) | member |
| `connect_wrote` | `tell` (`src/lib/messages/messages.ts`), only when the caller names one of the causes of decision 2a | the person told |

- The second alert of an instant request is a second row with "not before" set one minute on
  and the same end as the request.
- `tell` gets one optional argument, `cause`, from a closed list (a host's bank dispute over a
  call that waits for her choice; money a host owes back for a call, and the answer to her
  objection; a collection that held a call's money; a customer's report after ending a call).
  Callers that are about a contribution or a tip, and messages to the team, pass none, and
  no row is written. The list of callers is in the check script.
- Nothing is written for: contributions, tips, the diary, followers' emails, admin and
  sign-in emails, a pause or a rating warning, a cancellation within 14 days.

### 4. What a notification says

One words file, `src/lib/notifications/phone-words.ts`: for each kind a title and one sentence
with no name, no amount, no reason and no note ("Someone is asking for a call now.", "You
have a call in an hour.", "Connect has written to you."), pinned by a test that also looks for
an email address, a dollar sign and a digit followed by "minutes". The row's kind and what it
is about travel with it as data, so the app knows what to ask the server when it is touched.

### 5. Sending: a loop in the helper, and one more look before each row

`deliverPhoneNotices(now, transport)` in `phone-notices.ts`, called from `worker/closer.ts`
beside `deliverEmails`, built like it (claim with a lease, a count of tries, slower after a
busy answer). Before a row is handed over, `stillWanted(row)` looks again:

- the phone is still that person's and has not ended; the person is not closed;
- for `now_request`, `requests_waiting`, `request_expiring`: the request is still waiting (for
  `now_request` also: the period it was asked in is still the host's running one);
- for `reminder`: the call is not cancelled and reminders are still wanted;
- for `membership_needs_you`: memberships are fully on for the apps, and the payment is still
  open (or resuming is still possible);
- for `connect_wrote`: the cause is still that person's and still of an allowed kind;
- the apps' switch for "available now" for `now_request`.

A row that is no longer wanted is marked so and never sent. A row past its end is dropped.

**The outside service is Expo's.** The transport is one small function with a key-shaped hole:
with no setting (`PHONE_NOTICES=on`, and Expo's access token if the project asks for one)
nothing is sent and the rows wait, as emails do without their key. As decision 7 says: a
"taken" answer is recorded with its ticket; about a quarter of an hour later the helper asks
for the receipt; "the address is dead" ends that phone; any other refusal keeps it; a busy
answer is tried again more slowly; at most 100 rows a request. **The exact shape of Expo's
answers is read in its documentation on the day this is built, not from memory.** For
`now_request` the row carries a lifetime no longer than the time left to answer, the urgent
priority, the sound's name and Android's urgent channel.

### 6. The app's addresses (`src/app/api/app/phones/`)

- `POST …/phones`: registers this installation's notification address for the signed-in
  person (`{ address, platform }`). If the address is another person's row, that row ends
  first (signing in as someone else on the same phone).
- `POST …/phones/end`: ends this installation's row (`{ address }`), and marks what was still
  waiting for it as no longer wanted. Called by the app before it signs out; the server's own
  sign-out step ends the rows of that sign-in's phone too, where it knows the address.
- No address hands out anything about a notice: touching one leads to a screen that already
  asks the server where things stand (a request's screen, a call's page, a refund's box, the
  membership's screen), or to the one sentence about a message from Connect.

### 7. The app (second piece; needs new packages and a rebuild of both test apps)

- `expo-notifications` (and what it needs) is installed; `mobile/app.json` gets its plugin,
  the sound file and Android's channels ("Calls right now", urgent, with Connect's sound and
  vibration; "Your calls", ordinary).
- **Asking for permission** only at the two moments of decision 6, with one sentence first; a
  "no" is kept and not asked again by the app.
- The address is registered after permission and after each sign-in, and ended before
  sign-out.
- **Touching a notification** never shows anything by itself: the app looks who is signed in,
  then opens the screen for what the notice is about, which asks the server.
- **The instant request:** the urgent channel, the sound (just under 30 seconds), and, in the
  app, removing the alert from the phone when the request is seen to be over.
- A plain sound when a request arrives while the app is at the front (part 11 only vibrates).
- For the walk: a button on the test build only that makes the phone itself show each kind,
  so that the look and the sound can be seen and heard without an outside service.

### 8. What is NOT built in this part

Real delivery (the founder's accounts); part 11's second step; notices for messages between
two people, kept times and money owed back (parts 17b, 15b, 16b, 16c bring their own, on this
part's writer); a screen in the app for messages from Connect; any setting for choosing which
notifications to get, beyond the reminders switch that exists and the phone's own settings.

### 9. The check script

`scripts/notifications-check.ts` grows by the cases of "How it is tried", with a stand-in
transport: each kind writes one row per phone, once, in the same step as its email, and none
for a person without a phone; the "never" list writes none (each named place is played); the
second alert; every "no longer wanted" case of section 5 at the moment of sending; reminders
off; a signed-out phone; another person signing in on the same phone; taken and accepted;
taken and reported dead (the phone ends); taken and refused otherwise (the phone stays); busy
(slower); never twice; the words of every kind against what they must never contain; and the
two addresses (somebody else's address, a paused person, the apps' door closed).
It cannot cover: a notification that really arrives, a locked screen, the sound.

### 10. Questions for the checker

1. Is "beside the email" the right place for each kind, or does any of them need its own
   moment (the gathered requests email is the one that is made later than its event)?
2. The second alert as a second row with "not before": is anything simpler safe?
3. Is anything in sections 2 to 6 more than decisions 1 to 8 need?


## Astra's check of the code-level plan (29 November 2026): "not ready", worked in

Where this section and the code-level plan above disagree, this section wins.

1. *A phone's row was not tied to the sign-in it was made in.* A password reset on the
   website, a password change on another device, a closed account or a sign-in that simply
   ran out (30 days) would all have left the phone getting alerts. **Changed:** `app_phones`
   also holds the id of the sign-in (the server's own session) it was registered in. Before
   every sending, that very sign-in must still exist, be that person's and not have run out.
   An address is unique among the rows that are open, so the same phone can register again.
   Ending a row, and a late "this address is dead", are for that one row.
2. *Signing out while offline.* The app signs out on the phone at once, also when the server
   cannot be reached, and tidies an unfinished sign-out at its next start. **Changed:** ending
   the phone's row is part of that shared sign-out path, not of the button; an end that could
   not be sent is kept on the phone and sent when the server is reached again; and when the
   app's opening question answers "nobody" or "another person", the row is ended. **The
   limit that stays** (part 17b says the same): until the server hears of an offline
   sign-out, it can still hand over one more alert, which names nothing.
3. *Touching an old alert could open it for the wrong person.* Maya gets "your refund request
   was answered", signs out, and Hana, the host of that same call, signs in on the phone:
   the call's screen is rightly open to both. **Changed:** an alert carries only an id of its
   own that says nothing. One small address, `POST /api/app/phones/notice`, looks it up: for
   the signed-in person, on this phone's own row, if the thing is still theirs and still of
   an allowed kind, it answers with where to go (or with the one sentence for a message from
   Connect); otherwise "not found", and the app opens its home. The exact debt, dispute or
   collection stays on the server.
4. *"A refund request was answered" has more than one way of happening:* answered before the
   charge, refused or closed after it, and a refund or time given back that answers a
   request still marked "asked". **Changed:** one `refund_answered` per request and phone, at
   the first of these, by the rule the code already has for "is it answered"
   (`src/lib/refunds/requests.ts`). A refund nobody asked for writes none.
5. *An offer of less membership time needs the member's answer* (without one the membership
   pauses when the month ends). **Added** to `membership_needs_you`: once per offer, where
   the offer's email is written (`src/lib/booking/calendar.ts`), only while memberships are
   fully on for the apps, and looked at again before sending (the same offer, still
   unanswered, its time not over). An invitation is not this kind: its receiver was never a
   member.
6. *The booking emails serve more cases than the table named.* **Changed:** a kept time's
   automatic "accepted" writes no `request_answered` (there was no request to answer);
   `card_failed` is only for a booked call, not an instant one; an instant request that
   another one overtook ("passed over") writes its `request_answered` where that happens
   (`endWaiting` in `src/lib/booking/bookings.ts`), with no new email. A member's own booking
   emails write none (they are not on decision 2's list).
7. *One cause no longer exists:* plan 57 removed the message about a report after ending a
   call. **Removed** from the causes. And the host's notices of money owed back and the
   answer to her objection ARE built here, as the one sentence; only their own screens wait
   for parts 16b and 16c (section 8 above said otherwise).
8. *Which callers of `tell` give a cause* (seven calls in four files today): the host's
   message about a bank dispute, only when it asks her to choose, for a call's payment or a
   membership month while memberships are on for the apps; the host's notice of money owed
   back (also the older-agreement letter that says she owes it, and a notice sent afresh) and
   the answer to her objection, for a call or a member call; and the result of an automatic
   collection for an open host. The customer's dispute message, the kept-time messages (part
   15b brings its own), a late failed refund, and every other follow-up write none.
9. *The look before sending, kind by kind,* is taken as Astra's table gives it, at the moment
   of the handing over: the gathered requests alert only while one of ITS requests still
   waits; the instant alert only in the same period that is still alive, with the pair still
   allowed to act; a reminder keeps its kind (a day, an hour, "it's time") and the end the
   email has, and is not sent after a call was cancelled or ended early; `card_failed` only
   while that booking's own payment still waits and its time is not up; the refund prompt
   only while unanswered; an "accepted" not for a call that was cancelled since; a dispute
   by the server's own `canChoose` and stored time.
10. *The phone's side.* Android's two channels are made by the app when it starts, before any
    address is asked for (a notification that names a channel the phone does not have is not
    shown). The app already asks for Android's notification permission at "Join": the two
    places share one memory of having asked. "Never twice" means: one row per event, phone
    and alert, and no second handing over after a ticket was received; Expo itself may
    deliver twice or never. **The app has no Expo project id yet,** so a real address cannot
    be fetched: registration is tried with a stand-in address, the look and the sound with
    notifications the phone makes itself, and fetching a real address stays switched off
    until the project and the founder's accounts exist.

**Left as the plan has it:** *a collection that held a call's money and other earnings makes
its notification.* Astra read the brief's phrase "none that exists only because of one" as
stricter than that; the phrase was the builder's own and looser than the rule, which was
settled on 27 November after four checks ("a collection of nothing but other earnings makes
no notification").

**Smaller, taken:** `queueNotice` gets the alert's number and a reminder's kind; urgency and
words follow from the kind; a row is written only when its email (or message) was written
now, so an event is never told again to a phone registered later; a request that arrives
while the app is at the front sounds once, not once for the app's own look and once for the
alert; part 13b's line about a host being alerted when a member joins or cancels is wrong
(decision 2 has no such kind) and is not built.

**The order of the build, as Astra proposes, in three pieces:**

1. *The base:* the two tables, registering and ending a phone with its sign-in, the lookup of
   a touched alert, the writer, the loop with the stand-in for Expo, and ONE kind end to end:
   the instant request with its second alert.
2. *The other kinds,* each with its writer and its look before sending.
3. *The app:* the package, the channels and the sound, asking for permission, registering,
   touching an alert, signing out, and the walk with notifications the phone makes itself.

## As built, first piece: the base, and "someone is asking for a call now" (29 November 2026)

Built by the plan's builder in the desktop session (the API credits were used up).

- **Two tables** (migration 0075): `app_phones` (a registration, with the sign-in it was made
  in, unique by address among the open ones) and `phone_notices` (one row for each event,
  phone and alert; no words are kept).
- **The signed-in person carries the sign-in's id** on the server (`src/lib/session.ts`); it is
  never sent to a browser or a phone.
- **`src/lib/notifications/phone-notices.ts`:** registering and ending a phone; `queueNotice`,
  the one writer; the look before sending (`phoneStands`: the phone is still that person's
  and the very sign-in still stands; `stillSo`: the thing is still so); `deliverPhoneNotices`
  and `checkPhoneReceipts`, the two halves of the loop; `noticeFor`, the lookup of a touched
  notification.
- **`src/lib/notifications/phone-words.ts`:** the fixed words of each kind (one kind so far),
  the two Android channels' names and the sound's name, pinned by a test.
- **`src/lib/notifications/expo.ts`:** the outside service behind one small interface, written
  from Expo's documentation as read on 29 November 2026. Nothing is sent unless
  `PHONE_NOTICES` is "on" (and Expo's access token is set where the project asks for one).
- **Three addresses** under `/api/app/phones`: register (for a signed-in person, a paused one
  too), `end` (for the phone itself, signed in or not: it names its registration's id and its
  address, and can only ever stop notifications), and `notice` (a touched notification: a
  screen's name, or "not found").
- **The one kind:** an instant request writes two rows for each of the host's open phones, in
  the step that sends the request (`src/lib/booking/bookings.ts`): one due at once, one a
  minute on, both ending with the time to answer. Before each is sent: the request still
  waits for her, its time is not up, the period it was asked in is hers and alive, the two
  may still act, and "available now" is on for the apps.
- **The helper** (`worker/closer.ts`) sends and asks for receipts beside the emails.

**Chosen while building (the builder's):**

- A row a helper left half-sent is taken again: a notification may arrive twice, and must not
  be lost for that. After the service has taken one, it is never handed over again.
- A whole request the service refuses outright is tried again a few times, more slowly, then
  given up; a busy service is tried again without that limit (the row ends with its own time).
- Ending a registration needs no sign-in, only the registration's id and address together.

**Checked:** `scripts/app-notices-check.ts` (new, 33 checks, with a stand-in for the outside
service): who may register; the same phone twice; another person on the same phone; the two
alerts and when each is due; what is handed over (the fixed words, only the notice's own id);
each look before sending (answered, switched off, no sign of life, the apps' switch, past its
time, the sign-in gone); ending a registration with the right and the wrong id and address;
busy, refused, accepted, never heard of again, a dead address at both moments; a touched
notification for her, for others, and after the request is over; and that nothing is sent
without the setting. `app-now-check`, `now-check`, `app-door-check` and `app-booking-check`
unchanged and green; lint, the type check and the unit tests.

**Not in this piece:** every other kind (second piece), and everything on the phone (third
piece): no package is installed yet, so nothing registers a phone but the check script.

## Astra's look at the first piece (29 November 2026): "not ready", seven points and seven smaller

**Taken:**

1. *A busy answer from the outside service was tried again only two minutes later,* which is
   the whole time a host has for an instant request; and a helper that died held its row for
   two minutes too. Now a failed try comes again after 5 seconds, then 10, 20 and so on, and
   a row is held for 20 seconds at most. (Astra's point 4.)
2. *Rows were looked at in a batch and handed over together,* so a phone that changed hands
   or a request that was answered while later rows were looked at could still be sent to.
   Now each row is looked at and handed over by itself, at the clock of that moment, and
   carries the moment it ends (not a count of seconds). (Point 3.)
3. *The loop waited behind the emails,* so a slow email service could use up an alert's two
   minutes. It has a loop of its own in the helper. (Point 5.)
4. *A touched notification was not tied to the phone it was sent to,* only to the sign-in.
   The phone now sends its own registration's id with it, and that must match. (Point 2.)
5. *"Stop sending here" was refused to a copy of the app that had become too old* while the
   phone was offline. That one address is now open to an old copy too. (Point 6.)
6. *The check script* first makes sure the app it asks runs on its own database, and its
   stand-in only ever takes this run's own rows. (Point 7.)
7. *Smaller:* a registration's id that is no id is answered like any other; when asking for
   receipts fails, the rows are asked about later and not on every round, and are left as
   unknown after a day; an answer of the service that does not fit is not applied; both
   forms of an address that Expo knows are taken; several checks of the script no longer
   pass on nothing.

**Left as it is, with the reason:**

- *Someone who is signed in and knows another phone's address could register it as theirs*
  (point 1). A phone's address is known to that phone, to the outside service and to
  Connect, and to nobody else; whoever holds it can already send that phone notifications
  through the outside service itself. Asking the old phone to confirm a handover is more
  than this needs. If addresses ever leak, Expo's own "access token" setting is the answer,
  and `expo.ts` already sends one when it is set.
- *Smaller:* two phones registering the same new address in the same instant (one of them
  gets an error and tries again); the script's failure lines print an error's own words.

**Checked again after these:** `app-notices-check` (35 checks, with the retry played at its
own scheduled time, a touch from another phone of the same person, and the true "very
sign-in" comparison), `app-now-check`, `app-door-check`; lint, the type check, the unit tests.

## As built, second piece: the other kinds (29 November 2026)

Built by the plan's builder in the desktop session. Nothing new in the database: the first
piece's two tables carry every kind.

**Nine more kinds, each written beside its email and only when that email was written now:**

- **Requests waiting** (host): with her gathered email about new requests
  (`src/lib/booking/jobs.ts`). Before it is sent: one of the very requests it was written
  for still waits for her. Touched, it opens her list of requests.
- **A request about to run out** (host): with that reminder (`reminders.ts`). Not sent to a
  host who switched reminders off or was paused since.
- **A request answered** (customer): accepted, declined, ran out, and an instant request that
  another one overtook. The sentence does not say which; the app does. Not written for a kept
  time, which is accepted by itself. A "yes" is only sent while the call it made still
  stands. Touched, it opens that booking.
- **The three reminders of a call** (both): a day before, an hour before, "the room is open",
  each with its own sentence. Not sent for a cancelled call or after reminders were switched
  off. Touched, it opens the call.
- **A card that needs attention** (customer): for a booked call only, while its payment
  still waits for a card and there is still time to pay.
- **A refund asked for** (host), while it still waits for an answer; **a refund request
  answered** (customer), once, whichever way the answer comes. Both open the call's results.
- **A membership that needs its member** (member): a monthly payment that did not go through,
  the way to resume after a pause, an offer of less time. Only while memberships are fully
  on for the apps, when written and again when sent.
- **"Connect has written to you."** (host): see below.

**"Connect has written to you", as built.** Three causes, all for a host, and nothing else:
a bank dispute's message that asks her to choose (`src/lib/disputes/record.ts`; not worth
sending once her time to choose is up, and it leads nowhere once she has chosen); the notice
of money she owes back and our answer to her objection (`src/lib/disputes/takeback.ts`: the
messages "owed", "waiting" and "answered", and each of them sent again; not "your objection
was taken", "called off", "taken" or "settled"); and what a collection the helper started for
her really sent (`src/lib/payments/uncollected.ts`).

- **What it is about decides** (`mayWriteAbout`, `mayWriteAboutCollection` in
  `phone-notices.ts`): a call, paid by card or with a member's time, yes; a membership
  month itself, only while memberships are fully on for the apps; a contribution or a tip,
  never. A collection counts
  when it held at least one share that may be pointed to. Asked when the row is written,
  again before it is sent, and again when it is touched.
- **Touched,** the app is handed the sentence to show: "Connect has written to you. The
  message is in your email, and on your Messages page on the website."
- **Two things differ from the plan above.** The row is written by the three callers, right
  after `tell` says that the message was written now, and not inside `tell`: `tell` stays
  free of everything about phones. And the one cause for a customer (a report after ending a
  call that did not change its charge) is gone, because that message is gone: since plan 57
  a report never changes what a call is charged.
- A collection the founder makes for a closed host writes no message through `tell` at all,
  so it makes no notification either.

**Chosen while building (the builder's):**

- One notification for the answer to a refund request, however many ways the answer is told.
- A reminder to a host about a request, and the reminders of a call, follow the person's own
  "reminder emails" setting: there is no separate setting for phones yet (the third piece
  brings the phone's own permission).

**Checked:** `scripts/app-notices-check.ts` (66 checks): each kind is written once, for the
right person's phone only, says its fixed words and nothing of the person, the amount or the
reason, is not sent once it is no longer so, and leads to the right screen for its owner
alone. "Connect has written to you" is checked where the real thing is played, with a phone
given to the host by a small helper (`scripts/phone-probe.ts`): a real test dispute that
asks the host to choose (`dispute-answers-check`), a real refund after collecting with an
objection and its answer (`owed-check`), a real collection by the helper (`payments-check
--payouts`), and, for "never", a real dispute over a tip and money owed back for a tip
(`tip-check --payouts`). Also green: `refunds-check`, `app-refunds-check`, `booking-check`,
`app-requests-check`; lint, the type check, the unit tests.

**Not in this piece:** everything on the phone (third piece). Notifications about a message
in a conversation come with part 17b.

## Astra's look at the second piece (29 November 2026): "not ready", five points and five smaller

Astra found no way for a notification to reach another person's phone, and none that gives
away a contribution or a tip. The points were about notifications that come when they are no
longer quite true.

**Taken:**

- *"Your refund request has an answer" for a refund that is no answer* (point 1). Maya's
  host starts a refund, Maya asks for one while it is on its way, and the refund then goes
  through: her phone said "an answer", and the call's page still showed her request as open,
  because a refund started before a request does not answer it. **Changed:** a refund writes
  the notification only for a request that still waits and that this refund answers by the
  page's own rule (`isAnswered`); the same rule is asked again before sending and when it is
  touched.
- *A gathered alert ended with the first request's deadline* (point 3). Two requests in one
  email, one to answer by noon and one by five: a phone that was off until one lost the
  alert, though the second request could still be answered. **Changed:** the alert is worth
  sending until the last of them runs out.
- *Smaller:* a host's "a refund was asked for" is not sent when nothing is left to give back
  (a review let the whole hold go); checks that passed for another reason were made to test
  what they say (the offer of less time, the tip dispute, "one" accepted alert, two labels).
- *One rule brought in line with the checked plan* (not Astra's, found while reading it
  again): money owed back for a call paid with a member's time counts as a call's.

**Left as it is, with the reason:**

- *A membership alert that is no longer exact* (point 2): the way to resume after the host
  switched her offer off, a payment alert opened during a later unpaid month, an offer
  touched after its time. Each is handed over within seconds of being written, a payment's
  and an offer's alert end with their own deadline, and a touch leads only to the
  membership's own screen, which asks the server and says what is true now.
- *"The room for your call is open" while joining is switched off for all of Connect*
  (point 4). The reminder email says the same at the same moment; that switch is for an
  emergency, and the call's screen says why nobody can join. A reminder touched after the
  call's end leads to the call's screen, which leads on to its results.
- *The check script runs the booking jobs and the reminder writers for the whole database*
  (point 5). So do the older scripts; none of these functions takes a list of people, and
  the script refuses any database not made for checking.
- *Smaller:* a touched "card needs attention" opens the booking, and the booking's screen is
  where the app's card step is; `phone-probe.ts` is not wrapped in "finally" (what it leaves
  behind after a crash is a made-up phone in a checking database).

**Checked again after these:** `app-notices-check`, `refunds-check` (with a phone for the
customer: a real late refund tells it once, a refund from before the request does not),
`app-refunds-check`, `booking-check`, `app-requests-check`; lint, the type check, the unit
tests.

## As built, third piece: the phone (29 November 2026)

Built by the plan's builder in the desktop session. One new package in the app,
`expo-notifications` (58.1.10, pinned like the others), so both test apps were rebuilt.

- **`mobile/src/lib/phone-notice-rules.ts`** (with tests): what can be decided without the
  phone. Which step the phone's registration needs once the server has said who is signed in
  (register, end, nothing); when the app may ask for permission; the id a notification carries;
  how the server's answer about a touched one becomes a screen; which notifications are the
  urgent kind.
- **`mobile/src/lib/phone-notices.ts`:** the part that talks to the phone.
  - *Android's two channels* ("Calls right now", with Connect's own sound and a vibration;
    "Your calls") are made when the app starts.
  - *Asking for permission:* once, with one sentence first, at the two moments of decision 6:
    a host switching "available now" on (`lib/now.tsx`), a customer who has just sent a request
    (`app/book/[handle].tsx`). Whatever the answer, the step goes on. The camera check's "Join",
    which already asked on Android, shares the same memory of having asked.
  - *The registration* follows the app's opening question: registered for whoever is signed
    in and at home in the app, once the phone allows notifications; ended when that person
    signs out or somebody else is signed in. An ending the server could not be told is kept on
    the phone and sent the next time; ending needs no sign-in.
  - *A touched notification:* the app asks the server where it leads (`/api/app/phones/notice`,
    with this phone's own registration) and opens that screen, which asks the server itself.
    "Connect has written to you" shows the server's sentence. Anything else shows "That
    notification is no longer open." A touch made while nobody's screens are open is dropped.
  - *Someone asking for a call now:* while the app is at the front the urgent alert is shown
    without its sound (where the app's own look has put the request on the screen, the phone
    vibrates and sounds once, plainly); it is taken off the phone when the app sees that
    nobody is asking any more.
- **`mobile/assets/sounds/call_now.wav`:** Connect's own sound, 29 seconds (an iPhone plays
  its default sound for anything longer than 30). A soft two-note chime made by a small
  script; the file can be swapped for any other of that length.
- **The test screen "Notifications"** (test builds only): how things stand on this phone, and
  buttons that make the phone show a notification by itself.

**No real address yet.** Fetching the address notifications are sent to needs Connect's project
at the outside service and the founder's Apple and Google accounts. Until then a test build
registers a made-up address, every other copy registers nothing, and the iPhone app is built
without the entitlement for real notifications. `mobile/README.md` says what is switched on
when the accounts exist.

**Chosen while building (the builder's):**

- The two sentences before the phone's own question are the app's ("Your phone will now ask
  whether Connect may send you notifications. They tell you when…").
- The app asks once and never again, wherever it asked; before, the camera check could ask
  once each time the app was opened.
- Registering is for someone at home in the app; someone still at "18 and terms" is not
  registered until they are through it.

**On the phones (29 November 2026).** Android test phone: registered by itself on opening
(notifications were already allowed there); a sample notification on its channel; a touch
with a real row's id opens that call's screen; a row that leads nowhere says "That
notification is no longer open."; the urgent sample is not shown at the front, is shown on
the urgent channel with Connect's sound when away, and is taken off again; the plain sound
plays with nothing shown; signing out ends the registration on the server and signing in makes
a new one; as a host, switching "available now" on and off. iPhone simulator: the sentence,
then the iPhone's own question, "Allow", and the registration; a sample notification on the
lock-screen list and a touch that opens the call's screen; and, with pretend pushes handed to
the simulator from outside the app (the nearest thing to a real delivery): an urgent one is
not shown at the front, an ordinary one is, the urgent one is shown when away and taken off
again while the ordinary ones stay.

**Could not be tried here:** a notification that really arrives from the outside service, on
either phone; Connect's sound heard by a person (the emulators' sound was not listened to);
a locked real phone; signing out on the iPhone (it runs the same code as Android's).

## Astra's look at the third piece (29 November 2026): "not ready", six points and three smaller

**Taken:**

- *A registration whose answer was lost could never be ended* (point 1). The server made the
  row before the phone knew its id; if the answer was lost on the way and the person then
  signed out with no connection, the phone had nothing to name, and the server would go on
  sending to it. **Changed, on both sides:** the phone makes the registration's id up itself
  and writes it down before it asks; the server gives the row that id (`POST /api/app/phones`
  takes `phone`). A try the server never answered is made again under the same id, and is
  ended like any other when its person leaves.
- *A late answer could act on the next person's screens* (point 3). Maya touches a
  notification, signs out, and Hana signs in before the server's answer is back: the answer
  opened a screen on Hana's side. **Changed:** an answer is followed only while the screens
  of the person who touched it are still the ones open, and only with that person's own
  registration.
- *The permission question at "switch on"* (point 5) stood between the press and the
  switching, against that file's own order of steps. **Changed:** she is switched on first,
  exactly as before this part, and asked right after.
- *The permission question after a sent request* (point 4) could appear on another screen
  when the answer came back late. **Changed:** it is asked only where the app also moves to
  the sent request, for the person still on that screen.
- *The urgent alert could vanish at the front with nothing shown* (point 6): a host who
  switched on in a browser, with the phone open on another screen. **Changed, more simply
  than proposed:** at the front the urgent alert is shown like any other, only without its
  sound.
- *Smaller:* one permission question at a time; an owed ending is only taken away on the
  server's own "ended".

**Left as it is, with the reason:**

- *An owed ending is not sent the moment the connection comes back* (point 2), only when
  the app next asks its opening question: when it is opened, comes back to the front (also
  after the screen was locked), or somebody signs in. A phone left open, lit and untouched
  on the sign-in screen while the connection returns is the case that waits.
- *Smaller:* permission given at the camera check's "Join" registers the phone at the app's
  next opening question, not at once.

**Checked again after these:** `app-notices-check` (70 checks, with the phone's own id: used,
kept when asked again, not used when another row has it, ended without an answer ever read)
and `app-now-check`; the app's lint, type check and unit tests. On the phones again: both
registered afresh under ids of their own making, which the server's rows carry; on the
iPhone a pretend urgent push at the front shows as a banner, and a touched banner opens the
call's screen.
