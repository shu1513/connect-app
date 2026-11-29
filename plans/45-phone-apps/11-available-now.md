# Phone apps, part 11: "available now"

**Status:** built on 29 November 2026, its first step (see "As built" at the end). Written 20 November 2026 by the builder alone. Part of plan 45. It
builds on plan 7 (the feature) and plan 39, decision 9 (how it behaves on a phone). Astra
checked it once ("ready with changes"); its points are worked in (the list is at the end).
Brought up to date on 27 November 2026, after the website changed (that list is at the end
too).

## For the founder: what this is

A host switches "available now" on in the app; a customer on her page asks for a call now,
saves a card and waits; the host accepts; a minute later they talk.

## What is there today (read in the code)

- **The host's side:** `src/app/host/now/` (`now-panel.tsx`), `/api/host/now`
  (`setAvailableNow`, `stillHere`, `liveForHost` in `src/lib/booking/now.ts`). 30, 60 or 120
  minutes. One row per host holds the end time and a "last seen". The page says "still here"
  every 5 seconds; after 15 seconds of silence the status is off. **Any open page that sees
  the status "on" keeps it alive,** and a page that closes ends the period it was showing. A
  waiting request shows the price, the customer's photo, rating, "ID confirmed", the host's
  note, a countdown, Accept, Decline, and Decline and block (`/api/bookings/[id]/answer`,
  which can report that declining worked and blocking did not, to be tried again). Accepting
  tries the saved card at once.
- **The customer's side:** `src/app/h/[handle]/now/` (`askNow`): the length, the price, the ID
  check where needed, the card consent box, then the card step and the waiting panel
  (`now-waiting.tsx`, `/api/bookings/[id]/live`), taking the request back.
- **The clocks and limits** (`now-rules.ts`): 2 minutes to answer; the call starts 60 seconds
  after accepting; the money must be held within 2 minutes of accepting; 15 minutes before the
  same customer may ask again after a decline; at most 5 waiting per host and one outstanding
  per customer; a daily limit; a pause after three refused cards in a row.
- Accepting an instant call switches the status off. A booked call coming up only limits the
  lengths offered.
- **A customer with a bank dispute cannot ask** (plan 47, decision 9): a request for a paid
  call, booked or instant, is refused with the server's sentence while their bank has an
  open dispute about a Connect payment (`whyNoNewPayment`, asked in
  `src/lib/booking/bookings.ts`).
- **"End call now"** (plan 51) leaves an instant call's rule as it is: the time both were in
  the call is charged, whoever ends it.
- **A paused account** (by a person, or since plans 52 and 53 by the app itself): its status
  goes off, its waiting requests end and its coming calls are cancelled at no charge, by the
  tidying-up that a pause already had. **That tidying-up comes a moment after the pause.**
  Until it has run, a request is still marked "waiting". The list of booked requests asks,
  before it shows a customer's details, whether that customer's account is closed and
  whether there is a block (`openAndUnblocked`, used by `src/lib/booking/waiting-list.ts`);
  it does not ask about a pause. The list of instant requests asks none of it
  (`src/lib/booking/now.ts`).
- **What is loose today:** a request that runs out (`endUnanswered`) leaves the status on; a
  request is not tied to the period it was asked in, so a host who switches off and on again
  quickly can have an old request beside a fresh period. Whether a host "is available" is
  also asked by her page, by the Following list, and by the emails to followers.

## Decisions (the builder's)

1. **Two steps, so nothing is promised that cannot be kept.**
   - **Now (this part): in the app, "available now" follows the website's rule.** It is on
     while the app is open at the front. The host is told so in one line under the switch.
   - **With part 12 switched on: a phone that can receive notifications keeps the status
     while it is locked,** and the first request that runs out unanswered ends that period.
