# Plan 63: three small decisions, and one that needs no building

**Status:** built on 30 November 2026, in one change, by the builder, from the founder's
decisions of that day on the points plan 61 left open. Not yet tried: the check scripts and the
test website were not run for this change (only the type check, the lint and the unit tests of
the website and of the app, which pass).

## For the founder

### 1. "Member since" shows the first day

Your words: "member since should show first join date."

An example. Ben joined Hana's membership on 1 March. In June he paused, and on 10 September he
pressed "Resume". Until now Hana's list of members said "Member since September 10". From now
on it says **"Member since March 1"**, on the website and in the phone apps.

The same date also decides whose place comes first, in two places. Both now count from the
first day too:

- **At a renewal, when Hana's hours no longer hold every member.** This is the safety net for
  the rare case that her own choice has not settled it. The members who want a next month get
  their places one by one, from the one who has been there longest to the newest. Ben now
  counts from 1 March. Mia, who joined in July, came before him until today; now Ben comes
  before Mia.
- **When Hana offers fewer hours.** The page that asks her whom to keep starts with a
  suggestion: her newest members are set to "pause" until the others fit. Ben is now among the
  older ones there. Hana can still change every choice before she saves.

What stays as it was:

- A membership that **ended** (Hana ended it, or a bank dispute did) and begins again with a new
  invitation is a new membership, with a new first day.
- A membership that was resumed **before** this change keeps the date it shows today. Only test
  accounts have one, so nothing was repaired.

### 2. After the hold: one line for the customer

An example. Cory booked a paid call with Hana for $40. He presses "Hold $40.00 and confirm the
call", and his card is held. The call's page now tells him:

> **$40.00 is held on your card. You are charged after the call.**

- On the website the line stands under the countdown ("The room opens in …") and stays there
  on the camera check, until he joins or the booked start comes, whichever is first. A page
  left open past the start drops the line by itself.
- In the app it stands above the countdown.
- Only Cory reads it. Hana's page does not say it.
- The amount is the real one of his call.
- It is not shown for a free call, or for a call paid from a membership: nothing is held on a
  card for those.
- It stands until the booked start of the call. After the start it is gone, because time that
  is added during a call is held on its own, and then one figure could be too small.

### 3. The long "Not ready yet" list: folded

You asked me to decide. **A long list is folded.**

An example. Hana had a busy week and 30 payments are not ready yet. Her earnings screen in the
app now shows the total, "Not ready yet: $412.50", and under it one button: **"Show all 30
lines"**. A press opens the list, and the button then says **"Hide the list"**. What comes
after it (her last collection, money she owes back, her bank disputes, and the line about the
yearly statement) is no longer pushed far down.

A list of up to six lines is shown at once, as before.

Why this way:

- The website's earnings box already does exactly this: its list is closed when it has more
  than six lines. Now the app follows the same rule, with the same number.
- Nothing is taken away. The total is always in sight, and every line is one press away.
- It is the smallest change: only the app's screen. The server sends what it sent before.

What I did not do: move the yearly statement line up, cut the list into pages, or group the
lines by day. Each is a bigger change, and the fold already solves the problem.

### 4. "Use only": the app says nothing about an open invitation (decided, nothing built)

With the apps' memberships switch on "use only", a person who has an open invitation is told
nothing about it in the app. This is decided and stays as it is. The reason: a sentence in the
app that points to the website to pay risks Apple's rules, and the invitation email already
reaches the person.

## What was changed

1. **"Member since".** The date is written once, at the first joining, and "Resume" leaves it
   alone (`recordIntent` in `src/lib/membership/charge.ts`: `since` is kept when it is there). The
   list of members on the website and in the app, the order of places at a renewal
   (`placesKept` in `src/lib/membership/rules.ts`) and the suggestion on the page for fewer
   hours (`workOutCut` in `src/lib/membership/room.ts`) all read that one date, so none of
   them was touched. No change to the database's shape. The rulebook of plan 19 (row 11) says
   "counted from their last joining or resuming": this plan replaces that with "from their
   first joining".
2. **The hold line.** One sentence, `CALL_WORDS.held` in `src/lib/call-page/words.ts`. Whether
   it is shown is decided in one place for the website and the app (`heldWords` in
   `src/lib/call-page/gather.ts`). The website shows it in the call's page
   (`src/app/calls/[id]/page.tsx`). The app is sent it as the page's own sentence
   (`src/lib/app-door/calls.ts`), which the call's screen already draws above the countdown,
   so the app itself needed no change and a copy of the app that is already installed shows
   it too.
3. **The folded list.** `mobile/src/app/hosting/earnings.tsx`, with its small rule
   (`waitingFolds`, `waitingFoldLabel`) in `mobile/src/lib/earnings-rules.ts`.

No legal text changed, so `docs/for-the-lawyer.md` is untouched.

## The builder's choices (small, unconfirmed)

- A membership resumed before this change is not repaired (only test accounts).
- The hold line's words: your example, with the amount written with cents ("$40.00"), as every
  amount in the app is.
- The hold line stands until the booked start, not during the call.
- On the website the line sits under the countdown, not at the top of the page.
- The fold begins above six lines (the website's number), and the button's two names: "Show
  all 30 lines" and "Hide the list".
- The list is closed when the screen is first opened. If Hana opens it, looks at one payment
  and comes back, it is still open.

## After the review (30 November 2026)

Taken:

- A camera check left open past the booked start kept the hold line. The website's call room
  now hides it at the start, by its own clock (`heldWords` in `src/app/calls/[id]/call-room.tsx`).
- The sentence about the folded list now says "closed when the screen is first opened".
- The check of the website's line: seeing it on the screen needs a real browser, which the
  check scripts do not have, so that was not simple. The check still looks for the line in what
  the page sends to its countdown, and its note now says so. To look at by eye.

Declined:

- *Repairing memberships that were resumed before this change:* only test accounts have them;
  nothing is live yet.
- *Hiding the line on paid "Available now" calls:* the sentence is true there too, and the
  reason for it, reassurance, holds.

## After CodeRabbit's review (pull request 167)

Both points taken:

- The app kept the hold line after the booked start until its next answer from the server. The
  app's countdown now hides it at the start by its own count, as the website's call room does
  (`Countdown` in `mobile/src/app/calls/[id].tsx`).
- `membership-check` asked that the resuming be later than the first joining. Stripe's times
  are whole seconds, so the two can be equal; the check now only asks that "since" is still the
  first joining.

## To check

The check scripts that cover this were brought in line and **not run** (as asked):
`membership-check` (after "Resume", and after a second one, "since" is still the first
joining) and `app-calls-check` (after the hold the customer's page says the line, in the app
and on the website, and the host's page does not). The folded list has unit tests only; it
should be looked at on a phone with more than six lines. The hold line on the website should be
looked at in a browser: that it stands under the countdown, and that it goes at the booked start.
