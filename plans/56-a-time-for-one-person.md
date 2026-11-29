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
   table `kept_times`. It is "open" while it has not ended (booked, removed or declined) and its
   start is still in the future.

2. **Who a host can keep a time for.** Someone who was her customer in a call that happened:
   the people on her "People you have talked to" page with `wasMyCustomer` (`contactsOf` in
   `src/lib/people/contacts.ts`, which already leaves out closed accounts and blocked people),
   and only while the two may act with each other (`mayActWith`). She gets no search over other
   people. Never herself.

3. **Where she does it.** On "Your calendar" (`/host/calendar`), a new section "A time for one
   person": a list of the people from decision 2, a date and time in her calendar's time zone
   (as "Time off" has it), and a length from the lengths she offers. Under it the list of her
   open kept times, each with "Remove". On "People you have talked to" a past customer has a
   link "Keep a time for NAME" that opens that section with the person chosen (only shown to a
   person with an approved host page).

4. **When a time can be kept.** Checked under her calendar lock:
   - she can be booked at all (`offerOf` gives an offer, and she can take paid calls if she
     charges);
   - the length is one she offers;
   - the start is far enough ahead that it can still be asked for and paid: the same rule as
     for any request (`earliestStartFor`), but with her own notice counted as zero, because it
     is her own choice. And at most 90 days ahead;
   - she is not taken then: nothing on her list of taken times, her break included, and no
     other kept time, touches the call and the break after it;
   - at most 10 open kept times for a host, and 2 for one person.
   Her weekly hours and her time off do **not** limit a kept time: she chose it herself.

5. **A kept time holds the time.** While it is open, the host counts as taken for the call and
   her break after it, for everything other people ask of her: the open times on her page, a
   member's booking, a call "now", and more time added to a call under way. One place does
   this: `takenAsHost` in `src/lib/booking/bookings.ts` also returns her open kept times. The
   person the time is kept for does not get it in the ordinary list either: they book it
   through its own link (decision 7).
   - Accepting another request that touches an open kept time is refused: "You are keeping
     that time for NAME. Remove the kept time first, or decline this request." (This can only
     be a request that was already waiting when she kept the time.)
   - What the host does herself as a customer is not limited by her kept times (plans/42: her
     own choices are limited by her taken times only). If she books herself elsewhere at that
     time, the kept time can simply no longer be booked.

6. **Telling the person.** When the time is kept, the person is told once, through `tell`
   (a message under "Messages" and an email with the same words): "Maria has kept a time for
   you", with the day and time, the length, and a link to book it. The email is not sent after
   the start has passed.

7. **What the person sees.**
   - On the host's page (`/h/<handle>`), signed in: a box at the top, "Maria has kept a time
     for you", with each open kept time that can still be booked and a link "Book this time".
   - The link goes to the ordinary booking page with the kept time's id. The page shows what
     it always shows (price, cancelling rule, the card box), and one sentence more: the call is
     fixed as soon as the request is sent, without waiting for the host's answer.
   - One rule says whether a kept time can be booked right now, used by the box, the booking
     page and the sending itself: it is open, it is this person's and this host's, the start
     is not too soon (decision 4's rule), the two may act with each other and neither has
     blocked the other, and the host is not taken by something else at that time. A kept time
     that fails it looks like any time that is no longer open.

8. **Booking it is an ordinary request.** `askForCall` takes the kept time's id and the
   booking row carries it (`bookings.kept_time_id`). Everything an ordinary request goes
   through stays: the host's price and cancelling rule of that moment, the price the person
   was shown, the card step, the identity rule, the limits on requests, the stop for a person
   with a bank dispute, the person's own taken times. Two things differ: the time is checked
   by decision 7's rule instead of the host's open times, and "this host declined you in the
   last 7 days" does not stand in the way (keeping the time is her yes).

9. **It is accepted by itself.** As soon as such a request reaches the host (at once for a
   free call; when the card is saved for a paid one), the ordinary `accept` step runs for it,
   on the host's behalf. In that step the kept time ends as "booked". If `accept` refuses (her
   payout account is not ready, say), the request stays waiting and she answers it like any
   other. The host hears that the time was booked; nobody gets a "new request to answer" for
   it.

10. **Removing.** "Remove" ends an open kept time. The person is told once ("Maria is no
    longer keeping ... for you") if it had not been booked. A request already made is left as
    it is.

11. **Declining.** If the host declines a waiting request that was made for a kept time, the
    kept time ends too.

12. **Nothing else ends a kept time.** When its start has passed it is simply no longer open:
    no helper job. A booked call that is cancelled later does not bring the kept time back.
    A pause, a closed account or a block makes it unbookable through decision 7's rule; the
    row is left, and the host can remove it.

13. **Members.** A kept time is booked as an ordinary paid request, also by a member; it does
    not use membership time. (Left for later if wanted.)

14. **Phone apps.** Not in this plan. The apps need no change to stay right: their lists come
    from the same `takenAsHost`, so they never offer a kept time to anyone. The person books
    on the website through the link. Showing and booking a kept time in the app can be a later
    part of plan 45; the phone-apps session is told.

15. **For the lawyer.** One line in `docs/for-the-lawyer.md`: a kept time is booked without a
    second yes from the host at that moment (as a member's booking already is).

## What gets built

- `drizzle/0072_kept_times.sql` and `src/db/schema.ts`: the table `kept_times` (host,
  customer, start, length, made at, ended at, how it ended) and `bookings.kept_time_id`.
- `src/lib/booking/kept-times.ts` (new): keeping, removing, the lists for the host and for the
  person, and decision 7's rule. Sentences in a words file beside it.
- `src/lib/booking/bookings.ts`: `takenAsHost`, `checkMayAsk`, `askForCall`,
  `finishCardStep`, `accept`, `decline`.
- `src/lib/booking/book-page.ts`, `src/app/h/[handle]/book/` (page and action),
  `src/app/h/[handle]/page.tsx` with `src/lib/profiles/host-page.ts`,
  `src/app/host/calendar/` (page and actions), `src/app/contacts/page.tsx`.
- `src/lib/extend/extend.ts` only if it does not already read the host's room through
  `takenAsHost`.
- `docs/for-the-lawyer.md`, `docs/module-record.md`.

## How it is checked

- Unit tests for the plain rules.
- A new check script, `scripts/kept-time-check.ts`, that plays it against the database (and
  Stripe's test area for the paid booking): keeping a time outside and inside her weekly
  hours; what others, a member and the person each can ask for; a stranger with the link; the
  booking fixed at once, free and paid; every refusal of decision 4; removing; declining;
  accepting an older request in the way; a pause and a block.
- The older check scripts for booking, member calls, "now" and more time still pass.
- A look in the browser as the host and as the person.
