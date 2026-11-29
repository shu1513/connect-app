# Phone apps, part 15b: a time a host keeps for one person

**Status:** a plan only. Written 28 November 2026 by the builder alone, the day plan 56 ("a
time a host keeps for one person") was merged on the website (pull request 132). Part of plan
45. It is read against the code once more on the day it is built.

## For the founder: what this is

On the website a host can now keep one exact time for one person she has already had a call
with. Nobody else can ask for that time. The person gets a message, sees "Maria has kept a time
for you" on Maria's page, and books it with their card; the call is fixed at once, because
Maria said yes by keeping the time.

You asked for every feature of the website in the apps except a host's projects. This is a new
feature of the website, so the apps get it too: Maria keeps a time from the app, and Anna sees
and books it in the app. (That this becomes a part of the apps is the builder's reading of
that rule; say so if a kept time should stay on the website only.)

## What is there today (read in plan 56 and its code on 28 November 2026)

- **The host's side** is on "Your calendar" on the website: a section "A time for one person"
  with the people she has had as customers, a date and time, one of the lengths she offers,
  and under it her open kept times, each with "Remove" (`kept_times`; plan 56, decisions 2 to
  4, 10).
- **The person's side:** a message "Maria has kept a time for you" under "Messages" and by
  email, with a link; a box at the top of Maria's page with each kept time that can still be
  booked and "Book this time"; the ordinary booking page with its sentences changed where they
  would be untrue (fixed at once, nobody else can ask). Booking it is an ordinary request that
  carries the kept time's id (`askForCall`, `keptTimeId`), and it is fixed in the same step
  (decisions 6 to 9).
- **The apps were not changed by plan 56, and stay right without this part:** their lists of
  open times come from the same function, so they never offer a kept time to anyone; a host's
  yes to another request that touches a kept time is refused with the server's sentence, which
  the app shows as it comes.
- **Two things in the apps are a little behind until this part is built:**
  - the message "Maria has kept a time for you" leads to the website's booking page;
  - a request for a kept time that the person began on the website and that stops at its card
    step shows in the app with "Almost there: enter your card to book the call."; if the host
    removed the kept time meanwhile, the website's page says so and the app does not (the
    flag `keptOver` is not asked for by the app). Saving the card then ends the request
    safely, so nothing wrong can happen; the sentence is merely late.

## Decisions (the builder's)

1. **The host keeps a time from the app,** on the screen with her hours and her calendar (part
   15): the same list of people, a day and a time in her calendar's time zone, a length from
   those she offers, and her open kept times with "Remove". The app's addresses call the very
   functions the website's section calls; every limit (who, how far ahead, how many, not while
   she is taken) and every sentence is the server's.
2. **The person sees it on the host's page in the app** (part 05): the box "Maria has kept a
   time for you" with each time that can still be booked, by the one rule the website's box
   uses.
3. **Booking it uses the app's own booking screen** (part 06), with the server's sentences for
   a kept time; the request carries the kept time's id and nothing else that counts (the start
   and the length are read from the kept time on the server). The card step is the one the app
   has. It is fixed in the same step, as on the website.
4. **The app says when a kept time is gone:** the app's page of a request asks for `keptOver`
   as the website's does, so a request whose kept time was removed says so before the card is
   entered.
5. **The message leads into the app** once messages are in the app (part 17b): its link opens
   the host's page in the app. Until then it leads to the website, as today.
6. **Nothing about membership time:** a kept time is booked as an ordinary paid request, as on
   the website (plan 56, decision 12).
7. **Two notices become notifications, with part 12's rule:** "Maria has kept a time for you"
   (to the person) and "They booked the time you kept for them" (to the host). They are about
   a call, so nothing in the rule for the apps keeps them out. Written into part 12 when that
   part is built, or built here if part 12 is already there.
8. **The price is the host's usual one. (founder, 29 November 2026: "No, usual price")** The
   app shows the server's price, as for any booking.

## Where it sits in the order

After part 15 (a host's hours), whose screen the host's side is added to. Parts 05 and 06 are
built; their screens gain the box and the kept-time wording.

## How it is tried

- A check script: a host keeps a time for a past customer through the app (and is refused for
  a stranger, a time she is taken at, an eleventh kept time); the person's answer for her page
  holds the box and nobody else's does; booking it from the app fixes the call in the same
  step, free and paid; a kept time removed meanwhile; `keptOver` on a request's page.
- The website's own script for plan 56 unchanged and green.
- On the Android test phone and the iPhone simulator: keep a time as the host, see and book it
  as the person, remove one.

## Keeping the 4.9%

A kept time is a booking of a one-to-one call at the host's usual price. Nothing else is sold.
