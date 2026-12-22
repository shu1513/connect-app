# Plan 161: post results (which of her posts bring requests)

**Part 1 is built (22 December 2026): the chart and the page "Post results" on the website. Part 2 is built too:
the counting and the numbers under each post, switched on. Part 3 too: the followers graph, and the page is now
called "Insights" (the founder, 22 December 2026). And part 4: the phone apps have "Insights", the numbers under
her own posts, and send the two signals.** Written 21 December 2026 from the code on `main` after pull request 559.
The founder asked for the plan ("do plan flow") after talking the idea through the same day, and said "you know
the build flow, do it carefully" on 22 December 2026. Astra was asked
for its own proposal first, without seeing mine; what was taken from it is at the end.

The founder, 21 December 2026:

> "to convert followers to new talking customers - I am thinking that hosts can see post conversions. as in
> which post the host made got the most views and click through then booking."

> "maybe some kind of time line graph? with each post and the booking numbers? as well as how many views per
> post? post click through rate? and we can track if someone click through a post to a host's profile then
> booked right there yes?"

## What it does

Maya is a host. Ben follows her. Today Ben sees Maya's post on his home page, presses her name on it, lands on
her page and asks for a call there. Nothing remembers that the post brought him. Maya cannot tell a post that
worked from one that did not.

After this plan Maya has two things. Only she ever sees them.

**1. A line under each of her own posts**, on her page and on the new page "Post results":

```
 320 views · 32 opened your page (10%) · 3 requests
```

**2. A page "Post results"**, with a chart on top and her posts under it:

```
 Post results

 Requests · last 28 days
        ▂        █
  ▂     █   ▂    █  ▂
 ─────────────────────────
  •     •        •          <- a dot on each day she posted
 11 requests

 How I started my bakery · Dec 12
 320 views · 32 opened your page (10%) · 3 requests

 What I would do differently · Dec 8
 410 views · 21 opened your page (5%) · 1 request
```

One link on her home page opens it: "Post results", in the line "Hosting" beside "Earnings" and "Hosting
settings" (first planned under "Share your link"; that button writes a sentence beside itself when pressed, so
the link stands in the line of links instead).

## The rules (R1 to R9 are the founder's, the rest are marked)

