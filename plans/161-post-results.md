# Plan 161: post results (which of her posts bring requests)

**Part 1 is built (22 December 2026): the chart and the page "Post results" on the website. Part 2 is built too:
the counting and the numbers under each post, switched on. Part 3 too: the followers graph, and the page is now
called "Insights" (the founder, 22 December 2026). And part 4: the phone apps have "Insights", the numbers under
her own posts, and send the two signals. Part 5 (one graph on her Home page, which post brought the requests, her price
changes on the graph, members' bookings left out) is a plan only, not built: Astra read it twice and the founder
said "yes to all" to its choices on 22 December 2026; building waits for the founder's "go".** (Since then part 5 was built in three pieces, and part 6, the line over the graph, on 23 December 2026: see "Parts" and "What part 6 built".) Written 21 December 2026 from the code on `main` after pull request 559.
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

## Part 5: one graph, and which post brought the requests (the founder, 22 December 2026; the first of three pieces is built)

Talked through with the founder on 22 December 2026, after parts 1 to 4 were merged. The founder said "go ahead
and build part 5" the same day. What is built so far is in "What part 5 built, piece 1" below.

**What the founder asked for, in the founder's words**

- F11. One graph in place of two: "should we combine the 2 graphs to 1? So the host can see how followers and
  posts affect the call requests".
- F12. The line above, the bars below it in the same graph: "how about just lower the bars so the bars don't
  cross the line?" (A line drawn across the bars was sketched first and is not wanted. Neither is the requests
  graph on top of the followers graph: "essentially separated the graphs".)
- F13. Why posts are in the graph at all: "a certain post could actually influence the request number", and a
  host should see that clearly, also one who makes five posts a day and "one of her post really made people
  make a lot of call requests to her".
- F14. The words next to the total: "14 from posts". With none, the words are not shown.
- F15. "Share your link" stays right under the graph.
- F16. The founder expects it: "i imagine that most of these requests would not be from posts." So the page
  must read well when no request, or hardly any, came from a post.
- F17. The box for writing a post right below the list of her posts: "should we have the post feature right
  below that so they would make another post easily?" She has just seen which post brought requests: that is
  the moment to write the next one.

- F19. A member's booking is not a request here: "Leave them out" (22 December 2026). Asked because the
  founder took it that the graph's requests "don't include members' booking". A member is hers already; his
  bookings say little about what her followers, her posts or her price bring, and he keeps his own price.
  Until now a member's booking counted (once its call existed), in the bars and for a post.
- F20. Her price changes belong on the graph: "when she had a price change, maybe we can also make a note on
  the graph". The founder's first thought was a dotted line with a press, and then: "maybe there are better
  ways than the dotted line?" (see "A change of her price" below).

- F21. No words comparing her requests with the 28 days before ("25 requests · 7 more than the 28 days
  before", my idea after a look at Airbnb's pages for hosts): "the hosts can just see with the request bars on
  the graph yes?" Left out.
- F22. "yes to all" (22 December 2026) to the eight choices put to the founder: no switches; Astra's changes
  to the Home order; at most three posts on Home; "Most requests" first on the full list; each post title
  first; the price change as a diamond with its line; a new host sees only "Share your link" and the box for
  writing; a member's booking no longer counts for a post.
- F23. The requests that came while she was "Available now" get their own words (the founder, 22 December
  2026): "should we also mention how man call are from online now? maybe some statistics on that?" The words
  are the founder's: "6 from Available now" (over my "6 while Available now"). See "From Available now" below.

**The graph and what stands under it** (on her Home page, see "Where it lives" below, and the same graph on
the page "Insights")

1. One graph, "Last 28 days". In its upper part the line of her followers, with the first and the last number
   at its ends, as today. In its lower part one bar per day for the requests she got, with the number over
   each bar, as today. Both parts stand in one frame over the same 28 days: the line's point for a day stands
   exactly over the middle of that day's bar. The line has its own part of the frame and the bars theirs, so
   they can never touch, whatever her numbers are.
2. Each bar has two colours. The lower part, in the warm colour the post dots have today: the requests of
   that day that came from a post. The rest of the bar, in today's green: all her other requests.
3. Under the graph: "134 followers · 10 more than 28 days ago", and "25 requests" with a small square in the
   warm colour and "14 from posts" ("1 from a post" for one). With none from a post, only "25 requests".
   Then, when there are any, "6 from Available now" (F23): "25 requests · 14 from posts · 6 from Available
   now".
4. A change of her price, if there was one in the 28 days: a small mark under its day and one line under the
   graph (see "A change of her price" below).
5. "Share your link". (On the page "Insights" the lines about visits follow it while their switch is on, as
   today.)
6. Her posts. On Home: at most three that brought requests, the one with the most first. The full list is
   on the page "Insights" (see "The list" below), which the link "Insights" beside "Last 28 days" opens.
7. On Home, right below the posts: the box for writing a post that Home has today (F17). It moves; there is no
   second one, and the page "Insights" gets none.

The dots under the days she posted are gone. For a host who posts every day they say nothing, and they could
never say which of five posts of a day did it.

**"From Available now" (F23)**

Nothing new is watched. Every request already says how it was made: Ben presses the button on Maya's page
while she is "Available now" and asks for a call at once, or he asks for a time on her calendar. The first
kind is "from Available now". The number is the requests of the 28 days in the graph that were made that
way, whether she answered them or not: the bars count requests too. With none, the words are not shown, as
with posts. For one and for many the words are the same: "1 from Available now".

Mine, told to the founder with the proposal and not objected to:

- **No third colour in the bars.** Two colours are enough to read, and one request can be both: Ben presses
  her name on a post and calls her at once. The two numbers therefore do not add up to the total, and the
  bars could not show both without counting him twice.
- **No further numbers**, such as calls for each hour she was available: more to read, and whether the app
  keeps how long she was available on each past day has not been looked at.
- **A member's request is left out here too** (F19), so the number is never larger than "25 requests".

**"From a post": what it means, and what it cannot know**

Nothing new is watched. A request already counts for a post today (R3): Ben presses Maya's name on a post in
his home feed and sends her a request within 30 minutes. That request is "from a post". Ben sees a post,
thinks about it and asks the next morning: an ordinary request, as today. So the warm part of a bar is the
requests counted for a post under the 30 minutes, not all that her posts brought, and on most days of most hosts it will be missing (F16). A graph
with bars of one colour and no "from posts" words is the usual picture and must look finished, not empty. A
day where a post did bring requests then stands out by itself.

**One new number that is kept** (mine; the founder was told: "a small daily number, names nobody")

Today four numbers per post are all that is kept, "with no names and no days". The two colours need to know on
which day a request from a post was sent. So one more thing is kept: per host and day, how many of that day's
requests came from a post. "Maya, 12 December: 3." No names, no post.

- Written in the very step that gives a post its request (`countRequestInStep`), only when a post of hers
  really got it (R3, R10), under the same switch. The day is the day of the request's own time on her clock,
  the day the chart puts that request on.
- Read for the chart's 28 days. A day never shows more "from posts" than it has requests (her clock can
  change between the writing and the reading).
- Deleted by the hourly clean-up once it is older than 35 days, and in the step that closes her account.
- Like the numbers per post (R8): a host with fewer than 5 followers gets no warm part and no "from posts"
  words, and nobody does while the founder's switch for the counting is off.
- The days before this part is online have no such number, and it cannot be worked out afterwards (no days
  were kept). For the first four weeks "14 from posts" therefore counts only the days since.

Thought about and not chosen: a mark on the request itself ("this one came from a post"). It would be exact
whatever her clock does, but it ties the fact to one person's request for as long as the request is kept. A
number per day keeps the rule "numbers only".

**The list on the page "Insights"**

- Home's three posts are the first three of "Most requests" that have a request. With none, Home shows no
  post, and the box for writing follows "Share your link".
- Two choices in one row, "Most requests" and "Newest". "Most requests" is the one she sees first.
- "Most requests": her posts of the graph's 28 days, the one with the most requests first; with the same
  number, the newer one first; posts without a request follow, the newest first. 30 at most.
