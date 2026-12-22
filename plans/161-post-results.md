# Plan 161: post results (which of her posts bring requests)

**A plan only. Nothing is built.** Written 21 December 2026 from the code on `main` after pull request 559.
The founder asked for the plan ("do plan flow") after talking the idea through the same day. Astra was asked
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
 11 requests · 4 from posts

 How I started my bakery · Dec 12
 320 views · 32 opened your page (10%) · 3 requests

 What I would do differently · Dec 8
 410 views · 21 opened your page (5%) · 1 request
```

One line on her home page, under "Copy your link" ("Share your link" in the apps), opens it:
"Post results: 840 views · 63 opened your page · 4 requests".

## The rules (R1 to R9 are the founder's, the rest are marked)

- **R1. A view** is a post that was on someone's screen in the home feed: at least half of it, for one second.
  It counts views, not people: Ben opening his feed on Monday and again on Tuesday is two views. (The founder
  agreed to "views, not people"; half and one second are Astra's.)
- **R2. "Opened your page"** is a press on her name on that post in the feed, which leads to her page. Playing
  the video is not a press. The share beside it is this number out of the views.
- **R3. A request counts for a post** when the person pressed her name on that post and then sent her a
  request for a call within 30 minutes. If he pressed two of her posts, the last one he pressed gets it. One
  request never counts for two posts.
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
  requests she already sees.
- **R9. Only she sees her numbers.** Not followers, not other hosts. Nothing changes on a post for anyone else,
  and posts stay free of prices and call words.
- R10 (mine). **Counting for a post stops 7 days after it went up on Creator Blvd.** Posts are seen in their
  first days; this way an old post does not look better only because it has had more time, and one small line
  of numbers per post is all that is kept.
- R11 (mine). **Her own views and presses do not count.** Views of a suggested post (shown to someone who does
  not follow her) do count: a request from there is as good as any.
- R12 (mine). **The same person pressing the same post again within the 30 minutes counts once.**
- R13 (mine). **No line under a post that has no view yet.** No "0 views".
- R14 (mine). **Both kinds of post**: her videos (plan 103) and her text posts (plan 144, switched off today).

## What is kept, and what is not

- **Per post, three numbers**: views, opened your page, requests. No days, no names. Deleted with the post.
- **A short note of the last press**: "Ben, Maya, post B, 6:02 PM". One per person and host; a new press
  replaces it. It is deleted when his request uses it, and otherwise by the helper's clean-up once it is older
  than 30 minutes. This is the one place where a person and a post stand together, and only for that long.
- **Nothing else.** No list of who saw what, no cookie, no outside tool, nothing on the request itself that
  names a post. The chart is drawn from what is already there: when she posted and when requests were sent.

Still, one thing shows through and is named for the lawyer: a request always shows Maya who sent it. When a
post goes from "2 requests" to "3 requests" as Ben's request arrives, she can tell he came from that post.

## The founder's choices (each with what I would do)

- **A. Switched off at first.** The numbers per post are new tracking of signed-in people, like the visit
  count of plan 72, which waits for the lawyer. I would give the founder a switch "Count post results", born
  off, on the admin page "Reports and safety". The chart needs no switch: it uses nothing new. The other way
  is to have it on from the start.
- **B. "2 from new people".** The line could also say how many requests came from people who never asked her
  before ("3 requests · 2 from new people"). Offered, not answered; left out.
- **C. No sorting.** Her posts stand newest first. A host has at most 15 video posts; she can see the best one
  without a "Sort by" control.

## Parts

1. **The chart and the page "Post results", website.** No tracking, no database change, no switch. The line on
   her home page (here still without numbers: "Post results"). Pictures for the founder.
2. **Counting and the numbers per post, website.** One database change (two small tables, one switch column),
   the signals, the lines under her posts and on the results page, the numbers in the home line, the 5
   followers rule, the clean-up, a check script on a private database, the Privacy Policy draft's sentence.
3. **Phone apps.** The page, the chart, the lines and the signals in both apps, walked on the iPhone simulator
   and the Android test phone.

Each part: build, Astra reads the code, fix, pull request, CodeRabbit, merge when green, real check again
after review edits.

## How it would be built

- **Rules** as plain logic with tests in a new `src/lib/posts/result-rules.ts`: the 30 minutes, the 7 days,
  the share ("10%", none below 1 view), the 28 chart days on her own clock, the words of the lines.
- **The chart** (`src/lib/posts/results.ts`): requests per day from `bookings.requestedAt` with `sentToHost()`
  (`src/lib/people/contacts.ts`, the count plan 72's line already uses), her posts' days from `network_posts`
  and `text_posts`. Drawn with plain boxes like `src/components/week-bars.tsx`; no chart library.
- **The page**: `src/app/host/posts/page.tsx`. The home line beside "Copy your link" in `src/app/page.tsx`.
- **Tables** (part 2, `src/db/schema.ts`): `post_results` (post kind, post, host, views, opens, requests) and
  `post_presses` (customer, host, post kind, post, pressed at; one line per customer and host). The switch is
  a column on `site_switches`, read through `src/lib/safety/switches.ts`.
- **The view signal**: the feed (`src/components/home-feed.tsx`) already watches the page's end; the same kind
  of watcher tells the server once per post and page load, several posts in one call, the way
  `src/components/suggestions-watch.tsx` tells about suggestion cards.
- **The press signal**: sent by the press itself (as `SuggestedLink` does). Not by a mark in the page's
  address: the website fetches a linked page ahead of a press, which would count presses that never happened.
- **The request**: where a request is marked as sent (`requestedAt` in `src/lib/booking/bookings.ts`, and the
  two places in `src/lib/membership/book.ts`), in the same database step: look for his press note for this
  host, not older than 30 minutes; add one to that post's requests; delete the note.
- **Every signal asks**: the switch, that the post is hers, shown, and younger than 7 days, that the person is
  signed in, is not her, and that neither has blocked the other.
- **Clean-up**: `src/lib/retention.ts` deletes press notes older than 30 minutes; wiping an account
  (`src/lib/profiles/wiping.ts`) deletes his notes and her numbers.
- **Apps**: `mobile/src/posts/home-feed.tsx` (the list's own "which rows are on screen" report, half and one
  second), `post-top.tsx` (the press), a new screen, new addresses under `/api/app` named in
  `src/lib/app-door/addresses.ts` and `scripts/app-sweep-check.ts`. A copy of the app from before part 3 sends
  no signals: its views are not counted.

## What is not built, and why (kept up to date)

- Everything: this is a plan. It waits for the founder's "go" and the answers to A to C.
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
