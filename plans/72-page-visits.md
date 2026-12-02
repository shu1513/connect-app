# Plan 72: Visits to a host's page ("42 visits this week, 3 call requests")

**Status:** A plan only. Nothing is built. Written 1 December 2026 by the builder, from the code
as it is on `main` after pull request 188, and from what the founder decided that day after the
builder and Astra were asked for ideas. Astra checked this plan twice the same day, and a fresh
review stood in for CodeRabbit on pull request 190 (what was taken and what was not is at the
end). It adds to plan 69
(the home page) and plan 70 ("Copy your link"), and to plan 45 parts 04 and 05 (the home screen
and a host's page in the phone apps). It needs one database change. It does not depend on plan
71 (the link preview), which is written in another branch.

## For the founder: what this is

Today nothing counts how often a host's page is opened. An example. Mia puts her Connect link
into her Instagram bio. A week later she has three call requests. She cannot tell whether three
people looked and all three asked, or five hundred looked and three asked.

After this plan Mia sees it on her home page, right under "Copy your link":

```
 Hello, Mia

 Hosting   Available now   Your calendar   Earnings   Settings
 Your page: /h/mia_cooks   [ Copy your link ]
 Last 7 days: 42 visits to your page · 3 call requests · 1 new member
 The 7 days before: 35 visits · 2 call requests · 0 new members
 Visits are an estimate.
```

In the phone apps the same three lines stand under "Share your link" on the home screen.

How a visit is counted, with Anna as the visitor:

- Anna opens Mia's page three times on Monday. That is 1 visit. She comes back on Tuesday. That
  is 1 more.
- Nothing is stored on Anna's phone or computer. No cookie.
- To know that Monday's second opening is the same browser, the server mixes Anna's internet
  address, the name of her browser, the page she opened (Mia's), the date and a secret only the
  server knows into a scrambled mark. Nobody can read the address back out of the mark. The mark is temporary: the helper
  deletes it at its first clean-up after the day is over.
- What is kept is one number: "Mia, Monday 30 November, 17 visits". There is no readable record
  that Anna looked at Mia. To be exact about the mark: while it exists, the server could make
  the same scramble again for a host, a day, an address and a browser it already knows, and
  see whether it is there. Once the mark is deleted, that is over too.
- When Mia opens her own page while she is logged in, it does not count.
- The preview robots of Instagram, WhatsApp and iMessage fetch the page when a link is pasted,
  but they never run the small "I was opened" signal the page sends from a real browser. So they
  drop out by themselves.

"Call requests" and "new members" are what was asked for and joined in the same days. They are
not proof that those exact visitors booked.

The counting has a switch for the founder, and it starts **off**. Why is under "The switch, and
the lawyer" below.

## What the founder decided (1 December 2026)

The founder: "I think hosts should have some kind of tracking like '42 people opened your page
this week, 3 booked', like Google AdWords", and then "do tracking plan too with Fable's once per
day". So every point here is the founder's, taken from the builder's recommendation the founder
chose, and is not reopened.

1. **Our own database.** No cookies, no Google Analytics, no outside tool.
2. **One visit is one browser opening one host's page on one day,** not every opening.
3. **The line:** the last 7 days, and the 7 days before, each with visits, call requests and new
   members. The word is "visits", not "people". One small line: "Visits are an estimate."
4. **Where:** on the host's home page next to "Copy your link", on the website and in the phone
   apps.
5. **The scrambled mark** is made from the internet address, the browser's name and a secret
   that changes every day. It is used only to spot repeats and is deleted after a day.
6. **The host's own visits** do not count while she is logged in. Logged out she counts like
   anyone.
7. **Robots:** the page sends a small signal from the visitor's browser after it loads, and
   only that signal counts. Well-known robot names are skipped as well.
8. **Phone apps:** opening a host's page in the app counts too, on the server.
9. **What is kept:** only totals, as host, day and number. The marks of point 5 are temporary
   and serve only to spot repeats. Never who looked at whom.
10. **The lawyer's points are flagged, not solved** (the list is below).
11. **Not now:** everything under "Later steps" and "Not built now" at the end.

## The builder's choices (the founder can change any of them)

**The switch and the texts.**

- A. Counting has a switch of the founder's, born off, beside "Delete my account" on the
  founder's page. While it is off nothing is counted, no signal is sent, and no host sees the
  line. Switching it on notes the moment. Saving the founder's page again while it is on keeps
  that moment as it is. Switching it off stops everything again and keeps the totals already
  counted.
- B. The same pull request adds a new draft of the Privacy Policy that takes back "We do not use
  advertising or analytics trackers" and says how visits are counted. So the privacy page
  never hides counting that is on. While the switch is off it describes counting that is not
  on yet, which is the harmless way round.

**What counts.**

- C. A day is a calendar day by the world clock (UTC), the same for every host. For Mia in Los
  Angeles a new counting day begins at 4 PM. "Last 7 days" is today so far and the six days
  before; "the 7 days before" is the seven days before those. So Mia sees today's visits at
  once after she posts her link.
- D. Only the host's main page counts (`/h/mia_cooks`). The pages behind it (asking for a time,
  the membership page, "call now") do not. Most people reach them through the main page, but
  not all: the email about a time Mia keeps for Cory leads him straight to the booking page.
  So Mia can see a call request with no visit beside it. That is right, and it is why the
  requests are "made in those days" and not "made by those visitors".
- E. Only a page anyone can open counts. A page that is hidden, waiting or declined, or that
  the public cannot open for any other reason, counts nothing. A host whose page is hidden,
  waiting or declined has no "Copy your link" and gets no line.
- F. The signal is sent only once the page is really in front of the visitor. A page a browser
  loads ahead of time, or one opened in a tab that is never looked at, sends nothing.
- G. The list of robot names is short and exact (names with "bot", "crawler", "spider",
  "headless", and the named preview fetchers such as "facebookexternalhit"). A person who taps
  Mia's link inside Instagram or TikTok uses those apps' built-in browser, whose name contains
  "Instagram" or "TikTok". Those are people and must count; a test holds that.
- H. The signal is always answered the same way, with nothing, whether it counted or not. So
  nobody learns from it which handles exist or whether they were already counted.

**The numbers beside the visits.**

- I. A "call request" is every call someone asked Mia for in those days, whatever became of it
  (accepted, declined, run out): an ordinary request, a "call now", a member's booking and a
  booking of a time she kept. It counts on the day it was sent to her. A request the customer
  gave up at the card step was never sent and does not count. Neither does a member's booking
  whose monthly payment failed, so that no call came of it. These are the conditions Connect
  already uses for "has this person asked this host" (`haveAskedHost` in
  `src/lib/people/contacts.ts`), with the days added. Only the conditions are taken over, in a
  count of our own: every such request is counted. That function itself answers per person
  and leaves out blocked and closed accounts, so two requests by Cory would come out as one.
- J. A "new member" is a membership whose first month began in those days ("member since",
  plan 63). Someone who paused and resumed is not new.
- K. The "new members" part is shown only while Mia offers a membership, or when one of the two
  numbers is above zero. A host who never had a membership reads "42 visits to your page · 3
  call requests". In the apps it also follows the apps' own memberships switch, as "Your member
  time" does: while that switch is off, the apps' line names no members.
- L. For the first 14 days after the switch is turned on, only "Last 7 days" is shown, and the
  small line reads "Visits are an estimate. Counted since December 10." Otherwise the first
  weeks would compare a full week with half a week and look like a jump. In those first days
  all three numbers start at the moment the switch was turned on: a request from the day
  before never stands beside visits that were not counted yet.

**The scrambled mark.**

- M. "A secret that changes every day" is built as: the server's own long secret, mixed with the
  date. No new secret is made up and stored each night. Monday's and Tuesday's marks of the
  same browser still have nothing in common, and a mark names the host only inside the
  scramble: the stored row is a mark and a date, nothing else.
- N. The helper removes marks about once an hour, every mark from a day before today. So a mark
  lives at most one day and about an hour while the helper runs. There is no other end date:
  if the helper stands still, the marks stay until its next clean-up. The privacy text says
  "deleted the next day", so the helper's clean-up must be kept running like its other rounds.

**The phone apps.**

- O. The app sends its own small signal once each time a host's page is opened, not with the
  reading it repeats every minute. Reading a page never writes, as everywhere in Connect.
- P. For an app the "browser's name" is what the app says about itself (iPhone or Android, and
  its version). Many phones share that, so two people on the same Wi-Fi or mobile network who
  open Mia's page in the app on the same day can count as one. The apps' share of the visits
  runs a little low. It is an estimate, and the line says so.
- Q. The server writes the three lines and the app shows them. The app works nothing out.

**Who sees what.**

- R. Only on the home page, not also on the hosting settings page. One place, the one she opens
  every day.
- S. Nothing else reads the totals. They do not order hosts in search or in suggestions, and
  there is no page for staff. That is said in the lawyer file, because the order of hosts is
  already a point there.
- T. The totals have no end date for now. They are numbers per host and day, and the later
  steps (3 months, a chart) need them. One exception: when a host deletes her account, her
  totals are deleted with the rest of her host page. Nobody is left who may read them.

## The switch, and the lawyer

**May the counting be switched on before the lawyer answers?** The builder's proposal:

- **For trying it out now: yes.** Connect is not launched. Every legal document is a draft and
  each page says "Draft. Not in force yet." The visitors today are the founder, the builder and
  test accounts. With choice B the draft privacy text describes the counting. If the new draft
  takes effect only the day after the build (see part 1), the switch stays off until that day.
- **For real visitors: not before the lawyer has answered** the questions about the internet
  address and the banner (points 2 and 3 below). The switch is how that is held: it is born off,
  and the go-live list gets the line "Visits: the lawyer has answered, then switch on".

The points for the lawyer go into `docs/for-the-lawyer.md` in the build, as a new section with
the next free number (38 today; another session may take it first):

1. The sentence "We do not use advertising or analytics trackers" is reworded in a new draft of
   the Privacy Policy. Is the new wording right, and does it say enough?
2. With no cookie and nothing stored on the device, is a cookie banner still unnecessary in the
   EU and the UK? The existing point "Cookies" in section 12 of the file warns that tracking
   changes the answer; it gets a pointer to the new section.
3. The scrambled mark uses the internet address for a moment. Is that allowed without consent,
   which legal ground applies, and is one day acceptable for keeping the mark?
4. Could a very small number, such as "1 visit", ever point to a known person?
5. Do the Apple and Google privacy forms need a new answer for visit counting? (The store step
   of plan 45, part 20, gets a line too.)
6. For per-link bookings later: does remembering which link a person came from until they book
   count as tracking that needs consent?
7. Should the Host Agreement say the numbers are estimates and promise nothing?
8. From the builder (choice M): the day's secret is worked out from the server's lasting secret
   and the date. Would a secret that is made up fresh each night and then destroyed be needed?
9. From the builder (choice T): the totals have no end date. Is that right for plain numbers?

**The new draft of the Privacy Policy** (the builder's words, for the lawyer to correct):

- Section 2.2, a new point: "**Visits to a host's page.** When you open a host's page, we count
  the visit, so that the host can see how many visits their page had. To count one browser only
  once a day, our server mixes your internet address, your browser's name and the page you
  opened with a secret and the date into a scrambled mark, and keeps the mark, never the address, until the next day.
  Nothing is stored on your device for this. After that we keep only a number for each host and
  each day. This count keeps no record of who opened which page." The promise is about this
  count only: the point "Suggestions" in the same section already says that opening a host's
  page from a suggestion is remembered, and it stays as it is.
- The short version at the top: "We use no tracking or advertising tools" becomes "We show you
  no advertising and use no other company's tracking tools. We count visits to host pages
  ourselves, without cookies (section 2.2)."
- Section 2.4: "We do not use advertising trackers, and we use no other company's analytics
  tool. We count visits to host pages ourselves (section 2.2)."
- Section 3, a new row: counting visits to host pages, on "our legitimate interest in showing
  hosts how their page is doing". The ground is the lawyer's to confirm (point 3).
- Section 4.1: a host sees the number of visits to their own page, as totals, never who visited.
- Section 7: the scrambled mark is deleted the next day; the totals are kept.
- Section 12 (Cookies): "Counting visits to host pages uses no cookie and stores nothing on your
  device."

## What already exists and needs no building

- The line "Your page: /h/… Copy your link" on the website's home page (`src/app/page.tsx`),
  and "Share your link" on the apps' home screen (`mobile/src/app/(tabs)/index.tsx`), both only
  for a page that is approved and not hidden.
- One gathering for the home page that the website and the apps share (`gatherHome`), which
  already knows her own page.
- When a request was sent to a host (`bookings.requested_at`) and when a membership first began
  (`memberships.since`). Nothing new is stored for those two numbers.
- A helper that makes a scramble only this server can make (`markFor` in
  `src/lib/app-door/mark.ts`), and a check that a request comes from one of our own pages
  (`fromThisSite` in `src/lib/same-site.ts`).
- The founder's switches (`site_switches`, `src/lib/safety/switches.ts`) and the page where they
  are set (`src/app/admin/reports`).
- The hourly clean-up in the helper (`runRetention` in `src/lib/retention.ts`).
- The legal documents as dated versions (`src/legal`), where a draft follows a draft without a
  waiting time.
- A pattern for "the browser tells the server after the page is there, the page itself never
  writes": today's suggestions (`MakeSuggestions` in `src/components/suggestions-watch.tsx`).

## The parts, in the order they are built

Two pull requests. Each can be merged on its own. With the switch off, neither changes anything
a visitor or a host can see, apart from the new draft of the Privacy Policy.

### Part 1: counting on the website, the switch, the line, and the texts

**The database** (one migration, `0088` by `origin/main` today; another session may take that
number first, so it is looked up again right before building):

- `page_visit_days`: host, day, number of visits. One row per host and day.
- `page_visit_marks`: the scrambled mark and its day. Nothing else, not even the host.
- `site_switches` gains `page_visits_on_at`: empty means off; a moment means on since then.

**The rules** (`src/lib/visits/rules.ts`, new, with tests; no database in it): the day of a
moment by the world clock; the two periods of 7 days; whether a browser's name is a robot's
(choice G; an empty name is a robot too); the words of the three lines, with "1 visit", "1 call
request", "1 new member" in the singular, with and without the members part (choice K), and
with "Counted since …" in the first 14 days (choice L).

**Counting** (`src/lib/visits/count.ts`, new). One function for the website and the apps. In
this order: is the switch on; is there a page with this handle that anyone can open; is the
visitor not the host herself; is it not a robot's name; then the mark is made from the day, the
host, the internet address and the browser's name. Whoever calls the function says whether the
signal came from the website or from an app. The robot's name is asked only for the website:
an app's signal has already come through the apps' gate, and its name for itself is no
browser's name. In one database step the mark is written,
and only if it was not there yet, the host's number for today goes up by one. Two openings at
the same moment still count once: the database refuses the second mark.

The internet address is read by the login tool's own rule, not by taking the first entry of
the header `x-forwarded-for`: anyone can write a first entry. The rule: a header with exactly
one valid address is believed; a header with several is believed only once the hosting
company's own machines are named in the settings, and then read from the right. If no address
can be believed, the visit is not counted. A wrong address is worse than a missing one: it
could fold many visitors into one. The login tool's reader of one header is used
(`getIPFromHeader`), which answers "none" for a header it cannot believe. Not its larger
function (`getIP`): on the builder's computer that one answers "the local address" for a
header it cannot believe as well. The local address stands in only where there is no header
at all, and never on the real site. If the reader cannot be imported, a few lines of our own
by the same rule, with tests.

A long address of the newer kind (IPv6) is cut to its network part, as the login tool does by
default. A home or a phone usually has a whole such network to itself, and a device changes
the rest of its address by itself, sometimes several times a day. So the network part is what
compares to an ordinary address, and it keeps "once per browser per day" true.

The address is used for the scramble and is never written anywhere, also not to a log.

**The signal on the website.**

- `src/components/visit-signal.tsx` (new): a piece that draws nothing. Once the page is in
  front (choice F) it sends one small POST request with the handle. It must be a POST: an
  older iPhone's browser, Instagram's built-in one there too, says where a request comes from
  only with a POST, and `fromThisSite` would turn away anything else from it. It is not sent twice for one
  opening, not tried again when it fails, and it never holds up the page.
- `src/app/api/visits/route.ts` (new): takes the signal. Only from one of our own pages
  (`fromThisSite`). It reads who is logged in, hands on to the counting, and always answers
  with nothing (choice H).
- `src/app/h/[handle]/page.tsx`: draws the piece only while the switch is on, the page is open
  to all, and the person looking is not the host. Drawing the page still only reads.

**The line.**

- `src/lib/visits/line.ts` (new): for one host, the visits of the two periods (a sum over at
  most 14 rows), the requests and the new members of the same days, and the three lines made
  from them. Nothing when the switch is off.
- `src/app/page.tsx`: the lines under "Your page: … Copy your link", for the same hosts as
  that line.

**The switch.** `src/lib/safety/switches.ts`, `src/app/admin/reports/page.tsx` and
`actions.ts`: a tick box "Count visits to host pages", written into the record of the founder's
actions like the other switches. The moment is written only when the switch goes from off to
on; the page saves on every press, and a press with the box already ticked must not move it
(choice A). The list of switches in a test of the apps' door
(`src/lib/app-door/start.test.ts`) gains the new one, or the type check fails.

**The clean-up.** `src/lib/retention.ts`: marks from a day before today are deleted, in the
hourly round (choice N). `src/lib/profiles/wiping.ts`: one line that deletes the totals of a
host who deleted her account, with the other rows of her host page (choice T).

**The texts.**

- `src/legal/documents/privacy-policy/<the next free day>.ts` (new), named in `versions.ts` and
  `registry.ts`: the new draft, with the words above. A document cannot have two versions that
  take effect on one day, and the Privacy Policy already has a version named, and in effect
  from, 1 December 2026. So the new one takes the build day, or the day after if the build day
  is taken, for all three: the file's name, the version's name and the day it takes effect.
  The day it was really added is written beside it (`addedOn`). The third draft was done the
  same way.
- `docs/for-the-lawyer.md`: the new section with the nine points, and the pointer in section 12.
- `docs/module-record.md`: one entry.

**It must prove:**

- Tests of the rules: the same browser on the same day gives the same mark, another day another
  mark, another host another mark; the day changes at midnight by the world clock; the two
  periods; Instagram's and TikTok's built-in browsers are people, "facebookexternalhit",
  "Googlebot" and a headless browser are robots; every form of the three lines.
- `scripts/visits-check.ts` (new), against a scratch database of the builder's own and the app
  running on it. With the switch off: a signal writes nothing and the home page has no line.
  With it on: one browser counts once, and still once after a second signal; another address
  counts; another browser name on the same address counts; the same browser on another host's
  page counts there; a robot's name does not; a signal that does not come from our own pages
  does not; Mia herself, logged in, does not; a hidden page, a waiting page and a handle nobody
  has do not, and all are answered the same. A mark dated yesterday is removed by the clean-up,
  and the same browser counts again today. The home page shows exactly the expected words for
  totals, requests and memberships written in for 14 days; no second line in the first 14 days;
  no members part for a host without a membership. A member's booking whose payment failed is
  not among the requests, and one that became a call is. Two requests by the same customer
  count as two. A request sent a minute before the
  switch was turned on is not in the first days' number, and one sent a minute after is. The
  switch saved a second time while on keeps its moment. A signal with no address that can be
  believed counts nothing.
- The same script counts the rows of every table before and after one visit by a logged-in
  person: only the two new tables changed, and neither holds her account, her address or her
  browser's name.
- A hidden browser, a real one: opening Mia's page raises the number by one within a moment;
  loading it again does not; fetching the page without running its scripts, as a preview robot
  does, does not; a page opened in a background tab counts only when it is brought to the
  front. The hidden browser is given an ordinary browser's name for this: left alone it calls
  itself "headless", which the robot list refuses. One more opening with that own name left
  in place must count nothing, which shows the robot list at work.
- `scripts/app-delete-check.ts`, with one line more: a host whose account was wiped has no
  totals left.
- The website's type check, lint and tests, and the tests that watch the legal documents.

### Part 2: the phone apps

Needs part 1. No add-on and no rebuild of the test apps: only the app's script changes.

- `src/app/api/app/hosts/[handle]/visit/route.ts` (new): the app's signal, through the apps'
  gate, for anyone, signed in or not. It hands on to the counting of part 1 and always answers
  the same: an empty answer in the door's usual form (`answer({})`). Not an answer with no body
  at all, as the website's signal gets: the app's one way of asking reads that as "cannot reach
  Connect". The robot names are not asked here: only the app comes through this gate.
- `src/lib/app-door/addresses.ts`: the new address is entered in the list of the door's
  addresses (`change("hosts/[handle]/visit", "visits-check")`). A test fails for any address
  that is not on it.
- `src/lib/app-door/host-page.ts` and `types.ts`: a host's page tells the app whether to send
  the signal (`tellVisit`): yes only while the switch is on, the page is open to all, and it is
  not her own page.
- `src/lib/app-door/home.ts` and `types.ts`: the home answer gains the three lines for a host
  (`hosting.visits`), from the function of part 1, with the apps' memberships switch handed in
  (choice K). Nothing when the switch is off.
- `mobile/src/app/h/[handle].tsx`: after the first reading that brings the page, the signal is
  sent once, and not again by the reading every minute or on coming back to the app (choice O).
- `mobile/src/app/(tabs)/index.tsx`: the lines under "Share your link".
- `mobile/src/lib/home-rules.ts` and `host-rules.ts`: the app's own checks of the two answers
  accept the new fields, and still take an answer from a server that sends none.
- `docs/module-record.md`: one entry.

The lines say nothing about a project, a contribution, a diary or a tip, on the website or in
the apps. So the apps' rule holds, and the checks that look for those words in the apps'
answers keep passing.

**It must prove:** the app's type check, lint and tests, and the website's own tests too (the
test of the door's addresses lives there); `scripts/visits-check.ts`, extended:
the app's signal counts once, her own page does not, the home answer carries the same words as
the website, and no member words while the apps' memberships switch is off;
`scripts/app-home-check.ts` and `scripts/app-hosts-check.ts` still pass; `npx expo export` for
both phones. A walk on the Android test phone and the iPhone simulator: Cory opens Mia's page
and her number goes up by one; he stays on the page for two minutes and it stays; he leaves and
opens it again and it stays; Mia opens her own page and it stays; Mia's home screen shows the
three lines.

## How it is checked

- Automatic tests for the plain rules.
- The new check script against a scratch database of the builder's own, so the shared test
  database is not touched. The migration is not run on the shared one without asking.
- A hidden browser for what only a real browser does (part 1), and a walk on both phones
  (part 2).
- After Astra's fixes and after CodeRabbit's fixes the check script is run again.

**What the automatic checks cannot test:** whether the numbers are close to the truth out in
the world. The first real week of a host who shares her link will show that.

## Later steps (not part of this plan)

In this order, each with its own plan:

1. **Per-link visits:** buttons such as "Copy link for Instagram" give a labelled link, and the
   host sees "Instagram bio: 120 visits". Medium.
2. **Per-link bookings:** "Instagram bio: 120 visits, 4 bookings". Medium to large, and the
   lawyer comes first (point 6).
3. **Longer periods and a chart:** 4 weeks, 3 months, and a simple bar chart of visits per day.
   Small to medium.

## Not built now

- Google Analytics or any outside tool, and cookies.
- "Who viewed your page".
- Following one visitor from visit to booking.
- Countries or devices.
- Weekly email reports.
- Comparing hosts with each other.
- Counting how often a host shows up in search.
- The line on the hosting settings page or the apps' Hosting screen (choice R).
- A page for staff with the totals, and any use of the totals to order hosts (choice S).
- A guard against made-up signals (open point 2).

## Open points

None stops the build of part 1 with the switch off.

1. **For the founder: when to switch on.** The builder's proposal is under "The switch, and the
   lawyer": on for trying it out, off for real visitors until the lawyer has answered.
2. **Someone can push a number up.** A person who sends made-up signals with many browser names
   can raise a host's number. Only the host sees her number, and no money and no order of hosts
   hangs on it, so nothing is built against it now. It must be looked at again before the
   numbers are ever shown to others or used for anything.
3. **The internet address at the real hosting company.** The company that will run the site is
   not chosen. Which header carries the visitor's true address there, and which of its machines
   must be named in the settings, is checked then, before the switch goes on for real visitors.
   Until it is set right, visits whose address cannot be believed are simply not counted.
4. **The world clock's day** (choice C). Mia's "day" does not begin at her own midnight. If
   that confuses hosts, counting by the hour would allow each host's own days. Not built.
5. **Shared addresses.** Two people behind one address with the same browser and version count
   as one a day, and the apps more often so (choice P). If the apps' numbers look too low, a
   signed-in person could be told apart by their account inside the scramble. That changes
   what the privacy text says, so it would be a decision of its own.
6. **Very small numbers** (the lawyer's point 4). If the lawyer wants it, a number below a
   line could be shown as "fewer than 5". Not built.
7. **Switching off and on again.** The days in between hold no visits, and the line would show
   them as zero. The 14 days of choice L start again, which covers most of it.

## What Astra found, and what was taken

Astra checked the plan on 1 December 2026 and found nine points. The builder read the code
behind each one. All nine are true. Eight are taken in full, one in part.

1. *A member's booking whose payment failed would count as a call request.* Taken: the count
   uses the rule Connect already has, where a member's booking counts only once a call came of
   it (choice I, and a line in the check script).
2. *"Only totals" is true only after the clean-up, and the clean-up has no hard end date.*
   Taken as wording: the marks are called temporary, what the server could still do with one
   while it exists is said plainly, and choice N says the marks stay if the helper stands
   still. The design is the founder's and does not change.
3. *The privacy words promised too much and missed a second sentence.* Taken: the promise is
   about this count only, the suggestions point stays, the short version at the top is reworded
   too, and the switch waits for the day the new draft takes effect.
4. *A booking can happen without a visit to the main page.* Taken in part: the wrong reason in
   choice D is put right, with the kept-time email as the example. Not taken: a second sentence
   in the small line ("Call requests include all ways of booking"). The founder chose "Visits
   are an estimate", and the case is rare.
5. *In the first days, requests from before the switch could stand beside visits counted
   since.* Taken: all three numbers start at the moment of switching on, and saving the switch
   again keeps that moment (choices A and L, the switch in part 1, two lines in the check
   script).
6. *Taking the first entry of the address header is not what the login tool does, and it can
   be made up.* Taken: the login tool's own rule, and no count when no address can be believed
   (the counting in part 1, open point 3).
7. *Two of the repository's own checks would fail.* Taken: the new address is entered in the
   door's list, the website's tests are run after part 2, and the test's list of switches gains
   the new one.
8. *The app reads an answer with no body as "cannot reach Connect".* Taken: the app's signal
   gets an empty answer in the door's usual form (part 2).
9. *The hidden browser calls itself "headless" and would be refused as a robot.* Taken: the
   test that must count gives it an ordinary browser's name, and a second opening with its own
   name must count nothing (part 1).

**Second round (1 December 2026), three points.** Astra found the rest of the first round
sound, and said the founder's wording for hosts can stand.

1. *The existing function answers per person, so two requests by one customer would count as
   one.* True. Taken: only its conditions are used, and every request is counted (choice I, a
   line in the check script).
2. *Addresses.* Two halves. *The login tool's larger function answers "the local address" for
   a header it cannot believe.* True. Taken: the reader of one header is used, and the local
   address stands in only where there is no header. *Keep the whole of a long (IPv6) address,
   so that two visitors in one network count as two.* True as a fact, not taken: a device
   changes the rest of such an address by itself, so the whole address would count one browser
   several times a day. The network part behaves like an ordinary address, where one home
   counts once per browser as well. The plan now says so (the counting in part 1).
3. *The privacy draft's file and version name would clash with the one of 1 December.* True.
   Taken: the next free day is used for the file's name, the version's name and the day it
   takes effect, as the third draft did (the texts in part 1).

## What the stand-in review found, and what was taken

CodeRabbit was at its limit, so a fresh Fable review stood in for it on pull request 190
(1 December 2026). It found nothing that blocks the plan and six small points. All six are
true and all are taken.

1. *The signal's way of asking was not said.* Taken: it is a POST, because an older iPhone's
   browser names where a request comes from only then, and those visitors would otherwise
   never count (the signal in part 1).
2. *The privacy words left the host's page out of the mark.* Taken: "the page you opened" is
   in the draft for section 2.2 and in the explanation for the founder.
3. *Two sentences said that nothing shows while the switch is off.* Taken: the new privacy
   draft does show, and choice B now says which way round the page and the code can differ.
4. *Nothing said what happens to a host's totals when she deletes her account.* Taken: one
   line in the wipe deletes them, and one line in its check script (choice T, part 1).
5. *The robot check was described in two ways.* Taken: the one counting function is told
   whether the website or an app is asking, and asks the robot's name only for the website.
6. *"Astra checked once" where there were two rounds.* Taken: the status line says twice.