2. **Each period gets a name of its own on the server,** kept on the one row a host has:
   exactly where it was switched on (which browser tab, or which phone; "the website" alone
   could not tell two tabs apart), and by which rule it lives ("while it says still here" or
   "until its time is up"). Rows from before this change count as the
   website's rule. Every instant request remembers the period it was asked in.
   - **Only the place that started a period keeps it alive.** Another open page or phone shows
     it and can switch it off on purpose, but its "still here" and its closing change nothing.
     (Today any page does both; that changes, and the website's own page is changed with it.)
   - **A request belongs to its period** at every step: finishing the card, accepting, running
     out. A request from an earlier period cannot be accepted into, or end, a newer one.
   - **In a period that lives "until its time is up",** the first request to run out
     unanswered ends the period and the other requests waiting in it, through the same code
     that ends requests today, so their saved cards are removed and the customers are told at
     once that nothing was charged. The period counts as over from that request's deadline
     itself, even if the helper that tidies up wakes a little late: a second request cannot
     be accepted in between. Such a period is only given to a phone the server can notify; it
     ends, and the host is told why, when that phone signs out, when Connect learns that its
     notification address is dead, or when the apps' switch is turned off.
   - **Everything that asks "is she available?"** (her page, the Following list, the emails to
     followers) asks through the same one function.
3. **The phone's "still here" cannot be trusted to be on time, and its goodbye may never be
   sent** (a phone can stop an app without warning). So for a period that lives "while it
   says still here", the server's 15 seconds of silence is what decides, as today.
   When the app comes back to the front it reads the status again
   and, if it lapsed, says so and offers to switch on again; it never shows "on" from memory.
4. **The clocks and limits do not change,** and no alert restarts one.
5. **The apps' "available now" switch** (part 01) takes the host's switch and the customer's
   button out of the app together.
5a. **A request is shown, with its customer's photo, rating and ID mark, only for two people
   who may still act** *(added 27 November, after Astra's checks)*. The rule is part 09a's,
   decision 6 (both accounts open, neither paused, no block), and it is the same one for the
   booked list, the instant list and one request's own screen, on the website and in the
   app: such a request is left out of the other person's list and of its number. The first version of this decision said the booked list already had it; it has
   only the half about closed accounts and blocks. And **a pause ends an "until its time is
   up" period for good:** it does not come back when the pause is lifted, even if its time
   is not up yet.
6. **The host's screen** shows what the website's panel shows for a waiting request, with
   Accept, Decline, and Decline and block (with "try blocking again" when only the decline
   went through). While the app is open it also sounds and vibrates for a new request.
7. **The customer's side** is the website's: the host's "business or private" line just
   above the terms, where she has given one (the website shows it there, and the app's
   ordinary booking already gets that sentence from the server); the length and price, the
   ID check where needed
   (part 06's), the consent box, Stripe's sheet, the waiting screen that updates every 2
   seconds and moves on to the hold and the call by itself, and taking the request back.

## How it is tried

- `now-check` grows: a period started on the website is not kept alive or ended by the app,
  and the other way round, and the same between two phones; switched off on purpose from
  another place; an unanswered request ending an "until its time is up" period and its other
  requests, with their cards removed; a leftover request neither accepted into nor ending a
  newer period; the Following list and her page agreeing on "available". Everything it checks
  today still passes.
- Check script for the app's addresses: on, off, still here, silence for 15 seconds, the
  waiting requests, ask now, each refusal (too many waiting, asked too soon, the daily limit,
  refused cards, no length fits, blocked, no ID, an open bank dispute); a host whose account
  is paused cannot switch on, and a customer whose account is paused cannot ask; between a
  pause and its tidying-up, the paused customer's waiting request is in no host's list, and
  a paused host is sent no customer's photo, rating or ID mark; a period that lives "until
  its time is up" is gone after a pause and still gone after the pause is lifted.
- On the Android test phone with the website in a browser as the other person, with pictures:
  the whole instant call from switch to room; an unanswered request; a decline; a decline and
  block; the app left while available, and what it shows on coming back.

## Keeping the 4.9%

A "call now" is the same one-to-one call, paid the same way.

## Astra's check (20 November 2026): "ready with changes", worked in

1. *One row per host is enough, but it needs to know the period.* Today any page keeps a
   status alive and a quick off-and-on can leave an old request beside a new period.
   Decision 2.
2. *A phone's heartbeat and goodbye are not dependable.* Decision 3.
3. *Every place that asks "is she available" must ask the same way.* Decision 2.
4. *Missing from the draft:* taking a request back, the ID check and consent on the customer's
   side, the immediate hold on accepting, the daily limit, the pause after refused cards, what
   the host sees of a request, "try blocking again". Added.

## Brought up to date (27 November 2026)

Read again against the code on `main` after pull request 123. `src/lib/booking/now.ts` and
`now-rules.ts` have not changed. What changed in this plan:

1. *A customer with a bank dispute cannot ask for a paid call* (plan 47). "What is there
   today" and the check script; the app shows the sentence the server sends the apps (part
   09a, decision 5).
2. *An account can be paused by the app itself* (plans 52 and 53). Nothing new to build: it is
   the same pause, and the check script now plays it from the app's side.
3. *"End call now"* changes nothing for an instant call. Said, so that nobody looks for it.

This plan is read against the code once more on the day it is built.

## Astra's check of this update (27 November 2026): "not ready", worked in

1. *Between a pause and its tidying-up a host's list could still show the paused customer's
   details, and the other way round.* Decision 5a.
2. *A period that survives a locked phone could come back after a pause was lifted.*
   Decision 5a.
3. *The refusal for a bank dispute pointed to the wrong "messages".* Part 09a, decision 5.

## Astra's second check (27 November 2026), worked in

1. *The booked list does not ask about a pause either.* "What is there today"; decision 5a now
   uses part 09a's one rule for all three places.
2. *The host's "business or private" line belongs before the terms of an instant call too.*
   Decision 7.

## Read against the code on the day it was built (29 November 2026): what is built now

- **Only the first of decision 1's two steps:** in the app "available now" follows the
  website's rule, on while the app is open at the front. Nothing about notifications (part 12
  is not built).
- **Decision 2 without the second kind of period.** Built: a period's own name and the place
  that started it; only that place keeps it alive; a request belongs to its period. Not built,
  and left to part 12 with nothing prepared for it in the code: a period that lives "until its
  time is up" on a phone that can be notified, its ending by the first unanswered request, and
  the last sentence of decision 5a (a pause ends such a period for good).
- **Kept times** (plan 56, merged the same day) count as taken for a call "now" too; nothing
  to build here.

## As built (29 November 2026)

**Who built it.** A second Claude, started from the terminal on the founder's credits with a
written brief, wrote the first version in one run (36 minutes); the builder of this plan read
it, ran the check scripts and walked both phones.

**What was built,** decision by decision:

- *1:* "available now" is on while the app is at the front, on whichever screen. A small
  keeper above all screens says "still here" as often as the server asks and "gone" when the
  app leaves the front (`mobile/src/lib/now.tsx`). The host's screen is `mobile/src/app/now.tsx`,
  reached from "Available now" on her home page; under the switch: "Keep the Connect app open
  and in front: you are available only while it is. Leaving the app or locking the phone
  switches this off at once."
- *2:* each switch-on gets a name of its own and the place that started it (one browser tab,
  or one phone, which keeps its made-up name in its secure store); only that place's "still
  here" counts and only its closing ends the period; switching off on purpose works from
  anywhere. Every instant request stores its period and is held to it when the card is
  finished and when it is accepted; a request left over from an older period is ended when a
  new one begins. (`src/lib/booking/now.ts`, `bookings.ts`; migration `0073_now_periods`: the
  period and its place on the host's row, the period on a request. Rows from before count as
  the website's.) "Is she available?" already went through one function everywhere.
- *3:* the server's 15 seconds decide. On coming back to the front the app reads again, and
  if its period is gone it says so: "Available now has switched off. That happens when you
  leave the app, when the connection drops, when the time you chose is up, and when you switch
  it off somewhere else. You can switch it on again."
- *5:* with the apps' switch off the three new addresses refuse, and neither the host's button
  nor the customer's "Call now" is shown.
- *5a, first part:* the lists already had the pair rule from part 09a; one request's own
  screen now has it too, on the website and in the app (`gatherRequest`).
- *6:* the host's screen shows what the website's panel shows, with "Accept and start",
  "Decline", "Decline and block" and "Try the block again". The step is one shared function
  (`answerNow`) for the website's address and the app's. A new request makes the phone vibrate.
- *7:* the app's asking screen also asks for a call now, from "Call now" on the host's page;
  the request's screen counts the wait down by the server's clock and opens the call's page by
  itself when the host accepts.

**The website's own "available now" changed with it:** only the tab that switched on keeps the
period alive and ends it by closing; any other tab shows "You switched this on somewhere else:
in another tab, or on your phone" with the requests and the off button. Its clocks, limits and
sentences are as before.

**Different from the plan:**

- **No sound, only a vibration,** for a new request: nothing installed in the app can play a
  sound, and no package was added. *(A sound comes with notifications, part 12, or sooner if
  the founder wants one.)*
- **A second place that switches on while a period runs starts a new period,** and the
  requests waiting in the old one end (their customers are told at once).
- The box that says a request has arrived while another screen of the app is in front, and the
  phone keeping its name across restarts, are the first build's own.

**Checks.** `app-now-check` (new) and `now-check` (with a new section for the place rules)
passed on their first run; `app-requests-check`, `app-booking-check`, `app-home-check`,
`app-hosts-check`, `booking-check` and `photo-check` pass (two of them needed one expected line
brought up to date: a new field in a request's answer, and a line of the host's page that plan
56 had changed). Lint, the type check and the unit tests pass for the website and the app.

## On the phones (29 November 2026)

The host on the Android test phone, the customer on the iPhone simulator, the website in a
browser as the host's other place. (For the walk the test host was made free and the test
customer's ID marked confirmed in the test database, and both put back afterwards.)

- **The host switches on:** "You are available now. Until 10:53 PM", with the line about
  keeping the app in front; the database shows the period with the phone as its place and a
  sign of life every few seconds.
- **The customer asks:** "Call Hana Host now", 15 minutes, free, "How a call now works", "Ask
  now"; then "Asking Hana Host... They have 1:51 to answer."
- **The host's phone** shows "Asking for a call now (1)": Cory Customer, 15 minutes, free, "New:
  not enough ratings yet", "ID confirmed", "Answer within 1:52", "Accept and start", "Decline".
- **Accept:** both phones moved by themselves to the call's page ("The room is open. The call
  starts in 0:53."), and the host's status went off.
- **Decline:** the customer read "The host could not take this request."; the host stayed
  available.
- **The app left while available:** off in the database within 4 seconds; on coming back, the
  sentence that it has switched off, and the buttons to switch on again.
- **Two places:** with the phone's period running, the website's page said "You switched this
  on somewhere else: in another tab, or on your phone" and could switch it off; the phone then
  said it had switched off.

Not walked on a phone: a paid call now with the card sheet (the check scripts play it with
Stripe's test mode, and part 06's card step is the same one); a request that runs out
unanswered; "Decline and block" (it would block the two test people; the check script plays
it); the vibration (the test phone has no motor).


## Astra's look at the code (29 November 2026): "not ready", eight and six points

Astra found the server's side sound: the card step and the accepting are held to the right
period under the calendar's lock, leftovers are ended without touching a request that is being
accepted, money is safe in each case, the migration is safe with hosts available at that
moment, and the three new addresses check the switch, the host and the request.

Taken:

- *The host's phone went on showing "You are available now" after the connection was lost.*
  When Connect cannot be reached, or no answer has come for more than two signs of life (a
  connection that hangs does not fail at once), the screen shows nothing from before, only
  "Cannot reach Connect" and "Try again"; the signs of life go on meanwhile, and one sign of
  life waits for its answer before the next is sent. Tried on the Android phone with the test
  website frozen for 13 seconds.
- *On a slow connection a customer could miss that the host had accepted:* every answer of the
  waiting screen was dropped for the next question. The timer no longer asks while its last
  question has no answer.
- *After "Decline and block" the app's list of requests could still show that person* from its
  memory. The block now tells that list to read anew.
- *Coming back to the front in the middle of switching on could leave the host on a loading
  screen.* A reading that was asked for during a step is done when the step is over.
- *The app could say "Something went wrong" after an accept that had gone through,* when only
  the reading of the panel afterwards failed. That is now "it cannot be told", and the app
  reads again and finds the call.

Not taken, with the reason:

- *A browser tab that was open across the update and switches on afterwards is not ended by its
  own closing;* *signing out on a phone leaves its period open.* Both end by the server's 15
  seconds of silence, like an app that is stopped without warning.
- *"Decline and block" does not say when a call still to come could not be cancelled.* The
  website's own step never did; it was moved as it was.
- *Six smaller points,* most about the check scripts.

## CodeRabbit (29 November 2026): twelve remarks, seven taken

Taken:

- *The phone's own readings could cancel each other on a slow connection,* as its signs of life
  could before Astra's look: one reading at a time now. And a reading that was asked for during
  an answer is done when the answer is over.
- *The app's address answered about "whose period" without the phone's name.* It refuses that
  now.
- *A browser tab from before this update could start a period that its own closing cannot
  end.* It is told to reload instead ("This page is out of date. Reload it, then switch on
  again."); it can still keep alive and end a period that was running when the update came.
- *If the tidying-up after a switch failed, the switch itself was answered as failed.* The
  switch stands; the helper tidies up at its next pass.
- *The host's list could show a request left over from an earlier period* until the tidying-up
  had run. The list shows the requests of the period that runs.
- *The website's panel could take an old answer for a new one* in the moment a switch was
  pressed.

Not taken, with the reason:

- *Giving the app the call's number when the panel cannot be read after an accept:* a second
  fault on top of a first; the call is on the host's home page as "Your next call".
- *Reading the clock after the locks for a new request; the same boundary (15,000 or 15,001
  milliseconds) in three places; a sign of life that waited on a lock bringing a lapsed period
  back.* Each needs two things to meet in the same instant, and none can take or move money.
- *The photo check script's line:* it reads the right file and passes.
