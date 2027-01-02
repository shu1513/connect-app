# Plan 103: A host's new videos show on Connect by themselves

**Since plan 106 (9 December 2026):** an account is proven only by signing in at the network.
Where this plan speaks of a code in a channel's description, of Connect reading that
description, or of a YouTube key, that is gone (`plans/105-posts-without-a-key.md`,
`plans/106-sign-in-only.md`).

**Status:** a plan only, nothing is built. Written 8 December 2026 by Fable, from the code as it
is on `main` (712f11da) and from what the founder said that day. Astra wrote a plan of its own
for the same feature at the same time, without seeing this one; what was taken from it is at the
end ("Compared with Astra's plan").

## What the founder said (8 December 2026)

The founder looked at the home page of OnlyFans: a menu on the left, a feed of the creators'
posts in the middle, suggestions on the right. In order:

> "i thought that posts and contents are what get people into the live calls"

> "when A host pastes the link of a YouTube video, we can see the video yes? like an embedding,
> not just a link"

> "so the host's profile or anyone's profile would also include their posts then"

> "if that is the case then we don't do the member's only post." (after hearing that a paid
> membership which unlocks posts could bring Apple's and Google's cut of 15 to 30%)

> "if you follow one host, or if you had a call with one host (which has more weight since a call
> is a paid), then the posts suggestions would be those who called one host or followed one host
> is also following the other host?"

> "an easier way instead of posts that hosts have to do themselves is we automatically show the
> new things the hosts have created, instagram reel, youtube content from her channel, or new
> tiktok videos, etc automatically as posts."

> "maybe youtube has webhook that does that?"

> "write the plan, start with youtube, but do all of them."

## For the founder: what this is

Anna is a host. Her YouTube channel, her Instagram and her TikTok are confirmed on Connect, as
today. Sam is a customer who follows Anna.

1. **Anna publishes a video on YouTube.** She does nothing on Connect. Within about fifteen
   minutes (later, with part 4: within about a minute) the video is a post on Connect.
2. **On Anna's page** there is a new section, "New from Anna": her newest videos, each as a
   card with the video's own picture, the title, how long ago, and a play button. Anyone who can see her
   page sees them, signed in or not.
3. **Sam opens Connect.** On his home page, under his calendar, is "New from your hosts": the
   newest videos of the hosts he follows, the ones that matter most to him first (F12). The
   first ten are there when the page opens; more load by themselves as he scrolls. Each card carries Anna's photo and name,
   and a button: **"Call now"** when she is available now, otherwise **"Book a call"**.
4. **Sam presses play.** Only then is YouTube's own player loaded into the card, and the video
   plays there, inside Connect. Connect keeps no video. A short line under the card says so:
   "Playing loads YouTube's player. YouTube sets its own cookies."
5. **On a wide screen** the home page has two columns, the way OnlyFans has: everything of today
   and the new feed in the wide column, and on the right "Hosts you follow" and "Suggested
   hosts". On a phone it stays one column.
6. **Anna stays in charge.** On her Hosting page, beside each confirmed account, is a slide
   "Show my new videos on Connect". On her own page every post has "Hide". A hidden post is seen
   by nobody but her, and she can show it again.
7. **The same for Instagram and TikTok**, in later parts. Each plays in that network's own
   player.
8. **Suggested posts.** Between the posts of his own hosts Sam sees a few posts of hosts that
   Connect suggests to him, marked "Suggested". They come from the rule that already makes
   "Suggested hosts". In that rule a paid call will count for more than a follow.

```
 wide screen                                         phone
+--------------------------------+-------------+    +------------------+
| Your call starts soon          | HOSTS YOU   |    | Your call ...    |
| Requests for you               | FOLLOW      |    | Requests for you |
| Your calendar                  |  Anna  now  |    | Your calendar    |
|                                |  Ben        |    | Hosts you follow |
| NEW FROM YOUR HOSTS            |             |    | New from your    |
| +----------------------------+ | SUGGESTED   |    |   hosts          |
| | (photo) Anna · YouTube · 2h| | HOSTS       |    |  [5 posts]       |
| | [ video's picture > play ] | |  Cara       |    | Suggested hosts  |
| | My morning routine         | |  Dan        |    |  [more posts,    |
| | [ Call now ]               | |  Eve        |    |   as he scrolls] |
| +----------------------------+ |             |    +------------------+
+--------------------------------+-------------+
```

## Whose decision each point is

**The founder's (do not reopen):**

- F1. Posts are what bring people to calls; Connect gets posts and a feed.
- F2. The posts come by themselves from what a host publishes on YouTube, Instagram and TikTok.
  She does not have to write anything on Connect.
- F3. A video is shown as a player inside Connect, not only as a link.
- F4. A host's page shows her posts.
- F5. No members-only posts.
- F6. In suggestions a paid call weighs more than a follow.
- F7. YouTube first, then the others; all three are to be built.
- F8. The slide is on from the start: "have it on from the moment she confirms the account,
  with a line telling her, and a slide to stop it." (8 December 2026, after reading both plans.)
- F9. The video's own picture comes through Connect's server, with no copy kept and no picture
  check: "if you think this is the best, we can go with this." (8 December 2026.)
- F10. On Instagram all three kinds become posts, not only videos: "yes, include the instagram
  photos too. all 3 like you suggested." Reels, photos, and sets of photos or videos to swipe
  through (one post for the whole set). Stories are left out: Instagram does not let other
  sites show them. (8 December 2026.)
- F11. People who are not signed in see a host's posts on her page only: "leave the front page
  as it is for now." (8 December 2026.) **Changed on 18 December 2026 (the founder):** people
  who are not signed in see no posts at all, on her page either: for them her page is for
  booking a call. Signed in, her posts stand at the bottom of her page as before.
- F12. The feed is ready when the page opens, loads more by itself, and puts the most relevant
  first: "the newsfeed we sort of preload with cache for a few right? like how instagram and
  facebook do it? also, as the person scrolls down, we load more yes? and the algorithm loads
  up the most relevant posts/newsfeed first yes?" (8 December 2026. The wish is the founder's;
  how it is done, C9 and C18, is Fable's.)
- Older rules that hold here too: Connect stores no video; everything is in the phone apps as
  well; nothing puts the 4.9% at risk; no over-engineering; points for a lawyer go into
  `docs/for-the-lawyer.md`.

**Fable's choices (each can be changed; say yes or no):**

