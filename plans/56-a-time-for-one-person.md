# Plan 56: a time a host keeps for one person

28 November 2026.

## Why

Anna has talked with her host Maria before. She writes to Maria: "Could you do Thursday at
8 pm?" Today Maria can only open that time for everyone, and a stranger may ask for it first.
Or the time lies outside Maria's weekly hours, and she would have to change her hours for one
call.

The founder: "a feature where Hosts can make a time just for one specific customer", and then:
"use the API credit to build it".

## What the founder decided (28 November 2026)

- A host can make a time for one specific customer.

Everything below is the builder's. The founder was asked whether a host should also be able to
set a special price for that one time and has not answered: this plan uses the host's usual
price.

## In one paragraph

Maria picks a person she has already had a call with, a start and a length. That is a **kept
time**. From then on nobody else can ask Maria for anything that touches that time. Anna gets a
message with a link, and sees the time on Maria's page. When Anna books it (with her card, at
Maria's usual price), the call is fixed at once: Maria has already said yes by keeping the time.
Maria can remove a kept time as long as it is not booked.

## Decisions

1. **What a kept time is.** One host, one person, an exact start, a length. One row in a new
   table `kept_times`. It is "open" while it has not ended (booked or removed) and its start is
   still in the future.

2. **Who a host can keep a time for.** Someone who was her customer in a call that happened:
   the people on her "People you have talked to" page with `wasMyCustomer` (`contactsOf` in
   `src/lib/people/contacts.ts`, which already leaves out closed accounts and blocked people),
   and only while the two may act with each other (`mayActWith`). She gets no search over other
   people. Never herself.

3. **Where she does it.** On "Your calendar" (`/host/calendar`), a new section "A time for one
   person": a list of the people from decision 2, a date and time in her calendar's time zone
   (as "Time off" has it), and a length from the lengths she offers. Under it the list of her
   open kept times, each with "Remove".

4. **When a time can be kept.** Checked under her calendar lock:
   - she can be booked at all (`offerOf` gives an offer, and she can take paid calls if she
     charges);
   - the length is one she offers;
   - the start is far enough ahead that it can still be asked for, answered and paid: the same
     rules as for any request (`earliestStartFor`, and an answer deadline that has not passed,
     `answerDeadline`), but with her own notice counted as zero, because it is her own choice.
     And at most 90 days ahead;
   - she is not taken then: nothing on her list of taken times, her break included, and no
     other kept time, touches the call and the break after it;
   - at most 10 open kept times for a host, and 2 for one person.
   Her weekly hours and her time off do **not** limit a kept time: she chose it herself.

5. **A kept time holds the time.** While it is open, the host counts as taken for the call and
   her break after it, for everything other people ask of her:
   - the open times on her page, a member's booking and a call "now": `takenAsHost` in
     `src/lib/booking/bookings.ts` also returns her open kept times. The person the time is
     kept for does not get it in the ordinary list either: they book it through its own link
     (decision 7);
   - saying yes to a request (`accept`): with the calendars locked, the call's final start (a
     call "now" gets its start only then) to the end of its break is looked at against her
     open kept times, leaving out only the kept time this very booking is for. If one is
     touched, the yes is refused: "You are keeping that time for NAME. Remove the kept time
     first, or decline this request.";
   - more time added to a call under way: the minutes that fit (`minutesFitting` in
     `src/lib/extend/extend.ts`, which reads the taken times directly) end where a kept time
     begins.
   What the host does herself as a customer is not limited by her kept times (plans/42: her
   own choices are limited by her taken times only). If she books herself elsewhere at that
   time, the kept time can simply no longer be booked.

6. **Telling the person.** When the time is kept, the person is told once, through `tell`
   (a message under "Messages" and an email with the same words): "Maria has kept a time for
   you", with the day and time, the length, and a link to book it. The email is not sent after
   the start has passed.

7. **What the person sees.**
   - On the host's page (`/h/<handle>`), signed in: a box at the top, "Maria has kept a time
     for you", with each open kept time that can still be booked and a link "Book this time".
   - The link carries the kept time's id and nothing else that counts: the start and the
     length are read from the kept time's row, never from the link or the form. The id is kept
     through signing in, the identity check and an error shown on the page.
   - The page is the ordinary booking page (price, cancelling rule, the card box), with its
     sentences changed where they would be untrue: the call is fixed as soon as the request is
     sent (for a paid call: as soon as the card is saved), there is no waiting for the host's
     answer and nobody else can ask for this time.
   - One rule says whether a kept time can be booked right now, used by the box, the booking
     page and the sending itself: it is open, it is this person's and this host's, the start
     is not too soon and an answer deadline counted from now has not passed (decision 4's
     rule), the two may act with each other and neither has blocked the other, and the host is
     not taken by something else at that time. A kept time that fails it looks like any time
     that is no longer open.

