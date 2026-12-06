# Plan 88: "Available now" is a slide on the home page

**Status:** built 6 December 2026. A small change: the founder asked for it that day.

(First written as plan 87. Another change of the same day, the share menu, took that number
first, so this one became 88. Its commits still say "Plan 87".)

## For the founder: what this is

On the home page, "Available now" was a link in the row of hosting shortcuts. A host had to
open another page to find the slide.

Now the slide stands right beside "Hello, Hana". Next to it is a small "i" in a circle. Pressing
the "i" unfolds a few lines that say what "Available now" is. The link is gone from the row.
The phone apps have the same row at the top of their home screen.

## The founder's words (6 December 2026)

"Available now still shows up as a link in the home page. How about it is just a slide button
next to 'Hello Hanna' with the circle and 'I' for explanation of what it is (doesn't have to be
circle and 'I', you know what I want to achieve with it.)"

## Decisions

1. **The slide beside the greeting, and an "i" for what it is (the founder's).** On the
   website and in both phone apps.

2. **On the website, the home page is then the page to keep open (the builder's).** The rule of
   plan 84 stays as it is: "Available now" is on while the page that switched it on is open.
   So Anna slides it on at home and stays on the home page. If she goes to another page of
   Connect (Messages, Earnings), it switches off at once, as it does today when she leaves the
   "Available now" page. So that she is not surprised, the sentence "Keep this page open and
   in view: closing or leaving it switches this off at once…" stands on the page the whole
   time it is on, not behind the "i". Moving the calendar to another week does not count as
   leaving. In the phone apps nothing changes here: there it stays on while the app is in
   front, whichever screen she is on.

3. **People asking for a call now appear on the home page (the builder's).** On the website,
   a request shows up right under the greeting, with its 2-minute countdown and the buttons
   "Accept and start", "Decline" and "Decline and block". It is not listed a second time under
   "Requests for you". In the phone apps a box says that someone is asking, as before, and
   the home screen has a button "Show it" that leads to the screen where it is answered.

4. **A host who cannot switch it on yet sees the slide greyed (the builder's).** That is a
   host who has not passed the ID check, has no calendar yet, has hidden her page, or has not
   finished her payout setup. The reason, with the way to fix it, is in the lines behind the "i". (Plan 82 already
   drew the slide greyed for the ID check.)

5. **Who sees the slide (the builder's).** A host whose profile is approved and whose account
   is not paused, as in the phone apps before. Everyone else sees the greeting alone.

6. **What a host is told about a call that is paid for afterwards (plan 85, decisions 11 and
   18).** Those two sentences were "always on her 'Available now' screen". Now she can switch
   on from home, so they are also here: behind the "i" while it is off, and on the page itself
   from the moment she slides it on, before anyone can ask. (They only appear while the
   founder's switch for plan 85 is on.)

7. **The "Available now" page stays (the builder's).** The Hosting page, the requests page and
   an email still link to it, and it works as before.

## What gets built

- `src/app/host/now/now-panel.tsx`: the panel can be drawn in a second way, for the home page
  (`home`), and a small piece `HomeNowRow` draws the greeting, the slide and the "i". The
  logic (signs of life, leaving, what is said when it lapses) is the same code for both.
- `src/app/page.tsx`: the row in place of the plain greeting; the link taken out of the
  shortcuts; a request for a call now left out of "Requests for you" while the panel shows it.
- `src/lib/booking/now-words.ts`: the name of the "i" for a screen reader.
- `mobile/src/home/now-row.tsx` and the home screen: the same row, drawn from what the app's
  one "available now" already knows (`lib/now.tsx`). Nothing new is asked of the server.
- `scripts/home-check.ts`, `scripts/hosting-browser-check.ts`: the link is gone, the slide is
  there (greyed for a host with no calendar, absent for a customer and for a host waiting for
  approval).

## How it was tried

- Unit tests, type check and style check, website and phone app.
- By hand in a browser as the test host: the slide beside the greeting; the "i" unfolds the
  lines; sliding on shows "You are available now"; a test request appeared under the greeting
  with its countdown, and "Decline" left her on; moving the calendar by a week kept her on;
  going to Messages switched her off on the server at once; the row at phone width (the slide
  moves under the greeting); the greyed slide with the ID line behind the "i".

- On the iPhone simulator as the test host: the row on the home screen, sliding on and off,
  "You are available now" under it, and the lines behind the "i". Not looked at on the Android
  test phone.

## Astra's check of the code (6 December 2026, gpt-6.2-astra, effort high)

Four points, all small, all taken:

1. In the phone apps, a period that another place keeps alive (a browser tab) could end while
   the home screen went on showing "on". The home screen now asks again as often as the server
   says, as the "Available now" screen does, whenever this phone is not the one keeping it on.
2. In the phone apps, before the server has answered (or when it cannot be reached), the "i"
   opened onto nothing. It now says "One moment…", or why nothing can be shown.
3. On the website, a screen reader could miss the arrival of a request, and would have been
   read the countdown every second. A line that is always on the page now says "Asking for a
   call now (1)" when someone asks.
4. A host who has hidden her own page was told to get approved and set up her calendar. She
   is now told that her page is hidden, and which button on the Hosting page shows it again.

Astra also confirmed that the "Available now" page itself behaves as before, that the home
page's refresh every minute and a move of the calendar do not switch a host off, and that no
request can be missing from both lists.

## CodeRabbit's check (6 December 2026)

CodeRabbit first answered that the repository has "fewer than 10 stars", and then read the
whole change all the same. Four small points. Three taken:

1. On the website, a screen reader was not told when "Available now" went off because another
   tab that kept it on was closed. A line that is always on the page now says whether it is on
   or off.
2. On the website, when one person stopped asking and another asked in the same moment, the
   line for a screen reader stayed "Asking for a call now (1)" and nothing was said. The line
   now carries the names, so it changes.
3. In the phone apps, when the first reading of "available now" failed (no connection), the
   slide stayed grey until she left the home screen and came back. Pulling the home screen
   down now asks again, and the lines behind the "i" have a "Try again" button.

One not taken: if the founder switches on "pay after the call" (plan 85) while a host has her
home page open, she would slide on without the two sentences about it. The home page fetches
itself anew every minute and then has them, and the sentences also stand above any request
that is paid afterwards. So the gap is at most one minute, once, on the day of the switch.

The builder's own reading of the change found one more small thing in the phone apps: a
sentence the server answers to a press of the slide could be taken away too early. Put right.

From the look on the phone (the builder's): the green dot beside the words was taken out of
the phone row. With it, the row grew too wide the moment she slid on and jumped under the
greeting. The green slide says the same.

## What is not built, and why

- **Staying available while she moves around the website.** In the phone apps she can go to
  any screen and stay available. On the website that would need the signs of life to move out
  of one page into the whole site, and a box on every page when someone asks. It is a larger
  change to a rule the founder set in plan 84 ("off by closing the page"), and it was not
  asked for. It can be built if the founder wants it.
- **A note when she comes back to home and finds it off.** She switched it off herself by
  leaving, and the page said so beforehand.
