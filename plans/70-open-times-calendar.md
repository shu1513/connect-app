# Plan 70: Open times as a month calendar, and "Copy your link"

**Status:** Parts 1 to 3 are built and merged (pull requests 181, 183, 184). Part 4 (the phone's own first day of the week) is built; the rebuild of both test apps and its walk are still to do. Written 1 December 2026 by the builder, from the code
as it is on `main` after pull request 178, and from what the founder decided that day after the
builder and Astra were asked. Astra checked it twice the same day, and a fresh review stood in
for CodeRabbit on the pull request (what was taken and what was not is at the end). It changes how plan 04's open
times are drawn on a host's page and adds to plan 45 part 05 (a host's page in the phone apps).
No rule about which times are open changes, and nothing in the database.

## For the founder: what this is

Today a host's page lists her open times day by day: four days, then "Show more days". An
example. Cory wants a call with Mia in three weeks. He has to press "Show more days" three times
and scroll.

After this plan he sees a small month calendar, as on Calendly. On a phone:

```
 Ask for a call
 Length [ 30 minutes, $40.00 ]  [ Show times ]
 Times are shown in your time zone (America/Los Angeles).

    ‹      December 2026      (›)      (›) filled: more open days in January
   Su   Mo   Tu   We   Th   Fr   Sa
              1    2    3    4    5      grey: no open times, cannot be tapped
    6    7    8    9   10  [11]  12      bold: open days; [11] is the chosen day
   13   14   15   16   17   18   19
   ...
 Friday, December 11
 [ 3:00 PM ] [ 3:35 PM ] [ 4:10 PM ] [ 6:00 PM ]
```

On a laptop or tablet the same two pieces stand side by side:

```
    ‹    December 2026    (›)     |  Friday, December 11
   Su  Mo  Tu  We  Th  Fr  Sa     |  [ 3:00 PM ] [ 3:35 PM ]
            1   2   3   4   5     |  [ 4:10 PM ] [ 6:00 PM ]
    6   7   8   9  10 [11] 12     |
```

Cory taps a day and its times appear. He taps a time and goes on to the booking page, exactly as
today. A member of Mia's sees her member times in the same calendar, with the star on the times
that are for members only.

Mia, the host, gets a button "Copy your link". It copies the full address of her page, ready to
paste into her Instagram bio.

## What the founder decided (1 December 2026)

Every point here is the founder's and is not reopened.

1. **A month calendar in place of the day-by-day list** on a host's public page. Days with open
   times can be tapped, empty days are greyed out, arrows go to other months. The chosen day's
   time buttons are shown with it. Times stay in the customer's own time zone.
2. **It depends on screen size.** On a phone the calendar is on top and the day's times are
   below. On a wide screen (laptop, tablet) the calendar is on the left and the times on the
   right.
3. **Two details that were the builder's; the founder saw them and kept them.** The calendar
   opens on the month of the first open day, with that day already chosen. The "next month"
   arrow stands out when open days continue there.
4. **A "Copy your link" button for hosts,** giving the full web address of their page. Where it
   belongs and what it says was left to the builder (choices L to O).

## The builder's choices (the founder can change any of them)

**The calendar.**

- A. Both places that show times get it: the ordinary "Ask for a call" times and a member's
  times. They are drawn by one piece of code today (`SlotPicker`), and that piece is replaced,
  so the two can never look different. It is used nowhere else.
- B. The star for a member-only time stays where it is: on the time button, with the line "★ A
  time for members only" above. A day in the calendar carries no star.
- C. "The customer's own time zone" decides which day a time belongs to, as today. A time that
  is Monday 11 PM for Mia in Los Angeles is on Tuesday in the calendar of Cory in New York.
- D. The months that can be reached run from the month of the first open day to the month of
  the last one. A host opens her times 2, 4 or 8 weeks ahead, so that is three months at most.
  The "previous" arrow is grey and off on the first month, "next" on the last.
- E. "Stands out" means: the "next" arrow is a filled circle in the site's orange while a later
  month has open days. That is one rule with D: the arrow is either filled or off.
