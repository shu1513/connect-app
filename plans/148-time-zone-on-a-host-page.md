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

## What Astra found in the code (GPT-6.3 Astra, 19 December 2026)

Its verdict: not ready, six points. All six are taken.

1. **High.** On the night the clocks go back, two different moments have the same time of day.
   Ben picks New York time for a host in London on such a morning and sees "1:30 AM" twice. The
   apps already said which clock each means; the website did not (and never had, for someone
   who lives there). Now both read "1:30 AM EDT" and "1:30 AM EST".
2. In the apps, Ben's chosen time moved to the next day in the zone he picked, and the day he
   came from had no time left there: the calendar went to Maya's first open day and his request
   box was gone. The new day now counts at once.
3. On the website the choice followed Priya to the page of times a host proposes, which has no
   list to change it back. Only a calendar that has the list follows the choice now.
4. In the apps, the moments written inside the request box ("Full details") stayed in the
   phone's zone while the calendar showed another. They follow the calendar now, as on the website.
5. Maya chose a time on Monday, then opened Tuesday; picking a zone jumped back to Monday and
   brought that request back. Now only a time that is the chosen one on the day shown is carried over.
6. Anna picks a zone, changes her laptop's own zone and comes back to a host through a link on
   the site: the list could show another line than the zone the calendar used. The zone shown
   always has a line now.

## What CodeRabbit found (pull request #498)

Four minor points. One is taken.

1. **Taken.** In the apps: the phone itself changes zone while Maya's page is open, the page's
   next reading fails, and Ben then picks the phone's new zone from the list. The calendar fell
   back to the old zone. Picking the phone's own zone now takes it as it is at that moment.
2. **Not taken (apps and website, two comments).** Ben chooses 11:30 PM on Monday, opens Tuesday,
   then picks a zone in which that 11:30 PM falls on Tuesday: the time is chosen again, with
   its request. That is the calendar's rule from before this plan, on both: a time that was
   chosen counts again whenever the day shown has it (going back to Monday brings it back the
   same way). It is the time he chose, shown as such, and nothing is sent without his press.
3. **Not taken.** A calendar nobody has touched shows Maya's first open day. Her first open
   time can fall on the 22nd in New York and on the 21st in Los Angeles, so after picking Los
   Angeles the untouched calendar shows the 21st. That is her first open day there, which is
   what an untouched calendar shows; a day the person pressed stays.

## How it was checked

- The type check and the style check, website and phone app; all tests (2584 on the website,
  518 in the app); the phone bundle built for Android, as a proof that the shared list loads.
- On a private check database with a test website: `journey-check` and `phone-size-check`
  (which now expects the list, with a plain name chosen, and still no list for call lengths).
- A real walk in a hidden browser at a phone's width, pictures to the founder: the plain name;
  the 24 lines; Eastern Time picked, the same moment still chosen three hours later on the clock
  with its box; a late evening time that goes to the next day with the calendar; another day
  opened and no jump back; the page loaded anew, back on the device's zone; nothing wider than
  the screen.
- The iPhone app by hand on the simulator: the line as a link, the short list under it, the
  times moving with the zone, and a chosen 11:30 PM that became 12:30 AM on the next day with
  the calendar on that day.
- **Not tried:** the Android phone, and the night the clocks go back (no host's calendar
  reaches that far; the rule is the one the apps already use).

## What is not built, and why (kept up to date)

- **Every zone in the world on the list.** See above.
- **Remembering the choice for the next visit, or carrying it through sign-up.** It would have
  to be stored on the device or put into the address; for a look at the times in another zone
  that is more than is needed.
- **The plain name in sentences elsewhere** ("Times are in your calendar's time zone
  (America/Los Angeles)" on a host's own pages). Left as it is; open since plan 96.
