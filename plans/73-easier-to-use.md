# Plan 73: Easier to use (the fixes from the walk of 1 December 2026)

**Status:** A plan only. Nothing is built. Written 1 December 2026 by the builder, from the code
as it is on `main` after pull request 194, from the walk written down in
`docs/ux-review-2026-12-01.md`, and from the check of every point of that walk against the code,
the plans and the test database. The founder answered its three open decisions the same day;
the answers stand first and the plan is brought up to date with them. No database change. It
changes small things in plan 04 (one fault in how open times are laid out), plans 43 and 69 (the
home page's calendar), plan 70 (the open-times calendar) and plan 45 (the same screens in the
phone apps). It adds two points to `docs/for-the-lawyer.md` (section 40). Astra has not checked
it yet.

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
  jumps down to "Ask for a call". When the host is available now, the green "Available now" box
  stays where it is; the button still leads to the calendar.
- B. "Report this page" moves to the very bottom of the page. It stays one tap, for the same
  people as today.
- C. A host who offers six lengths or fewer gets a button per length ("15 min, $20.00"), as the
  apps have. Pressing one shows its times at once. A host with more lengths keeps the drop-down
  (plan 15: a host may offer up to 72 lengths), and the times now change as soon as a length is
  picked. "Show times" stays only for a browser with scripts switched off.
- D. The page still opens on the length closest to 30 minutes (plan 15). That is not changed.
- E. No button that stays on the screen while scrolling.

**Open times (Part 2).**

- F. Times are grouped under "Morning" (before noon), "Afternoon" (noon to 5 PM) and "Evening"
  (from 5 PM), in the visitor's own time zone. A day with eight times or fewer shows no
  headings. Nothing is folded: every time is in view, as plan 70 (choice G) decided.
- G. All time buttons have one width, on the website and in the apps.
- H. The midnight jump is fixed in the smallest way: only hours that run through midnight are
  touched. Their pattern of times is counted from one fixed moment in place of from the start
  of "today". Hours that start in the morning give exactly the times they give now.
- I. On the day this goes live, the times of a host whose hours run through midnight move once,
  by a few minutes, and then stay put. No other host sees any change.

**The website on a phone (Part 3).**

- J. On a phone, a signed-in person's six links fold behind one button, "Menu". With unread
  messages it reads "Menu (2)". Opening it shows the links one under the other, then the
  person's name and "Sign out". It works with scripts switched off. On a computer the top bar
  does not change.
- K. On a phone, a visitor's top bar is one line: "Connect", "Sign in", "Create an account".
  "Find a host" is left out there, because "Connect" leads to the front page, which is the
  search.
- L. "Charged $0.00" becomes "Not charged"; a call that was charged and then given back in full
  reads "Refunded in full". (That phrase is a question in the lawyer's file, section 40.)
- M. The support address becomes a link that opens the email app on "Your account", in the two
  sentences that name it. The page a paused person sees already has such a link. The other
  places are left as plain text.

**The home page's calendar (Part 4).**

- N. On a computer the home page is up to 896 pixels wide (today 672). Every section gets wider
  with it, not only the calendar.
- O. When the days in view hold nothing, the hour grid is not drawn. The arrows, "Today" and the
  line "No calls in these days." stay, so past weeks can still be reached. The key names a kind
  of call only when one is in view.
- P. The hint reads "Choose a call to see it." on the website. The apps keep "Tap a call to see
  it."

**Hosts (Part 5).**

- Q. Several days can be ticked only when hours are added. Changing a stretch stays one day at a
  time, because a change can take time away from members and goes through its own careful step.
- R. Adding for several days is all or nothing: if Wednesday overlaps hours Mia already has,
  nothing is saved and the sentence names Wednesday.
- S. The link and the page for weekly hours are called "Hours and time off" everywhere. "Your
  calendar" then means one thing only: the calendar of calls on the home page. The shortcut
  "Settings" on the home page becomes "Hosting settings".
- T. The Hosting page gets one row of links at its top that jump to its sections. It is not
  split into several pages.
- U. The date of the last call is written beside every name in "Keep a time for one person", in
  the host's calendar time zone, like the rest of that page.

**The booking page, folded (Part 6).** That it is folded is the founder's; these details are
the builder's.

- V. The three points in view. For an ordinary paid request: "This is a request, not a
  reservation", "Nothing is held or charged now", and the cancelling rule ("You can cancel for
  free until…"). For a free call there is no point about money, so "You will have an answer
  by…" takes the third place. For a time the host keeps for the person: "Your call is booked as
  soon as your card is saved", "Nothing is held or charged now", and the cancelling rule.
- W. "Full details" opens the other points in place, in the same order and the same words. On
  the website they are on the page from the start and only folded. Nobody is made to open them
  before pressing the button. The consent paragraph with its tick stays in full and in view. No
  word changes, so the version number kept with each tick does not change either.
- X. The page on which a member books with their membership time is not folded. That call is
  booked at once, and the first booking of a month takes the month's money at that moment, so
  its points stay in view.

**A few hosts to look at (Part 7).** That hosts are shown is the founder's; which ones and how
many is the builder's choice.

- Y. **Up to six hosts.** Six is two rows of three on a computer and a short scroll on a phone:
  enough to show that real people are here, few enough that a small number of hosts does not
  look like an empty shop. **Which six:** only a host whose page anyone can open (live, not
  hidden, account neither paused nor closed) and who has weekly hours set, so a visitor never
  lands on a page with nothing to ask for. Hosts who are available right now come first,
  because that is the one moment a visitor can talk at once. The other places are filled by a
  draw that changes once a day, so every host gets a turn and nobody is put ahead on purpose.
  Ratings, followers and price play no part in the order. When no host fits, nothing is shown,
  not even the heading.
- Z. **Where and how.** Under the search box and its hint on the visitor's front page, and on
  the app's Search screen until the first letter is typed, under the heading "Hosts you can
  talk to". Each host is the same card the search already shows (photo, proven account, name,
  rating, price), with "Available now" on it when that is so. Nothing about the visitor is used
  to pick them. In the app a signed-in person can open Search too: they are not shown their own
  page, nor a host where there is a block in either direction, as in the search.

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

