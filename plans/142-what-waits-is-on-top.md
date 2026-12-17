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
9:00 AM. Nothing was held or charged." The message stays, so weeks later Ava can still see it.
No email is sent. The phone notification stays as it is.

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
- Maya, at the top of "Requests for you" on her home page and at the top of her list of
  requests: "Ava Chen proposed another time", with "Choose a time". A customer can propose only
  for a booked call, so that is the only case.

No new box, no new page: a row in the lists that exist. The proposal stays in Messages too.

**D. Connect's messages in the phone apps.** On the website the Messages page has two lists:
conversations between two people, and "From Creator Blvd". The apps have only the first
(plans/45-phone-apps/17b left the second out, "as a small part of its own"). This is that part:
the apps' "Messages" tab gets one entry at its top, "From Creator Blvd", with the number of new
ones. It opens a list of Connect's messages, newest first: the subject, the words, the day. A
message about something the apps have a screen for (a call, proposed times) has a button to it;
the others have none. Opening the list marks them read, as on the website.

**Not every kind of message.** Some of Connect's messages are about a tip or a contribution, and
the apps never show those (the stores' rules, plan 39). So the apps show a message only when its
kind is on a short list of kinds that are known to be fine there: first the ones about calls,
requests, proposed times and kept times. The money kinds (a bank dispute, money owed back, a
membership) are looked at one by one in part 4, against plan 39 and the screens the apps have for
them; a kind that is not on the list stays on the website and in the email, as today. The number
on the tab counts only what the list shows.

## Parts

1. **Website: the soft "no".** Rules A and B, and the link "Choose another time" leaves the row.
2. **Website: a proposed time on top.** Rule C on the home page and on a host's list.
3. **Phone apps: the rows.** The link leaves the row; rule C on the home screen and a host's list.
4. **Phone apps: Connect's messages.** Rule D.

Each part goes through the build flow by itself.

## How (short)

- A message without an email: `tell()` (`src/lib/messages/messages.ts`) writes a message and an
  email as a pair under one key, and the phone notification hangs on the email's row. So the
  pair is still written, and the email is stopped at sending, as plan 140 did (`cutFromEmail` in
  `src/lib/notifications/delivery.ts`). No new table, no new column.
- The rows of rule C: one question for the open proposals a person has to choose from
  (`time_proposals`: the chooser is the one who did not propose), read by `gatherHome` and by the
  host's list, and sent to the apps field by field (`src/lib/app-door/home.ts`).
- Rule D: a door for the list (`/api/app/messages`) over `messagesOf` and `markShown`, and a
  screen in the apps.

## For the helper and the build to check

- Rule A cuts an email. Wherever the app says "the message is in your email" (the apps' screen
  after a "Connect wrote" notification says "in your email, and on your Messages page on the
  website"), that sentence must stay true for a message that has no email.
- Rule D: the list of kinds the apps may show is the one place that decides it, on the server.
- A message's stored words name a time on the reader's clock, as the email did.
- People with an app from before part 3 keep "Choose another time" until they update.

## What this leaves out

- A page of past requests. The message in Messages is the lasting record.
- A declined row that goes away once it was seen: the app cannot know that it was seen. It stays
  24 hours.
- A message for a call asked for right now that the host could not take: Ava was watching its
  countdown, and its email was cut by plan 140 already.

## Whose decision

The founder's: points 1 to 5 above, "no email", "no harsh words anywhere", "the complete way".
Mine: removing the link (the founder asked what I recommend); rows in the lists that exist, not a
new box; the same message for "not answered in time" and "time no longer open"; what rule B
leaves as it is; the order of the parts.