- F. Going to another month chooses that month's first open day, so times are always in view.
- G. The chosen day shows all its times, wrapped in rows as today. "Show more days" goes.
- H. The week starts on the day that is usual where the customer's language is spoken (Monday
  in most of Europe, Saturday in some countries), and on Sunday when the browser cannot say.
  That is the home page calendar's own rule (`weekStartFrom`), used as it is. Today's date has
  a small mark. The apps cannot ask that question the way a browser does: on the Android phone
  set to German the week started on Sunday (the walk of part 3). The founder decided on
  1 December 2026 that the apps ask the phone itself, through an add-on (part 4), and show
  Sunday first when the phone gives no answer. The website does not change.
- I. The length choice and "Show times" stay above the calendar as they are. Choosing another
  length loads the page again and the calendar opens on the first open day again.

**A day with no times, a host with no times.**

- J. A day with no open times is a grey number. It cannot be tapped or reached by keyboard, and
  a screen reader says "no open times" for it. Past days look the same.
- K. A host with no open times gets no calendar at all, only today's sentence ("There are no
  open times for this length right now. Please look again later."). The same for a member
  ("…before your month ends") and for a host who is not taking calls. An empty calendar is never
  drawn. One rare case: a host with open days in December and February and none in January.
  January is then all grey, with "No open times in January" where the times would be, and the
  filled arrow leads on.

**"Copy your link".**

- L. It belongs in two places, both where her address is shown today: on the hosting settings
  page, and on the home page in the line "Your page: /h/mia_cooks" under the "Hosting"
  shortcuts, because that is the page she sees every day.
- M. On the settings page the address is written out in full
  ("https://…/h/mia_cooks", still a link to her page), with the button beside it. What she sees
  is exactly what is copied. The home page's line stays short, with the button beside it.
- N. The button says "Copy your link". After a press it says "Copied" for two seconds. If the
  browser refuses to copy, the button itself shows the full address beside it, to select and
  copy by hand: "Could not copy. Your link: https://…/h/mia_cooks". So it works the same in
  both places.
- N2. The address is the site's public one: the setting `PUBLIC_APP_URL` first, and the sign-in
  address (`BETTER_AUTH_URL`) only when that is not set. The app's "Share this page" reads only
  the sign-in address today; it gets the same rule.
- O. Only a host whose page is approved and not hidden gets the button. A link to a page that
  is hidden, waiting or declined would lead her followers to "Not found".

**The phone apps.**

- P. The apps get the same calendar, in part 3 of this plan and not in the website's pull
  request. Why the same: the founder's rule of plan 69 (decision 8), "everything on the web
  should also be in the mobile". Why later: the same rule allows each phone part to come after
  its website part; the app draws its screens with its own code, so the calendar is built a
  second time there, and it needs its own walk on both phones. The rules behind it (which day
  a time falls on, which months, which day is chosen first) are written once and used by both.
- Q. In the apps the calendar is always on top with the times below. The apps run upright only
  and not on tablets, so there is no wide screen to lay out for.
- R. In the apps the host's button is "Share your link". It opens the phone's own share sheet,
  which has "Copy" and also Instagram, Messages and the rest. The app's host page already does
  this for visitors ("Share this page").
- S. The short list of eight times on a membership invitation stays a plain list, on the
  website and in the apps. Eight times to read are not worth a calendar.

## Keyboard and screen reader, the basics

- Every open day and both arrows are real buttons. Tab reaches the arrows and the open days,
  Enter or Space chooses. Grey days are skipped.
- Pressing a day moves the keyboard's place to that day's heading ("Friday, December 11"), so
  the next Tab is its first time. Nobody has to tab through the rest of the month. Only a press
  on a day does this: not the page's first opening, and not an arrow, which keeps the
  keyboard's place so it can be pressed again.
- A screen reader hears each day in full ("Friday, December 11, 4 open times"), which day is
  chosen, the month's name when it changes, "Previous month" and "Next month" on the arrows,
  and each time with its day ("Friday, December 11, 3:00 PM, a time for members only").
- Open days differ from grey ones by weight and shape, not by colour alone.
- Every day and time is at least 44 points tall, the site's rule for a finger. On a narrow
  phone a day is one seventh of the width.
