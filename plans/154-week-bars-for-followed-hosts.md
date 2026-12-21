# Plan 154: week bars for the hosts you follow

Asked for by the founder on 20 December 2026, on seeing a picture of "Hosts you follow" on the
home page: "I would not have the button 'call now' so big ... maybe a smaller teal text call
instead of a button?", and then, for the hosts who are not available right now: "should we have
a mini picture of their available time in the week? it can be super small and doesn't have to be
legible but if the host is available anytime in that week, i thought that having a mini picture
may show the customer that the host is available and is more likely to think about booking the
host."

## How it was

Sam follows six hosts. In "Hosts you follow" on his home page, Leo and Maya are available now:
each has a green dot, "Available now" and, on the website, a large orange button "Call now". The
other four show a photo and a name, and nothing says whether they have any time for him.

## How it is now

- **"Call now" is small teal words**, not a button (website). It still opens her page. The phone
  apps never had a "Call now" in this box and still have none.
- **A host who is not available now, and has a time Sam can book in the next seven days, has
  seven small bars** at the right of her row, where "Call now" would stand. One bar for each day,
  today first. A day with a time to book is teal, a day with none is pale grey. Under each bar is
  the day's letter (S M T W T F S).
- **Pressing the bars opens her page**: on the website at the booking part, in the apps her page.
- **A host with no time to book in the seven days has no bars**: her photo and her name, as before.
- **A host who is in a call** is not "available now" (as before), so she shows her bars meanwhile.
- The same on the website and in the phone apps.

## What counts as "a time to book"

Exactly what her own page offers him when he opens it: the times of the call length her page
opens with (the one nearest 30 minutes, `firstLength`), from `openTimes` in
`src/lib/booking/bookings.ts`): her open hours, less what is taken, less her notice, within how
far ahead she takes bookings, and nothing while she cannot be paid or has too many requests
waiting. So a teal bar never promises a day her page then refuses. Noah, who wants 24 hours'
notice, shows tomorrow grey once tomorrow's hours are less than 24 hours away.

A host who has blocked him, or whom he has blocked, has no bars: her page offers him no times
either.

The days are the days of the viewer's saved time zone (UTC for someone who has none).

## Where it is

- `src/lib/follows/week-rules.ts`: the seven days (`weekOf`) and the words a screen reader says
  ("Open times: Thu, Sat"). `src/lib/follows/week.ts`: the bars of several hosts (`weeksOf`).
- `src/lib/home/gather.ts`: asked once for the home page, for the website and the apps alike, and
  only for the shown hosts (at most eight) who are not available now and whose page is open.
- `src/app/page.tsx`: the website's row. `src/lib/app-door/home.ts` and `types.ts`: `week` on a
  followed host for the apps. `mobile/src/home/sections.tsx`: the apps' row.
- No database change. An installed app from before this plan ignores `week`; a new app with an
  older server draws no bars.

## Whose decision each point is

**The founder's:** "Call now" as small teal words; a mini picture of the week for a host who is
not available now; that it may be very small; the look with the day letters under the bars and
slightly wider bars (chosen from real pictures, "B, letters at bottom"; Astra, asked by the
founder, chose the same and proposed the wider bars).

**Mine, told to the founder before building:** seven bars for days, not a grid with hours; only
times that can really be booked; no bars for a host with nothing to book; pressing them opens
where she is booked.

**Mine, not told:**

- A. **The call length her page opens with decides** (the one nearest 30 minutes). So the day he
  presses is a day the calendar he lands on shows open. (First built with her shortest call;
  Astra showed that a day with room for 15 minutes only then opened a calendar with nothing on it.)
- B. **Hours for members only do not count**, also for a viewer who is her member: the bars are
  what anyone could book. His member time has its own box on the home page.
- C. **The viewer's saved time zone**, not the device's at that moment. It is the zone his other
  times are shown in on the server's side, and it needs nothing new from the browser.
- D. **Only the home page.** The Following page (behind "See all") keeps its rows and its orange
  "Call now" button; the founder spoke of the home page.
