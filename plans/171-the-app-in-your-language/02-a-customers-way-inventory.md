# Plan 171, part 2 ("a customer's way"): the inventory

Written on 24 December 2026 from the worktree `plan-171-multilingual-app-bde78b`, branch
`feat/languages-first-round` (main after pull request 640). Read-only: nothing in the repository was changed.

**How the counts were made.** A small counting script went over every file and counted text that looks like
English a person can read (quoted sentences, text between tags, aria-labels, titles), leaving out class names,
keys, imports, log lines and thrown `Error("...")` programmer messages. Then the words files, the Home page, the
booking, request, "Call now", saved-card and kept-time words were read in full, and the other files were read
by their sentence-building lines. Every number below is "about". The script counts low in files with many
one-word entries (it gave 50 for `account-words.ts`, which has about 70), so the true totals are more likely
10 to 15 percent higher than lower.

**Not opened whole** (only their sentence lines were listed): `call-page/words.ts`, `room-words.ts`,
`end-words.ts`, `results-words.ts`, `extend/words.ts`, `bookings.ts`, the door files, the big page files
`h/[handle]/page.tsx`, `calls/[id]/call-room.tsx`, `calls/[id]/results/page.tsx`, `calls-calendar.tsx`, and the
phone screens. Their counts are the script's.

Paths are from the repository's own folder. "Door" means the addresses for the phone apps under
`src/app/api/app/` and their files under `src/lib/app-door/`.

---

## 0. Three things that are true of all of part 2

1. **Almost no English is written in the phone apps' own screens.** The door hands the apps nearly every
   sentence. A customer's way has about 1,300 sentences on the server, about 300 written inside the website's
   pages, and only about 190 written inside the apps (mostly "Try again", "Not found", headings and
   accessibility labels). So part 2 is mainly: words files get blanks, and every door answer gets `language`.
2. **None of part 2's door addresses reads `language` yet.** Only the six addresses of part 1 do
   (`account`, `account/[step]`, `account/language`, `account/apple-calendar/[step]`, `welcome`, `sign-up`).
   About 31 addresses of part 2 have to hand `asked.language` to their door file, and to `refuse(...)`.
3. **Many words files are shared by a customer's and a host's screen.** The rule that works: the piece that
   first touches a shared words file changes its SHAPE for everyone (functions become sentences with blanks),
   and a host's screen that reads it keeps saying it in English (`say(ENGLISH.x, {...}, "en")`) until part 3
   switches that screen to `words(language, area)`. English stays word for word either way.

---

## 1. By screen

### 1.1 The top bar and the tabs (on every page)

