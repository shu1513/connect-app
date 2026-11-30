# One time zone on a screen (a change to plan 45 parts 16, 16b and 16c, and to plan 47's page)

**Status:** built on 30 November 2026. A plan, written 30 November 2026 by the builder from the
founder's decision of that day.

## For the founder: what this is

On the bank dispute screen of the phone app you saw the call's time as "2:15 AM EST" and, right
under it, "Opened" and "Choose by" in "PST". The first was written by the server for the time
zone saved on the account; the other two were written by the phone for the zone the phone is in.
You said it should be one time zone that makes sense for both, and decided: **every time on that
screen is shown in the account's own time zone, the one the website and the emails use, with the
zone's short name.**

An example. Hana's account is set to New York time and she is travelling in Los Angeles. Tom's
bank opens a dispute over her call with him. Before, her phone said "your call with Tom on
Saturday, November 28 at 2:15 AM EST" and "Choose by Nov 30, 11:15 PM PST". Now it says "Choose by
Tuesday, December 1 at 2:15 AM EST": the same moment, written the same way as the call's time
above it and as the email she got about it.

The same mixing was in four more places, and they are put right the same way:

- **The same page on the website** ("A bank dispute"), for the host and for you as the founder:
  the call's time was in the account's zone, every other time in the zone of the browser.
- **The website's page of one take-back** ("Money owed back"): the same.
- **The phone's earnings screen:** the list "Bank disputes" named each call's time in the
  account's zone, while every other line of that screen was in the phone's zone.
- **The phone's screen of one take-back** was all in the phone's zone. It mixed nothing, but it
  is reached from the two screens above, so it now reads like them.

Nothing about a dispute or a take-back changes: no deadline, no amount, no rule. Only how a
moment is written out.

## What is there today (read in the code on 30 November 2026)

- The sentence that names what a dispute or a take-back is about ("the payment for your call
  with Tom on Saturday, November 28 at 2:15 AM EST") is written on the server by `whenFor`
  (`src/lib/booking/emails.ts`) for the reader's account zone, on the website and for the app
  (`about.what` in `src/lib/disputes/record.ts`).
- Every other moment in those sentences travels as a moment. The website writes it in the
  browser with `LocalTime` (the browser's zone). The app's door hands it on as `{ time }`, and
  the phone writes it with `localTime` (the phone's zone).
- The app's door for a take-back (`src/lib/app-door/owed.ts`) took the call's written time out
  of the website's sentence again and put a moment in its place. The door for a dispute
  (`src/lib/app-door/disputes.ts`) did not. That is why the dispute screen mixed and the
  take-back screen did not.

## Decisions

1. **On the dispute screen every time is in the account's zone, with the zone's short name.
   (founder)**
2. **The server writes those times, the phone only shows them. (builder)** The door sends the
   words ("Tuesday, December 1 at 2:15 AM EST") in the place of the moment. The phone app needs
   no change, and an app that is already installed shows the new words at once.
3. **The words are the emails' words. (builder)** One writer, `whenFor`, for every time on these
   screens: weekday, month, day, time, zone. So the screen and the email about the same dispute
   say the same thing, letter for letter. An account without a saved zone reads New York time,
   as in its emails.
4. **The same for the website's dispute page, the website's take-back page, the phone's
   earnings screen and the phone's take-back screen. (builder, from the founder's "check the
   others for the same mixing")** The earnings screen as a whole, not only its two lists: one
   screen, one zone.
5. **Left as they are. (builder)** The phone's home screen says "A bank dispute waits for your
   answer until ..." in the phone's zone, like every other time on the home screen: nothing is
   mixed there. The website's Hosting page writes every time in the browser's zone and names no
   call's time in words: nothing is mixed there either. Every other screen is untouched.
6. **One exception on the founder's page: what was sent to the bank. (builder, after Astra's
   check)** The founder can open "What was sent to the bank" on the dispute's page. That is the
   record exactly as the bank got it, and its times are in UTC and say so, because a bank's
   reader may be anywhere. It is not rewritten. Its heading now says "(as sent: its times are
   in UTC)".
7. **The founder's box "When the host's email arrived" is in the same zone as the page.
   (builder, after Astra's check)** The page names the zone beside the box and reads what is
   typed in that zone. For an account without a saved zone that was UTC, while the page's
   times are in New York time: a time copied from the page would have been taken four or five
   hours early. Now it is New York time in all three places (`zoneFor`).

## What changes, and where

- `src/lib/app-door/account-time.ts` (new): `inWords`, which writes each moment of a shared
  sentence out for the reader's account.
- `src/lib/app-door/disputes.ts`: "Opened", "Choose by" and "sent on" are written with it. The
  home screen's line keeps its moment.
- `src/lib/app-door/owed.ts`: the take-back's screen and the list on the earnings screen are
  written with it; the step that took the call's written time out again is gone.
- `src/lib/app-door/earnings.ts`, `earnings-shown.ts`: "Call on", "month to", "ready on", "Your
  last collection, on" and "You can collect again from" are written for the account.
- `src/components/owed-parts.tsx`: takes the reader; with one, a moment is written for the
  reader's account. Without one (the Hosting page) it is as before.
- `src/app/disputes/[id]/page.tsx`, `src/app/debts/[id]/page.tsx`: every time for the reader's
  account, the founder's lines too (but for what was sent to the bank, decision 6).
- `src/lib/booking/emails.ts`: `zoneFor`, the one place that says which zone an account
  without a saved zone reads in. The two pages' box "When the host's email arrived" and the
  two actions that read it (`actions.ts` beside each page) use it.
- The phone app (`mobile/`): comments only.
- `plans/45-phone-apps/` parts 16, 16b and 16c: a note at the end of each, saying that this
  plan replaces "the phone's own time" there. `docs/module-record.md`: a short entry.

## How it is checked

- `scripts/app-disputes-check.ts`: the host's account is set to New York. "Opened", "Choose by"
  and "sent on" must be the words `whenFor` writes for New York, and one new check reads the
  whole screen and fails if any moment is still left for the phone to write, or any written
  time does not end in the account's zone.
- `scripts/app-owed-check.ts` and `scripts/app-earnings-check.ts`: the same for a take-back's
  screen, the two lists and the earnings lines.
- `src/lib/app-door/earnings-shown.test.ts`: the lines carry what the writer handed in.
- The scripts were updated, not run, in this change.

## For the lawyer

Nothing new. No deadline moves and no sentence changes its meaning: a moment that was written
for the phone's zone is now written for the account's zone, and names that zone.
