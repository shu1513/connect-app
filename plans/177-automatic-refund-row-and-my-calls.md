# Plan 177: a home row for an automatic refund, and "My calls"

**The founder, 25 December 2026**, after reading what a host is told when the app refunds a call by itself: "I feel
that the host should see this on her home screen somehow? just as a notice. maybe where the host normally see refunds,
she would see a row that leads to the page of this call or its refund status/reason?" Then: "this reminds me how uber
has "rides" where the driver and passenger can see the list of rides. should we have a "calls" where the host or/and
customers can see a list of past calls?", with "a back button so the host can go back". And: "instead of "Past calls",
how about just "My calls"". Told that such a list exists already and holds only calls that are over, he asked for
this plan: "The home row and "My calls" with coming calls on top, in one plan".

**Being built, part by part** (the founder, 25 December 2026: "build it part carefully by part using the build flow").
Both parts are built (25 December 2026; docs/module-record.md): part 2, "My calls", first, then part 1, the row.
Maya is the host and Sam the customer.

## Today

- **An automatic refund.** Sam asks for a refund for a "Connection issue", "Call connection" clearly shows that
  Maya's connection was bad, and nothing else stands in the way (no money of the call taken yet, no block before its
  end, no member month disputed at a bank). The app answers by itself: the call is not charged
  (plans/77-bad-connection-refund.md). Maya gets one email, and a notification on her phone if she has them on; the
  reason stands on that call's page. Her home page shows nothing. A row "Sam asked for a refund" is there only
  while a request waits for HER answer.
- **The list of calls.** On the website it is "Past calls", a link at the bottom of Home, for hosts and customers:
  the calls that are over, the newest first, each with its day, the other person, a status such as "Full refund",
  the reader's own rating, and "Details", which opens the call's page. Coming calls are not on it. In the phone apps
  the same place is the tab "Calls", and it already has both: "Coming calls" on top, "Past calls" under them.
- **The two lists do not say the same.** A line in the phone apps also shows the call's length, its charge and
  "Finished". On the website the founder cut "Finished" and the plain charge on 21 December 2026 (less to read), and
  the length was never there.
- **The way back.** The link at the top of a call's page reads "My calls" (before the call) or "← My calls" (after
  it), and both lead to Home.

## Part 1: the row "Sam requested and got an automatic refund"

