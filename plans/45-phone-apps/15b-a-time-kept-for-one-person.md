# Phone apps, part 15b: a time a host keeps for one person

**Status:** a plan only. Written 28 November 2026 by the builder alone, the day plan 56 ("a
time a host keeps for one person") was merged on the website (pull request 132). Part of plan
45. Astra checked it on 29 November ("ready with changes"); every point is worked in (the list
is at the end). It is read against the code once more on the day it is built.

## For the founder: what this is

On the website a host can now keep one exact time for one person she has already had a call
with. Nobody else can ask for that time. The person gets a message, sees "Maria has kept a time
for you" on Maria's page, and books it at Maria's usual price; the call is fixed at once,
because Maria said yes by keeping the time.

You asked for every feature of the website in the apps except a host's projects, and confirmed
on 29 November that this one belongs in the apps too: Maria keeps a time from the app, and Anna
sees and books it in the app.

## What is there today (read in plan 56 and its code)

- **The host's side** is on "Your calendar" on the website: a section "A time for one person"
  with the people she can keep a time for, a date and time, one of the lengths she offers, and
  under it her open kept times, each with "Remove" (plan 56, decisions 2 to 4, 10). Removing
  one tells the person once, by message and email, while the two may still act with each other.
- **The person's side:** a notice "Maria has kept a time for you" from Connect (a "From
  Connect" message and an email, both through `tell`), with a link to exactly that kept time;
  a box at the top of Maria's page with each kept time that can still be booked; the ordinary
  booking page with its sentences changed where they would be untrue. Booking it is an
  ordinary request that carries the kept time's id (`askForCall`, `keptTimeId`), and it is
  fixed in the same step: at once for a free call, when the card is saved for a paid one
  (decisions 6 to 9). If the person is busy at that time themselves, the booking page says so
  and shows no form.
- **The apps were not changed by plan 56.** Their lists of open times come from the same
  function, so they never offer a kept time to anyone, and a host's yes to another request that
  touches a kept time is refused with the server's sentence, which the app shows as it comes.
- **Three things in the apps are already a little wrong** for a kept booking that a person
  began on the website and opens in the app at its card step (found by Astra):
  - the status says "enter your card to book the call", but the explanation under it and the
    button (which is also the button inside the card sheet) still say that the card SENDS A
    REQUEST (`src/lib/app-door/booking.ts`; the right words exist: `keptCard`, `keptCardButton`
    in `src/lib/booking/request-words.ts`);
  - the app is already handed `keptOver` (the host removed the kept time meanwhile) and
    ignores it: it still shows the card button, and its card address would still open the card
    sheet. Saving the card then ends the request safely, so nothing wrong can happen with
    money; the screen is merely untrue until then;
  - on Home, under "Your requests", such a booking says "card details needed to send it", and
    one that ended at its card step says it ended "without an answer", although the host had
    already said yes.

## Decisions (the builder's)

1. **The host keeps a time from the app,** on the screen with her hours and her calendar (part
   15): the people she can keep a time for (past customers who were in a call with her that
   took place, and who can still book with her), a day and a time in her calendar's time zone,
   a length from those she offers, and her open kept times with "Remove". The app is sent each
   person as a choice made by the server and sends that choice back; no account id travels, as
   in the app's other answers for a host. The addresses call the very functions the website's
   section calls; every limit (who, how far ahead, how many, not while she is taken) and every
   sentence is the server's. Removing one tells the person, as on the website.
2. **The person sees it on the host's page in the app** (part 05): the box "Maria has kept a
   time for you" with each time that can still be booked, by the one rule the website's box
   uses (`keptTimeToBook`).
3. **Booking it uses the app's own booking screen** (part 06):
   - The kept time's id goes with the summary, through the identity check, through reading
     again after a refusal, and with the sending. It decides the time and the length and
     nothing else: the price the person was shown, the cancelling rule, the version of the
     words and the once-only key of the request still go back, as for any request.
   - Someone who is not signed in comes back to the host's page after signing in (part 06's
     own return), where the box is; the id is not carried through sign-in.
   - If the person is busy at that time themselves (`ownTaken`), the screen shows the server's
     explanation and a way to their calls and requests, and no button to send.
   - The card step says what is true of a kept booking, with the words that exist for it
     (`keptCard`, `keptCardButton`): the card books the call, it does not send a request.
   - It is fixed in the same step, free or paid, as on the website; the call is then on both
     people's Calls and Home like any call, and the host has nothing to answer.
