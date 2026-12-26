# Plan 75: Easier to use (the fixes from the walk of 1 December 2026)

**Status:** A plan only. Nothing is built. Written 1 December 2026 by the builder, from the code
as it is on `main` after pull request 194, from the walk written down in
`docs/ux-review-2026-12-01.md`, and from the check of every point of that walk against the code,
the plans and the test database. The founder answered its three open decisions the same day;
the answers stand first and the plan is brought up to date with them. No database change. It
changes small things in plan 04 (one fault in how open times are laid out), plans 43 and 69 (the
home page's calendar), plan 70 (the open-times calendar) and plan 45 (the same screens in the
phone apps). It adds three questions to `docs/for-the-lawyer.md` (section 40) and one point to
its section 7. Astra checked it twice the same day, and a fresh review stood in for CodeRabbit
on pull request 197; what was taken and what was not is at the end.

## For the founder: what this is

The walk found 46 points. Checked against the code, 23 are real, 12 are not (most were decided
on purpose in an earlier plan), 6 are only leftovers in the test database, and 5 waited for your
three answers, which are now in. This plan fixes the real ones, and builds the two things you
said yes to, with the smallest change that fixes what the person saw. The rest is listed under
"What we are not changing, and why", so you can disagree.

Most people will meet Connect on a phone, from a link in a creator's profile. So the plan starts
there. An example. Anna follows Mia on Instagram and taps the link in Mia's bio.

**Today**, on Anna's phone, Mia's page opens like this. The price and the calendar are further
down than she can see:

```
 Connect                Anna · Sign out
 Home   Find a host   Following
 Hosting   Messages   Your account
 (photo) Instagram @miacooks
         Mia
         ★ 4.9 (48)
 [ Follow ]
 I cook, I talk, I answer questions...
 Report this page
 Instagram: @miacooks (account confirmed)
 TikTok: @miacooks (account confirmed)
 - - - - the screen ends here - - - -
 $20.00 per 15 minutes
 Ask for a call
 Length [ 30 minutes, $40.00 v ]  [ Show times ]
 5:00  5:35  6:10  6:45  7:20  7:55 ... (33 buttons)
```

**After this plan:**

```
 Connect                      [ Menu ]
 (photo) Instagram @miacooks
         Mia
         ★ 4.9 (48)
 $20.00 per 15 minutes
 Free to cancel until 24 hours before.
 [ See open times ]
 [ Follow ]
 I cook, I talk, I answer questions...
 Instagram: @miacooks (account confirmed)
 - - - - the screen ends here - - - -
 Ask for a call
 Length  [15 min, $20.00] [30 min, $40.00]     (the times change at once)
   December 2026   ‹ ›
   (the month calendar, as today)
 Thursday, December 3
  Morning     9:00   9:35   10:10   10:45      (the times themselves stay as today)
  Afternoon   1:05   1:40   2:15
  Evening     6:10   6:45
 ...
 Report this page
```

The same order and the same grouped times come to the phone apps.

The other fixes, each with the person who feels it:

- **Cory looks at his past calls on his phone.** Today it is a table wider than the screen;
  "Payment", "Your rating" and the link are off the right edge. After: one small card per call.
  The link "Results" becomes "Details".
- **Cory has no calls coming up.** Today his home page shows an empty week, a screen and a half
  tall, with a key that says "You host" though he is not a host. After: the arrows and one line,
  "No calls in these days."
- **Mia looks at her week on a computer.** Today seven days are squeezed into a narrow column
  and the labels are cut ("$26.03 Ch…"). After: the home page is wider on a computer. When she
  clicks a call, its details come into view; today they appear below the whole calendar, out of
  sight.
- **Mia sets her hours.** Today, Monday to Friday from 9 to 5 means filling the same form five
  times. After: she ticks the five days and fills it once.
- **Mia keeps a time for "Alex".** She has two customers called Alex. After: the list says
  "Alex · last call 28 Nov".
- **On Android** the names under the icons at the bottom ("Search", "Calls") are always shown,
  not only under the one that is open.
- **Anna asks Mia for a call.** Today she reads nine points before the button. After: the
  three that matter most, and "Full details" for the rest (your answer 2).
- **Ben has heard of Connect and opens the front page.** Today there is the search box and
  nothing else. After: the search box, and under it a few hosts he can look at (your answer 3).

## The founder's decisions (answered 1 December 2026)

Every answer here is the founder's and is not reopened.

**1. Round times.** The question: should open times be offered only on round times (9:00, 9:15,
9:30), at the price that a fully booked host fits fewer calls?

**Founder's answer (1 December 2026): "No, keep as it is."**

So the spacing of plan 04 stays: one call length plus the break after the call before. With
30-minute calls and a 5-minute break, Mia is offered at 9:00, 9:35, 10:10. Part 2 only fixes the
one real fault in that layout (times that jump by a few minutes at midnight for a host whose
hours run through the night), and adds the grouping and the buttons of one width.

**2. The booking page's long text.** The question: may the booking page show the three points
that matter most and fold the others under "Full details", every word unchanged and one tap
away, or should that wait for the lawyer?

**Founder's answer (1 December 2026): "Fold them now."**

So Part 6 is built, on the website and in the apps. No word of the points or of the consent box
changes. The question for the lawyer (do folded points count as shown before the customer
agrees?) is in `docs/for-the-lawyer.md`, section 40, added with this plan.

**3. Looking around.** The question: should someone who is not signed in see a few hosts, or
only the search box?

**Founder's answer (1 December 2026): "I thought that visitors see a search bar where he can
search hosts. yes we can show some hosts".**

Visitors do see the search bar today, and it stays exactly as it is. So Part 7 is built: a short
list of hosts under the search bar, on the website's front page for visitors and on the app's
Search screen before anything is typed. Which hosts and how many was left to the builder
(choices Y and Z).

## The builder's choices (the founder can change any of them)

**A host's page (Part 1).**

- A. The price box moves up, right under the heading, with one button "See open times" that
  jumps down to the calendar. When the host is available now, the green "Available now" box
  stays where it is; the button still leads to the calendar. Where it leads: for a member whose
  membership box offers a length to choose, to the member's calendar ("Your membership"); for
  everyone else, to "Ask for a call" when that offers a length to choose. The page loads the
  times of one length only, so the button goes by "is there a length to choose", not by "are
  there times for the length shown": a member with no 30-minute time left may still have a
  15-minute one. When neither section offers a length (the host takes no calls right now),
  there is no button.
- B. "Report this page" moves to the very bottom of the page. It stays one tap. One small
  repair on the way: on the website a member who opens a page that is hidden from the public
  sees the link today, and the report it leads to is refused ("Profile not found"), because
  only a public page can be reported from its address. The website's link gets the rule the apps already have: it is
  shown only on a page that is open to everyone.