Seven parts, each one pull request. They are built one after another, so two parts that touch
the same file never clash.

### Part 1: a host's page on a phone

Fixes points 2.2, 5.4 and 1.3 of the walk.

**What changes, and where**

- `src/app/h/[handle]/page.tsx`: the new order (choices A and B): heading, a time kept for the
  person looking, the price box with "See open times", "Follow", the about text, the "business
  or private" line, the social accounts, the project box (while projects are on), the
  membership boxes, "Available now", "Ask for a call", and "Report this page" last. The length choice becomes buttons or a drop-down that
  acts at once (choice C), for the ordinary times and for a member's times. The "Call now" form
  keeps its drop-down and its button: there the button is the action itself.
- `src/components/length-choice.tsx` (new, small): the drop-down that sends itself when a
  length is picked.
- `src/lib/profiles/host-page-words.ts`: the words "See open times".
- `mobile/src/app/h/[handle].tsx`: the same order. The box for a kept time moves to the top, as
  on the website; the price box follows with "See open times", which scrolls to "Ask for a
  call"; "Report" goes last.
- `mobile/src/ui/pieces.tsx`: `Page` can already scroll to its top. It gets one small addition
  so a screen can ask it to scroll to a given place.

**What the check covers**

- `scripts/phone-size-check.ts` (new; a hidden Chrome 375 pixels wide, built like
  `scripts/home-browser-check.ts`): on a host's page the price and "See open times" are inside
  the first 667 pixels; the button leads to "Ask for a call"; pressing a length button shows
  that length's times with no second press; a host with more than six lengths gets the
  drop-down, and picking from it changes the times; "Report this page" is still on the page.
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

- `src/lib/booking/slots.ts` (`openStarts`), with `src/lib/booking/slots.test.ts`: the spacing
  stays (call length plus break). Only a stretch of hours that was already running when the
  host's "today" began is counted from one fixed moment in place of from today (choice H), so
  its times stay where they are from one day to the next. Everything else in the rule is as it
  is: the times right after a call and one break before the next call, the break, the notice.
- `src/lib/home/month.ts`, with `month.test.ts`: one new rule that sorts a day's times into
  morning, afternoon and evening in a given time zone (choice F). This folder is read by the
  phone apps' bundler, so the file keeps importing only from its own folder.
- `src/components/slot-picker.tsx`: the three headings, and buttons of one width (choice G).
- `mobile/src/hosts/open-times.tsx`: the same headings and one width.

Nothing else needs changing: a member's times, the times a suggestion looks for and the check
when a request is sent all go through the same rule.

**What the check covers**

- Unit tests (`slots.test.ts`): for hours that run through midnight, the same hours asked about
  just before and just after the host's midnight give the same times for the same day; for
  hours that start in the morning, every time is exactly the one offered before this change;
  no time is offered whose call or break touches another call.
- Unit tests (`month.test.ts`): 11:45 AM is morning, noon is afternoon, 5 PM is evening, each
  in the visitor's zone and not the host's.