8. **Booking it is an ordinary request.** `askForCall` takes the kept time's id and the
   booking row carries it (`bookings.kept_time_id`). Everything an ordinary request goes
   through stays: the host's price and cancelling rule of that moment, the price the person
   was shown, the card step, the identity rule, the limits on requests, the stop for a person
   with a bank dispute, the person's own taken times. Two things differ: the time is checked
   by decision 7's rule instead of the host's open times (again when the card is saved, so a
   kept time removed meanwhile is gone), and "this host declined you in the last 7 days" does
   not stand in the way (keeping the time is her yes).

9. **It is fixed in the same step.** The step that sends such a request (at once for a free
   call; when the card is saved for a paid one) also does what the host's yes does, in the
   same database step: the call, its payment record, the host's taken time, the requests of
   others that it gets in the way of, and the kept time ended as "booked". So the person either
   has a booked call or is told plainly that it could not be booked (a free request is not
   made at all; a paid one ends at its card step in the usual way). There is never a kept
   request waiting for the host's answer. The paid path after that is the ordinary one: the
   saved card is held by the existing job before the call.
   - The "your request was sent, others can still ask" email is not written for it. The
     ordinary "accepted" emails go to both people; the host's hourly "new requests" email only
     picks up requests still waiting, so it never lists it.

10. **Removing.** "Remove" ends an open kept time. The person is told once ("Maria is no
    longer keeping ... for you"), unless the two may no longer act with each other (a block, a
    pause, a closed account): then nothing is sent.

11. **Nothing else ends a kept time.** When its start has passed it is simply no longer open:
    no helper job. A booked call that is cancelled later does not bring the kept time back.
    A pause, a closed account or a block makes it unbookable through decision 7's rule; the
    row is left, and the host can remove it.

12. **Members.** A kept time is booked as an ordinary paid request, also by a member; it does
    not use membership time. (Left for later if wanted.)

13. **Phone apps.** Not in this plan. The apps need no change to stay right: their lists come
    from the same `takenAsHost`, so they never offer a kept time to anyone. The person books
    on the website through the link. Showing and booking a kept time in the app can be a later
    part of plan 45; the phone-apps session is told.