- "Newest": the list as it is today.
- The row is only there when at least one post of those 28 days has a request. Without one, the list is
  today's and nothing is to be chosen. The same for a host with fewer than 5 followers and while the counting
  is off: there are no numbers to order by.
- Each post reads in this order: "How I started my bakery · Dec 12"; under it in bold "6 requests · 4 from
  new people"; under that, quieter, "540 views · 61 opened your page (11%)". A line with nothing to say is
  left out: never "0 requests". The line under a post on her own page stays as it is.
- This is the sort control of choice C, which was asked twice and not answered: the founder's F13 brought it
  back.

**Small hosts and empty parts**

- She had no follower on any of the 28 days: no line and no sentence about it. The bars, if she has requests,
  stand alone. (A host who lost her last follower yesterday still sees her line fall.)
- No request in 28 days: no bars, no baseline, no "requests" words; the frame is as tall as the line alone.
- Neither: no graph, no heading and no price mark. On Home she sees "Share your link" and the box for
  writing. If she has posts or visits to read on the page "Insights", the link "Insights" stands alone where
  the heading would be; otherwise there is no link. The page "Insights" keeps the sentences it has today for
  an empty page.
- A screen reader is told the whole graph as one sentence: the followers sentence of today, then the requests
  sentence of today with "14 from posts" and "6 from Available now" in it, and each day's "2 from posts"
  where there are any.