- C. On the website, a host who offers six lengths or fewer gets a button per length ("15 min,
  $20.00"), as the apps have. Each is a plain link, and pressing one shows its times at once. A
  host with more lengths keeps the drop-down (plan 15: a host may offer up to 72 lengths), and
  the times now change as soon as a length is picked; the "Show times" button goes. (The
  calendar of open times has always needed scripts in the browser, to know the visitor's time
  zone. So nothing is lost for a browser without them.) The apps are not changed here: they
  show a button for every length today, and stay so.
- D. The page still opens on the length closest to 30 minutes (plan 15). That is not changed.
- E. No button that stays on the screen while scrolling.

**Open times (Part 2).**

- F. Times are grouped under "Morning" (before noon), "Afternoon" (noon to 5 PM) and "Evening"
  (from 5 PM), in the visitor's own time zone. A day with eight times or fewer shows no
  headings. Nothing is folded: every time is in view, as plan 70 (choice G) decided.
- G. All time buttons have one width, on the website and in the apps.
- H. The midnight jump is fixed in the smallest way: only hours that run through midnight are
  touched. Their pattern of times is counted from where those hours really began (Friday
  morning, for a host who is open from Friday morning to Sunday night), not from the start of
  "today". Hours that never stop all week have no beginning; only those are counted from one
  fixed moment. Hours that start in the morning give exactly the times they give now.
- I. On the day this goes live, the times of a host whose hours never stop move once, by a few
  minutes, and then stay put. The same can happen once to a host who is in the middle of a long
  stretch that day (open from Friday morning to Sunday night, and it goes live on a Saturday).
  A host whose hours begin and end on the same day sees no change.

**The website on a phone (Part 3).**

- J. On a phone, a signed-in person's six links fold behind one button, "Menu". With unread
  messages it reads "Menu (2)". Opening it shows the links one under the other ("Admin" too,
  for the founder, as today), then the person's name and "Sign out". The button opens and the
  links work with scripts switched off; "Sign out" needs scripts, as it does today. On a
  computer the top bar does not change.
- K. On a phone, a visitor's top bar is one line: "Connect", "Sign in", "Create an account".
  "Find a host" is left out there, because "Connect" leads to the front page, which is the
  search. The front page draws a top bar of its own (it has no "Find a host" today); it must
  fit one line too, now that "Sign up" becomes the longer "Create an account".
- L. "Charged $0.00" becomes "Refunded in full" when the card was really charged something and
  all of it was given back, and "Not charged" otherwise. Everything else the line says (time
  paid from a membership, money that is only held) stays as it is. (The phrase is a question in
  the lawyer's file, section 40.)
- M. The support address becomes a link that opens the email app on "Your account", in the two
  sentences that name it. The page a paused person sees already has such a link. The other
  places are left as plain text.

**The home page's calendar (Part 4).**

- N. On a computer the home page is up to 896 pixels wide (today 672). Every section gets wider
  with it, not only the calendar.
- O. When the days in view hold nothing, the hour grid is not drawn. "Nothing" means nothing of
  anything the calendar shows: no call, no request to her, no request of her own, no time she
  keeps for someone and no dated note. A week with only a note or only a kept time keeps its
  grid. The arrows, "Today" and the line "No calls in these days." stay, so past weeks can
  still be reached. The key names a kind of call only when one is in view. Who gets a calendar
  at all does not change: someone who has never had anything on it still gets none.
- P. The hint reads "Choose a call to see it." on the website. The apps keep "Tap a call to see
  it."

**Hosts (Part 5).**

- Q. Several days can be ticked only when hours are added. Changing a stretch stays one day at a
  time, because a change can take time away from members and goes through its own careful step.
- R. Adding for several days is all or nothing: if Wednesday overlaps hours Mia already has,
  nothing is saved and the sentence names Wednesday.
- S. The link and the page for weekly hours are called "Hours and time off": the page's title,
  every link and button that leads to it, and the two sentences that send a host to it by name
  ("You can make it on your calendar page." and "Please look at your calendar again."). As a
  name, "Your calendar" then means one thing only: the calendar of calls on the home page.
  Sentences that only use the everyday word stay ("Set up your calendar: your time zone…" in
  the checklist, "your calendar's time zone", "Your calendar settings were saved."); only the
  checklist's link word changes. The shortcut "Settings" on the home page becomes "Hosting
  settings".
- T. The Hosting page gets one row of links at its top that jump to its sections. It is not
  split into several pages.
- U. The date of the last call is written beside every name in "Keep a time for one person", in
  the host's calendar time zone, like the rest of that page.

**The booking page, folded (Part 6).** That it is folded is the founder's; these details are
the builder's.

- V. The three points in view. For an ordinary paid request: "This is a request, not a
  reservation", "Nothing is held or charged now", and the cancelling rule ("You can cancel for
  free until…"). For a free call there is no point about money, so the three are "This is a
  request, not a reservation", "You will have an answer by…" and "You can cancel for free any
  time before the call starts". The points in view always stand in the order the full list
  has. For a paid time the host keeps for the person: "Your call is
  booked as soon as your card is saved", "Nothing is held or charged now", and the cancelling
  rule. A free kept time has only three points to begin with (it is kept for you, it is booked
  when you press the button, you can cancel for free): all three are shown. A customer who is
  a host too has one more point in every case ("You are a host too…"); it is folded like the
  others. Whenever nothing is left to fold, there is no "Full details". Only a call asked for at a time is folded; the
  "Call now" summary, which the apps draw on the same screen, is left as it is.
- W. "Full details" opens the other points in place, in the same order and the same words. On
  the website they are on the page from the start and only folded. Nobody is made to open them
  before pressing the button. The consent paragraph with its tick stays in full and in view. No
  word changes, so the version number kept with each tick does not change either.
- X. The page on which a member books with their membership time is not folded. The first
  booking of a month takes the month's money at the moment the button is pressed, so its points
  stay in view. (A kept time is booked at once too, but nothing is taken from the card at that
  moment; it is folded.)

**A few hosts to look at (Part 7).** That hosts are shown is the founder's; which ones and how
many is the builder's choice.

- Y. **Up to six hosts.** Six is three rows of two on a computer and a short scroll on a phone:
  enough to show that real people are here, few enough that a small number of hosts does not
  look like an empty shop. **Which six:** only a host the search can find today. That is the
  search's own rule, used as it is: the page is approved and not hidden, and the account is
  neither paused nor closed. On top of it, the host has weekly hours that are open to
  everyone (hours for members only do not count), and a host who charges has getting paid set
  up (without it her page says she takes no calls). That keeps out hosts who have set nothing
  up. It is not a promise that every host shown has a free time this week: she may be away or
  fully booked, and her page then says so. Hosts who are available right now come first,
  because that is the one moment a visitor can talk at once; "available now" is asked of the
  one rule the host's own page uses (`instantOffer`). The other places are filled by a draw
  that is the same all day and made anew the next day, so nobody is put ahead on purpose.
  Ratings, followers and price play no part in the order. The list is worked out each time it
  is shown, so a host who is paused at noon is gone from it at noon. When no host fits,
  nothing is shown, not even the heading.
- Z. **Where and how.** Under the search box and its hint on the visitor's front page, and on
  the app's Search screen while nothing is typed, under the heading "Hosts to explore". Each
  host is a short form of the card the search shows: photo, proven account, name, rating and
  price, with "Available now" on it when that is so. The search's card also has her languages,
  the line of her social accounts and her whole about text; the short card leaves those three
  out, so six of them stay a short scroll. Nothing about the visitor is used to pick them.
  In the app a signed-in person can open Search too: a host with a block in either direction is
  left out, as in the search, and so is the person's own page (that part is new; the search
  itself does find one's own page, and is not changed). In the app the cards go away at the
  first letter typed; the search's rows appear from the second letter, as today; the cards come
  back when the box is emptied.

## What already exists and needs no building

- The apps already show call lengths as buttons that change the times at once
  (`mobile/src/app/h/[handle].tsx`).
- The apps already show past calls as cards (`mobile/src/app/(tabs)/calls.tsx`).
- The rules of the month calendar are one file read by the website and the apps
  (`src/lib/home/month.ts`). The grouping of Part 2 goes there, once, for both.
- The break after a call, the notice a host asks for and every check made when a request is
  sent (`isOpenStart` in `src/lib/booking/slots.ts`) stay as they are. A time the page offers is
  still worked out again, by the same rule, when the request arrives.
- The home calendar already draws only 9 AM to 6 PM and grows to fit the calls in view
  (`hoursToDraw` in `src/lib/home/calendar.ts`).
- "Past calls" already has pages of 50 with "Newer" and "Older".
- A hidden Chrome that opens a page at a given width already exists as a testing tool
  (`scripts/home-browser-check.ts`). The new browser check is built the same way.
- The search already decides who can be found (`src/lib/profiles/search.ts`: a live, visible
  page, an account neither closed nor paused, no block either way) and draws the card
  (`src/app/search/page.tsx`). Part 7 reuses both.
- The points of the booking page are one list for the website and the apps (`bookPoints` in
  `src/lib/booking/book-words.ts`). Part 6 only adds which of them stand first.

## The parts, in the order they are built

Seven parts in eight pull requests (Part 5 is two: 5a and 5b). They are built one after
another, so two parts that touch the same file never clash. Part 8 is a small follow-up the
founder asked for on 2 December 2026, after looking at the finished calendar.

### Part 1: a host's page on a phone

Fixes points 2.2, 5.4 and 1.3 of the walk.

**What changes, and where**

- `src/app/h/[handle]/page.tsx`: the new order (choices A and B): heading, a time kept for the
  person looking, the price box with "See open times", "Follow", the about text, the "business
  or private" line, the social accounts, the project box (while projects are on), the
  membership boxes, "Available now", "Ask for a call", and "Report this page" last, shown only
  on a page that is open to everyone (choice B). The length choice becomes buttons or a
  drop-down that acts at once (choice C), for the ordinary times and for a member's times. The
  "Call now" form keeps its drop-down and its button: there the button is the action itself.
  The links to her social accounts ("@miacooks") get the site's least height for a finger (44
  pixels); the walk named them among the links that are too small (point 2.5).
- `src/components/length-choice.tsx` (new, small): the drop-down that sends itself when a
  length is picked.
- `src/lib/profiles/host-page-words.ts`: the words "See open times".
- `mobile/src/app/h/[handle].tsx`: the same order. The box for a kept time moves to the top, as
  on the website; the price box follows with "See open times", which scrolls to the calendar
  choice A names (the member's, or "Ask for a call") and is left out when there is none;
  "Report" goes last. The length buttons stay as they are.
- `mobile/src/ui/pieces.tsx`: `Page` can already scroll to its top. It gets one small addition
  so a screen can ask it to scroll to a given place.

**What the check covers**

- `scripts/phone-size-check.ts` (new; a hidden Chrome 375 pixels wide, built like
  `scripts/home-browser-check.ts`): on a host's page the price and "See open times" come
  before the about text and the social accounts; the button leads to "Ask for a call"; for a
  member it leads to the member's calendar, also when the length first shown has no time left
  and a shorter one has; a host who takes no calls has no button; pressing a length button shows that length's times with no second press; a host with
  more than six lengths gets the drop-down, and picking from it changes the times; "Report this
  page" is at the bottom for a signed-in visitor on a public page, and is not there for a
  member on a hidden page. (That the price is inside the first screen is measured in Part 3,
  once the top bar is one line.)
- `scripts/app-hosts-check.ts` still passes (what the server sends the apps does not change).
- A walk on the iPhone simulator and the Android test phone: the order, and that "See open
  times" lands on the calendar.

### Part 2: open times (steady, grouped, one width)

Fixes points 1.2, 5.1 and 5.2. Point 1.1 (the odd minutes) is not changed: the founder's
answer 1.

**The fault that is fixed (5.2).** Today the pattern of times is counted from the start of the
host's "today" when her hours run through midnight. Hana's test hours are all day, every day.
At midnight in her time zone, "today" moves on and every time on her page jumps by 5 minutes:
Thursday read 5:00, 5:35, 6:10 before midnight in New York and 5:40, 6:15, 6:50 after. A host
whose hours start in the morning is not touched. (That the first times of the nearest day drop
away as the clock moves is right: a paid call needs its lead time.)

**What changes, and where**

- `src/lib/booking/slots.ts` (`openStarts` and `hoursAsStretches`), with
  `src/lib/booking/slots.test.ts`: the spacing stays (call length plus break). A stretch of
  hours that was already running when the host's "today" began is counted from where it really
  began, which the rule finds by looking back over the days before today (choice H). Only when
  it finds no beginning within a week (hours that never stop) does it count from one fixed
  moment. So the times stay where they are from one day to the next. Everything else in the
  rule is as it is: the pattern starts again after time off, the times right after a call and
  one break before the next call are offered, and so are the break and the notice.
- `src/lib/booking/bookings.ts` (`offerOf`): time off is forgotten today the moment it ends.
  Inside a long stretch that moves the later times once more: with Friday's lunch break over,
  Saturday's 2:05 PM became 2:10 PM. So the rule is also handed the host's latest time off that
  has already ended, and starts the pattern after it as before, when it lies inside the stretch
  that is running. That one extra entry is for this rule only; nothing else that reads a host's
  time off sees it.
- `src/lib/home/month.ts`, with `month.test.ts`: one new rule that sorts a day's times into
  morning, afternoon and evening in a given time zone (choice F). It uses `minuteOfDay`, which
  is already in the same folder (`calendar.ts`). The phone apps' bundler reads this folder of
  the website as it is (`src/lib/home`; see `mobile/metro.config.js`), so the file keeps
  importing only from its own folder.
- `src/components/slot-picker.tsx`: the three headings, and buttons of one width (choice G).
- `mobile/src/hosts/open-times.tsx`: the same headings and one width.

**Added on 23 December 2026: the three headings can be folded.** The founder, on a picture of a day with 27
times: "when there are a lot of times to select, maybe we can make the Morning, afternoon, Evening collapsible?",
and then: "but default is still uncollapsed". So every day opens as before, with every time in view. A press on a
heading folds its times away and another brings them back; a small arrow stands before the heading ("▾ Morning",
folded "▸ Morning · 9 times"). What is folded stays folded while the person goes from day to day, and is open
again when the page is opened anew. Nothing is stored. On the website and in the phone apps
(`partHeadingWords` and `foldedAfterPress` in `src/lib/home/month.ts`). Fable's own choices: the count on a folded
heading, and that a fold is kept from day to day. Not built: folding by itself when a day has many times (the
founder wanted everything open at first).

Nothing else needs changing: a member's times, the times a suggestion looks for and the check
when a request is sent all go through the same rule.

**What the check covers**

- Unit tests (`slots.test.ts`), with 30-minute calls and a 5-minute break: asked just before
  and just after the host's midnight, the same day gives the same times, for hours that never
  stop and for hours that run from Friday morning to Sunday night; a shift from Monday 10 PM
  to Tuesday 2 AM keeps its times from one week to the next; in a stretch from Friday morning
  to Sunday night with time off on Friday at noon, Saturday's times are the same before and
  after that time off ends; for hours that start in the
  morning, every time is exactly the one offered before this change; no time is offered whose
  call or break touches another call.
- Unit tests (`month.test.ts`): 11:45 AM is morning, noon is afternoon, 5 PM is evening, each
  in the visitor's zone and not the host's.
- `scripts/booking-check.ts` and `scripts/member-calls-check.ts` still pass: a time taken from
  the page can be asked for and booked. `scripts/kept-time-check.ts` and
  `scripts/suggestions-check.ts` still pass.
- `scripts/phone-size-check.ts`, extended: a day with more than eight times shows the headings,
  a day with fewer shows none, and all time buttons are equally wide.
- `npx expo export` in `mobile/` and the apps' own tests, and a look by eye at what the changed
  file in `src/lib/home` imports (see "How it is checked": the build alone does not prove it).

### Part 3: the website on a phone, and small words

Fixes points 2.1, 2.3, 2.4, 2.5, 2.6, 3.4 and 3.8.

**What changes, and where**

- `src/components/site-page.tsx`, `src/components/warm-ui.css`, `src/components/warm-ui.ts`:
  the top bar on a phone (choices J and K). A signed-in person's top bar:

  ```
   Connect                    [ Menu (2) ]

   after pressing "Menu":
   Home
   Find a host
   Following
   Hosting
   Messages (2)
   Your account
   Hana · Sign out
  ```

- `src/app/calls/page.tsx`: under 640 pixels wide, each call is a card; the table stays on
  wider screens. Each call is on the page once: the same row is drawn as a table row on a wide
  screen and as a card on a narrow one, by its styles. (Two copies, one of them hidden, would
  make the checks that count the calls on a page count double.)

  ```
   Sat, Nov 28, 2:15 PM
   Hana Host · you were the customer
   Ended · Charged $26.03
   Your rating: 5 stars                Details
  ```

  "Results" becomes "Details" (in the table too), and "Rate" and "Details" get the site's least
  height for a finger (44 pixels).
- `src/components/call-row.tsx` and `mobile/src/home/call-row.tsx`: "Results" becomes "Details"
  there too (the row of a finished call on the home page and the home screen), so the website
  and the apps use one word. The apps' own "Past calls" screen has no such link: there the
  whole card opens the call, and that stays.
- `src/lib/home/payment-line.ts`: choice L, for the part of the line about the card only. The
  apps get this line from the server, so they change with it.
- `src/components/search-box.tsx` (the hint the search page uses) and the welcome box of the
  signed-in home page in `src/app/page.tsx`, which sets its own: the hint is "Name or @handle".
  The longer label a screen reader hears stays. The visitor's front page keeps "Who would you
  like to talk to?", which fits.
- `src/app/page.tsx` (the visitor's front page only): "Sign up" becomes "Create an account",
  and that page's own top bar is made to fit one line on a phone with the longer words
  (choice K).
- `src/app/following/page.tsx`: "Find a host" gets the least height.
- `src/app/account/page.tsx` with `src/lib/account/account-words.ts`: the support address is a
  link (choice M), written the way `src/app/paused/page.tsx` already writes it.

**What the check covers**

- `scripts/phone-size-check.ts`, extended, at 375 pixels: the top bar is one line for a visitor
  (on the front page, which draws its own bar, and on a host's page, which has the shared one)
  and for a signed-in person; "Menu" opens and every link in it works; "Past calls" is no wider
  than the screen and each card has its "Details" link; "Details", "Rate" and "Find a host" are
  at least 44 pixels tall; the search hint is not cut; on a host's page the price and "See open
  times" (Part 1) are inside the first 667 pixels, for a visitor and for a signed-in person. At
  1280 pixels: the top bar and the table are as before.
- A unit test for `payment-line.ts`: nothing charged; charged and given back in full; charged
  in part; a call whose own payment was given back while time added during it was charged
  (that is not "Refunded in full"); a member's call.
- `scripts/home-check.ts`, `scripts/app-home-check.ts` and `scripts/app-calls-check.ts` still
  pass; where one expects "Results" or "Charged $0.00", it is brought up to date.
  `scripts/journey-check.ts` and `scripts/accounts-check.ts` look for the words "Sign up" on
  the front page; they are brought up to date with "Create an account".

### Part 4: the home page's calendar

Fixes points 1.4, 1.6, 1.8 and 5.9.

**What changes, and where**

- `src/app/page.tsx` (the signed-in home page): the wider page on a computer (choice N).
- `src/components/calls-calendar.tsx`: no grid when the days in view are empty (choice O); a
  key entry only for a kind of call that is in view; when a press opens a row under the
  calendar (a call, her own request, a note), that row is brought into view; a press that
  leads to another page (a request to her, a kept time) is left alone; the hint's words
  (choice P).

  ```
   YOUR CALENDAR                 ‹  Today  ›
   December 2026
   [ Calendar ] [ List ]
   No calls in these days.
  ```

- `mobile/src/home/calendar.tsx`: the same empty state and the same rule for the key. The
  chosen row is brought into view with the small addition to `Page` from Part 1.
- `mobile/src/app/(tabs)/_layout.tsx`: on Android the names under the icons are always shown.
  At the phone's largest text sizes they stay hidden as today, because they would be cut.

**What the check covers**

- `scripts/home-browser-check.ts`, extended: a person whose calls are all over sees no grid and
  the one line, and the arrows still lead to a week with a call, where the grid is back; a
  week that holds only a kept time, or only a dated note, keeps its grid; "You host" is not in
  the key of someone who hosts nothing in view; at 1280 pixels a day's column
  is at least 100 pixels wide; after a click on a call its row is inside the window.
- `scripts/home-check.ts` and `scripts/app-home-check.ts` still pass.
- The apps' own tests, and a walk on both phones: the empty home screen, and the names under
  all five icons on Android.

### Part 5: hosts, in two pull requests

### Part 5a: hours for several days at once

Fixes points 1.9 and 5.11.

**What changes, and where**

- `src/lib/booking/calendar.ts`: one new step that adds the same hours on several days at once,
  under the calendar's lock, all or nothing (choices Q and R). Adding hours never makes a week
  shorter, so no member is touched and the careful step for a cut is not involved.
- `src/app/host/calendar/page.tsx` and `actions.ts`: the "Add hours" form stands above the list
  and has a tick for each day in place of the one drop-down:

  ```
   Add hours
   [x] Mon [x] Tue [x] Wed [x] Thu [x] Fri [ ] Sat [ ] Sun
   From [ 09:00 ]   To [ 17:00 ]        [ Add hours ]
   To end at midnight, enter 00:00 as the "to" time.

   Your weekly hours
   Monday, 9:00 AM to 5:00 PM      Remove · Change these hours
   ...
  ```

- `src/lib/app-door/calendar.ts` and `src/lib/app-door/types.ts`: the apps' step accepts a list
  of days. One day sent the old way still works, on the website's form and from the apps, so an
  app that is already installed keeps working.
- `mobile/src/app/hosting/calendar.tsx` and `mobile/src/lib/calendar-rules.ts` (which builds
  what the app sends): the same form, above the list, with a tick per day.
- `src/lib/booking/calendar-words.ts`: the sentences for hours added on several days, and the
  one that names the day that overlaps.

**What the check covers**

- `scripts/app-calendar-check.ts`, extended, and unit tests where the rule is plain: hours
  added for five days are five stretches; if one day overlaps, nothing is saved and that day is
  named; "Members only" ticked for several days is refused for a host who may not keep such
  hours, as for one day; one day sent the old way still works. That script compares the
  sentence about overlapping hours word for word today; it is brought up to date.
- `scripts/membership-journey-check.ts` still passes: it presses the website's "Add hours" with
  one day sent the old way, which is the proof that the old form of the request still works.
- The apps' own tests, and a walk on both phones: five days added in one go.

### Part 5b: clearer names, jump links, telling people apart

Fixes points 4.1, 4.2 and 4.4.

**What changes, and where**

- `src/lib/booking/calendar-words.ts`, `src/lib/profiles/hosting-words.ts`,
  `src/app/host/page.tsx`, `src/app/host/calendar/page.tsx`,
  `src/app/host/calendar/cut/page.tsx`, the one shortcut line in
  `src/app/page.tsx`, `mobile/src/app/hosting/index.tsx` and
  `mobile/src/app/hosting/calendar.tsx`: the names of choice S. In `calendar-words.ts` that is
  the title, the "back" link of the step for a cut, and the two sentences that name the page;
  in `hosting-words.ts` only the checklist's link word, not its sentence.
- `src/app/host/page.tsx`: the row of jump links (choice T), and a name each section can be
  jumped to where it has none yet. Website only: in the apps, Hosting is already a short screen
  of buttons that each open a screen of their own, so there is nothing to jump over.

  **Taken out again on 25 December 2026.** The founder, shown the page: "way too much stuff on there
  don't you think?", and to the offer to remove the row "On this page:": "definitely that". The row of
  jump links is gone; the sections keep their names, because links on other pages lead to them.
- `src/lib/booking/kept-times.ts` (`peopleToKeepFor`): hands on the date of the last call,
  which it already has and drops today. `src/app/host/calendar/page.tsx` and
  `src/lib/app-door/calendar.ts` write it beside the name (choice U). The apps get the finished
  words from the server, so an installed app shows them at once. Which person is chosen is
  still told by the hidden key each line carries, never by the words.

**What the check covers**

- `scripts/kept-time-check.ts`, extended: two customers with the same name are listed with
  different last-call dates, and a time kept for one of them reaches that one.
- `scripts/app-calendar-check.ts` finds a person in the list by their bare name today; with
  the date beside the name it is brought up to date. `scripts/journey-check.ts` looks for the
  checklist line that ends in "Your calendar"; it is brought up to date with the new name.
- `scripts/app-hosting-check.ts` and `scripts/home-check.ts` still pass with the new names.
- A look in the browser: the jump links land on their sections. On both phones: the new names,
  and the date beside a name.

### Part 6: the booking page, folded

Fixes points 3.2 and 5.3, as the founder decided (answer 2).

Anna asks Mia for 30 minutes. Today, before the button, she reads nine points. After:

```
 Ask Mia for a call
 When    Thursday, December 3, 9:35 AM (30 minutes)
 Price   $40.00 at most ($20.00 per 15 minutes)

 Request this time, subject to Mia's approval
  • This is a request, not a reservation. Other people may
    ask for the same time, and Mia chooses.
  • Nothing is held or charged now. If your request is
    accepted, $40.00 is held on your card 2 days before...
  • You can cancel for free until 24 hours before the call
    starts. After that, cancelling costs the full booked price.
  ▸ Full details                 (opens the other six points, right here)

 What would you like to talk about? [                ]
 [ ] I allow Connect to save my card for this booking only and...
     (the whole consent paragraph, as today)
 [ Continue to card details ]
```

**What changes, and where**

- `src/lib/booking/book-words.ts`: a small rule beside `bookPoints` that says which points
  stand first (choice V): three, or all of them when there are only three. `bookPoints`
  itself, every sentence in it, the consent paragraph (`cardTermsWords`) and its version are
  not touched.
- `src/app/h/[handle]/book/page.tsx`: the three points, then "Full details" with the rest
  (choice W), for an ordinary request and for a kept time. The member's booking page in the
  same file is left as it is (choice X).
- `src/lib/app-door/booking.ts` and `src/lib/app-door/types.ts`: the apps are sent the whole
  list as today, and with it which points stand first. An app that is already installed does
  not know the new part and goes on showing every point, as today.
- `mobile/src/app/book/[handle].tsx`: the same three points and "Full details", which opens the
  rest in place. Only for a call asked for at a time: the same screen also draws the "Call now"
  summary, which stays as it is. The paragraph at the top of the app's screen stays: it says
  what is being sold in the words the app stores look for (plan 45, part 06).
- `docs/for-the-lawyer.md`, section 40: the question is already there, added with this plan.

**What the check covers**

- `scripts/phone-size-check.ts`, extended: on the booking page three points and "Full details"
  are in view; every one of today's points is on the page, word for word, once "Full details"
  is opened; the consent paragraph and its tick are in view without opening anything; the
  button is higher on the page than before.
- A unit test for the new rule: which points stand first for a paid request, a free one, a paid
  kept time and a free kept time, each also for a customer who is a host too (one more point);
  that every point of `bookPoints` is there exactly once, in view or folded; that the folded
  ones keep the order they have today (the cancelling rule moves up, so the whole list is not
  in today's order); that three points are in view in every case; and that "Full details" is
  missing exactly when nothing is folded: for a free kept time of someone who is not a host
  (three points), and not for one who is (four).
- `scripts/booking-check.ts`, `scripts/kept-time-check.ts` and `scripts/app-booking-check.ts`
  still pass: a request is sent, and the tick is recorded with the same version as before.
  `scripts/app-booking-check.ts` checks the exact list of things the apps are sent for this
  screen; it is brought up to date with the one new thing.
- The apps' own tests, and a walk on both phones: the fold opens and closes, and the button is
  reached with less scrolling.

### Part 7: a few hosts to look at

Fixes points 3.7 and 5.7, as the founder decided (answer 3). The search bar stays as it is.

```
 Go from following to talking.
 A private video call, just the two of you.
 [ Who would you like to talk to?            ] [ Search ]
 Type a name or their @handle from Instagram, TikTok or YouTube.

 Hosts to explore
 +------------------------+  +------------------------+
 | (photo) YouTube        |  | (photo) Instagram      |
 |         @miacooks      |  |         @benruns       |
 |         Mia            |  |         Ben            |
 | ● Available now        |  | ★ 4.8 (31)             |
 | ★ 4.9 (48) · $20.00    |  | $15.00 per 15 minutes  |
 |   per 15 minutes       |  |                        |
 +------------------------+  +------------------------+
 ... up to six
```

**What changes, and where**

- `src/lib/profiles/search.ts`: one new reader, "the hosts to explore", next to the search. The
  search's rule for who can be found is taken out into one piece that both use, so the two can
  never differ. The new reader adds "has weekly hours open to everyone", "charges nothing, or
  has getting paid set up" (the rule `canTakePaid` in `src/lib/booking/bookings.ts` goes by)
  and "not the person's own page", all before anything is ordered or cut to six. It then puts the hosts who are
  available now first and fills the rest by the daily draw (choice Y). "Available now" is
  asked the cheap way the Following page already uses (`followedHosts` in
  `src/lib/follows/follows.ts`): one read of who has "Available now" switched on at this
  moment, and the full rule (`instantOffer` in `src/lib/booking/bookings.ts`) only for those
  few. The front page must not ask several questions about every host on every visit. Nothing is stored: it is worked out each time. It returns what
  the search returns about a host, plus whether she is available now. The number six stands
  beside the search's other numbers in `src/lib/profiles/search-rules.ts`.
- `src/components/host-card.tsx` (new): the card `src/app/search/page.tsx` draws today, moved
  out so the search page and the front page draw the same one. It has one switch, "short",
  which leaves out the languages, the line of social accounts and the about text (choice Z).
  The search page draws the full card, exactly as today.
- `src/app/page.tsx` (the visitor's front page): the heading and the short cards under the
  search box and its hint, two across on a computer and one under the other on a phone
  (choice Z).
- `src/lib/app-door/host-page.ts` (`searchFor`), `src/app/api/app/search/route.ts` and
  `src/lib/app-door/types.ts`: when nothing is typed, the answer carries the short list, as a
  new part of its own. What a typed search answers, and the card of a found host, stay exactly
  as they are. "Available now" on a card, and its place at the front, follow the apps' own
  switch for that, as everywhere in the apps.
- `mobile/src/hosts/search.tsx`: asks when the Search screen comes in front, so "Available now"
  is never old for long. The cards are shown while the box is empty, go away at the first
  letter, and come back when the box is emptied; the search's rows appear from the second
  letter, as today. An app that is already installed never asks without typed text and stays
  as it is.

**What the check covers**

- `scripts/look-around-check.ts` (new, small): a host whose page is hidden, waiting, declined
  or suspended, or whose account is paused or closed, or who has no weekly hours, or only
  hours for members, or who charges and has not set up getting paid, is never in the list; a host who is paused drops out of it at once; a
  host who is available now stands before one who is not; never more than six; with no host
  that fits, the front page has no heading and no empty box; a signed-in person in the app is
  not shown their own page or a host with a block either way.
- A unit test for the daily draw: the same day always gives the same order. (Two days can give
  the same order by chance; nothing promises otherwise.)
- `scripts/phone-size-check.ts`, extended: the search box is still the first thing on the front
  page, the cards stand under it, and each leads to its host's page.
- `scripts/app-hosts-check.ts`, extended, and a walk on both phones: the list is there while
  the box is empty; one letter still answers "too little" with no hosts, as that script
  expects today; a typed search answers exactly what it answers today.

### Part 8: the calendar's hours in a window (a follow-up, 2 December 2026)

*Changed on 6 December 2026, at the founder's word: the window now opens with the first call at
the top (no longer an hour before now), an hour is 52 pixels tall (no longer 60), the window is
as tall as the screen has room for (eight hours at least), and a note at its edge says how many
calls are out of sight. Not built: a single late call (9 PM, say) is not brought to the very top,
because the day ends an hour after it and the window would need empty room under the last hour;
the call is in sight near the lower edge instead. See "The home calendar: first call on top" in
`docs/module-record.md`.*

Not from the walk. The founder looked at the home page's calendar on the website and said
three things: it is so long that they have to scroll the page; what is the word "Check" on the
blocks; and what is the red line.

**What was found.** Every hour is drawn 60 pixels tall. The calendar draws 9 AM to 6 PM and
grows to hold every call of the week. So if Mia has one call at 11 PM on Wednesday, the whole
week is drawn from 9 AM to midnight, and with one more call early in the morning it is all 24
hours: about two laptop screens. "Check" is only the first name of the test customers; nothing
to change. The red line marked "now" in today's column (plan 43, decision 11).

**The founder's decisions (2 December 2026):** "Yes build it. we can remove the red line for
now."

**What was built**

```
        Sun 29   Mon 30   Tue 1   Wed 2  ...     (the day names stay here)
       +------------------------------------+
 1 PM  |          1:00 Ben                  |  ^
 2 PM  |                                    |  |  about eight hours in sight;
 3 PM  |                   3:30 Sam         |  |  the hours scroll inside
  ...  |                                    |  v  this window
       +------------------------------------+
```

1. **Website: the hours stand in a window.** The window is 480 pixels tall, which is eight
   hours, and scrolls inside itself. The row of day names, and the thin row of notes, stay
   above it. The page is no longer made longer by a call at night.
2. **Where the window opens.** While today is in view: one hour before now. In other weeks:
   at the first call. If the days hold no call, at the earliest thing drawn (a request, a kept
   time). The window never goes past the first or the last hour drawn.
3. **A pressed call is still brought into view** (Part 4). If the pressed block is partly or
   wholly outside the window, the window moves to it first; then the page moves to the row
   under the calendar, as before.
4. **The red line is gone**, on the website and in the apps, with everything that only existed
   to draw it. There is no "Now" label in its place.
5. **Website: a block's words are at the top of the block**, not in its middle.
6. **A call that began the day before says when it began.** Mia's call from 11:30 PM to
   12:30 AM has a part in each day. The part after midnight said "… Ben"; it now says
   "11:30 Ben", as the first part does. Website and apps.

The List view and everything else are as they were. The apps do not get the window: that waits
for a try on a real phone. The empty week is not touched: plan 76 will change it.

**The builder's choices (the founder can change any of them)**

- "The first call" of a week is the earliest by the clock: with a call on Monday at 3 PM and
  one on Wednesday at 8 AM, the window opens at 8 AM, so both are in sight. A call's start
  is what counts: the part after midnight of a call that began at 11:30 PM does not make the
  window open at 12:00 AM, unless no call starts in the days in view.
- When the page reads the server again and something earlier than the first hour drawn has
  come in (a request for 7 AM), hours are added on top; the window moves by as much, so the
  hour she is looking at stays.
- The window opens once for the days in view. It does not move again when the page reads the
  server by itself, so what she scrolled to stays; a press on "Today" in this week leaves it
  too. Moving to another week, or coming back from the List view, opens it anew.
- There are 4 pixels of room inside the window's edges, so the frame around a pressed block is
  never cut.
- The website has the window at phone width too (three days across).

**What changes, and where**

- `src/components/calls-calendar.tsx`: all of the above for the website.
  `src/lib/home/calendar.ts` did not need a change.
- `mobile/src/home/calendar.tsx`: no red line; the real start time.
  `mobile/src/lib/home-rules.ts`: `calendarView` no longer works out where "now" is.

**What the check covers**

- `scripts/home-browser-check.ts`, extended: the window is about eight hours tall and scrolls
  from the first hour drawn to the last while the day names stay where they are, each exactly
  over its day; in this week it opens an hour before now; in another week it opens at the
  first call; a call outside the window, pressed, is brought into it and its row into sight;
  nothing red is drawn in today's week; a call's words and her own request's words are at the
  top of their blocks; the part after midnight says "11:30 Ben", at phone width and in the
  week view.
- The apps' own tests; and a walk on both phones: no red line, and the start time on a call
  that crosses midnight.

## How it is checked

Each part: the unit tests, lint and the type check; the check scripts named in the part, run
against a database of the builder's own (never the shared one); for the apps, `npx expo export`
and the apps' own tests, and a look by eye at what each changed file in `src/lib/home` and
`src/lib/app-door` imports (the app's build can pass with an import that does not belong
there); then a look in a real browser at phone size and at computer size, and
for the parts that touch the apps a walk on the iPhone simulator and the Android test phone.
Astra checks each part before its pull request; CodeRabbit reads the pull request.

**What the automatic checks cannot test:** whether the page reads well. A script can measure
that the price is on the first screen and that buttons are equally wide. It cannot say whether
"Morning / Afternoon / Evening" feels right, whether the wider home page looks stretched,
whether "Menu" is found by someone new, whether three points are the right three, or whether
six hosts make the front page look alive or thin. That needs the founder's eyes, best on a real
phone opened from a real link. And only a lawyer can say whether folded points count as shown.

## What we are not changing, and why

**Decided on purpose in an earlier plan**

- *1.1, open times at odd minutes (5:00, 5:35, 6:10).* The founder's answer of 1 December 2026:
  "No, keep as it is." Plan 04 lays the times out this way so that a full day wastes no minute.
- *3.1, the Instagram handle is the big heading, the name is small.* The founder's decision
  (plan 62, decision 28): the proven account is the one thing Connect has checked.
- *1.13, the grey month arrows.* Plan 70, choices D and E, which the founder saw and kept. Pale
  grey is the usual look of a button that is off.
- *1.12, today is a small dot, and no key for the colours.* Plan 70, choice H. Open days already
  differ clearly from the others.
- *3.9, "I am 18 or older" again when the terms change.* Plan 46, decisions 4 to 6, and the
  founder's wish for maximum protection. The time zone is already filled in.
- *5.8, no Google sign-in in the apps.* Plan 39, decision 7: it would oblige us to build "Sign
  in with Apple" as well. Worth a second look if many real people join with Google.
- *5.6, "Hosts you follow" and "Hosting" are on the Account screen in the apps.* Plan 45, part
  02. Followed hosts are on the Home screen too.
- *1.3 in part, the page opens on 30 minutes.* Plan 15: the length closest to 30 minutes, which
  is sensible for hosts who offer 5 minutes to 6 hours.
- *1.10, three time zones.* Screens use the device's zone, emails the zone saved on the account
  (plan 58), a host's weekly hours their own fixed zone (plan 04). Every time names its zone.
  The mismatch in the walk came from test accounts saved as New York and used in Los Angeles.

**Already handled**

- *3.5 and 5.5, "Messages".* The website's page already shows chats with hosts first and "From
  Connect" under them (plan 49). Cory has no chats, so only the notices showed.
- *3.4 in part, "no pages" on Past calls.* It has pages of 50.

**Not worth the work now**

- *1.11, the long list of time zones.* It starts on the zone the device is in; almost nobody
  has to search it.
- *3.5, second half: each notice from Connect is shown in full, and its link only says "Open".*
  True as the walk says (`src/app/messages/page.tsx`). Put off, not refused: a real person gets
  such a notice rarely, each one is also emailed, and Cory's eight came from test disputes.
  Showing only the first lines, with a link that says where it leads, is a small job for later.
- *3.3, a customer with an open bank dispute sees the whole booking form before the refusal.*
  Rare, and that person was already told by email and by a message (plan 47, decision 9).
- *3.10, long explanations on the account page.* The text before the photo upload says who will
  see the photo and that it is checked by an outside service; it should be read first.
- *1.9 in part, a full week editor like Calendly's.* A large build. Ticking several days solves
  most of it.
- *4.2 in part, splitting the Hosting page into several pages.* The jump links are enough for
  now.

**Only test data**

- *1.5, the calendar shows all 24 hours.* Hana's test calls are spread over the whole day.
- *1.7, three calls at the same time.* A real host cannot have two calls at once; check scripts
  made these without bookings.
- *3.6, Cory follows nobody after thousands of calls.* All but two were made by scripts, which
  never lead to a follow, and Cory has reported Hana.
- *4.3, "Getting started" for a host who is live.* Hana was approved by hand for testing, with
  no ID check on record. The list hides itself once every step is done.
- *4.5, the same suggested host twice.* Four different test hosts share the name "Host st3b".
- *5.10, 742 lines of earnings.* From thousands of test calls. The list is already folded
  (plan 63).

## Not built now

- Round times (the founder's answer 1).
- A button that stays on the screen while a host's page is scrolled.
- A small box beside the clicked call in the home calendar; bringing its row into view is
  enough.
- Folding the times of a day behind "Show more times".
- A time zone list with plain names that can be typed into.
- Copying one day's hours to other days after they are saved.
- Shortening the consent paragraph on the booking page, or folding the member's booking page.
- For the hosts a visitor sees: choosing by rating or by what the visitor likes, more than six,
  a "show more" button, or a page that lists every host.

## Open points

1. **"Refunded in full" on a list of calls** (choice L). A new phrase on a line about money. It
   is now a question in the lawyer's file (section 40). It is built as planned unless the
   lawyer says otherwise.
2. **The wider home page** (choice N) makes every section wider, not only the calendar. If the
   lists look stretched in the browser, the other way is to keep the page as it is and show the
   calendar in its "List" view first on a computer.
3. **Installed apps.** Nothing in this plan stops an app that is already installed from
   working. Such an app keeps the old order of a host's page, the old hours form, every booking
   point in view and an empty Search screen until it is updated; times, words about money and
   the names beside "Keep a time" change at once, because the server writes them.
4. **The order of the hosts a visitor sees, and the lawyer.** Section 7 of the lawyer's file
   asks how the terms must describe the order of search results and suggestions. The list of
   Part 7 is a third place where hosts stand in an order ("available now first, the rest by a
   daily draw"). The question is in section 7 of that file now, marked as planned and not
   built. Part 7 is built as planned unless the lawyer says otherwise.

## Astra's review, round 1 (1 December 2026)

Astra read the plan at commit 0af3a168, against the code and the check scripts, and made 15
points. It ran nothing. The founder's three answers were not touched. Most points were taken in
their smallest form.

1. **Taken.** Part 7 uses the search's own rule for who can be found, shared in one piece;
   leaving out one's own page is said to be new; nothing is stored, so a paused host drops out
   at once.
2. **Taken.** Weekly hours must be open to everyone; the promise "never a page with nothing to
   ask for" is gone; the heading is "Hosts to explore"; "available now" comes from the one
   existing rule and follows the apps' switch. Not taken: a timer that takes the mark off a
   card while the screen stays open. The app asks again when Search comes in front, and the
   host's page says the truth.
3. **Taken.** In the app the cards go at the first letter and the search starts at the second,
   as today; "every host gets a turn" and "another day, another order" are no longer promised;
   a typed search answers exactly what it does today.
4. **Taken.** Hours that run through midnight are counted from where they really began; a
   fixed moment is used only for hours that never stop. One fixed moment for all of them would
   still have moved the times of a host open from Friday morning to Sunday night.
5. **Taken.** A free kept time shows its three points and has no "Full details"; the test no
   longer asks for today's order (the cancelling rule moves up); the fold is only for a call
   asked for at a time, not "Call now"; the app check's exact list is brought up to date.
6. **Taken.** The website's "Report this page" is shown only on a page open to everyone, as in
   the apps. Today a member on a hidden page gets a link whose report is refused.
7. **Taken.** "See open times" leads to the member's calendar when that is the one to book
   from, and is left out when there is nothing to choose. The six-length rule is for the
   website only; the apps keep their buttons.
8. **Taken.** The plan no longer promises more than is true with scripts off: the calendar
   needs them today, and so does "Sign out". "Show times" goes. "Admin" stays in the menu.
9. **Taken.** "Refunded in full" only when the card was charged something and all of it was
   given back; the other parts of the line stay; a call with added time is in the test.
10. **Taken.** The apps' "Past calls" has no "Results" link and is left alone; the website
    draws each call once, as a row or a card by its styles; the "@name" links on a host's page
    get the least height (in Part 1, which owns that file).
11. **Taken.** "Empty" means nothing of anything the calendar shows; who gets a calendar at all
    does not change; only a press that opens a row under the calendar scrolls to it.
12. **Taken.** The checks that look for exact words or names are named in their parts;
    `mobile/src/lib/calendar-rules.ts` is in Part 5a; one day sent the old way keeps working.
13. **Taken, the small part.** The folders the app reads are named as they are (`src/lib/home`
    and `src/lib/app-door` of the website), and changed imports there are looked at by eye.
    Not taken: any new tool for it.
14. **Taken.** Part 5 is two pull requests, 5a (hours for several days) and 5b (names, jump
    links, dates). They keep the number 5, so "part 6" and "part 3" in the lawyer's file still
    point to the right parts. The jump links are for the website only. Whether the price is on
    the first screen is measured in Part 3, when the one-line top bar exists.
15. **Taken.** The second half of point 3.5 (long notices, a link that only says "Open") is
    listed under "Not worth the work now" as true and put off.

Nothing in `docs/for-the-lawyer.md` changed in this round: no legal wording changed, and what
section 40 says about "Refunded in full" already matches point 9.

## Astra's review, round 2 (1 December 2026)

Astra read the plan again at commit 077eb931, checked all 15 points of round 1 against it, and
made seven more. It worked two examples of open times through by hand. All seven were taken;
each is a correction of a few lines, and none adds a new thing to build except point 2.

1. **Taken.** A customer who is a host too has four points for a free kept time, not three.
   Three stay in view, the fourth is folded, and "Full details" is missing only when nothing
   is folded. The test said two things that could not both hold.
2. **Taken.** Time off is forgotten the moment it ends, which moved the later times of a long
   stretch once more (Saturday's 2:05 PM became 2:10 PM when Friday's lunch break ended). The
   rule is now handed the latest time off that has ended, too. It is the same fault this part
   exists to fix, so it is fixed here and not left as an open point.
3. **Taken.** Choice I now says that a host in the middle of a long stretch on the day this
   goes live can see her times move once too, not only a host whose hours never stop.
4. **Taken.** "See open times" goes by whether a section offers a length to choose, not by
   whether the one length the page loaded has times. That is also the simpler rule.
5. **Taken.** The check that the website's "Add hours" still takes one day the old way is
   `scripts/membership-journey-check.ts`, which presses that form. `booking-check.ts` writes
   hours straight into the database and would not have noticed.
6. **Taken.** "Available now" for the visitor's list is asked the way the Following page
   already asks it: one read for everyone, the full rule only for the few who are switched on.
7. **Taken.** Part 2 no longer says the app's build proves the shared folder's imports; it
   points to the look by eye that "How it is checked" already asks for.

## Review in CodeRabbit's place (pull request 197)

CodeRabbit was rate-limited on pull request 197, so a fresh review by Fable 5.2 stood in for
it. It read the plan and the lawyer's file against the code and ran nothing. It made nine
points, all small. All nine were taken.

1. **Taken.** Section 40 of the lawyer's file now says that the page for a kept time is folded
   too, with its three points in view, and asks whether the answer differs there. Choice X
   rests on the month's money being taken at that moment, since a kept time is booked at once
   as well.
2. **Taken.** Choice L says it in one sentence: "Charged $0.00" becomes "Refunded in full"
   when something was charged and all of it given back, and "Not charged" otherwise. The
   lawyer's file says "reads today" and no longer "as today".
3. **Taken.** The question about the order of the hosts a visitor sees is in section 7 of the
   lawyer's file now, marked as planned and not built, and no longer waits for Part 7's pull
   request. That is the project's own rule for such points.
4. **Taken.** Choice V names the three points of a free call, and says the points in view keep
   the list's order.
5. **Taken.** The cards of "Hosts to explore" are a short form of the search's card, without
   the languages, the social line and the about text; two across on a computer. Six full cards
   would not have been a short scroll.
6. **Taken.** A host who charges and has not set up getting paid is left out of the list: her
   page would say she takes no calls. It is one more condition in the same question.
7. **Taken.** The front page draws its own top bar, and "Create an account" is longer than
   "Sign up". Choice K, Part 3 and its check now name that bar too.
8. **Taken.** Choice S says which words change: the title, the links, and the two sentences
   that send a host to the page by name. The checklist's sentence and the everyday uses of
   "your calendar" stay.
9. **Taken.** The Status paragraph says "twice" and "three questions", and names this review.