14. **For the lawyer.** One line in `docs/for-the-lawyer.md`: a kept time is booked without a
    second yes from the host at that moment (as a member's booking already is).

## What gets built

- `drizzle/0072_kept_times.sql` and `src/db/schema.ts`: the table `kept_times` (host,
  customer, start, length, made at, ended at, how it ended) and `bookings.kept_time_id`.
- `src/lib/booking/kept-times.ts` (new): keeping, removing, the lists for the host and for the
  person, and decision 7's rule. Sentences in a words file beside it.
- `src/lib/booking/bookings.ts`: `takenAsHost`, `checkMayAsk`, `askForCall`,
  `finishCardStep`, `accept` (its inner work also usable inside a step that is already
  running).
- `src/lib/extend/extend.ts`: `minutesFitting`.
- `src/lib/booking/book-page.ts`, `book-words.ts`, `emails.ts`, `src/app/h/[handle]/book/`
  (page and action), `src/app/bookings/[id]/card-step.tsx` (its sentence),
  `src/app/h/[handle]/page.tsx` with `src/lib/profiles/host-page.ts`,
  `src/app/host/calendar/` (page and actions).
- `docs/for-the-lawyer.md`, `docs/module-record.md`.

## How it is checked

- Unit tests for the plain rules.
- A new check script, `scripts/kept-time-check.ts`, that plays it against the database (and
  Stripe's test area for the paid booking): keeping a time outside and inside her weekly
  hours; what others, a member and the person each can ask for; a stranger with the link; a
  link with another start or length; the booking fixed at once, free and paid; every refusal
  of decision 4; removing, also while the person is at the card step; accepting an older
  request in the way; more time that would run into a kept time; a pause and a block.
- The older check scripts for booking, member calls, "now" and more time still pass.
- A look in the browser as the host and as the person.

## Astra's check of the plan (28 November 2026): "ready with changes", 8 points and 2 smaller

Taken:
- The yes to a request looks at open kept times itself, for the call's final start and break,
  because the database's own rule only knows taken times (decision 5).
- More time must not run into a kept time (decision 5). Taken for the minutes that are offered
  and asked for.
- Fixing the call in the same database step as the request, instead of a second step that
  could fail and leave the person waiting (decision 9). This removed the earlier decision
  about declining a kept request: there is none to decline.
- A free call one hour ahead could be kept but never accepted, because its answer deadline
  had already passed: the deadline is now part of the rule (decisions 4 and 7).
- The booking page's and the card step's sentences, and no "sent" email (decisions 7 and 9).
- The start and length come from the kept time's row, and the id survives signing in, the
  identity check and an error (decision 7).
- No removal message when the two may no longer act (decision 10).
- The shortcut on "People you have talked to" is left out of this first version.

Not taken, with the reason:
- "A kept time must not overlap hours for members only." A kept time is the host's own choice
  for one moment, like time off, which is not limited to her general hours either. Nothing is
  sold twice: the time is simply taken, as by any call.
- "Check again for a kept time when the host answers a more-time request that is already
  waiting." That needs a host to keep a time for someone else in the last two minutes of a
  call she is in. Left out.
- "Show a kept time without the person's name after a block." The host chose the person
  herself; the name tells her nothing about a block. The list says nothing about why a kept
  time can no longer be booked.
- "Leave out the box on the host's page." Kept: a person who was told "a time is kept for you"
  and opens the host's page should find it there.

## As built (28 November 2026)

Built as planned, with these differences and additions:

- **Where the one rule lives.** The plan put decision 7's rule in `kept-times.ts`. It is in
  `bookings.ts` (`keptTimeToBook`), beside `takenAsHost`: the sending itself needs it there, and
  `kept-times.ts` needs `bookings.ts`, so the other way round the two files would have needed
  each other. `kept-times.ts` holds keeping, removing and the two lists. The plain parts (the
  start that is far enough ahead, the limits) are in `rules.ts`.
- **Two things were added to that rule** so that the box, the booking page and the sending can
  never disagree: the kept length must still be one she offers, and she must still be able to
  take paid calls if she charges. Sending a request already refused both; now the box and the
  page do not offer such a time either. No new rule for the host: if she changes her lengths, a
  time kept with an old length can simply no longer be booked, and she can remove it.
- **The words beside the card box are unchanged** ("... if my request is accepted, to hold up to
  ..."). They are the wording the card version names, and they stay true for a kept time: the
  request is accepted, at once. The points above the box say what really happens.
- **Two sentences outside the booking page were changed** because they would have been untrue:
  the request's page says "enter your card to book the call" and, to the host, "They booked the
  time you kept for them"; the "accepted" emails have their own subjects for a kept time ("Your
  call with NAME is booked", "NAME booked the time you kept for them") and tell the host there
  was nothing to accept. The phone app shows the same sentences for such a request if it is
  opened there, because it reads them from the same file; nothing else in the apps changed.
- **A clash found by the database** while a kept request is fixed can now be the host's as well
  as the person's. For a kept time the sentence is "you or the host already have a request or a
  call at that time, or right after it"; ordinary requests keep their sentence.
- **Removing takes both calendars' locks**, the person's too, so that a block between the two
  cannot come between "may they still be told" and the message.
- **The name in "You are keeping that time for NAME"** and on the host's list is the person's
  account name, the name she knows her customers by. In the list of people to choose from,
  someone who was also her host appears under their host name, as on "People you have talked
  to".
- **Not built, as planned:** no helper job, nothing in `mobile/` or the app's addresses, no
  second look in `answerExtension`, no shortcut on "People you have talked to".

After the first round of corrections (28 November 2026):

- The booking page of a kept time also looks at the person's own taken times, with the look
  the sending takes (`customerTakenThen`): if they are taken then, it says so in place of the
  promise and the button. The request's page shows no card form, and says the host is no
  longer keeping the time, for a request at its card step whose kept time is over (one read of
  the kept time's row, `keptTimeOver`). The phone app's request screen was not changed.
- Decision 6: the email about a kept time is not sent after the last moment it can still be
  booked by the clock (`keptBookableUntil`: 2 hours before a free start, 32 or more before a
  paid one), no longer only after the start. The email about a removal still runs to the start.
- Two sentences were put right ("nobody you can keep a time for right now"; "at least" N hours
  for a paid time).

## Astra's check of the code (28 November 2026): "ready with changes"

No fault found with money, double booking or who can see or book a kept time; the free
booking is undone as a whole, and a refused paid one goes back to before the sending.

Taken (the first round of corrections above): the booking page and the request's page no
longer promise a booking that would be refused; the email's last moment; two sentences; three
checks in the script that could not fail (removing by someone else, a refusal after the
sending, a block and the person's list).

Not taken: changing what an older ordinary waiting request's page says after the host keeps
that same time for someone else. It stays true enough ("the host chooses"), and she is told
to remove the kept time before she can accept it.

One change is the checker's own: a refusal at the very last step of a kept booking is worded
for a host, so the customer reads "This time can no longer be booked." (`fixKept`).