- `scripts/booking-check.ts` and `scripts/member-calls-check.ts` still pass: a time taken from
  the page can be asked for and booked. `scripts/kept-time-check.ts` and
  `scripts/suggestions-check.ts` still pass.
- `scripts/phone-size-check.ts`, extended: a day with more than eight times shows the headings,
  a day with fewer shows none, and all time buttons are equally wide.
- `npx expo export` in `mobile/`, which is what proves the shared folder still imports nothing
  the phone lacks; the apps' own tests.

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
  wider screens.

  ```
   Sat, Nov 28, 2:15 PM
   Hana Host · you were the customer
   Ended · Charged $26.03
   Your rating: 5 stars                Details
  ```

  "Results" becomes "Details" (in the table too), and "Rate" and "Details" get the site's least
  height for a finger (44 pixels).
- `src/components/call-row.tsx` and `mobile/src/home/call-row.tsx`: "Results" becomes "Details"
  there too, so the website and the apps use one word.
- `src/lib/home/payment-line.ts`: choice L. The apps get this line from the server, so they
  change with it.
- `src/components/search-box.tsx` (the hint the search page uses) and the welcome box of the
  signed-in home page in `src/app/page.tsx`, which sets its own: the hint is "Name or @handle".
  The longer label a screen reader hears stays. The visitor's front page keeps "Who would you
  like to talk to?", which fits.