| | Files | About |
|---|---|---|
| Website | `src/components/site-page.tsx` ("Home", "Find a host", "Following", "Hosting", "Your account", "Admin", "Sign in", "Create an account", "Menu", "Menu (3)", "Hello, Sam", nav aria-label "Main") | 13 |
| | `src/components/menu-fold.tsx`, `src/components/now-slide.tsx` (the host's slide: part 3) | 1 |
| Door | none (the apps draw their own tabs) | |
| Apps | `mobile/src/app/(tabs)/_layout.tsx` ("Home", "Search", "Calls", "Messages", "Account", "Messages are not available in the app right now.") | 6 |

### 1.2 The visitor's front page

| | Files | About |
|---|---|---|
| Website | `src/app/page.tsx`, the function `FrontPage` (lines 73 to 149): "Sign in", "Create an account", the headline, the lead, the search box's label and grey words, the screen reader's hint, "Every host confirms their ID…", "Become a host", nav "Main" | 10 |
| | `src/components/site-page.tsx` (`LEGAL_LINKS`, the foot's link words) | 5 |
| | `src/lib/profiles/search-rules.ts` (`EXPLORE_TITLE` "Hosts to explore") | 1 |
| | `src/components/host-card.tsx` ("Available now", "Free calls", "$20.00 per 15 minutes") | 4 |
| | `src/lib/profiles/found-words.ts` (what Google and AI readers get: stays English, see "leave") | 9 |
| Door | none: the apps' first screen is in `APP_WORDS` (moved in 1c) | |
| Apps | `mobile/src/app/(front)/index.tsx` (moved in 1c) | 0 |

### 1.3 Search, "Find a host"

| | Files | About |
|---|---|---|
| Website | `src/app/search/page.tsx` (title, heading, "Nobody found. Check the spelling…") | 4 |
| | `src/components/search-box.tsx` (label, grey words, "Search") | 3 |
| | `src/components/host-card.tsx` (shared with 1.2) | counted there |
| | `src/lib/profiles/search.ts`, `search-rules.ts` | 4 |
| | `src/app/api/search/route.ts` (the box's own lookups) | 0 |
| Door | `/api/app/search` -> `src/lib/app-door/host-page.ts` (the search answer) | 3 |
| Apps | `mobile/src/hosts/search.tsx` ("Find a host", the field's label, "Search"), `mobile/src/app/find.tsx`, `mobile/src/app/(tabs)/search.tsx` | 3 |

### 1.4 Home, signed in (one page for a customer and a host)

Customer's parts only; the host's parts of the same files are listed in section 2.

| | Files | About |
|---|---|---|
| Website | `src/app/page.tsx`, `HomePage` (37 in the whole file; about 20 are a customer's: "Home", the paused line, "Your call starts soon" / "It is time for your call", "{n} minutes", "You host this call", the search box's label, "Your calendar", "Your member time", "left until", "Book", "Book a time with {name}", "Hosts you follow", "See all" / "See all 12", "Past calls", "People you have talked to", "News from your hosts", "in", "Read the diary") | 20 |
| | `src/lib/home/words.ts` (`HOME_LIST_WORDS`, `requestWords`, `noCallWords`) | 24 |
| | `src/lib/home/rules.ts` (`notHeldWords`, `countdownWords`, `agoWords`; `callsBeforeWords` is a host's) | 18 |
| | `src/lib/home/payment-line.ts` (the money line of every call in a list) | 15 |
| | `src/lib/home/list-calls.ts` ("No fixed length", "Unknown") | 2 |
| | `src/lib/home/gather.ts` (`requestStanding`, the words of a request that ended) | 3 |
| | `src/components/countdown.tsx` ("Checking…", "The room is open", "The call starts in 4:10.", "The booked start was 12 minutes ago.", "Enter the room", "You can enter", "Open the call") | 11 |
| | `src/components/call-row.tsx` ("You host this call", "Open now", "Finished", "Details: Sam", "Open: Sam") | 5 |
| | `src/components/week-bars.tsx`, `src/lib/follows/week-rules.ts` ("Open times: Thu, Sat", the seven day names and letters) | 8 |
| | `src/components/suggested-hosts.tsx` ("Suggested hosts", "Why these hosts?", "Available now", "Free calls", hide button) | 8 |
| | `src/lib/suggestions/rules.ts` (the one long "why these hosts" text), `suggestions.ts`, `src/app/suggestions/actions.ts` | 5 |
| | `src/components/cancel-request-link.tsx`, `row-link.tsx`, `host-photo.tsx` (alt text) | 2 |
| | the calendar: `src/components/calls-calendar.tsx`, `calendar-box.tsx`, `slot-strip.tsx`, `src/lib/home/calendar.ts`, `month.ts` | 51 + 1 + 4 + 6 + 10 |
| | `src/lib/home/wait-hours.ts` (`WAIT_WORDS.availableNow`, `hideAvailableNow`: the green row) | 2 of 31 |
| Door | `/api/app/home` -> `src/lib/app-door/home.ts` (359 lines; own sentences 3, the rest read from the words files above), `choices.ts`, `requests.ts`; `/api/app/feed` -> `posts.ts`; `/api/app/suggestions/[step]`; `/api/app/calls` -> `calls.ts` | 3 + 3 |
| Apps | `mobile/src/app/(tabs)/index.tsx` ("One moment…", "Your calendar", one unsure sentence) | 3 |
| | `mobile/src/home/next-call.tsx` | 9 |
| | `mobile/src/home/own-requests.tsx` | 5 |
| | `mobile/src/home/sections.tsx` ("Requests for you", "Your member time", "Hosts you follow", "Suggested hosts", "Available now", "Hidden. You will not be suggested…") | 13 |
| | `mobile/src/home/call-row.tsx` (half are a host's: "ID confirmed", "Your member") | 13 |
| | `mobile/src/home/calendar.tsx`, `calendar-box.tsx` | 40 + 3 |
| | `mobile/src/home/available-for-you.tsx`, `row-press.tsx`, `use-home.ts` | 1 |
| | `mobile/src/lib/home-rules.ts` ("The call starts in …", "The booked start was …", "The call starts now.") | 6 |
| | `mobile/src/ui/week-bars.tsx`, `mobile/src/lib/home-word.ts`, `next-call-words.ts` | 2 |

### 1.5 A host's public page, `/h/<handle>`

| | Files | About |
|---|---|---|
| Website | `src/app/h/[handle]/page.tsx` (16 in all; about 7 are part 2: "Not found", "Available now", "Length", "Confirm yours"; the rest is membership and project: part 4) | 7 of 16 |
| | `src/lib/profiles/host-page-words.ts` (prices, cancelling rules, "See open times", "is not taking calls", membership lines at the end: part 4) | 26 (about 16 part 2) |
| | `src/lib/profiles/heading.ts`, `src/components/host-heading.tsx`, `host-photo.tsx` | 2 |
| | `src/components/slot-picker.tsx` ("Loading the open times…", "Time zone: …", "Previous month", "Next month", "Tue 6, 3 open times, today", "… chosen. The request is under the times.") | 9 |
| | `src/lib/home/month.ts` ("Morning", "Afternoon", "Evening", "· 3 times") | counted in 1.4 |
| | `src/components/call-lengths.tsx`, `view-zone.tsx`, `own-time-zone.tsx` | 2 |
| | `src/components/follow-button.tsx` ("Following", "Unfollow", "Follow", two titles) | 5 |
| | `src/components/rating.tsx`, `src/lib/ratings/rules.ts` ("★ 4.8 from 21 ratings", "New") | 3 |
| | `src/lib/booking/kept-words.ts`, only the box on her page for the person (`boxTitle`, `boxWords`, `book`, `boxUntil`) | 4 of 52 |
| | `src/lib/safety/report-words.ts`, `block-words.ts` ("Report this page", "Block": part 4, shown here) | 0 here |
| | `src/components/intro-video.tsx`, `video-posts.tsx`, `src/lib/posts/words.ts`, `src/lib/intro/words.ts` (her videos and posts: part 3, shown here) | 0 here |
| Door | `/api/app/hosts/[handle]` -> `src/lib/app-door/host-page.ts` (290 lines) | 12 |
| | `/api/app/hosts/[handle]/[step]` (follow, unfollow, block, email choice) -> `people.ts`, `follows/follows.ts` | 1 |
| | `/api/app/hosts/[handle]/visit` | 1 (not shown to people) |
| Apps | `mobile/src/app/h/[handle].tsx` (19; about 12 part 2: the paused line, "Not found", "Following", "Unfollow", "Follow", "Share this page", "Available now", "Confirm who I am", "Reserve", "Call length") | 12 of 19 |
| | `mobile/src/hosts/open-times.tsx` | 10 |
| | `mobile/src/hosts/slots.tsx` ("Show more days"), `heading.tsx` | 1 |
| | `mobile/src/lib/host-rules.ts` | 0 |

### 1.6 Booking: the request box, and the page before it for someone signed out

| | Files | About |
|---|---|---|
| Website | `src/lib/booking/book-words.ts` (`BOOK_WORDS`, `bookPoints`, `pointsInView`, `CARD_WORDS`, `cardTermsMore`, `cardTermsWords`, `CONFIRM_ID_FIRST`, `whatIsAskedFor`, `cancelPassedWords`) | 81 |
| | `src/lib/booking/rules.ts` (`END_NOW_RULE`, `MEMBER_END_NOW_RULE`, `lengthWords`, `noticeWords`; the stored reasons are in 3.4) | 6 |
| | `src/components/request-box.tsx`, `request-form.tsx` (11: "One moment…", five card sentences, two "something went wrong") | 11 |
| | `src/app/h/[handle]/book/page.tsx` (title "Call with a host"), `book/actions.ts` (5) | 9 |
| | `src/components/confirm-id-first.tsx`, `seller-line.tsx`, `sentence.tsx`, `booking-way.tsx` (moved in 1b) | 1 |
| | `src/lib/booking/bookings.ts`: the refusals it throws (`new BookingError("…")`, 83 places, about 70 a customer can read) | 70 of 95 |
| | `src/lib/booking/book-page.ts` | 0 |
| | `src/lib/membership/part-words.ts` (member time plus card: part 4, shown in the box) | 4, left |
| Door | `/api/app/hosts/[handle]/book` -> `src/lib/app-door/booking.ts` (318 lines, the summary half) | 1 + 1 |
| Apps | `mobile/src/app/book/[handle].tsx` | 15 |
| | `mobile/src/hosts/request-box.tsx` | 16 |
| | `mobile/src/lib/book-rules.ts`, `card.ts` | 2 |

### 1.7 Saved cards and the card step

| | Files | About |
|---|---|---|
| Website | `src/app/account/cards/page.tsx`, `cards/actions.ts` (every sentence is read from `YOUR_CARDS`) | 0 |
| | `src/lib/booking/saved-card-rules.ts` (`YOUR_CARDS`, `cardLabel` "Visa ending 4242", "Card", brand names) | 17 |
| | `src/lib/booking/saved-cards.ts` | 2 |
| | `src/app/bookings/[id]/card-step.tsx` ("Saving your card…", two card sentences) | 3 |
| | `src/app/api/bookings/[id]/card-saved/route.ts` ("Please sign in.", "Request not found.", "Could not check your card…") | 3 |
| | `src/components/approve-step.tsx` (the bank's own approval step) | 2 |
| Door | `/api/app/cards`, `/api/app/cards/[id]/[step]` -> `src/lib/app-door/cards.ts` (22 lines) | 0 |
| Apps | `mobile/src/app/cards.tsx` (one unsure sentence), `mobile/src/lib/card.ts` | 1 + 2 |

### 1.8 The request's page, `/bookings/<id>`

| | Files | About |
|---|---|---|
| Website | `src/app/bookings/[id]/page.tsx` (title "Your request", "When", "Choose the time again") | 4 |
| | `src/app/bookings/[id]/actions.ts`, `back-to.ts` | 1 |
| | `src/lib/booking/request-words.ts` (`REQUEST_WORDS`, `stageWords`, `endedWords`, `requestTitle`, `requestPrice`, `HOLD_NOT_CHARGE`; about 20 of the 75 are a host's) | 75 |
| | `src/lib/booking/request-page.ts` ("This host") | 1 |
| | `src/app/api/bookings/[id]/live/route.ts`, `answer/route.ts` | 5 |
| Door | `/api/app/bookings/[id]`, `/api/app/bookings/[id]/[step]` -> `src/lib/app-door/booking.ts` (the request half) | 4 |
| Apps | `mobile/src/app/bookings/[id].tsx` | 6 |
| | `mobile/src/lib/request-rules.ts` (`REQUEST_SENT`, `REQUEST_SENT_LATER`: two sentences the app holds a copy of, lines 5 and 10) | 2 |

### 1.9 "Call now", as the customer sees it

| | Files | About |
|---|---|---|
| Website | `src/lib/booking/now-words.ts` (97 in all; about 50 are the customer's: lines 110 to 128, `nowPoints`, `payAfterPrice`, `payAfterOffer`, `payAfterPoints`, `payAfterCardTermsMore`, `payAfterCardTickWords`, `PREPAID_IN_BOX`, `endedInBox`) | 50 of 97 |
| | `src/app/h/[handle]/now/actions.ts`, `now/page.tsx` | 4 |
| | `src/app/bookings/[id]/now-waiting.tsx` (reads `NOW_WORDS`) | 0 |
| | `src/lib/booking/now.ts`, `pay-after.ts`, `known-card.ts` (refusals and reasons) | 7 + 13 |
| | `src/lib/booking/now-page.ts`, `now-rules.ts` | 0 |
| Door | `/api/app/hosts/[handle]/now` -> `src/lib/app-door/now.ts` (189 lines; it also answers the host's screen `/api/app/now`, part 3) | 1 + 1 |
| Apps | `mobile/src/hosts/request-box.tsx` (the "now" form of the box, counted in 1.6), `mobile/src/home/own-requests.tsx` (`NowWait`) | 0 more |

### 1.10 The call's page before the call, `/calls/<id>`, and the lists of calls

| | Files | About |
|---|---|---|
| Website | `src/app/calls/[id]/page.tsx` ("Call", "Your calls", "Results", "The rules", five stand-in names such as "The customer") | 14 |
| | `src/lib/call-page/words.ts` (`CALL_WORDS`, `payPoints`, `owedPoints`, `cancelWords`, `cancelledWords`, `approveWords`, `paidHowWords`, `cancelRuleSentence`, `dayWords`, `CARD_KEPT_RULE`, `cardName`; about 15 are a host's) | 108 |
| | `src/app/calls/[id]/pay-panel.tsx`, `cancel-button.tsx`, `add-to-calendar.tsx`, `refresh-when-paid.tsx`, `moved-watch.tsx` | 3 |
| | `src/app/calls/[id]/actions.ts` (notices after cancel, pay, rate) | 14 |
| | `src/app/api/calls/[id]/payment/start/route.ts`, `payment/sync/route.ts`, `token/route.ts`, `live/route.ts` | 5 |
| | money refusals the page can show: `src/lib/payments/actions.ts` (28), `hold.ts` (28), `cancel.ts` (7), `operations.ts` (11) | about 60, shared with hosts |
| | `src/app/calls/page.tsx` ("Past calls", the table's seven headings, "Host", "Customer", "Rate", "Details", "Newer", "Older", "Unknown") | 13 |
| | `src/lib/refunds/status-words.ts` (the status column: part 4) | 5, left |
| | `src/lib/calendar/button.ts`, `call-page/calendar-file.ts` (the calendar file: part 5) | left |
| Door | `/api/app/calls`, `/api/app/calls/[id]` -> `src/lib/app-door/calls.ts` (212 lines) | 10 |
| | `/api/app/calls/[id]/[step]` (345 lines: cancel, pay, rate, more time, note, face check) | 7 |
| Apps | `mobile/src/app/calls/[id].tsx` | 11 |
| | `mobile/src/app/(tabs)/calls.tsx` ("Calls", "Earlier calls", "Later calls", "Newer calls", "Older calls", "Rate", two labels) | 8 |
| | `mobile/src/lib/call-rules.ts` | 0 |

### 1.11 The waiting room and the call room

| | Files | About |
|---|---|---|
| Website | `src/lib/call-page/room-words.ts` (`ROOM_WORDS`, `PAY_AFTER_ROOM_WORDS`, `APP_ROOM_WORDS`) | 105 |
| | `src/app/calls/[id]/call-room.tsx` (855 lines; own sentences "Loading…", "Camera or microphone problem: …") | 4 |
| | `src/app/calls/[id]/call-stage.tsx` (the kit's ready-made bar, chat and "reconnecting" notice: see 3.7) | 1 |
| | `src/app/calls/[id]/end-call-sure.tsx`, `quality-notes.tsx` | 0 |
| | `src/lib/extend/words.ts` (`MORE_TIME_WORDS`: more time during a call) | 30 |
| | `src/lib/extend/extend.ts` (32 refusals thrown as `ExtendError`) | 41 |
| | `src/app/api/calls/[id]/extend/route.ts`, `extend/answer/route.ts`, `end-now`, `end-for-safety`, `quality` | 9 |
| | `src/lib/video/enter.ts` (why someone cannot enter), `video/closing.ts` | 15 + 8 |
| | `src/lib/connection/words.ts`, `src/components/connection-test.tsx` (the connection check: part 4, shown here) | left |
| | `src/lib/safety/face-words.ts` (the face check: part 4, shown here) | left |
| Door | `/api/app/calls/[id]/room` -> `src/lib/app-door/room.ts` (128 lines) | 3 |
| | `/api/app/calls/[id]/live` -> `more-time.ts`, `pay-after-line.ts` ("The customer", "The host") | 4 + 2 |
| | `/api/app/calls/[id]/quality` | 1 |
| Apps | `mobile/src/app/room/[id].tsx` ("Do the face check", "Not found", "Try again", "Back") | 8 |
| | `mobile/src/lib/room-rules.ts` (a second copy of about 14 `ROOM_WORDS` sentences, lines 326 to 357, and line 188) | 18 |
| | `mobile/src/room/lobby.tsx`, `in-call.tsx`, `more-time.tsx`, `chat.tsx`, `quality-notes.tsx`, `call-notice.ts` | 2 |
| | `mobile/src/lib/during-rules.ts`, `straight-in.ts` | 0 |

### 1.12 After a call: "End call now", stars, the next call, the tip, the invitation, the note

| | Files | About |
|---|---|---|
| Website | `src/lib/call-page/end-words.ts` (`END_WORDS`, `endCostFor`, `endMoneyFor`) | 58 |
| | `src/lib/call-page/results-words.ts` (`RESULTS_WORDS`, `moneyLine`, `receiptWords`: about 50 for the stars and the next call, about 100 for the record and the receipt, which a host reads too) | 153 |
| | `src/lib/call-page/ended.ts`, `end-now.ts`, `results.ts`, `next-call.ts` | 3 + 3 + 7 |
| | `src/app/calls/[id]/results/page.tsx` (578 lines: five event names, "(host)", "(customer)", the founder's table) | 16 |
| | `src/app/calls/[id]/next/page.tsx`, `next/soon.tsx`, `ended/page.tsx` | 1 |
| | `src/components/rate-box.tsx`, `star-row.tsx`, `stars-soon.tsx` | 1 |
| | `src/lib/ratings/ratings.ts` (7 refusals), `src/lib/attendance/calc.ts` (9) | 8 + 9 |
| | the tip: `src/app/calls/[id]/results/tip.tsx` (37), `src/lib/contributions/tip-rules.ts` (16). Website only. | 53 |
| | the invitation (a host's): `src/components/invite-hours.tsx`, `invite-hours-box.tsx`, `src/lib/home/invite-hours.ts` | 11 |
| | the note (a host's): `src/components/note-page.tsx`, `src/lib/home/note-page.ts`, `src/lib/people/people-words.ts` | 3 + 12 |
| | the refund request on the same page: `results/refund-request.tsx`, `partial-refund.tsx`, `src/lib/call-page/refund-words.ts` (part 4) | 112, left |
| | `src/components/block-sure.tsx`, `write-to.tsx`, `kept-for-case.tsx` (part 4) | left |
| Door | `/api/app/calls/[id]/ended` (54 lines), `/api/app/calls/[id]/results` -> `src/lib/app-door/results.ts` (224 lines) | 0 own |
| Apps | `mobile/src/app/ended.tsx` | 3 |
| | `mobile/src/app/results.tsx` | 3 |
| | `mobile/src/results/stars.tsx`, `more-menu.tsx`, `mobile/src/lib/stars-soon.ts`, `results-rules.ts` | 1 |

### 1.13 Following, "Hosts you follow"

| | Files | About |
|---|---|---|
| Website | `src/app/following/page.tsx` (one title attribute, "Stop following {name}") | 1 |
| | `src/app/following/actions.ts` (one fallback, and one long sentence built in place, line 83) | 2 |
| | `src/lib/people/people-words.ts`: `FOLLOWING_WORDS` (lines 76 to 104), `HOUR_NAMES`, `ownZoneWords`, `appEmailNote`, `NAMELESS` | 25 of 57 |
| | `src/lib/follows/follows.ts` (6 refusals), `follows/rules.ts` | 8 |
| | `src/lib/follows/emails.ts` (the emails themselves: part 5; 3 refusals a page shows) | 3 of 31 |
| Door | `/api/app/following`, `/api/app/following/[key]/[step]` -> `src/lib/app-door/people.ts` (the following half) | 0 own |
| Apps | `mobile/src/app/following.tsx` | 5 |

### 1.14 "Notify me"

| | Files | About |
|---|---|---|
| Website | `src/components/wait-box.tsx`, `wait-week.tsx` | 0 |
| | `src/lib/home/wait-hours.ts`: `WAIT_WORDS` (the customer's: `link`, `title`, `save`, `saved`, `availableNow`, `hideAvailableNow`, `wholeDay`, `fewerHours`, `noMarks`, `tooMany`, `notNow`, `wentWrong`; the host's: `waiting`, `waitingPeople`, `listTitle`), `hourName` | 20 of 31 |
| | `src/app/h/[handle]/wait-actions.ts` | 0 |
| | `src/lib/waits/waits.ts` (8 refusals as `WaitError`) | 13 |
| | `src/lib/waits/rules.ts` (the email "Maya has a time open": part 5) | 6, left |
| Door | `/api/app/hosts/[handle]/wait`, `wait/stop`, `wait/hide-now` | 0 own |
| Apps | `mobile/src/hosts/wait-box.tsx`, `wait-week.tsx` | 0 |

### 1.15 Screens a customer reaches that belong to another part (named so nobody is surprised)

- `/proposals/<id>` (times a host proposed) and `/calls/<id>/move` (ask to move a booked call):
  `src/lib/booking/proposal-words.ts` (122: `INVITE_WORDS`, `PROPOSAL_WORDS`, `MOVE_WORDS`),
  `src/components/proposal-choice.tsx`, `propose-times.tsx`, door `proposals.ts`, apps `proposals/[id].tsx`,
  `move/[id].tsx`, `propose/[id].tsx`. Both sides use one words file; the plan gives "Propose another time" to
  part 3. Two of its sentences stand on a customer's Home (`INVITE_WORDS.homeLine`, `homeButton`, read at
  `src/app/page.tsx:546` and `:559`) and two on the call's page (`MOVE_WORDS.theirs`, `mine`,
  `src/app/calls/[id]/page.tsx:122`, `:130`).
- `/h/<handle>/membership`, `/memberships/…`, the member's booking (`member-book`): part 4.
- `/contacts` ("People you have talked to"): part 3 (a host's people) with `CONTACTS_WORDS`.
- `/report`, `/paused`, `/identity`, `/connection-test`: part 4.

---

## 2. Shared pieces, with a recommendation for each

| Piece | Where | Who else uses it | Recommendation |
|---|---|---|---|
| **The top bar** | `src/components/site-page.tsx:108-156` | every page of every part | **Move in part 2, first.** Part 1's notes put it in part 4, but every page of a customer's way shows it; a German booking page under an English bar is the first thing the founder would see. 13 sentences. "Admin" stays English (the founder's pages are English). |
| **The apps' tab names** | `mobile/src/app/(tabs)/_layout.tsx:84-101` | every signed-in screen | **Move in part 2**, with the top bar. They go into `APP_WORDS`. |
| **The visitor's front page's foot** | `src/app/page.tsx:141-146`, `LEGAL_LINKS` | the legal pages | **Move in part 2**, and give it the "Language" link it lacks (part 1 noted that it draws its own foot). The documents' names stay English, as in part 1. |
| **The Home calendar** | `src/components/calls-calendar.tsx` (51), `calendar-box.tsx`, `src/lib/home/calendar.ts`, `month.ts`; apps `mobile/src/home/calendar.tsx` (40), `calendar-box.tsx`, `mobile/src/lib/home-rules.ts` | a host sees the same calendar with more on it (requests, kept times, notes, reminders, "earned") | **Move whole in part 2**, as a piece of its own. It is one component; cutting it by reader would leave a half-German calendar for a customer who is also a host. The host-only words in it (reminders, `CHECK_IN_WORDS`, note rules) are read from other files and stay English until part 3. |
| **The hours calendar's words** | `src/lib/booking/calendar-words.ts` (102), `src/components/hours-grid.tsx`, `pick-week.tsx`, `keep-time.tsx` | only hosts | **Leave for part 3.** A customer never reads them. |
| **Money** | `src/lib/home/money.ts:15`, `src/lib/format.ts`, `formatMoney` in `src/lib/payments/access.ts` | everything | **Leave as it is, in every language**: "$50.00" (the founder's decision, plan 27). Only the sentences around an amount move. Nothing to build. |
| **Lengths** ("45 minutes", "1 hour 30 minutes") | old: `lengthWords` in `src/lib/booking/rules.ts:457`; new: `lengthSaid` in `src/lib/home/length-words.ts` (area `lengths`, moved in 1b) | all parts | **Use `lengthSaid` at every part 2 call site** as its sentence moves; leave `lengthWords` for the pages not moved yet. `noticeWords` (`rules.ts:466`, "1 day", "2 days") needs one more entry in `LENGTH_WORDS` (days). |
| **Countdowns and "ago"** | `countdownWords`, `agoWords` in `src/lib/home/rules.ts:83-102`; `formatDuration` in `src/lib/format.ts`; a copy in `mobile/src/lib/home-rules.ts:355-365`; `clockOf` in `now-words.ts:239` | Home, the call's page, the room; both sides | **Move in part 2, early.** "12:34" stays digits. "in 3 days", "in 1 day 4 hours", "5 hours 12 minutes ago" become sentences with plurals. |
| **The money line of a call** | `src/lib/home/payment-line.ts` | Home, "Past calls", the app's Calls tab; both sides | **Move in part 2, early** (see 3.1: it joins up to five pieces with commas). |
| **A person's average** | `averageText` in `src/lib/ratings/rules.ts:139`; `src/components/rating.tsx`; the line built in `src/lib/app-door/account.ts:36`; `WAITING_WORDS.newCustomer` "Rating: New" | the account page (part 1 left it English), a host's page, a host's requests | **Move in part 2** with the host's page: one sentence, "{average} from {count, plural, …}", and "New". The account page and its door answer then say it in the reader's language too. "Rating: New" on a host's request list is part 3. |
| **Time-zone names** | `src/lib/home/zone-list.ts` (about 30 names in three groups), `src/lib/time-zones.ts`, `src/components/time-zone-select.tsx`, `view-zone.tsx`; apps `mobile/src/ui/zone-list.tsx`, `mobile/src/lib/shown-zone.ts` | sign-up, the account page, a host's page, a host's hours | **Move in part 2** with the host's page (part 1 said so). About 35 sentences. The zone's own key ("America/New_York") never changes. `timeZone.replace(/_/g, " ")` (`kept-words.ts:38`, `people-words.ts:152`, `app-door/proposals.ts:23`) shows a raw key as a name and should use the list. |
| **Day names and hour names** | `NAMES` and `LETTERS` in `src/lib/follows/week-rules.ts:14-15`; `hourName` in `src/lib/home/wait-hours.ts:216-221`; `HOUR_NAMES` in `src/lib/people/people-words.ts:149`; `mobile/src/lib/calendar-rules.ts:189` | week bars, "Notify me", following, a host's hours | **Move the drawn ones in part 2** by asking the date helper for them ("Mo.", "14:00"). The ones rules read stay English inside (3.3). |
| **Dates and clock times** | website: `src/components/local-time.tsx` (already follows the page's language); the parts that write dates themselves with `undefined`: `slot-picker.tsx:31-36`, `slot-strip.tsx:60-61`, `calls-calendar.tsx:329-360, 609, 638-718, 825`, `call-row.tsx:78`, `call-room.tsx:86`, `pick-week.tsx:211-246` | all parts | **Move in part 2**: each takes `useDateLocale()` in place of `undefined`. The apps have NO such helper yet (see 3.2): one is needed first. |
| **The photo part** | `src/components/photo-part.tsx`, `src/lib/profiles/photo-words.ts` (60) | the account page, Hosting | **Leave for part 3** (part 1 said so). A customer's way shows only a photo's alt text. |
| **Card names** | `cardLabel` in `src/lib/booking/saved-card-rules.ts:30` and its twin `cardName` in `src/lib/call-page/words.ts:80` ("Visa ending 4242", "Card") | booking, cards, the call's page, memberships | **Move in part 2**, as one sentence "{brand} ending {last4}". Brand names stay as they are. |
| **"No fixed length", "Unknown", "The host", "The customer", "this person"** | `list-calls.ts:25, 127`; `REQUEST_WORDS.nobody`; `app/api/app/calls/[id]/live/route.ts:35, 48`; `calls/[id]/page.tsx:61-248` | both sides | **Move in part 2** with the screens that show them. They are stand-ins put INTO other sentences, so each needs a form that fits inside a sentence (German cases); keep them as whole sentences where possible. |
| **`NOW_WORDS`** | `src/lib/booking/now-words.ts` | lines 19 to 107 are the host's switch and requests (part 3) | **Change the file's shape in part 2, translate the customer's half.** Simplest: split the object in two in the same file, `NOW_WORDS` (customer) and `NOW_HOST_WORDS`, and list only the first as an area now. |
| **`REQUEST_WORDS`, `stageWords`** | `src/lib/booking/request-words.ts` | the host's side of the same page (`STAGE_FOR_HOST`, about 20 sentences) | **Move whole in part 2.** One page, two readers; the host's sentences get translated in the same round. |
| **`CALL_WORDS`, `END_WORDS`, `RESULTS_WORDS`, `ROOM_WORDS`, `MORE_TIME_WORDS`** | `src/lib/call-page/*`, `src/lib/extend/words.ts` | a call has two people; every sentence has a host's twin | **Move whole in part 2.** There is no host-only screen here to wait for. |
| **`WAIT_WORDS`** | `src/lib/home/wait-hours.ts:236-270` | three of its sentences are the host's Home row | **Move whole in part 2** (31 sentences; the host's three are then ready for part 3). `SPOT_WORDS` in `wait-spots.ts` is the host's: leave. |
| **`FOLLOWING_WORDS` beside `CONTACTS_WORDS`, `FOLLOWERS_WORDS`** | `src/lib/people/people-words.ts` | a host's people and followers (part 3) | **Move only `FOLLOWING_WORDS`** (and `HOUR_NAMES`, `ownZoneWords`, `appEmailNote`) as area `following`; leave the other two objects. `people-words.test.ts` reads the pages' source for `FOLLOWING_WORDS.…` and must be brought up to date (3.6). |
| **`WAITING_WORDS`** | `src/lib/booking/waiting-words.ts` | a host's requests; the door reuses `noteNotSaved` and `newCustomer` on a customer's screens (`app/api/app/bookings/[id]/[step]/route.ts:226`, `calls/[id]/[step]/route.ts:243, 261`) | **Leave for part 3.** Those two reuses stay English until then. |
| **`PROPOSAL_WORDS`, `INVITE_WORDS`, `MOVE_WORDS`** | `src/lib/booking/proposal-words.ts` | both sides | **Leave for part 3** as the plan says, and write into part 2's plan that four of its sentences stay English on a customer's Home and call page. (The other fair choice: move the file whole in part 2 as one more piece of about 120 sentences. It is the founder's order of parts, so I did not move it.) |
| **Posts and the feed on Home** | `src/components/home-feed.tsx`, `video-posts.tsx`, `src/lib/posts/words.ts` (100) | a host's posts (part 3) | **Leave for part 3.** Until then "New from your hosts" is English on a German Home. Worth saying to the founder after part 2. |
| **Member time on Home and on a host's page** | `timeWords` in `src/lib/membership/rules.ts:390`, `MEMBER_BOOK_WORDS`, `src/lib/membership/part-words.ts` | part 4 | **Leave for part 4.** The heading "Your member time", "left until" and "Book" are written in `src/app/page.tsx:698-710` itself and move with Home; the amount ("10 min") stays English between them until part 4. Better: leave the whole box English so that it does not mix. |
| **Money refusals** | `src/lib/payments/actions.ts`, `hold.ts`, `cancel.ts`, `operations.ts` (`MoneyError` and its kin, about 60 sentences) | a host's refund, the founder's pages | **Move in part 2 only the ones a customer's call page can show** (confirm a card, cancel, pay what is owed); the piece's plan must list them by name. The rest with part 3 and 4. |
| **`found-words.ts`, link previews, `preview-words.ts`** | `src/lib/profiles/found-words.ts`, `preview-words.ts` | Google, AI readers, chat apps | **Leave English for good** (the plan: they name no language). |

---

## 3. Hard spots

### 3.1 Sentences glued from pieces

Home and lists:

- `src/app/page.tsx:316` "{n} minutes" written in place; `:425` and `src/lib/home/words.ts:68` "See all {n} requests" (twice, to the letter); `:485` a sentence cut by the LENGTH of another sentence (`WAIT_WORDS.waiting(n).slice(WAIT_WORDS.waitingPeople(n).length)`), which breaks the moment the count is not the first word; `:626` an English fragment made into a sentence by capitalising its first letter; `:706` "{time} left until {date}"; `:709`; `:763` "See all {n}"; `:799` "{host} in {project}".
- `src/lib/home/words.ts:7-20`: request standings as lower-case fragments ("waiting for the host's answer") that other code puts after a colon or capitalises. `:47-48` "Keeping " + time + " for you"; `:59-60` "Cannot do " + time + "."; `:63` name + " asks to move this call".
- `src/lib/home/payment-line.ts:22-53`: up to five pieces joined with ", " ("Charged $40.00 by card, $10.00 held on the card, needs review"), with " by card" and " on the card" stuck on by a condition. Each combination that can happen needs its own whole sentence, or a list sentence.
- `src/lib/home/rules.ts:58-62` ("Waiting for {name} to confirm their card"); `:73-101` ("in 1 day 4 hours", "5 hours 59 minutes ago").
- `src/components/countdown.tsx:108`; `src/components/call-row.tsx:132`; `src/components/slot-strip.tsx:62` (a long screen-reader sentence from four pieces).
- `src/components/calls-calendar.tsx:360, 638, 657, 674`: screen-reader labels glued from a day, a clock time and words (", 3 waiting for your answer", ", a time you are keeping for Sam", ", you asked Maya for a call, …"). The same in `mobile/src/home/calendar.tsx:293, 324, 527, 545, 563, 677`.
- `src/components/site-page.tsx:108` "Hello, {firstName}"; `:119` "Menu ({unread})".

Booking:

- `src/lib/booking/book-words.ts:38-40` (two sentences joined, the second sometimes empty); `:51-57` (a notice in words inside a sentence); `:65` "$50.00 for 30 minutes"; `:79, 89` (a button's words chosen by a condition); `:91`; `:97` `cancelPassedWords`: "{host}'s time", and "you book" or "{host} accepts" dropped into the middle.
- `src/lib/booking/book-words.ts:103-174` `bookPoints`: every point is a list of parts, plain words, `{ bold }` and `{ time }`. Bold words open a sentence and the rest follows (`:124`, `:126-127`, `:133-134`, `:137`, `:152`, `:157-159`, `:164-169`). In another language the bold words are not at the start. Each point must become ONE sentence with marks, `<b>…</b>` and `<when></when>`, as the account page's "taken on <when></when>" in part 1. This is the largest single reshaping of part 2: the type `Part` is used by the website, the door (`AppPart`) and the apps.
- `src/lib/booking/book-words.ts:188-214` `pointsInView` names points BY THEIR PLACE in that list. It keeps working only if the list keeps its order and number.
- `src/lib/booking/book-words.ts:242-253` `cardTermsMore`, `:260-263` `cardTermsWords`: one long text from five or six pieces, with ", if your request is accepted," dropped in.
- `src/lib/booking/book-words.ts:268-270` `CONFIRM_ID_FIRST.words`: two openings before one shared ending.
- `src/lib/booking/saved-card-rules.ts:30` "Visa ending 4242"; `:68-69` "expires 08/29".
- `src/lib/profiles/host-page-words.ts:19, 24, 45, 56, 61-67`.

The request and "Call now":

- `src/lib/booking/request-words.ts:86-88` (four titles with a name); `:120` "Reason: " + a STORED English reason + "."; `:133` "30 minutes of membership time ($50.00)"; `:145`; `:186`; `:204` a bracketed ending stuck onto a link.
- `src/lib/booking/now-words.ts:76`; `:123-127` "They have " + clock + " to answer. "; `:127` "the app" or "this page" dropped in; `:134-143` and `:169-191` (`nowPoints`, `payAfterPoints`, parts with bold); `:153-155` "The customer pays" or "You pay"; `:166` `CAMERA_ON`, a fragment that begins with a comma; `:197` `FIRST_PART`, a fragment used inside three sentences; `:205-224` the two card texts; `:230-236` `endedInBox` capitalises a stored reason.
- `src/app/following/actions.ts:83`: a long notice written in the action itself.

The call:

- `src/lib/call-page/words.ts:14-18` ("1 hour" / "{n} hours" inside a rule); `:22-27`; `:47-53`; `:64`; `:100-119` `cancelWords` (six texts from shared halves); `:135-138` "{who}'s card", with `who` either a name or "the member"; `:142-154` `cancelledWords`: one opening, eight endings joined by ", so" or ". "; `:162` "(you are the host)" with the English role word put in; `:195`.
- `src/lib/call-page/room-words.ts:98-134`: "This call ends at {time}" + " because {name} has another call" + " at {time}" + "."; three fragments, each optional. `:157` "second" / "seconds".
- `src/lib/call-page/end-words.ts:83-99` (a shared opening `SURE` plus one of five endings); `:110-111`; `:131-136` (blocking: "Any {…}. " dropped in, `told` appended); `:144`; `:155-156`; `:166-177`; `:201`; `:204`.
- `src/lib/call-page/results-words.ts:32`; `:60-69`; `:73, 76, 95` ("star" / "stars"); `:115` "{name} ended this call on " + time + ", with …" + optional money sentence; `:131` "the host" / "the customer" / the app's name put after "cancelled by"; `:145-146`; `:202-260` `moneyLine` (" · " joins, `${whose} card` with "your" or "the member's"); `:334-451` the receipt, about 40 lines built from "this call" / "this extra time", "held" / "booked", "by the host" / the app's name; `:486-487`.
- `src/lib/extend/words.ts:42` " by card"; `:54`; `:58` "+15 min · $20.00"; `:83-92`.
- `src/app/calls/[id]/page.tsx:168, 213`: a words-file sentence plus " Please reload the page in a moment."

Following and "Notify me":

- `src/lib/people/people-words.ts:149` "12 am"; `:152` a zone key in brackets; `:158-159`.
- `src/lib/home/wait-hours.ts:258-260` "1 person is" / "4 people are".
- `src/lib/follows/week-rules.ts:30` "Open times: Thu, Sat" (a list with commas).

### 3.2 Plurals made by hand, and dates and numbers written by hand

Plurals (`=== 1 ?`): `src/lib/home/rules.ts:73` (and 6 uses), `src/lib/booking/rules.ts:460-461, 468`, `src/lib/call-page/words.ts:17`, `room-words.ts:157`, `results-words.ts:32, 73, 76, 95`, `src/lib/extend/words.ts:83`, `src/lib/home/calendar.ts:304`, `month.ts:66`, `wait-hours.ts:258, 260`, `src/components/slot-picker.tsx:246`, `slot-strip.tsx:62`, `calls-calendar.tsx` (1), `src/app/calls/page.tsx` (2); in the apps `mobile/src/hosts/open-times.tsx:231`, `mobile/src/home/calendar.tsx` (1), `mobile/src/lib/home-rules.ts` (1), `room-rules.ts:188`. About 30 places in part 2.

Sentences with a fixed plural form whatever the number: `book-words.ts:91` ("within {n} minutes"), `now-words.ts:22, 91, 137, 172` ("{n} minutes"), `extend/words.ts:63, 92`, `ratings/rules.ts:139` ("from {n} ratings"), `results-words.ts:69, 75`.

Dates and clock times fixed to American English, where a person reads the result:

- `src/lib/call-page/words.ts:124` `dayWords`: "Tuesday, January 6", always American.
- `src/lib/home/wait-hours.ts:221` "2 PM" by hand; `src/lib/people/people-words.ts:149` "2 pm" by hand; `mobile/src/lib/calendar-rules.ts:189` (a host's hours, part 3).
- `src/lib/follows/week-rules.ts:14-15` own day letters and names.
- `src/lib/waits/rules.ts:166` (inside an email: part 5).
- `src/lib/ratings/rules.ts:139` `average.toFixed(1)`: "4.8" with a point in every language.
- `src/lib/format.ts` `formatDuration` and `now-words.ts:239` `clockOf`: digits and colons, fine in every language.

Dates written with the device's own way (`undefined`), which must follow the page's language where it differs:

- Website, not yet through `useDateLocale()`: `src/components/slot-picker.tsx:31, 34, 36`, `slot-strip.tsx:60-61`, `calls-calendar.tsx:329, 331, 354, 356, 360, 609, 638, 657, 674, 718, 825`, `call-row.tsx:78`, `pick-week.tsx:211-212, 246`, `src/app/calls/[id]/call-room.tsx:86`.
- **The apps have no date helper at all.** `mobile/src/lib/home-rules.ts:272-339` (14 places, among them `localTime`, which most screens use), `mobile/src/home/calendar.tsx:55, 57, 497`, `mobile/src/hosts/open-times.tsx:27, 33`, `mobile/src/hosts/slots.tsx:33`, `mobile/src/lib/room-rules.ts:217`, `mobile/src/ui/when.tsx`. Kenji with a Japanese phone who chose English, or Lena with an English phone who chose German, gets months in the phone's language inside sentences in the other. The apps need the twin of `dateLocaleOf` (`src/lib/home/languages.ts:68`, already in a folder the apps read) fed from `useLanguage()`. One caution to try on both phones first: part 1 found that the phones' engine lacks `Intl.PluralRules`; whether it writes dates in a language that is not the phone's own was not tried.

Dates the SERVER writes into a sentence for the apps: the door hands most moments over as a time for the app to write (`{ time }` parts), which is right. Where it writes one itself it must use the reader's language: `dayWords` above, and `bookedSoon` in `now-words.ts:32` (a host's).

### 3.3 English that code compares or parses

Stored reasons (the plan's own list; they must stay to the letter, old rows and new):

- `src/lib/booking/rules.ts:57-66` `PASSED_OVER` (five reasons), `:75` `TIME_TAKEN`, `:78` `NOT_ANSWERED`, `:86` `HOST_AWAY`; `src/lib/booking/request-words.ts:96` `COULD_NOT_GO_AHEAD` (also written out a second time in `src/lib/safety/blocks.ts:55`).
- Compared at: `src/lib/home/words.ts:24`, `src/lib/booking/request-words.ts:102-110, 119`, `src/lib/booking/rules.ts:99` on (`gotANo`), `src/lib/booking/emails.ts:379`.
- **Two of them are SHOWN as they are stored**: `src/lib/home/words.ts:12, 24` returns `TIME_TAKEN` and `PASSED_OVER.proposed` themselves as the row's words, and `src/lib/booking/request-words.ts:120` prints "Reason: {the stored reason}." So part 2 needs a small table "stored reason -> sentence", and a fall-back for a reason it does not know (show it as stored).
- Other reasons written as free English and shown later: `src/lib/booking/bookings.ts:985` "replaced by a newer request", `:1074` `CARD_NOT_CHECKED_REASON`, `:1774` "the card was not entered in time", and the prepaid-card reason.
- `src/lib/booking/now-words.ts:233`: `reason.startsWith("a prepaid card cannot be used for a call now")`.

Refusals compared by their English text:

- `src/app/api/calls/[id]/extend/route.ts:23` and `extend/answer/route.ts:17`: `error.message === "Call not found."` / `"Request not found."` decides between 404 and 409.
- `src/app/api/app/calls/[id]/[step]/route.ts:171, 183, 200`: the same, for the apps.
- `src/lib/app-door/more-time.ts:24`: `/membership/i.test(message)` decides whether a refusal may be shown in the app (see section 4).
- `src/lib/app-door/earnings.ts:152` (a host's): `error.message === NOT_VALID`.

**The big one: about 200 refusals are thrown as finished English and shown as they are.** `new BookingError("…")` 83 times in `src/lib/booking/bookings.ts` (from line 530), 7 in `now.ts`; `ExtendError` 32 in `src/lib/extend/extend.ts`; `RatingError` 7; `FollowError` 6 (+3); `WaitError` 8; `MoneyError` and its kin about 60 in `src/lib/payments/`; `src/lib/video/enter.ts` 15. They reach the screen through `error.message` at 31 places on the website (`src/app/h/[handle]/book/actions.ts`, `now/actions.ts`, `src/app/bookings/[id]/actions.ts`, `src/app/calls/[id]/actions.ts`, `call-room.tsx`, `pay-panel.tsx`, `src/app/following/actions.ts`, the `api/calls` and `api/bookings` routes) and 37 at the door. The code that throws is deep inside a database step and does not know who reads. Two ways:
  1. hand `language` down into every such function (many signatures; the pattern of part 1); or
  2. the error carries the NAME of its sentence and its values (`new BookingError("tooManyWaiting", { n })`), keeps the English text as its message for logs and old callers, and the action or door address that catches it says it in the reader's language.
  The second is smaller, removes the comparisons above (compare the name, not the text), and no check script that reads `error.message` in English changes. About 25 of these sentences have a blank (a host's name, a limit, a time). This choice should be made once, in the first piece that needs it, and used by all.

Day names and clocks that rules read (stay English inside): `src/lib/home/wait-hours.ts:30-33` (reads "Mon".."Sun" and the hour from an American clock), `src/lib/home/calendar.ts:103-109`, `src/lib/home/rules.ts:106` (`dayOf`), `src/lib/follows/rules.ts:116`.

Sentences cut or rewritten as text: `src/app/page.tsx:485` (above); `src/lib/app-door/people.ts:77` (swaps "this customer" for a capital form inside a finished sentence); `src/lib/app-door/posts.ts:106-107` (cuts "0 " off a sentence; part 3); `request-words.ts:120` (`.replace(/\.$/, "")`).

Points named by their place: `pointsInView` (`book-words.ts:188-214`) and the apps' check of it (`mobile/src/lib/book-rules.ts:159`).

### 3.4 English that is stored and shown later

- **A notice in a web address.** After a step the next page shows a sentence that travelled, signed, in the address (`src/lib/notice.ts`, `readNotice` in `src/app/page.tsx:174` and on the booking, cards, call and following pages). `REQUEST_WORDS.sent`, `sentLater`, `takenBack`, the cards' five notices, `FOLLOWING_WORDS.choicesSaved`. Part 1 solved exactly this with `saidAgain` (`src/lib/home/said-again.ts`): the receiving page says the sentence again in the reader's language when it is, to the letter, one of its own. It works for sentences without a name in them. The notice built at `src/app/following/actions.ts:83` has a number in it and is not one of the words file's sentences: it must become one first.
- **The reason a request ended** (3.3): stored English, shown on Home and on the request's page.
- **The agreed card wording.** `CARD_CONSENT_VERSION`, `PAY_AFTER_CARD_VERSION` and the "End call now" versions (`src/lib/booking/rules.ts:130-220`) record WHICH wording a person agreed to. A German reader agrees to a German text that is not the versioned English one. What is recorded then (the version alone, or the version and the language), and whether these texts may be shown translated before the lawyer has read them, is a lawyer point for `docs/for-the-lawyer.md` (section 116) and touches the founder's open question about legal texts. It concerns `cardTermsMore`, `cardTermsWords`, `payAfterCardTermsMore`, `payAfterCardTickWords`, `END_NOW_RULE`, `HOLD_NOT_CHARGE`, `CARD_KEPT_RULE` and the 14-day sentence: about 12 long sentences. **Ask the founder before the booking piece.**
- **Messages Connect writes** into a person's messages ("Maya has kept a time for you", `KEPT_WORDS.keptText`, `proposedText`): written once, kept. Parts 3 and 5.
- **Emails in the outbox, phone notifications, calendar entries** (`src/lib/booking/emails.ts` 105, `src/lib/notifications/phone-words.ts`, `src/lib/calendar/google.ts`, `microsoft.ts`, `ics.ts`, `src/lib/call-page/calendar-file.ts`): part 5. Part 2 must not change the sentences they share with screens in a way that changes the English they write: `HOLD_NOT_CHARGE` and `cancelRuleSentence` are read by emails too.
- **The feed the apps keep for seven days** (`mobile/src/lib/kept-feed.ts`): thrown away on a change of language since 1c. From part 2 on it holds translated sentences, so that rule now matters; nothing new to build.
- **Sentences an installed app copy holds itself**: `mobile/src/lib/request-rules.ts:5, 10` (two), `mobile/src/lib/room-rules.ts:188, 326-357` (about 15). They are copies of server sentences and should be read from the shared words files, so the two cannot drift.

### 3.5 What other companies draw

- **Stripe's card form** on the website is loaded without a language: `src/components/request-form.tsx:62, 210`, `src/app/bookings/[id]/card-step.tsx:14-17`, `src/app/calls/[id]/pay-panel.tsx:66, 124`. Stripe's own error sentences are shown as they come: `request-form.tsx:268, 307, 317`, `card-step.tsx:62`. `loadStripe(key, { locale })` puts both into the reader's language (not Hindi, per the plan). In the apps: `initStripe` and `initPaymentSheet` in `mobile/src/lib/card.ts:38-177`.
- **The call room's kit** (LiveKit): `src/app/calls/[id]/call-stage.tsx:417` (`ControlBar`), `:452` (`Chat`), `:455` (`ConnectionStateToast`) carry the kit's own English ("Reconnecting", the chat's "Enter a message…", "Send"). Our own names for the buttons are in `ROOM_WORDS.bar…`; what the kit still says by itself has to be looked at in the running room.
- **The browser's own messages** shown raw: `src/app/calls/[id]/call-room.tsx:198, 512` ("Camera or microphone problem: " + the browser's error text).

### 3.6 Tests and check scripts that would break

English itself does not change, so a check that reads a page or a door answer in English keeps passing: for example "Available now" is matched by 25 scripts, "End call now" by 21, "per 15 minutes" by 28, "Pending" by 12, and all of them run as an English reader. What breaks is code that CALLS a sentence as a function, or reads a source file.

- **Calls of sentence functions.** The part 2 words files hand out sentences through about 60 functions (`BOOK_WORDS.title(name)`, `bookPoints(…)`, `stageWords(…)`, `paymentLine(…)`, `moneyLine(…)`, `countdownWords(…)`). They are called at about 359 places in 93 non-test files on the server, 8 places in 7 files of the apps, **436 places in 25 unit-test files**, and **79 places in 19 check scripts**. Every one changes its form when its sentence gets a blank.
  - Unit tests with the most English pinned: `src/lib/call-page/results-words.test.ts` (about 105 lines), `kept-words.test.ts` (61), `call-page/words.test.ts` (47), `end-words.test.ts` (45), `booking/now-words.test.ts` (42), `book-words.test.ts` (39), `home/rules.test.ts` (30), `room-words.test.ts` (30), `extend/words.test.ts` (23), `home/payment-line.test.ts` (19), `app-door/more-time.test.ts` (19), `home/month.test.ts` (14), `waits/rules.test.ts` (10), `home/wait-spots.test.ts`, `booking/saved-card-rules.test.ts`, `ratings/rules.test.ts`, `follows/week-rules.test.ts`.
  - Check scripts: `scripts/app-results-check.ts` (25 calls), `app-during-check.ts` (13), `app-room-check.ts` (9), `end-now-check.ts` (5), `short-notice-check.ts` (4), `ratings-check.ts` (3), `app-now-check.ts` (3), `phone-size-check.ts`, `app-requests-check.ts`, `app-membership-check.ts`, `app-conversations-check.ts`, `app-booking-check.ts` (2 each), `member-calls-check.ts`, `kept-time-check.ts`, and five more with one.
  - Scripts that import the words files (they keep working where they only read plain entries): `book-words` 3 scripts, `request-words` 4, `now-words` 2, `saved-card-rules` 1, `call-page/words` 2, `room-words` 1, `end-words` 6, `results-words` 1, `extend/words` 1, `home/words` 1, `home/rules` 4, `home/calendar` 2, `wait-hours` 4, `follows/rules` 5, `ratings/rules` 1.
  - The way to keep this small: leave each old function in place as a thin English wrapper (`title: (name) => say(ENGLISH.title, { name }, "en")`) for one piece, and move the tests after. But an object listed in `src/words/areas.ts` may hold sentences only, so the wrappers must live outside the listed object.
- **Tests that read source files** for the words they expect to find there:
  - `src/lib/people/people-words.test.ts:94-104` reads `src/app/following/page.tsx`, `following/actions.ts`, `src/components/week-bars.tsx` and `src/app/api/app/hosts/[handle]/[step]/route.ts` and expects the text `FOLLOWING_WORDS.title` and 20 more keys. It fails the moment those pages say `said.title`.
  - `src/lib/app-door/addresses.test.ts` reads every door address's file for its exported functions: a new or renamed export must be listed.
  - `src/lib/booking/calendar-words.test.ts`, `payments/earnings-words.test.ts`, `profiles/hosting-words.test.ts`, `photo-words.test.ts` read a host's files: part 3.
  - `src/lib/home/sign-in-words.test.ts` reads part 1's pages for a sentence written in place. The same kind of test is worth having for each part 2 page.
  - `mobile/src/lib/words.test.ts` holds the apps' bundled list to the folder `src/words` both ways: a new area the apps read must be added to `mobile/src/lib/bundled-words.ts` for every language in the same change.
- **A check that searches for forbidden ENGLISH words**: `scripts/app-sweep-check.ts:175`, `FORBIDDEN = /project|contribut|diary|\btip(s|ped|ping)?\b/i`. It asks as an app that names no language, so it keeps passing, and it says nothing about a German answer ("Trinkgeld" passes it). See section 4.
- **`scripts/language-check.ts`** is where part 1's road is proven; each piece of part 2 adds its screens there (a German and an English reader, and an app copy that names no language).
- Already failing on main, not caused by this work: `scripts/app-sweep-check.ts` (the ID notice names "start a project", told to the founder in 1c).

---

## 4. What the stores' rules keep out of the apps on these screens

How it is held back today, and what a moved sentence must not undo:

1. **Projects, diaries, contributions: never read for the apps.** `src/lib/app-door/home.ts:89-90` asks for Home with `diary: false` (the website asks with `diary: true`, `src/app/page.tsx:176`). The door's files for a host's page, results and calls read nothing about a project (`src/lib/app-door/results.ts:8`, `account.ts:5-10`). On the website these sentences are written in the pages themselves (`src/app/page.tsx:790-815` "News from your hosts", "Read the diary"; `src/app/h/[handle]/page.tsx:324-336` "Contribute"; `src/app/calls/[id]/results/page.tsx:295` "See the project"). **When they move, they must go into a words object that only the website reads**, as part 1 did with `account-web` beside `account` (and `src/lib/account/account-words.test.ts:146-149` holds the door to that). If "Read the diary" were put into `HOME_LIST_WORDS`, which the door hands out whole, it would be in an app answer.
2. **Tips: two switches, and no sentence in any shared file.** `switchesForApps` in `src/lib/app-door/start.ts:25-34` gives `tips: !tipsOff && appTips`; the tip box after a call is the website's own file (`src/app/calls/[id]/results/tip.tsx`, `src/lib/contributions/tip-rules.ts`). `RESULTS_WORDS` holds no tip sentence today. Keep it so: the tip's words get an area of their own (`tip`), never bundled into the apps and never imported by a door file.
3. **Memberships: a three-way switch, asked before every step.** `mayInApp(position, step)` in `src/lib/app-door/rules.ts:150-180`, with `position` from `switchesForApps`. On part 2's screens it decides: the "Your member time" lines of Home (`app-door/home.ts:105, 269`), a member's box and the invitation on a host's page (`app-door/host-page.ts:141-155`), "Finish" on a member's booking (`app-door/booking.ts:303`), more time from member time during a call (`app-door/more-time.ts:81, 95`; `src/app/api/app/calls/[id]/[step]/route.ts:157-158`), the invitation after a call (`app-door/results.ts:153`). All of these decide by the switch, not by words, and a translation changes none of them.
4. **One place decides by an English word, and a translation would get past it.** `src/lib/app-door/more-time.ts:23-25`: `refusalForApp(message)` shows a refusal in the app unless memberships are off for the apps AND the text matches `/membership/i`; then it says a neutral sentence instead. A German refusal ("…aus deiner Mitgliedschaft…") does not match, and would be shown in an app where memberships are switched off. It must decide by which refusal it is (its name, see 3.3), not by its words. The same holds for any later filter of this kind: `src/lib/app-door/earnings-shown.ts:153` (part 3), `src/lib/app-door/owed.ts:99-114` `forApp(…)` (part 4).
5. **Shared sentences that name member time.** `CALL_WORDS`, `cancelWords`, `cancelledWords`, `paidHowWords`, `moneyLine`, `receiptWords`, `paymentLine`, `requestPrice`, `MORE_TIME_WORDS` and `END_WORDS` all have a "membership" form inside the same function as the card form. Today the app only gets the membership form for a call that really was booked with member time, which the rule allows ("seeing" is always allowed). When each form becomes its own sentence in one area, nothing changes for the apps as long as the door goes on choosing the form by the call's facts. No sentence here needs holding back; it is listed so that nobody splits them wrongly.
6. **Prices of calls are shown in the apps, in fixed words.** A one-on-one call may be paid outside the stores' own payment, and the summary says what it is in the words the stores' rules turn on: `whatIsAskedFor` in `src/lib/booking/book-words.ts:38-41` ("A live, private one-on-one video call. It is not recorded."), sent at `src/lib/app-door/booking.ts:91` and `now.ts:134, 176`. In every language this sentence must keep all four facts: live, private, one-on-one, not recorded. It belongs in each language's file of fixed words (`docs/translating/<language>.md`), like "held".
7. **"Call now" has its own switch for the apps** (`availableNow` in `switchesForApps`; `src/lib/app-door/home.ts:90, 288`; the apps at `mobile/src/app/h/[handle].tsx:511-521`). `REQUEST_WORDS.cardStillNeeded` (`request-words.ts:158`) exists for a call now begun on the website while the apps may not take its card.
8. **The reason an account is paused is never sent** (`start.ts:53-56`); the apps say their own three sentences (`APP_WORDS.paused`, moved in 1c).
9. **What the founder's sweep proves, and what it does not.** `scripts/app-sweep-check.ts` reads every app answer for four English words. It should also run once as a German phone with German opened in the private database, with the German words for the same four things in its list. Otherwise a leak in a translation is seen by nobody. This is a small addition to the first piece that hands the door a language.

---

## 5. A proposed cut into pieces

Sixteen pieces. Each is one pull request with the usual flow. "Sentences" is what gets a name in a words object in that piece; "files" leaves out the translation files and counts tests.

**Piece 2a. What the others stand on.** No screen is finished by it.
- Screens: none whole. Small things many screens say.
- Does: the countdown and "ago" words; the money line of a call (`paymentLine`); "No fixed length", "Unknown"; a person's average; the card's name; the names of days and hours through the date helper; "1 day / 2 days"; the time-zone names; **a date helper for the apps** and `useDateLocale()` in the website parts that write dates themselves; the door's `refuse` with the language at the first few addresses; **the one decision about thrown refusals** (3.3) with the small piece of code for it; the form for a sentence with bold words and a moment in it (`<b>`, `<when>`), on the website (`src/components/sentence.tsx`) and in the apps (`mobile/src/ui/sentence.tsx`).
- Files: `src/lib/home/rules.ts`, `payment-line.ts`, `list-calls.ts`, `length-words.ts`, `zone-list.ts`, `languages.ts`, `src/lib/format.ts`, `src/lib/ratings/rules.ts`, `src/lib/booking/saved-card-rules.ts` (the label only), `src/lib/follows/week-rules.ts`, `src/lib/time-zones.ts`, `src/components/rating.tsx`, `week-bars.tsx`, `countdown.tsx`, `local-time.tsx`, `view-zone.tsx`, `time-zone-select.tsx`, `sentence.tsx`, `slot-strip.tsx`, `call-row.tsx`, `src/lib/app-door/account.ts` (the average and the zones), `mobile/src/lib/home-rules.ts`, `mobile/src/ui/when.tsx`, `zone-list.tsx`, `week-bars.tsx`, `sentence.tsx`, `mobile/src/lib/words.ts`, `bundled-words.ts`, `src/words/areas.ts`, about 8 tests.
- About 110 sentences, about 35 files.
- Leaves English: every screen's own sentences.
- Must be first, alone.

**Piece 2b. The top bar, the tabs, the front page and search.**
- Screens: 1.1, 1.2, 1.3, and "Suggested hosts".
- Files: `src/components/site-page.tsx`, `menu-fold.tsx`, `src/app/page.tsx` (`FrontPage` only), `src/app/search/page.tsx`, `src/components/search-box.tsx`, `host-card.tsx`, `suggested-hosts.tsx`, `suggestions-watch.tsx`, `src/lib/profiles/search-rules.ts`, `search.ts`, `src/lib/suggestions/rules.ts`, `src/app/suggestions/actions.ts`, `src/app/api/app/search/route.ts`, `src/app/api/app/suggestions/[step]/route.ts`, `src/lib/app-door/host-page.ts` (the search answer only), `mobile/src/app/(tabs)/_layout.tsx`, `mobile/src/hosts/search.tsx`, `src/lib/home/app-words.ts`.
- About 70 sentences, about 22 files.
- Leaves English: "Admin"; the documents' names in the foot; the host's slide in the bar (part 3); what Google reads.

**Piece 2c. A customer's Home: the lists.**
- Screens: 1.4 without the calendar: the next call's card, "Upcoming calls", "Your requests", the green "available now" row, "Hosts you follow", the line when no call is coming, the links at the foot.
- Files: `src/app/page.tsx` (`HomePage`), `src/lib/home/words.ts`, `gather.ts`, `src/lib/home/rules.ts` (`notHeldWords`), `src/components/cancel-request-link.tsx`, `row-link.tsx`, `src/app/bookings/[id]/now-waiting.tsx` (the Home form), `src/app/api/app/home/route.ts`, `src/lib/app-door/home.ts`, `choices.ts`, `mobile/src/app/(tabs)/index.tsx`, `mobile/src/home/next-call.tsx`, `own-requests.tsx`, `sections.tsx`, `call-row.tsx`, `available-for-you.tsx`, `mobile/src/lib/next-call-words.ts`, the table "stored reason -> sentence" (3.3).
- About 110 sentences, about 25 files.
- Leaves English, on purpose: the host's parts of the same page ("Hosting" shortcuts, "Requests for you", "Follow up", her numbers, the refund row, the waiting row: part 3 and 4); "Your member time" (part 4); "News from your hosts" and the feed (part 3 and 4; and they must go to a website-only object, section 4); `INVITE_WORDS` on a row (part 3).

**Piece 2d. The Home calendar.**
- Screens: the calendar on Home, with its box, list view and key.
- Files: `src/components/calls-calendar.tsx`, `calendar-box.tsx`, `src/lib/home/calendar.ts`, `month.ts`, `src/components/week-start.ts`, `mobile/src/home/calendar.tsx`, `calendar-box.tsx`, `mobile/src/lib/home-rules.ts`, `calendar-rules.ts` (only what Home uses), `src/lib/app-door/home.ts` (the calendar's fields), about 4 tests.
- About 110 sentences, about 14 files.
- Leaves English: a host's reminders, dated notes and "Check in" inside the calendar (`CHECK_IN_WORDS`, note rules: part 3).

**Piece 2e. A host's public page.**
- Screens: 1.5.
- Files: `src/app/h/[handle]/page.tsx`, `src/lib/profiles/host-page-words.ts`, `heading.ts`, `src/components/host-heading.tsx`, `slot-picker.tsx`, `call-lengths.tsx`, `follow-button.tsx`, `own-time-zone.tsx`, `src/lib/booking/kept-words.ts` (the box's four sentences, taken out into their own object), `src/app/api/app/hosts/[handle]/route.ts`, `[step]/route.ts`, `src/lib/app-door/host-page.ts`, `mobile/src/app/h/[handle].tsx`, `mobile/src/hosts/open-times.tsx`, `slots.tsx`, `heading.tsx`.
- About 95 sentences, about 22 files.
- Leaves English: the membership boxes and the invitation on her page (part 4); "Contribute" and the diary (part 4, website-only); her videos, posts and intro video (part 3); "Report this page", "Block" (part 4); what she wrote herself (never translated).

**Piece 2f. Following and "Notify me".**
- Screens: 1.13, 1.14.
- Files: `src/app/following/page.tsx`, `actions.ts`, `src/lib/people/people-words.ts` (`FOLLOWING_WORDS` and its three helpers only), `src/lib/follows/follows.ts`, `rules.ts`, `src/components/wait-box.tsx`, `wait-week.tsx`, `src/lib/home/wait-hours.ts`, `src/app/h/[handle]/wait-actions.ts`, `src/lib/waits/waits.ts`, `src/app/api/app/following/route.ts`, `[key]/[step]/route.ts`, `src/app/api/app/hosts/[handle]/wait/route.ts`, `wait/stop/route.ts`, `wait/hide-now/route.ts`, `src/lib/app-door/people.ts` (the following half), `mobile/src/app/following.tsx`, `mobile/src/hosts/wait-box.tsx`, `wait-week.tsx`, `src/lib/people/people-words.test.ts`.
- About 80 sentences, about 24 files.
- Leaves English: the emails about followed hosts and "a time has opened" (part 5); `CONTACTS_WORDS`, `FOLLOWERS_WORDS` (part 3).

**Piece 2g. Booking: the request box.**
- Screens: 1.6 without the refusals.
- Files: `src/lib/booking/book-words.ts`, `book-page.ts`, `src/lib/booking/rules.ts` (`END_NOW_RULE`), `src/components/request-box.tsx`, `request-form.tsx`, `confirm-id-first.tsx`, `seller-line.tsx`, `src/app/h/[handle]/book/page.tsx`, `book/actions.ts`, `src/app/api/app/hosts/[handle]/book/route.ts`, `src/lib/app-door/booking.ts` (the summary half), `mobile/src/app/book/[handle].tsx`, `mobile/src/hosts/request-box.tsx`, `mobile/src/lib/book-rules.ts`, `book-words.test.ts`, `scripts/app-booking-check.ts`, `short-notice-check.ts`, `phone-size-check.ts`.
- About 120 sentences, about 20 files.
- Needs the founder's answer first: the card wording (3.4).
- Leaves English: member time in the box (`part-words.ts`, part 4); Stripe's form in Hindi; the refusals (next piece).

**Piece 2h. Booking: what can be refused, and the saved cards.**
- Screens: every "no" of asking for a call, and 1.7.
- Files: `src/lib/booking/bookings.ts` (its thrown sentences get names), `src/lib/booking/saved-card-rules.ts` (`YOUR_CARDS`), `saved-cards.ts`, `src/app/account/cards/page.tsx`, `cards/actions.ts`, `src/app/bookings/[id]/card-step.tsx`, `src/app/api/bookings/[id]/card-saved/route.ts`, `src/components/approve-step.tsx`, `src/app/api/app/cards/route.ts`, `[id]/[step]/route.ts`, `src/lib/app-door/cards.ts`, `mobile/src/app/cards.tsx`, `mobile/src/lib/card.ts` (Stripe's language), the three website card forms' `loadStripe`.
- About 100 sentences, about 18 files.
- Leaves English: the refusals only a host can get (accepting, keeping a time: part 3); a member's booking (`src/lib/membership/book.ts`, part 4).

**Piece 2i. The request's page.**
- Screens: 1.8.
- Files: `src/lib/booking/request-words.ts`, `request-page.ts`, `request-onward.ts`, `src/app/bookings/[id]/page.tsx`, `actions.ts`, `back-to.ts`, `src/app/api/bookings/[id]/live/route.ts`, `src/app/api/app/bookings/[id]/route.ts`, `[step]/route.ts`, `src/lib/app-door/booking.ts` (the request half), `mobile/src/app/bookings/[id].tsx`, `mobile/src/lib/request-rules.ts`, about 3 tests and `scripts/app-requests-check.ts`, `kept-time-check.ts`, `member-calls-check.ts`.
- About 100 sentences, about 18 files.
- Leaves English: `WAITING_WORDS` reused on this page (part 3); the host's answer buttons (part 3).

**Piece 2j. "Call now", the customer's side.**
- Screens: 1.9.
- Files: `src/lib/booking/now-words.ts` (split in two objects), `now.ts`, `pay-after.ts`, `known-card.ts`, `src/app/h/[handle]/now/actions.ts`, `src/app/bookings/[id]/now-waiting.tsx`, `src/app/api/app/hosts/[handle]/now/route.ts`, `src/lib/app-door/now.ts` (the customer's functions), `mobile/src/hosts/request-box.tsx` (the "now" form), `mobile/src/home/own-requests.tsx` (`NowWait`), `now-words.test.ts`, `scripts/app-now-check.ts`, `missed-calls-check.ts`, and the host's files that call a changed function, kept in English: `src/components/now-keeper.tsx`, `now-box.tsx`, `now-requests-box.tsx`, `src/lib/booking/now-slide.ts`, `src/app/api/host/now/route.ts`.
- About 90 sentences, about 20 files.
- Leaves English: the host's switch, her waiting requests, the box that pops up (part 3).

**Piece 2k. The call's page before the call, and the lists of calls.**
- Screens: 1.10.
- Files: `src/lib/call-page/words.ts`, `gather.ts`, `other-name.ts`, `src/app/calls/[id]/page.tsx`, `pay-panel.tsx`, `cancel-button.tsx`, `add-to-calendar.tsx`, `actions.ts`, `src/app/api/calls/[id]/payment/start/route.ts`, `payment/sync/route.ts`, `live/route.ts`, `src/app/calls/page.tsx`, the named money refusals in `src/lib/payments/actions.ts`, `hold.ts`, `cancel.ts`, `src/app/api/app/calls/route.ts`, `[id]/route.ts`, `[id]/[step]/route.ts` (cancel, pay), `src/lib/app-door/calls.ts`, `mobile/src/app/calls/[id].tsx`, `(tabs)/calls.tsx`, `words.test.ts`, `scripts/app-results-check.ts` (in part).
- About 150 sentences plus about 30 money refusals, about 26 files. The largest piece; if it reads too long, the money refusals can be a piece of their own.
- Leaves English: the refund status in "Past calls" (part 4); the calendar file and button (part 5); moving a call (`MOVE_WORDS`, part 3); the connection check and the face check on this page (part 4); the host's notes about the customer (part 3).

**Piece 2l. The waiting room and the call room.**
- Screens: 1.11 without more time.
- Files: `src/lib/call-page/room-words.ts`, `stage-rules.ts`, `live.ts`, `src/app/calls/[id]/call-room.tsx`, `call-stage.tsx`, `end-call-sure.tsx`, `quality-notes.tsx`, `src/lib/video/enter.ts`, `closing.ts`, `src/app/api/calls/[id]/token/route.ts`, `end-now/route.ts`, `end-for-safety/route.ts`, `quality/route.ts`, `src/app/api/app/calls/[id]/room/route.ts`, `live/route.ts`, `quality/route.ts`, `src/lib/app-door/room.ts`, `pay-after-line.ts`, `mobile/src/app/room/[id].tsx`, `mobile/src/lib/room-rules.ts`, `mobile/src/room/lobby.tsx`, `in-call.tsx`, `chat.tsx`, `call-notice.ts`, `room-words.test.ts`, `scripts/app-room-check.ts`.
- About 140 sentences, about 27 files.
- Leaves English: the kit's own words if it cannot be told a language (say so after looking); the face check and the connection check (part 4); the notice at the top of the phone if the phone draws it from the app's own name.

**Piece 2m. More time during a call.**
- Screens: the "more time" bar and its answers, both sides.
- Files: `src/lib/extend/words.ts`, `extend.ts`, `rules.ts`, `src/app/api/calls/[id]/extend/route.ts`, `extend/answer/route.ts`, `src/app/api/app/calls/[id]/[step]/route.ts` (more time), `src/lib/app-door/more-time.ts` (**with the word filter of section 4 put right**), `mobile/src/room/more-time.tsx`, `mobile/src/lib/during-rules.ts`, `extend/words.test.ts`, `app-door/more-time.test.ts`, `scripts/app-during-check.ts`, `extend-check.ts`, `membership-more-time-check.ts`.
- About 90 sentences, about 14 files.
- Leaves English: nothing of its own; member time's words inside it move here because they are in the same functions.

**Piece 2n. "End call now", the ended screen, the stars and the next call.**
- Screens: the first half of 1.12.
- Files: `src/lib/call-page/end-words.ts`, `ended.ts`, `end-now.ts`, `next-call.ts`, `next-call-rules.ts`, `src/lib/call-page/results-words.ts` (`RESULTS_WORDS` only), `src/components/rate-box.tsx`, `star-row.tsx`, `stars-soon.tsx`, `src/lib/ratings/ratings.ts`, `src/app/calls/[id]/next/page.tsx`, `next/soon.tsx`, `ended/page.tsx`, `src/app/api/app/calls/[id]/ended/route.ts`, `[step]/route.ts` (rate), `src/lib/app-door/results.ts` (in part), `mobile/src/app/ended.tsx`, `mobile/src/results/stars.tsx`, `more-menu.tsx`, `mobile/src/lib/stars-soon.ts`, `end-words.test.ts`, `scripts/end-now-check.ts`, `stand-in-check.ts`, `ratings-check.ts`.
- About 140 sentences, about 25 files.
- Leaves English: report and block after a call (`report-words.ts`, `block-words.ts`: part 4); "Message Sam" (part 4).

**Piece 2o. The results page: the record and the receipt.**
- Screens: the second half of 1.12.
- Files: `src/lib/call-page/results-words.ts` (`moneyLine`, `receiptWords` and what they use), `results.ts`, `src/lib/attendance/calc.ts`, `src/app/calls/[id]/results/page.tsx`, `src/app/api/app/calls/[id]/results/route.ts`, `src/lib/app-door/results.ts`, `mobile/src/app/results.tsx`, `mobile/src/lib/results-rules.ts`, `results-words.test.ts`, `scripts/app-results-check.ts`.
- About 110 sentences, about 12 files.
- Leaves English: the refund request and its answers (part 4, 112 sentences in `refund-words.ts`); the founder's table of the video service's messages (the founder's own, English); a host's payout lines if the piece's plan gives them to part 3.

**Piece 2p. The tip box, the invitation and the note after a call.**
- Screens: the rest of 1.12.
- Files: `src/app/calls/[id]/results/tip.tsx`, `src/lib/contributions/tip-rules.ts` (a website-only area), `src/components/invite-hours.tsx`, `invite-hours-box.tsx`, `src/lib/home/invite-hours.ts`, `src/components/note-page.tsx`, `latest-note.tsx`, `src/lib/home/note-page.ts`.
- About 75 sentences, about 10 files.
- Leaves English: the tip's own pages (`/tips/new`, part 4); the people list's notes (part 3).
- The invitation and the note are a host's. If the founder would rather keep part 2 to what a customer reads, this piece is only the tip box (53 sentences) and the other two wait for part 3.

**Order, and what can be built at the same time.** 2a first, alone. After it, three roads that do not touch
each other's screens:

- the Home road: 2b, then 2c, then 2d (2b and 2c both change `src/app/page.tsx`; 2c and 2d both change `src/lib/app-door/home.ts`);
- the booking road: 2e, then 2f, then 2g, 2h, 2i, 2j (2e and 2f both change `src/app/h/[handle]/page.tsx` and `app-door/host-page.ts` or `people.ts`; 2g to 2j share `request-box.tsx`, `bookings.ts`, `app-door/booking.ts` and `mobile/src/hosts/request-box.tsx`);
- the call road: 2k, 2l, 2m, then 2n, 2o, 2p (2k, 2m and 2n share `src/app/api/app/calls/[id]/[step]/route.ts`; 2n and 2o share `results-words.ts` and `app-door/results.ts`).

Files that pieces on different roads all add a line to, where the second to merge has a small, plain conflict:
`src/words/areas.ts`, `mobile/src/lib/words.ts`, `mobile/src/lib/bundled-words.ts`, `src/lib/home/app-words.ts`,
`src/lib/app-door/types.ts` (only where a field is added), `scripts/language-check.ts`,
`plans/171-the-app-in-your-language/02-…md`, `docs/translating/german.md`. One more link between roads:
`src/lib/app-door/calls.ts` imports from `./home`, so 2k should start after 2c is merged.

By the founder's rule, nothing is translated in these pieces after the first round (1d): every sentence that
part 2 gives a blank or a plural is a CHANGED English sentence where it was already translated, and a new one
elsewhere, so it shows in English in every language until the founder says "translate". Part 2 therefore ends
with a large waiting list (about 1,700 sentences times 24 languages), and nothing of it is seen until then.
`lengths`, `on-the-way`, `frame` and `app` are the only already-translated areas that part 2 adds to.

---

## 6. Totals

Sentences a person can read on a customer's way, by where they are written (about):

| Where | Sentences |
|---|---|
| Server words files (`*-words.ts`, `words.ts`, rules that hold sentences) | 1,000 |
| Refusals thrown by server code and shown as they are (booking 77, more time 32, entering 15, ratings 7, follows 9, waits 8, money about 30 of 60) | 180 |
| Written inside the website's pages and components (with the Home calendar's 51) | 300 |
| Written inside the door's files and addresses | 60 |
| Written inside the apps' own screens (with the Home calendar's 40) | 190 |
| **Part 2 in all** | **about 1,700** |

Of these, about 250 are also read by a host on the same screen (the call's two sides, the request's page, the
Home calendar), and about 120 are a host's own that move because they share a file or a page (the invitation
and note after a call, the host half of some words objects).

Left in English on a customer's way after part 2, to be said to the founder: the feed and her posts on Home and
on a host's page (part 3, about 100); "Propose another time" and moving a call (part 3, about 120); member time,
memberships, the refund request, report, block, the connection check and the face check where they show on these
screens (part 4, about 300 on these screens); every email and notification (part 5); the legal documents and
their names; what people wrote themselves.

Files (about):

| Kind | Files |
|---|---|
| Website pages, actions and components | 65 |
| Website addresses that are not the door's (`src/app/api/calls`, `api/bookings`, `api/search`) | 12 |
| Server words and logic files | 50 |
| Door files (`src/lib/app-door/`) | 12 |
| Door addresses (`src/app/api/app/`) | 31 |
| Phone app files (`mobile/src/`) | 42 |
| Unit tests to bring up to date | 30 |
| Check scripts to bring up to date | 22 |
| **Changed in all** | **about 260** |
| New: words objects (areas) | about 20, each with one translation file per language once a round is run |

Callers that change form when a sentence gets a blank: about 359 places in 93 server and page files, 436 places
in 25 unit tests, 79 places in 19 check scripts, 8 places in 7 app files.

### The three hardest spots

1. **About 200 refusals are thrown deep in server code as finished English and shown as they are**
   (`src/lib/booking/bookings.ts:530` on, `src/lib/extend/extend.ts`, `src/lib/payments/`), and five places
   compare a refusal's English text. The code that throws does not know who reads. Decide once, in piece 2a.
2. **The points before a request and the card wording** (`src/lib/booking/book-words.ts:103-263`,
   `now-words.ts:134-224`): sentences built from parts with bold openings, points named by their place in a
   list, and a versioned text a person agrees to by pressing a button. The last is a question for the founder
   and the lawyer before piece 2g.
3. **Stored English reasons that are shown as they were stored** (`src/lib/home/words.ts:24`,
   `src/lib/booking/request-words.ts:120`, `now-words.ts:233`), next to the one place where an English word
   decides what an app may be shown (`src/lib/app-door/more-time.ts:24`).
