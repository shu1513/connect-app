# Plan 149: tell me when a time opens

A plan only. Nothing here is built yet.

The founder, 19 December 2026: "say a customer wants to talk with a host but the host's
available times are all booked up for the hours that the customer can talk. should we have some
kind of notification system where on host's page, (if the customer is logged in), the customer
can choose to be notified when the host is available at certain times (customer selects the
time)?"

The founder first asked for this on 19 November 2026 ("notify me if certain host is available at
certain time"). Plan 30 set it aside as needing a plan of its own. This is that plan.

## How it is today

Bob wants to talk to Maya on a weekday evening. Her evenings are all booked. Her page shows him
the times that are open and nothing else, so he finds none that suit him. He can only come back
another day and look again. Nobody tells him when a call is cancelled or when Maya opens more
hours, and Maya never learns that someone wanted an evening.

## How it will be

1. **Bob asks, on Maya's page.** Under her calendar is "Tell me when a time opens". It opens a
   small week: seven days across, the hours down. Bob marks the hours that suit him, for example
   Wednesday 2 PM and Thursday 4 PM. His marks hold for every week.
2. **A time opens.** Someone cancels or moves a call, Maya adds hours or ends time off, or a new
   week comes into view at the far end of her calendar. If the open time starts inside an hour
   Bob marked, he is told.
3. **He is told three ways at once:** a notification on his phone, a message from Creator Blvd
   inside the app, and an email. All three name the time and lead to that day on Maya's page.
4. **One message for everything that opened.** If Wednesday 2 PM and Thursday 4 PM open at the
   same moment, Bob gets one email and one message naming both, never two. He gets at most one
   about Maya in 24 hours. What opens during those 24 hours is in the next one, if it is still
   open then.
5. **Nothing is kept for him.** He asks for the call as anyone does. If the time is gone when he
   arrives, her page shows what is open now. Nobody is ever told that someone else got it.
6. **It ends when he books a call with Maya.** There is no time limit. He can change his hours
   or stop it on her page at any time, and every email has one link that stops it.
7. **Maya sees how many people wait, and for which hours.** Her hours calendar shows a small
   number on each hour people wait for, and her home page says "3 people are waiting for a
   time". She sees numbers only, never who.

## Whose decision each point is

**The founder's (19 December 2026):**

- The idea, and that the customer chooses the times himself on the host's page, signed in.
- An email too: "for this I also want an email if the host becomes available at the time that
  the customer wants." This is the founder's own exception to "as few emails as possible"
  (plan 140).
- "It ends when he books, not after about 30 days. 30 days is too short." Astra and I had
  proposed 30 days.
- Maya sees how many people wait: "I like it. we can do it." Astra had advised leaving it out.
- One email or message for several times that open together, not one for each.
- The follower email "Maya is available now" (plan 31) stays switched off: "I don't think that
  we need the email 'Maya is available now' for now. so keep it switched off." See part 1,
  point 9.

**Mine, not confirmed one by one:**

- A. **Marks are hours of the week and repeat every week**, not single dates. With no time
  limit, single dates would all be over within weeks and Bob would have to mark again.
- B. **A mark is one whole hour.** "Wednesday 2 PM" means any call that starts from 2:00 PM to
  2:59 PM on a Wednesday, on Bob's clock. His time zone is the one her page showed when he
  saved (plan 148), and is kept with his marks.
- C. **The call length is the one chosen on her page when he saved.** A time counts as open for
  Bob only if a call of that length fits. If Maya no longer offers that length, her shortest
  one is used.
- D. **Everyone waiting is told at the same moment.** Nobody is first in line. Maya's page
  already lets several people ask for one time, and she chooses (plan 135).
- E. **The far end of her calendar.** Each day one more day comes into view. That is news for
  Bob only when nothing else is open in his hours. Without this rule a customer who marked
  hours in which Maya is usually free would hear about the new far day every single day.
- F. **Nothing is sent while a request of Bob's waits for Maya's answer.** He is in the middle
  of asking.
- G. **"Books" means a call with Maya is agreed:** she accepts his request, he books a kept
  time, or he books as a member. A request she says no to does not end it.
- H. **A member is told about members-only hours too.** Someone who is not a member never is.
- I. **One ask per host, at most 20 hosts per person.**
- J. **The message inside the app is the email's own text**, shown in Messages as "From Creator
  Blvd", as plan 142 does for a host's "no".
- K. **The email needs the sender's postal address before it can go out.** See "The email and
  the law" below. The phone notification and the message in the app need nothing and work from
  the first day.
- L. **Maya sees every hour people marked,** also hours she does not offer at all. Those are the
  most useful: they show her where opening hours would bring calls.
- M. **A signed-out visitor sees the same button.** It leads to sign-up and back to her page,
  as "Sign up to book this call" does (plan 147). His marks are not carried through sign-up.
- N. **All the words below.**

## The words

No sentence that explains a rule goes on any screen (the founder's standing rule).

- On Maya's page, under the calendar: the link **"Tell me when a time opens"**.
- The box: title **"When can you talk?"**, the week, the button **"Tell me"**.
- After saving, in place of the link: **"You'll be told when a time opens."** with **"Change"**
  and, small and grey, **"Stop"**.
- Phone notification: **"Maya has a time open"** and under it the first time, "Wed, Jan 6,
  2:00 PM".
- Email subject: **"Maya has a time open: Wed, Jan 6, 2:00 PM"**. With several: "Maya has 2
  times open".
- Email and message text: the times, one on each line (at most three, then "and 4 more"), the
  link "See Maya's calendar", and the last line "Stop telling me about Maya".
- A time that is gone: nothing new. Her page shows its calendar as always.
- Maya's home page: **"3 people are waiting for a time"**, a link to her hours calendar. With
  one: "1 person is waiting for a time". Nothing at zero.
- Maya's hours calendar: a small number in the corner of each hour people wait for.

## How it works

### What already exists and is used as it is

- **The rule for open times.** `openTimes` in `src/lib/booking/bookings.ts` (and
  `memberOpenTimes` in `src/lib/membership/book.ts` for a member) already answers "which times
  can this person ask Maya for, for this length": her hours, her time off, her booked calls and
  breaks, her notice, a paused host, a host who cannot be paid. The new feature asks that
  function and adds no rule of its own about what is open.
- **The look before sending** of a phone notification (`stillSo` in
  `src/lib/notifications/phone-notices.ts`): one more case there asks whether one of the times
  is still open and Bob still waits.
- **The message from Creator Blvd** and its notification (`queueConnectWrote`, plan 142).
- **The helper** that runs every few seconds (`worker/closer.ts`) and already does rounds like
  this one.
- **The week grid** people mark hours on (`src/components/hours-grid.tsx`,
  `mobile/src/hosting/mark-times.tsx`). Whether Bob's small week can be built from these or is
  simpler as its own small piece is decided when part 1 is built.

### What is new

- **One table, `time_waits`:** who waits (`customer_id`), for whom (`host_id`), the marked
  hours (weekday and hour, a short list), the time zone, the call length, the times he already
  knows about (`known_starts`), how far her calendar reached at the last look (`looked_until`)
  and when he was last told (`told_at`). One row for each pair. The row is deleted when it
  ends: nothing is kept afterwards.
- **A round in the helper, every 5 minutes.** For each host somebody waits for, it works out
  her open times once for each call length waited for. Then, for each person waiting:
  1. **Matching** times are the open ones that start inside an hour he marked.
  2. Times he knew of that are no longer open are dropped from `known_starts`. A time that
     opens a second time is news again.
  3. **New** times are the matching ones he does not know of yet. Among them, a time beyond
     `looked_until` (the calendar's far end moved) counts only when none of his known times is
     still open (choice E). Otherwise it joins `known_starts` silently.
  4. If there is something new and he was not told in the last 24 hours, he is told once about
     all of it, and `known_starts` becomes everything that matches now.
  5. If the 24 hours are not over, nothing is written. The new times stay new until they are.
- **When he saves his marks,** everything that matches at that moment goes into `known_starts`:
  it is on the page in front of him.
- **Who is not told:** a customer whose account is paused or closed, a pair where either
  blocked the other (`mayStillAct`), and a customer with a request waiting for her answer
  (choice F). A host who is paused, hidden or cannot be paid has no open times, so the round
  finds nothing for her.
- **The email has an end time:** the start of the first time it names. An email that could not
  be sent by then is dropped.

## The email and the law

US law asks for the sender's postal address in an email that offers something for sale, also
when the person asked for it. An email "Maya has a time open" is such an email. There is no
registered company and no such address yet. For the same reason the emails to followers (plan
31) have been switched off since they were built.

So, until the founder has an address and the lawyer has looked:

- The email is **written but not sent**. Its text is still the message inside the app, and the
  phone notification goes out.
- The day the address is set, the emails go out with it as their last line. No other change.

This is my reading, not a lawyer's. It is in `docs/for-the-lawyer.md`, section 93, with the
question whether an email the person asked for needs the address at all.

## The parts

Three parts, each its own pull request with the usual flow (Astra, then CodeRabbit).

**Part 1: asking and being told (website and server).**

1. The table `time_waits` (one database change).
2. "Tell me when a time opens" on a host's page, the small week, saving, changing, stopping.
3. The helper's round and its rule, with tests of the rule alone: two times at once make one
   message; a time that opens twice; the far end of the calendar with and without a known time;
   the 24 hours; a member and members-only hours.
4. The message from Creator Blvd, the phone notification and the email, with the stop link.
5. It ends when a call with her is agreed (choice G), at the places where that is written down.
6. Removing the row when either account is closed or deleted, and in the wipe of a deleted
   account (plan 81's list).
7. A switch on the founder's page, "Tell me when a time opens", born on. Off hides the link and
   stops the round.
8. A real check script on a "_check" database: Bob marks, a call is cancelled, Bob is told once.
9. **The follower emails get a switch of their own.** Today the postal address is their only
   switch (`FOLLOW_EMAILS_ADDRESS`), so setting it for this plan's email would switch "Maya is
   available now" on too. The founder wants that one kept off. Part 1 adds a separate switch for
   the follower emails, born off.
10. The Privacy Policy draft names what is kept (the hours, for which host, until it ends), and
    `docs/module-record.md` gets its section.

**Part 2: Maya sees how many wait (website).** The numbers on her hours calendar and the line
on her home page. Counted fresh when the page is drawn: people who still wait and could still
ask her (not paused, closed or blocked). Each person's hours are turned into her time zone for
the week shown.

**Part 3: the phone apps.** The same link and small week on a host's screen, the notification
opening her screen on the right day, and Maya's numbers on the app's hours screen. A copy of
the app from before this part gets the notification through the kind it already knows (a
message from Creator Blvd). Nothing in it is about paying, so the store rules of plan 45 are
not touched.

## What can go wrong

- **Bob arrives and the time is gone.** Expected now and then: several people are told at once,
  and an email can sit unread for hours. He sees her calendar as it is. No message of ours ever
  says a time is his.
- **Too many messages.** One in 24 hours for each host is the limit, however much opens. Twenty
  hosts at most.
- **A host who is always full, and a Bob who never books.** Each time something opens he is
  told, at most once a day, for as long as he waits. Every email has the stop link. See "not
  built".
- **Maya guesses who waits.** With "1 person" on a Saturday evening she might guess. She is
  shown no name, no photo and no time of asking.
- **The round's work.** One working-out of open times for each host with someone waiting, every
  5 minutes. Fine for the first hosts. If one host ever has thousands waiting, the round is the
  place to look.

## What is not built, and why (kept up to date)

- **A time limit.** The founder's decision: it ends when he books.
- **Stopping by itself after several messages Bob did not act on.** It would keep someone who
  ignores his emails from getting them for months, which also matters for how mail services
  rate our sender. The founder's rule is "it ends when he books", so it is left out. Say if it
  is wanted: it is one counter.
- **Keeping the time for the first person told, or a place in line.** It would need holds that
  run out, and Maya's page lets several people ask for one time anyway.
- **Marking single dates** ("only Wednesday the 6th"). See choice A.
- **Marks finer than an hour.**
- **Choosing which of the three ways to be told.** All three, or stop.
- **Showing Maya who waits.** Numbers only.
- **Carrying a visitor's marks through sign-up.** He marks after signing up.
- **A list of everyone Bob waits for** on one page. Each ask lives on its host's page.
- **Telling Bob when Maya is "available now".** That is the follower email of plan 31, which
  the founder keeps switched off.
