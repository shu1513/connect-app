# Plan 148: the time zone on a host's page, in plain words and open to change

The founder, 19 December 2026, about a host's shared page (the "one-pager"): the times are shown
in the visitor's own time zone automatically, yes? And there should also be an option to change
the time zone on that page. After my answer: "Also make it tappable".

## How it was

- The page already showed every time in the time zone of the phone or computer the visitor
  looks from, signed in or not, on the website and in the apps. Maya in Los Angeles opens
  6:00 PM; Ben in New York sees 9:00 PM.
- A small grey line above the calendar named that zone by its technical name: "Time zone:
  America/Los Angeles".
- There was no way to look at the times in another zone.

## How it is now

1. **The line names the zone in plain words**: "Time zone: Pacific Time (Los Angeles)". The
   names are the short list's (plan 96). A zone that has no line on that list is named by its
   city ("Kolkata"). This holds wherever the calendar of open times is drawn, also where the
   line cannot be pressed (the page of times a host proposes, a membership invitation in the apps).
2. **On a host's page the line can be pressed.** On the website it is the browser's own list;
   in the apps the line opens the list under it. The list is the short one: 24 common zones,
   with the visitor's own zone always on it.
3. **Picking a zone changes how the times are shown, nothing else.** The days, the times and
   the times written inside the request box follow the zone picked. A time that was already
   chosen stays chosen, and the calendar goes to the day it falls on there (11:30 PM in Los
   Angeles is the next day in New York). A call is one fixed moment either way: nothing can be
   booked wrong by it.
4. **The choice is not saved.** On the website it lasts while the person moves around the site
   without loading it anew, and both calendars on a member's page share it. In the apps it lasts
   while that host's page is open. The zone saved on a person's account (for emails and
   reminders) is not touched, and every other page keeps showing times in the device's own zone.

The short list moved to `src/lib/home/zone-list.ts`, so the apps build it on the phone from the
same file as the website (`src/lib/time-zones.ts` hands it on, unchanged, to the rest of the
website).

## What only I chose

The founder asked for the line to be tappable and agreed to the plain name. These are mine:

- **The short list only**, without "More time zones". A visitor whose own zone is not on it
  still has it, first on the list. Someone who wants to see the times in, say, Dubai while
  being elsewhere cannot. Easy to add if anyone asks.
- **Not saved, and only for the calendar and the request box under it.** A choice that followed
  the person to the home page would mix two zones on one screen (the week grid is drawn in the
  device's zone).
- **On the website the line is the list itself** (the browser's own chooser opens on a press),
  with no pop-up of our own. In the apps the list opens under the line, as on "Your account".
- **Only on a host's page.** The page of times a host proposes gets the plain name, not the list.
- **After signing up, the page is back in the device's own zone.** The link in the email opens
  the site anew, often in another window. The time Ben chose is the same moment and stays chosen.

## What is not built, and why (kept up to date)

- **Every zone in the world on the list.** See above.
- **Remembering the choice for the next visit, or carrying it through sign-up.** It would have
  to be stored on the device or put into the address; for a look at the times in another zone
  that is more than is needed.
- **The plain name in sentences elsewhere** ("Times are in your calendar's time zone
  (America/Los Angeles)" on a host's own pages). Left as it is; open since plan 96.