- `src/app/page.tsx` (the visitor's front page only): "Sign up" becomes "Create an account".
- `src/app/following/page.tsx`: "Find a host" gets the least height.
- `src/app/account/page.tsx` with `src/lib/account/account-words.ts`: the support address is a
  link (choice M), written the way `src/app/paused/page.tsx` already writes it.

**What the check covers**

- `scripts/phone-size-check.ts`, extended, at 375 pixels: the top bar is one line for a visitor
  and for a signed-in person; "Menu" opens and every link in it works; "Past calls" is no wider
  than the screen and each card has its "Details" link; "Details", "Rate" and "Find a host" are
  at least 44 pixels tall; the search hint is not cut. At 1280 pixels: the top bar and the
  table are as before.
- A unit test for `payment-line.ts`: nothing charged, charged and given back in full, charged
  in part.
- `scripts/home-check.ts`, `scripts/app-home-check.ts` and `scripts/app-calls-check.ts` still
  pass; where one expects "Results" or "Charged $0.00", it is brought up to date.

### Part 4: the home page's calendar

Fixes points 1.4, 1.6, 1.8 and 5.9.

**What changes, and where**

- `src/app/page.tsx` (the signed-in home page): the wider page on a computer (choice N).
- `src/components/calls-calendar.tsx`: no grid when the days in view are empty (choice O); a
  key entry only for a kind of call that is in view; when a call, a request or a note is
  chosen, its row is brought into view; the hint's words (choice P).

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
  the one line, and the arrows still lead to a week with a call, where the grid is back; "You
  host" is not in the key of someone who hosts nothing in view; at 1280 pixels a day's column
  is at least 100 pixels wide; after a click on a call its row is inside the window.
- `scripts/home-check.ts` and `scripts/app-home-check.ts` still pass.
- The apps' own tests, and a walk on both phones: the empty home screen, and the names under
  all five icons on Android.

### Part 5: hosts (hours for several days, clearer names, telling people apart)

Fixes points 1.9, 5.11, 4.1, 4.2 and 4.4.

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
  of days. One day sent the old way still works, so an app that is already installed keeps
  working.
- `mobile/src/app/hosting/calendar.tsx`: the same form, above the list, with a tick per day.
- `src/lib/booking/calendar-words.ts`, `src/lib/profiles/hosting-words.ts`,
  `src/app/host/page.tsx`, `src/app/host/calendar/cut/page.tsx`, the one shortcut line in
  `src/app/page.tsx`, `mobile/src/app/hosting/index.tsx` and
  `mobile/src/app/hosting/calendar.tsx`: the names of choice S.
- `src/app/host/page.tsx`: the row of jump links (choice T), and a name each section can be
  jumped to where it has none yet.
- `src/lib/booking/kept-times.ts` (`peopleToKeepFor`): hands on the date of the last call,
  which it already has and drops today. `src/app/host/calendar/page.tsx` and
  `src/lib/app-door/calendar.ts` write it beside the name (choice U). The apps get the finished
  words from the server, so an installed app shows them at once.

**What the check covers**

- `scripts/app-calendar-check.ts`, extended, and unit tests where the rule is plain: hours
  added for five days are five stretches; if one day overlaps, nothing is saved and that day is
  named; "Members only" ticked for several days is refused for a host who may not keep such
  hours, as for one day; one day sent the old way still works.
- `scripts/kept-time-check.ts`, extended: two customers with the same name are listed with
  different last-call dates, and a time kept for one of them reaches that one.
- `scripts/app-hosting-check.ts` and `scripts/home-check.ts` still pass with the new names.
- A look in the browser and on both phones: the jump links land on their sections.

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

- `src/lib/booking/book-words.ts`: a small rule beside `bookPoints` that says which three
  points stand first (choice V). `bookPoints` itself, every sentence in it, the consent
  paragraph (`cardTermsWords`) and its version are not touched.
- `src/app/h/[handle]/book/page.tsx`: the three points, then "Full details" with the rest
  (choice W), for an ordinary request and for a kept time. The member's booking page in the
  same file is left as it is (choice X).
- `src/lib/app-door/booking.ts` and `src/lib/app-door/types.ts`: the apps are sent the whole
  list as today, and with it which points stand first. An app that is already installed does
  not know the new part and goes on showing every point, as today.
- `mobile/src/app/book/[handle].tsx`: the same three points and "Full details", which opens the
  rest in place. The paragraph at the top of the app's screen stays: it says what is being sold
  in the words the app stores look for (plan 45, part 06).
- `docs/for-the-lawyer.md`, section 40: the question is already there, added with this plan.

**What the check covers**

- `scripts/phone-size-check.ts`, extended: on the booking page three points and "Full details"
  are in view; every one of today's points is on the page, word for word, once "Full details"
  is opened; the consent paragraph and its tick are in view without opening anything; the
  button is higher on the page than before.
- A unit test for the new rule: which three stand first for a paid request, a free one and a
  kept time, and that first and folded together are exactly `bookPoints`, in its order.
- `scripts/booking-check.ts`, `scripts/kept-time-check.ts` and `scripts/app-booking-check.ts`
  still pass: a request is sent, and the tick is recorded with the same version as before.
- The apps' own tests, and a walk on both phones: the fold opens and closes, and the button is
  reached with less scrolling.

### Part 7: a few hosts to look at

Fixes points 3.7 and 5.7, as the founder decided (answer 3). The search bar stays as it is.

```
 Go from following to talking.
 A private video call, just the two of you.
 [ Who would you like to talk to?            ] [ Search ]
 Type a name or their @handle from Instagram, TikTok or YouTube.

 Hosts you can talk to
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

- `src/lib/profiles/search.ts`: one new reader, "the hosts to look at", next to the search. It
  uses the search's own rule for who can be found, adds "has weekly hours", puts the hosts who
  are available now first and fills the rest by the daily draw (choice Y). It returns the same
  card the search returns, so nothing new is shown about a host. The number six stands beside
  the search's other numbers in `src/lib/profiles/search-rules.ts`.
- `src/components/host-card.tsx` (new): the card `src/app/search/page.tsx` draws today, moved
  out so the search page and the front page draw the same one.
- `src/app/page.tsx` (the visitor's front page): the heading and the cards under the search
  box and its hint (choice Z).
- `src/lib/app-door/host-page.ts` (`searchFor`) and `src/lib/app-door/types.ts`: when nothing
  is typed, the answer carries the short list. "Available now" on a card follows the apps' own
  switch for that, as everywhere in the apps.
- `mobile/src/hosts/search.tsx`: asks once when the screen opens and shows the list until the
  first letter is typed. An app that is already installed never asks without typed text and
  stays as it is.

**What the check covers**

- `scripts/look-around-check.ts` (new, small): a host whose page is hidden, waiting, declined
  or suspended, or whose account is paused or closed, or who has no weekly hours, is never in
  the list; a host who is available now stands before one who is not; never more than six;
  with no host that fits, the front page has no heading and no empty box; a signed-in person in
  the app is not shown their own page or a host with a block either way.
- A unit test for the daily draw: the same day gives the same order, another day another.
- `scripts/phone-size-check.ts`, extended: the search box is still the first thing on the front
  page, the cards stand under it, and each leads to its host's page.
- `scripts/app-hosts-check.ts`, extended, and a walk on both phones: the list is there before
  typing and gives way to the search's rows at the first letter.

## How it is checked

Each part: the unit tests, lint and the type check; the check scripts named in the part, run
against a database of the builder's own (never the shared one); for the apps, `npx expo export`
and the apps' own tests; then a look in a real browser at phone size and at computer size, and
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
   daily draw"). Part 7's pull request adds that one line to section 7.