4. **The three things that are wrong today are put right** (they could be put right before
   this part, if the founder wants them sooner):
   - the card step's explanation and button, as in decision 3;
   - `keptOver` is used: the status says the host is no longer keeping the time, the card
     button is not offered, and the card address refuses to open the sheet for it. (The last
     check when a card is saved stays.)
   - Home and the request's page say that a card completes the booking, and that a kept
     booking which did not go through "was not booked", with the reason on the request's page.
5. **The notice and its link.** "Maria has kept a time for you" is a "From Connect" notice and
   an email. Part 17b (messages between two people) does not carry "From Connect" notices, so
   this part does not wait for it: the email's link and the website work as today; in the app
   the person finds the kept time in the box on the host's page. If a link or a notification
   leads into the app for someone who is signed in, it opens that very kept time (a host can
   keep two for one person); someone who has to sign in first lands on the host's page, where
   the box lists each of them (decision 3).
   Nothing else "From Connect" comes into the app with it.
6. **The price is the host's usual one, free or paid. (founder, 29 November 2026: "No, usual
   price")** A kept time is booked on the ordinary path of a one-to-one call, also by a
   member; it does not use membership time (plan 56, decision 12). The app shows the server's
   price.
7. **Notifications, with part 12's rule** (no name and no detail on a locked screen; a fresh
   look before one is sent about something that can still be acted on): "a time was kept for
   you" and "a kept time was removed" to the person; "the time you kept was booked" to the
   host. The emails that exist stay as they are. Written into part 12 when that part is built,
   or built here if part 12 is already there.

## Where it sits in the order