- E. **No bars for an available host.** "Call now" is the stronger offer and stands in that place.

## What Astra's check of the code changed (20 December 2026)

Four points, all taken: no bars between a host and a viewer of whom one blocked the other (her
page shows him no times); the call length her page opens with, not her shortest; only two weeks
of her hours are read for the bars, however far ahead she takes bookings (the page is read every
minute); and in the phone apps, while their "Available now" is switched off, a host who is
available now shows her bars instead of nothing.

## What CodeRabbit's review changed (20 December 2026)

Three points, all minor. **Taken:** if reading the bars fails, the home page is drawn without
them (before, the whole page would have failed). **Not taken, with the reason:**

- *The bars use his saved time zone, the calendar he lands on uses his device's.* True: for
  someone who is travelling, a time near midnight can be on Monday in the bars and on Tuesday in
  the calendar. It is choice C above; both show the same times, and the calendar names its zone.
  To take up if the home page ever learns the device's zone.
- *Bars that disappear can hint at a block.* A host with open times who blocks a follower loses
  her bars on his home page. Her page already shows him no times, so the bars say nothing her
  page does not; showing him bars for times her page refuses (as first built) was worse. No bars
  is also what a full or closed week looks like.

## Part 2: "Available now" in place of "Call now", and a quieter Following page (20 December 2026)

Asked for by the founder the same evening, on pictures of the Following page (the list behind
"See all"). On the website and in the phone apps alike.

**The founder's:**

- **No "Call now" beside a followed host.** In its place, at the right of her row: a green dot
  and "Available now" in small teal words, which lead to her page. Her page is where a call is
  asked for, so the number of presses is the same. The founder: "it doesn't seem so salesy".
  On the home page's box and on the Following page.
- **The Following page gets the week bars too,** at the right of a host who is not available now.
- **No "Unfollow" on the Following page.** It stood on every row. A customer stops following on
  the host's page, where he followed her.
- **No box colour of its own for an available host on the Following page.** Every host has the
  same plain box; "Available now" at the right says it.
- **No paragraph under the title "Hosts you follow".** It said who sees what, and that the page
  looks again every minute (no explaining text on screens).

**Claude's:**

- **"Unfollow" stays on the row of a host whose page cannot be opened** (her page is hidden,
  closed or suspended: a name with "Not taking calls at the moment."). There is no other place
  to stop following her.
- **The words are teal with a green dot,** so that they read as something to press. Her name
  beside them leads to the same page.
- **The apps are still sent the part `intro`, empty,** and the words "Call now" and "Unfollow":
  an app installed before this change reads them.

**What the removed paragraph said, and where it is still said.** "A host you follow can see your
name, your photo and your connected accounts, that you follow them, and your host page if you
have one that is open to everyone. Nobody sees whom else you follow." It is still said in the box
about the follow on the page after a call, in the Account page's words about the photo, and in
the Privacy Policy. `docs/for-the-lawyer.md` (section 53) says that this page no longer says it.

**Where it is:** `src/components/week-bars.tsx` (`WeekBars`, `AvailableNowLink`: one piece for
both pages), `src/app/page.tsx`, `src/app/following/page.tsx`; `followingFor` in
`src/lib/app-door/people.ts` sends `week` on a followed host; `mobile/src/ui/week-bars.tsx`,
`mobile/src/home/sections.tsx`, `mobile/src/app/following.tsx`.

## What is not built, and why (kept up to date)

- **The bars on a host's card in search, and for suggested hosts.** Not asked for. `weeksOf`
  would serve them as it is.
- **"Available now" as a link on a suggested host's card in the apps.** That card still says
  "Available now" as plain words under her price; only the rows of followed hosts were asked for.
- **Keeping the bars between two reads of the home page.** They are worked out afresh each
  minute, for at most eight hosts, as the suggested hosts' open times are. Not kept, so a time
  that was just taken is never shown as open. To look at again if the home page becomes slow.
- **Hours inside a day.** At this size they cannot be read, and the founder asked for a hint, not
  a calendar.