| | Choice | Why |
|---|---|---|
| C1 | A post is for everyone, or hidden by the host ("Hide"). There is no third kind. | The founder's "only the host can see" is this. Without posts written by hand, a draft has no use. |
| C2 | Hosts cannot write posts of their own in this plan. | The founder's "easier way instead of posts that hosts have to do themselves". It can be added later. |
| C3 | **Confirmed by the founder (F8).** The slide "Show my new videos on Connect" is ON from the moment a YouTube or Instagram account is confirmed, and she is told so on that screen. For TikTok it starts OFF, because TikTok needs her yes at TikTok first. An account that was confirmed before this feature existed also starts OFF: nobody told her then. | "Automatically" is the founder's word. She confirmed the account to prove who she is, so she must be told, and able to stop it. |
| C4 | The player is loaded only when a person presses play. Before that the card shows the video's own picture, handed on by Connect's server (C5). | A network's player sets its own cookies and sees who is looking. Loading it without a press would need a cookie banner in the UK and the EU. The press is the yes. |
| C5 | **Confirmed by the founder (F9).** The card shows the picture the network already has for the video (its thumbnail). Connect keeps no copy: its server fetches the picture from the network and hands it on, so the person's browser talks only to Connect until they press play. The picture is not put through Connect's own picture check. | The founder, 8 December 2026: "I thought that Youtube videos already come with tumbnails". They do, and YouTube allows showing them. The first draft kept and checked a copy; that was more than is needed. The check was made for pictures people upload to Connect; these already sit on the network under its rules. Instagram's and TikTok's picture addresses run out after some hours: the helper gets a fresh one at each look, and a card whose picture is missing shows without one. |
| C6 | Connect learns of a new YouTube video by reading the channel's public list of newest videos every 15 minutes (part 1). YouTube's own message for a new video (the founder's "webhook") is part 4. | The list works on any computer, today, with no setup, and is needed as a safety net anyway, because YouTube's messages are sometimes lost. The message only makes it faster, and needs the live site's web address. |
| C7 | **Changed by the founder on 8 December 2026 (plan 105): only what is in the channel's public list is shown, and nothing else about a video is checked.** As first built: not shown: a video that is private or unlisted, that may not be played on other sites, that YouTube marks as for adults only or as made for children, or a live broadcast that has not started. | The first two cannot play. Adults-only never plays on other sites. A children's video has no place on a site for paid calls between adults. |
| C8 | When a host switches on, her newest 6 videos are taken, with their real dates. After that only new ones. At most 30 per network are kept; the oldest leave. | An empty section on day one is the problem this feature solves. The numbers are mine. |
| C9 | The home feed shows posts of the last 30 days. The first 10 come with the page; the next 10 load by themselves when the person nears the end, on the website and in the apps, with no button (F12). At most 3 of one host in each 10. The order is fixed at the moment the page opens, so a post never shows twice and never jumps while the person scrolls. On a narrow screen "Suggested hosts" stands after the first 5 posts, because the feed no longer has a quick end. | One busy host must not fill the page. The numbers are mine. The first draft had a "Show more" button. |
| C10 | On the home page the feed stands under the calendar. | The founder's own order of 1 December (call soon, requests, calendar) stays. See open question 1. |
| C11 | **Changed by the founder on 8 December 2026 (plan 105): no daily look; a post leaves about three hours after its video left the channel's public list.** As first built: every stored video is looked at again once a day. One that was deleted, made private or closed to other sites leaves Connect. | So that a card never opens a dead player. YouTube also requires that what we keep is refreshed within 30 days. |
| C12 | Each post has a small "Report". It opens the report form that exists, with the post named. The founder can hide any post. | Both phone stores ask for this where an app shows what its users made. |
| C13 | No email and no phone notification about a new post. | Not asked for. A host who posts daily would flood her followers. |
| C14 | One founder's switch per network, born OFF. The server decides each time, so the phone apps need no new version to switch. | The house way for anything that depends on an outside company. |
| C15 | Suggested posts: at most 1 in every 5 cards of the feed, only from the hosts that are in the person's "Suggested hosts" that day. A person who follows nobody sees only these. | It reuses the rule, the bar of three people, the X that hides a host, and "never says why". Nothing new is written down about anybody. |
| C16 | A paid call counts double: a person counts 2 instead of 1 toward a host's points when the link runs through a call that was really held and paid. The bar stays three different people. | F6. Counting people twice toward the bar would weaken the protection the bar gives. The number is mine. |
| C18 | The order of the feed, "most relevant first" (F12): newest first, but a post counts as 24 hours newer while its host is available now, and as 12 hours newer when the person has had a paid call with her. | The feed is there to lead to calls: a host who can be called this minute, and a host the person already paid to talk to, are the two best signs Connect has. Instagram learns from what millions of people watch; Connect has no such numbers yet. Later it can also count which posts a person plays. The numbers are mine. |
| C19 | Fast to open (F12): the feed is read from Connect's own database, where the helper put the posts beforehand; no network is asked when a page opens. The pictures of the first posts load with the page, the others as they come near. A picture handed on by Connect's server may be kept for up to an hour, by the server and by the person's browser, so that it is not fetched again at every look. A network's player is never loaded ahead of a press (C4). | This is what "preload" can mean here without telling the networks who is looking. An hour is short enough to be "no copy kept" (C5). The number is mine. |
| C17 | Instagram is read with Connect's own key (the way the bio check reads a bio), not with a sign-in by the host. | It needs nothing from her and no key of hers. To be proven on the build day (see part 5). |

## The rules, in plain words

**Which hosts.** A host whose page is open to everyone (the test search uses), with a confirmed
account on that network (`social_accounts.confirmed_at`), her slide on, and the founder's switch
for that network on.

**Which videos.** New public videos of that account. C7 says what is left out. One video is one
post, for good: a changed title changes the post, it never makes a second one.

**What Connect keeps about a video:** which host and which network, the network's own number of
the video, its web address (built by Connect from that number, never taken as typed), its title
or the first 200 letters of its caption (shown as plain words, never as a link), when it was
published, the address of the network's picture for it (not the picture), and where the post
stands. No video, no picture, no comments, no counts of likes or views. For Instagram the web
address is the one Meta gives (its "permalink"), taken only when it has the shape of an
Instagram post's address: it cannot be built from Meta's number. (Astra's check, point 5.)

**Where a post stands:** *shown*, *hidden by her*,
*hidden by Connect*, *gone* (the network no longer plays it; removed after a day).

**Who sees a post.** Everyone, signed in or not, while her page is open to everyone. A page she
hid can still be opened by a person she invited or by a member: such a page shows no posts. A
person she blocked, or who blocked her, sees no posts of hers anywhere. In the home feed: only the posts of
hosts the person follows now, with no block either way, plus the suggested ones.

**When the posts leave.** She switches the slide off, removes the account, or the founder takes
the account off: that network's posts are deleted in the same step. The same when the account
is replaced: she types another name, or signs in with another account (`addSocialName` and
`writeConfirmed` in `src/lib/profiles/profiles.ts` overwrite the line; both already drop her
photo there with `dropPhotoIfSourceGone`, and the posts go at the same places). Her page is
hidden or paused: nothing is shown, and the helper keeps looking, so that nothing kept grows
old. She deletes her account, or it is closed: her posts are deleted at once, not at the wipe
29 days later, because YouTube asks for 7 days at most. And whatever could not be refreshed for
30 days is deleted (YouTube's limit for what an app may keep). (Astra's check, points 2 and 3.)

**What the helper does** (the background program, `worker/closer.ts`): every round it takes the
sources whose turn it is, a few at a time, reads what is new, checks each new video, and writes
the post. A network that answers "too many requests" or is down is
left alone until the next turn; nothing else in the helper waits for it. A source that fails
for three days shows the host one line on her Hosting page ("We could not read your YouTube
channel. Check that its name is still @anna.") and the founder one line on the admin page.

## How Connect learns of a new video, network by network

**YouTube (parts 1 and 4).**
- The channel's number. Today Connect knows a channel by its @name, and a name can pass to
  somebody else. So the channel's lasting number is kept at the moment the account is proven:
  the answer `bio-check.ts` already gets from YouTube (`YOUTUBE_API_KEY`) carries it. For an
  account proven before, Connect does NOT look the name up again by itself (the name may be
  another person's channel by now): when she switches the slide on, she proves the channel once
  more with a fresh code, and the number is kept then. (Astra's point.)
- Part 1: every 15 minutes the helper reads `https://www.youtube.com/feeds/videos.xml?channel_id=…`,
  the public list of a channel's 15 newest videos. It needs no key and counts against no limit.
- For every video it has not seen, it asks YouTube once, with the key, whether the video is
  public, may be played on other sites, is adults-only, is made for children, is a broadcast
  still to come (`videos.list`, parts `status`, `contentDetails`, `snippet`; up to 50 videos in
  one request, which costs 1 of the 10,000 free requests a day).
- Part 4: Connect also asks YouTube to send a message for every new video of the channel
  (YouTube's "push notifications", through Google's hub). The message names the video; Connect
  then does exactly what the list reading does. The sign-up runs out after some days; the helper
  renews it. The list reading stays, once an hour, for messages that were lost.
- Played with YouTube's player at `https://www.youtube-nocookie.com/embed/<number>` (YouTube's
  setting that holds back cookies until the video plays).

**Instagram (part 5).**
- The helper asks Meta once an hour for the newest posts of a confirmed account, with Connect's
  own key, through the same door the bio check uses ("Business Discovery"). It works only for
  Creator and Business accounts, as the bio check does.
- The account's lasting number is kept when the account is proven: a sign-in at Meta already
  saves it (`provider_account_id`), and the bio check asks Meta for it in the same request
  from now on. An account proven earlier with a code has no number: as for YouTube, she proves
  it once more with a fresh code when she switches the slide on. The number is compared at
  every read: a name that now belongs to another account stops the source. (Astra's check,
  point 1.)
- Reels, photos and sets to swipe through all become posts, one post for each thing she
  published (F10). Stories do not.
- Played with Instagram's own embedded post, built from the post's web address. Astra found
  that Meta now allows this without a key.
- If Meta's terms or the lawyer say that Connect's own key may not be used for this (Astra's
  plan holds that it may not), the other way is the one of TikTok below: Anna signs in at Meta
  once for this purpose and Connect keeps her key, encrypted.
- One key allows about 200 requests an hour, so about 200 hosts at one look an hour. Beyond that
  the look becomes rarer. Enough to start with.

**TikTok (part 6).**
- TikTok shows a person's videos only to an app she has said yes to. So the slide for TikTok
  sends Anna to TikTok once, where she allows "read your public videos" (TikTok's `video.list`,
  on top of the two permissions Connect asks today).
- For this Connect must keep a key of hers, which it does not do today: TikTok's long key, stored
  encrypted, used by the helper once an hour to get a short key and her newest videos. TikTok's
  page says the long key lasts 180 days and is replaced by a new one at every use, so each new
  key and its end date are saved in the same step. The sign-in that proves an account or takes
  her photo tells TikTok today to take the key back when it is done (`REVOKE_URL` in
  `src/lib/profiles/tiktok.ts`); that ends the app's permission for her account, so it must
  not be done while her slide is on. (Astra's check, point 4.) If she takes the permission back at TikTok, the slide goes off and she is told.
- Played with TikTok's own embedded player (`embed_link` in TikTok's answer).

## Safety: what could go wrong, and the answer

| What | Answer |
|---|---|
| A video that does not fit Connect | The networks' own rules already cut the worst. She can hide a post, anyone can report it, the founder can hide it or switch her posts off. |
| Someone else's channel | Only confirmed accounts are read, and the database already allows one confirmed owner per name. When an account is removed, its posts go in the same step. |
| She renames her channel | YouTube and TikTok are followed by the account's number, so nothing breaks. Instagram is followed by name: a name that no longer answers stops the source, and she is told (the bio check has the same limit). |
| Too many requests to a network | A few sources per round, a fixed pause per source, and a stop until the next turn when a network says "too many". The list reading of YouTube costs nothing. |
| What a viewer gives away | Nothing until they press play (C4). The pictures come through Connect's server (C5). The line under the card names the network. |
| A title with a web address or bad words | Shown as plain words, never as a link, cut at 200 letters. A title or caption with a word the message filter refuses (`hasNotAllowedWord` in `src/lib/conversations/filter.ts`) means the post is not shown. No list for the founder. |
| A post the founder hid comes back | A post hidden by Connect keeps its line even when she switches the slide off and on again, so it is never taken a second time. |
| She changes the account while the helper is reading | Before anything is written, the helper checks that the source is still the one it started with. Videos of an old account are never written under a new one. |
| A flood from one host | C8 (30 kept), C9 (3 in 10). |
| The phone stores | The posts are free and public, nothing is sold, so the stores' cut does not arise. The stores' rule for content made by users is met by Report, Block and the founder's hide. Nobody at Apple or Google has been asked. |

## The parts, in build order

Each part is one pull request with the usual flow (Astra on the code, CodeRabbit, checks green).
Each part's plan is read against the code of its day first.

**Part 1. YouTube posts on a host's page (website).**
The database change (next free number, 0114 today): `post_sources` (one line per host and
network: the account it belongs to, the network's number of the account, on or off, when last
looked at, when next, the last problem) and `network_posts` (as "What Connect keeps" says, one
line per network and video).
New folder `src/lib/posts/`: `rules.ts` (the numbers of C7 to C11, the states, building a
video's address and player address from its number), `youtube.ts` (reading the list and
`videos.list`'s answer; plain logic with a pretend transport, like `bio-check.ts`), `sources.ts`
(switching on and off, the step that deletes with an account: called from `removeSocialName`
and `takeAccountOff` in `src/lib/profiles/profiles.ts`), `jobs.ts` (`runPostRound`, called from
`worker/closer.ts`), `views.ts` (`postsOfHost` for her page). The picture: a small address of Connect's own that
fetches the network's picture for one post and hands it on (`fetchPicture` in
`src/lib/profiles/photo-fetch.ts` already fetches a picture safely, with a size limit); it
answers only for a post that is shown, and keeps a picture for an hour at most (C19).
Pages: the section on `src/app/h/[handle]/page.tsx` with a small client component for the card
and its player; the slide on `src/app/host/page.tsx` where her accounts are listed; "Hide" and
"Show again" on her own view of her page; the founder's switch in `site_switches` (read through
`switches()` in `src/lib/safety/switches.ts`) and a list with "Hide" on an admin page; "Report"
through `src/app/report`, as a place of its own: `post` in `src/lib/safety/reports.ts` already
means a diary post, and `APP_REPORT_PLACES` in `src/lib/app-door/report.ts` has none for this.
Checked by `scripts/posts-check.ts` (YouTube pretended; every rule above), and once for real on
this Mac against YouTube with a public channel put on the local test host.

**Part 2. The feed on the home page, and two columns (website).**
`feedFor(viewer)` in `src/lib/posts/views.ts` (C9, C18, C19; it answers ten posts and a mark
for the next ten), the section "New from your hosts" on
`src/app/page.tsx`, beside "News from your hosts" (the diary's section, which shows again if
projects are ever switched on, and is not touched), each card with the host's photo, name,
"Available now" and price as `HostCard` shows them, and a button that opens her page, where
the call and booking buttons are. (Astra's check, point 6.) On screens
from 1024 pixels wide the page becomes two columns: "Hosts you follow" and `SuggestedHosts` move
to the right column. Checked by the script and a walk in the browser at three widths.

**Part 3. The phone apps.**
The door: posts on `src/lib/app-door/host-page.ts`, the feed on `home.ts`, the slide and "Hide"
on `hosting.ts` and the accounts addresses under `src/app/api/app/hosting/accounts/`. Screens:
the host's page (`mobile/src/app/h/`), the home tab, Hosting. The player needs a web view inside
the app (`react-native-webview`, not in the apps today), so this part needs a new build of the
apps. YouTube asks that a player inside an app names the app it runs in; the web view is
allowed to open only the three networks' player addresses. Checked by an `app-posts-check` script and a walk on the iPhone simulator and the Android
test phone.

**Part 4. YouTube's own message for a new video.**
An address `src/app/api/youtube/feed/route.ts`: it answers the hub's question when Connect signs
up, and takes the messages, each proven by a secret that only Connect and the hub know. A message is only a hint: Connect
never opens a web address a message names, it takes the video's number and asks YouTube itself. The
helper signs up for each source and renews before the sign-up runs out. Tried on this Mac
through a tunnel, as the Instagram sign-in was.

**Part 5. Instagram.**
`src/lib/posts/instagram.ts` beside the bio check's request in `src/lib/profiles/bio-check.ts`.
On the build day, first prove three things against Meta with the founder's own account: that
"Business Discovery" gives the newest posts with their web addresses and a picture link, which
way of embedding Meta allows without a review, and how many requests an hour the key really
gets. Meta's pages say the picture link of another account's post may be missing and is "subject to
download and copyright protections": where there is no picture, or the lawyer says no (point 2),
the card shows without one. Then the phone screens in the same part or right after.

**Part 6. TikTok.**
The sign-in for the slide (`src/lib/profiles/tiktok.ts` and `tiktok-login.ts` grow by the
permission `video.list` for this one purpose; the sign-in that proves an account stays as it
is), keeping her long key encrypted (a new small helper; the secret in the server's settings),
`src/lib/posts/tiktok.ts`, the phone screens. On a phone the sign-in at TikTok opens in the phone's
own sign-in window, tied to the person signed in to the app, so that a browser where somebody
else is signed in to Connect can never be linked to Anna's phone. Tried in TikTok's test area with the founder's
account.

**Part 7. Suggested posts, and a paid call counts double.**
C15 in `feedFor`. C16 in `peopleBehind` and `peoplePoints` (`src/lib/suggestions/`), with
`SUGGEST.ruleVersion` counted up. The rule, as Astra's plan words it: first count the different people, and with fewer than three
the host gets nothing from people, as today. Then each person gives one vote, or two when a link
in their chain is a call that ended, in which the two were in the room together, and for which
some payment remains after refunds (a member's call paid with membership time counts). Never the
amount paid and never the number of calls: one regular cannot decide the order. A follow that
began on Monday and a paid call on Friday is one person with two votes. `SUGGEST_WHY` (the words
that explain suggestions) is updated. Hiding a suggested host with the X also takes her
suggested posts away; a suggested post in the feed does not count as her card having been seen. `scripts/suggestions-check.ts` grows with it.

## What is not built, and why (kept up to date)

| What | Why not now | What it needs |
|---|---|---|
| Parts 5 and 6 (Instagram, TikTok) | Parts 1 to 4 and part 7 are built (see "Part 1 as built" to "Part 7 as built" at the end). The founder said on 8 December 2026: build all parts. The computer the parts are built on has no key from Meta and no approval from TikTok, and the plan asks to prove three things against Meta before part 5 is built. | Meta's key and test account for part 5; TikTok's approval of the permission for part 6. |
| A suggested post that "rests" like a suggested host's card | Not asked for. A host's card in "Suggested hosts" rests after it was seen twice without being opened; her newest video in the feed is shown on every day she is in the row. | Say so if the same video on several days is too much. |
| The words "Suggested" explained on the card | The card says only "Suggested". Why hosts are suggested is explained once, under "Why these hosts?" beside the row of suggested hosts, and that text now names the videos too. | Nothing, unless a person asks. |
| YouTube's own messages, tried with Google's real service | Built and checked with a pretend service (part 4). The real one has to reach Connect at a public web address. On this Mac that needs a temporary public address (a "tunnel"), which was not allowed in the building session. | The founder allows a tunnel once, or it is tried on the live site: sign up one channel, see Google ask back, wait for a real message. Until it has been seen for real, the list is still read every 15 minutes for any channel whose sign-up Google has not confirmed, so nothing depends on it. |
| Ending a sign-up at Google's service when her slide goes off | Not asked for. The sign-up runs out by itself within five days and is not renewed; a message that still arrives for a channel whose slide is off is received and not read. | Nothing to do unless Google asks for it. |
| The videos in the apps, tried on real phones | Tried on the iPhone simulator and the Android test phone on this Mac. Whether YouTube's player starts with sound at the first press on every real phone is not known. | Real phones (the apps are in no store yet). |
| Instagram's and TikTok's players inside the apps | The apps play only YouTube's player inside themselves so far. For a player a copy of the app does not know, the play button opens the video's own page instead, so an older copy keeps working when parts 5 and 6 come. | Parts 5 and 6, each with a new copy of the apps. |
| A player's window that can never show anything but the player | Two gaps are left, both small. On an iPhone, a part inside the player (an advertisement's frame) may load another https page inside the video's rectangle: the app cannot tell the player's own frame from the frames the player needs. On Android, the piece that shows the player (`react-native-webview`) waits a quarter of a second for the app's answer to "may this open?" and lets the page open inside the rectangle when the app was too busy to answer. In both cases the person sees a web page in the video's small rectangle; nothing of Connect is given away, and the next touch is asked about again. | Closing the Android gap means changing that piece's own code. Worth doing if a store's reviewer or a user ever meets it. |
| "Suggested hosts" after the first five posts on a phone (C9) | On a phone it stands before the feed instead. The box counts which of its cards were really seen; standing in two places at once, or moving between them, would have needed a second copy of it. | The founder asking for it. |
| One real question to Google ("tell me about these videos") | This computer has no YouTube key (`YOUTUBE_API_KEY` is not in `.env.local`). The channel's list was read from the real YouTube; the answer about the videos was a stand-in, and its reading is covered by the check script from the shape Google documents. | The key pasted into `.env.local`; then one round with `runPostRound` against a public channel. Until then the founder's switch stays off. |
| The slide for an account confirmed by signing in | Only YouTube can be a source so far, and YouTube is always proven by a code. | Parts 5 and 6. |
| Telling a host that staff took one of her videos down | Not asked for. The video simply is not on Connect; nothing else of hers changes. | The founder asking for it. |
| Bringing back a video staff took down | No button. Its number is one line in `post_refusals`; deleting the line allows it again. | The founder asking for it. |
| Posts switched on for real hosts | YouTube's terms ask that Connect's privacy policy names YouTube's service and links Google's privacy policy, and the Host Agreement should say that her public videos are shown. | The lawyer's words (see the lawyer's points); then the founder turns the switch. |
| Instagram for real hosts | Meta's app is "In development". Whether reading other accounts' posts is allowed in that state for real use is not known. | Meta's review, which needs a registered company. Until then it can be built and tried with the founder's account. |
| TikTok for real hosts | TikTok has not approved the live site, and must approve the new permission. | TikTok's approval. Until then built and tried in TikTok's test area. |
| Posts a host writes herself, drafts, "only me" posts | C2. | The founder asking for it. |
| Members-only posts | F5. | A change in the stores' rules. |
| Emails or notifications about new posts | C13. | The founder asking for it. |
| Pasting the link of an older video by hand | The founder chose "an easier way instead of posts that hosts have to do themselves". Astra's plan has it; here her newest 6 are taken instead (C8). | The founder asking for it. |
| Posts on the front page for people who are not signed in | The founder: "leave the front page as it is for now" (F11). Astra's plan proposed it. | The founder asking for it. |
| A link "Watch on YouTube" for a video that may not be played on other sites | Such a video is simply not a post (C7). A link would send people away from Connect. | The founder asking for it. |
| X (Twitter) posts | Not asked for; X charges for reading posts. | The founder asking for it. |
| Likes, comments, counts of views | Not asked for. | The founder asking for it. |

## Points for the lawyer (added to `docs/for-the-lawyer.md`, section 56, with this plan)

1. YouTube's terms for apps: the privacy policy must say that Connect uses YouTube's service and
   link Google's privacy policy, and users must be held to YouTube's terms. Which words, where?
2. May Connect hand on the picture a network has for a video (its thumbnail) through its own
   server, without keeping it, to show the post before the player is loaded? If not for one
   network, the card for that network shows without a picture.
3. Is a press on "play", with the line under the card, enough consent for the network's cookies
   in the UK and the EU, or is more needed?
4. The Host Agreement: a sentence that Connect shows the public videos of her confirmed
   accounts on her page and in feeds, in the networks' players, and that she can switch it off.
   Does C3 (on from the start, told on the screen) hold, or must she switch it on herself?
5. Reading a host's public Instagram posts with Connect's own key, without a sign-in by her
   (C17): allowed by Meta's terms for this use?
6. Keeping a host's TikTok key for as long as her slide is on (part 6): what the privacy
   policy must say, and how it is deleted.
7. Suggestions change (C15, C16): section 7 of the lawyer's file says how hosts are ordered; the
   words that explain the order to users must name a paid call and suggested posts.
8. Music, pictures and other people in her videos (Astra's point): may they be shown beside a
   button that sells a call? What does Connect do when a rights holder complains?
9. Each network's terms for showing its player on a commercial page, beside a "Book a call"
   button (Astra's point).

## Open questions for the founder

1. **Where the feed stands on the home page.** Planned: under the calendar (C10). The other
   way: above the calendar for a person who is not a host. Your order of 1 December speaks for
   the first; "posts get people into calls" speaks for the second.
2. **Settled on 8 December 2026:** the slide is on from the moment she confirms the account (F8).
3. **Settled on 8 December 2026:** Instagram photos and sets become posts too (F10).
4. **The numbers** in C8, C9, C15, C16, C18 and C19.
5. **Settled on 8 December 2026:** the front page stays as it is (F11).
6. **Settled on 8 December 2026:** the card shows the network's own picture of the video,
   handed on by Connect's server, with no copy kept (C5). Say so if you would rather have the
   picture come straight from the network, which is a little less to build, but lets the network
   see every visitor of the feed before they press play.

## Compared with Astra's plan

The founder asked for two plans written apart, to compare. Astra (`gpt-6.2-astra`, effort high)
wrote its own from the founder's words and the code, without seeing this one; this plan was
finished and saved before Astra's was read. Astra's plan is not in the repository; Fable decided
what to take.

**Where the two agree.** YouTube first, then Instagram and TikTok. Two new tables, one for a
source and one for a post. The helper does the work, never a page. A player is loaded only on a
press. Instagram and TikTok are asked about once an hour; a stored video is looked at again once
a day. Suggested posts come from the day's "Suggested hosts" and are marked. A paid call counts
twice, and the bar of three different people stays. No members-only posts. The stores' cut does
not arise for free public posts. One switch per confirmed account for the host.

**Taken from Astra's plan:**

- The channel's lasting number is kept when the account is proven, and a name is never looked
  up again silently: a name can pass to another person, and Connect would then show a
  stranger's videos on Anna's page. This plan had that hole. The same check for Instagram.
- The exact rule for "a paid call counts double" (part 7), and that the words explaining
  suggestions change with it.
- A report of a post needs a place of its own; a title with a refused word means no post; a
  post hidden by Connect is never taken again; the check before writing; the phone's own
  sign-in window; YouTube's rule for a player inside an app; a message from YouTube is only a
  hint.
- Posts only while her page is open to everyone, not on a hidden page that a member can open.
- An account confirmed before the feature starts with the slide off.
- Two more points for the lawyer (8 and 9).
- That Meta now allows its embedded post without a key.

**Where the plans differ, and what this plan keeps:**

| Point | Astra | This plan | Why kept |
|---|---|---|---|
| Does she have to switch it on? | Yes, for every account, and she picks "Public" or "Only me" for what comes in. | On when the account is confirmed and she is told; off for accounts confirmed earlier and for TikTok. | The founder's "automatically"; confirmed by the founder on 8 December 2026 (F8). Still a point for the lawyer. |
| A picture of the video | None: words, her photo, a play button. | The network's own picture, handed on by Connect's server, no copy kept (first draft: a kept and checked copy; changed on the founder's remark). | A feed of words alone will not draw people. |
| How a new YouTube video is found first | YouTube's message, with a second look through YouTube's request counter. | The channel's public list every 15 minutes (free), the message as part 4. | It works today on any computer and is needed as the safety net anyway. |
| Instagram | Anna signs in at Meta for this; Connect keeps her key. | Connect's own key, as the bio check; Astra's way if that is not allowed. | Nothing is asked of her and no key of hers is kept. To be proven on the build day. |
| Her older videos | None; she may paste the link of one. | Her newest 6 are taken. | No work for her. |
| People who are not signed in | Recent posts on the front page. | Only on a host's page. | The founder: "leave the front page as it is for now" (F11). |
| A video that may not be played elsewhere | A link "Watch on YouTube". | Not a post. | A link sends people away. |
| How often a suggested post | 1 after every 3. | 1 in every 5. | A starting value either way. |
| Number of pull requests | 9. | 7. | The same work, cut differently. |

## Astra's check of the finished plan (8 December 2026)

The founder: "have astra examine the final plan one more time, only take (if any) comments from
astra that is actually useful without overengineering". Astra was asked for faults of fact
only. Its answer: "ready with changes", six points. Fable read each against the code; all six
were right and small, and all six are worked in above, each marked "(Astra's check, point …)":

1. Instagram's account number must be kept at the proof, not at the first read.
2. Typing another name, or signing in with another account, overwrites the account's line and
   would have left the old account's posts standing.
3. Posts must go when she deletes her account, not 29 days later, and nothing may be kept
   longer than 30 days without a refresh (YouTube's rules).
4. TikTok's long key lasts 180 days and changes at every use, and today's sign-in takes the key
   back when it is done.
5. An Instagram post's address cannot be built from Meta's number; Meta's own address is used.
6. The diary's "News from your hosts" is not replaced, and `HostCard` has no call button.

Nothing was left out.

## Part 1 as built (8 December 2026)

YouTube posts on a host's page, on the website. The founder's switch was born off: nothing was
read from YouTube and nothing shown until the founder ticked "YouTube" on the admin page
"Reports and safety", under "Hosts' videos as posts".

**Switched on, 9 December 2026** (the founder: "switch on the Youtube part"). From database
change 0118 the switch is born with YouTube ticked, and a row that named no network is moved
to YouTube. The founder can untick it on the same admin page. What still keeps posts from
showing: a host's channel has to be proven, and "Connect your YouTube"
(plans/104-connect-your-youtube.md) waits for the founder's steps at Google.

**What a person sees.** On Anna's page, under everything that books a call, a box "New from
Anna" with her videos: the picture, the title, "YouTube" and the day, and "Watch on YouTube".
(Changed on 9 December 2026, the founder: there is no "Watch on YouTube"; see "No link to
YouTube" at the end.)
Six at first, then "Show more". A press on a picture loads YouTube's player in its place. A
signed-in visitor has "Report" under each video. Anna herself has "Hide" and "Show again".
On her Hosting page, under her confirmed YouTube account, the slide "Show my new YouTube
videos on Connect". The founder has the tick box, a line for a channel that could not be read
for three days, and the newest 50 videos with "Hide".

**What differs from the plan above, and why.**

1. *Three tables, not two.* `post_sources`, `network_posts`, and `post_refusals`. A video the
   founder takes down is written into `post_refusals` (network and video number only) and its
   post is deleted. The plan kept the post's line as "hidden by Connect"; but a post's line
   goes when she switches the slide off or removes the account, and the video would then have
   come back. A line of its own cannot be lost that way.
2. *A post's states are shown, hidden (by her) and held.* "Held" is new: a video that a rule
   keeps back (C7, or a refused word in its title) is kept, not shown, so that it is not asked
   about every 15 minutes, and it is asked about again every hour (a broadcast that has
   started, a video she has since allowed on other sites). "Gone" is not a state: a video
   YouTube no longer answers about is deleted at the daily look.
3. *The address of the picture is not kept.* It is built from the video's number each time
   (`pictureAddresses`), like the video's own address. Nothing a network sends is ever used
   as an address.
4. *The slide starts on only while the founder's switch is on.* An account confirmed while
   YouTube is not ticked gets its source switched off: that host was told nothing, so nothing
   of hers appears when the founder ticks the box later. She can move the slide herself.
5. *An account confirmed earlier, or by a person on staff.* Connect holds no channel number
   for it. When she moves the slide on, Connect reads the channel once more and takes the
   number only from an answer that carries her proof code (the code she was given when she
   added the account). If the code is no longer there she is told to put it back. This is the
   "fresh code proof" of the rules above, without taking her confirmed account away.
6. *The failing line's words.* A channel is read by its number, so "check that its name is
   still @anna" would be wrong. It says: "We have not been able to read your YouTube channel
   for a few days, so no new videos are added. If you closed or moved the channel, remove it
   here and add your channel again."
7. *The words about cookies stand once*, under the box's title, not under every card.
8. *Where the box stands:* last on her page, above "Report this page". The builder's choice.
9. *A video that says nothing about being made for children* counts as made for children, and
   is held back.
10. *The helper looks at up to 20 sources a round* (about once a minute), and confirms up to
    50 kept videos a round. `sourcesPerRound` in `src/lib/posts/rules.ts`.

**Files.** `src/lib/posts/` (`rules.ts`, `youtube.ts`, `sources.ts`, `jobs.ts`, `views.ts`,
`words.ts`); `src/app/posts/[id]/picture/route.ts`; `src/components/video-posts.tsx` and
`videos-slide.tsx`; `src/app/h/[handle]/video-actions.ts`; changes in
`src/lib/profiles/bio-check.ts` (the channel's number is read from the answer that proves the
account), `profiles.ts` (`switchVideos`, and the source opened or dropped in the same step as
the account), `closing.ts`, `host-page.ts`, `src/lib/safety/` (a report from a video is a place
of its own, "video"), `switches.ts`, the Hosting page, the admin page, `worker/closer.ts`.
Database change 0115. Checked by `scripts/posts-check.ts`.

11. *While her account is paused* nothing of hers is shown, as when it is closed. And a person she
    blocked, or who blocked her, cannot open or report a post of hers by a saved address.
12. *"Show again"* marks the video for a fresh look by the helper within about a minute, because the
    rules are not applied to a post while it is hidden.
13. *A report made from a video* carries its own button "Hide this video on Connect" on the founder's
    page, so an older video can be taken down too.

## Part 2 as built (8 December 2026)

The feed on the home page, on the website. Like part 1 it shows nothing while the founder's
switch is off.

**What a person sees.** Sam follows Anna. On his home page is a box "New from your hosts": her
newest videos, each with her photo, her name, "Available now" when she is, her price, and a
button that opens her page: "Call now" while she is available, otherwise "Book a call". Ten
cards come with the page; when Sam nears the end the next ten load by themselves. On a screen
from 1280 pixels wide the page has two columns: on the left everything of today and the feed,
on the right "Hosts you follow", "Suggested hosts" and the links to past calls.

**What differs from the plan above, and why.**

1. *Two columns from 1280 pixels, not 1024.* At 1024 the calendar's seven days would have had
   about 650 pixels instead of the 848 they have today. From 1280 the page is 1248 pixels wide
   at most, which leaves the left column exactly those 848.
2. *Two columns only for a person who has something for the right one* (a host they follow, or
   a suggestion). Everyone else keeps the page they had.
3. *On a narrow screen* the order is: everything of today, "Hosts you follow", "Suggested
   hosts", the links, then the feed, which has no quick end. (The plan had "Suggested hosts"
   after the first five posts; see the table of what is not built.)
4. *The mark for the next ten* is the list of the post numbers that follow, in their order,
   handed over with the page. The page asks for the next ten by number, and each is looked up
   afresh for the person signed in. So the order is fixed when the page opens without the
   server remembering anything, and a post the person may no longer see is simply left out.
5. *The feed ends after 100 posts* (`FEED.most`). The builder's number.
6. *"At most three of one host in each ten"* holds while the ten can be filled that way. A
   person who follows one host sees all her posts, ten by ten. Where three of each cannot fill
   the ten (two hosts with many posts each), the limit goes up one at a time, so the places that
   are left are shared evenly between them. (The second sentence came from CodeRabbit's review.)
7. *The home page asks the server again every minute.* The cards on the screen stay as they
   are, so that a feed being read does not move. Two things are taken afresh: who is available
   now, and of which hosts the person may still see posts; the cards of a host who is no longer
   among them leave the screen.
8. *A card shows her price, not her rating.* A video's card is already tall.
   **Changed on 19 December 2026 (the founder):** a card shows no price either. A price on a
   post "feels way too transactional". Under a post stand only "Available now" when she is,
   and the button. Her price is on her page. Website and phone apps.
9. *A video in the feed is at most 576 pixels wide*, also on a wide screen.
10. *The links "Past calls" and "People you have talked to"* stood at the end of the page.
    They moved above the feed (into the right column on a wide screen), because the end of the
    page is now the end of the feed.

**Files.** `feedOrder` and `FEED` in `src/lib/posts/rules.ts` (with `rules.test.ts`);
`feedFor` and `feedCards` in `src/lib/posts/views.ts`; `src/app/posts/actions.ts`
(`moreFeedAction`); `src/components/home-feed.tsx`; `VideoCard` taken out of
`src/components/video-posts.tsx` so that both places draw a video the same way; the columns in
`src/app/page.tsx`. No database change. Checked by `scripts/posts-check.ts`.

## Part 3 as built (8 December 2026)

The phone apps, both of them. Like parts 1 and 2 they show nothing while the founder's switch
is off; the server decides each time, so the switch needs no new copy of the apps.

**What a person sees.** On Anna's page in the app, under everything that books a call, is "New
from Anna": the picture of each video with a play button, its title, "YouTube" and the day, and
"Watch on YouTube" (the link is gone since 9 December 2026, see "No link to YouTube" at the end). The
first six are shown, then "Show more". A press on play puts YouTube's
own player in the picture's place. Sam, signed in, has "Report" under each video; Anna herself
has "Hide" or "Show again". On Sam's Home, last on the page, is "New from your hosts": ten cards
at first, and the next ten by themselves as he nears the end. Under Anna's confirmed YouTube
account on Hosting, "Your social media accounts", is the slide "Show my new YouTube videos on
Connect".

**What differs from the plan above, and why.**

1. *The apps need a new build.* The player runs in a web view (`react-native-webview`), which
   the apps did not have. A copy built before this part cannot show the videos.
2. *The player is told the app's name and nothing else.* YouTube asks an app that shows its
   player to say which app it is. The small page around the player stands at
   `https://app.connect.mobile/`. That name is a stand-in: the apps are in no store yet, and
   the lasting name is chosen when they are registered (`mobile/README.md`). Nothing is ever
   fetched from that address.
3. *The window of the player goes nowhere.* It loads YouTube's player in its form without
   cookies before play. A touch on YouTube's own name or title inside the player opens YouTube
   in the phone's browser; any other address is not opened at all. Two small gaps are left, see
   "A player's window that can never show anything but the player" under "What is not built".
4. *A player the app does not know is not shown inside the app.* The play button then opens the
   video's own page. So a copy of the app from today keeps working when Instagram and TikTok
   come (parts 5 and 6).
5. *One video plays at a time* in a list. A press on the next one takes the first player away.
6. *The picture comes from Connect's server*, as on the website. Nothing is asked of YouTube
   before play.
7. *The feed stands last on Home*, after "Hosts you follow" and "Suggested hosts", as on a
   narrow screen of the website.
8. *Home asks the server again every minute, and the cards stay* as on the website; a card
   leaves when the newest answer no longer names its host. Pulling the page down starts the
   feed afresh.
9. *A host is named by her page's name in every answer to the apps.* Her account's number
   stays on the server, as everywhere in the apps.
10. *A report from a video* uses the report screen the apps have, with the website's sentence
    for a video. It blocks nobody and names no rules page. "Done" leads to Home.
11. *The sentence at confirmation changed for the apps:* "You can switch that off under the
    account." (Part 1 sent people to the website for it.)

**Files.** The door: `src/lib/app-door/posts.ts` (`videosFor`, `feedForApp`, `moreFeedForApp`,
`videoSlidesFor`), new parts in `types.ts`, `host-page.ts`, `home.ts`, `hosting.ts`, `report.ts`.
Addresses: `GET /api/app/feed?ids=…`, `POST /api/app/posts/[id]/hidden`, and the steps
`videos-on` and `videos-off` under `/api/app/hosting/accounts/[id]/`. The apps:
`mobile/src/lib/post-rules.ts` (what the app takes from the server, which player it shows,
where the player's window may go, how the feed grows; with tests), `mobile/src/posts/`
(`video-card.tsx`, `host-videos.tsx`, `home-feed.tsx`), and small changes to the host's page,
Home, the accounts screen and the report screen. `feedFor` now names each host with her page as
well. No database change. Checked by `scripts/app-posts-check.ts`.

## Part 4 as built (8 December 2026)

YouTube now tells Connect about a new video by itself, so a post no longer waits for the next
reading of the list. Nothing changes on any screen, in the website or the apps.

**How it goes, with Anna.** Anna's slide is on. Within a minute the helper asks a service Google
runs for this ("the hub") to send Connect the messages about Anna's channel. The hub asks back at
Connect's address, "did you really ask for this?", and Connect answers yes only for a channel it
did ask about. From then on, when Anna publishes a video, a short message arrives within
seconds. Connect takes only the video's number from it and asks YouTube itself about that video
in the helper's next round, within about a minute. The rules of parts 1 to 3 then decide as
before. The sign-up lasts five days; the helper renews it in its last day.

**What differs from the plan, and why.**
1. **A message is kept as a hint, not acted on at once.** The address only writes the video's
   number down beside her source (`hinted`) and marks her channel as due. The helper does the
   asking. So the hub is answered at once, and nothing a message says is ever believed: an old
   video whose title she changed (YouTube sends a message for that too) is not taken, because
   YouTube itself says when it was published.
2. **The hinted video is asked about directly,** not looked for in the list. The list can lag
   behind the message by some minutes.
3. **The list is read once an hour only while a sign-up is alive** (Google asked back, and the
   time it named has not run out). Without one it stays at every 15 minutes, so a site the hub
   cannot reach behaves exactly as before part 4.
4. **Each channel has its own address and its own secret,** both made from the server's own
   secret, so nothing new has to be set on the server. The address carries a mark only Connect
   can make: nobody who has not seen it can pretend to be the hub asking back.
5. **Nothing is asked of the hub from a developer's computer** (an address that is not https,
   or is this computer's own).
6. **Database change 0116:** three columns on `post_sources` (`push_asked_at`, `push_until`,
   `hinted`).

**The numbers (all mine):** a sign-up is asked for 5 days and never believed to last longer than
10; renewed with less than 24 hours left; the hub is asked about one channel at most once an
hour, ten channels a round; at most 20 hints are kept for a channel; a message longer than
100,000 letters is not read.

**Files.** `src/lib/posts/push.ts` (the plain rules, with tests), `src/app/api/youtube/feed/route.ts`
(the address), `answerHub` and `takeHints` in `src/lib/posts/sources.ts`, the sign-ups and the
hints in `src/lib/posts/jobs.ts`. Checked by `scripts/posts-push-check.ts`.

## Part 7 as built (8 December 2026)

Two things. The feed on the home page can now hold a video of a host the person does not follow
yet, marked "Suggested". And in working out who is suggested, a person behind whom there is a
paid call now counts double. Built for the website and for both phone apps.

**Suggested posts, with Sam.** Sam follows Olga. Today's "Suggested hosts" row on his home page
holds Anna and David. Olga has published five videos. Sam's feed shows Olga's first four, then
Anna's newest video with the word "Suggested" above her name, then Olga's fifth. One suggested
video comes after every four of his own hosts' videos, so never more than 1 card in 5. Of each
suggested host only her newest video is used, in the order of the row.

If Sam followed nobody, or the hosts he follows had published nothing in 30 days, his feed would
hold Anna's and David's newest videos alone, and the box would be named "New from hosts you
might like" instead of "New from your hosts".

When Sam presses the X on Anna in the row, her video leaves his feed as well. When he follows
her, her videos are simply his own hosts' videos from then on. A video in the feed never counts
as Anna's card in the row "having been seen": only the row itself counts that.

**A paid call counts double, with the same people.** David is suggested to Sam because Ben,
Carla and Dan follow Anna, as Sam does, and also follow David. That is three different people,
which is the bar. Each of them gives David one vote. Carla has also had a call with David that
she paid for, so Carla gives two votes: David has four votes from three people, and stands a
little higher than a host with three plain followers. It makes no difference how much Carla
paid or how often she called: a person never gives more than two votes. Two people with paid
calls are still two people, below the bar, and give a host nothing.

A person's link "runs through a paid call" when any one of three calls was paid for: Sam's own
call with Anna, Carla's call with Anna, or Carla's call with David.

**What differs from the plan, and why.**
1. **"A paid call" is the rule Connect already has** (`reallyPaidCall`, plan 52), the same one
   the feed's order has used since part 2: the call is over, it was not cancelled, money was
   taken for it (for a member, the part of the month it used), and no bank took the money back
   or is about to. The plan's wording was "some payment remains after refunds" and "the two
   were in the room together". Money a host gives back afterwards does not undo it here, and
   who was in the room is not asked again. One rule in every place is easier to trust than a
   second, slightly different one.
2. **Only a host who is in the row at this moment** has a suggested post: the feed uses the
   very hosts the home page has just read for the row (not followed, not hidden, not blocked,
   with an open time). The next cards, loaded while scrolling, ask the same again.
   On the first visit of a day the row is made a moment after the page is there; the feed's
   box then starts afresh, with the suggested posts in it.
3. **A paused person** is shown no suggested hosts and so no suggested posts.
4. **A suggested host who is available now** has "Call now" on her card, like a followed host.
5. **The website's feed now also drops a card whose video the newest answer no longer knows**
   (her host hid it, or she is no longer suggested). The apps did this since part 3.
6. **An older copy of the app** shows a suggested card without the word "Suggested". The
   card's mark is a new, optional part of the answer.
7. **No database change.** `SUGGEST.ruleVersion` is 4.

**The numbers (Fable's choices, not confirmed):** one suggested post after every 4 own posts
(`FEED.suggestedAfter`); two votes for a person with a paid call (`SUGGEST.paidVotes`); the
newest video only of each suggested host.

**How it was checked.** `suggestions-check` (section 2b, nine checks: who gives two votes, what
adds nothing, the bar of three; and with `--app` the home page itself: the card, its mark, the
box's name, nothing marked as seen). `posts-check` (the order, the mark, the X, a host with no
open time, a paused person, another day). `app-posts-check` (the app's Home and its next cards
carry the mark; the app's own reader takes them). Unit tests for both rules and for the app's
reader. Walked on the iPhone simulator and the Android test phone with a made-up suggested
host: her video stood as the fifth card with "Suggested" above her name. On the iPhone, after
a press on her X in "Suggested hosts" her card left the feed. Not looked at by eye in a
browser (the check script reads the home page's own HTML).

## No link to YouTube (9 December 2026)

The founder, on seeing the pictures: "I don't want to give the "Watch on youtube" option.
they can watch it by click on the triangle on Connect site/app that is it. I don't want to take
them away from Connect". (The founder first also asked for the day alone, without "YouTube,"
before it, and then said: "actually we can keep the network". So "YouTube, Dec 9, 2026" stays.)

- The link "Watch on YouTube" is gone, on the website and in the phone apps, and the server no
  longer sends its words to the apps.
- A signed-in person still has "Report", and the host "Hide" or "Show again".

**What still leads to YouTube, and why it stays.** YouTube's own player, once play is pressed,
shows YouTube's name and a link to the video there; YouTube does not allow that to be covered
or removed. A video its owner does not allow to be played on other sites shows YouTube's own
"Watch on YouTube" message inside the player (the check for such videos was dropped in plan
105). In the apps, a press inside the player that leads to YouTube opens the phone's browser.
A player the app cannot show inside itself (a network that comes later) still opens the
video's own page on play; with YouTube alone that never happens.

**Not changed.** The network and the day under a video's title, the founder's page "Reports
and safety", and the sentence about cookies above the videos.

\n
## Changed later (plan 205, 1 January 2027; the founder)

The slide "Show my new YouTube videos on Creator Blvd" is now "Show my YouTube videos", and the same switch also
shows her newest videos to the hosts she books (plan 166). See `plans/205-one-videos-slide.md`.
