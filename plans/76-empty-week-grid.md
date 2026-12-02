# Plan 76: an empty week still looks like a calendar

**Status:** A plan only. Nothing is built. Written 2 December 2026 by the planner (Fable), from
the code as it is on `main` after pull request 207 and from what the founder said and approved
that day. Astra checked it the same day (what was taken is at the end). It changes one
drawing: the home page's calendar when the days in view hold nothing, on the website and in
the phone apps. Nothing changes in the database or in what the server sends.

**It replaces plan 75, choice O** ("when the days in view hold nothing, the hour grid is not
drawn"). The rest of plan 75, Part 4 stays.

## For the founder: what this is

Today Cory, a customer with nothing booked this week, sees only the dates, ‹ Today ›,
Calendar | List and the line "No calls in these days." It does not look like a calendar.

After this plan he sees a short calendar: the day names across, the hours from 9 AM to 5 PM
down, today's column lightly shaded, and in the middle a small box:

```
        Sun 29  Mon 30  Tue 1  [Wed 2]  Thu 3  Fri 4  Sat 5
 10 AM  ───────────────────────────────────────────────────
 11 AM  ──────────┌───────────────────────────┐────────────
 12 PM  ──────────│  Nothing booked this week │────────────
  1 PM  ──────────│      [ Find a host ]      │────────────
  2 PM  ──────────└───────────────────────────┘────────────
```

(A sketch, shortened: the real grid has eight rows, from 9 AM to 5 PM.)

Maya, a host, sees the same grid and box with a "Share your link" button in place of "Find a
host". A week that holds anything looks exactly as it does today.

## What the founder decided (2 December 2026)

1. When the days in view are empty, the grid is still drawn, but a short one with daytime
   hours only, and today's column lightly shaded.
2. In the middle of it, a small box with the words "Nothing booked this week" and one button.
3. A customer's button is "Find a host". A host's button is "Share your link", the same
   control as at the top of the home page (plan 74).
4. A phone-sized window on the website shows three days, as today. The phone apps get the same
   change, with their three days.
5. When the days in view hold anything, nothing changes.
6. Someone who has never had anything on the calendar still gets no calendar at all.

## Fable's choices (the founder can change any of them)

- A. **The short grid is 9 AM to 5 PM, eight rows, each two thirds as tall as usual** (40
  pixels, not 60). That makes it about 320 pixels high; the usual grid is at least 540. Nothing
  is drawn inside it, so the rows do not need the room a call's words need.
- B. **No red "now" line in the short grid.** The shaded column says which day is today. A week
  without today in it (after a press on an arrow) has no shaded column.
- C. **"Empty" means what it means today:** no call (also none that is over), no request either
  way, no time kept for someone and no dated note in the days in view. A week with only a note
  or only a kept time keeps the full grid.
- D. **The words are the founder's everywhere: "Nothing booked this week".** Also with three
  days (a narrow window, and the apps), and for whichever days are on the screen, a past or a
  coming week included. Three days are not quite a week, so a call on the fourth day is not
  counted; the planner first wrote other words for three days and took them back, because the
  founder named the text and one sentence is simpler.
- E. **Who counts as a host: whoever has "Share your link" at the top of the home page today.**
  That is someone whose host page is approved and not hidden. Everybody else gets "Find a
  host", also a host whose page is not approved yet or is hidden: she has no link to share.
  Someone who is host and customer gets one button, "Share your link"; search is in the top bar
  (in the apps: the Search place) as always. A paused account gets no special case.
- F. **"Find a host" opens the search page** (`/search`, whose title is already "Find a
  host"); in the apps it opens the Search place. The search box on the home page and
  "Suggested hosts" are each shown only to some people, so neither can be the target for
  everyone.
- G. **The line "No calls in these days." goes away only where the box replaces it.** The List
  view keeps it (a list has no grid to draw). The hint under a full grid does not change its
  words either: it says this line when the grid holds only requests to her or kept times.
- H. **The heading over empty days stays as it is:** the first and the last day ("Nov 29 – Dec
  5, 2026"), in both views. The List view of empty days has no day names, so the heading is
  what shows that a press on an arrow did something.
- I. **The box holds only the words and the button.** The tip line about bios stays where it
  is, under the button at the top of the page. After a copy, "Link copied. Paste it in your
  bio." appears in the box, as the control does everywhere.

## The build (one part, one pull request)

- `src/lib/home/calendar.ts` (shared by the website and the apps): the short grid's numbers
  (hours 9 to 17, 40 pixels an hour) and the box's words, "Nothing booked this week" and "Find
  a host". `hoursToDraw` does not change. Nothing new is imported, so the rule about what this
  folder may import is not touched.
- `src/components/calls-calendar.tsx`: one new input, `shareAddress` (her page's full address,
  or nothing). In the `empty` branch (today the one line, near line 257) the day names, the
  hours and the columns are drawn by the same code as the full grid, with the short hours, a
  light tint (`#fff7ed`) on today's column and the box in the middle: `ShareLink` with that
  address, or a link "Find a host" to `/search`. No notes row, no key, no row under it, no
  "now" line. The heading does not change. `data-calendar-empty` moves to the box; the grid
  says its hours in a `data-calendar-hours` mark for the check script. The comment that names
  plan 75, choice O names this plan.
- `src/app/page.tsx`: hands the calendar `shareAddress`, for the same hosts as the button at
  the top (`ownPageOpen`).
- `mobile/src/home/calendar.tsx`: one new input, `shareUrl`. The `empty` branch (near line
  234) draws the three day names, the short grid by the shared numbers (and no "now" line),
  today's column in the theme's `notice` colour (it has a dark form), and the box: "Share your
  link" into the phone's share sheet, as the button above does, or "Find a host", which opens
  the Search place.
- `mobile/src/app/(tabs)/index.tsx`: hands the calendar `home.hosting?.shareUrl`. The server
  already sends it; nothing changes in `src/lib/app-door/`.
- Not changed: the app's rules for this calendar (`calendarView` in
  `mobile/src/lib/home-rules.ts`) and their tests. The screen itself picks the short grid when
  the rule says "empty". (`mobile/src/lib/calendar-rules.ts` is the host's "Hours and time off"
  screen and has no part in this.)
- `docs/module-record.md`: one line, which says that plan 75's choice O was replaced.

## How it is checked

**Tests of the rules**

- `src/lib/home/calendar.test.ts`: the short grid's numbers and the box's words.
- `mobile/src/lib/home-rules.test.ts` passes unchanged: the rule it tests does not change.

**The browser check, `scripts/home-browser-check.ts`, section 8** (Cory, whose calls are all
over) is the only script that reads the old line. It is rewritten, with its heading comment:

- this week: one grid with seven day names and the hours 9 to 17, about 320 pixels high; today's
  column is shaded; no key, no block, no "now" line; the box says "Nothing booked this week"
  and its "Find a host" leads to `/search`; "No calls in these days." is nowhere; the heading
  names the first and the last day, as today;
- the next week: the same, with no shaded column and other days in the heading (the script's
  wait for the heading to change keeps working, because the heading keeps the dates);
- the List view still says the one line "No calls in these days.", with no box;
- "The week before" leads to his call: the full grid (hours 9 to 18 or more), no box;
- phone-sized (390): three days, the same words "Nothing booked this week", and neither the
  grid nor the box is wider than the screen;
- new: the script's host, in a week far ahead that holds nothing, has "Share your link" in the
  box and no "Find a host"; a press copies her full address (a stand-in clipboard written in
  this script, like the one in `scripts/share-link-check.ts`, which cannot be borrowed).

**Scripts that should pass unchanged** and are run once to prove it: `share-link-check`,
`journey-check` and `visits-check` (their hosts have nothing on the calendar, so the page still
has one share button), and `home-check` and `app-home-check` (they read what the server sends,
which does not change).

**The apps:** the jest tests, the type check in `mobile/`, and a look on the iPhone simulator
and the Android test phone: a customer and a host in empty days, in light and dark, and a tap
on each button. Pictures go into the pull request.

## For the lawyer

Nothing. No information is collected, kept or sent, and no agreement text changes.

## Not built now

- Today's column shaded in the full grid too. The founder said a week that holds something
  stays as it is.
- "Hosts to explore" under the search box on the website's search page, so that "Find a host"
  lands on faces and not only on a box. The apps' Search place already has them.
- A tap on an empty hour that starts a booking.

## Open questions for the founder

None that stop the build. One to look at: choice E (one button, "Share your link", for someone
who is host and customer).

## Astra's check of the plan (2 December 2026)

Four points. All four were true of the plan as it stood; each was settled the simplest way.

- *1. Other words on a phone than the founder named.* Taken: "Nothing booked this week"
  everywhere (choice D).
- *2. With the month as heading, an empty List view no longer showed which days are in view.*
  Taken, more simply than proposed: the heading is not changed at all (choice H).
- *3. An app test expects the "now" line at 10 AM on an empty calendar and would have failed.*
  Settled by leaving the app's rule alone: the screen leaves the line out of the short grid,
  and the test stays as it is.
- *4. The browser check waits for the heading to change after a press on an arrow; two weeks of
  one month would have had the same heading.* No longer arises: the heading keeps the dates
  (point 2), so the wait works as today.