- "Copied" is said to a screen reader too.
- Not built: moving through the days with the arrow keys.

## What already exists and needs no building

- Which times are open, for anyone and for a member, and which are for members only
  (`openTimes`, `memberOpenTimes`). The page already gets every open time up to the host's 2, 4
  or 8 weeks (`HORIZON_CHOICES_WEEKS`), so the calendar needs nothing new from the server.
- The booking page a time leads to, and its refusal when a time was taken a moment before.
- The sentences for "no open times" and "not taking calls" (`ASK_WORDS`, `notTakingWords`).
- The calendar day of a moment in a time zone (`dayOf` in `src/lib/home/rules.ts`), and the
  first day of the week (`weekStartFrom`), both used by the home page's calendar.
- In the apps: the list of times with its star (`mobile/src/hosts/slots.tsx`), "Share this
  page" on a host's page, and the full address the server sends for it (`shareUrl`).

## The parts, in the order they are built

Each part is one pull request that can be merged on its own. None changes the database.

### Part 1: the website's calendar

- `src/lib/home/month.ts` (new, with tests): the plain rules. Times grouped by day in a time
  zone; the first open day; the weeks of a month; the month before and after; whether a later
  month has open days; and which day is chosen when the times change (the chosen day while it
  still has times, otherwise the first open day). It lies in a folder the phone app can read and imports nothing from
  outside it, so part 3 uses the very same rules.