After part 15 (a host's hours), whose screen the host's side is added to. The person's side
needs only parts 05 and 06, which are built.

## How it is tried

- A check script: a host keeps a time for a past customer through the app (and is refused for
  a stranger, a time she is taken at, an eleventh kept time); the person's answer for her page
  holds the box and nobody else's does; booking it from the app fixes the call in the same
  step, free and paid, and the call is then on both people's Calls and Home while the host has
  no request waiting; a person who is busy at that time gets the explanation and no way to
  send; a kept time removed meanwhile (no card button, the sheet refused, the true sentence on
  Home and on the request's page); removing tells the person.
- The website's own script for plan 56 unchanged and green.
- On the Android test phone and the iPhone simulator: keep a time as the host, see and book it
  as the person, remove one.

## Keeping the 4.9%

A kept time is a booking of a live one-to-one call at the host's usual price, through the same
card step as any call. Nothing else is sold, and the host's page in the app still shows
nothing of a project.

## Astra's check (29 November 2026): "ready with changes", seven points and two smaller

1. *The card step's explanation and button say "send a request" for a kept booking.* "What is
   there today"; decisions 3 and 4.
2. *The app is already handed `keptOver` and ignores it.* Decision 4 (the first draft said the
   app had to ask for it).
3. *Home and the request's page give the wrong explanation too.* Decision 4.
4. *Part 17b will never carry this notice:* it is "From Connect". Decision 5, rewritten; the
   order no longer waits for 17b.
5. *The kept time's id has to travel through the summary, the identity check and a retry; and
   what happens to someone who is not signed in.* Decision 3.
6. *The person may be busy at that time themselves.* Decision 3.
7. *Removing tells the person; booking sends the ordinary emails; which of these become
   notifications.* Decisions 1 and 7.
8. *Smaller:* who a host can keep a time for, said exactly, and as a choice from the server
   with no account id (decision 1); the check looks at Calls and Home afterwards.
9. *Smaller:* "usual price, free or paid", said the same everywhere (decision 6); the question
   to the founder about including it is gone, since the founder answered.

## Read against the code on the day it is built (30 November 2026)

Read against `main` after part 15 (pull request 146). What the day's code changes in this
plan's decisions:

1. *Decision 1, the screen.* The host's side sits on part 15's calendar screen, which is now
   merged (pull request 146): a section "A time for one person" between her time off and "Your
   choices".
2. *Decision 1, "a choice made by the server".* Each person Maya can keep a time for is sent to
   the app as a keyed fingerprint of host and person together: a mark only the server can make.
   It is never an account id, and the mark Maya was sent for Ben is of no use to another host.
3. *Decision 7, the notifications, are built here,* because part 12 (notifications) is already
   built.
   - "A time was kept for you" and "it is no longer kept" are "Connect has written to you"
     notifications on the person's phone. Touched, the first leads to the booking screen for
     that very kept time, the second to the host's page.
   - "The time you kept was booked" is a new kind, `kept_booked`, on the host's phone. Touched,
     it leads to that request.

## As built (30 November 2026)

**For the founder, in plain words.** Maya has had a call with Ben. On her phone she opens her
calendar, chooses Ben under "A time for one person", sets Tuesday 9:00 and a length, and
presses "Keep this time". Nobody else can ask her for that time now. Ben's phone says "Connect
has written to you"; when he touches it, the app opens the booking screen for exactly that
time. He also finds the box "Maya has kept a time for you" at the top of her page in the app.
He books it at her usual price, and it is fixed at once: a free call when he sends it, a paid
one as soon as his card is saved. Maya has nothing to answer; her phone says "A time you kept
was booked."

If Maya removes the time before Ben has booked it, Ben is told. If he was just about to enter
his card, the app says she is no longer keeping the time and does not ask for the card.

**What was built**

- `src/lib/app-door/calendar.ts`: the kept part of the calendar answer (the people she can
  keep a time for, the lengths she offers, the times she is keeping), and two new steps,
  `POST /api/app/hosting/calendar/kept` and `kept-remove`. Both call the website's own
  functions, with the website's refusals.
- `src/lib/app-door/host-page.ts`: the box on the host's page, for the person the time is
  kept for and for nobody else.
- `src/lib/app-door/booking.ts`: the summary carries `kept` (the kept time's id); a new kind
  "taken" for a person who is busy at that time themselves (the explanation, a way to their
  calls and requests, nothing to send); the card step says that the card books the call; no
  card is asked for once the kept time is over.
- `src/app/api/app/hosts/[handle]/book/route.ts`: `?kept=<id>` for the summary, and `kept` in
  the request. The id alone decides the time and the length.
- `src/app/api/app/bookings/[id]/[step]/route.ts`: refuses to open the card sheet once the
  kept time is over, with the same sentence the screen shows.
- `src/lib/app-door/home.ts`: the app's Home has its own sentences for such a booking, "card
  details needed to book it" and "not booked". (First built in `src/lib/home/words.ts`, which
  the website shares; moved after Astra's look, below.)
- The notifications: `src/lib/notifications/phone-words.ts`,
  `src/lib/notifications/phone-notices.ts`, `src/lib/booking/kept-times.ts`,
  `src/lib/booking/bookings.ts`.
- The app: `mobile/src/app/hosting/calendar.tsx`, `mobile/src/app/h/[handle].tsx`,
  `mobile/src/app/book/[handle].tsx`, `mobile/src/lib/phone-notice-rules.ts`,
  `mobile/src/lib/phone-notices.ts`.

**Checked:** `scripts/app-calendar-check.ts` (68 checks) for the host's side and what Ben's
phone is told; `scripts/app-booking-check.ts` (194) for the box, booking a free and a paid
kept time, a person who is busy then, a kept time removed at the card step, and what Maya's
phone is told. Unchanged and green: `kept-time-check` (115, the website's own),
`app-notices-check` (70), `booking-check` (151), and the unit tests of the website and of the
app.

**On the phones (30 November 2026).** Android test phone, as the test host: kept Tuesday 15
December, 09:00 New York time, for the test customer; it was saved exactly so. iPhone
simulator, as the test customer: the box "Hana Host has kept a time for you" at the top of her
page, at 6:00 AM PST (the same moment); and the booking screen "Book the time Hana Host kept
for you", with "This time is kept for you" and "Your call is booked as soon as your card is
saved".

**Not walked on the phones:** paying with the card, and removing a kept time. Both are covered
by the check scripts.

**The builder's choices (small, unconfirmed):** the person is told on the phone with the plain
sentence "Connect has written to you", which names neither the host nor the time; a kept time
that was removed leads to the host's page.

## Astra's look at the code (30 November 2026)

Astra read the finished code and said "ready with changes": the booking itself is sound, three
things had to be put right, and some checks were too weak. What was taken, and what was not:

**Taken, the three that had to be put right**

1. *A notification could still reach someone after a block.* Maya removes the time she kept for
   Ben. A moment later, before his phone has been told, Ben blocks Maya. His phone was still
   told, and touching the notification still led to Maya's page. Now the app looks afresh just
   before it sends and again when the notification is touched. "It is no longer kept" is only
   sent while the two may still act with each other. "A time was kept for you" is only sent
   while Ben could really book it, by the same rule Maya's page uses, so it also stays silent
   if Maya has hidden her page or no longer offers that length. "The time you kept was booked"
   to Maya gets the same look (`src/lib/notifications/phone-notices.ts`).
2. *Home still asked for a card after the host removed the time.* Noor removes the time she
   kept for Kira while Kira is about to enter her card. Kira's request page was right, but her
   Home in the app still said "card details needed to book it". Now it says "the host is no
   longer keeping this time, so it cannot be booked". The first build had also changed the
   website's Home for every such booking, which nobody asked for: the website's file
   (`src/lib/home/words.ts`) is back exactly as it was, and the app chooses these sentences
   itself (`src/lib/app-door/home.ts`).
3. *A kept booking that ended said the host never answered.* Kira does not finish the card
   step in time. Her request page in the app said "This request ended without an answer",
   although Noor had said yes by keeping the time. It now says "This call was not booked.",
   with the reason under it as before (`src/lib/app-door/booking.ts`).

**Taken, the smaller ones**

- The mark the app is sent for a person (so that Maya can choose Ben without his account id
  travelling) is no longer made if the server's secret is missing; before, it would quietly
  have been made with an empty one (`src/lib/app-door/calendar.ts`).
- The check of a host's page counted its fields without the new box, and would have failed for
  every visitor. It now counts the box and checks that someone who is not signed in gets none
  (`scripts/app-hosts-check.ts`).
- The check "another host cannot use Maya's choice for Ben" proved little, because Ben had
  never been Olga's customer. Now Ben has had a call with both, each host is sent her own
  choice for him, neither can use the other's, and no account id is anywhere in either
  calendar answer (`scripts/app-calendar-check.ts`).
- The same script now really hands the "no longer kept" notification to the stand-in for
  Ben's phone and reads its sentence, and has the case from point 1: Ben blocks Maya between
  the removal and the sending, nothing is sent, and touching it leads nowhere.
- The booking check now sends a different length with the kept time (15 minutes for a time of
  30) and checks that the call is 30 minutes long; it asks for the exact sentence when Kira is
  busy at that time herself; it reads Kira's Home again after Noor removed the time; and it
  checks the new sentence of point 3 (`scripts/app-booking-check.ts`).

**Left out, on purpose**

- *An eleventh kept time through the app.* Maya may keep ten times at once. The app calls the
  website's own function, and the website's own check (`kept-time-check`) already tries the
  eleventh.
- *A person who has to confirm their ID first.* Both people in the new booking checks start
  with a confirmed ID. Coming back from the ID check is the same path as for any call, and
  the website's own check covers it.
- *Reading both people's Calls and Home, and the host's waiting list, after a booking.* Not
  taken in this round. The hosts in that script never sign in, so their Home cannot be read
  there as it stands.

**Checked after these changes:** the type check, the lint of the changed files and the unit
tests (1413) pass. The three check scripts were changed but not run by the builder: they need
the shared test website, and the reviewer runs them. The numbers of checks named under "As
built" are from before these changes.