- **R1. A view** is a post that was on someone's screen in the home feed: at least half of it, for one second.
  It counts views, not people: Ben opening his feed on Monday and again on Tuesday is two views. (The founder
  agreed to "views, not people"; half and one second are Astra's.)
- **R2. "Opened your page"** is a press on her name on that post in the feed, which leads to her page. Playing
  the video is not a press. The share beside it is this number out of the views.
- **R3. A request counts for a post** when the person pressed her name on that post and then sent her a
  request for a call within 30 minutes. If he pressed two of her posts, the last one he pressed gets it. One
  request never counts for two posts. Two requests inside the 30 minutes both count.
- **R4. A request counts the moment it is sent**, whatever becomes of it (she accepts, says no, he cancels).
  The founder: "the goal is to convert posts to requests". A request for a call now counts the same.
- **R5. Every request counts, also from someone who has called her before.** The founder: "a post could be so
  good that a repeated customer also got inspired to talk".
- **R6. A request that came another way counts for no post.** Ben sees the post, finds Maya through search an
  hour later and asks: no post gets it. It is still a bar on the chart.
- **R7. The chart shows every request to her, day by day, for the last 28 days,** with a dot on each day she
  posted. It claims nothing about which post caused which request; Maya judges that herself.
- **R8. A host with fewer than 5 followers gets no numbers per post** (the founder: "do 5"): with so few, "1
  opened your page" tells her who it was. She still gets the chart, which shows only her own posts and the
  requests she already sees. The rule is asked on the server and covers every number that comes from the
  counting, wherever it is shown.
- **R9. Only she sees her numbers.** Not followers, not other hosts. Nothing changes on a post for anyone else,
  and posts stay free of prices and call words.
- R10 (mine). **Counting for a post stops 7 days after it went up on Creator Blvd.** Posts are seen in their
  first days; this way an old post does not look better only because it has had more time, and four numbers
  per post are all that is kept. A press on an older post still becomes his last press (R3): it earns nothing
  itself, and the post he pressed before it earns nothing either.
- R11 (mine). **Her own views and presses do not count.** Views of a suggested post (shown to someone who does
  not follow her) do count: a request from there is as good as any.
- R12 (mine). **No line under a post while all three numbers are zero.** No "0 views".
- R13 (mine). **Both kinds of post**: her videos (plan 103) and her text posts (plan 144, switched off today).
- **R14 (the founder, 22 December 2026). The line also says how many of a post's requests came from new
  people**: "3 requests · 2 from new people". Someone is new when he had never sent her a request before this
  one. The part is left out while it is zero. This is a fourth number on each post.

## What is kept, and what is not

- **Per post, four numbers**: views, opened your page, requests, and requests from new people (R14). No days,
  no names. Deleted with the post.
- **A short note of the last press**: "Ben, Maya, post B, 6:02 PM". One per person and host; a new press
  replaces it. The helper's clean-up deletes it once it is older than 30 minutes. This is the one place where
  a person and a post stand together, and only for that long.
- **Nothing else.** No list of who saw what, no cookie, no outside tool, nothing on the request itself that
  names a post. The chart is drawn from what is already there: when she posted and when requests were sent.

Still, one thing shows through and is named for the lawyer: a request always shows Maya who sent it. When a
post goes from "2 requests" to "3 requests" as Ben's request arrives, she can tell he came from that post.

## The founder's choices (answered 22 December 2026)

- **A. A switch, switched ON from the start** (the founder: "yes but leave it on by default"; I had recommended
  born off until the lawyer has looked, as the visit count of plan 72 is). The founder gets a switch "Count post
  results" on the admin page "Reports and safety" and can switch the counting off there. The chart needs no
  switch: it uses nothing new.
- **B. "2 from new people" is on the line** (the founder: "you can keep that in since that is useful
  information"). It is rule R14 above.
- **C. Sorting.** Her posts stand newest first. The founder asked "should we have some kind of sorting?"; I
  offered one small choice, "Newest" or "Most requests", with part 2, when the numbers exist. Not answered yet.

## The followers graph (the founder, 22 December 2026): built on the website (part 3)

The founder:

> "to motivate/help hosts get more followers, how about we have followers number track with graph, with shared
> link button right below the graph so after the host seeing how her follower grew or shrank over the past few
> days, the host can feel motivated to share her one-pager link in her social media so she would have more
> exposure - also our app would have more exposure"

> "I want all analytics in one place"

So it stands on the same page as the requests chart and her posts, not on "Your followers" (which I had
suggested). Maya opens the page and reads, from the top:

```
 Followers · last 28 days
                          ___/‾‾ 128
   118 ____/‾‾‾\___/‾‾‾
 Nov 25                      Dec 22
 128 followers · 10 more than 28 days ago
 [ Share your link ]

 Requests · last 28 days
 (the chart of part 1)

 (her posts, with their numbers from part 2)
```

- **F1 (the founder). A graph of how many people follow her, day by day**, and right under it the button
  "Share your link", the one her home page has, which shares or copies the address of her page.
- **F2 (the founder). On the one page with her other numbers.**
- F3 (mine). **The same 28 days as the requests chart**, on her own clock, so the two charts stand on the same
  days, one under the other. (The founder asked whether 7 days would do for the requests chart; I recommended
  28, because most hosts post about once a week, and it stayed.)
- F4 (mine). **A line, not bars.** A follower number moves a little on a large base (118 to 128); bars from zero
  would all look alike. The line runs between her lowest and her highest number of those days, and the first
  and the last number are written at its ends.
- F5 (mine). **One line of words under it**: "128 followers · 10 more than 28 days ago", or "3 fewer than 28
  days ago", or only "128 followers" when nothing changed. The number it compares with is the one at the end of
  the day before the graph's first day, so someone who followed on the first day counts as gained.
- F6 (mine). **Nothing new is stored.** Each follow already keeps the moment it began and the moment it ended.
  Someone counts as her follower on a day when his follow had begun by the end of that day and nothing had put
  an end to it by then: his unfollow, a block between the two, or his account being paused or closed. Each of
  those has its own moment already (the block's, the pause's, the closing's). Today's number is then exactly
  the one her home page says ("128 followers"), and a past day does not change when she blocks someone today.
- F7 (mine). **A host whose number was zero on every one of those days gets no graph**: "Nobody follows you
  yet." and the button. (Only the first sentence of her "Your followers" page: no explaining text on a screen.) A host with 50 followers and no change gets
  a flat line at 50; one who lost her last follower yesterday sees the line go down to zero.
- F8 (mine). **The button only for a host whose page is open to everyone**, as on her home page. The graph is for
  every host who has followers. So the link in the line "Hosting" on her home page is then there for a host who
  has followers or a post people can see (today: only for one with a post).
- F10 (mine, my reading of "all analytics in one place"). **The lines about visits to her page move here too**
  (plan 72: "Last 7 days: 42 visits to your page · 3 call requests", today under "Share your link" on her home
  page; switched off until the lawyer has looked, so nobody sees them yet). They stand under the followers
  graph and are taken off the home page, on the website with part 3 and in the apps with part 4.
- **F9 (the founder, 22 December 2026: "Rename to Insights"). The page is called "Insights"**, on the page and
  in the line "Hosting" (my suggestion: "Post results" no longer says what is on it, and it is the word hosts
  know from Instagram and YouTube for their own numbers). Its address is `/host/insights`. The old address
  `/host/posts` is gone without a way on from it: it was never put online.

Known limits. The past is worked out from what is kept today, so it is an estimate:

- Someone who unfollowed and later followed again is kept as one follow that began the second time. The days of
  his first follow are lost, and his return looks like a new follower. With many such people the earlier days
  read too low.
- A pause or a closing that was lifted again, and a block that was taken back, leave no moment behind: those
  days count as followed.
- An account that is wiped takes its follow with it. A wipe starts 29 days after the account was deleted, which
  is outside the graph's 28 days.

One thing for the lawyer (section 110): she can see on which day her number went down. With her list of
followers, which shows since when each follows, she could work out who left. Today she could do the same by
comparing the list on two days.

**How it would be built.** The rule as plain logic with tests in `src/lib/posts/result-rules.ts` (the number of
each day from a follow's begin and its end, the number of the day before the first, the flat line when the
lowest and the highest are the same, the words of the line). The reading in `src/lib/follows/followers.ts`
beside `followerCountOf`: for each follow of hers its begin and its end, where the end is the earliest of the
unfollow, a block between the two, and his account's pause or closing; nothing else leaves the server. The line is a plain drawing (SVG) in a new small component;
no chart library. The button is `ShareLink` (`src/components/copy-link.tsx`). The phone apps get it with part 4.

## Parts

1. **The chart and the page "Post results", website.** No tracking, no database change, no switch. The link on
   her home page. Pictures for the founder.
2. **Counting and the numbers per post, website.** One database change (four numbers on each post, one small
   table, one switch column), the signals, the lines under her posts and on the results page, the 5 followers
   rule, the clean-up, a check script on a private database, the Privacy Policy draft's sentence.
3. **The followers graph, website** (above), with the visits lines moved under it. No database change.
4. **Phone apps.** The page, both charts, the lines and the signals in both apps, walked on the iPhone
   simulator and the Android test phone. (It was part 3 until the followers graph came in between.)

Each part: build, Astra reads the code, fix, pull request, CodeRabbit, merge when green, real check again
after review edits.

## What part 1 built (22 December 2026)

- The page `/host/posts`, "Post results": the chart of the last 28 days on her own clock, one bar a day with
  the day's number over it, a dot under each day she posted, the first and the last day named under the line,
  and under it "25 requests" (never "0 requests") and what a dot means ("● Post"). Each day says its numbers
  under the pointer, over its bar and its dot alike, and someone who cannot see the chart is told the total and
  each day that has a request or a post.
- Under the chart, her 30 newest posts that people can see, both kinds, each as its title (a text post: its
  first 80 characters) and its day. A video she hid, and a text post that is hidden or taken down, has no dot
  and no line. The day of a video is the day it was published, on her own clock (the clock of her account; a
  post's own card writes its day by the clock of the device it is read on, so the two can differ by a day when
  she travels). (Mine: the 30.)
- The link "Post results" in the line "Hosting" on her home page, only for a host whose page is open to
  everyone and who has at least one post people can see. Anyone signed in can open the page; someone with no
  posts reads "No posts yet." under the chart, which still shows the requests sent to her (R7).
- Nothing is stored and nothing is counted: the chart reads the requests that were sent to her (`sentToHost`,
  the rule the visits line uses) and her own posts. No database change, no switch.
- Files: `src/lib/posts/result-rules.ts` (the rules, with tests), `src/lib/posts/results.ts` (the reading),
  `src/components/results-chart.tsx`, `src/app/host/posts/page.tsx`, the words in `src/lib/posts/words.ts`.
- Checked: type and style checks, all tests, and real pictures of the page and the home line at a computer's and
  a phone's width, with a made-up host on a private database (25 requests on 12 days, 6 posts; every bar, dot
  and day read against what was put in).

## What part 4 built (22 December 2026): the phone apps

- **The screen "Insights"** (`mobile/src/app/hosting/insights.tsx`), the website's page on a phone, from the
  top: her followers as a line over the last 28 days with the first and the last number at its ends and "134
  followers · 10 more than 28 days ago" under it; "Share your link" (the phone's own share sheet); the lines
  about visits while their switch is on; the requests of the same 28 days as bars with a dot on each day she
  posted; her newest posts with how each did. Every number and sentence comes from the server
  (`GET /api/app/hosting/insights`, built by `src/lib/app-door/insights.ts` from the website's own functions).
  The answer names nobody and carries no post number.
- **The drawing**: the phones have no tool for drawing a line, and none was added. The line is thin boxes,
  one from each day to the next, each turned the way the line goes (`mobile/src/hosting/followers-graph.tsx`,
  the arithmetic with tests in `mobile/src/lib/insights-rules.ts`). The bars are plain boxes
  (`requests-chart.tsx`). A screen reader is told each drawing as one sentence, the server's.
- **Home**: a link "Insights" under "134 followers", for a host with followers, a post people can see, or lines about visits (the
  server's word; an older server sends none). The lines about visits are off the apps' home screen (F10). The
  server still sends them with Home for a copy of the app from before this part.
- **Her own page**: under each of her posts its line, "320 views · 32 opened your page (10%) · 3 requests"
  (`results` in her page's answer, only ever to her). The line breaks between two parts and never starts with
  a dot (`mobile/src/posts/result-line.tsx`), as on the website.
- **The two signals** from the app's home feed, on the functions the website's signals call, so every rule
  is the same (her first 7 days, only a post he can have in his feed, the founder's switch, never her own):
  - a view (`POST /api/app/posts/seen`): the page says when it has come to rest; a card that is then at least
    half in sight gets its one second, is looked at once more, and is told. No second runs while a finger
    moves the page or it glides on; a second that runs goes on when the next cards arrive under it. Once per
    post for as long as the feed stands; not while another screen is on top or the app is in the background;
    a few posts in one signal, sent once (`mobile/src/posts/seen-posts.ts`).
  - a press on her name (`POST /api/app/posts/[id]/pressed`), every press; her page opens either way.
  Both always answer the same empty answer, counted or not, and a paused person's are not counted.
- **Checked**: the apps' tests (the answer's shape, the line's and the bars' arithmetic, "half in sight");
  `scripts/app-posts-check.ts` on a private database, a new section that plays both signals and reads
  "Insights", her page and Home the way a phone does (who counts, who does not, the 5 followers, the switch,
  that nobody is named); `scripts/app-sweep-check.ts` asks the new read. And a real walk on the iPhone
  simulator and on the Android test phone, as a host and as her follower: the screen, the link on Home, the
  lines under her own posts, a view counted once (and not for a post behind the bottom bar, nor twice, nor for
  a post older than 7 days), a press counted with its note, and no numbers on her page for her follower.
- **Not done in part 4:** a view inside the list of a host's own page is not counted (as on the website: R1
  is the home feed). The kept feed shown for a moment while the app opens sends nothing. A box that comes up
  over Home (someone asking for a call right now, an invitation to a membership) does not stop a second that
  is running, and neither does a pop-up on the website: the post was in sight when the box came, and counts
  once at most.

## What part 3 built (22 December 2026)

- **The page is "Insights"** at `/host/insights` (`src/app/host/insights/page.tsx`), from the top: "Followers ·
  last 28 days" with the graph, "Share your link", the lines about visits (while their own switch is on), then
  "Requests · last 28 days" with the chart of part 1, then her posts with the lines of part 2.
- **The graph** (`src/components/followers-graph.tsx`): a line between her lowest and her highest number of
  those days, a plain drawing. Each day's point stands right over the same day's bar in the chart of requests
  under it (F3). The first and the last number are written at the line's ends, over the end or under it, by
  which way the line goes next (a line that goes both up and down in its first days can still touch a long
  number on a narrow screen). Each day says its number under the pointer; someone who cannot see the graph is
  told the first and the last number, the lowest and the highest, and each day the number changed. Under it:
  "134 followers · 10 more than 28 days ago".
- **The rule** (`src/lib/follows/graph-rules.ts`, with tests; not in `result-rules.ts` as planned, because it is
  about followers): someone counts on a day when his follow had begun by the end of that day on her own clock
  and had not ended by then.
- **The reading** (`followSpansOf` in `src/lib/follows/followers.ts`): for each of her follows its begin and its
  end, the end being the earliest of his unfollow, a block between the two, and his account's pause or closing.
  Follows that began long ago and never ended are handed over as one number, so a host with many followers
  does not have each one read. Only moments leave the database, no person. Nothing new is stored.
- **The home page**: the link in the line "Hosting" reads "Insights" and is there for a host who has followers
  or a post people can see (F8). The lines about visits are off the home page (F10).
- **Checked**: the rule's tests; `scripts/post-results-check.ts`, section 11, on a private database (a new
  follower, an unfollow, a block by her, a block by him, a paused account, a closed account, "Don't follow",
  today's number against the home page's); `scripts/visits-check.ts`, brought up to date, 72 checks; real
  pictures at both widths of a host whose number grew, one whose number did not change, and one nobody follows,
  every day's number read against what was put in.
- **Not done in part 3:** the phone apps (they came with part 4). No sort control (choice C: asked twice, not
  answered).

## What part 2 built (22 December 2026)

- **The database change** `drizzle/0147_post_results.sql`: four numbers on each video post and each text post
  (views, opened your page, requests, requests from new people), the table `post_presses` (one note per person
  and host), and the switch `post_results` on `site_switches`, born on.
- **A view** (`src/components/seen-posts.tsx`, in the home feed): half of a post on the screen for one second,
  once per post and page load, several posts in one call, nothing while the page is in another tab.
- **A press** on her name on a post in the feed (`src/components/video-posts.tsx`), told by the press itself,
  every press, also a press with the middle button.
- **The server's side** (`src/lib/posts/result-counting.ts`): each signal asks the switch, believes only posts
  that person may have in his feed right now (`feedPostsAmong` in `views.ts`, the feed's own looks), and counts
  only a post in its first 7 days. A paused person's signals are not counted.
- **A request** (`src/lib/posts/result-request.ts`): counted inside the step that sends it (`sendToHost`) and,
  for a member, the step that books his call. It runs in a step of its own: if the count fails, the request is
  sent all the same and the failure is only written to the log.
- **The line** under each of her own posts on her page and on "Post results"
  (`src/components/result-line.tsx`): it breaks only between its parts. Not shown to anyone else, not while
  the switch is off, and not to a host with fewer than 5 followers (R8, asked on the server).
- **The founder's switch** "Count post results" on the admin page "Reports and safety".
- **Clean-up**: the helper's hourly clean-up deletes press notes older than 30 minutes; wiping an account
  deletes the notes of and about that person. A closed host's posts are deleted with her numbers, as before.
- **The Privacy Policy draft of 22 December 2026**: sections 2.2, 3, 4.1 and 7. Lawyer file section 110.
- **Checked**: `scripts/post-results-check.ts` on a private database (37 checks: views, presses, requests, new
  people, the 30 minutes, the 7 days, the 5 followers, the switch, a failing count, a post held by something
  else, two tabs, more than 30 posts, the clean-up), the rules' tests, and a real try in a hidden browser: a
  follower's feed added one view to the post on his screen and one more to the post he scrolled to, nothing
  while the tab was behind another and one when it came back, a press on her name added one "opened your page"
  and wrote the note, and he was shown no line on her page. Pictures of her page and "Post results" at both
  widths. All of it run again after Astra's points were taken.
- **Not done in part 2:** no limit on how many signals one account may send (the project has no limit to
  reuse; made-up views would mislead only that one host). The admin switch's button was not pressed in a
  browser (the admin pages need a second sign-in step); the switch itself is in the check script. A member's
  booking is not in the check script (a membership needs a paid host with a payout account); it goes through
  the same step. The phone apps send no signals yet, so a view or a press in an app is not counted (part 4).

## How it would be built

- **Rules** as plain logic with tests in a new `src/lib/posts/result-rules.ts`: the 30 minutes, the 7 days,
  the share ("10%", none below 1 view), the 28 chart days on her own clock, the words of the lines.
- **The chart** (`src/lib/posts/results.ts`): requests per day from `bookings.requestedAt` with `sentToHost()`
  (`src/lib/people/contacts.ts`, the count plan 72's line already uses), her posts' days from `network_posts`
  and `text_posts`. Drawn with plain boxes like `src/components/week-bars.tsx`; no chart library.
- **The page**: `src/app/host/posts/page.tsx`. The home link in the line "Hosting" in `src/app/page.tsx`.
- **Database** (part 2, `src/db/schema.ts`): four numbers (views, opens, requests, requests from new people) on `network_posts` and on
  `text_posts`, read only for the post's owner, so they go when the post goes; one new table `post_presses`
  (customer, host, post kind, post, pressed at; one line per customer and host). The switch is a column on
  `site_switches`, read through `src/lib/safety/switches.ts`.
- **The view signal**: the feed (`src/components/home-feed.tsx`) already watches the page's end; the same kind
  of watcher tells the server once per post and page load, several posts in one call, the way
  `src/components/suggestions-watch.tsx` tells about suggestion cards.
- **The press signal**: sent by the press itself (as `SuggestedLink` does). Not by a mark in the page's
  address: the website fetches a linked page ahead of a press, which would count presses that never happened.
- **The request**: at the step `sentToHost()` (`src/lib/people/contacts.ts`) means, in the same database
  step: `sendToHost` in `src/lib/booking/bookings.ts` (booked, call now and kept-time requests share it) and,
  for a member's booking, the step that books the call in `src/lib/membership/book.ts`, not the earlier one
  before his payment, which can fail. Look for his press note for this host, not older than 30 minutes; if
  its post still counts (R10), add one to that post's requests. The note stays until it is 30 minutes old.
- **Every signal asks**: the switch, that the person is signed in and is not her, and that the post could be
  in this person's feed at all (the looks `src/lib/posts/views.ts` already makes for the feed: shown, hers,
  no block). A view is added only for a post younger than 7 days; a post named twice in one call counts once.
  A plain limit on how many signals one account may send, if the project has one to reuse. Faked views would
  mislead only the host they were faked for; nobody else sees them and nothing is ordered by them.
- **Clean-up**: `src/lib/retention.ts` deletes press notes older than 30 minutes; wiping an account
  (`src/lib/profiles/wiping.ts`) deletes his notes and her numbers.
- **Apps**: `mobile/src/posts/home-feed.tsx` (the feed is a plain scrolling view with no report of its own
  on which cards are on screen: measure the cards the way `mobile/src/home/sections.tsx` does, with the one
  second, and stop while Home is covered), `post-top.tsx` (the press), a new screen, new addresses under
  `/api/app` named in `src/lib/app-door/addresses.ts` and `scripts/app-sweep-check.ts`. A copy of the app
  from before part 4 sends no signals: its views are not counted.

## What is not built, and why (kept up to date)

- **A copy of the app from before part 4** sends no signals and has no "Insights": its views are not counted,
  and it still shows the lines about visits on its home screen.
- **A sort control**: waits for the founder's answer to choice C.
- **Left out on purpose:** credit for a request days after a view (nobody can know which post did it; the
  chart covers it); splitting one request between posts; YouTube's own play counts; money earned per post;
  any email or notification about results; charts longer than 28 days; views of posts on her own page (a
  post there has no one left to bring to her page).

## Taken from Astra's own proposal (GPT-6.3 Astra, 21 December 2026)

Astra was given the founder's words and the facts of the app, not my design. It came to the same two pieces
(sure numbers per post, a chart of requests with the posts marked). Taken from it: the chart can be built
first because it needs no tracking; "views", not "people", with half the post for one second; comparing posts
over their first 7 days (here as R10); the line on her home page; the warning that few followers let a host
guess who pressed (the founder's R8 answers it); the 30 minutes (I had 24 hours for a sign-up that cannot
happen: only a signed-in person sees posts). Not taken: only first requests and only accepted ones (the
founder decided R4 and R5); leaving suggested posts out; keeping daily totals for 90 days; a sort control.
One caution of Astra's is kept as a known limit: a weak post on a day she is available can beat a strong post
on a day her calendar is full, and the numbers cannot show that.

## CodeRabbit's read of part 4 (pull request 565, 22 December 2026): four points

Two taken. (1) When the feed went away while a few viewed posts waited to be told together (half a second),
they were never told: they are told at once now, as on the website. (2) A host with visits to her page but no
follower and no post had no way to her lines about visits, on the website (since part 3) and in the apps: lines
about visits now bring the link "Insights" with them, in both. Nobody was touched by it: the counting of visits
is still switched off. **Not taken:** two presses on two posts of one host reaching the server in the wrong
order (he would have to open her page, come back and press again while the first signal is still on its way;
the website's signal is the same); and a point about the number over a bar that CodeRabbit itself marked as not
verified and gave no example for (the number was looked at on the iPhone after the change).

## Astra's read of part 4's code (GPT-6.3 Astra, high, 22 December 2026): "not ready", seven points

Found sound: only the host herself is handed her numbers, nobody is named, and the signals follow the website's
rules. Six taken. (1) A finger could pull a post out of sight and back within its second, and it counted: the
page now says when it is on the move, and every second stops then. (2) The next cards arriving under a post
stopped its second (the website's point 7 of part 2 again): a second now goes on for a card that is still in
sight. (4) A signal with no answer was sent again later and could count twice: a signal is now sent once.
(5) A day with a hundred requests could not show its number over a narrow bar: the number may now be wider
than its bar. (6) The apps offered "Insights" to someone whose only hosting matter is the box about missed
calls, where the website has no "Hosting" line: now the same. (7) The lawyer file still said the apps send no
signals, and the apps had a rule of their own for a post taller than two screens: the sentence is corrected and
the rule is gone. **Not taken:** (3) a box over Home (a call request, a membership invitation) does not stop a
running second. The website's signal has the same limit under a pop-up, the post was in sight when the box
came, and it counts once at most; watching every box that can cover Home is more than this is worth.

Tried again on both phones after these changes: a post held in sight under a finger for seven seconds did not
count until one second after the finger let go (iPhone), and a post that came to rest after two fast scrolls
counted once (Android).

## Astra's read of part 3's code (GPT-6.3 Astra, high, 22 December 2026): "ready with changes", seven points

Found sound: only the signed-in person's own numbers are read, and nothing about a follower leaves the server.
Six taken. (1) The two readings of her follows could see a follow before and after it ended and count it twice:
both now read one snapshot. (3) A day was worked out with a new formatter for every follow, a second for a host
who gained 20,000 followers: one formatter now. (4) The number at an end of the line can still touch a line that
goes both ways: the promise here is worded as it is. (5) Someone who cannot see the graph was told only its ends
and its range: now also each day the number changed. (6) The check's days were counted in periods of 24 hours,
which fails late at night in a week the clocks change: now by calendar days. (7) The admin page still said a host
reads her visits on her home page. **Not taken:** (2) a host whose profile went back to "pending", with
followers and no call or request, has no "Hosting" line at all on her home page, so no "Insights" link. That is
the line's own rule from before this plan, and her "followers" link goes the same way; changing when the line
shows is not this plan's to do.

## Astra's read of part 2's code (GPT-6.3 Astra, high, 22 December 2026): "not ready", ten points, all taken

Nobody but the host is handed her numbers, and nobody learns who saw or pressed: found sound. The ten points:

1. Counting a request took her post's line, and the request's own step needed her account's line later (her
   calendar, for a kept time). A host deleting her account at that moment takes the two the other way round, and
   the two could wait for each other. Now the count takes her account's line first, the same order.
2. The count could wait without end for a post the helper was writing to, with both calendars held. Now it
   waits a second and a half at most and then gives up; the request goes on, uncounted.
3. My cut to her newest 30 posts also cut the chart's dots. The cut is for the list only again.
4. Of two presses in two tabs, the one written last won, not the one pressed last. Only a newer press replaces
   the note now.
5. A press made after a request was sent (in another tab, while the request waited its turn) could earn it. A
   press must not be later than the request.
6. Whether the page was in front was asked only when the second was over: a tab left and come back to counted,
   and a second that ran out behind another tab was never begun again. Now a second is dropped when the page goes
   behind, and begun anew when it comes back.
7. Loading more posts began every unfinished second anew. One watcher now lives as long as the feed.
8. The database change took the tables in an order in which the old helper, still running for a moment, takes
   them the other way round. The switch's table is first now.
9. A view whose telling failed could not be told again. The post stays watched.
10. Words: the lawyer file said presses are believed only in a post's first 7 days (an older press is still
    written down as his last), and the Privacy Policy draft said the note is deleted at 30 minutes (it counts
    for nothing then, and the hourly clean-up deletes it).

## Astra's check of the followers graph (GPT-6.3 Astra, high, 22 December 2026): "ready with changes", seven points

Six taken, written in above. (1) "A person or two too low" had no basis: someone who follows again loses his
first days, however many do it. (2) and (3) Taking out everyone who is blocked, paused or closed today from
every past day would change the past whenever a block changes, and blocking a former caller would show that he
had followed her: each of these now ends the follow at its own moment. (4) "28 days ago" was one day off. (5) A
host with followers and no post could not reach the page. (6) "Nobody followed in those days" is not "no
followers". (7) The visits lines of plan 72 would have stayed on the home page: moved (F10). Found sound: today's
number equals the home page's; a follow that comes by itself after a call, and "Don't follow", count rightly;
`ShareLink` can be used on the page as it is; the apps can be handed daily totals.

## Astra's check of this plan (GPT-6.3 Astra, high, 21 December 2026): "ready with changes", ten points

All ten were points of fact or made the plan smaller, and are written in above. (1) A member's first booking
writes `requestedAt` before his payment: count at the later step. (2) Keep the press note its 30 minutes
instead of deleting it at the first request, so a second request counts too. (3) "4 from posts" under the
chart could not be worked out from numbers without days: dropped, and with it the numbers in the home line,
which is now a plain link. (4) A press on a post older than 7 days must still replace the note. (5) Views could
be faked cheaply: a signal is taken only for a post that could be in that person's feed, once per call; the
limit per account only if one exists to reuse (taken in part). (6) "The same press counts once" cannot be kept
with one note per person and host: the rule is dropped, every press counts. (7) A quick press can come before
the one-second view: the line is hidden only while all three numbers are zero. (8) The apps' feed has no
built-in report of what is on screen. (9) The 5 followers rule covers every number from the counting. (10) No
table of its own for the numbers: three columns on each post.

Found sound by Astra: no other way a request is sent, and no other link from a post to her page, on the
website or in the apps.