- `src/components/slot-picker.tsx`: the calendar and the chosen day's times, in place of the
  list. What the page hands it stays the same (the times, the link, the starred times and the
  star's words), so `src/app/h/[handle]/page.tsx` does not change and both places get the
  calendar at once. Side by side from 640 points of width, stacked below that.
- `src/components/warm-ui.css`: the look of a day, the chosen day and the arrows. The site
  makes every button at least 44 points wide (`.warm-page button`), and seven of those need
  308 points; a 375-point phone leaves about 293 inside the card. So the day buttons are freed
  from the 44-point least width. Their height stays 44.
- `docs/module-record.md`: one line.

**It must prove:**
- Tests of the rules: a time late on Monday in Los Angeles is on Tuesday in New York; the
  first open day and its month; eight weeks that reach into a third month; weeks that start on
  Sunday, on Monday and on Saturday; "next" is off on the last month; a month with no open day
  between two that have some; the chosen day stays while it has times and gives way to the
  first open day when it has none.
- A hidden browser against a scratch database, phone-sized and wide: the calendar opens on the
  first open day with its times; a grey day does nothing; the arrows move and stop where they
  should; the filled arrow is there only when a later month has times; a time leads to the
  booking page with the right start and length; a member sees the star on member-only times
  only; a member on the page of a host who has hidden it taps a starred time and reaches the
  member's booking page (`as=member`, the chosen length, the exact start), not an ordinary
  paid request; hosts with 2, 4 and 8 weeks; a host with no times shows the sentence and no calendar;
  the browser set to another time zone moves the days.
- The same walk with the keyboard alone, and once listened to with the Mac's screen reader.
- The times are drawn only in the browser, so no check script reads them off the page. The
  booking scripts (`booking-check`, `member-calls-check`, `journey-check`) are run all the same.

**Astra's check of the code (1 December 2026): three points, all true and all taken.**
- *1. The day and month names followed the browser's own calendar,* so in Persian the button
  "11" was named "20 Azar". The names are now the Gregorian calendar's, like the numbers.
- *2. An arrow switched off while the keyboard stood on it lost the keyboard's place.* The
  arrows are now said to be off (`aria-disabled`) and do nothing, and stay where Tab is.
- *3. A grey day's number was too pale to read* (2.5 to 1 on white). It is a darker grey now
  (4.8 to 1); open days still differ by weight and shape.

**The review of pull request 181 (1 December 2026), in place of CodeRabbit.** A fresh Fable
review read the code and found nothing that must change. Two optional points:
- *1. The status line still said "nothing is built".* True; taken.
- *2. The few lines that ask the browser for the week's first day are copied from the home
  page's calendar.* Not taken: the rule itself (`weekStartFrom`) is already shared, and
  importing the lines would tie a host's page to the home page calendar's file.

### Part 2: "Copy your link" on the website

- `src/lib/profiles/host-page.ts`: one small function for a host page's full address, by the
  rule of choice N2, with a test (public and sign-in address set to two different sites: the
  public one is used). The app's "Share this page" (`src/lib/app-door/host-page.ts`) takes its
  address from it too, so the website and the apps can never hand out two different addresses.
- `src/components/copy-link.tsx` (new): the button with "Copied", and the full address shown
  when copying fails.
- `src/app/host/page.tsx` (near line 328): the full address and the button.
- `src/app/page.tsx`: the button beside "Your page: /h/…" under the "Hosting" shortcuts.
- `scripts/journey-check.ts`: it expects the exact words "Your page is public: /h/<handle>"
  on the settings page today. It now expects the full address, and that it links to her page.
- `scripts/app-hosts-check.ts` (line 271): it expects the app's share address to begin with
  the address the script itself was started with (`--app`). Where the public address is a
  different one, it would fail on the correct link. It now expects the public address, by the
  rule of choice N2.
- `docs/module-record.md`: one line.

**It must prove** (hidden browser): after a press the clipboard holds the full address, and
that address opens Mia's page for someone who is not signed in; with copying refused, the full
address is shown beside the button on both pages; the button is on both pages for an approved
host; it is absent for a host who is hidden, waiting, declined or suspended, and for someone
who is not a host; the line "Your Connect address: /h/mia_cooks" is unchanged.

**Astra's check of the code (1 December 2026): two points, both true and both taken.**
- *1. On the settings page the link showed the full public address but led to the short one.*
  Where the page is open on another address than the public one, the browser's own "copy link
  address" then gave a different address than the button. The link now leads to the full
  address too; `journey-check` expects that.
- *2. A second press while "Copied" still showed did not start the two seconds again,* so the
  word could vanish right after the press. Every successful copy starts them again now.

**The review of pull request 183 (1 December 2026), in place of CodeRabbit.** One point, not taken: *the button is only about 34 points tall.* Not so: both pages stand inside the site's frame, where every button is at least 44 points tall by the site's own rule (`.warm-page button` in `warm-ui.css`).

### Part 3: the phone apps

Needs parts 1 and 2. No new server route; two existing answers gain one field.

- `mobile/src/hosts/open-times.tsx` (new): the calendar with the chosen day's times, on the
  rules of part 1. Used in both places of `mobile/src/app/h/[handle].tsx` (ordinary times and
  member times). On her own page the times are shown to read, as today. This screen reads the
  times again every minute and whenever the app comes back to the front. The chosen day and
  month must not jump then: the chosen day stays while it still has times, and gives way to
  the first open day only when it has none (the rule of part 1). The same holds when Cory
  chooses another length.
- `mobile/src/hosts/slots.tsx` stays for the invitation's short list
  (`mobile/src/app/memberships/[id].tsx`).
- "Share your link": the server adds the full address to what the Hosting screen and the home
  screen are sent (`src/lib/app-door/hosting.ts`, `home.ts`, `types.ts`), only for a page that
  is approved and not hidden. The button stands where "/h/handle" is plain text today
  (`mobile/src/app/hosting/index.tsx`, `mobile/src/app/(tabs)/index.tsx`). The app's own
  checks of those two answers accept the new field (`mobile/src/lib/home-rules.ts` line 65,
  `mobile/src/lib/hosting-rules.ts` line 59).
- Each day and arrow tells the phone's screen reader what it is, whether it is chosen and
  whether it is off.

**It must prove:** the app's type check, lint and tests; `scripts/app-home-check.ts` (line 279) and
`scripts/app-hosting-check.ts`, extended for the new field; `npx expo export` (the app now
reads `src/lib/home/month.ts`); a walk on the Android test phone and the iPhone simulator, as a
visitor, a customer, a member and a host, once with each phone's screen reader on. In the walk
a day in the second month is chosen and the screen left open for two minutes: the day stays.
One phone is set to German once: the week should start on Monday there.

**Astra's check of the code (1 December 2026): four points, all true and all taken.**
- *1. The time zone and "today" were looked up inside the calendar,* and the app's build keeps
  what a piece looks up while drawing for as long as the piece lives. A phone carried to another
  zone could show a time under the wrong day, and today's mark stayed behind after midnight. The
  screen now reads the zone with every reading of the page and hands it in, with its own clock.
- *2. On Android the chosen day's heading was not a place a screen reader can stand on,* so
  TalkBack could stay on the day pressed. The heading is marked as one now.
- *3. A long name of a weekday was cut short* (in Swahili five of the seven begin with "Juma").
  The names may now go on to a second line.
- *4. A grey day that is today had the mark but did not say "today".* It does now. The
  website's grey day has the same gap and is left for now: part 1 is not reopened here.

**The review of pull request 184 (1 December 2026), in place of CodeRabbit.** A fresh Fable
review read every changed line and found nothing that must change in the code. Two points:
- *1. The week may always start on Sunday in the apps.* The phone is asked for the week's first
  day the way a browser is, and the phones' engine may not know that question; the tests run on
  a computer, which does. Not confirmed either way: the walk so far was on an English iPhone,
  where Sunday is right. Taken as a step of the walk (a phone set to German) and a sentence in
  choice H. Not taken: a new package and a new build of the apps to ask the phone another way.
  A German customer who sees Sunday first still sees the right dates under the right names. If
  the German phone shows Sunday, the founder decides whether that is worth a new build.
- *2. The record said the two check scripts were not run.* True then. Both were run after the
  build against a scratch database, with the server on the same addresses: `app-hosting-check`
  and `app-home-check` each ended "All checks passed". The record says so now.

**CodeRabbit's review of pull request 184 (1 December 2026): four points.** It reviewed the
pull request after all.
- *1. A time's label followed the phone's zone of the moment, its day the zone of the last
  reading.* True, for a phone carried to another zone before the next reading. Taken: both
  kinds of label are written in the zone the days are grouped by.
- *2 and 3. The two check scripts expect the public address from their own settings,* so a
  server started with another one fails a correct answer. True. Taken as a sentence in each
  script: both read `.env.local`, as the server does. Not taken: a new argument for the
  address; part 2's `app-hosts-check` works the same way.
- *4. `app-hosting-check` looks for "project", "diary" and "tip" in every answer, and the
  answers now carry the site's address.* True: a site named with such a word would fail it.
  Taken: the site's own address is left out of that reading. Edited, not run again.

**Walked so far (1 December 2026):** the iPhone simulator, in English: the calendar, a chosen
day, and that day kept through the one-minute reading. The Android test phone, set to German:
everything was right except the week's first day. The weekday row read "So Mo Di Mi Do Fr Sa",
Sunday first, where the website shows Monday for German. That is what part 4 puts right. Still
to do: each phone's screen reader.

### Part 4: the phone's own first day of the week

Needs part 3. Decided by the founder on 1 December 2026: "do the add-on, plan first", and "I
also don't want the add-on to slow down our performance or cause us problems". Nothing on the
server, nothing in the database, and the website does not change.

**What it is.** An example. Jonas in Berlin has his phone set to German. Today the app's
calendar of Mia's open times starts each week on Sunday, and the website starts it on Monday.
After this part the app asks Jonas's phone which day his week starts on, and draws Monday
first. Cory's phone in Los Angeles says Sunday, and nothing changes for him.

**Why the app cannot do it alone.** The website asks the browser. The engine that runs the
app on a phone does not know that question, so the app fell back to Sunday for everyone. The
add-on `expo-localization` is a small piece from the makers of the toolkit the apps are built
with. It asks the phone's own system.

**What is built.**

- `mobile/package.json` (and its lock file): `expo-localization`, installed from `mobile/`
  with `npx expo install expo-localization@58.0.5`. That is the version the app's version of
  the toolkit names (`~58.0.5` in its own list). Afterwards `package.json` must hold the exact
  number `58.0.5`, with no sign before it, like the other packages. If the installer adds a line for the add-on to `mobile/app.json`, the
  line stays as it is written; nothing else is set there.
- `mobile/src/lib/host-rules.ts`: one small plain function with tests. It takes the phone's
  answer and gives the day the calendar starts on. The add-on counts 1 for Sunday to 7 for
  Saturday; the website's rule (`weekStartFrom`) counts 1 for Monday to 7 for Sunday. So this
  is a function of its own. It gives 0 for Sunday to 6 for Saturday, as the calendar counts
  (the phone's number less one), and anything that is not a whole number from 1 to 7 (no
  answer at all, too) gives 0, Sunday.
- `mobile/src/hosts/open-times.tsx`: the few lines that ask the app's engine today are
  replaced by the add-on's answer (its `useCalendars`, the first calendar's `firstWeekday`),
  and the import of `weekStartFrom`, then used nowhere in the file, goes.
  It is read through the add-on's own hook, so the calendar is drawn again when the answer
  changes, and is not looked up once and kept (Astra's point 1 of part 3). The hook is asked
  at the top of the piece, above the line that draws nothing for a host with no open times:
  today's lines stand below that line, and a hook that is asked only sometimes breaks the
  screen. The one answer goes to both the row of weekday names and the weeks. Nothing else
  in the calendar changes.
- `docs/module-record.md`: one line.

The home screen's calendar in the apps shows three days from today and has no first day of
the week, so it is not touched. `mobile/src/hosts/slots.tsx` neither.

**The founder's worry: speed, size, and what could go wrong.**

- *Speed.* The add-on does no work in the background, asks nothing over the network, needs no
  permission and keeps nothing about the person. It reads a setting the phone already holds.
  By Astra's reading of its code, it reads once, keeps the answer, and reads again only when
  the phone says a setting changed: so the screen's reading of the times every minute asks
  the phone nothing new. The builder reads the same in the installed code before using it.
  Nobody should be able to notice it.
- *Size.* A small piece of the phone's own code and a little script. The builder expects well
  under a tenth of a megabyte on each phone, but has not measured it: the add-on is not
  installed yet. The size of the two test apps before and after, built the same way, goes
  into the record as measured.
- *A version that does not fit.* The most common trouble with an add-on. Avoided by naming
  the version from the toolkit's own list, and checked with `npx expo install --check`, which names every
  package that does not fit the app's version of the toolkit.
- *The rebuild.* The add-on has a part in the phone's own code, so both test apps must be
  built again (about 25 minutes on this Mac). A test app from before, given the new script,
  would fail when a host's page opens: so the walk is done only on the rebuilt apps. The apps
  are not in the stores yet, so no customer has an app without the add-on, now or later.
- *The phone bundler's rule.* Files in `src/lib/home` must import nothing outside that folder.
  The add-on is imported only inside `mobile/`; no file of `src/lib/home` changes.
  That is seen in the list of changed files itself; `npx expo export` shows only that
  everything the app reads is still found.
- *What is not sure yet.* The builder knows the add-on's answer from its documentation, and
  from Astra's reading of its code for both phones. The add-on is not installed here, so the
  builder has not read that code yet. Whether Android gives Monday for Germany, and whether
  each phone follows a person's own first-day setting, is seen in the walk. If the add-on does not give the right
  day on one of the phones, the builder stops and reports; nothing further is built to make
  up for it.

**It must prove:**

- Tests of the small function: 1 gives 0 (Sunday), 2 gives 1 (Monday), 7 gives 6 (Saturday);
  nothing, zero, 8, a fraction and a word give 0.
- The app's type check, lint and tests; the website's too (nothing of the website changes, so
  they must pass as before); `npx expo install --check`; `npx expo export` for iPhone and
  Android.
- Both test apps built again, and that each starts.
- A walk on the Android test phone and the iPhone simulator, each set to English with the
  region United States, and to German with the region Germany (the region decides, not the
  language alone): Sunday first for the United States, Monday first for Germany, the right
  dates under the right names, and a chosen day still kept through the one-minute reading.
  If it is quick, on a phone that offers a first-day setting of its own: only that setting
  is changed to Saturday, the app is brought back with the calendar open, and the weekday
  names and the dates must move together. (An iPhone has that setting; Android only in its
  newer versions.) What the app does with it is written down either way.

**Astra's check of the plan (1 December 2026): five points, all taken.**
- *1. The hook must be asked above the line that draws nothing.* True: today's lines stand
  below it (`open-times.tsx`, line 70 after line 66). Taken, in "What is built".
- *2. Try the phone's own settings, not the language alone.* Taken: the walk names the region
  with each language and says exactly how a first-day setting is tried. That step stays "if
  quick", the founder's words. Astra's reading that both phones give the day could not be
  checked here (the add-on is not installed); it is recorded as Astra's.
- *3. "Stores nothing" said too much, and the size must be measured.* Taken: the sentence
  now says what is known and from whom, and the size is measured from like builds.
- *4. Name the exact version.* True: the toolkit's own list names `~58.0.5`. Taken.
- *5. `npx expo export` does not prove the bundler's rule.* True: it shows that files are
  found. Taken: the rule is seen in the list of changed files.

**The review of pull request 186 (1 December 2026), in place of CodeRabbit.** A fresh Fable
review; four small points, none changes the design, all taken:
- *1. "Gives Sunday" did not say as which number.* Taken: 0 for Sunday to 6 for Saturday, as
  the calendar counts, in the function's line and in its tests.
- *2. "Letting `npx expo install` choose" did not fit a command that names the version.*
  Taken: the version is named from the toolkit's own list.
- *3. The import of `weekStartFrom` would be left unused.* True: it is used only in the lines
  that go. Taken.
- *4. "How it is checked" named the walk for part 3 only.* Taken: parts 3 and 4.

Not checked by the review: whether today's packages already pass `npx expo install --check`.
The build runs it before installing, too, so that a fault from before is not taken for the
add-on's.

**The build (1 December 2026).** Built as planned. What was found on the way:
- *The installed add-on's code was read.* Astra's reading holds: the iPhone's part gives the
  phone calendar's own first weekday and Android's part its calendar's first day of the week,
  both counted 1 for Sunday to 7 for Saturday. The hook reads once, keeps the answer, and
  reads again only when the phone says its settings changed.
- *The installer added one line to `mobile/app.json`,* naming the add-on. With nothing set,
  that line does two things in the Android app when it is built: it says the app can be laid
  out right to left (the toolkit's own start already says so), and it lets the app keep
  running when the phone's language is changed, where Android restarted it before. The second
  was switched off after Astra's check (below), so Android restarts the app as before.
  Nothing changes for the iPhone app.
- *`npx expo install --check` before installing* already named seven packages one small step
  behind (`expo`, `expo-dev-client`, `expo-image`, `expo-network`, `expo-router`,
  `expo-splash-screen`, `jest-expo`). After installing it names the same seven and not the
  add-on. They are from before and are not touched here.
- *Size.* The app's script grew by 3.5 kilobytes on each phone (of 6.3 megabytes), measured. The
  add-on's part in the phone's own code is about 40 kilobytes of source; what it adds to each
  built app is measured at the rebuild.
- *The bundler's rule.* The add-on is imported in `mobile/src/hosts/open-times.tsx` only; no
  file under `src/` changed.

**Astra's check of the code (1 December 2026): one point, true, taken another way.**
- *With the calendar open on Android, a change of the phone's language from German to French
  left the weekday names German.* True: the installer's line kept the app running through
  the change, and the app's build keeps a name it has written until what it was written from
  changes. Astra's fix was to hand the language to the weekday names. Not taken as such: the
  month's name, the day's name and every date on every other screen would stay behind in the
  same way. Taken at the cause: the line in `mobile/app.json` now says that the Android app
  does not keep running through a change of language
  (`allowDynamicLocaleChangesAndroid: false`). Android restarts it, as it did before the
  add-on, and everything is written afresh. This departs from "the line stays as it is
  written" in "What is built", which was planned before the builder knew what the line does.
  It is in the rebuild that was owed anyway. For the walk: change the Android phone's
  language with the calendar open, and every name is in the new language.

**Not built now.**

- The short list of countries in our own code. The add-on takes its place.
- Any other use of the add-on (the phone's language, its currency, right-to-left writing).
- A change to the website's calendars: they keep asking the browser.

Nothing here is for the lawyer: the app reads a setting on the phone to draw a calendar, and
sends it nowhere.

## How it is checked

- Automatic tests for the plain rules (part 1), shared by the website and the apps.
- A hidden browser by hand for parts 1 and 2, against a scratch database of the builder's own,
  so the shared test database is not touched.
- A walk on both phones for parts 3 and 4.

**What the automatic checks cannot test:** whether the calendar looks right and is pleasant to
use. That is for the browser try, the walk, and you.

## Not built now

- On the website, remembering the chosen day when the length is changed (the page loads again
  there; the apps keep the day, part 3).
- Arrow keys inside the calendar; a "today" button; a week view.
- A star or a count of times on a day in the calendar.
- "Tell me when a time opens" for a host with no times (left out in plan 30 already).
- On the website, telling apart the two "1:30 AM" of the night the clocks go back. The apps
  already do; one night a year.
- A calendar for the eight times on a membership invitation, or for kept times.
- A picture or preview of the page when the link is pasted somewhere.

Nothing here is for the lawyer: no new information is kept and no rule changes.

## Open questions for the founder

None that stop the build. Two choices the founder may want to look at first: the button on the
home page as well as in settings (choice L), and "Share your link" in the apps in place of
"Copy your link" (choice R).

## Astra's check of the plan (1 December 2026): six points

The builder read the code behind each point before deciding.

**Taken:**

- *1. A member's starred time must still lead to the member's booking.* A hidden page opens
  for its members, and the old check would pass with the star drawn on a link to an ordinary
  paid request. One clause in part 1's walk.
- *2. The copied address could be one followers cannot open.* True: the app's share address
  reads only the sign-in setting and falls back to "localhost". The public setting comes first
  now, with one test (choice N2, part 2).
- *3. `journey-check` expects "Your page is public: /h/<handle>".* True, and part 2 changes
  that line. The script is changed in the same pull request.
- *4. "Select the address above" does not work on the home page,* which shows only the short
  "/h/<handle>". The button now shows the full address itself when copying fails. Reading
  this, the builder also found that the home page already has a "Your page:" line; the button
  goes beside it, not at the end of the shortcuts (choices L to N).
- *5. The phone screen reads the times again every minute.* A calendar that chose its day anew
  each time would jump back. The chosen day stays while it has times (parts 1 and 3).
- *6. The week can also start on Saturday.* Choice H said "Sunday or Monday", which is not the
  existing rule. Reworded; the rule is used as it is.

**Not taken, with the reason:**

- *From 1: also prove that a signed-out visitor gets "not found" on the hidden page.* This plan
  does not touch who may open a page, and the membership checks prove it already.
- *From 5: put the day back to the first open one when the length changes in the app.* Keeping
  the day when it still has times is kinder to the customer and is less code. The website
  loads the page again there, so it starts over; that difference is named under "Not built".

**Second round (1 December 2026), one point, taken:** `scripts/app-hosts-check.ts` expects the
app's share address to be the `--app` address, which part 2 changes to the public one. True;
the script is changed in part 2, so that pull request can be merged on its own.

## The review of pull request 180 (1 December 2026), in place of CodeRabbit

CodeRabbit could not review the pull request, so a fresh Fable review stood in. Five small
points, each read against the code, all true and all taken:

- *1. Seven day buttons do not fit on a phone:* the site makes every button at least 44 points
  wide. The day buttons are freed from that width; the height stays (part 1).
- *2. "Choosing a day moves the keyboard's place"* could be read to include an arrow or the
  first opening. Only a press on a day does it.
- *3. Part 3 named the wrong check script.* The home screen's answer is checked by
  `app-home-check.ts`, not `app-hosts-check.ts`; the app's two own checks of the answers are
  named too.
- *4. The status said Astra checked once;* it was twice.
- *5. "No new address on the server"* used "address" for two things. Reworded.