1. **Where.** On Maya's home page, with the refund rows under "Requests for me", after the rows that wait for her
   answer. On the website and in both phone apps. *(The place is the founder's.)*
2. **What it says.** "**Sam requested and got an automatic refund** · Dec 24 call". It is white like the other
   refund rows, with the arrow at its end and a small "×" before the arrow, and it has no orange "!": that mark
   means "this waits for you", and nothing waits for her here. Nothing stands under it. *(The words are the
   founder's, 25 December 2026: shown "Sam got an automatic refund", he asked for "Sam requested and got an
   automatic refund", which also says that Sam asked. No "!" is mine.)*
   **"Automatic refund" is always in sight** (the founder: "it is important the "automatic refund" wording is shown
   on the screen"). The row's words are never cut off with "…": on a narrow screen they go on in a second line. If
   the pictures of the narrowest phone show the two lines crowded, that screen says the shorter "Sam got an automatic
   refund · Dec 24 call" (the founder: "for smaller screens, we can change the wording ... if necessary").
3. **Which calls.** A call Maya hosted whose refund request the app answered by itself. Never a request she answered,
   and never one the founder answered by hand.
4. **Where it leads.** Pressed whole, it opens that call's page right at the refund notice, where the reason and the
   record stand. In the phone apps it opens the call's results screen and moves down to the notice. *(The founder's:
   "leads to the page of this call or its refund status/reason".)*
5. **When it goes away.** In one of three ways, whichever comes first, and for all her devices at once:
   - **She presses the "×".** *(The founder, 25 December 2026: "I want the "x".")*
   - **The notice has been on her own screen,** whichever way she got there: the row, the link in her email, the
     notification on her phone, "My calls". *(Mine.)*
   - **She has been shown the row twice.** *(The founder: "shown twice maximum to the host".)* One showing is one
     look at her Home with the row on it. Looking again within the same hour is the same showing, so reloading the
     page or coming back from another tab does not use one up. After the second showing's hour the row is gone,
     pressed or not. *(The hour is mine.)*

   There is no limit of days any more (it was 14, and mine): with "twice at most" Home stays clean without one, and
   a host who was away for a month still sees the row when she is back.
   One exception, accepted: a phone app installed before this part does not show the row and cannot tell the server
   that she read the notice there. The row then stays on her website and in a new app until one of the three
   happens there.
6. **A member's call reads the same.** When Sam's call was paid with member minutes, nothing was charged and no
   member time is used; the row still says "requested and got an automatic refund". *(Mine.)*
7. **Nothing new for Sam.** He has the answer and the reason on the call's page, in his email and on his phone
   already. No new email and no new notification for anybody.

## Part 2: "My calls"

8. **The name.** The link on Home and the page's title read "My calls" in place of "Past calls". In the phone apps
   the tab "Calls" reads "My calls" too. *(The founder's; that the tab follows is mine.)* "My calls" is a sentence the
   app already has, so nothing new waits for a translation.
9. **Coming calls on top, on the website too.** The page begins with "Coming calls": every call of the reader's that
   is not over, the soonest first, also one far ahead that Home does not load. Each is drawn as Home draws a coming
   call and opens its own page. Under them stands "Past calls", the list as it is today. With no coming call, that
   first part is not drawn at all. Each of the two lists has its own pages of 50, and turning a page of one leaves
   the other where it was. *(The founder's: "with coming calls on top".)*
10. **A line of a past call stays as it is, on the website and in the apps.** Nothing is added to the website's line
    and nothing is taken from the apps' line, until the founder says which of the two the other should follow (the
    last question below). *(Mine, with Astra; see "What is not built".)*
11. **The way back from a call's page.** The link at its top leads to where she came from. From Home, from an email
    or from a notification it reads "← Home" and leads Home. Opened from the list it reads "← My calls" and leads
    back to the list. Today it says "My calls" and leads Home, which would no longer be true. The list's own links
    carry that mark; after a further step on the call's page (she sends a rating, she goes on from the call to its
    results) the link reads "← Home" again, and her browser's own "back" still returns her to the list. In the phone
    apps the system's "back" already returns to where she came from. *(The founder's wish for a back button; the
    rule is mine. Astra would carry the mark through every step; I did not: that is machinery for a link.)*
12. **What keeps its name.** The fold-out "Past calls (3)" on the page about one person: it lists only past calls
    with that person. The heading "Past calls" inside the list, on the website and in the apps (so an app installed
    today keeps a true heading). The Android notification group "My calls".

## How it is built

**Part 1.**
- Three new facts on a refund request: when its row was put away for good (the "×", or the notice on her screen);
  how often the row was shown (0, 1 or 2); and when it was last shown. The count is written as 0 together with the
  automatic answer and is empty on every other request.
- `src/lib/refunds/requests.ts`: beside `requestsToAnswerOf`, the rows still to show: status "answered", decided as
  Connect with no person named, the app's record saved, on a call she hosted, not put away, and either shown fewer
  than two times or shown the second time less than an hour ago. Newest first, after the rows that wait for her.
  Answers the app gave before this part is online have an empty count and never get a row, so no old row appears on
  its first day (built this way after Astra's second check, below: nothing has to be marked afterwards). The rule
  file is `src/lib/refunds/auto-notice.ts`.
- A showing is counted by the browser's own small request once the row is on her screen (in the apps: once Home is
  in front with the row on it), never by drawing the page. A request less than an hour after the last counted
  showing counts nothing.
- **Drawing a page never writes.** "Put away" by the notice is set by the browser's own small request a moment after the call's
  page is really on her screen (as today's suggestions are made, `src/components/suggestions-watch.tsx`), and in the
  apps by a new step the results screen sends once the app's answer has loaded and the screen is in front (the
  screen loads the call and its refund apart: one can arrive without the other). So a link preview in an email
  program, or the website loading a page ahead, does not count as "she saw it". It is set once, only for a request
  the app answered by itself, and only by the person who is that call's host: the founder looking at somebody's
  call leaves the row alone. After it is set, Home is read fresh, so her browser's "back" does not show the row
  again.
- `src/lib/home/refund-row.ts` and the area "refund": one new sentence, "{name} requested and got an automatic refund". Sam's name
  is shown exactly as the row "Sam asked for a refund" beside it shows it. This sentence waits in English in the
  other 23 languages until the founder says "translate".
- `src/app/page.tsx`, `src/lib/home/gather.ts`: the row on the website.
- `src/lib/app-door/home.ts`, `types.ts`, `mobile/src/home/refund-rows.tsx`: the rows travel to the apps as a list of
  their own. An app installed before this part gets a list it does not know and shows nothing; it never shows "Sam
  asked for a refund" for a call nobody asks her about.
- A check script run for real: a call the app refunds by itself, the row on her Home, gone after she opens the
  call's page, gone after the "×", gone after two showings an hour apart and still there on a reload within the
  hour, never for Sam, never for a request she answered herself.

**Part 2.**
- `src/app/calls/page.tsx`: the title, and the coming calls on top from `comingCallRows` (`src/lib/home/list-calls.ts`),
  which the phone apps already use. Two page numbers in the web address, each kept when the other changes.
- The words: the title, the Home link and the apps' tab read the sentence the app has (`myCalls`, area "call").
  `pastCalls` (area "home") stays "Past calls": it is the heading of the past list, and the server sends it to the
  apps as that.
- `src/app/calls/[id]/page.tsx` and `results/page.tsx`: the link at the top, by where she came from (a mark in the
  web address of the links on the list).
- The check scripts that name "Past calls" or the old link (`home-check`, `journey-check`, `phone-size-check`,
  `app-calls-check`, `app-home-check`, `app-refunds-check`) are run and brought along.
- The agreements do not name "Past calls", so none changes. `docs/for-the-lawyer.md` gets its point in the same
  change, as always.

**Order.** Two pull requests, each with the usual flow (build, the real check, Astra, CodeRabbit, pictures for the
founder before the merge): part 2 first, since part 1's row leans on the way back; then part 1. The phone apps need
a new build for both.

## What is not built, and why (kept up to date)

- **The call's length, its amount and the refund reason on a line of the website's list** (the founder's first idea,
  after Uber's "rides"). Not built: the founder cut the plain amount from these lines four days earlier, and all
  three are on the call's page. Astra adds that the booked length can differ from the time the two were really
  connected, most of all on a refunded call. It needs only the founder's word (the last question below).
- **A row for Sam.** Not built: he is told three ways already.
- **A second place for "calls".** Not built: the list exists; it gets its new name and the coming calls.
- **The apps' list made like the website's in every detail.** Not built: an app shows "Coming calls" also when there
  is none, and a past call there opens the call's screen first, not its results. Nobody asked for either to change.

## Astra's check of this plan (GPT-6.3 Astra, high, 25 December 2026)

Ten points; its verdict was "not ready" until three were settled: when the notice counts as seen, the older app, and
the way back. Taken: the notice counts only once it is on her screen, and the apps need a step of their own for
that; only the call's host sets the mark; the older-app exception is written down; the apps' row moves down to the
notice; both page numbers are kept; Home is read fresh after the mark; "Past calls" keeps its sentence, so an
installed app's heading stays true, and the title uses the sentence "My calls" the app already has; "Today" said too
little about when the app answers by itself, and too much about the link at the top of a call's page. Not taken:
carrying the way-back mark through every further step (rule 11 says why); a new rule for the name of a customer who
closed his account (the row shows a name as the row beside it does); opening a past call's results straight from
the apps' list, and cutting the apps' lines, which nobody asked for (the second is the last question below).

## Astra's second check, of the row's build (GPT-6.3 Astra, high, 25 December 2026)

Asked after the founder's three decisions (the "×", shown twice at most, "automatic refund" always in sight), which
were not for it to question. Nine points.

Taken:
1. A showing is counted by one statement that asks its conditions of the very rows it writes (her call, answered by
   the app, not put away, fewer than two showings, the last one an hour or more ago). Two tabs, or the website and
   the app at the same moment, count once.
2. A look, not an open page: the website tells of a look when Home opens in a tab she is looking at and when she
   comes back to the tab; the apps when Home comes in front and when the app comes back to the front. Never on a
   timer, and never by the apps' own reading every half minute.
3. No marking of old answers afterwards: the count is written only with a new automatic answer, and an empty count
   means "never a row" (the new online version is prepared before it runs, so an answer given in between is safe too).
4. The row does not need the saved connection record, which is removed after a year: the mark alone decides.
5. Only the signed-in person's own id is used, for the count and for both ways of putting away; never an id that was
   sent, and never the founder's wider rights.
6. "The notice was on her screen" is asked of the screen: on the website a mark inside the notice that the browser
   watches; in the apps the place of the answer on the screen, looked at once a second while the screen is in front.
7. The apps get the rows as a list of their own with every part checked, treat a missing list as none, and an older
   server's "not found" changes nothing.
8. After "×" the row is gone at once on that device, before the next reading.

Not taken:
- Trying again when the telling of a look fails, and a promise that the row is never shown a third time: a look
  that could not be told is simply not counted, so in the worst case she sees the notice once more.
- Taking the row off a second device at the very moment the hour ends: the next reading does it.

Its check of the code afterwards found one real fault, mended: a row that arrived while her home page stayed open
made the page tell of every row again, so an older row could use up its second showing without a second look. Now
only the new row is told of. Also taken: the mark of "the notice was on her screen" stands at the beginning of the
answer, not at its end; a page opened in a tab behind another is told once she comes to it; a step that names no
call is refused; five checks made stricter. Not taken: the phone's keyboard covering the answer while it counts as
on the screen. **Not built in the apps, against rule 4 above:** the row opens the call's screen at its top, not
scrolled to the answer; the apps' screens have no way to scroll to a part yet, and the answer puts the row away
only once it is really on her screen.

## For the founder to say yes or no

1. ~~The row's words.~~ Answered on 25 December 2026: "Sam requested and got an automatic refund · Dec 24 call".
2. ~~When the row leaves.~~ Answered on 25 December 2026: an "×", and shown twice at most. The limit of 14 days is
   dropped (mine).
The founder then said "build it part carefully by part using the build flow" (25 December 2026) without answering the
two points below. They are built by my advice, as he was told they would be: the tab reads "My calls", and the lines
stay as they are.

3. The tab in the phone apps reads "My calls" too.
4. A line of a past call: today the apps show the call's length, its charge and "Finished"; the website shows none of
   the three. Which should both follow: the short line (my advice, with everything one press away), or the fuller one?
