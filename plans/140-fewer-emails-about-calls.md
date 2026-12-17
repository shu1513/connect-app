# Plan 140: fewer emails about calls

The founder, 16 December 2026: "I don't want to annoy people with emails so I try to avoid sending
emails as much as possible". The founder's own list of what should send an email: a customer asks
a host for a call (the host gets an email); a host accepts or proposes a new time (the customer
gets an email); any problem with payments. I added what I thought was missing from it and named the
emails that could go. The founder: "Yes, cut them".

## No longer sent by email

Ava is a customer, Maya is a host.

1. "Your request to Maya was sent", to Ava, when she asks for a booked call. She has just pressed
   the button, and the page she lands on says it.
2. "You accepted a call with Ava", to Maya, when she presses "Accept". She has just pressed it.
3. "A request for a call runs out soon", to Maya, about two hours before a request ends unanswered.
4. "Ava wants a call with you now", to Maya. The request pops up wherever Maya is in Connect and
   rings on her phones.
5. "Maya is ready for your call now", to Ava.
6. "Maya could not take your call now", to Ava (declined, not answered in the 2 minutes, or Maya
   stopped being available).
7. Of the three reminders before a call, "Tomorrow: your call with …" and "Your room is open: call
   with …", to both people. "In an hour: your call with …" still goes.

(Later the same day, the founder: the reminder that stays is written any time between 60 and 30
minutes before a call, so for a call booked 45 minutes ahead "In an hour" is wrong. Its subject is
now "You have a call with Maya Lopez today at 2:00 PM EST" (the founder's wording; the time zone
and leaving "today" out for a call just after midnight are mine), and the phone reads "You have a
call soon." Where this plan says "In an hour", that reminder is meant.)

## Still sent by email

Everything else, as before. About calls that is: "You have a new call request" to the host; the
host's yes, her no, and her proposal of other times, to the customer; a request that was not
answered in time; a time that is no longer free; a call cancelled or moved, to both; a member's
booking and a booked kept time, to the host, who pressed nothing; the card that needs attention
and its reminder; "In an hour". Nothing about money, memberships, refunds, bank disputes, reports,
accounts or terms is touched.

## Phones are told as before

The apps' notifications do not change: a phone still gets "Tomorrow", "In an hour", "Your room is
open", "A request for a call runs out soon", the ring of a call now, and the answer to a request.
This plan is about email only.

## How it is built

Numbers 1, 2 and 4 are simply no longer written (`src/lib/booking/emails.ts`).

Numbers 3, 5, 6 and 7 are still written to the outbox and never sent. The reason: for these four
the outbox row is the once-only record of what happened, and the phone's notification is written
together with it. Without the row the notification would not be written, or would be written
again and again. So the email is stopped where every email is looked at once more before it goes
(`cutFromEmail` in `src/lib/notifications/delivery.ts`, and `reminderCutFromEmail` in
`reminder-rules.ts`). Such a row ends as "failed" with the reason "no longer wanted: not sent by
email (plans/140)". The founder's page "Emails" does not count these rows under "Failed in the
last 7 days", because nothing went wrong with them.

The switch on the Account page now reads "Email me a reminder before my calls" (it read "Email me
reminders before my calls and about requests"). It still also rules the reminders on a person's
phones, as the apps say under it. The apps read this label from the server, so they show the new
one without a new build.

Two more texts were put right, because they named emails that were cut. The sentence over that
switch said an answer to a request is always emailed; it now says "an answer to a request for a
booked call". The page behind the link in a reminder now asks "Stop reminder emails before calls?".

## Which points are mine

- Which emails stay beyond the founder's three. I proposed them and the founder agreed to the list
  as a whole: cancellations and moves, a no and a request that ran out, a member's booking and a
  booked kept time, and "In an hour".
- Keeping one reminder ("In an hour") out of three.
- The new label of the switch.
- Writing four of the emails and not sending them, in place of taking their writing apart.

## What this leaves out

- **A call now, and a person who is not looking.** Ava asks Maya for a call now and closes the
  page while she waits. If Ava has no phone app, nothing tells her that Maya accepted: she is not
  in the room when it opens. The same for Maya: with no phone app and Connect not open, she no
  longer learns by email that someone asked. (That email had 2 minutes to arrive and be read.)
- **A request that runs out.** A host without the phone app is no longer nudged two hours before
  a request ends unanswered. She got "You have a new call request" when it came.
- **The day before.** Someone without the phone app hears of a booked call again only an hour
  before it. A card that is not confirmed still has its own two emails, well before that.
- **Rows that are never sent stay in the outbox**, marked as above, like every other email that
  was not sent.
- **`scripts/now-check.ts` was not run** for this change: it needs a test host with payouts set
  up at Stripe. Its one changed line (no email to the host of a call now) was checked by a
  throwaway script against a private database instead.
- The Terms (section 15) are unchanged and still true: they say which kinds of email can be
  switched off, and promise no single email that was cut. For the lawyer: `docs/for-the-lawyer.md`,
  section 5.