**The phone apps**: the same graph and the same list in both apps, with everything worked out by the server.
The line stays thin turned boxes, a bar becomes two boxes. A copy of the app from before this part keeps
working: it is still sent what it reads today (the two drawings' numbers and one line per post).

**Choices that are mine: the founder said "yes to all" (F22)**

- A. No switches. The founder's idea was two switches, "Followers" and "Posts", both on every time, "to see
  the graph more clearly". With the bars lowered nothing covers anything, and the post dots are gone, so there
  is nothing left to switch off. Astra, asked without knowing my view, said the same. One use they would still have: with "Followers" off the bars could use the whole height.
- B. "Most requests" is the order she sees first, not "Newest".
- C. Under each post on "Insights": its title and day first, as today, then the requests in bold, then the
  views, quieter. (My sketch for the founder had the bold requests line above the title. A list of posts reads
  more easily with each post's title first.)
- F. On Home only the posts that brought requests, three at most. ("All posts" under them was in the list the
  founder said yes to; Astra's second read found it a second link to the same page as "Insights", and it is
  left out. Told to the founder.) (Before the graph went to
  Home this choice was "5 posts and Show all" on the page "Insights"; that page now keeps its list of up to 30.)
- D. The post dots are taken away.
- E. The warm part is the lower part of a bar, so the "from posts" parts of all days stand on one line and
  can be compared.

**How it would be built**

- Database: two small tables in one migration that only adds: host, day and a number (`post_request_days`),
  and her price changes (below). Both are deleted in the step that closes her account and again in the wipe.
- `src/lib/posts/result-request.ts`: add one to the day's number when a post got the request, in the same
  small step, which may fail without touching the request. `src/lib/retention.ts`: the 35 days.
- `src/lib/posts/result-rules.ts` and `results.ts`: a chart day gets `fromPosts` (never above `requests`);
  the bar's two heights; the two orders of the list; the two lines of a post. Tests for each.
- The box for writing a post is Home's own and only moves within Home (website and apps).
- Home, website (`src/app/page.tsx`) and apps (`mobile/src/app/(tabs)/index.tsx`): the new order; how the
  graph's part gets its numbers is in "Changed after Astra's second read", points 3 and 4. The lines that
  leave the top ("Share your link", "134 followers", "Insights") and the second "Share your link" in an empty
  calendar week.
- Her price: one small table (host, moment, old price, new price, the length the words are said for), written
  in the two places that change her price (`src/lib/profiles/profiles.ts`: her own save, website and apps, and
  the founder's lower highest price); the 35 days in `src/lib/retention.ts`.
- Requests without members' bookings: a rule of the graph's own next to `sentToHost`
  (`src/lib/people/contacts.ts`), used in `src/lib/posts/results.ts` and `src/lib/visits/line.ts`; the call to
  `countRequestInStep` and its import leave `src/lib/membership/book.ts`.
- Website: one drawing in place of `followers-graph.tsx` and `results-chart.tsx` on
  `src/app/host/insights/page.tsx` (plain inline SVG, no library), the row of two choices as two links
  (`?order=newest`), no script.
- Apps: `src/lib/app-door/insights.ts` and its type send the new numbers and both orders next to what they
  send today; `mobile/src/hosting/` gets one drawing in place of two; the screen gets the row of two choices.
- Words in `src/lib/posts/words.ts`. The Privacy Policy draft of 22 December 2026, section 2.2, gets the
  sentence about the number per day, and `docs/for-the-lawyer.md` a question on it, in the same change.
- Checks: the rules' tests; `scripts/post-results-check.ts` and `scripts/app-posts-check.ts` on a private
  database (a request within 30 minutes colours its day, one after 31 minutes does not, the 5 followers, the
  switch, the clean-up, the two orders, nobody named); pictures of the website and both phones for the founder
  before merging.
- The older checks of Home will fall behind and are run and brought up to date with it: `git grep` the check
  scripts for Home's marks (`data-host-shortcuts`, `data-follower-count`, `data-insights`, `data-home-write`,
  "Share your link") before the pull request (`scripts/home-check.ts`, `scripts/app-home-check.ts`,
  `scripts/hosting-browser-check.ts`, `scripts/visits-check.ts` among them).
- Three pull requests, each complete by itself (second read, point 12).

**Not in this part, and why**

- The two switches (choice A).
- A line drawn across the bars, the requests graph above the followers graph, marks for posts on the
  followers line: the founder saw each as a sketch and did not want it.
- A row "Posts" with a number under each day she posted: sketched; overtaken by F13 (the days she posted are
  not what she needs, the posts that brought requests are).
- Astra's further ideas of 22 December 2026, each a piece of its own if the founder wants it: touching a day
  to read its numbers together, faint lines at the weeks, a least
  height for the followers line's scale.
- Sentences such as "You get 3 times more requests when you post": a few lucky days would make an impressive
  and unreliable claim.

**Where it lives: on her Home page (the founder, 22 December 2026)**

- F18. The founder expected the graph on her Home page itself: "maybe this is better to have the graph and the
  insight to be on her Home page because everything would be in one place." And the order on Home: "what needs
  her today goes on top right? her immediate calls, her call requests so she can manage her call requests, her
  calendar, and people she hasn't seen lately so she can message them, then the analytics/insights so she can
  see the number of followers and its correlation with the number of requests, and share her one-pager link,
  then if any posts made a difference, and then she could post."
- Astra was asked twice without knowing my view. First it advised keeping the graph on "Insights" (Home is
  long; the graph has no deadline; she may read the feed as a customer). Asked to judge the founder's order on
  its merits, it agreed with it ("the founder's order makes sense") and proposed the changes below. Its own
  first worry stays true: if the graph were behind a link, she might never see it.
- **Her Home on a phone, from the top** (the founder's order with Astra's changes; shown to the founder as a
  picture on 22 December 2026; the founder's yes: F22):
  1. The greeting and "Available now"; an urgent notice about her account; the call that is about to start.
     Nothing stands above it any more.
  2. "Requests for you"; what is pressing as a customer (a host who is available now, her own reminders).
  3. Her upcoming calls and the requests she sent.
  4. "3 people are waiting for a time", then her calendar. (Since 24 December 2026 the line stands right under
     "Requests for you", above her upcoming calls: see "Her Home, in the founder's order" below.)
  5. "Haven't called lately".
  6. Her member time, when she has some.
  7. "Last 28 days": the graph, a change of her price if there was one, "134 followers · 10 more than 28 days
     ago" (the words open her list of followers), "25 requests · 14 from posts · 6 from Available now", then
     "Share your link".
  8. At most three posts that brought requests, then the box "What's new, Maya?".
  9. The hosts she follows, suggested hosts.
  10. "New from your hosts", always last.
- What moves: "Share your link" leaves the top of Home and has this one place (also not a second time inside
  an empty calendar week); the line "134 followers" at the top is gone (the words under the graph take its
  place); "3 people are waiting for a time" moves down to stand right above her calendar (since 24 December 2026:
  right under "Requests for you") and opens her available
  hours as today (it stays when there is no calendar to draw); the link "Insights" stands at the right of
  "Last 28 days"; the box for writing a post moves up from above the feed.
- A new host with no call, no follower and no request sees "Share your link" and the box for writing a post,
  and nothing else of this: no empty graph, and no "Nobody follows you yet." (that sentence was mine).
- Someone who is only a customer (no host profile) sees none of it.
- On a wide screen the graph, "Share your link", the three posts and the box stay together in the wide left
  column, under the calendar and "Haven't called lately"; the right column keeps the hosts she follows.
- The page "Insights" stays (its address and the apps' screen, which older copies of the app open): the same
  graph, and the full list of her posts with "Most requests" and "Newest".
- Home does not wait for the graph's numbers. Until they are there, "Share your link" and the box stand
  without the graph. In the apps they are asked for when Home comes to the front, not with Home's reading
  every minute.

**A change of her price (F20)**

- She has one price, per 15 minutes, on her profile; the prices of her lengths are worked out from it, so she
  cannot change one of three. Only the price of now is kept today (a lowering by the founder is also noted in
  the admin record). Each request keeps the price it was made
  at, but that cannot say on which day she changed it.
- Kept from now on, each time her price really changes (also when the founder lowers her highest price under
  the one she has): the moment, the old price, the new price, and the length the words are said for (the
  length a customer sees chosen first on her page, the one nearest to 30 minutes). Deleted after 35 days and
  with her account. Hers alone: nothing about a customer. Changes from before this is online are not shown.
- Drawn (Astra's proposal, shown to the founder as a picture; the founder's yes: F22): a small diamond
  under the day, in a narrow room of its own above the dates, and under the graph one line that is always
  there to read: "Dec 5 · $50.00 → $60.00 for 30 minutes". Nothing to press. Two changes: two diamonds and two
  lines, the earlier first; more than two: the last two. No change: nothing, and no room kept for it. No
  graph (neither a line nor bars): no price mark either.
- Not the dotted line: on a phone a day is about 10 points wide, too narrow to press, and the line cuts
  through the drawing. Not the two prices written at the top of the graph (my idea): no room when the change
  was yesterday or 27 days ago.
- Nothing says what the change did to her requests.

**What a request is here (F19)**

- In the graph, in "25 requests" and in "from posts": a request that was sent to her, and not a member's
  booking. `sentToHost` stays for "has this person asked this host"; the graph gets its own rule.
- The founder's yes to G (F22); H follows from it and is mine: (G) a member's booking no longer counts for a post either, from the day
  this is online (the numbers a post already has stay), so that "request" means one thing on the page; (H) the
  requests beside the visits to her page (still switched off) follow the same rule.

**Changed after Astra's read of this plan (GPT-6.3 Astra, high, 22 December 2026): "ready with changes", twelve
points, all taken.** It agreed with choices A to F and with a number per day over a mark on the request.

1. The day's number is kept with the time zone it was counted in, and only numbers counted in her zone of now
   are shown. (Ben asks from a post at 11:30 PM, Nina by search at noon; Maya moves her clock three hours:
   Ben's request is on the next day now, and without this Nina's bar would be coloured.) After a change of
   zone the warm part is missing for a while. "14 from posts" is the sum of what the bars show.
2. Closing her account deletes these numbers in the closing step itself, both kinds of closing, and the wipe
   does it once more: her account's row stays, so nothing is deleted by itself. One row per host and day; the
   clean-up's cut is by the calendar, tested on both sides of the 35 days.
3. The colours tell a host something she could not see before: Ben was the only one to ask on Monday; on
   Friday she can still see that Monday's request came from a post, even if the post is gone. The 5 followers
   do not prevent it. The Privacy Policy draft (sections 2.2, 4.1 and 7) says so in the same change, as a new
   version if the draft of 22 December has been shown to anyone, and the lawyer is asked (section 110).
4. "Most requests" reads the numbers of all her posts that can be seen (at most 100 text posts and her 15
   kept videos) and orders them before the cut to 30; a post belongs to it by the day it went up within the
   graph's 28 days. It can only name the best post that can still be seen: a video that is no longer among her
   15 is not found. (A host keeps at most 3 text posts of any 24 hours, so "five posts a day" is three text
   posts and her videos.)
5. (No longer needed in its first form: the box for writing stands on Home only, and Home's own behaviour
   after posting stays.) Who has the box is what her home page asks (`writeLineOnHome`): text
   posts switched on, her page approved and not hidden, her account active, ID passed, posting not held. The
   5 followers and the counting's switch have nothing to do with writing.
6. The day's number goes up only when a post's own number really went up (a press just before the post's 7th
   day and a request just after it colours nothing), in the same small step, before the wait is set back. If
   either count fails, both are undone and the request goes on; its bar is green.
7. One decision on the server (5 followers, the switch) for everything new: the colours, the total, the
   spoken sentence, the order by requests, the split lines. With four followers the answer holds none of it,
   not only the drawing. Tested on the answer itself.
8. The apps' reader takes every new field as optional and still takes a server from before this part; that
   server's answer is drawn as today. The old fields stay in the answer for older copies of the app.
9. A bar's height is worked out once for the whole bar and then shared between the two colours, each colour
   that has a request getting at least one pixel. The numbers over the bars and the line's own numbers each
   get room of their own. Looked at with large counts side by side, long follower numbers and large text.
10. The line is left out only when all 28 days are zero: a host who lost her last follower yesterday sees it
    fall. A hidden page has no "Share your link" in the empty state either. The spoken sentence is written
    anew for the one graph: nothing about parts that are not there, nothing about the dots.
11. The checks that will fall behind are named: `src/lib/retention.test.ts` (it counts the clean-up's steps),
    `src/legal/registry.test.ts`, the large-list case in `scripts/post-results-check.ts` (the winner must be
    past the 30th), `scripts/app-posts-check.ts` (the older app's fields), and `scripts/member-calls-check.ts`
    for a request across midnight.
12. Not "the least her posts brought": Ben may have meant to book anyway and only used the post to reach her
    page. The plan's words are "the requests counted for a post under the 30 minutes". The words on the screen
    stay the founder's.

**Changed after Astra's second read (GPT-6.3 Astra, high, 22 December 2026), of the three additions (Home, the
price, members): "ready with changes", thirteen points, all taken.** It said yes to G and H.

1. A closed account gets no price history. (Maya closes her account; later the founder takes away her special
   highest price and her price falls from $2,000 to $1,000, which the code allows.) No change is written for a
   closed account; her own save checks the account first, in the order `setTopPrice` uses; the history is
   deleted in both kinds of closing and in the wipe; the wipe's own change to zero is no change.
2. Who gets the part is decided by "she has a host profile", not by today's condition for the link "Insights".
   (Ben asks Maya, she declines, nobody follows her and she never posted: her graph has one request, today's
   condition says no.) The website has `ownProfile`, the apps `me.host`. A customer without a host profile:
   nothing. A hidden or not approved host: her numbers, but no "Share your link", no posts, no box. A paused
   account: her numbers and her link as today, no posts and no box. A closed account opens neither page.
3. Website: the graph's part is a part of the page that may arrive after the rest (an async Server Component
   in its own `Suspense`, as this Next.js version's guide describes), reading with the signed-in host, her
   zone and Home's time; the two readings that decide the link "Insights" today move into it. While it is not
   there, and if it fails, "Share your link" and the box stand and Home works. Home's regular refresh reads
   the graph again; that is accepted. "Not every minute" is a promise for the apps only.
4. Apps: `hosting/insights` is asked once when Home comes into view for the signed-in host, again when the
   app comes back to the front on Home, and on a pull down. Its own effect, not tied to Home's answer, the
   calendar's day, the minute or the feed. (Maya is writing a post when the minute passes: nothing is asked
   again and her box does not move.) Before Home's first answer everything is as plan 119 has it. When the
   reading fails, the last graph of the same person stays, with no notice (mine: nothing extra to read), or
   none is shown if none came. A refused sign-in clears it. A late answer for an earlier reading or another
   account is thrown away. Nothing of it goes into the kept feed. The box and the feed keep their places.
5. One link is enough: "Insights". "All posts" is left out. The link is also there when she has only posts or
   visits to read and no graph (Mia has visits and nothing else, and has the link today). Her list of
   followers is reached through the followers sentence.
6. "3 people are waiting for a time" stands before the calendar's own condition, so it shows when there is no
   calendar yet (three people marked hours before her first call). An empty week of someone with a public
   link reads only "Nothing booked this week"; a customer keeps "Find a host".
7. The price words: the lengths are read in the step that saves the price (`readLengths`, `firstLength`),
   30 minutes when she has none, the shorter on a tie; no calendar is made for it. Each amount is said by
   `lengthPrice` and the length by `lengthWords` (`src/lib/profiles/host-page-words.ts`), the customer's own
   words and rounding. A change from or to a price of zero is not shown (mine: never "free"). Up at 9 AM and
   back at noon: both changes are kept and both lines shown, the two diamonds side by side under that day.
   The last two changes inside the 28 days, the earlier first. The day is by her zone of now (UTC without
   one); after a change of zone the diamond moves with its moment. Older than 35 days: the hourly clean-up.
8. G and H in the build: the counting call leaves the member's booking step (the booking keeps its
   `requestedAt`); the new rule is used for the graph and beside the visits. `sentToHost` stays everywhere
   else, also for "from new people": Ben, a member who booked with his membership time before, later asks at
   the ordinary price and is someone she knows already. Her customers' photos and notes do not change.
9. What counts, said exactly: a booking with `requestedAt` whose source is `customer` or `now`, whatever
   became of it. That covers a call paid afterwards, a kept or offered time, a proposed time he chose (Ben
   asks for Tuesday, Maya proposes Wednesday, Ben takes it: two, as today) and a booking from an invitation.
   Sending a proposal or an invitation adds nothing; moving a call adds nothing. Not counted: bookings with
   membership time, a card step never finished, the founder's test calls. A member asking at the ordinary
   price counts.
10. More checks that will fall behind: `scripts/home-browser-check.ts` (it presses the second "Share your
    link" of an empty week and compares two copies), `scripts/visits-check.ts` (a member's booking among four
    requests: three now; the Home links), `src/lib/share-link.test.ts` (it reads `page.tsx` itself and fails
    if the button moves to another file), `scripts/home-check.ts` and `scripts/hosting-browser-check.ts` (the
    hosting shortcuts stay: Available hours, Earnings, Hosting settings, Your page),
    `scripts/share-link-check.ts`. New cases: a member's booking after a press colours nothing
    (`scripts/member-calls-check.ts`); the price history with no calendar, a real change, a refused change,
    the special highest price taken away, a closed account (`scripts/top-price-check.ts`).
    `scripts/photo-check.ts` must pass unchanged.
11. Home's answer to the apps keeps every field it has (`hosting.insights`, `followers`, `shareUrl`, `visits`,
    `waiting`, `write`), so an older copy of the app keeps its links. The new graph, the two orders and the
    price marks (each with its day and its finished sentence) are optional additions to the Insights answer;
    the old drawings, dots, list and lines stay in it. `isHome` learns to check `waiting`.
12. Three pull requests, each complete: (1) both tables, both writers, G and H, closing, wipe, clean-up, the
    page "Insights" on the website with the one graph, and the answer older apps read; her price changes are
    kept from here on, so none is lost before the diamond exists; the website goes online before the helper.
    (2) Home on the website and the price marks on both website pages. (3) The apps, with the fallback for a
    server from before. An older app works at every step; its request numbers leave members out as soon as
    the server does.
13. Sentences of this section that no longer agreed were put right (above). At build time the Privacy Policy
    draft and the lawyer file say: bookings with membership time are not counted as requests there; what
    "new" means; the numbers a post had before stay; her price changes are kept for 35 days
    (`src/legal/registry.test.ts` checks the draft's words and version).

## Parts

1. **The chart and the page "Post results", website.** No tracking, no database change, no switch. The link on
   her home page. Pictures for the founder.
2. **Counting and the numbers per post, website.** One database change (four numbers on each post, one small
   table, one switch column), the signals, the lines under her posts and on the results page, the 5 followers
   rule, the clean-up, a check script on a private database, the Privacy Policy draft's sentence.
3. **The followers graph, website** (above), with the visits lines moved under it. No database change.
4. **Phone apps.** The page, both charts, the lines and the signals in both apps, walked on the iPhone
   simulator and the Android test phone. (It was part 3 until the followers graph came in between.)
5. **One graph on her Home page, and which post brought the requests** (above), in three pull requests. A
   plan until the founder's "go" of 22 December 2026; all three pieces are built (below).

6. **The line over the graph** (the founder, 23 December 2026): "9 hours 30 minutes talked · $897.75 earned ·
   12 members · $480.00 a month", with a small "i" that says what the numbers count. Website and phone apps,
   one pull request. No database change. Built (below).

Each part: build, Astra reads the code, fix, pull request, CodeRabbit, merge when green, real check again
after review edits.

## What part 6 built (23 December 2026): the line over the graph

The founder, 23 December 2026: "right above the insight graph, should we have one line of total talk time,
and total revenue (for the graph's time length, so I imagine the past 28 days) which includes the member
talked time converting into revenue?", then "Build it". No database change, no new tracking, no email.

**What a host sees.** Right under the heading "Last 28 days", over the graph, on her Home page, on "Insights",
and in both phone apps:

> **9 hours 30 minutes** talked · **$897.75** earned · **12** members · **$480.00** a month ⓘ

- **talked**: the time she and her customers were in her calls together, a member's call too, to the nearest
  minute. It is the time written down with each charge (`payments.frozen_together_seconds`), so a call counts on
  the day it was charged.
- **earned**: everything she received in these days after the fees, by the very rule of "All time: … earned"
  over her calendar (`src/lib/home/earned-all-time.ts`, now also `earnedOnDays`): calls, members' time that was
  used, members' unused time that ran out, tips, project money; money given back is taken off. A payment counts
  on the day it was charged, on her own clock, from the moment the graph's first day begins to the moment its
  last day ends (`dayBegins` in `src/lib/posts/result-rules.ts`: worked out with the very reading of days the
  bars use, not by the database's own time zone list, so a payment and a request of one moment are on one day).
- **12 members**: the memberships of hers that are running now (status "active"), as everywhere a person is
  called her member. A paused or ended one is not counted.
- **$480.00 a month**: what those members pay for a month, added up, BEFORE the fee (the founder: "if each
  member pays 100 a month, and there are 3 members, do 300"). Each member counts with their own time and price
  as her list of members says them (`own_minutes`, `own_price_per_15_cents`); where those are not written down,
  with the time and price of the month they are in.
- **The small "i"** at the end of the line (the founder: "maybe there should be a "i" with a circle at the end
  to click a pop-up to explain the earning clearly", then "yes"). A press opens a box headed "Last 28 days"
  with one short line for each part that is on the line, with HER numbers in it (the founder: "instead of a
  general definition, I think we can use this person's specific numbers"): "Talked: 9 hours 30 minutes in your
  calls, members' calls included." "Earned: $897.75 received in these 28 days, tips included, after fees." "A
  month: your 12 members pay $480.00 each month, before fees." On the website it is the browser's own dialog
  (Escape, the X, a press beside it); in the apps the phone's own box with "OK". "tips included" is said only
  while tips are switched on (in the apps: on for the apps; a tip is never named there otherwise).
- A part with nothing to say is left out: never "0 minutes talked", "$0.00 earned", "0 members" or "$0.00 a
  month". With no part there is no line and no "i".
- A host with a part to say and neither a follower nor a request in these days sees the heading and the line
  without a graph (Astra's point; before, she saw neither).
- In the phone apps her members are on the line, and in the box, only while memberships are switched on for
  the apps.
- **The followers sentence is shorter** (the founder, 23 December 2026: "we don't need the text "10 more than
  28 days ago" for number of followers"): it says "134 followers" and nothing else, on the website and in the
  apps. (F5 above is changed by this; the older sections below still quote the longer words as they were built.)

**The founder's decisions of 23 December 2026, in the founder's words or answered by the founder:**

- Members' bookings stay out of "requests" ("for requests, should we not include member's books? I am afraid
  that this would confuse the host"): a member books without asking her. The line says "talked" and "earned",
  so it covers every call.
- The wording of the line is the founder's own ("I like my wording"), chosen over Astra's ("$897.75 earned in
  total · 9 hours 30 minutes talked / Includes $480.00 from memberships · 12 members now") and mine ("$897.75
  earned · $480.00 from 12 members · 9 hours 30 minutes talked"). Astra and I both advised against a monthly
  amount on this line (it reads like promised income, it is not about the 28 days, and it invites adding it to
  "earned", in which most of it already is). The "i" is what keeps the two numbers apart.
- "a month" is the plain sum of what the members pay; "earned" includes tips (asked and confirmed).

**My choices (not asked of the founder):** "a month" counts active memberships only, each with the terms her
members list shows; the order of the box's lines is the line's own; one member reads "your member pays"; the
"i" is a small grey circle with a finger-wide button around it; the apps use the phone's own alert.

**Where it is.** `src/lib/home/earned-all-time.ts` (`earnedOnDays`), `src/lib/posts/results.ts` (`totals`,
`members`), `src/lib/posts/result-rules.ts` (`talkWords`), `src/lib/posts/words.ts` (`RESULT_WORDS`,
`totalsAbout`), `src/components/insights-graph.tsx` (`InsightsTotals`), `src/components/insights-about.tsx`,
`src/components/home-numbers.tsx`, `src/app/host/insights/page.tsx`, `src/lib/follows/graph-rules.ts`
(`followerLine`), `src/lib/app-door/insights.ts` and `types.ts` (`totals`, `about`),
`mobile/src/hosting/insights-graph.tsx`, `mobile/src/lib/insights-rules.ts`, `mobile/src/app/hosting/insights.tsx`.

**Checked.** Unit tests (website and apps). On a private database with the test website running:
`scripts/post-results-check.ts` (a call, a refund, the first and the last day on her clock, two other clocks, a
member's call, expired member time, a tip, a late cancellation, nothing at all, her members and their month),
`scripts/app-posts-check.ts` (the line, the "i", members with memberships on and off for the apps),
`scripts/home-check.ts`, `scripts/app-home-check.ts`. Looked at in a hidden Chrome at phone and computer width,
and walked on the iPhone simulator and the Android test phone, the "i" pressed on each.

## What part 5 built, piece 1 (22 December 2026): the counting, and the one graph on "Insights"

On the website only. The phone apps are sent what they were sent before, so a copy of the app from before
this piece works unchanged (its request numbers leave members' bookings out, as the server's now do).

- **Two new tables** (`drizzle/0148_post_request_days.sql`). `post_request_days`: one row per host and day
  (her account, the day on her clock, the time zone it was counted in, the number). `host_price_changes`: the
  moment, the old price, the new price and the call length the words will be said for.
- **The day's number** goes up in `countRequestInStep` (`src/lib/posts/result-request.ts`), only when a post
  of hers really got the request, in the same small step: if either count fails, both are undone and the
  request goes on. A row counted in another time zone than hers of now starts again at one.
- **Members' bookings are left out (G and H):** `bookAsMember` no longer counts for a post; the graph and the
  line beside the visits read `askedOfHost` (`src/lib/people/contacts.ts`): sent to her, source `customer` or
  `now`. `sentToHost` stays for everything else that used it.
- **Her price changes are kept** from both places that change her price (`src/lib/profiles/price-changes.ts`,
  called by `updateHostProfile` and `setTopPrice`): not for a closed account, not from or to zero, not when
  the price stays. `updateHostProfile` now holds her account's line before her profile's, the order
  `setTopPrice` already used. Nothing shows them yet (piece 2).
- **Deleted:** both tables' rows at closing (`closing.ts`), once more at the wipe (`wiping.ts`), and after 35
  days by the hourly round (`deleteOldRequestDays`, by the calendar; `deleteOldPriceChanges`, to the moment).
- **One decision** (`countedFor`: the founder's switch on, and 5 followers) for everything that comes from the
  counting. Without it `postResultsFor` hands out no "from posts", no order by requests and no lines.
- **"Insights"** (`src/app/host/insights/page.tsx`, `src/components/insights-graph.tsx`): one drawing in place
  of two. The followers line above, the bars under it in one frame, the lower part of a bar in the warm
  colour for the requests that came from a post. Under it "134 followers · 10 more than 28 days ago" and
  "25 requests ▪ 14 from posts · 6 from Available now" (a part with none is not there). The post dots are
  gone. Her posts: "Most requests" (the default while a post of the 28 days has a request) or "Newest"
  (`?order=newest`), two plain links; each post says its requests in bold and its views under them.
- **Words** in `src/lib/posts/words.ts`; rules with tests in `src/lib/posts/result-rules.ts` (`barParts`,
  `byMostRequests`, `resultParts`, `keptFromDay`, `keptSince`).
- **Legal:** the Privacy Policy draft of 22 December 2026 (sections 2.2, 4.1 and 7) was changed in place, since
  it is not online; `docs/for-the-lawyer.md`, section 110, questions 10 to 13.
- **Checked** on a private database with the test website running: `scripts/post-results-check.ts` (new
  section 12 and three cases in the older sections), `scripts/top-price-check.ts` (her price changes),
  `scripts/member-calls-check.ts` journey 1 (a booking with membership time counts for no post, no day and
  is no request on her graph), `scripts/visits-check.ts` (3 requests, not 4: the member's booking that became
  a call no longer counts), `scripts/app-posts-check.ts` (the apps' answer as before). And looked at in a
  hidden Chrome at phone and computer width: a host with everything, one with three followers and three
  requests (no "from posts", no row of two choices), one with nothing ("Nobody follows you yet.").

## What part 5 built, piece 2 (22 December 2026): her Home page, and the mark for a change of her price

**Changed on 29 December 2026 (the founder):** "Share my link" is no longer in this part. He did not like it after
the search box, and found the button alone in a box awkward. It stands at the top of her Home page now, beside her
page's address written out, as on her Hosting page (`data-home-share` in `src/app/page.tsx`). The part with her
numbers holds the graph and her best posts only, and is not drawn at all for a host who has neither
(`src/components/home-numbers.tsx`). The phone apps still have the button under her numbers: see "What is not
built" in `plans/176-two-steps-to-start.md`.

On the website only. The apps' Home answer keeps every field it had.

- **Her Home, in the founder's order.** At the top the line "Hosting" keeps its four ways (Available hours,
  Earnings, Hosting settings, Your page, now in one row). "134 followers", "Insights" and "Share your link"
  left the top. "3 people are waiting for an opening" stands right above her calendar, and also when there is
  no calendar yet. (The founder, 23 December 2026: the line stands above "Your requests", the requests she sent
  herself, because it is part of her hosting and those are not. With no such request it is right above her
  calendar as before. On the website and in both apps. The founder, 24 December 2026: the line stands right
  under "Requests for you", above "Upcoming calls": both are people who want a time with her, and the calls
  that are settled come after. With no request it stands where they would. On the website and in both apps.) After "Haven't called lately" and her member time comes the new part (`data-home-numbers`,
  `src/components/home-numbers.tsx`): "Last 28 days" with the link "Insights" at its right, the graph, a change
  of her price, "134 followers · 10 more than 28 days ago" (the words open her list of followers, on
  "Insights" too), "25 requests ▪ 14 from posts · 6 from Available now", "Share your link", and at most three
  of her posts that brought requests. Then the box "What's new, Maya?", moved up from above the feed.
- **Home does not wait for it.** The readings are started on the page and not awaited
  (`readHomeNumbers`); the graph and the posts are two pieces that arrive when the one reading is there
  (async Server Components in `Suspense`). "Share your link" stands between them from the first moment and
  stays the very same button; if the reading fails, it stands alone and the rest of Home works. The box
  for writing is outside, so a line she is typing never starts afresh. The two readings that decided the
  link "Insights" (a post people can see, lines about visits) moved into it; the visits are only asked about
  when neither a graph nor a post has brought the link.
- **Who sees what.** Everyone with a host profile gets the part. Neither a follower on any of the 28 days
  nor a request: no graph and no heading, only "Share your link"; the link "Insights" then stands alone, and
  only when that page has a post or visits to read. A page that is not open to everyone: her numbers, no
  button, no posts. A paused account: her numbers and her button, no posts, no box.
- **One "Share your link" on Home.** The empty calendar week of a host with a page to share reads only
  "Nothing booked this week"; anyone else keeps "Find a host" (`findHost` on `CallsCalendar`).
- **A change of her price** (`priceMarks`, `RESULT_WORDS.priceLine`; read in `postResultsFor`): a small dark
  diamond under its day, in a narrow room of its own above the dates, and one line under the graph, "Dec 5 ·
  $50.00 → $60.00 for 30 minutes", said by the same words as her page (`lengthPrice`, `lengthWords`). The last
  two of the 28 days, the earlier first; two on one day stand side by side. On Home and on "Insights". Not a
  matter of the 5 followers or the counting's switch: it is her own price.
- **A post's row** is one component for both pages (`src/components/post-result.tsx`).
- **Two numbers of two digits side by side** ("98" and "99") read as one on a phone: such a number over its
  bar is left out there, like one of three digits beside a day with requests (`crowdedNumber`). Seen in the
  pictures of a very busy host.
- **Checks.** New: section 14 of `scripts/home-check.ts` (a new host, a host with everything, the counting
  switched off, a hidden page, a paused account, only posts, someone who does not host; it reads the page as
  a browser has it once the part has arrived, `settled`), and in `scripts/home-browser-check.ts` that a real
  browser shows "Share your link" exactly once, under her calendar, and that it copies her address. Brought
  up to date: the empty week of a host in `scripts/home-browser-check.ts`, the row of links at the top in
  `scripts/hosting-browser-check.ts`, `src/lib/share-link.test.ts`. Passing unchanged:
  `scripts/share-link-check.ts`, `scripts/visits-check.ts`, `scripts/photo-check.ts`,
  `scripts/app-home-check.ts`. Looked at in a hidden Chrome at phone and computer width.

## What part 5 built, piece 3 (22 December 2026): the phone apps

- **One answer, more fields.** `/api/app/hosting/insights` keeps every field an older app reads and adds
  three: `graph` (the one graph: each day's followers, requests, the part counted for a post, whether its
  number is left out for room, how many price marks; the price lines; the three sentences; what a screen
  reader says), `orders` ("Most requests" when a post has one, and "Newest", each post in two lines) and
  `home` (whether Home shows the link "Insights", and at most three posts that brought requests; none for a
  paused account). Every word is the server's (`src/lib/app-door/insights.ts`).
- **The screen "Insights"** draws the one graph, "Share your link", the visits lines, the two orders and
  the posts in two lines. With a server from before this piece it draws what it drew before.
- **Home** in the website's order: the three links at the top are gone, "N people are waiting for an
  opening" stands right above her calendar (since 24 December 2026: right under "Requests for you", above
  "Upcoming calls"), and under everything of today comes the part with her numbers
  ("Last 28 days" with "Insights" beside it, the graph, the price line, the followers sentence that opens
  her followers, the requests line, "Share your link", up to three posts), then the box for writing a post.
  The empty week no longer carries a second "Share your link".
- **Home does not wait for it** (`mobile/src/home/use-numbers.ts`): the numbers are asked for on their own
  when Home comes into view, when the app returns to the front on Home, and on a pull down. Until the
  answer is there "Share your link" stands alone. An answer that fails leaves the last graph of the same
  person on screen with no notice; a refused sign-in clears it; a late answer for an earlier question is
  thrown away; nothing of it is kept on the phone. With an older server, or no answer at all, her button and
  the two old links ("5 followers", "Insights") stand there.
- **Checks:** `mobile/src/lib/insights-rules.test.ts` (the reader takes an older answer and refuses a
  half-new one; the bar's two parts; which of the three forms Home shows), `scripts/app-posts-check.ts`
  (the new fields with and without requests, a price change, a paused account, nobody named, the old
  fields unchanged), `scripts/app-sweep-check.ts` (every other answer is what it was). Walked on the iPhone
  simulator and the Android test phone: a host with everything, and a new host with nothing (she sees
  "Share your link" and the box for writing).

## Astra's read of the code of part 5, piece 3 (GPT-6.3 Astra, high, 23 December 2026)

"Ready with changes", twelve points. Taken:

- (1) After a reading that failed, her last graph stays, but her posts are not shown from that earlier
  answer (she may have hidden her page or been paused since).
- (2) A refused sign-in counts also when a newer question was already on its way, unless a newer one was
  answered in full (the home page's own rule).
- (3) "Try again" on Home asks for the numbers again too.
- (5) The small numbers inside the drawing keep their size when the phone's text is set large (their room is
  measured); the sentences under the graph say the same numbers at the phone's text size.
- (6) One price mark a day, also for a day with two changes, on the website and in the apps: a day's
  column has no room for two. Each change keeps its own line. (This replaces the smaller pair of piece 2.)
- (7) The two orders ("Most requests", "Newest") wrap onto a second line when the text is large.
- (8), (9), (10) The check `scripts/app-posts-check.ts`: its clean-up runs step by step also when a line
  throws; the bar and the price mark are looked for on their own dates; "nobody is named" is checked on the
  answers with requests and for a paused account, with the old line of the winning post and the first of
  "Newest".
- (11) A price change is read out once (in the graph's own sentence), not twice.

Not taken: (4) the box for writing can be pushed down by the graph arriving while she already types in the
first second on Home: nothing is lost, and the fix would be a scroll rule of its own. (12) The app's reader
checks the shape of the answer, not that its sentences agree with its numbers: the server is ours. From (5):
a line drawn through the first number for an unusual run of followers, as on the website.

## CodeRabbit's review of part 5, piece 3 (pull request 583, 23 December 2026)

Five points, all taken: her numbers go with the home screen when it is emptied by a refused sign-in on any
of its requests; after a refusal an answer still on its way no longer counts; a paused account's posts are
not shown on Home, whatever an earlier answer said; and the comment about the order of her posts says what
happens (it is "Most requests" each time the screen is opened afresh; coming back from her followers keeps
her choice). Piece 2 (pull request 580) was read by me: CodeRabbit was at its hourly limit.

## Astra's read of the code of part 5, piece 2 (GPT-6.3 Astra, high, 22 December 2026)

"Ready with changes", ten points. Taken:

- (2) Home still asked how many people follow her, though the website no longer shows it there: not asked
  any more (`followers: false` for the website; the apps keep it).
- (3) The button while the numbers were read and the button after were two buttons, so a menu opened in that
  moment closed. Now one button from the first moment, with the graph arriving over it and the posts under it.
- (4) The lines about visits were read for every host, and a failure there cost her the graph. Now read only
  when nothing else brings the link "Insights", and a failure costs the lone link only.
- (5) Two price marks on one day were wider than a day's column on a phone: a pair is drawn smaller.
- (6) A change too small to show ("$0.67 → $0.67 for 5 minutes") made a line with two equal amounts: such a
  change is no mark.
- (7) `settled` in `scripts/home-check.ts` put a later part in place without looking whether the page
  carries the instruction that does it: it now needs that instruction.
- (8) The check's requests could fall on two days around midnight: all three at one moment now.
- (9) The new checks leaned on two switches: they now read how the switches stand.
- (10) No check looked at where the box for writing stands: the Home check does now (right after her
  numbers). And tried for real in a hidden Chrome: a draft typed into the box, and the button, are the same
  after the page refreshed itself twice.

Not taken: (1) the page's own refresh every minute waits for the numbers again before it shows anything
new. Accepted in the plan (point 3 of Astra's first read: "Home's regular refresh reads the graph again"), the
readings are a handful of short questions, and Home waited for two of them before this piece too.

## CodeRabbit's review of part 5, piece 1 (pull request 575, 22 December 2026)

Four points, all "minor". Taken: if the one reading of the requests counted for posts fails, the graph is
drawn without that part, and everything else (and everything an older app reads) stays; the check of member
calls removes its test post also after a run that stopped half-way. Not taken: (a) "the new rows survive
if the website is put back to an older version while the database keeps the new tables": true of every
new table, and a matter of how a version is taken back, not of this code; (b) a check that could fail if
midnight in Los Angeles passes in the few thousandths of a second between two of its lines.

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

## Astra's read of the code of part 6 (GPT-6.3 Astra, high, 23 December 2026)

Asked twice. First for its own view of the members part (it advised "Includes $480.00 from memberships · 12
members now" and a monthly amount on her list of members instead; the founder chose the founder's own wording),
where it also found two defects, both fixed: a host with earnings and neither a follower nor a request saw no
line, and the day window had no end. Then it read the code: "not ready", nine points.

Taken:

- The day window was cut by the database's time zone list while the graph's days are worked out by the
  server's: now both ends are moments worked out with the graph's own reading of days (`dayBegins`).
- The "i" brought its box into a paragraph, which a browser closes early (the page then differs from what the
  server sent): the line is no paragraph any more.
- The "i" was cut to the height of the line by the line's own clipping, so it was hard to press: the line is
  now cut at the sides only.
- "tips included" was said in the apps also while tips are off for them, where a tip is never named: said only
  while tips are on (website: the tip switch; apps: both switches).
- In the apps, with the line alone, the lines of a price change were shown with nothing to read them out:
  they are shown with the graph only, as on the website.
- Two checks: the payment that is only held now carries a day, a share and a time, so only its state keeps it
  out; the pretended member is removed before the switches are put back.

Not taken, and why:

- "An app from before this change rejects the whole answer when the line is sent with nothing to draw." Such an
  app exists only as a test build of 23 December 2026: part 5, piece 3 is not online and no app with it has
  been given out. Before any app build is given out, this is the answer it reads.
- "An active membership with neither own terms nor a month is counted as a member and adds nothing to the
  month." No path writes such a row (a membership becomes active with its first month); the count stays the
  one every other screen uses.

## CodeRabbit and part 6 (pull request 589, 23 December 2026)

CodeRabbit was at its hourly limit and read nothing. I read the whole change myself instead: two notes in the
code still described the day window as the database's own (corrected); nothing else.

## What part 7 built (23 December 2026): "Your customers"

The founder, 23 December 2026: "maybe insights page can include customers she had the most talk time,
customers that paid her the most, etc. useful information like that?", then "maybe all customers just sorted
those ways?", "of course with the most earned or most talked there should be the dollar amount and talk time
next to it", and "Build it, 28 days". No database change, no new tracking, no email.

**What a host sees.** On "Insights", under "Share your link" and over her posts, on the website and in both
phone apps:

> **Your customers**
> **Most earned** · Most time talked
> Ana Ruiz · Member
> **$283.50** earned · **2 hours** talked · 6 calls
> Ben Carter
> **$189.00** earned · **3 hours 40 minutes** talked · 4 calls
> Show all 23

- **Who is listed**: everyone whose payments brought her money, or time in a call, in the graph's 28 days. It
  is the line over the graph taken apart by person (`earnedByCustomer` in `src/lib/home/earned-all-time.ts`,
  the very rule and the very two moments of `earnedOnDays`), so the rows add up to "$897.75 earned" and to the
  time talked there. Read by `insightsCustomersFor` in `src/lib/posts/customers.ts`.
- **$283.50 earned**: her share after the fees of everything that person paid in these days (calls, a
  member's time that was used or ran out, a tip, project money); money given back is taken off.
- **2 hours talked · 6 calls**: the time the two were in her calls together, and in how many calls, as each
  charge wrote it down. A late cancelling that was charged is money and no call.
- **Nothing is said with nothing to say**: never "$0.00 earned", "0 minutes talked" or "0 calls". Someone
  with neither money nor time is not listed, and with nobody to list there is no heading at all.
- **Two orders** (the founder): "Most earned" and "Most time talked". Between two people who are level the
  other number decides, then the name.

**My choices, not the founder's** (each can be changed in one place):

- The page opens with "Most earned" every time, as her posts open with "Most requests". With one customer
  there is nothing to choose and the two words are left out.
- The first 5 stand there, then "Show all 23" (`RESULTS.customersShown`).
- A name can be pressed where there is a page about that person (plan 164: someone she talked with as their
  host in a booked call); otherwise it is plain text. In the apps it opens "People you have talked to" at
  that person.
- "Member" stands beside someone who is her member now. In the apps only while the apps show memberships.
- Someone with a block between the two, in either direction, or with a closed account is not listed, by the
  rule of "People you have talked to" (`openAndUnblocked`). The line over the graph still counts their money.
- In the apps a name that reads like an email address is "A customer", by the apps' one rule for names.
- The list is read beside the rest of the page: if it cannot be read, the page shows everything else.

**Where it is checked.** `scripts/post-results-check.ts` (one customer equals the line; money without a call;
two customers in both orders; the rows add up, on three clocks; a page only after a booked call both joined;
a block from either side; a closed account), `scripts/app-posts-check.ts` (the apps' answer, "Member" with
memberships on and off for the apps, no account id anywhere, the mark that opens his screen), and the unit
tests beside `result-rules.ts`, `words.ts` and `mobile/src/lib/insights-rules.ts`.

## Astra's read of the code of part 7 (GPT-6.3 Astra, high, 23 December 2026): "ready with changes", nine points

Taken (six):

- **The keyboard lost its place** on the website: the pressed word of the choice turned into plain text, and
  "Show all" vanished under the finger. Both words are now buttons that stay (`aria-pressed`), and after "Show
  all" the place moves to the first row that came. Tried in a real browser.
- **Two customers with one name and the same numbers** could change places between two openings (the
  database's order). `customerOrder` now ends with the account's id.
- **A paid call of under half a minute** lost its "1 call" because the time is not said. It now reads
  "$5.41 earned · 1 call".
- **In the apps "Show all" was announced as a link**; it is a button now.
- **Three checks that could not fail**: a call with a second payment for added time must still be one call;
  the block and closed-account checks now name who must remain; the scan for account ids also runs on the
  answer that holds the mark for a person's screen.

Not taken (three), and why:

- A block or a closing that lands in the few thousandths of a second between the look at who may be shown and
  the reading of the names. The same page opened a moment earlier would have shown that person rightly; the
  next opening leaves them out. Guarding it needs one database transaction around the whole reading.
- The list and the line over the graph are read side by side, so a charge or refund between the two readings
  can make them differ by that one payment until the page is opened again. As with every two numbers on a page.
- (Part of the first point above.) Nothing is announced aloud when the order changes: the pressed button says
  its state, as the two orders of her posts do.

## CodeRabbit and part 7 (pull request 593, 23 December 2026)

CodeRabbit answered "Review limit reached" and read nothing. I read the whole change myself once more, line by
line, after Astra's points were in: nothing further to change.

## Part 7, afterwards (23 December 2026): pictures, and "People you talked with"

The founder, looking at the list: "should we include the picture of each customer? also "customers" feels too
transitional right? better word than that? something like "people I have talked with"?", then "Build both".

- **The heading is "People you talked with"**, not "Your customers". ("You", as the page speaks to her
  everywhere; "talked" without "have", so it does not read as her all-time list "People you have talked to".)
  Where this plan says "Your customers" above, it is this list. Someone she earned from without talking (a
  late cancelling that was charged, a tip) still stands in it.
- **A small round picture** at the left of each row, on the website and in both apps: the picture she is
  already handed for that person on "People you have talked to", by the very same two readings
  (`photosForHost`: a customer who asked her or follows her; `openPhotosOf`: a host whose page is open). With
  none, the first letter of the name (the apps: the initials), as there. Nobody's picture is shown that she
  could not see before.
- No Astra and no CodeRabbit for this: a change of words and of what is drawn, with the rule for a picture
  taken as it is. `scripts/post-results-check.ts` checks who comes with a picture and who does not.
- Not built: no picture in the line over the graph or on Home; the older sections of this plan were
  not reworded and keep the first name of the list.

## Part 7, afterwards (23 December 2026): the two choices as one bar

The founder, on the two words "Most earned" / "Most time talked": "this is not the best UI. they look like
links", then "one button with two words with a divider | and each time you select one the other one is grey".

- **One rounded bar with both words and a thin line between them.** The chosen word stands strong on the
  page's own colour; the other is grey on grey. Kept small (32 high, smaller words): the founder found the
  first try, 44 high, "a bit too big". Website: `src/components/two-word-bar.ts`; apps: `TwoWords`
  in `mobile/src/app/hosting/insights.tsx`.
- **Used twice on "Insights"**: "Most earned | Most time talked" and, for her posts, "Most requests | Newest"
  (my choice: the two stood on one page in the same link look).
- Not changed: "Show all 8" stays a plain underlined word, and "Calendar | List" on her Home page keeps its two
  separate buttons. No Astra and no CodeRabbit: a change of looks only.

## 30 days in place of 28 (24 December 2026)

The founder: "for the graph, instead of last 28 days, how about last 30 days? reason being usually people think of
things in 30 days/ a month time frame and 28 days seem odd", then "investigate and do what you think is the best".

- **Everywhere this plan says "28 days", it is 30 days since this change**: the graph on her Home and on
  "Insights" ("Last 30 days"), the followers line, the requests, "talked" and "earned" over the graph, "People
  you talked with", "Most requests", and the price marks. It is one setting, `RESULTS.chartDays`; website and
  apps read their titles and days from it.
- **What 28 had for it:** exactly four weeks, so two periods side by side hold the same weekdays. Nothing
  compares two periods any more ("10 more than 28 days ago" was dropped on 23 December), so nothing is lost.
- **How long the daily numbers are kept stays 35 days** (my choice). That covers the 30 days with five days to
  spare, where it was a week. So nothing is kept longer than before, and the Privacy Policy's "deleted after 35
  days" stays true.
- **The Privacy Policy** named the 28 days in three places of section 4.1. The newest draft (2026-12-25) now says
  30, corrected in place (my choice, after Astra's read of the code). That draft had never been online (the live
  site ends at the draft of 21 December), so nobody had been shown it, and the rule "a version that has been shown
  to people is never edited" holds. **Not done, and why:** a new version dated 26 December. A version whose day
  has not come is announced by email to every account ("Our Privacy Policy will change"), and nobody asked for
  that email. The drafts of 22 to 24 December, never online either, still say 28, as they were written.
- **Not changed:** 7 days of counting per post (R10), the 30 minutes of a press note, the lines about visits
  ("Last 7 days").

## What is not built, and why (kept up to date)

- **Part 7, left out on purpose:** no other length than the graph's 28 days (the founder: "28 days"); no
  search or pages in the list (it is short: a host's customers of four weeks); no
  split of a person's money into calls, membership, tips and projects; no "new" mark for a first-time
  customer; nothing compares a person's 28 days with the 28 before; no button to message from the row (the
  person's page has it). Someone who only gave to her project, or only tipped, stands in the list as a
  customer with money and no call. An app from before part 7 shows no list.

- **Part 6, left out on purpose:** no split of "earned" into calls, members, tips and projects (one sum, as "All
  time"); no monthly amount on her list of members (Astra's idea: "12 members · about $480.00 a month" there);
  "a month" is not lowered by the fee, by a member who has cancelled and whose paid month still runs, or by a
  renewal that is still being tried: it is what the members she has now pay for a month. Money taken back
  after a lost bank dispute is not taken off "earned" (as in "All time"). For a member's month paid in the
  host's own name, the money counts on the day the member paid. A call that is not charged yet counts for
  neither number. Nothing compares these 28 days with the 28 before.

- **A copy of the app from before part 4** sends no signals and has no "Insights": its views are not counted,
  and it still shows the lines about visits on its home screen.
- **An app from before part 5, piece 3** draws its two charts as before, with the post dots, lists her posts
  newest first, keeps its Home in the old order and shows no price mark. The server still sends it every
  field it reads.
- **Part 5, piece 3, left out on purpose:** the graph on Home is not kept on the phone between two openings
  of the app (the plan: nothing of it in the kept feed), so right after opening, "Share your link" stands
  alone for a moment. The visits' own "is there something to read" is not asked for Home in the apps beyond
  what the server's one answer says. Nothing to press on a bar or a price mark.
- **Part 5, piece 2, left out on purpose:** nothing to press on a price mark (the line under the graph says
  it); no sentence about what a price change did to her requests; no second way to her list of followers on
  Home (the followers sentence is the way); the lines about visits stay on "Insights" only.
- **Part 5, piece 1, left out on purpose:** the lines about visits stay on "Insights" as they were (they move
  to nowhere: the plan puts no visits on Home). A booking with membership time that was counted for a post
  before this piece stays in that post's number: nothing says which of a post's requests it was. No button
  to choose the order with a script: two plain links. No limit on how many days of numbers a host's time
  zone change hides: they come back by themselves as new days are counted.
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

## Astra's read of the code of part 5, piece 1 (GPT-6.3 Astra, high, 22 December 2026): "ready with changes", eleven points

Taken:

1. **A request from a post that arrives while the page is being made** could colour an ordinary request of the
   same day (the requests were read before the day's number). Astra proposed one reading step that sees a
   single moment; taken more simply: the day's numbers are read first, the requests after. A request that
   arrives in between is then drawn as an ordinary one until the next look, never the other way round.
2. **Her own save for a closed account is refused** ("Your account cannot do this at the moment."), not only
   left without a history: a save on its way while her account was closed would otherwise leave another price
   behind. The founder's lowering of a closed account's highest price stays as it was.
3. **"6 from Available now" and "Most requests" are of the graph's own 28 days**, not "from the first day on":
   a page asked for a moment before midnight no longer counts tomorrow's.
5. **Three-digit numbers over neighbouring bars** ran into each other on a phone. Such a number is left out
   on a narrow screen (the bar, the total and the spoken sentence still say it). Looking at it also showed two
   flaws of my own: a number broke digit by digit, and the line of words could begin with a dot; both put right.
6. **The check script** now also makes the day's number fail after the post's count went through, and holds
   the day's line: both counts are undone, the request is sent.
7. **The Privacy Policy draft**: "new" is said as it is ("never sent that host a request or booked a call
   with them before"), and the 35 days are promised for the note kept for her graph only (a price the founder
   lowered also stays in the founder's own record).
8. **No heading "Last 28 days"** over "Nobody follows you yet." when there is neither a line nor a bar.
9. **Never "0 requests" under the pointer**: a day without a request says its followers, or nothing.
10. **The check of the cap** asks for both things (each day capped, and the sum beside the total equal to the
    bars), where it had accepted either.
11. **The member check** switches the counting on for its booking and puts it back.

Not taken:

4. **A change of her call lengths in another tab at the very moment she changes her price** can keep the
   earlier first length in the words ("for 30 minutes" where 60 was saved a moment before). The fix would put
   a new lock into saving her calendar; the worst outcome is one line of words about one change, gone in 35
   days. Left as it is.
7. (in part) **"Requests with membership time counted before stay in a post's number"**: nothing of the
   counting has been online yet, so no such numbers exist. The lawyer file says it; the policy does not.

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
