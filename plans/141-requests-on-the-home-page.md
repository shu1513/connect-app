# Plan 141: a customer's requests on the home page

The founder, 16 December 2026: "the customer, after he asks for a call from a host, I think the
customer should be taken to the home page, and on the customer's home page, there should be a list
of call requests (with each request and its status) and he can just interact with there in his
home page." And, about the request's own page: "I don't know if we need 66" (66 was the number of
its picture). Then: "do it".

**Only the list, with its small week, is built so far, on a branch, for the pictures. Nothing is merged.** The rest waits
for the founder's yes to the pictures.

## Today

Ava asks Maya for a call. She lands on a page of its own, "Call request to Maya Lopez" (web address
`/bookings/…`). It says "Sent. Waiting for the host's answer.", the time, the price, until when she
will hear, and has the button "Cancel request".

On her home page the request is only inside the calendar: a dashed block on its day, or, when its
day is not in view, a small line under the calendar ("Your requests on other days: Maya Lopez, Dec
19, 2:00 PM"). To cancel she must open the request's own page first.

## After

1. **A list on the home page.** "Your requests", over the calendar. One row for each request that
   is still alive: the host's name, the day and time, "Status: pending", and "Cancel request".
   After a press she is still on the home page, which says "Your request was cancelled. Nothing
   was held or charged."
   The founder, 16 December 2026, on the first picture: "the cancel request button is way too big
   - it is as if we are encouraging them to cancel", and "instead of 'waiting for the host's
   answer' how about just 'Status:pending'". So "Cancel request" is small grey underlined text,
   not a button, and a waiting request reads "Status: pending".
   **A small week beside each row** (the founder, 16 December 2026: "for hosts, we have Your
   requests where you have a mini calendar where you can see the time slot of the request on the
   mini calendar, how about using the same concept for customers"). The same small picture a host
   has beside the requests sent to her: the week of the time asked for, the time itself in orange,
   and what the customer already has that week (their calls) as grey bars. As for hosts, it is
   shown only where there is room beside the row: on a computer, not on a phone.
2. **After asking, the home page.** Ava presses "Request to book" on Maya's page and lands on her
   home page, which says the request was sent. The new row is at the top.
3. **A call now.** Today Ava waits on the request's own page for the 2 minutes Maya has to answer,
   and is taken into the call from there. After: she waits on the home page. Her row shows the
   countdown, and she is taken into the call from there.
4. **An answer.** Accepted: the row leaves the list and the call is on her calendar. Declined or
   not answered in time: the row stays for 24 hours and says what happened, with "Choose another
   time" (the way to the host's page).
5. **Two rare leftovers** keep a button in the row in place of "Cancel request":
   - **A card that was not saved.** A request is only sent to the host once Ava's card is saved.
     Usually that is one press. It can go wrong halfway: her bank asks her to confirm in its own
     app and she never comes back, or she closes the browser at that moment. Then the request
     exists but was never sent. For 30 minutes she can still finish it; after that it disappears
     by itself. Row: "Not sent yet: your card was not saved", button "Finish".
   - **A member's first booking of the month**, while the month's payment is going through. Row
     as today's page says it, button "Finish booking".
6. **The request's own page goes.** Nothing leads to it any more. Emails that are already in
   people's inboxes still point at its web address, so that address stays and sends the person
   on: a customer to the home page, a host to her list of requests, and both to the call's page
   once the request became a call.
7. **Emails.** The customer's emails about a request lead to the home page. Once a call is booked,
   both people's emails lead to the call's page.
8. **The calendar** keeps the dashed block for a request on a day in view; its box gets "Cancel
   request" in place of "Open your request". The line "Your requests on other days" goes: the
   list holds them.

## After a host accepts: what the customer sees today (the founder asked, 16 December 2026)

The request leaves "Your requests". The call is then on "Your calendar", as a green block ("2:00
Maya"), and nowhere else on the home page: there is no box of coming calls. The card for the next
call at the top only appears shortly before a call.

On a computer the calendar shows the whole week, so the block is in view. **On a phone the calendar
shows three days.** A call booked for the day after those three is out of sight, and the calendar
says "Nothing booked this week", which is not true. The customer has to press "›" to find it.
(Pictures: `7-after-accept-computer.png` and `8-after-accept-phone.png`.)

**"Upcoming calls"** (the founder: "Yes, show me"; built on the branch for the picture). A box over
"Your requests", built like it: one row for each call still to come, the soonest five, with the
other person's photo and name, the day with start and end, and "Open" (the call's page). A call
this person hosts says "You host this call". With more than five: "More calls are on your
calendar." An accepted request then moves from one box to the other in plain sight.
(Pictures: `9-upcoming-computer.png`, `10-upcoming-phone.png`.)

Still to do in the real build: the calendar's "Nothing booked this week" must only be said when
it is true. And the home page now reads six coming calls where it read three; the phone apps'
home screen is sent the same list, so the apps' check must be run with it.

**A question before a request is cancelled** (the founder, 16 December 2026: "we have the 'Are you
sure what to to cancel this request with {host name}?' right? along with if they need to pay a
cancelation fee"). Today the website cancels at once, with no question; the phone app asks once.
In the list, "Cancel request" opens a box: "Cancel this request?", "Are you sure you want to
cancel this request with Noor Haddad? Cancelling a request is free: nothing was held or charged.",
"Cancel request" / "Keep it". There is never a fee for cancelling a request: nothing is held
before the host accepts. A fee can only come with cancelling a booked call, and that is said on
the call's page. (Picture: `11-cancel-question.png`.)

**No status under a waiting request** (the founder, 16 December 2026, after seeing "Upcoming
calls": "have a box of upcoming calls we won't need the status of the request"). This replaces
"Status: pending" above: a row of a request that waits is the host's name, the day and time, and
"Cancel request", nothing else. Whatever is in "Your requests" is still waiting; an accepted one
is in "Upcoming calls". Only the rare other standings keep a line in their own words (a card that
was not saved, a declined or unanswered request during its 24 hours), because there the customer
has something to do or to know. (Pictures: `13-no-status-computer.png`, `14-no-status-phone.png`.)

**Requests on the big calendar** (the founder asked). They are there today and stay: a dashed
block "Asked: Noor" at the time asked for, beside the green block of a booked call, with the key
"You asked, not booked yet". (Picture: `12-calendar-with-request-and-call.png`.)

## Parts

1. The website, for the customer: points 1 to 5 and 8.
2. The website: points 6 and 7 (the old address sends people on; emails and every other link).
3. The phone apps: the same list on the home screen, "Cancel request" there, and the request's
   own screen goes. A notification about a request opens the home screen.

## Which points are mine

- A declined or unanswered request stays in the list for 24 hours (point 4). The founder asked
  for "each request and its status"; how long an ended one stays is my choice. It matches how long
  the phone's notification about a "no" lives.
- The list sits over the calendar, and the order is by the time asked for.
- The old web address is kept and sends people on (point 6).
- The row shows the host's name without her photo. A photo is easy to add.
- The small week is not shown on a phone, as on a host's list. Under the row it would make each
  request about twice as tall.

## What this leaves out

- **A host loses "Report" and "Block" for a person who only sent a request.** Today those two are
  on the request's own page, which nothing leads a host to. Her list of requests has "Accept",
  "Decline" and "Propose another time" only. After this plan she can decline, and report or block
  once there is a call or a conversation. Adding the two to her list of requests is a separate
  decision.
- **"You will hear by …"** is on today's page and not in the row (the row would get long). It
  can be added as a second grey line if wanted.
- **The price** is not in the row either; it was on the page where she asked.
- People with an installed phone app keep the request's own screen until they update.
