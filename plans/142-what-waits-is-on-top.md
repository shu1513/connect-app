# Plan 142: what waits for your answer is on top, and a soft "no" in Messages

Asked for by the founder on 16 December 2026, after seeing plan 141 on a phone.

## What the founder saw and said

1. Under a request the host could not make, the link "Choose another time" is confusing: it
   reads as if the ended request could still be changed. (It only opened the host's page.)
2. A "no" should also reach the customer as **a message from Connect, with no email**, and it
   must never say the host "declined": "that sounds too harsh". **No harsh words anywhere.**
3. When a host proposes another time, the customer should see it **at the top of the home
   screen, right under "Upcoming calls"**.
4. The same for a host: when a customer proposes another time, she should see it **at the top of
   her requests**.
5. Messages from Connect should be in the phone apps too ("the complete way"). Today the apps'
   "Messages" tab holds only conversations between two people.

## The rules, with Ava (a customer) and Maya (a host)

**A. A request the host could not make.** Ava asked Maya for 22 December, 9:00 AM, and Maya said
no. For 24 hours Ava's row in "Your requests" reads "The host could not take it", with no link.
Ava also gets a message from Connect on her Messages page: "Maya Lopez could not make Dec 22,
9:00 AM. Nothing was held or charged." The message stays among her messages (the page shows a
person's latest 50), so weeks later Ava can still see it. No email is sent. The phone
notification stays as it is.

The same for the two other ways a request ends without a call: Maya did not answer in time, and
the time is no longer open (plan 135: Ava is never told that someone else was chosen). Each in
the soft words the app has today. (Extending the message to these two is my choice; the founder
named the first.)

**B. No harsh words.** Nobody is told that another person "declined", "rejected" or "refused"
them. Found so far:

- The email for a "no": "Your request … was declined." It goes away with rule A.
- When Ava asks a host for a call right now a second time, minutes after a "no": "You can ask
  again 10 minutes after they declined." New words without "declined".

Read for this plan and already soft, so they stay: more time during a call ("Maya cannot add
time now. The call ends as booked."), a membership offer ("Ava said no to less time", "said
'No thanks'"), proposed times ("none of these times work"), and the phone notification for a
"no" ("Maya Lopez could not take your request"). Words about a bank or about Stripe ("Your bank
may have refused it") are not about a person and stay. Part 1 reads the texts once more while
building; anything else it finds is listed here. Words only: nothing the app does changes.

Left as they are, on purpose (my choice):

- A host's own buttons and confirmations ("Decline", "Declined. The customer has been told.",
  "You declined this request."): they name her own act, to herself.
- The Payment Terms, section 6.5 ("A request that is declined, passed over or not answered costs
  nothing"). Legal text: every change is a new version that everyone accepts again.
- The founder's own pages and the records kept in the database.

**C. A proposed time waits on top.** Whoever has to choose sees one row for it, above everything
else in their list, until they chose, said none works, or the time to choose is over:

- Ava, in "Your requests" (right under "Upcoming calls"): "Maya Lopez proposed another time",
  with "Choose a time". It opens the page that exists for choosing. This holds when Maya answered
  Ava's request with other times, and when Maya proposed to move a booked call.
- Also for Ava: one time that Maya is keeping for her (Maya answered with a single time, or kept
  a time for her). "Maya Lopez is keeping Dec 23, 10:00 AM for you", with "Book it", which opens
  the booking page that exists for a kept time. To Ava it is the same thing as proposed times,
  and today it is in Messages only. (Added after the helper's read; my choice.)
- Maya, at the top of "Requests for you" on her home page and at the top of her list of
  requests: "Ava Chen proposed another time", with "Choose a time". A customer can propose only
  for a booked call, so that is the only case.

No new box, no new page: a row in the lists that exist. The proposal stays in Messages too.

Three things that keep these rows honest:

- **Only what can still be chosen.** A row is shown only while the page it opens would offer at
  least one time: not across a block, a pause or a closed account, and not once every time has
  passed. The page's own question decides (`proposalPage` gives `canChoose` and `starts`).
- **Never twice.** When Ava chose one of Maya's times and left before saving her card, she has a
  request at its card step ("Finish"). While that row stands, the proposal's row is not shown.
- **A list with only such a row is not empty.** "Your requests", "Requests for you" and a host's
  list are drawn, counted and never say "nothing is waiting" when a proposed time is all there is,
  on the website and in the apps.

**D. Connect's messages in the phone apps.** On the website the Messages page has two lists:
conversations between two people, and "From Creator Blvd". The apps have only the first
(plans/45-phone-apps/17b left the second out, "as a small part of its own"). This is that part:
the apps' "Messages" tab gets one entry at its top, "From Creator Blvd", with the number of new
ones. It opens a list of Connect's messages, newest first: the subject, the words, the day. A
message about something the apps have a screen for (a call, proposed times) has a button to it;
the others have none. Opening the list marks them read, as on the website.

**Only the messages about calls.** Some of Connect's messages are about a tip or a contribution,
and the apps never show those (the stores' rules, plan 39). They cannot be told apart by their
kind alone: a message about a bank dispute, a take-back or a failed refund can be about a call
or about a tip. So the apps show only the kinds that are always about a call: a request the host
could not make (rule A), proposed times, and a kept time. Every money kind (a bank dispute, money
owed back, a refund that failed, earnings sent or come back, a host's move to another country)
stays on the website and in its email, as today. That is my choice, to keep this part small; the
founder can ask for more kinds later, each looked at against plan 39.

The list of kinds is applied before anything else: before the 50 that are shown, before the
number of new ones, and before anything is marked read. Opening the list in the app marks only
what the app showed. An app from before this part gets no number it could not clear.

## Parts

1. **Website: the soft "no".** Rules A and B, and the link "Choose another time" leaves the row.
2. **Website: a proposed time on top.** Rule C on the home page and on a host's list.
3. **Phone apps: the rows.** The link leaves the row; rule C on the home screen and a host's list.
4. **Phone apps: Connect's messages.** Rule D.

Each part goes through the build flow by itself.

## How (short)

- A message without an email. The phone notification hangs on the email's row
  (`src/lib/booking/emails.ts`, `customerTold`), so that row is still written, under today's key,
  and stopped at sending, as plan 140 did (`cutFromEmail` in `src/lib/notifications/delivery.ts`).
  The message is written beside it in the same database step. Not through `tell()`
  (`src/lib/messages/messages.ts`): that one insists on a message and an email written together,
  and a request whose email was written before this change has no message; the step must not
  fail for it. Only requests for a later time: a call asked for right now stays as plan 140 left
  it. No "Connect wrote" notification is added: the one about the answer is enough. No new table,
  no new column.
- **Which goes live first does not matter much.** The helper is what sends emails. It stops one
  of these only when a message stands under the same key, so an email from before this change
  still goes. If the website is live before the helper, the first few "no"s are a message and an
  email (in the new, soft words) until the helper follows.
- The link "Choose another time" must also go for people who have not updated their app: the
  server keeps sending the link's words (an installed app refuses the whole box without them)
  and sends no host to open, so the app draws no link.
- Two sentences about emails are put right with rule A: "Older ones were emailed to you" under
  the 50 messages, and "Emails about things that happen (an answer to a request …) are always
  sent" on the Account page.
- The rows of rule C: one question for the open proposals a person has to choose from
  (`time_proposals`: the chooser is the one who did not propose), read by `gatherHome` and by the
  host's list, and sent to the apps field by field (`src/lib/app-door/home.ts`).
- Rule D: a door for the list (`/api/app/messages`) over `messagesOf` and `markShown`, and a
  screen in the apps.

## Part 1 as built (the website's soft "no")

- **The message** (`src/lib/booking/emails.ts`, `noInMessages`): for a request for a later time
  that the host could not make, did not answer in time, or whose time is no longer open. Its
  title is the email's old subject; its words are one or two sentences: "Maya Lopez could not make
  Tuesday, December 22 at 9:00 AM PST. You are welcome to ask for another time. Nothing was held
  or charged." (The middle sentence is plan 101's rule 10: a "no" is a no to that time, not to
  the person.) It has no button.
- **No email** (`cutFromEmail` in `src/lib/notifications/delivery.ts`): the email's row is still
  written, and stopped at sending when a message stands under its key. The phone notification is
  written with the row, as before.
- **Words.** "was declined" is gone with the email. Asking a host for a call right now again,
  within 15 minutes of a "no": "This host cannot take your call right now. You can ask again 15
  minutes after your last request ended." (before: "… is not taking calls from you right now …
  after they declined").
- **The link** "Choose another time" is gone from the home page's row. (The apps: part 3.)
- **Two sentences about emails:** the Messages page no longer says "Older ones were emailed to
  you", and the Account page says "a request for a later time that was accepted" where it said "an answer to a
  request for a booked call".
- Not changed: a call asked for right now (plan 140 cut its emails; no message is written for
  it), a member's booking that was not made (its own email), and the host's own words.

## What the helper's read of part 1's code changed

Five points. Taken, four: a free request's message no longer speaks of card details that were
never asked for; a request that ended because the host stopped hosting says that she is no longer
available, without "You are welcome to ask for another time"; the Account page's sentence says "a
request for a later time that was accepted" (a call right now is not emailed); a check that
claimed more than it looked at. Not taken: two messages written in the very same moment at the
edge of the 50 that are shown (an old, rare point of the Messages page, not of this part).

## What CodeRabbit's read of part 1 changed (#463)

One point, not taken: the Messages page shows the latest 50 messages, and when all 50 are on the
page, older ones that were never opened count as read. A "no" has no email now, so a person who
gets more than 50 newer messages from Connect before opening Messages once would never see it.
That needs a way to page through older messages; left out as too much for a case this rare (the
phone notification and the home page's row say it too). Noted in "What this leaves out".

## Part 2 as built (the website's top rows)

- **One reader** (`src/lib/booking/waiting-choices.ts`, `choicesWaitingFor`): the open proposals
  in which this person is the one who chooses, and the open times a host keeps for them. Each is
  asked of the page it opens: `proposalPage` (`canChoose` and at least one start) and
  `keptTimeToBook`. `gatherHome` reads it once, for the website and (part 3) the apps.
- **Ava's home page**, "Your requests": the rows come first. "Maya Lopez / Proposed another time"
  with "Choose a time" (the proposal's page); "Noor Haddad / Keeping Dec 27, 11:00 AM for you"
  with "Book it" (the kept time's booking page). The list is drawn when such a row is all there
  is, and the search box for someone with nothing is not.
- **Maya's home page**, "Requests for you": "Ava Kim / Proposed another time" with "Choose a
  time", above the sentence that counts her requests. The box is drawn for such a row alone.
- **Maya's requests page**: the same row on top; the number in the title counts it, and "Nothing
  is waiting for your answer" is not said while one is there.
- **Never twice:** a kept time that a request at its card step stands for ("Finish") has no row,
  and neither has the proposal it was chosen from.
- Not built here: the phone apps (part 3). The calendar does not mark these rows: a proposal has
  no single time, and a kept time's booking page shows its time.

## What the helper's read of part 2's code changed

Five points. Taken, three: a time kept for Ava at which she already has a request or a call of
her own gets no row (its booking page would have no button); two checks made stricter. Not taken:
fewer database questions per proposal (a proposal is rare, and someone with none pays two short
questions); "See all 6 requests" on the home page beside "Requests for calls (7)" on the page it
opens (the first counts requests, the second counts the proposed time too, as rule C asks).

## What CodeRabbit's read of part 2 changed (#464)

One point, taken. A time Ava chose from a proposal was never a row of its own: it counted as
the proposal's row, or as the request at its card step. With neither (she chose the last time
and never got through the card step) nothing was left on her list. Now such a time has its own
row, "Keeping ... for you" with "Book it".
## Part 3 as built (the phone apps' rows)

- **What the server sends** (`src/lib/app-door/choices.ts`, new): the rows of part 2, field by
  field, in the website's words. On the home screen: `ownRequests.choices` and
  `toAnswer.choices`. On a host's list of requests: `withChoices` (the rows, and a title that
  counts them); the old `title` and `empty` stay as they were for apps built before.
- **The link "Choose another time" is gone.** The app no longer draws it, and the server sends no
  host to open under an ended request, so an app built before loses the link too. The link's
  words are still sent: an installed app refuses the whole box without them.
- **The apps** (`ChoiceRows` in `mobile/src/home/own-requests.tsx`): the rows on top of "Your
  requests", of "Requests for you" (the box is drawn for such a row alone) and of the host's
  requests screen. "Choose a time" opens the proposal's screen; "Book it" opens the kept time's
  booking screen. A row that is not whole is left out (`choicesOf`), never the whole box.
- An app built before this part shows no such rows (it does not know them); nothing else changes
  for it.

## What the helper's read of part 3's code changed

Three points, all about the check script (none about the app): its clean-up takes proposals away
before calls, an answer must be a real list before a missing part counts, and the two titles are
held against the number of requests listed. Taken.

## What CodeRabbit's read of part 3 changed (#465)

One point, taken: if the rows on top cannot be read, a host's list of requests is still sent
without them, rather than failing as a whole.
## Part 4 as built (Connect's messages in the phone apps)

- **Which messages** (`APP_MESSAGE_KEYS` in `src/lib/app-door/connect-message-rules.ts`): only
  the kinds that are always about a call: a request the host could not make, proposed times, and
  a time kept for the person. Never a message about money. That one pattern is asked before the
  latest 50 are taken, before counting, and before marking as shown
  (`appMessagesOf`, `appUnreadCount`, `markShownInApp` in `src/lib/messages/messages.ts`).
- **Two new addresses** behind the gate of the place "Messages": `GET /api/app/messages` (the
  list) and `POST /api/app/messages/shown { ids }` (the app says which ones it showed; only the
  person's own, only those kinds).
- **The entry** "From Creator Blvd" on top of the apps' Messages place, with "2 new" while some
  are new, and **its screen** (`mobile/src/app/connect-messages.tsx`): each message with its
  subject, its day, its words, and "Open" where the app has a screen for it (a proposal, a kept
  time, a call, a host's page).
- **The number on "Messages"** adds Connect's new messages to the conversations with something
  new. The server sends the two numbers apart (`count`, `connect`): an app built before reads
  only `count`, so it never shows a number it cannot clear.
- **The "Connect wrote" sentence stays true.** The screen that says "The message is in your
  email, and on your Messages page on the website" opens only for kinds that are emailed. A
  "no" to a request is no such notice: its own notice leads to the request.

## What the helper's read of part 4's code changed

Six points. Four taken: the number counts only among the latest 50, which are all the app lists
(an older unread one could never be cleared); a host's message that none of her times worked
opens the proposal's own screen, not her list of requests, which may be empty; an answer that
comes after the screen is gone changes nothing; the check's last look reads the new answers too.

Two not taken. A moved call's message can name the call's own hold: that is about a call, which
the apps show everywhere, and not about a tip or a contribution. "Open" stays on a kept time
that is over: as on the website, its screen says so.

## What CodeRabbit's read of part 4 changed (#466)

Four points. Three are one thing, taken: the new count of Connect's messages rides along with
answers that worked before it (the list of conversations, the alerts switch, a report of what
was shown). If it cannot be read it is now 0, and those answers are given as before.

One not taken: when messages are switched off for the apps while the new screen is open, what
is on it stays until the next reading (coming back to the app, or pulling down). Nothing new is
sent meanwhile, and asking again right after a refusal could turn into asking in a loop.

## What the helper's read of this plan changed

Eight points, all taken, in the shortest way: the message is not written through `tell()` and the
helper goes live first (1); the apps show only the kinds that are always about a call (2); a row
only while a time can still be chosen (3); the list of kinds comes before counting and marking
read (4); one kept time counts as a proposed time (5); never the same proposal twice (6); a list
with only such a row is not empty, and installed apps lose the link too (7); the two sentences
about emails (8).

## For the build to check

- Rule A cuts an email. Wherever the app says "the message is in your email" (the apps' screen
  after a "Connect wrote" notification says "in your email, and on your Messages page on the
  website"), that sentence must stay true for a message that has no email.
- Rule D: the list of kinds the apps may show is the one place that decides it, on the server.
- A message's stored words name a time on the reader's clock, as the email did.
- People with an app from before part 3 keep "Choose another time" until they update.

## What this leaves out

- A page of past requests. The message in Messages is the lasting record.
- A way to page through messages older than the latest 50 (CodeRabbit on #463).
- A declined row that goes away once it was seen: the app cannot know that it was seen. It stays
  24 hours.
- A message for a call asked for right now that the host could not take: Ava was watching its
  countdown, and its email was cut by plan 140 already.

## Whose decision

The founder's: points 1 to 5 above, "no email", "no harsh words anywhere", "the complete way".
Mine: removing the link (the founder asked what I recommend); rows in the lists that exist, not a
new box; the same message for "not answered in time" and "time no longer open"; what rule B
leaves as it is; the order of the parts.
