# Plan 114: the clock is out of sight during a call

## What the founder asked (11 December 2026)

"I am thinking that having the 'time left' visible all the time is not good for the
conversation. maybe we just do the count down when there is 2 minutes left. but there should be
some way for users to check the time left. but I just don't want it on the screen during the
conversation the whole time."

It follows the founder's rule from plan 113: as little as possible beside the other person, so
that people lose themselves in the conversation.

Then, the same day: "remember we would also offer the time extension in the customer's screen
if the host is not booked immediately after", and "we also save the customer's card right so he
doesn't have to type the card again in the short 2 minutes". Both were already so and are not
changed: see "What stays as it was".

## What is built (website and phone apps)

Cory is the customer, Hana the host.

- **During the call there is no clock on the screen.** Where "Time left 38:51" stood there is a
  small round button with a clock on it.
- **A press on that button shows the time for 6 seconds**, then it goes away by itself. A second
  press sends it away at once.
- **In the last 2 minutes the countdown shows by itself**, large and red, as it did in the last
  minute before ("This call ends in 1:53"). The small button is gone then: the time is in view.
- **Before joining** (the camera check) the clock stands in view as before: nobody is talking yet.

The same holds for what stood in the clock's place at other moments: "Starts in 3:10" for two
people who entered early, and "This call has run for 12:34" with its line underneath in a call
that is paid for afterwards. They show on a press, and the countdown with its reason shows by
itself.

## What stays as it was

- **Adding time.** From 2 minutes before the end Cory sees "Add time: +5 min, +10 min, +15 min,
  Other", if it fits before Hana's next call (less her break) and his own. It now appears at the
  same moment as the countdown.
- **The most that can be added:** 60 minutes in one request, never past Hana's next call (less
  her break) or Cory's next call, never more than 6 hours for the whole call, at most 5 requests
  in a call. The founder asked whether it should be "until the host's next call or maybe 2 hours,
  whichever comes first". I advised keeping 60 minutes for one request (the money is held on the
  card in the last 2 minutes; a larger amount is refused more often, and then the call ends);
  two people who want 2 hours add time twice. **The founder's answer is open.**
- **The card.** Added time uses the card that already holds the money for the call. Cory types
  nothing.

## Which points are mine, not the founder's

- A small clock button as the way to look (the founder asked for "some way").
- 6 seconds in view; a second press sends it away.
- That "Starts in" and "This call has run for" are out of sight too.
- That the clock stays in view at the camera check before joining.

## How

- `src/lib/extend/rules.ts`: `COUNTDOWN_SECONDS` 60 becomes 120. The apps take this number from
  the server (`countdownSeconds`), so an app that is already installed follows.
- `src/app/calls/[id]/call-room.tsx`: in the call, the clock line is drawn only during the
  countdown or until the moment a press set (`clockUntil`, read against the screen's own "now",
  so no timer of its own).
- `mobile/src/room/in-call.tsx`: the same with a small timer; the line under the clock follows.
- Words: `ROOM_WORDS.showClock` on the website; in the apps `CLOCK_WORDS` of their own (a new
  name in the list the server sends would lock a newer app out of calls on an older server).
- `scripts/app-room-check.ts` named the old 60 and is changed with it (not run: it needs the
  test website and a "_check" database).

## Checked how

- The website's tests, lint and types; the apps' tests (420), lint and types.
- **The website, a real 5-minute call between two hidden browsers** (11 checks passed): the clock
  in view at the camera check; in the call no time and a 32-pixel button on both screens; a press
  shows "Time left"; gone after 6 seconds; a second press sends it away; nothing at 2 minutes 5
  seconds; at 2 minutes the red countdown on both screens, with "Add time" on Cory's.
- **The Android test phone, a real 6-minute call:** the same four moments, looked at in pictures.

## What the check of the code found (11 December 2026)

`gpt-6.2-sol` at high effort through the Codex helper, one round, four points:

1. **Taken in part.** In a call that is paid for afterwards, the line under the clock was hidden
   with it. When such a call has got its end ("This call ends at 7:42 PM, because Hana's next
   call starts then", or because the bank said no), that is news and not a clock: the line now
   stays in view from the moment the end is known. The sentence about the price for each 15
   minutes, and an end that only lies ahead, stay behind the button (the builder's choice).
2. **Taken.** A screen reader was not told the time at the press: the website now says it once
   in a quiet line of its own, the apps announce it.
3. **Taken.** On the website, if the keyboard stood on the clock button when the countdown took
   its place, the keyboard was thrown back to the top of the page, far from "Add time": the
   countdown takes it now.
4. **Not taken.** The 6 seconds can be a little under 6 (the screen's clock ticks once a
   second). Nobody will notice, and a timer of its own is more code than it is worth.

Tried again after these: the website's real call (14 checks, with the screen reader's line and
the keyboard among them) and the app on the Android test phone.

## What CodeRabbit found

One point, taken: the lawyer's section 68 said the line under the clock is hidden with it, and
left out that the news of a fixed end stays in view. Corrected.

## What is not built, and why

- **Nothing was changed about how much time can be added**: the founder's answer is open.
- **The apps' dark band at the top and the row of buttons at the bottom still lie over the other
  person.** Offered to the founder (letting them fade); not asked for.
- **An older installed app** shows the clock all the time as before, but takes the countdown at
  2 minutes from the server.

## Not checked by anyone

The iPhone simulator, a real iPhone, Safari and Firefox, the phones' screen readers, a call that
is paid for afterwards (its clock counts up; the same code hides it), and a call entered before
its start.
